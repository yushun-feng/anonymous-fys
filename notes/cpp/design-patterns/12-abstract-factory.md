---
title: 12 · 抽象工厂 Abstract Factory
topic: cpp
tags: [cpp, design-patterns, creational, abstract-factory]
order: 12
listed: true
---

# 12 · 抽象工厂 Abstract Factory

[← 11 工厂方法](./11-factory-method.md) · [13 建造者 →](./13-builder.md)

## 问题

不仅要创建 **一种** 产品，还要保证 **一整套配套**（UI 主题：按钮+文本框；或 **探测器系列**：采集客户端 + 校正模块 + 日志格式）**风格一致**，且调用方不碰具体厂商类名。

## 意图

提供一个接口，用于创建 **相关或依赖对象的家族**，而不指定具体类。

## 与工厂方法

| | 工厂方法 | 抽象工厂 |
|--|----------|----------|
| 焦点 | 一种产品 | **多个产品** 成族 |
| 典型 API | `createPlanner()` | `createClient()` + `createCalibrator()` |

```mermaid
classDiagram
  class AbstractFactory {
    +createClient()* IClient
    +createCalibrator()* ICalibrator
  }
  class VendorAFactory
  class VendorBFactory
  AbstractFactory <|-- VendorAFactory
  AbstractFactory <|-- VendorBFactory
```

## C++ 示意（多 SDK 家族）

```cpp
struct IDetectorClient {
  virtual ~IDetectorClient() = default;
  virtual bool connect(const std::string& host) = 0;
};

struct IGainCalibrator {
  virtual ~IGainCalibrator() = default;
  virtual void loadTable(const std::string& path) = 0;
};

struct DetectorToolkit {
  virtual ~DetectorToolkit() = default;
  virtual std::unique_ptr<IDetectorClient> makeClient() = 0;
  virtual std::unique_ptr<IGainCalibrator> makeCalibrator() = 0;
};

struct VendorAToolkit final : DetectorToolkit {
  std::unique_ptr<IDetectorClient> makeClient() override { /* A 版 */ return nullptr; }
  std::unique_ptr<IGainCalibrator> makeCalibrator() override { /* A 版 */ return nullptr; }
};

void bootstrap(DetectorToolkit& kit) {
  auto client = kit.makeClient();
  auto cal = kit.makeCalibrator();
  (void)client;
  (void)cal;
}
```

配置里选 `VendorAToolkit` 或 `VendorBToolkit` 一次，避免 A 的 client 配 B 的 calibrator。

## 代价

- 新增 **产品种类**（如再加 `IDoseLogger`）要改抽象工厂接口——违反开闭时可改用注册表 + 字符串键（已是另一种形态）。
- 族很少、产品很少时，一个模块里两个 `make_*` 函数就够，不必抽象工厂。

## 设备联想

PC 端换探测器厂商：整包换 `DetectorToolkit` 实现，Server 与 UI 仍依赖接口。

## 相关

- 站内 [AI 网关 · 适配器](#/note/architecture/awesome-architecture/content/templates/ai-gateway/README)（架构层「多供应商」思路，常配合工厂族）