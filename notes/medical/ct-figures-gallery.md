---
title: CT 插图 · 外链图库（可嵌 + 署名）
topic: medical
tags: [ct, figures, medical, wikimedia]
order: 4
listed: true
---

# CT 插图 · 网上「好图」怎么用

## 能收集什么 / 不能做什么

| 可以做 | 不建议 |
|--------|--------|
| **Wikimedia Commons** 等带 **CC / 公有领域** 的示意图、真机剖面 | 随手扒 **RSNA 付费课、教材 PDF、厂商宣传册** 进仓库（版权） |
| **开放获取论文 / 书章** 里标明 CC 的图（保留引用） | 把外链图当自己的作品发、不署名 |
| 交互 demo 用 **外链打开**（EPFL CT） | 批量下载整站课件 |

本站策略：**CC 图嵌在笔记里 + 图题写作者与许可**；其余优质资源用 **可点击链接**。本地 `public/medical/figures/*.svg` 作断网 / 加载失败时的简化示意。

---

## 1. 球管与机架

<figure class="med-fig">
  <img src="https://commons.wikimedia.org/wiki/Special:FilePath/Rotating_anode_x-ray_tube_(labeled).jpg" alt="旋转阳极 X 射线球管标注图" width="800" />
  <figcaption>
    图 A-1 · 旋转阳极球管（英文标注）·
    <a href="https://commons.wikimedia.org/wiki/File:Rotating_anode_x-ray_tube_(labeled).jpg" rel="noopener noreferrer" target="_blank">Wikimedia</a>
    · Daniel W. Rickey · <a href="https://creativecommons.org/licenses/by-sa/3.0/" rel="noopener noreferrer" target="_blank">CC BY-SA 3.0</a>
  </figcaption>
</figure>

<figure class="med-fig">
  <img src="https://commons.wikimedia.org/wiki/Special:FilePath/Ct-internals.jpg" alt="CT 机架内部 球管与探测器" />
  <figcaption>
    图 A-2 · 第三代 CT：旋转机架上的球管 T、探测器 D、扇束 X ·
    <a href="https://commons.wikimedia.org/wiki/File:Ct-internals.jpg" rel="noopener noreferrer" target="_blank">Wikimedia</a>
    · ChumpusRex / 英文维基 · 见文件页许可说明
  </figcaption>
</figure>

历史对照（公有领域示意，非临床机）：

<figure class="med-fig">
  <img src="https://commons.wikimedia.org/wiki/Special:FilePath/Crookes_x-ray_tube_diagram.png" alt="早期 Crookes 球管示意" />
  <figcaption>
    图 A-3 · 早期 Crookes 管原理 · James Madison Martin, 1912 ·
    <a href="https://commons.wikimedia.org/wiki/File:Crookes_x-ray_tube_diagram.png" rel="noopener noreferrer" target="_blank">Wikimedia</a>（美国公有领域，见文件页）
  </figcaption>
</figure>

**更多检索**： [Commons · X-ray tubes](https://commons.wikimedia.org/wiki/Category:X-ray_tubes) · [Commons · CT schematics](https://commons.wikimedia.org/wiki/Category:Computed_tomography_schematics)

---

## 2. Sinogram 与重建（真实数据图）

<figure class="med-fig">
  <img src="https://commons.wikimedia.org/wiki/Special:FilePath/Sinogram_and_sample_image_of_computed_tomography_of_the_jaw.jpg" alt="下颌 CT sinogram 与重建层" />
  <figcaption>
    图 B-1 · 左：sinogram；右：重建断层 · Kyungtaek Jun &amp; Seokhwan Yoon,
    <em>Scientific Reports</em> (2017) ·
    <a href="https://doi.org/10.1038/srep41218" rel="noopener noreferrer" target="_blank">10.1038/srep41218</a> ·
    <a href="https://creativecommons.org/licenses/by/2.5/" rel="noopener noreferrer" target="_blank">CC BY 2.5</a>
  </figcaption>
</figure>

**交互示意（含 FBP 框图）**：[EPFL · Computerized Tomography demo](https://bigwww.epfl.ch/demo/jtomography/) — 在浏览器里看 Radon → 滤波 → 反投影，比静态图更贴近教材。

**开放书章（含 Fig.4–6 叙述）**：[InTech · Mathematics and Physics of CT (CC BY 3.0)](https://cdn.intechopen.com/pdfs/43595/InTech-Mathematics_and_physics_of_computed_tomography_ct_demonstrations_and_practical_examples.pdf)

**法文开放课（sinogram 真图 Fig.147）**：[CREATIS · Tomography 章节](https://www.creatis.insa-lyon.fr/~letang/x-ray-book/tomography.html)

---

## 3. 和本站自绘 SVG 的关系

| 来源 | 优点 | 缺点 |
|------|------|------|
| 本页 Wikimedia | 标注细、接近教材摄影/剖面 | 依赖外网；须保留署名 |
| `public/medical/figures/ct-*.svg` | 离线、统一暗色主题 | 简化示意，非真机 |

阅读顺序建议：**本页大图建立直觉** → [ct-00 正文](./ct-00-tube-and-detector.md) 对照公式 → [重建](./ct-reconstruction.md)。

---

## 4. 若要离线保存 CC 图（可选）

仅当你需要不依赖外网时，可手动从 Wikimedia **下载原图** 到 `public/medical/figures/commons/`（勿提交无许可图），并在该目录放 `ATTRIBUTION.md` 复制上面 figcaption 文字。**不要**用脚本批量爬 Commons 违反 robots。

---

## 我收藏的链接（自增）

| 标题 | URL | 许可/备注 |
|------|-----|-----------|
| | | |