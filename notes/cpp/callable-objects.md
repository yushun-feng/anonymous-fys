---
title: C++17 可调用对象：函数指针、lambda、仿函数、成员函数指针、bind 与 std::function
tags: [cpp, cpp17, lambda, function, bind, callable, callback]
topic: cpp
updated: 2026-12-20
---

# C++17 可调用对象

六种写法都能写 `f(args)`，差别只在**状态存哪、能否内联、能否跨 ABI**。

| 形态 | 有状态 | x64 大小 | 调用 | 主要用途 |
|---|---|---|---|---|
| 函数指针 | 否 | 8 | 间接跳转，难内联 | C 接口、信号处理、驱动回调 |
| 无捕获 lambda | 否 | 1（空类） | 直接调用，可内联 | 一次性逻辑，可转函数指针 |
| 有捕获 lambda | 是 | 捕获成员之和 | 直接调用，**最好内联** | 带上下文的回调、算法谓词 |
| 仿函数 | 是 | 成员之和 | 直接调用，**最好内联** | 需要类型参与的定制点 |
| 成员函数指针 | 否（需对象） | 8，多/虚继承 16 | 间接 + `this` 调整 | 元编程、名字→方法注册表 |
| `std::bind` 结果 | 是 | 未规定，通常更大 | 多层转发，难内联 | 旧代码 |
| `std::function` | 是（类型擦除） | 32 / MSVC 64 | 间接转发 | 异构回调容器、插件接口 |

一句话：能确定类型就用 lambda 或仿函数；要运行时统一存一堆回调才用 `std::function`；跨 C 边界只能是函数指针。

## 什么叫「有状态」

状态 = 可调用对象在两次调用之间还记着的数据。判断方法就一句：**捕获列表有东西、或类有成员，就是有状态**。函数指针没有 `this`，永远无状态，只能靠额外参数传上下文（C 回调普遍带 `void* ctx` 就是这个原因）。

```cpp
int inc(int x) { return x + 1; }                     // 无状态：同样输入永远同样输出
auto counter = [n = 0]() mutable { return ++n; };    // 有状态：n 跨调用累积，返回 1、2、3
auto over = [threshold = 10](int x) { return x > threshold; };  // 构造时注入，调用间不变
```

- 拷贝可调用对象就是复制状态：`auto c2 = counter;` 之后两个计数器各数各的（`std::bind` 按值绑实参改不到原变量，是同一后果）。
- 状态活多久等于对象活多久：捕获引用或 `this` 后对象先死，就是状态悬垂。
- 无状态的怎么并发调用都安全；同一个有状态实例被多线程调用要加锁，通常做法是每线程一份。

## 内存里长什么样

![函数指针、闭包、std::function 三种典型布局](notes-assets/cpp/callable-memory-layout.svg)

*函数指针只有一个代码地址；闭包的捕获列表就是它的成员；`std::function` 用「对象指针 + 调用指针 + SBO」擦掉类型。*

## 1. 函数指针

```cpp
int add(int a, int b) { return a + b; }
using BinOp = int (*)(int, int);   // 比 typedef 好读

BinOp fp = add;                    // 函数名隐式转指针，调用不必解引用
int apply(BinOp op, int a, int b) { return op(a, b); }
```

- 无状态、无分配；编译器若能证明指向谁，可以内联。
- 坑：签名必须完全一致；从重载集取地址要转型 `static_cast<int (*)(int, int)>(&add)`。
- 场景：`qsort`、`pthread_create`、把函数表暴露给其他语言。

## 2. lambda

闭包就是编译器生成的类，捕获列表决定它的成员——「有没有状态」等于「有没有成员」。

```cpp
BinOp mul = [](int a, int b) { return a * b; };      // 无捕获 → 可转函数指针
int base = 100;
auto by_val = [base](int x) { return x + base; };    // 拷贝一份，之后改 base 不影响
auto by_ref = [&base](int x) { return x + base; };   // 存引用
auto counter = [n = 0]() mutable { return ++n; };    // 初始化捕获，mutable 才能改副本
auto twice = [](auto v) { return v + v; };           // 泛型 lambda：operator() 是模板
```

- 调用点类型静态已知，直接调用、完全内联，这是它快于 `std::function` 的根本原因。
- 拷贝 lambda 会连状态一起拷贝；外部看到的始终是这个闭包对象。

```cpp
// ✗ 悬垂：返回引用捕获的局部变量
auto bad() { int x = 42; return [&x] { return x; }; }

// ✗ 捕获 this，但对象比回调先死 → 用 weak_ptr 或显式断开回调
// ✗ C++17 不能捕获结构化绑定（auto [a, b] = ...），C++20 起才行
// ✓ 要共享生命周期就捕获 shared_ptr
```

## 3. 仿函数

重载 `operator()` 的类，lambda 的手写版，但类型有名字。

```cpp
struct Multiplier {
    int factor;
    explicit Multiplier(int f) : factor(f) {}
    int operator()(int x) const { return x * factor; }
};

Multiplier times3{3};                             // times3(7) == 21
std::sort(v.begin(), v.end(), std::greater<>{});  // 标准库里的仿函数
```

- 与有捕获 lambda 同样可内联；额外能力：重载多个 `operator()`、能特化、能继承。
- 场景：`std::hash` / `std::less<>` 这类策略、需要暴露给用户的定制点、多种调用签名。

## 4. 成员函数指针

不是普通地址，它要携带「怎么调整 `this`」，所以调用时必须给对象。

```cpp
struct Counter {
    int value = 0;
    void bump(int d) { value += d; }
    int get() const { return value; }
};

void (Counter::*pmf)(int) = &Counter::bump;      // 非 const
int (Counter::*pget)() const = &Counter::get;    // const
int Counter::*pmem = &Counter::value;            // 成员数据指针

Counter c;
(c.*pmf)(5);             // 对象用 .*
Counter* pc = &c;
(pc->*pmf)(2);           // 指针用 ->*
std::invoke(pmf, c, 3);  // C++17：普通函数 / 成员函数 / 成员数据统一写法
```

- 单继承 8 字节；多继承、虚继承要存偏移或虚表索引，可能 16 字节。
- 间接调用 + `this` 调整，几乎无法内联；**不要跨 DLL 传递**，布局不保证一致。
- 场景：名字 → 成员函数的注册表、脚本绑定、序列化框架。包一层可用 `std::mem_fn`。

## 5. std::bind

把可调用对象和部分实参绑在一起，得到新的可调用对象。C++11 的产物，多数场景已被 lambda 取代。

```cpp
using namespace std::placeholders;

auto add10   = std::bind(add, _1, 10);    // 固定第二个参数
auto flipped = std::bind(sub, _2, _1);    // flipped(3, 10) == 7，参数换位
auto bump5   = std::bind(&Counter::bump, &c, 5);
```

**坑一：绑定的实参按值拷贝**，改不到原变量，要真引用必须 `std::ref`。

```cpp
auto inc = [](int& x) { ++x; };
int n = 0;
std::bind(inc, n)();            // 改的是副本，n 仍是 0
std::bind(inc, std::ref(n))();  // n == 1
```

**坑二：嵌套 bind 的占位符指向最外层**，行为难推理，直接写 lambda。

```cpp
auto f = std::bind(std::multiplies<int>{}, std::bind(std::plus<int>{}, _1, 1), 2);
auto g = [](int x) { return (x + 1) * 2; };   // 等价，且一眼看懂
```

- 实现未规定，通常比手写闭包大、难内联、调试难；新代码优先 lambda。

## 6. std::function

类型擦除的可调用容器：函数指针、lambda、仿函数、bind 结果都能装，只要签名匹配。

```cpp
std::function<int(int, int)> f = add;
f = [](int a, int b) { return a * b; };    // 换目标，调用点不变

std::vector<std::function<void()>> tasks;  // 异构回调容器：它不可替代的用途
tasks.push_back([&] { std::cout << "lambda\n"; });
tasks.push_back(std::bind([] { std::cout << "bind\n"; }));
```

- 开销三层：**类型擦除**（经 `invoker` 间接转发，跨 TU 更难内联）→ **可能堆分配**（超出 SBO 缓冲就 `new`）→ **拷贝要连目标一起拷**。

```cpp
std::function<void()> e;
e();                                   // 抛 std::bad_function_call，调用前 if (f)

// ✗ C++17 要求目标可拷贝，装不了 unique_ptr；用 shared_ptr 绕过
// ✗ 递归 lambda 得先声明再赋值：
std::function<int(int)> fib;
fib = [&fib](int n) { return n < 2 ? n : fib(n - 1) + fib(n - 2); };
```

- 场景：事件总线、插件注册表、运行时切换策略（成员用 `std::function` 替代虚函数）。
- 需要 zero-overhead 时用模板参数 `template<class F> void run(F&& f)`；C++23 有 `std::move_only_function`。

## 7. 完整可运行示例

`g++ -std=c++17 -Wall -Wextra callable.cpp -o callable`（MSVC：`cl /std:c++17 /EHsc callable.cpp`）。

```cpp
#include <algorithm>
#include <functional>
#include <iostream>
#include <string>
#include <vector>

// ---------- 1. 函数指针 ----------
int add(int a, int b) { return a + b; }
int sub(int a, int b) { return a - b; }

using BinOp = int (*)(int, int);

int apply(BinOp op, int a, int b) { return op(a, b); }

// ---------- 3. 仿函数 ----------
struct Multiplier {
    int factor;
    explicit Multiplier(int f) : factor(f) {}
    int operator()(int x) const { return x * factor; }
};

// ---------- 4. 成员函数指针 ----------
struct Counter {
    int value = 0;
    void bump(int d) { value += d; }
    int get() const { return value; }
};

// ---------- 6. std::function 回调容器 ----------
void run_all(const std::vector<std::function<void()>>& tasks) {
    for (const auto& t : tasks) t();
}

int main() {
    // 1. 函数指针
    BinOp fp = &add;
    std::cout << "fp(2,3) = " << fp(2, 3) << '\n';
    std::cout << "apply(sub,5,3) = " << apply(sub, 5, 3) << '\n';

    BinOp mul = [](int a, int b) { return a * b; };   // 无捕获 → 可转函数指针
    std::cout << "mul(4,5) = " << mul(4, 5) << '\n';

    // 2. lambda：值捕获是副本
    int base = 100;
    auto add_base = [base](int x) { return x + base; };
    base = 999;
    std::cout << "add_base(1) = " << add_base(1) << '\n';   // 101

    // 有状态闭包
    auto counter = [n = 0]() mutable { return ++n; };
    std::cout << "counter: ";
    std::cout << counter() << ' ';
    std::cout << counter() << ' ';
    std::cout << counter() << '\n';   // 1 2 3（分开写，避免求值顺序不确定）

    // 泛型 lambda
    auto twice = [](auto v) { return v + v; };
    std::cout << "twice(21) = " << twice(21)
              << ", twice(\"ab\") = " << twice(std::string("ab")) << '\n';

    // 3. 仿函数
    Multiplier times3{3};
    std::cout << "times3(7) = " << times3(7) << '\n';

    // 4. 成员函数指针
    Counter c;
    void (Counter::*pmf)(int) = &Counter::bump;
    int (Counter::*pget)() const = &Counter::get;
    (c.*pmf)(5);
    std::cout << "(c.*pget)() = " << (c.*pget)() << '\n';
    std::invoke(pmf, c, 2);                       // C++17 统一调用
    std::cout << "after invoke = " << std::invoke(pget, c) << '\n';

    int Counter::*pmem = &Counter::value;
    std::cout << "c.*pmem = " << c.*pmem << '\n';

    // 5. std::bind
    using namespace std::placeholders;
    auto add10 = std::bind(add, _1, 10);
    std::cout << "add10(5) = " << add10(5) << '\n';

    int n = 0;
    auto inc = [](int& x) { ++x; };
    auto by_value = std::bind(inc, n);
    by_value();
    std::cout << "n after std::bind(by value) = " << n << '\n';      // 0
    auto by_ref = std::bind(inc, std::ref(n));
    by_ref();
    std::cout << "n after std::bind(std::ref) = " << n << '\n';      // 1

    auto bump5 = std::bind(&Counter::bump, &c, 5);
    bump5();
    std::cout << "c.value = " << c.value << '\n';

    // 6. std::function
    std::function<int(int, int)> f = add;
    f = [](int a, int b) { return a * b; };
    std::cout << "std::function f(3,4) = " << f(3, 4) << '\n';

    std::function<int()> empty;
    std::cout << "empty holds target? " << (empty ? "yes" : "no") << '\n';
    try {
        empty();
    } catch (const std::bad_function_call&) {
        std::cout << "caught std::bad_function_call\n";
    }

    std::vector<std::function<void()>> tasks;
    tasks.push_back([&] { std::cout << "[task] lambda\n"; });
    tasks.push_back(std::bind([] { std::cout << "[task] bind\n"; }));
    run_all(tasks);

    // 算法谓词：有状态比较器可内联
    std::vector<int> v{5, 1, 4, 2, 3};
    std::sort(v.begin(), v.end(), [](int a, int b) { return a > b; });
    std::cout << "sorted desc:";
    for (int x : v) std::cout << ' ' << x;
    std::cout << '\n';
}
```

预期输出：

```text
fp(2,3) = 5
apply(sub,5,3) = 2
mul(4,5) = 20
add_base(1) = 101
counter: 1 2 3
twice(21) = 42, twice("ab") = abab
times3(7) = 21
(c.*pget)() = 5
after invoke = 7
c.*pmem = 7
add10(5) = 15
n after std::bind(by value) = 0
n after std::bind(std::ref) = 1
c.value = 12
std::function f(3,4) = 12
empty holds target? no
caught std::bad_function_call
[task] lambda
[task] bind
sorted desc: 5 4 3 2 1
```

> `sizeof` 不能直接作用于 lambda 表达式（`sizeof([] {})` 非法），要先绑定到变量再取。

## 延伸

- [C++17 声明语法与内存布局](./declaration-syntax.md)：成员函数指针为什么不是普通地址
- [第 12 章：引用与指针](./learncpp/ch12-references-pointers.md)：值类别与引用捕获的前提
- [第 22 章：移动与智能指针](./learncpp/ch22-move-smart-pointers.md)：`std::function` 捕获所有权时的选择
