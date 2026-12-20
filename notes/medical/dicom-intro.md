---
title: DICOM 学习路线（笔记）
topic: medical
tags: [dicom, 医学影像, 标准, pydicom, dcmtk]
---

# DICOM 学习路线

目标：**理解标准与生态**，对照成熟博客/GitHub 教程自学；不在此项目里托管 `.dcm`。

## 推荐顺序（与 `#/dicom` 六栏对应）

| 顺序 | 栏目 | 先读什么 |
|------|------|----------|
| 1 | 概览 | [DICOM Explained (2026)](https://www.saravanansubramanian.com/blog/dicomintro/) |
| 2 | 模型与工作流 | 同上「急诊 CT」路径 + [Orthanc Book · DICOM guide](https://orthanc.uclouvain.be/book/dicom-guide.html) |
| 3 | 文件编码 | [pydicom · Dataset basics](https://pydicom.github.io/pydicom/stable/tutorials/dataset_basics.html) + `dcmdump` |
| 4 | 像素与显示 | [pydicom · Pixel Data](https://pydicom.github.io/pydicom/stable/tutorials/pixel_data.html) |
| 5 | 数据元素 | [NEMA PS3.6](https://www.dicomstandard.org/current) 在线字典 |
| 6 | 外部资料 | 探索器「外部资料」分栏全集 |

## GitHub / Notebook 练手（无 PHI）

1. **Redbrick** — [intro-to-dicom-for-computer-vision/dicom.ipynb](https://github.com/redbrick-ai/blogs/blob/master/intro-to-dicom-for-computer-vision/dicom.ipynb)：Study/Series 字典、像素、简单可视化。
2. **OmarAlkousa** — [Introducing PyDicom](https://github.com/OmarAlkousa/DICOM-Using-Python)：Dataset / DataElement / `pixel_array`。
3. **pydicom 仓库自带样例**：`examples.get_path("ct")` 读 `CT_small.dcm`（见官方 Dataset basics）。

## 命令行（DCMTK）

- 审 Tag：`dcmdump +P 200 file.dcm` — [手册](https://support.dcmtk.org/docs/dcmdump.html)
- 连通性：`echoscu` — [DCMTK 命令参考](https://dicomly.io/learn/dcmtk-commands-for-developers/)
- 工具全景：[Innolitics · DCMTK overview](https://innolitics.com/articles/overview-of-DCMTK-the-DICOM-toolkit/)

## 标准文档地图（NEMA PS3）

- **PS3.3** 信息模型 · **PS3.5** 编码 · **PS3.6** 字典 · **PS3.10** 文件格式 · **PS3.18** DICOMweb

查某个 Tag 的含义：PS3.6；自己写解析器：PS3.5 + PS3.10。

## 合规提醒

- 练习只用**匿名教学数据**（pydicom 样例、公开竞赛脱敏集等）。
- `PatientName`、`PatientID` 等勿进 git、勿截图外传。
- 站内 `#/dicom` 仅文字与外链；**不扫描本机目录**。

## 相关专题

- **Study / Series 层级与查询**：[dicom-study-series](./dicom-study-series.md)（UID、Accession、C-FIND 三步）
- **CT 从头学**：① [球管与探测器](./ct-00-tube-and-detector.md) → [公式](./ct-01-physics-formulas.md) → [重建](./ct-reconstruction.md) · **[外链图库 CC](./ct-figures-gallery.md)** · [资源图谱](./ct-atlas-resources.md)

## 进阶方向（自选）

| 方向 | 资源线索 |
|------|----------|
| CT 重建 / 投影–反投影 | 见 [ct-reconstruction](./ct-reconstruction.md) |
| DICOM 网络 | [pynetdicom](https://github.com/pydicom/pynetdicom) 文档、Orthanc 本地 SCP |
| 脱敏 | [deid](https://github.com/pydicom/deid) |
| 可视化 | 3D Slicer、Horos（读 Tag 对照） |
| Java 栈 | Saravanan 站上的 dcm4che / PixelMed 系列 |
