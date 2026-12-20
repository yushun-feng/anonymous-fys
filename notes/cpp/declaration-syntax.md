---
title: 声明语法结构：从说明符到声明符
tags: [cpp, c, syntax, declaration, reference]
topic: cpp
updated: 2026-12-19
---

# 声明语法结构：从说明符到声明符

> 本文按「声明由哪几块拼成」来组织，用于查语法、读复杂声明。
> 声明与定义的区别、前向声明与 ODR 见 [第 2 章：函数与多文件](#/note/cpp/learncpp/ch02-functions-files)；
> 跨文件共享与链接属性见 [第 7 章：作用域、生命周期与链接](#/note/cpp/learncpp/ch07-scope-duration-linkage)。

## 声明的核心结构

一条声明可以拆成四个部分：

**存储类区分符** + **类型限定词** + **类型区分符** + **声明符（含指针/引用限定）** + 可选初始化

标准里的讲法是「声明说明符序列（decl-specifier-seq）+ 初始化声明符列表（init-declarator-list）」：

```
decl-specifier-seq  init-declarator-list ;
```

| 组成 | 英文 | 作用 | 例子 |
|------|------|------|------|
| 存储类区分符 | storage-class-specifier | 生命周期、作用域、链接属性 | `extern` `static` `thread_local` |
| 类型限定词 | cv-qualifier | 修饰类型/对象属性 | `const` `volatile` |
| 类型区分符 | type-specifier | 基础类型或复合类型 | `int` `struct Node` `auto` |
| 声明符 | declarator | 名字 + 修饰它的符号 | `p` `*p` `a[10]` `f(int)` |

## 1. 存储类区分符

决定**生命周期、作用域、链接属性**：

- `extern`：声明「别处有定义」，外部链接
- `static`：文件作用域时是内部链接；块作用域时是静态存储期
- `auto`：C 里是「自动存储期」；**C++11 起已变成类型区分符**（占位符类型，由初始化推导）
- `register`：C 里建议放寄存器；C++11 起无实际语义，C++17 已移除
- `typedef`：标准归在存储类区分符里，但现代 C++ 一律用 `using`

C++ 追加：

- `thread_local`（C++11）：线程存储期
- `constexpr` / `consteval` / `constinit`（C++11/20）：编译期求值或静态初始化

```cpp
extern int g_count;        // 声明，定义在别处
static int s_fileLocal;    // 本翻译单元私有
thread_local int t_cache;  // 每个线程一份
```

这些关键字决定的**四种存储期**（自动 / 静态 / 线程 / 动态）在生命周期、创建销毁时机上的差异，见 [第 7 章：作用域、生命周期与链接](#/note/cpp/learncpp/ch07-scope-duration-linkage)。

## 2. 类型限定词

修饰类型或对象属性，可加在类型名上，也可加在指针/引用声明符里：

- `const`：不可修改（对象或所指对象）
- `volatile`：禁止编译器优化掉对该对象的读写

`const` 的位置决定它修饰谁，这是声明语法里最容易读错的地方：

```cpp
const int  a = 1;       // a 本身是 const
int const  b = 1;       // 同上，写法等价
const int* p1;          // 指向 const int 的指针：*p1 不能改
int* const p2 = &x;     // const 指针：p2 不能改，*p2 可以
const int* const p3;    // 两者都不能改
```

读法：从名字出发，先看右边，再看左边，遇到括号反向。

## 3. 类型区分符

基础类型与复合类型：

- 基础类型：`void` `bool` `char` `int` `float` `double` 及 `signed/unsigned/short/long` 组合
- 复合类型：`struct` / `class` / `union` / `enum` 及其类型名，以及 `enum class`
- 占位符类型（C++）：`auto` `decltype(expr)`

```cpp
struct Node { int next; };
enum class Color : unsigned char { Red, Green };

auto   n = 42;              // 由初始化推导为 int
decltype(n)  m = 0;         // 与 n 同类型
```

## 4. 声明符

声明符 = **标识符 + 修饰它的符号**。四种基本构件：

| 构件 | 形式 | 含义 |
|------|------|------|
| 标识符 | `name` | 变量名 / 函数名 |
| 指针声明符 | `*p` | 指针 |
| 引用声明符（C++） | `&r` / `&&rr` | 左值 / 右值引用 |
| 数组声明符 | `a[N]` | 数组 |
| 函数声明符 | `f(params)` | 函数 |

### 组合与限定词位置

- `*` 后面可以跟 cv 限定词，修饰**指针本身**：`int* const p`
- `&` 后面同理：`int& const` 在 C++ 里非法（引用本身不可重绑定），但 `const int&` 合法，修饰被引用对象
- 数组/函数声明符是**后置**的，优先级高于 `*`；要改变结合方式必须加括号

```cpp
int*   a[10];      // 10 个 int*：[] 先结合
int  (*b)[10];     // 指向「10 个 int 的数组」的指针
int*   f(int);     // 返回 int* 的函数
int  (*g)(int);    // 指向「int(int)」的函数指针
int (*(*h)(int))[10];  // 返回「指向 10 个 int 数组的指针」的函数指针
```

`h` 的读法：`h` 是 → 指针 → 指向函数（参数 `int`）→ 返回指针 → 指向「10 个 int 的数组」。

## 内存视角：声明怎么落到栈上

抽一段同时含四种限定组合的代码：

```cpp
int        x   = 42;
const int  cx  = 7;
int*       p   = &x;
int* const cp  = &x;
const int* pcx = &cx;
int        arr[3] = {1, 2, 3};
```

### 栈布局（64 位，地址为示意）

| 地址 | 字节 | 内容 | 声明 | 运行时能否改 |
|------|------|------|------|--------------|
| `0x7ffd3a20` | 4 | `42` | `int x` | 值可改 |
| `0x7ffd3a24` | 4 | `7` | `const int cx` | 值不可改 |
| `0x7ffd3a28` | 8 | `0x7ffd3a20` | `int* p` | 指针可改，`*p` 可改 |
| `0x7ffd3a30` | 8 | `0x7ffd3a20` | `int* const cp` | 指针不可改，`*cp` 可改 |
| `0x7ffd3a38` | 8 | `0x7ffd3a24` | `const int* pcx` | 指针可改，`*pcx` 不可改 |
| `0x7ffd3a40` | 12 | `1, 2, 3` | `int arr[3]` | 元素可改，`arr` 不可改 |

关键点：**`const` 不占任何字节，也不改变布局**。`p` 和 `cp` 在内存里都是 8 字节的地址，差别只存在于编译期——编译器据此决定允许哪些写入。

```cpp
sizeof(x);    // 4
sizeof(cx);   // 4   ← 和 x 完全一样
sizeof(p);    // 8
sizeof(cp);   // 8   ← 和 p 完全一样
sizeof(pcx);  // 8
sizeof(arr);  // 12  ← 数组不退化时才拿得到总大小
sizeof(&arr); // 8   指向整个数组的指针
```

### 指针指向关系

```mermaid
graph LR
  subgraph stack["栈帧（地址示意）"]
    x["int x = 42<br/>0x7ffd3a20"]
    cx["const int cx = 7<br/>0x7ffd3a24"]
    p["int* p<br/>0x7ffd3a28"]
    cp["int* const cp<br/>0x7ffd3a30"]
    pcx["const int* pcx<br/>0x7ffd3a38"]
  end
  p -->|可改指向| x
  cp -->|不可改指向| x
  pcx -->|可改指向| cx
```

### 数组 vs 指针：名字落到内存的区别

```text
int arr[3];   → 栈上 12 字节连续，没有单独的「arr 变量」
  +---------+---------+---------+
  | arr[0]  | arr[1]  | arr[2]  |
  |    1    |    2    |    3    |
  +---------+---------+---------+
  0x…a40     0x…a44     0x…a48
  arr 本身不是存储位置，只在表达式里退化为 0x…a40

int* p;       → 栈上 8 字节，装的是「另一个地址」
  +---------------------+
  |     0x7ffd3a20      |
  +---------------------+
            |
            v  另一块内存里的 42
```

所以 `int* a[10]` 是 10 个指针（占 80 字节），`int (*b)[10]` 是 1 个指针（占 8 字节）——声明符的结合方式直接决定内存体积。

### 引用与函数指针

```cpp
int& r = x;        // 底层通常是一个隐式 const 指针
sizeof(r);         // 4，不是 8：sizeof 作用于引用得到被引用类型
int (*g)(int);     // 8 字节，存的是代码段里某条指令的地址
```

引用在语法层不占独立对象，但实现上多半是一个指针；函数指针则是普通数据指针，指向代码段。

> 想看动态效果：站内 [`#/memory`](#/memory) 可单步看栈/堆布局与地址变化，[`#/pointers`](#/pointers) 用槽位图演示指针赋值与解引用。

## 公式化语法

```cpp
[存储类区分符] [类型限定词 / 其他说明符] [类型区分符] 声明符 [初始化];
```

一个完整拆解：

```cpp
static const int *const p = nullptr;
```

| 片段 | 成分 |
|------|------|
| `static` | 存储类区分符（内部链接） |
| `const` | 类型限定词（修饰 `int`，即 `*p` 不可写） |
| `int` | 类型区分符 |
| `*const p` | 声明符：`*` + 修饰指针本身的 `const` + 标识符 `p` |
| `= nullptr` | 初始化器（**不属于**声明符） |

### 位置校正

一个常见的手写误区是把「类型限定词」放在声明符之后当成独立槽位：

```cpp
// 不存在的形式
[存储类] [类型区分符] [声明符] [类型限定词]
```

C/C++ 里 cv 限定词只有两个合法落点：

1. **说明符序列内**，修饰整个类型：`const int x`
2. **指针运算符之后**，修饰指针/引用本身：`int *const p`

它不会出现在声明符末尾。例外是成员函数的**后缀 const**（`int size() const;`），那是函数声明符的一部分，修饰隐式的 `this` 指向对象，语义和「声明符后跟限定词」不同。

## C++ 扩展说明符

`mutable` 只用于类的非静态数据成员，允许在 `const` 成员函数内修改；它不是存储类区分符，而是声明说明符序列中的一员：

```cpp
class Cache {
    mutable int hits_ = 0;
public:
    int hits() const { return ++hits_; }  // const 成员函数内可改
};
```

## 一页速查

```cpp
// 声明 vs 定义
int add(int, int);              // 声明（形参名可省）
int add(int a, int b) { return a + b; }  // 定义

// 别名
using Int = int;                // 现代写法
typedef int Int;                // C 风格

// 指向函数的数组 / 返回指针的函数
void (*handlers[4])(int);
int* (*factory())(void);

// 成员函数限定
struct S {
    void f() const;             // 不修改对象状态
    void g() &;                  // 仅左值对象可调用（C++11）
    void h() &&;                 // 仅右值对象可调用
};
```

## 相关笔记

- [第 2 章：函数与多文件](#/note/cpp/learncpp/ch02-functions-files)：声明 vs 定义、前向声明、翻译单元
- [第 7 章：作用域、生命周期与链接](#/note/cpp/learncpp/ch07-scope-duration-linkage)：`extern`、内部/外部链接、`inline` 变量
- [第 14–15 章：类](#/note/cpp/learncpp/ch14-15-classes)：成员声明、`const` 成员函数、`mutable`
