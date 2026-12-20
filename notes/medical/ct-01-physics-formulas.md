---
title: CT 物理量与公式 · kVp mA mAs
topic: medical
tags: [ct, physics, dose, formulas, medical]
order: 6
listed: true
---

# CT 物理量与公式速查

配套：[球管与探测器](./ct-00-tube-and-detector.md) · [插图库](./ct-figures-gallery.md)

---

## 1. 球管电气量

### 1.1 电子动能与管电压 kVp

阴极–阳极间电压峰值 \(V_p\)（单位 kV，临床写 **kVp**）：

\[
E_{\max} \approx e V_p \quad (\text{单位 eV})
\]

**直觉**：kVp ≈ 轫致辐射光子的**最大能量上限**（keV 量级数值上常近似写成「120 kVp → 最多约 120 keV 光子」）；实际谱是 0～\(E_{\max}\) 的连续分布，再经滤过变硬。

灯丝加热但未高压时：**mA** 只表示灯丝电流；曝光时 **mA** 表示管电流 ≈ 打到靶的电子流量，与 **X 线强度（光子流率）大致成正比**（同 kVp、同滤过）。

### 1.2 mAs（毫安秒）

\[
\text{mAs} = mA \times t_{\mathrm{exp}}
\]

- \(t_{\mathrm{exp}}\)：单次曝光时间（秒）。
- **一次** 曝光的「总电子数」∝ mAs → 探测器收到的光子总数 ∝ mAs → **量子噪声** \(\propto 1/\sqrt{\mathrm{mAs}}\)（近似）。

**CT 螺旋/连续**：控制台常显示 **有效 mAs** 或按视角调制 **mA**（如 120 kV, 200 mA, 0.5 s 旋转一周 → 若整圈均匀曝光，可粗算等效 mAs，实际由各管角度占空比与 **自动管电流调制** 决定）。

### 1.3 球管功率（热负荷粗算）

瞬时电功率：

\[
P \approx V_{\mathrm{kV}} \times I_{\mathrm{mA}} \quad (\text{kW 量级，} V \text{用 kV 数值，} I \text{用 mA 数值时 } P \approx kV \times mA / 1000 \text{ kW})
\]

例：120 kV × 200 mA ≈ **24 kW**（仅数量级；实际还有效率、焦点热容量限制）。

---

## 2. Beer–Lambert 与投影

单色窄束：

\[
I = I_0 e^{-\mu x}, \qquad p = -\ln\frac{I}{I_0} = \mu x
\]

非均匀：

\[
p = \int_{\text{ray}} \mu(s)\,ds
\]

**多能束**：\(\mu\) 随能量变 → 需 **束硬化校正** 或 迭代/双能模型（临床黑箱居多）。

---

## 3. HU（CT 值）

标准化：

\[
\mathrm{HU} = 1000 \times \frac{\mu - \mu_{\mathrm{water}}}{\mu_{\mathrm{water}} - \mu_{\mathrm{air}}}
\]

DICOM 存储像素再经：

\[
\mathrm{HU} = \mathrm{pixel} \times \text{RescaleSlope} + \text{RescaleIntercept}
\]

（见 `#/dicom` 像素栏）

**记忆**：水 ≈ 0 HU；空气 ≈ -1000 HU；致密骨可达 +1000 以上。

---

## 4. 螺旋 CT 螺距 Pitch（几何）

常规定义（一种常见写法）：

\[
\text{Pitch} = \frac{\text{床移 / 每圈}}{\text{单圈扫描覆盖的 z 向准直宽度}}
\]

- Pitch &gt; 1：床进得快，覆盖疏，剂量效率 / 重叠与伪影权衡。
- 与 **mAs、kVp** 一起出现在剂量–图像噪声折中里。

---

## 5. 剂量指标（归档与质控，非重建）

| 符号 | 含义 | 粗关系 |
|------|------|--------|
| **CTDI\(_{vol}\)** | 容积 CT 剂量指数（毫戈瑞） | 由 CTDI\(_{w}\) 与螺距等换算，见 ICRP / AAPM |
| **DLP** | 剂量长度乘积 mGy·cm | 常 ≈ CTDI\(_{vol}\) × 扫描长度 |
| **有效剂量** mSv | 可乘器官权重系数估算 | 用于跨检查比较，非像素公式 |

详表与监管语境：[McNitt-Gray · CT 剂量 RG 教程](https://pubs.rsna.org/doi/abs/10.1148/rg.226025128) · RSNA CT Systems 模块。

---

## 6. 手算例题（自检）

**题 1**：120 kVp, 250 mA, 某视角曝光 50 ms，该视角 mAs？

\[
\text{mAs} = 250 \times 0.05 = 12.5\ \mathrm{mAs}
\]

**题 2**：均匀水柱，\(\mu=0.2\ \mathrm{cm}^{-1}\)，厚 10 cm，\(I_0=1000\)，\(I\) 与 \(p\)？

\[
I = 1000\, e^{-2} \approx 135,\quad p = -\ln(0.135) \approx 2.0
\]

**题 3**：某像素存储值 40，Slope=1，Intercept=-1024 → HU？

\[
\mathrm{HU} = 40 - 1024 = -984 \quad (\text{近空气})
\]

---

## 我的笔记

（待写）