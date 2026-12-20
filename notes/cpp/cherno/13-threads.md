---
title: Cherno：线程与计时
tags: [cpp, cherno, threads]
topic: cpp
updated: 2026-12-20
source: https://www.youtube.com/watch?v=LL8wkskDnN0
---

# Cherno：线程与计时

> 学习材料：Threads · Timing  
> **完整笔记**：[附录 A/B 与现代工具](../learncpp/appendix-misc-updates.md)（Cherno 视角）

## 本课范围

`std::thread` 入门；作用域计时；数据竞争意识。

## 执行时间轴

![主线程与对等线程的并发执行时间轴](notes-assets/cpp/thread-execution-timeline.svg)

*同一时刻只有一条线程占用 CPU；主线程阻塞（`read`/`sleep`）或被抢占时，控制权才切到对等线程。*

读图要点：

- **创建**：`pthread_create` / `std::thread t(f)` 之后才出现第二条执行流；此前进程只有主线程。
- **交替**：两条 lane 的实心段互不重叠——单核视角下并发是「快速切换」而非「同时执行」，多核才可能真正并行。
- **阻塞点**：`join` 等待期间主线程处于阻塞态，要等对等线程终止才被唤醒。
- **共享与私有**：代码段、数据段、堆、打开的文件描述符共享；寄存器集合、栈、`errno`、线程局部存储各自一份——这正是 `thread_local` 的落点，见 [第 7 章：存储期分类](#/note/cpp/learncpp/ch07-scope-duration-linkage)。

## 剧集

约 **62–63**（以 [播放列表](https://www.youtube.com/playlist?list=PLlrATfBNZ98dudnM48yfGUldqGD0S4FFb) 传统编号为准）。

## 交叉链接

- 总索引：[Cherno 路线](./00-roadmap.md)
- 系统教材路径：[LearnCpp 路线](../learncpp/00-roadmap.md)

正文讲解与示例以 LearnCpp 对应章为准；此处仅作视频导航，避免与 LearnCpp 长文重复。
