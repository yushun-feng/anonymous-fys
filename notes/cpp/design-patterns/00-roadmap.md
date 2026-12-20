---
title: 设计模式 · 学习路线（GoF）
topic: cpp
tags: [cpp, design-patterns, gof, roadmap]
order: 0
listed: true
---

# 设计模式 · 学习路线

**范围**：经典 **GoF 23 种**设计模式，以 **C++** 写最小可懂示例；与站内 [架构 · 十大核心架构模式](#/note/architecture/awesome-architecture/content/tutorial/04-十大核心架构模式) 区分——这里是 **类/对象级** 复用套路。

**导航**：首页筛选 **Topic → C++**，系列文件夹 `design-patterns`。本页为索引；正文按下面表格**一篇一篇加**（你我说好写哪章，再落笔）。

---

## 先读什么（建议顺序）

1. **00** 本路线（你在读）
2. **01** 导论 → **10–14 创建型**（已完成）
3. **结构型** → **行为型**（待写）
4. 想串医疗/设备场景时，在对应章文末加「设备联想」小节即可（可选）

---

## 章节地图

状态：**待写** = 尚无笔记；**已有** = 可点进阅读。

### 导论

| order | 笔记 | 状态 |
|------:|------|------|
| 1 | [01 · 什么是设计模式](./01-what-are-patterns.md) | 已有 |

### 创建型（Creational）

| order | 模式 | 笔记 | 状态 |
|------:|------|------|------|
| 10 | 单例 Singleton | [10-singleton](./10-singleton.md) | 已有 |
| 11 | 工厂方法 Factory Method（虚拟构造） | [11-factory-method](./11-factory-method.md) | 已有 |
| 12 | 抽象工厂 Abstract Factory | [12-abstract-factory](./12-abstract-factory.md) | 已有 |
| 13 | 建造者 Builder | [13-builder](./13-builder.md) | 已有 |
| 14 | 原型 Prototype | [14-prototype](./14-prototype.md) | 已有 |

### 结构型（Structural）

| order | 模式 | 笔记 | 状态 |
|------:|------|------|------|
| 20 | 适配器 Adapter | [20-adapter](./20-adapter.md) | 待写 |
| 21 | 桥接 Bridge | [21-bridge](./21-bridge.md) | 待写 |
| 22 | 组合 Composite | [22-composite](./22-composite.md) | 待写 |
| 23 | 装饰 Decorator | [23-decorator](./23-decorator.md) | 待写 |
| 24 | 外观 Facade | [24-facade](./24-facade.md) | 待写 |
| 25 | 享元 Flyweight | [25-flyweight](./25-flyweight.md) | 待写 |
| 26 | 代理 Proxy | [26-proxy](./26-proxy.md) | 待写 |

### 行为型（Behavioral）

| order | 模式 | 笔记 | 状态 |
|------:|------|------|------|
| 30 | 责任链 Chain of Responsibility | [30-chain-of-responsibility](./30-chain-of-responsibility.md) | 待写 |
| 31 | 命令 Command | [31-command](./31-command.md) | 待写 |
| 32 | 解释器 Interpreter | [32-interpreter](./32-interpreter.md) | 待写 |
| 33 | 迭代器 Iterator | [33-iterator](./33-iterator.md) | 待写 |
| 34 | 中介者 Mediator | [34-mediator](./34-mediator.md) | 待写 |
| 35 | 备忘录 Memento | [35-memento](./35-memento.md) | 待写 |
| 36 | 观察者 Observer | [36-observer](./36-observer.md) | 待写 |
| 37 | 状态 State | [37-state](./37-state.md) | 待写 |
| 38 | 策略 Strategy | [38-strategy](./38-strategy.md) | 待写 |
| 39 | 模板方法 Template Method | [39-template-method](./39-template-method.md) | 待写 |
| 40 | 访问者 Visitor | [40-visitor](./40-visitor.md) | 待写 |

---

## 每篇正文约定（后面统一按此写）

- **问题**：什么坏味道 / 什么扩展点
- **结构**：角色表 + 一张 ASCII 或 Mermaid 类图（保持短小）
- **C++ 最小示例**：现代 C++（`unique_ptr`、避免裸单例滥用）
- **代价**：何时过度设计
- **相关**：链到 LearnCpp / 架构模板里提过的同一概念（若有）

---

## 相关专题

- [LearnCpp 路线](../learncpp/00-roadmap.md)（OOP、智能指针）
- [架构 · 十大核心架构模式](#/note/architecture/awesome-architecture/content/tutorial/04-十大核心架构模式)

---

**下一步**：结构型 **20–26** 或行为型指定章节——你回复「结构型」或具体编号即可。