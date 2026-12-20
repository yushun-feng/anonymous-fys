# Making Software · 本机中文目录

`private/making-software/zh/*.md` **不会**被 Git 跟踪，也不会进 GitHub Pages 部署。

## 生成空位

```bash
npm run sync:making-software-zh
```

每章会得到：一句**原创主题提要** + 供你用自己的话填写复述的段落。请对照正版阅读后手写；**不要**把原书大段译文贴进来。

## 在站点里怎么看

`npm run dev` → `#/making-software` 点「笔记 + 中文」，或打开 `graphics/making-software/study/<slug>`，文末会拼接本目录同名文件。

## 更新中文标题

编辑 `notes/graphics/making-software/chapters.json` 的 `titleZh` / `blurbZh`，再按需改 `private/` 里的正文。