---
title: Awesome Architecture 阅读架
topic: architecture
tags: [architecture, awesome-architecture, roadmap]
order: 0
listed: true
source: study8677/awesome-architecture
sourceUrl: https://github.com/study8677/awesome-architecture
---

# 架构图谱 · 阅读架

上游为 [study8677/awesome-architecture](https://github.com/study8677/awesome-architecture)（在线：[study8677.github.io/awesome-architecture](https://study8677.github.io/awesome-architecture/)）：**教程** + **架构模板** + **端到端案例**，强调架构取舍与判断，而非语法清单。

## 本站怎么用

| 入口 | 说明 |
|------|------|
| [#/architecture](#/architecture) | 按教程 / 模板 / 案例分组的阅读目录 |
| 正文 | `notes/architecture/awesome-architecture/content/`，按需懒加载 |
| 官方站 | 可交互双语阅读、图表与站内搜索（见上游 Pages） |

## 建议路径

1. **教程**：从「架构思维」到分布式、AI 原生、技术选型（约 40 章）
2. **模板**：对照真实系统架构地图（电商、IM、RAG、推理服务等）
3. **案例**：从 0 到上线再到压力的完整推演

## 同步

```bash
npm run sync:architecture
```

默认读取 `vendor/awesome-architecture-main`（`ARCH_SRC` 可覆盖）。可用 shallow clone：

```bash
git clone --depth 1 https://github.com/study8677/awesome-architecture.git vendor/awesome-architecture-main
```

## 相关展台

- [#/csapp](#/csapp) · [#/opensource](#/opensource) · [#/ai](#/ai)
