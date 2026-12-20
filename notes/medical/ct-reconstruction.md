---
title: CT 重建 · 自学纲要
topic: medical
tags: [ct, reconstruction, fbp, radon, medical, pydicom]
order: 10
listed: true
---

# CT 重建 · 今天怎么学

你在 PACS 里看到的 **DICOM CT 层图**，已经是设备端 **重建算法** 的输出；**原始投影（projection / sinogram）** 一般不进日常归档。学重建 = 学「投影 ↔ 体素」这条逆问题。

**上一篇**：[球管与探测器](./ct-00-tube-and-detector.md) · **资源总图**：[ct-atlas-resources](./ct-atlas-resources.md)

站内 DICOM：[#/dicom](#/dicom) · [dicom-intro](./dicom-intro.md)

<div class="med-fig-row">

<figure class="med-fig">
  <img src="medical/figures/ct-05-sinogram.svg" alt="sinogram" />
  <figcaption>图 2-1 · 重建输入：sinogram（Radon 域）。</figcaption>
</figure>

<figure class="med-fig">
  <img src="medical/figures/ct-06-fbp.svg" alt="FBP 步骤" />
  <figcaption>图 2-2 · FBP：滤波 + 反投影求和（与 MIT / DTU 一致）。</figcaption>
</figure>

</div>

代码入口：[skimage Radon 示例](https://scikit-image.org/docs/stable/auto_examples/transform/plot_radon_transform.html) · 公式：[MIT Ch.6 PDF](https://ocw.mit.edu/courses/18-325-topics-in-applied-mathematics-waves-and-imaging-fall-2015/fe6e815d7abf9c0ca3351174ec6c585d_MIT18_325F15_Chapter6.pdf)

---

## 1. 放在全院流程里（和 `#/dicom` 一致）

| 阶段 | 你手里有什么 |
|------|----------------|
| 扫描 | 球管–探测器采 **角度序列上的线积分**（透射/线衰减率） |
| **重建** | 厂商算法：2D FBP / 扇束–锥束 FDK / **迭代**（MBIR、统计迭代等） |
| 归档 | **CT Image** 实例：已缩放 HU 的层图 + Rescale Slope/Intercept |

**今天重点**：重建在第 3 步之前；DICOM 是第 4 步之后。

---

## 2. 正向模型（必须先钉死）

沿射线 \(s\) 的 **线积分**（理想平行束）：

\[
p_\theta(t) = \int_{-\infty}^{\infty} \mu(x,y)\,\delta(t - x\cos\theta - y\sin\theta)\,dx\,dy
\]

- \(\mu\)：**线性衰减系数** 体（单位 cm⁻¹ 量级思路）；CT 最终显示的是 **HU**，但重建常在 \(\mu\) 或 \(\ln(I_0/I)\) 域做。
- 一束角度 \(\theta\) 得到一条 **投影**；转一圈 → **正弦图（sinogram）**（横轴 \(t\)，纵轴角度）。

**一句话**：重建 = 从许多 \(p_\theta(t)\) 反推 \(\mu(x,y)\) 或 \(\mu(x,y,z)\)。

---

## 3. 解析路线：滤波反投影（FBP）

平行束 **Radon 逆变换** 的经典实现，两步：

1. **滤波**：每条投影对 \(t\) 做 **Ramp 滤波**（频域 \(|f|\) 或卷积核），抑制背投影条带。
2. **反投影（BP）**：把滤波后的投影「抹」回图像域，对所有角度求和/积分。

**扇束 / 锥束**：几何不再是平行束，常用 **重排（rebin）** 成扇形 sinogram 再 FBP，或 **FDK**（Feldkamp–Davis–Kress）一类近似锥束 FBP。

| 优点 | 缺点 |
|------|------|
| 快、确定性、工业默认几十年 | 噪声模型弱、金属/稀疏角下伪影重 |

---

## 4. 迭代路线（现代高端 / 低剂量）

最小化思想：

\[
\hat{\mu} = \arg\min_\mu \ \mathcal{L}(A\mu,\, p) + \lambda\, R(\mu)
\]

- \(A\)：**系统矩阵**（或前向投影算子）；\(p\) 实测投影。
- \(\mathcal{L}\)：最小二乘、Poisson（光子计数）等。
- \(R\)：TV、二次光滑等 **正则**。

常见算法名：**SART / SIRT / OS-SART**、**MBIR**、厂商 **统计迭代重建（ASiR、ADMIRE、SAFIRE…）**。

| 优点 | 缺点 |
|------|------|
| 低剂量、欠采样角下更稳 | 慢、参数多、纹理可能被「抹平」 |

---

## 5. 2D 今天 vs 临床 3D

| 维度 | 内容 |
|------|------|
| **2D 平行束** | Shepp–Logan、Radon、FBP — **最适合今天手推公式 + 写代码** |
| **螺旋 CT** | 插值到平行扇束 / ASSR / 视图加权，再 2D/3D 重建 |
| **锥束 CBCT** | 牙科、介入；FDK + 迭代修正常见 |

先 **2D FBP 跑通**，再读锥束几何，否则公式会飘。

---

## 6. 伪影速查（读图时也用得上）

| 现象 | 常见原因 |
|------|----------|
| 条带 / 星芒 | 缺角、金属高光、不足 360° |
| 杯状 / 风尾 | 束硬化（polychromatic），需校正或迭代 |
| 环状 | 探测器坏道、校准表坏 |
| 模糊 | 运动、螺距、核函数过宽 |

---

## 7. 今日建议路线（约 3–4 小时）

### A. 概念（40 min）

- 画：物体 → 一圈投影 → sinogram → FBP → 图像。
- 对照 [#/dicom](#/dicom) **工作流第 4 步「重建」**：你拿到的已是 Instance，不是 sinogram。

### B. 代码（90 min，任选栈）

**Python 入门（最快）**

```python
# pip install scikit-image numpy matplotlib
from skimage.transform import radon, iradon
from skimage.data import shepp_logan_phantom
import matplotlib.pyplot as plt

img = shepp_logan_phantom()
theta = np.linspace(0., 180., 180, endpoint=False)
sino = radon(img, theta=theta, circle=True)
recon = iradon(sino, theta=theta, circle=True, filter_name='ramp')
# 比较 img 与 recon 的误差
```

**GPU / 工业向**： [ASTRA toolbox](https://www.astra-toolbox.com/) · [TIGRE](https://github.com/CERN/TIGRE)

### C. 和 DICOM 接上（30 min）

- pydicom 样例 CT：`examples.get_path("ct")` → 看 `(0028,1052)/(0028,1053)` **HU**，`(0020,0037)` **Image Orientation/Position**（层方向）。
- **不要求**自己写 DICOM 重建；理解：**Instance = 重建后体积的一层切片**。

### D. 收尾（30 min）

在本文下方「笔记区」写三句话：

1. FBP 两步各自消掉什么误差？  
2. 迭代比 FBP 多用了哪条信息（噪声/正则）？  
3. 临床上你永远看不到原始投影，对调窗/伪影判断有何影响？

---

## 8. 延伸阅读（外链）

| 资源 | 用途 |
|------|------|
| Kak & Slaney, *Principles of CT*（经典） | Radon + FBP 推导 |
| [Tomopy 文档](https://tomopy.readthedocs.io/) | 同步辐射/断层流水线 |
| NEMA / 教材：Hounsfield、Beer–Lambert | HU 定义与物理量 |
| 你站内 [dicom-intro](./dicom-intro.md) | 归档与显示，不是重建 |

---

## 我的笔记（今天）

### FBP

（待写）

### 迭代 / 低剂量

（待写）

### 和当前项目/工作的联系

（待写）