---
title: CT 学习资源图谱 · 精华与图
topic: medical
tags: [ct, resources, medical, tube, detector, reconstruction]
order: 3
listed: true
---

# CT 学习资源图谱

**本站系列**：① [球管与探测器](./ct-00-tube-and-detector.md) → ② [重建纲要](./ct-reconstruction.md) · [#/dicom](#/dicom)

下图是「从资源到知识」的阅读顺序；外链以 **教材 / 物理教程 / 可跑代码** 为主，不收录盗版 PDF 站。

## 本站教科书式插图（原创 SVG）

路径 `public/medical/figures/`，笔记内嵌 **图题 + 剖面/几何示意**（非厂商 CAD）。部署时通过 `BASE_URL` 自动拼前缀。

| 图号 | 文件 | 内容 |
|------|------|------|
| 1-1 | `ct-01-gantry-top.svg` | 机架俯视 · 扇束 |
| 1-2 | `ct-02-xray-tube.svg` | 球管纵剖 |
| 1-3 | `ct-04-beer-lambert.svg` | Beer–Lambert 线积分 |
| 1-4 | `ct-03-detector-stack.svg` | 探测器层栈 |
| 1-5 | `ct-05-sinogram.svg` | 体模 → sinogram |
| 2-2 | `ct-06-fbp.svg` | FBP 步骤条 |

<figure class="med-fig">
  <img src="medical/figures/ct-02-xray-tube.svg" alt="球管剖面" />
  <figcaption>预览：图 1-2 球管纵剖（完整系列见 [ct-00](./ct-00-tube-and-detector.md)）。</figcaption>
</figure>

**和外链配图怎么配合**：

- **[ct-figures-gallery.md](./ct-figures-gallery.md)**：已嵌 **Wikimedia / 开放论文 CC 图**（带署名）；RSNA PDF **只链不扒**。
- 本地 SVG：**断网 / 外图失败** 时的简化示意。

---

## 总览：一条成像链

```mermaid
flowchart LR
  subgraph HW["硬件层"]
    T["X 射线球管\nkVp·mAs·焦点"]
    P["病人\nμ(x,y,z)"]
    D["探测器\n闪烁体+DAS"]
  end
  subgraph RAW["原始数据"]
    S["投影视图 / sinogram"]
  end
  subgraph REC["重建"]
    C["校正\n空气/硬化/散射"]
    F["FBP 或 迭代"]
    V["体素 μ → HU"]
  end
  subgraph OUT["输出"]
    DC["DICOM CT Image"]
  end
  T -->|扇束/锥束| P
  P --> D
  D --> S
  S --> C --> F --> V --> DC
```

| 阶段 | 你今天站哪 | 精读笔记 |
|------|------------|----------|
| 球管·探测器·投影 | **从这里开始** | [ct-00](./ct-00-tube-and-detector.md) |
| sinogram → 图像 | 第二步 | [ct-reconstruction](./ct-reconstruction.md) |
| HU·窗宽·归档 | 临床接口 | [dicom-intro](./dicom-intro.md) |

---

## 一、球管（X-ray Tube）— 资源精华

### 原理一张图

```mermaid
flowchart TB
  subgraph Tube["球管（真空）"]
    FIL["灯丝 / 阴极"]
    HV["高压 kV"]
    AN["阳极靶 W/Re"]
    FIL -->|热电子| HV
    HV --> AN
    AN -->|轫致+特征| BEAM["X 射线束"]
  end
  BEAM --> FILT["铝/铜滤过"]
  FILT --> COL["准直器 开口/切片厚"]
```

| 主题 | 精华一句话 | 推荐资源 |
|------|------------|----------|
| 电子 →光子 | 减速电子产 **轫致辐射**（连续谱）；靶材有 **特征峰** | [RSNA CT Systems 模块](https://education.rsna.org/Listing/CT-Systems-2026-17208) · Objectives 含 kVp/mAs |
| kVp / mA | kVp 定光谱硬度；mA 定光子数 → **剂量与噪声** | [McNitt-Gray · CT 剂量](https://pubs.rsna.org/doi/abs/10.1148/rg.226025128)（RG 住院医教程） |
| 焦点与模糊 | 焦点有物理尺寸 → **几何 penumbra**；飞焦点/偏转分担热负载 | AAPM **CT 采集硬件课**：离焦辐射、heel effect、拉弧（[课程摘要 PDF](http://amos3.aapm.org/abstracts/pdf/146-43634-486612-144290.pdf)） |
| 机架旋转 | 管–栅同步转；热容量决定连续扫描能力 | [RadioGraphics · MDCT 发展史](https://doi.org/10.1148/radiographics.22.4.g02jl14949) |

**JH 2h 课（AAPM/RSNA）提到的球管相关伪影**：off-focal、heel effect、tube arcing —— 读球管时顺带记这三个名字即可。

---

## 二、探测器 & DAS — 资源精华

### 信号链一张图

```mermaid
flowchart LR
  X["X 光子"] --> SC["闪烁体 Gd₂O₂S / CsI"]
  SC --> OP["可见光"]
  OP --> PD["光电二极管"]
  PD --> INT["积分 / 采样"]
  INT --> DAS["DAS 增益·偏置"]
  DAS --> PROJ["投影视图 bin"]
```

| 模块 | 作用 | 精华 |
|------|------|------|
| **防散射栅格（collimator）** | 只收沿直线来自焦点的 X 线 | 铅/钨薄片，~100 μm 级；减少散射线 |
| **闪烁体** | 高 Z 吸收 X 线 → 光 | 983 mm 厚时 ~97% 吸收@临床能级；注意 **余辉**→滞后伪影 |
| **DAS** | 电流 → **CT counts** | AAPM 讲义例：~70 keV 光子 → ~135 counts/积分（链式量子效率） |
| **多排** | z 方向多通道 | 同转一圈得 **二维扇束/锥束** 数据 |

**光子计数 CT（PCD）**：逐事件计数 + 粗分能 → 更好泊松统计、材料分解；仍属「测衰减」，重建侧更爱 **迭代**。进阶查厂商白皮书 / RSNA 近年课程。

同一 PDF 还列探测器故障模式：**offset drift、串扰、坏像素** —— 表现为环状/条纹，与重建无关但要能认出。

---

## 三、几何：从一束到 sinogram

```mermaid
flowchart TB
  S["球管焦点 ●"] -->|扇角| FAN["扇束"]
  FAN --> O["物体"]
  O --> DET["弧形/平板探测器\n每通道 = 一条射线"]
  DET --> R["p_θ(t) = −ln(I/I₀)"]
  R --> SG["sinogram\n纵轴 θ · 横轴 t"]
```

| 资源 | 学什么 |
|------|--------|
| [MIT 18.325 Ch.6 · CT / Radon](https://ocw.mit.edu/courses/18-325-topics-in-applied-mathematics-waves-and-imaging-fall-2015/fe6e815d7abf9c0ca3351174ec6c585d_MIT18_325F15_Chapter6.pdf) | 平行束/扇束、sinogram 为何呈正弦、f-slice theorem、FBP 公式 |
| [DTU 断层项目脚本](https://ctm.pages.compute.dtu.dk/ctmweb/_sources/large-projects/script_Tomography.md) | Radon 定义、**未滤波反投影为何糊**、ramp 滤波推导纲要 |
| [DTU 02946 讲义 PDF](https://courses.compute.dtu.dk/02946/SC/Week1Days1and2.pdf) | FBP 五步法、与 `iradon` 对应 |

**扇束 vs 平行束**：临床数据是扇束；数学上常 **rebin** 成平行束或在 FDK 里直接扇束反投影。MIT 文中有 `dfan` 与 `dpara` 关系一句。

---

## 四、重建 — 资源精华

### FBP 流水线

```mermaid
flowchart LR
  P["每条投影 p(t)"] --> FFT["1D FFT"]
  FFT --> RF["× |ω| ramp\n(+ Hamming 等)"]
  RF --> IFFT["1D IFFT"]
  IFFT --> BP["反投影\n全角度求和"]
  BP --> IMG["图像 μ(x,y)"]
```

| 资源 | 类型 | 精华 |
|------|------|------|
| [MIT Ch.6](https://ocw.mit.edu/courses/18-325-topics-in-applied-mathematics-waves-and-imaging-fall-2015/fe6e815d7abf9c0ca3351174ec6c585d_MIT18_325F15_Chapter6.pdf) | 数学 | \(R^{-1}\) 带 \(\|\omega\|\) 因子；切傅里叶定理 |
| [Ghent 教程 Part 2 PDF](https://telin.ugent.be/~sanja/Presentation/Tutorial_IMREC_Part2.pdf) | 图示 | 反投影糊 = 傅里叶域极坐标采样不均 → ramp 补偿 |
| [skimage · Radon 示例](https://scikit-image.org/docs/stable/auto_examples/transform/plot_radon_transform.html) | **代码** | `radon` / `iradon`；FBP vs **SART** 对比 |
| [ASTRA Toolbox](https://www.astra-toolbox.com/) | GPU 投影/重建 | 工业向 2D/3D 前向/迭代 |
| [TIGRE (CERN)](https://github.com/CERN/TIGRE) | GPU 锥束 | 3D FDK、迭代 |
| [AIR Tools II](https://pypi.org/project/air-tools/) | 教学 | 稀疏矩阵 \(A\)、代数迭代 |

迭代/MBIR：AAPM 课（[摘要](https://doi.org/10.1118/1.4957436)）强调 **低剂量与 FBP 指标不够用**；深入再读统计迭代专题，今天知道「\(A\mu \approx p\) + 正则」即可。

---

## 五、伪影 · 剂量 · 图像质量（查表用）

| 现象 / 指标 | 常见根因 | 资源线索 |
|-------------|----------|----------|
| 束硬化 cup / streak | 多能束 + 骨/碘 | RSNA CT 模块；迭代 + 硬化校正 |
| 环状 | 坏道 / 增益漂移 | AAPM 硬件课 |
| 运动糊 | 扫描时间 | 提高转速、心电门控（心脏 CT 专题） |
| CTDI / DLP | 剂量描述符 | [McNitt-Gray RG 文章](https://pubs.rsna.org/doi/abs/10.1148/rg.226025128) |
| MTF / SSP | 空间分辨率 | AAPM 课：高对比分辨率、Slice profile |

---

## 六、DICOM 与 Python（接到临床文件）

| 资源 | 用途 |
|------|------|
| [本站 dicom-intro](./dicom-intro.md) | 工作流、HU、无 PHI 练手 |
| [pydicom · pixel data](https://pydicom.github.io/pydicom/stable/tutorials/pixel_data.html) | `pixel_array` + Rescale |
| [Redbrick DICOM CV notebook](https://github.com/redbrick-ai/blogs/blob/master/intro-to-dicom-for-computer-vision/dicom.ipynb) | Series 字典化 |
| [Saravanan · DICOM Explained](https://www.saravanansubramanian.com/blog/dicomintro/) | 急诊 CT 故事线 |

**记住**：DICOM = **重建后**；sinogram 在 **RAW / 厂商私有**，不在日常 PACS。

---

## 七、推荐阅读顺序（≈1 周业余）

```mermaid
flowchart TD
  A["Day1 RSNA CT Systems 模块\n+ 本站 ct-00"] --> B["Day2 AAPM 球管探测器 PDF 选读\n+ 画信号链"]
  B --> C["Day3 MIT Ch.6 前半\nsinogram 直觉"]
  C --> D["Day4 skimage radon 实验"]
  D --> E["Day5 DTU FBP 五步骤\n+ ct-reconstruction 笔记"]
  E --> F["Day6 pydicom CT 样例 + #/dicom"]
  F --> G["Day7 伪影/剂量 RG 选一节"]
```

---

## 八、资源分层（防迷路）

| 层级 | 代表 | 何时打开 |
|------|------|----------|
| **临床入门** | RSNA Physics Module、RadioGraphics 住院医教程 | 建立词汇：kVp、螺距、HU |
| **物理硬件** | AAPM CT 采集课 PDF | 球管/探测器/环伪影 |
| **数学重建** | MIT、DTU、Ghent | 手推 FBP、写代码 |
| **实现** | skimage、ASTRA、TIGRE | 验证公式 |
| **文件** | pydicom、本站 #/dicom | 和医院数据接轨 |

---

## 我的追踪

| 资源 | 状态 | 一句话收获 |
|------|------|------------|
| RSNA CT Systems | ☐ | |
| MIT Ch.6 | ☐ | |
| skimage 示例 | ☐ | |