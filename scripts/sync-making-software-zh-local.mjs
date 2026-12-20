#!/usr/bin/env node
/**
 * 生成本地-only 中文导读：`private/making-software/zh/<slug>.md`（已在 .gitignore，不会推送）。
 * 内容为原创主题提要 + 可编辑空位，非原书译文。
 *
 *   npm run sync:making-software-zh
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const chaptersPath = path.join(root, 'notes/graphics/making-software/chapters.json');
const outDir = path.join(root, 'private/making-software/zh');

const chaptersDoc = JSON.parse(fs.readFileSync(chaptersPath, 'utf8'));
fs.mkdirSync(outDir, { recursive: true });

for (const section of chaptersDoc.sections) {
  for (const ch of section.chapters) {
    const out = path.join(outDir, `${ch.slug}.md`);
    if (fs.existsSync(out)) {
      console.log(`skip (exists): ${path.relative(root, out)}`);
      continue;
    }
    const body = `---
title: "${ch.titleZh || ch.title}"
slug: ${ch.slug}
section: ${section.slug}
localOnly: true
---

> **仅本机**：此文件在 \`private/\` 下，不会进 Git / 部署。对照正版阅读后，用**自己的中文**补全；勿粘贴大段原文。

## 主题提要（原创，非译文）

${ch.blurbZh || '（在 chapters.json 为该章补充 blurbZh）'}

## 我读完后用自己的话复述

（待写）

## 公式 / 图示要点

（待写）

## 和本站笔记的链接

- [Making Software 目录](#/making-software)
`;

    fs.writeFileSync(out, body, 'utf8');
    console.log(`wrote: ${path.relative(root, out)}`);
  }
}