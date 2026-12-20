---
title: 11 · 工厂方法 Factory Method（虚拟构造函数）
topic: cpp
tags: [cpp, design-patterns, creational, factory, virtual-constructor]
order: 11
listed: true
---

# 11 · 工厂方法 Factory Method（虚拟构造函数）

[← 10 单例](./10-singleton.md) · [12 抽象工厂 →](./12-abstract-factory.md)

## 定义（记这句）

**工厂方法模式**：在 **父类** 中提供一个 **创建对象的方法**（通常是 `protected virtual` 的 `create…()`），由 **子类** 决定 **实例化哪一种具体对象**；调用方走父类里的模板流程，不直接 `new` 具体派生类。

```text
父类：  operation() { auto p = createProduct(); …使用 p… }
       createProduct() = 0;          ← 创建对象的“钩子”
子类：  createProduct() override { return new 具体产品; }
```

这就是 GoF 里 **「把实例化推迟到子类」**；C++ 里该钩子不能是虚 **构造** 函数，所以用虚 **工厂方法** 实现，也叫 **虚拟构造函数**。

## 类比图 · 物流（工厂方法）

![工厂方法：陆上物流 / 海上物流各建自己的运输工具](cpp/design-patterns/factory-method-logistics.png)

| 画面 | 模式角色 |
|------|----------|
| 总大楼 **LOGISTICS / 物流**，统一接单、发货流程 | **Creator（父类）**：`shipOrder()` 里调 `createTransport()` |
| 左翼 **ROAD LOGISTICS / 陆上物流** | **ConcreteCreator**：陆上子类 |
| 右翼 **SEA LOGISTICS / 海上物流** | **ConcreteCreator**：海上子类 |
| 后方吊机把货装到对应线路 | **工厂方法** `createTransport()`：子类决定造什么 |
| 公路上的 **卡车** | **ConcreteProduct**（面向「陆运」接口） |
| 水道上的 **货船** | **ConcreteProduct**（面向「海运」接口） |
| 上方待运货物（箱、罐、管） | 调用方只关心 **抽象产品** `Transport`，不关心卡车还是船 |

同一套 **发货业务**（父类 `operation`），**陆上分部** 工厂方法返回卡车，**海上分部** 返回货船——调用方不必写 `if (海运) new Ship`。

## 为什么叫「虚拟构造函数」

C++ **没有虚构造函数**：构造时对象的动态类型尚未完全建立，不能在基类构造里用 `virtual` 去选择子类类型。

你真正想要的是：

> 在 **只知道基类接口/基类指针** 时，也能 **创建出正确的派生类对象**。

惯用法：在基类里声明 **`virtual` 的创建函数**（常叫 *virtual constructor*，或 *virtual copy constructor* 当返回副本时）。GoF 把它命名成 **工厂方法**——由 **子类决定实例化哪一个产品类**。

| 说法 | 典型 API | 创建的是 |
|------|----------|----------|
| 虚拟构造函数（创建） | `virtual Product* create() const = 0` | **新对象** |
| 虚拟拷贝构造（克隆） | `virtual Product* clone() const = 0` | **已有对象的副本** → 见 [14 原型](./14-prototype.md) |

本篇只谈 **创建新对象** 的工厂方法。

## 问题（坏味道）

```cpp
// 调用方依赖具体类 —— 每加一种规划器就要改这里
std::unique_ptr<MotionPlanner> makePlanner(std::string_view name) {
  if (name == "random_depth") return std::make_unique<RandomDepthPlanner>();
  if (name == "rrt") return std::make_unique<RrtPlanner>();
  throw std::runtime_error("unknown");
}
```

- `if/switch` 和 **业务代码** 缠在一起，违反开闭原则。
- 单元测试难以只换「创建策略」而不动 `runPipeline`。

## 意图（与定义一一对应）

| 定义里的词 | GoF 角色 |
|------------|----------|
| 父类 + 创建方法 | **Creator** 声明 `createProduct()`，在 `operation()` 里调用 |
| 子类决定实例化谁 | **ConcreteCreator** 重写 `createProduct()` |
| 被创建的对象 | **Product** / **ConcreteProduct** |

调用方只依赖 Creator 的 `operation()`，具体 `new` 哪个派生类由 **子类工厂方法** 决定——父类管流程，子类管 **实例化哪一种**。

## 结构（GoF）

| 角色 | 职责 |
|------|------|
| Product | 抽象产品 |
| ConcreteProduct | 具体产品 |
| Creator | 使用产品；声明 `createProduct()`（可带默认实现） |
| ConcreteCreator | 重写 `createProduct()`，`new` 具体产品 |

```mermaid
classDiagram
  class Creator {
    +operation()
    #createProduct()* Product
  }
  class ConcreteCreator {
    #createProduct() Product
  }
  class Product
  class ConcreteProduct
  Creator <|-- ConcreteCreator
  Product <|-- ConcreteProduct
  ConcreteCreator ..> ConcreteProduct : createProduct
  Creator ..> Product : uses
```

## 写法 A：工厂在 Creator 上（经典）

产品自己带「谁能创建我」的 hierarchy，适合 **同一类族里 Creator 与 Product 一一配对**。

```cpp
class Document {
public:
  virtual ~Document() = default;
  virtual void open(const std::string& path) = 0;
};

class PdfDocument : public Document {
public:
  void open(const std::string& path) override { /* ... */ }
};

// Creator = Application；不同应用子类创建不同 Document
class Application {
public:
  virtual ~Application() = default;
  void run(const std::string& path) {
    auto doc = createDocument();  // 虚拟构造函数入口
    doc->open(path);
    current_ = std::move(doc);
  }

protected:
  virtual std::unique_ptr<Document> createDocument() const = 0;

  std::unique_ptr<Document> current_;
};

class PdfApplication final : public Application {
protected:
  std::unique_ptr<Document> createDocument() const override {
    return std::make_unique<PdfDocument>();
  }
};
```

`Application::run` 是 **模板方法**：流程固定，**哪种子类文档** 由 `PdfApplication` 的虚工厂决定。

## 写法 B：独立 Factory 接口（更常用）

创建逻辑单独成 `PlannerFactory`，与产品树解耦——设备软件里更常见（算法插件、协议插件）。

```cpp
struct MotionPlanner {
  virtual ~MotionPlanner() = default;
  virtual bool plan() = 0;
};

struct RandomDepthPlanner : MotionPlanner {
  bool plan() override { return true; }
};

struct RrtPlanner : MotionPlanner {
  bool plan() override { return true; }
};

class PlannerFactory {
public:
  virtual ~PlannerFactory() = default;
  virtual std::unique_ptr<MotionPlanner> create() const = 0;
};

class RandomDepthFactory final : public PlannerFactory {
public:
  std::unique_ptr<MotionPlanner> create() const override {
    return std::make_unique<RandomDepthPlanner>();
  }
};

void runPipeline(const PlannerFactory& factory) {
  auto planner = factory.create();
  planner->plan();
}
```

配置或 UI 选定 `RandomDepthFactory` 实例，注入 `runPipeline`——**构造权** 与 **使用权** 分离。

## 和「简单工厂」「抽象工厂」别混

| 模式 | 谁选具体类 | 典型形态 |
|------|------------|----------|
| **简单工厂**（不是 GoF 23） | 一个集中函数/`switch` | `makePlanner(name)` |
| **工厂方法** | **子类 / 虚函数** 重写 `create` | `ConcreteCreator::createProduct()` |
| **抽象工厂** | 一次创建 **多个** 配套产品 | `makeClient()` + `makeCalibrator()` → [12](./12-abstract-factory.md) |

工厂方法解决：**一种产品、多种具体类、谁创建要可替换**。

## 编译期替代（无虚构造）

类型在编译期已知、不需要运行时插件时：

```cpp
template <typename PlannerT>
std::unique_ptr<MotionPlanner> makePlanner() {
  static_assert(std::is_base_of_v<MotionPlanner, PlannerT>);
  return std::make_unique<PlannerT>();
}
```

这是 **静态工厂 / 模板工厂**，不是 GoF 工厂方法，但可替代大量「只有一个实现」的场景。

## 注册表（字符串 → 工厂）—— 工厂方法的工程延伸

产品类型会动态增加时，常用 `unordered_map<string, unique_ptr<PlannerFactory>>`，仍在 **create() 多态** 上，只是选择用配置键而非子类：

```cpp
using FactoryPtr = std::unique_ptr<PlannerFactory>;
std::unordered_map<std::string, FactoryPtr> registry;

void registerPlanner(std::string key, FactoryPtr f) {
  registry[key] = std::move(f);
}

std::unique_ptr<MotionPlanner> createPlanner(const std::string& key) {
  auto it = registry.find(key);
  if (it == registry.end()) throw std::invalid_argument(key);
  return it->second->create();
}
```

## 代价

- 每多一种产品，往往多一个 **ConcreteCreator** 或注册项——类文件变多。
- 仅有一种实现、且不替换：**直接 `make_unique`**，不要上虚工厂。
- 别和 **策略模式** 混淆：工厂方法关心 **谁创建对象**；策略关心 **对象已有之后换哪套算法**（[38 策略](./38-strategy.md)，尚未撰写）。

## 设备联想

- **路径规划可插拔**：`PlannerFactory::create()` 对应「虚拟构造函数」；配置里写 `random_depth`，绑 `RandomDepthFactory`，`runPipeline` 不变。
- **禁止** 在 Server 运动控制主循环里散落 `new XxxPlanner()`——创建集中在一处，联调与单测可注入 `FakePlannerFactory`。

## 自检

- [ ] 能说清：**C++ 没有虚构造**，用虚 `create()` 代替
- [ ] 能区分：简单工厂 `switch` vs 工厂方法 **虚函数推迟到子类**
- [ ] 能写：`unique_ptr` + 虚析构 + `const` 工厂方法

## 相关

- [01 导论](./01-what-are-patterns.md) · [14 原型](./14-prototype.md)（虚 **拷贝**：`clone()`）
- [LearnCpp ch22 · 工厂返回 unique_ptr](../learncpp/ch22-move-smart-pointers.md)