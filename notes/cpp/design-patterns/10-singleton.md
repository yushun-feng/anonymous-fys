---
title: 10 · 单例 Singleton
topic: cpp
tags: [cpp, design-patterns, creational, singleton]
order: 10
listed: true
---

# 10 · 单例 Singleton

[← 01 导论](./01-what-are-patterns.md) · [路线](./00-roadmap.md) · [11 工厂方法 →](./11-factory-method.md)

## 问题

全局只需要 **一个实例**，且要能 **集中访问**（配置中心、日志网关、硬件访问仲裁）。但若到处 `getInstance()`，会变成隐式全局状态。

## 意图

保证类 **至多一个实例**，并提供全局访问点——**控制实例数量**，不是「方便偷懒全局变量」。

## 结构

| 角色 | 职责 |
|------|------|
| Singleton | 私有构造；静态方法返回唯一实例 |

```mermaid
classDiagram
  class Singleton {
    -Singleton()
    +instance() Singleton&
  }
```

## C++：优先「函数内 static」，慎用药膏式单例

```cpp
class AppConfig {
public:
  AppConfig(const AppConfig&) = delete;
  AppConfig& operator=(const AppConfig&) = delete;

  static AppConfig& instance() {
    static AppConfig cfg;  // C++11 起线程安全的一次初始化
    return cfg;
  }

  const std::string& dbPath() const { return db_path_; }
  void setDbPath(std::string p) { db_path_ = std::move(p); }

private:
  AppConfig() = default;
  std::string db_path_;
};
```

需要 **显式释放**（少见）时，再考虑 `unique_ptr` + 自定义 deleter；多数桌面/服务程序靠进程退出回收即可。

**更现代替代**：把依赖 **注入** 进来（构造函数参数），测试时换 mock——见 [LearnCpp ch07 全局状态警示](../learncpp/ch07-scope-duration-linkage.md)。

## 代价

| 优点 | 缺点 |
|------|------|
| 实例唯一、入口清晰 | 隐藏依赖，单元测试难 |
| 延迟初始化 | 多线程下若手写 double-checked 易错（用 Meyers singleton 或注入） |

## 设备联想（可选）

「整机只连一个控制 Server」有时用单例式网关；若多实例测试/模拟并行，应改为 **显式上下文对象** 注入各模块，而不是静态单例。

## 相关

- [工厂方法 · 虚拟构造函数](./11-factory-method.md)（用多态 `create()` 代替直接 `new` 具体类）