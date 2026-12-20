---
title: Making Software · 伴读架
topic: graphics
tags: [making-software, graphics, roadmap]
order: 0
listed: true
source: Dan Hollick / Making Software
sourceUrl: https://www.makingsoftware.com/
---

# Making Software · 本站怎么读

[Making Software](https://www.makingsoftware.com/) 是 Dan Hollick 的**付费数字书**（非开源）。本站**不会**镜像正文、插图或代码摘录，只做三件事：

1. **[#/making-software](#/making-software)**：按公开目录分组，链到官方各章。
2. **`notes/graphics/making-software/study/`**：公开仓库里的**读书笔记**骨架。
3. **`private/making-software/zh/`**：**仅本机**的中文整理（`npm run sync:making-software-zh`），不进 Git。
4. **阅读进度**：与现有笔记一样，走浏览器本机 `reading-progress`。

## 合规提醒

购买与阅读请走 [Early access](https://www.makingsoftware.com/early-access)。条款允许在个人/商业项目中使用书中的**概念与代码片段**，但**禁止**转载、爬取或再分发全书内容。见 [Terms](https://www.makingsoftware.com/terms) 与 [#/note/graphics/making-software/ATTRIBUTION](#/note/graphics/making-software/ATTRIBUTION)。

## 逐步整合（建议节奏）

| 阶段 | 你做 | 我帮 |
|------|------|------|
| 1 | 在官方站读完一章 | 维护 `chapters.json` 目录与 `#/making-software` 展台 |
| 2 | `npm run scaffold:making-software -- <slug>` + `npm run sync:making-software-zh` | 笔记骨架 + 本机中文空位 |
| 3 | 在 `private/.../zh/<slug>.md` 用自己的话写中文 | 站内「笔记 + 中文」自动拼接 |
| 4 | 发现官方 slug 变更 | 改 `chapters.json` 一行即可 |

## 相关展台

- [#/making-software](#/making-software) · [#/shader](#/shader) · [#/gpu](#/gpu) · [#/csapp](#/csapp)