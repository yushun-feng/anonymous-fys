---
title: 14 · 原型 Prototype
topic: cpp
tags: [cpp, design-patterns, creational, prototype]
order: 14
listed: true
---

# 14 · 原型 Prototype

[← 13 建造者](./13-builder.md) · [路线 · 结构型从 20 适配器起](./00-roadmap.md)

## 问题

创建对象成本 **高**（从模板加载大配置、解析复杂协议描述），或希望新对象与某个 **已调好** 的实例同起点，而不是从默认构造再设 20 个字段。

## 意图

用 **克隆** 已有实例来创建新对象，而不是 `new` 具体类名。

## 结构

| 角色 | 职责 |
|------|------|
| Prototype | 声明 `clone()` |
| ConcretePrototype | 实现深/浅拷贝 |

```mermaid
classDiagram
  class Prototype {
    +clone()* unique_ptr~Prototype~
  }
  class ConcretePrototype
  Prototype <|-- ConcretePrototype
```

## C++：`clone()` 与多态

```cpp
struct ScanProtocol : Prototype {
  virtual ~ScanProtocol() = default;
  virtual std::unique_ptr<ScanProtocol> clone() const = 0;
  int kvp{120};
  std::vector<double> table_mm;
};

struct ChestCtProtocol : ScanProtocol {
  std::unique_ptr<ScanProtocol> clone() const override {
    return std::make_unique<ChestCtProtocol>(*this);  // 深拷贝成员
  }
};

void tweakAndRun(const ScanProtocol& base) {
  auto derived = base.clone();
  derived->kvp = 100;
  // 用 derived 开新检查…
}
```

**注意**：类里有指针或 `shared_ptr` 共享资源时，默认复制可能是 **浅拷贝**；要明确定义深拷贝或禁止 `clone()` 用于不可共享状态。

标准库没有专门的 Prototype 类型，**拷贝构造 + 虚 `clone()`** 是惯用写法。也可把配置存成 JSON，用 **反序列化** 当「原型」——工程里很常见。

## 代价

- 深拷贝大对象贵；有时 **不可变共享 + 小范围 patch**（Builder / 函数式更新）更好。
- `clone()` 与切片：应对外返回 `unique_ptr<Prototype>`，不要按值复制基类。

## 设备联想

从「示教位 / 出厂标准协议」克隆一份，再微调 kV、范围，比每次从空协议填表少出错。

---

## 创建型小结

| 模式 | 记住一句 |
|------|----------|
| 单例 | 唯一实例，优先注入而非全局 |
| 工厂方法 | 谁 **创建** 一种产品 |
| 抽象工厂 | **一族** 产品配套 |
| 建造者 | **分步** 拼复杂对象 |
| 原型 | **复制** 已有对象为起点 |

**下一类**：结构型从 [20 · 适配器 Adapter](./20-adapter.md) 起（尚未撰写时链接仍指向路线表）。