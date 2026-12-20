---
title: "读书笔记 · 屏幕如何工作"
topic: graphics
tags: [making-software, study, pixels-and-color]
section: pixels-and-color
order: 10
listed: true
officialSlug: how-a-screen-works
source: Dan Hollick / Making Software
sourceUrl: https://www.makingsoftware.com/chapters/how-a-screen-works
---

# 读书笔记 · 屏幕如何工作

**官方本章（在浏览器里读）**：[how-a-screen-works](https://www.makingsoftware.com/chapters/how-a-screen-works)

本页不托管原书正文；`npm run dev` 时文末会拼接你本机 `private/making-software/zh/how-a-screen-works.md` 的中文整理。

## Pixels and Color · 第 1 章

| | |
|---|---|
| 上一章 | — |
| 下一章 | [#/note/graphics/making-software/study/color-spaces-models-and-gamuts](color-spaces-models-and-gamuts) |
| 目录 | [#/making-software](#/making-software) |

## 读这一章时在找什么（原创提纲）

读 Dan Hollick 配图时，可以用下面清单对照，读完后把答案写进「我读到的要点」——**用自己的话**，不要整段复制官网。

1. **像素 → 子像素**：逻辑像素和 R/G/B 物理条纹的关系；不同排列（RGB / PenTile）会怎样影响锐利度。
2. **LCD vs 自发光**：亮度是背光 + 液晶透光，还是像素自己发光？对比度、黑位、HDR 峰值各受什么限制。
3. **驱动与灰阶**：数字 0–255（或 10bit）如何映射到电压/电流；为什么中间调往往要非线性（为下一章 gamma 埋伏笔）。
4. **整屏更新**：刷新率、扫描顺序跟拖影、频闪的直觉关系（不必记芯片型号）。
5. **叠层**：触摸、偏光、彩色滤光在剖面里各占哪一层（与后文 Touch screens 呼应）。

## 和本站展台

- [#/shader](#/shader)：片元着色器写的是「理想像素值」；真实屏幕还有伽马、色域与子像素几何。
- 本机扩展导读：见 `private/.../how-a-screen-works.md`（已写 LCD/OLED、子像素、刷新等原创提要）。

## 结构索引（对应官方叙事顺序）

1. CRT 史与原理 → 2. 像素/光栅的由来 → 帧缓冲 → 3. 矢量显示插曲 → 4. 透光 vs 自发光 → 5. LCD 逐层 → TN/IPS/VA → 分区调光 → 6. OLED 复合与 LEE → 7. Tandem / MicroLED → 8. 与后续色彩章的关系

`npm run dev` 时文末拼接本机 **原创中文概念笔记**（不是原书复制）：`private/making-software/zh/how-a-screen-works.md`。

## 我读到的要点

（用自己的话；勿把官网整章贴进 Git。）

## 想复现的小实验

- 用放大镜或手机微距看显示器：**子像素条纹**是否可见？和书中剖面对得上吗？
- 同一 JPG 在 OLED 与 LCD 上打开，黑场与高光是否不同？（现象即可，无需仪器。）

## 还不清楚的点

（待写）