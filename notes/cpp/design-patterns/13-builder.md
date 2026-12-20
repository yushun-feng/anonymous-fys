---
title: 13 · 建造者 Builder
topic: cpp
tags: [cpp, design-patterns, creational, builder]
order: 13
listed: true
---

# 13 · 建造者 Builder

[← 12 抽象工厂](./12-abstract-factory.md) · [14 原型 →](./14-prototype.md)

## 问题

对象有很多 **可选字段 / 多步配置**（曝光参数、kV、mA、滤过、重建层厚…），若用构造函数传 12 个参数或巨型 `struct` 初始化，可读性与不变量校验都差。

## 意图

**分步构建** 复杂对象，最后同一出口 `build()` 做校验；同一构建过程可产出不同表示（不同 preset）。

## 结构

| 角色 | 职责 |
|------|------|
| Builder | 链式或分步 `setX()` |
| Director（可选） | 固定组装顺序 |
| Product | 不可变或难变的结果对象 |

## C++：链式 Builder + `build()` 校验

```cpp
class AcquisitionPreset {
public:
  struct Params {
    int kvp{};
    double ma{};
    double slice_mm{};
    bool edge_enhance{};
  };

  class Builder {
  public:
    Builder& kvp(int v) { p_.kvp = v; return *this; }
    Builder& ma(double v) { p_.ma = v; return *this; }
    Builder& sliceMm(double v) { p_.slice_mm = v; return *this; }
    Builder& edgeEnhance(bool on) { p_.edge_enhance = on; return *this; }

    AcquisitionPreset build() const {
      if (p_.kvp <= 0 || p_.ma <= 0)
        throw std::invalid_argument("kvp/ma required");
      return AcquisitionPreset{p_};
    }

  private:
    Params p_{};
  };

  static Builder builder() { return Builder{}; }
  const Params& params() const { return params_; }

private:
  explicit AcquisitionPreset(Params p) : params_(p) {}
  Params params_;
};

// 使用
auto preset = AcquisitionPreset::builder()
                 .kvp(120)
                 .ma(200.0)
                 .sliceMm(1.25)
                 .build();
```

C++17 起也可用 **命名参数** 惯用法（`Preset{.kvp=120, .ma=200}`）部分替代 Builder；字段再多、校验复杂时 Builder 仍更清晰。

## 代价

- 多一层类型；简单 `struct` 直接聚合初始化更合适。
- Director 若写死太多步骤，换流程又要改 Director。

## 设备联想

「拍图向导」分步收集参数，最后 `build()` 下发 Server——避免中间态半成品对象被误用。

## 相关

- [工厂方法](./11-factory-method.md)（创建**一种**对象；Builder 强调**步骤**）