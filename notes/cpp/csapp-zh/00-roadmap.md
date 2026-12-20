---
title: CSAPP 中文阅读（SunnyMaria 镜像）
topic: cpp
tags: [csapp, csapp-zh, systems, roadmap]
order: 0
listed: true
source: SunnyMaria/csapp-zh-markdown
sourceUrl: https://github.com/SunnyMaria/csapp-zh-markdown
---

# CSAPP 中文 Markdown · 站内阅读架

正文来自社区整理仓库 [SunnyMaria/csapp-zh-markdown](https://github.com/SunnyMaria/csapp-zh-markdown)（CSAPP 第三版中文 Markdown + 练习题答案 + 实验说明）。本站通过 `scripts/sync-csapp-zh.mjs` 镜像到 `notes/cpp/csapp-zh/content/`，图片链到原作者 Pages CDN。

**阅读入口：** [#/csapp](#/csapp)（章节目录 · 实验 · 继续阅读）

## 建议路径

1. [前言 · 整章](#/note/cpp/csapp-zh/content/preface/chapter) 或 [目录](#/note/cpp/csapp-zh/content/preface/README)
2. 第 1–6 章（程序结构与执行）→ 配合 [#/memory](#/memory)、[#/pointers](#/pointers)
3. 第 7–9 章（链接、ECF、虚存）→ 配合 [#/linux](#/linux)
4. 第 10–12 章（I/O、网络、并发）→ 配合 [#/protocols](#/protocols)
5. 实验说明见 [#/csapp](#/csapp)「实验」分组

## 与 LearnCpp 的关系

- **LearnCpp**：语言与 OOP 主轴（见 [LearnCpp 路线](../learncpp/00-roadmap.md)）
- **CSAPP**：体系结构、链接、内存、并发与系统调用直觉

## 同步与版权

- 更新上游：`npm run sync:csapp`（需 `vendor/csapp-zh-markdown-main` 或设置 `CSAPP_SRC`）
- 请注明上游仓库；习题答案为原书授权内容，勿用于商业再分发
- OCR 基础致谢见上游 [Hansimov/csapp](https://github.com/Hansimov/csapp)
