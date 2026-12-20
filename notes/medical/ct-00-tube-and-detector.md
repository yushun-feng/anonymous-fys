---
title: CT 物理 · 球管与探测器
topic: medical
tags: [ct, xray, tube, detector, medical]
order: 5
listed: true
---

# CT 物理 · 从球管与探测器开始

整条 CT 链路：**球管出束 → 穿体衰减 → 探测器测透射 → 投影数据 → 重建 → DICOM 层图**。本篇对应前段：**球管、探测器**，以及每条通道上的**投影读数**（线积分）。

**系列**：本篇 → [公式 kVp·mAs](./ct-01-physics-formulas.md) → [重建](./ct-reconstruction.md) · **[教材级外链图库](./ct-figures-gallery.md)** · [资源图谱](./ct-atlas-resources.md) · [#/dicom](#/dicom)

> **插图**：正文用 **Wikimedia CC 教材摄影/剖面**；仅公式类保留极简本机 SVG（内联渲染，可显示中文）。全集见 [ct-figures-gallery](./ct-figures-gallery.md)。

<figure class="med-fig med-fig--photo">
  <img src="https://commons.wikimedia.org/wiki/Special:FilePath/Ct-internals.jpg" alt="第三代 CT 旋转机架内球管、探测器与扇束" loading="lazy" decoding="async" />
  <figcaption>
    图 1-1 · 第三代 CT 机架内：T 球管、D 探测器、扇束 X ·
    <a href="https://commons.wikimedia.org/wiki/File:Ct-internals.jpg" rel="noopener noreferrer" target="_blank">Wikimedia</a>
    · ChumpusRex · 见文件页许可
  </figcaption>
</figure>

同一圈旋转时，**每个通道**采样一条线积分 → 详见下文 §4。  
全部插图：[资源图谱 · 本站图库](./ct-atlas-resources.md#本站教科书式插图原创-svg)

---

## 1. X 射线球管在干什么

### 1.1 基本结构

<figure class="med-fig med-fig--photo">
  <img src="https://commons.wikimedia.org/wiki/Special:FilePath/Rotating_anode_x-ray_tube_(labeled).jpg" alt="旋转阳极 X 射线球管结构标注" loading="lazy" decoding="async" />
  <figcaption>
    图 1-2 · 旋转阳极球管结构（英文部件标注）·
    <a href="https://commons.wikimedia.org/wiki/File:Rotating_anode_x-ray_tube_(labeled).jpg" rel="noopener noreferrer" target="_blank">Wikimedia</a>
    · Daniel W. Rickey · <a href="https://creativecommons.org/licenses/by-sa/3.0/" rel="noopener noreferrer" target="_blank">CC BY-SA 3.0</a>
  </figcaption>
</figure>

深度阅读：[资源图谱 · 球管一节](./ct-atlas-resources.md) · [RSNA CT Systems](https://education.rsna.org/Listing/CT-Systems-2026-17208)

| 部件 | 作用 |
|------|------|
| **阴极 / 灯丝** | 热发射电子 |
| **阳极靶**（W/Re 等） | 电子突然减速 → **轫致辐射（Bremsstrahlung）** 连续谱；次要 **特征 X 线** |
| **真空** | 避免电子撞空气散射 |

出束方向：从靶面某一 **焦点（focal spot）** 发出，近似点源（实际有尺寸 → **几何模糊**）。

### 1.2 临床上你常调的参数

| 参数 | 含义 | 对图像/剂量的直觉 |
|------|------|------------------|
| **kVp**（管电压） | 电子最大能量，决定光谱「硬度」 | 越高穿透越强、噪声相对低，但 **束硬化**、剂量往往↑ |
| **mA**（管电流） | 电子流量 ∝ 光子数 | 越高 **量子噪声**↓，剂量↑ |
| **曝光时间 / mAs** | mA × 时间 | CT 里常按 **视角** 调节等效 mAs |
| **filtration**（铝/铜滤过） | 去掉低能「软」光子 | 减皮肤剂量，略硬化束流 |

**重要**：真实束是 **多能（polychromatic）**，不是教科书里的单能线——后面 **束硬化伪影** 都从这里长出来。

### 1.3 CT 和拍胸片球管的差别

- **连续旋转**：**球管 + 探测器** 装在 **机架（gantry）** 上同步转，秒级转一圈（或几圈）。
- **热管理**：高功率短时间曝光，阳极 **热容量**、散热（油冷 / 旋转阳极）决定能不能连续扫。
- **焦点与几何**：焦点越小分辨越高，但功率密度极限；**飞焦点（flying focal spot）** 等技巧在高端机里常见。

---

## 2. 光子穿过身体： Beer–Lambert

![Beer–Lambert 线积分示意](medical/figures/ct-04-beer-lambert.svg)

<p class="med-fig-cap">图 1-3 · 沿一条射线的总衰减；投影值 p 与透射比 I/I₀ 的对数成正比。</p>

强度 \(I_0\) 的窄束穿厚度 \(x\) 的均匀组织，线性衰减系数 \(\mu\)：

\[
I = I_0 \, e^{-\mu x}
\]

非均匀物体沿射线 \(s\) 是 **线积分**：

\[
I = I_0 \exp\left(-\int_{\text{ray}} \mu(s)\,ds\right)
\]

**CT 想量的就是这条积分**（或它的对数），而不是某一层「影子照片」叠在一起的那种投影。

常用对数形式 **投影值** \(p\)：

\[
p = -\ln\frac{I}{I_0} = \int_{\text{ray}} \mu(s)\,ds
\]

- \(I_0\)：**空气校准** 后的参考（无病人或仅空气路径）。
- 每条 **读数** = 沿一条扇形线的总衰减；角度转一圈 → 一堆 \(p\)。

---

## 3. 探测器在干什么

### 3.1 能量积分型（临床 CT 主流）

![探测器层栈示意](medical/figures/ct-03-detector-stack.svg)

<p class="med-fig-cap">图 1-4 · 单通道截面部：栅格 → 闪烁体 → 光电二极管 → DAS；多排沿 z 复制。</p>

典型叠层见 [资源图谱 · 探测器一节](./ct-atlas-resources.md)（含 collimator、DAS 数量级例子）。

| 环节 | 要点 |
|------|------|
| 闪烁体 | X 光 → 光，效率高、余辉要短（否则 **滞后伪影**） |
| 读出 | 每通道积分一段时间 → **数字量**（常与 \(I\) 或 \(\ln I_0/I\) 成正单调关系） |
| **DAS**（数据采集系统） | 增益、偏置、采样、抗混叠 → **原始投影视图（raw projection）** |

**多排螺旋 CT**：探测器在 **z 方向排成多行**（例如 16/64/128/320 排），一次曝光同时读**多行通道** → 对应 **扇束 / 锥束** 的一条「厚」切片数据。

### 3.2 光子计数型（光子计数 CT, PCD）

逐光子计事件、可粗分 **能谱** → 减轻束硬化、材料分解（仍处于普及 / 高端）。

与重建的关系：仍是给出 **沿射线的衰减信息**，只是统计模型更好（Poisson），迭代重建更吃香。

### 3.3 几何：一扇一束

第三维 CT 机架（俯视图直觉）：

```
        球管 ●
              ╲
               ╲ 扇束
                ╲
    ═════════════╳════════════  病人
                ╱
               ╱
              ╱
        ████████████  弧形/平板探测器阵列
```

- **fan angle**：一扇覆盖的扇形角。
- **detector channel**：扇内的一条射线 ↔ 一个 **投影 bin**。
- 机架转 **view angle** \(\theta\) → 每个 channel 得到一条 \(p_\theta\)。

---

## 4. 从硬件到「一行 sinogram」

<figure class="med-fig med-fig--photo">
  <img src="https://commons.wikimedia.org/wiki/Special:FilePath/Sinogram_and_sample_image_of_computed_tomography_of_the_jaw.jpg" alt="下颌 CT sinogram 与重建断层" loading="lazy" decoding="async" />
  <figcaption>
    图 1-5 · 左：sinogram；右：重建断层 · Kyungtaek Jun &amp; Seokhwan Yoon,
    <em>Scientific Reports</em> (2017) ·
    <a href="https://doi.org/10.1038/srep41218" rel="noopener noreferrer" target="_blank">10.1038/srep41218</a> ·
    <a href="https://creativecommons.org/licenses/by/2.5/" rel="noopener noreferrer" target="_blank">CC BY 2.5</a>
  </figcaption>
</figure>

对**固定一行探测器**（固定 z，2D 入门）：

| 维度 | 含义 |
|------|------|
| 横轴 | detector channel（射线位置 \(t\)） |
| 纵轴 | 机架角度 \(\theta\) |
| 像素亮度 | 该 \((\theta, t)\) 的 \(p\) 或校正后等价量 |

这就是 **正弦图（sinogram）** —— **重建算法的输入**（还常经 **空气校正、坏道补、束硬化校正、散射校正** 等，厂商黑箱居多）。

你 **在 DICOM 里看不到 sinogram**，看到的是重建后的 **CT Image**。

---

## 5. 和 DICOM / 临床参数的钩码

CT 实例头里常见与**采集**（不是重建细节）相关的概念：

| Tag / 术语 | 与硬件的关系 |
|------------|----------------|
| KVP、(0018,1151) X-Ray Tube Current | 球管 kVp、mA |
| (0018,1100) Reconstruction Diameter | 重建视野 FOV（扫描视野子集） |
| Spiral Pitch、(0018,9310) 等 | 螺旋：床移 / 单圈进床 vs 束宽 |
| Rescale Slope/Intercept | 已是 **HU**，不是原始投影 |

**今日只需记住**：DICOM 像素 = 重建后 \(\mu\) 的线性显示；**球管 / 探测器决定投影质量与剂量**。

---

## 6. 今日自学清单（约 2h）

- [ ] 画一张：**旋转机架 + 一扇束 + 一条射线** 穿过均匀/非均匀块。  
- [ ] 写一句：为什么 CT 用 \(\ln(I_0/I)\) 而不是直接存 \(I\)。  
- [ ] 查一张真实 CT 协议屏截图（或说明书）：找到 **kVp、mAs、转速、层厚、螺距** 各管什么。  
- [ ] 下一篇再读：[ct-reconstruction.md](./ct-reconstruction.md)（sinogram → FBP / 迭代）。

---

## 我的笔记

### 球管

（待写）

### 探测器 / 校正

**自己现在的理解**：探测器输出的是「每个角度、每个通道的读数」；**校正**要把读数变成稳定的 \(p\)（或等价 HU 前的一级数据），再交给重建。日常看片看不到 raw projection，但伪影名字能对回硬件链。

#### 信号链（一句到底）

准直 → 闪烁体 → 光电二极管 → **积分** → DAS（增益 / 偏置 / ADC）→ raw bin → **校正表** → 进 sinogram → 重建。

#### 采集前 / 空气 / 日常（低频做，但整机依赖）

| 项目 | 干什么 | 零基础记 |
|------|--------|----------|
| **Dark / offset** | 光路堵住或关束时，记「0 信号」偏置 | 通道没 X 线时也不该乱跳；**漂移**会整图偏亮暗 |
| **Air / \(I_0\)** | 无病人（或空气路径）扫描，定各通道 **参考强度** | 上面 Beer–Lambert 里的 \(I_0\) 不是常数，**要分通道分角度** |
| **Gain / flat-field** | 各通道增益不一致时做**平坦场**归一 | 不修 → 同心 **环** 或有的角上条纹 |
| **坏道（bad pixel/channel）** | 间歇失灵或常亮常灭的通道 | 用邻近通道 **插值** 顶替；表没更新 → **亮/暗环** |

##### Gain / flat-field 细一点（环与条纹从哪来）

**理想情况**：病人不在时，只要球管稳定，**每个通道**在这一角度下收到的空气读数都应该按同一尺度变成 \(p \approx 0\)（无额外衰减）。现实是：闪烁体厚度差、光电二极管不一致、DAS **增益/偏置** 标定误差、准直缝宽度差 → **同样一束空气 X 线，通道 i 与 j 的 raw counts 本就不一样**。

**平坦场在做什么**（口语版）：

1. 先扣 **offset**（暗电流）。  
2. 用 **空气扫描**（或厂商规定体模）记下每个 **（角度 θ，通道 t）**（或至少每个 t）的参考值 \(R(\theta,t)\) 或 \(R(t)\)。  
3. 有病人时把读数 **按标尺归一**，使「只有空气」时各线积分为 0。

示意（思想，不限于某一种 DAS 实现）：

\[
p(\theta,t) \;=\; \ln\frac{R(\theta,t)}{M(\theta,t)}
\]

\(M\) 为有病人测量，\(R\) 为平场/空气参考；有的链路在对数域前做 \((M-\text{offset})/(R-\text{offset})\)，但**核心都是「按本通道（最好还按 θ）的标尺拉齐」**。

**为什么是同心「环」（ring）？**

- **Sinogram**：横轴 = 通道 \(t\)，纵轴 = 角度 \(\theta\)。  
- 若 **某一个通道** 增益永久偏高（或坏道未插好），它在**所有角度**都系统偏多/偏少 → sinogram 里一条 **竖直带**（固定 \(t=t_0\)）。  
- **滤波反投影** 把这种「只与射线位置有关、与角度无关」的误差扫回图像 → 常见为以 **等中心为心、半径固定** 的 **亮/暗环**（ring artifact）。  
- 临床怀疑环：**坏道表 / 增益表 / 近期 air cal** 先查。

**为什么是「角向条纹 / 弧段」而不是整圆？**

| 情况 | 机制 | 图上大概长啥样 |
|------|------|----------------|
| 平场只按 **通道 t**，没按 **θ** 更新 | 球管 **heel effect**、off-focal：同一 kVp/mAs 下，不同机架角的束强/谱变 | **部分角度**的弧、楔形条，不像完美整环 |
| **增益/偏置温漂** | 长扫描中漂移，前半圈 vs 后半圈标尺不一致 | 沿 **θ 方向**缓变条带；螺旋有时像斜纹 |
| 平场与 **bowtie / 滤过 / kVp 协议** 不匹配 | 边缘通道空气路径与校准时不同 | 靠 **FOV 外缘** 的条带、不均匀底噪 |
| **散射校正**不足（常和平场问题叠在一起） | 病人引入散射，各通道不等 | 低对比 **雾、条带**；多随解剖变，不固定半径 |

**和坏道、束硬化的分辨（好记）**：

- **坏道**：一条 **锐利** 环/弧，位置 **固定**，换部位环还在同一半径。  
- **增益/平场过期**：常 **多条细环** 或整幅 **发灰**；换协议、重做 air cal 后变化明显。  
- **束硬化**：跟 **骨 / 碘 / 造影剂** 走，不是稳定的机械环。

**多排（z）**：一般 **每一排 detector row** 各有一套平场；某一行坏 → 伪影出现在 **对应层位置** 的环或横纹。

工程师侧叫 **calibration scan / daily QC**；临床协议里有时写 **Air cal**、**Detector cal**（因厂商而异）。

#### 扫描中 / 算法侧（名字听到即可）

| 项目 | 与探测器的关系 | 图像上若失败 |
|------|----------------|--------------|
| **散射校正** | 散射仍进探测器，算进 \(I\) | 对比度塌、**条带/雾状**（CT 有体模 scatter correction） |
| **束硬化校正** | 多能束 → \(\mu\) 非线性；多在**重建前/中**做 | **杯状 / 硬化伪影**（骨/碘旁假 LOW）；根子在球管光谱 + 物体，不单是探测器 |
| **滞后 / 余辉** | 闪烁体发光拖尾 | **拖影、双层 ghost**（高跟转速有关） |

更深表：[资源图谱 · 伪影表](./ct-atlas-resources.md#五伪影--剂量--图像质量查表用)、[重建纲要 § 伪影](./ct-reconstruction.md)。

#### 和 DICOM 的分工

- **KVP、mA、Exposure Time**：球管侧（本篇 §1）。  
- **Rescale → HU**：已是**重建后**体素；**不是**单通道 raw。  
- Sinogram / 原始投影：**一般不进 PACS**，故校正讨论多在线下或厂商文档。

#### 今日自问（探测器校正）

- [ ] \(I_0\) 为什么「要按通道校正」，不能用一个数？  
- [ ] 图上**整圈亮环**，先猜坏道还是增益表，再猜束硬化？  
- [ ] 多排 CT：校正是否还要管 **z 向各行**（是，每排也是一条通道族）？

### 还不清楚的点

（待写）