---
title: DICOM · Study / Series 层级与查询
topic: medical
tags: [dicom, study, series, pacs, query, medical]
order: 2
listed: true
---

# Study / Series 层级与查询

和 [#/dicom](#/dicom)「模型与工作流」分栏同步；此处把 **四层模型**、**常用 Tag**、**PACS 怎么查** 写成一篇可复习的短文。

关联：[DICOM 学习路线](./dicom-intro.md) · CT 系列从 [球管与探测器](./ct-00-tube-and-detector.md) 起。

---

## 1. 四层在回答什么问题

| 层级 | 全球唯一键 | 临床直觉 |
|------|------------|----------|
| **Patient** | 无标准 Patient UID | 这个人是谁（ID、姓名等 PII） |
| **Study** | Study Instance UID `(0020,000D)` | 哪一次检查/就诊相关的成像 |
| **Series** | Series Instance UID `(0020,000E)` | 同一检查里，哪一种采集/重建协议的一组图 |
| **Instance** | SOP Instance UID `(0008,0018)` | 一张图或一层（CT 薄层容积 = 很多 Instance） |

软件里归档、权限、调阅列表几乎都按 **Study → Series → Instance** 组织；**不要**用文件名或 `Study ID` 代替 **Study Instance UID** 做跨系统主键。

---

## 2. Study 层：一次「检查事件」

常见 Tag：

- `(0020,000D)` **Study Instance UID** — 主键  
- `(0008,0020)` / `(0008,0030)` **Study Date / Time**  
- `(0008,0050)` **Accession Number** — 与 RIS 医嘱对齐（院内极重要）  
- `(0020,0010)` **Study ID** — 机构内编号，**不等于** UID  
- `(0008,1030)` **Study Description** — 人可读摘要，如 `CT CHEST W`

一次急诊胸部 CT 通常 **一个 Study**；同一天又做腹部 CT 则是 **另一个 Study**（同一 Patient）。

---

## 3. Series 层：协议与相位

常见 Tag：

- `(0020,000E)` **Series Instance UID**  
- `(0020,0011)` **Series Number** — 在 UI 里排序用（整数，可重复于不同 Study）  
- `(0008,103E)` **Series Description** — 如 `CHEST 1.25mm`  
- `(0008,0060)` **Modality** — `CT`、`PR`（呈现）、`SR`（结构化报告）等  
- `(0018,1030)` **Protocol Name**、`(0018,0050)` **Slice Thickness**

同一 Study 内典型多 Series 例子（CT）：

1. **定位像**（Scout / localizer）  
2. **薄层轴位**（数百 Instance）  
3. **另层厚或骨窗重建**（厂商再建一套 Series）  
4. **剂量 SR / 截图 PR**（可能无传统像素）

增强 CT：**动脉期 / 静脉期 / 延迟期** 各是一个 Series（协议与时间点不同）。

---

## 4. Instance 层：一层图

- `(0020,0013)` **Instance Number** — 层号（不可靠时改用几何排序）  
- `(0020,0032)` **Image Position (Patient)**、`(0020,0037)` **Image Orientation (Patient)** — 3D 堆叠与 MPR  

每个 Instance 文件头里 **重复携带** Patient / Study / Series 级 Tag，便于单文件自足；批处理时用 UID 归并。

---

## 5. 代码里怎么归并（无 PHI 练手）

```python
from collections import defaultdict
from pydicom import dcmread

by_study = defaultdict(lambda: defaultdict(list))
for path in paths:
    ds = dcmread(path, stop_before_pixels=True)
    by_study[ds.StudyInstanceUID][ds.SeriesInstanceUID].append(ds)

for suid, series_map in by_study.items():
    for seruid, insts in series_map.items():
        insts.sort(key=lambda d: int(getattr(d, "InstanceNumber", 0) or 0))
        print(suid[:20], "…", "series", insts[0].SeriesNumber, len(insts), "instances")
```

教学样例：`pydicom.data.get_testdata_file("CT_small.dcm")` 或 `examples.get_path("ct")`。

---

## 6. PACS 查询层级（实现/对接时）

**DIMSE C-FIND**（Study Root 常见）：

1. `QueryRetrieveLevel=STUDY` — 用 Patient ID、Study Date、Accession 等缩小  
2. `QueryRetrieveLevel=SERIES` — 上一步得到的 Study UID + 可选 Modality  
3. `QueryRetrieveLevel=IMAGE` — Series UID，拿 SOP Instance UID 列表  

再用 **C-MOVE** 或 **C-GET** 拉回像素；或用 **QIDO-RS / WADO-RS**（DICOMweb）表达同一层级。

院内软件若只做 **C-STORE 发送**，本地仍建议按 **Study/Series 目录或数据库表** 镜像 UID，方便重发与失败重试（对照宠物/AIR 类需求的「检查库」）。

---

## 7. 易混概念

| 容易混 | 区分 |
|--------|------|
| Study ID vs Study Instance UID | ID 是机构可读字符串；UID 是全球唯一键 |
| Series Number vs Instance Number | Number 是序列在 Study 内的序号；Instance 是层在 Series 内的序号 |
| 一个文件夹 vs 一个 Series | 导出时可能打乱；必须以 **Series Instance UID** 为准 |

---

## 自测（勾选记在 `#/dicom` 浏览器里）

- [ ] 能口述急诊 CT 下一个 Study、至少 3 个 Series 各是什么  
- [ ] 能在 Tag 表里找到 Accession 与两个 UID  
- [ ] 知道 C-FIND 为何分 STUDY / SERIES / IMAGE 三步  

返回站内交互：[#/dicom](#/dicom) → **模型与工作流**。