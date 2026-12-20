/**
 * DICOM learning explorer — concepts, workflows, curated external resources.
 */

/** @typedef {'overview' | 'hierarchy' | 'format' | 'pixel' | 'tags' | 'resources'} DicomDomainId */

/** @type {{ id: DicomDomainId, label: string, hint: string }[]} */
export const DICOM_DOMAINS = [
  { id: 'overview', label: '概览', hint: '文件 + 网络 · PS3 地图' },
  { id: 'hierarchy', label: '模型与工作流', hint: '四层 · 院内路径' },
  { id: 'format', label: '文件编码', hint: 'P10 · VR · Sequence' },
  { id: 'pixel', label: '像素与显示', hint: 'HU · 窗宽窗位 · 体数据' },
  { id: 'tags', label: '数据元素', hint: 'Tag 速查' },
  { id: 'resources', label: '外部资料', hint: '博客 · 文档 · GitHub' },
];

/** @type {{ title: string, body: string }[]} */
export const OVERVIEW_BLOCKS = [
  {
    title: 'DICOM 的双重身份',
    body:
      '同一标准同时定义 **磁盘上的 Part 10 文件** 与 **网络上的 DIMSE 服务**（C-STORE / C-FIND / C-MOVE 等）。现代系统还常用 **DICOMweb**（STOW-RS / QIDO-RS / WADO-RS）走 HTTP。初学路径：先读懂自描述文件，再理解 SCP/SCU 对话。',
  },
  {
    title: '自描述文件',
    body:
      '没有「侧车数据库」也能复原临床语境：患者、检查、设备、采集参数、像素编码全部以 **Tag 数据集** 存在文件内。PNG 只有像素；DICOM 文件 = 元数据 + 可选压缩像素。',
  },
  {
    title: '标准文档怎么读（PS3 分卷）',
    body:
      'NEMA 在线免费：**PS3.3** 信息模型与 IOD；**PS3.4** 服务类；**PS3.5** 数据结构与编码；**PS3.6** 数据字典；**PS3.7** 消息交换；**PS3.10** 介质存储格式；**PS3.18** DICOMweb。日常查 Tag 以 PS3.6 为主，实现解析器以 PS3.5/10 为主。',
  },
  {
    title: '与 HL7 / FHIR 的边界',
    body:
      '医嘱、收费、文字报告多在 **HL7 v2 / FHIR**；影像像素与采集元数据在 **DICOM**。**IHE** 规定二者如何拼接（例如 MWLM、XDS-I）。急诊 CT 故事线：HL7 下单 → Worklist 回填患者信息 → 扫描 → C-STORE 入 PACS → 报告回 EHR。',
  },
];

/** @type {{ step: string, protocol: string, detail: string }[]} */
export const CLINICAL_WORKFLOW = [
  { step: '1. 医嘱', protocol: 'HL7 → RIS', detail: 'His/EHR 开检查；尚无 DICOM 像素。' },
  { step: '2. Worklist', protocol: 'DICOM MWL', detail: '设备向 RIS 拉取当天日程，选中后自动写入 Patient ID / Accession，减少误登记。' },
  { step: '3. MPPS', protocol: 'DICOM MPPS', detail: '扫描开始/结束、剂量等状态回传 RIS。' },
  { step: '4. 重建', protocol: '厂商私有', detail: '原始投影/ k-space 在设备侧重建成 Hundreds of Instances。' },
  { step: '5. C-STORE', protocol: 'DICOM Storage', detail: '逐实例推送到 PACS/VNA；SCU=设备，SCP=归档。' },
  { step: '6. Storage Commitment', protocol: '可选', detail: '设备在删本地副本前要求 PACS 确认已持久化。' },
  { step: '7. 调阅', protocol: 'C-FIND/MOVE 或 WADO', detail: '工作站按层级查询 Study/Series 并取像素。' },
  { step: '8. 报告', protocol: 'HL7 + 调阅链接', detail: '文字报告在 RIS；影像链接常经 DICOMweb 打开 viewer。' },
];

/** @type {{ level: string, uidTag: string, meaning: string }[]} */
export const HIERARCHY_LEVELS = [
  { level: 'Patient', uidTag: '—', meaning: '患者层：身份与人口统计学信息（PII）；可有多项 Study。' },
  { level: 'Study', uidTag: '(0020,000D) Study Instance UID', meaning: '一次就诊相关的成像事件；急诊胸部 CT 通常对应一个 Study。' },
  { level: 'Series', uidTag: '(0020,000E) Series Instance UID', meaning: '相同采集协议的一组 Instance：平扫/动脉期/延迟期各一 Series。' },
  { level: 'Instance', uidTag: '(0008,0018) SOP Instance UID', meaning: '可存储对象的一帧或一层；CT 容积的每层常是一个 Instance。' },
];

/** @type {{ level: string, keyTags: string, humanKeys: string, note: string }[]} */
export const HIERARCHY_KEY_TAGS = [
  {
    level: 'Patient',
    keyTags: '(0010,0010) PN · (0010,0020) LO · (0010,0030) DA',
    humanKeys: 'Patient Name / Patient ID / Birth Date',
    note: '无全局 Patient UID；PACS 用 ID+姓名匹配，勿用姓名当唯一键。',
  },
  {
    level: 'Study',
    keyTags: '(0020,000D) UI · (0008,0020)/(0008,0030) DA/TM · (0008,0050) SH',
    humanKeys: 'Study Instance UID · Study Date/Time · Accession Number',
    note: '一次挂号/急诊检查常对应一个 Study；(0008,1030) Study Description 给人看的摘要。',
  },
  {
    level: 'Series',
    keyTags: '(0020,000E) UI · (0020,0011) IS · (0008,0060) CS · (0008,103E) LO',
    humanKeys: 'Series Instance UID · Series Number · Modality · Series Description',
    note: '同一 Study 内按 Series Number 排序；不同协议/相位 = 不同 Series。',
  },
  {
    level: 'Instance',
    keyTags: '(0008,0018) UI · (0020,0013) IS · (0020,0032)/(0020,0037) DS',
    humanKeys: 'SOP Instance UID · Instance Number · Position/Orientation',
    note: 'CT 容积每层一个 Instance；排序用 Instance Number 或 Image Position 的 Z 分量。',
  },
];

/**
 * Emergency chest CT example tree (one Study, multiple Series).
 * @type {{ label: string, detail: string }[]}
 */
export const STUDY_SERIES_TREE = [
  { label: 'Patient', detail: 'PatientID=ANON001（教学样例）' },
  { label: '└ Study', detail: 'StudyUID=1.2.40… · Accession=A20260101 · Description=CT CHEST W' },
  { label: '   ├ Series 1', detail: 'SeriesUID=1.2.40… · SeriesNumber=1 · Modality=CT · Scout / localizer' },
  { label: '   ├ Series 2', detail: 'SeriesNumber=2 · Description=CHEST 1.25mm · 300+ Instances（薄层轴位）' },
  { label: '   ├ Series 3', detail: 'SeriesNumber=3 · Description=BONE 3mm · 另套窗/层厚重建' },
  { label: '   └ Series 4', detail: 'SeriesNumber=4 · Modality=PR 或 SR · dose / structured report（可无像素）' },
];

/** @type {{ topic: string, detail: string }[]} */
export const QUERY_RETRIEVE_LEVELS = [
  {
    topic: 'C-FIND 查询层级',
    detail:
      'Patient Root：从 PATIENT 起向下缩小；Study Root（更常见）：先按 Study Date / Accession / Patient ID 命中 STUDY，再 SERIES，再 IMAGE。各层返回的 Identifier 数据集只含匹配键 + 层级 UID。',
  },
  {
    topic: 'C-MOVE / C-GET',
    detail:
      '在已知 Study/Series UID 后，向 SCP 请求把 Instance 拉到本地 AE。MOVE 经第三方 AE 转发；GET 由同一连接直接回传。',
  },
  {
    topic: 'DICOMweb 对应',
    detail:
      'QIDO-RS 查 Study/Series/Instance 元数据（JSON）；WADO-RS 按 UID 取单帧/多帧或 bulk pixel。层级语义与 DIMSE 一致，只是 HTTP + REST。',
  },
  {
    topic: '与 RIS 对齐',
    detail:
      'Accession Number (0008,0050) 把 Study 和医嘱对上；MWL 下发的 Scheduled Procedure Step 在到达 PACS 时常已写入 Patient/Study 层 Tag。',
  },
];

/** @type {{ term: string, explain: string }[]} */
export const MODEL_GLOSSARY = [
  { term: 'IOD（Information Object Definition）', explain: '某类对象必须/可选携带的 Tag 集合模板，如 CT Image IOD。' },
  { term: 'SOP Class', explain: 'IOD + 允许的操作（多为 Storage）；由 (0008,0016) SOP Class UID 标识。' },
  { term: 'Composite vs Normalized', explain: '影像多为 Composite（像素+头在一个文件）；剂量/状态对象可为 Normalized。' },
  { term: 'UID 生成', explain: '设备用根 UID + 子后缀保证全球唯一；勿用文件名当主键。' },
];

/** @type {{ topic: string, detail: string }[]} */
export const FORMAT_TOPICS = [
  {
    topic: 'Part 10 物理布局',
    detail:
      '128 byte Preamble（可空）+ 4 字节 `DICM` + File Meta（0002,xxxx 组，固定 Explicit VR LE）+ Data Set。若仅有 Data Set、无 Meta，称为裸数据集，需用 dcmconv/dcmread 指定 Transfer Syntax。',
  },
  {
    topic: '数据元素四元组',
    detail: 'Tag + VR + Length + Value。Explicit VR 下 VR 占 2 字符；Implicit VR 无 VR 字段，靠字典推断（老式，少见）。',
  },
  {
    topic: 'Sequence（SQ）与嵌套',
    detail:
      '结构化报告、协议块、参考帧等用 SQ 嵌套子数据集。解析器必须递归读 Item，不能当扁平字符串。（参见 pydicom Sequence 教程）',
  },
  {
    topic: 'Transfer Syntax UID (0002,0010)',
    detail:
      '1.2.840.10008.1.2.1 = Explicit VR LE（最常见未压缩）；1.2.840.10008.1.2.4.x = JPEG/J2K 等。读像素前必须按 Syntax 解压/解码。',
  },
  {
    topic: '多帧与 Functional Groups',
    detail: 'Enhanced MR/CT 用 Per-Frame Functional Groups Sequence 描述每帧几何，而非成百个单帧文件；初学仍先掌握单帧 CT Instance。',
  },
];

/** @type {{ vr: string, name: string, note: string }[]} */
export const VR_REFERENCE = [
  { vr: 'UI', name: 'Unique Identifier', note: 'UID 字符串，无填充长度' },
  { vr: 'CS', name: 'Code String', note: '大写枚举，如 CT、ORIGINAL' },
  { vr: 'IS', name: 'Integer String', note: '可带符号整数字符串' },
  { vr: 'DS', name: 'Decimal String', note: '浮点文本，窗宽窗位、间距' },
  { vr: 'DA', name: 'Date', note: 'YYYYMMDD' },
  { vr: 'TM', name: 'Time', note: 'HHMMSS.ffffff' },
  { vr: 'PN', name: 'Person Name', note: '分量用 ^ 分隔' },
  { vr: 'LO', name: 'Long String', note: '最长 64 字符' },
  { vr: 'US', name: 'Unsigned Short', note: '16-bit 无符号' },
  { vr: 'SS', name: 'Signed Short', note: '有符号像素偏移等' },
  { vr: 'OW / OB', name: 'Other Word/Byte', note: '像素载荷常用' },
  { vr: 'SQ', name: 'Sequence', note: '嵌套数据集' },
];

/** @type {{ topic: string, detail: string }[]} */
export const PIXEL_TOPICS = [
  {
    topic: 'Photometric Interpretation',
    detail:
      'MONOCHROME2（CT 常见，灰度递增）、RGB、PALETTE COLOR 等。决定如何把存储值映射到显示灰度或彩色。',
  },
  {
    topic: 'Rescale Slope / Intercept (CT)',
    detail: '存储值 → HU：HU = pixel × (0028,1053) Slope + (0028,1052) Intercept。肺窗/骨窗是在 HU 上的显示窗，不是文件里改像素。',
  },
  {
    topic: 'Window Center / Width',
    detail: '(0028,1050)/(0028,1051) 建议显示 LUT；不同专科预设不同。阅读器可 override，不改原始 Pixel Data。',
  },
  {
    topic: 'Slice 排序与 3D',
    detail:
      '用 Image Position (Patient) (0020,0032) + Image Orientation (0020,0037) + Instance Number 排序切片堆叠。Redbrick / pydicom 教程常用 Study→Series 字典再按 Z 轴叠体。',
  },
  {
    topic: '压缩与解压责任',
    detail: 'JPEG-LS、JPEG 2000、RLE 等由 Transfer Syntax 声明；库（pydicom、GDCM）负责解压后才得到 ndarray。',
  },
];

/** @type {{ code: string, lang: string, caption: string, sourceUrl: string, sourceLabel: string }[]} */
export const CODE_RECIPES = [
  {
    lang: 'python',
    caption: '读取数据集并访问 Tag（pydicom 官方 Dataset basics）',
    sourceLabel: 'pydicom tutorials',
    sourceUrl: 'https://pydicom.github.io/pydicom/stable/tutorials/dataset_basics.html',
    code: `from pydicom import dcmread

ds = dcmread("CT_small.dcm")
print(ds.StudyInstanceUID, ds.Modality)
print(ds.get("PatientName"))  # 勿外传真实 PHI`,
  },
  {
    lang: 'python',
    caption: '按 Study / Series 组织多个 Instance（Redbrick CV 教程思路）',
    sourceLabel: 'redbrick-ai/blogs',
    sourceUrl: 'https://github.com/redbrick-ai/blogs/blob/master/intro-to-dicom-for-computer-vision/dicom.ipynb',
    code: `from collections import defaultdict

by_study = defaultdict(lambda: defaultdict(list))
for path in paths:
    ds = dcmread(path)
    by_study[ds.StudyInstanceUID][ds.SeriesInstanceUID].append(ds)`,
  },
  {
    lang: 'python',
    caption: '打印 Study / Series 摘要（本地文件夹批阅）',
    sourceLabel: 'pydicom',
    sourceUrl: 'https://pydicom.github.io/pydicom/stable/tutorials/dataset_basics.html',
    code: `for path in sorted(paths):
    ds = dcmread(path, stop_before_pixels=True)
    print(ds.StudyInstanceUID[:24], "…")
    print(" ", ds.SeriesNumber, ds.SeriesDescription, "inst", ds.InstanceNumber)`,
  },
  {
    lang: 'bash',
    caption: 'Study Root C-FIND（DCMTK findscu 示意）',
    sourceLabel: 'DCMTK findscu',
    sourceUrl: 'https://support.dcmtk.org/docs/findscu.html',
    code: `findscu -aec ORTHANC -aet TEST -S -k QueryRetrieveLevel=STUDY \\
  -k PatientID= -k StudyDate=20260101 -k AccessionNumber= localhost 4242`,
  },
  {
    lang: 'bash',
    caption: '离线查看 Tag（DCMTK dcmdump）',
    sourceLabel: 'DCMTK docs',
    sourceUrl: 'https://support.dcmtk.org/docs/dcmdump.html',
    code: `dcmdump +P 200 study.dcm   # 限制输出长度
dcmdump -M +P 16 study.dcm   # 显示已知 UID 友好名`,
  },
  {
    lang: 'bash',
    caption: '验证远端 DICOM 监听（C-ECHO）',
    sourceLabel: 'dicomly.io DCMTK 参考',
    sourceUrl: 'https://dicomly.io/learn/dcmtk-commands-for-developers/',
    code: `echoscu -aec ORTHANC -aet TEST localhost 4242`,
  },
];

/** @type {{ mod: string, name: string, note: string }[]} */
export const MODALITIES = [
  { mod: 'CT', name: 'Computed Tomography', note: 'HU、薄层容积、剂量结构化对象' },
  { mod: 'MR', name: 'Magnetic Resonance', note: '多序列 T1/T2/DWI；Enhanced MR 多帧' },
  { mod: 'US', name: 'Ultrasound', note: '多帧 cineloop；有时无 Patient 字段的脱敏研究' },
  { mod: 'CR/DX', name: 'X-Ray', note: '投影影像，单帧为主' },
  { mod: 'PT/NM', name: 'PET / Nuclear', note: '叠合 CT；Units、Decay Correction 等 Tag' },
  { mod: 'SR', name: 'Structured Report', note: '树状 TID 内容，无传统像素' },
];

/** @type {{ tag: string, name: string, vr: string, note: string }[]} */
export const TAG_REFERENCE = [
  { tag: '(0008,0008)', name: 'Image Type', vr: 'CS', note: 'ORIGINAL/PRIMARY 等' },
  { tag: '(0008,0020)', name: 'Study Date', vr: 'DA', note: 'YYYYMMDD' },
  { tag: '(0008,0030)', name: 'Study Time', vr: 'TM', note: '' },
  { tag: '(0008,0050)', name: 'Accession Number', vr: 'SH', note: '与 RIS 关联' },
  { tag: '(0020,0010)', name: 'Study ID', vr: 'SH', note: '机构内检查号，非 Study UID' },
  { tag: '(0008,1030)', name: 'Study Description', vr: 'LO', note: '检查描述（可读）' },
  { tag: '(0008,103E)', name: 'Series Description', vr: 'LO', note: '序列描述' },
  { tag: '(0018,0015)', name: 'Body Part Examined', vr: 'CS', note: 'CHEST / ABDOMEN 等' },
  { tag: '(0018,0050)', name: 'Slice Thickness', vr: 'DS', note: 'mm；同 Series 内常一致' },
  { tag: '(0018,1030)', name: 'Protocol Name', vr: 'LO', note: '扫描协议名' },
  { tag: '(0008,0060)', name: 'Modality', vr: 'CS', note: 'CT / MR / …' },
  { tag: '(0008,0016)', name: 'SOP Class UID', vr: 'UI', note: '对象类型' },
  { tag: '(0008,0018)', name: 'SOP Instance UID', vr: 'UI', note: '本文件 UID' },
  { tag: '(0010,0010)', name: 'Patient Name', vr: 'PN', note: 'PHI' },
  { tag: '(0010,0020)', name: 'Patient ID', vr: 'LO', note: 'PHI' },
  { tag: '(0010,0030)', name: 'Patient Birth Date', vr: 'DA', note: 'PHI' },
  { tag: '(0020,000D)', name: 'Study Instance UID', vr: 'UI', note: 'Study 键' },
  { tag: '(0020,000E)', name: 'Series Instance UID', vr: 'UI', note: 'Series 键' },
  { tag: '(0020,0011)', name: 'Series Number', vr: 'IS', note: 'UI 排序' },
  { tag: '(0020,0013)', name: 'Instance Number', vr: 'IS', note: '层号' },
  { tag: '(0020,0032)', name: 'Image Position (Patient)', vr: 'DS', note: '3D 位置 mm' },
  { tag: '(0020,0037)', name: 'Image Orientation (Patient)', vr: 'DS', note: '行/列方向余弦' },
  { tag: '(0028,0002)', name: 'Samples per Pixel', vr: 'US', note: '1=灰度, 3=RGB' },
  { tag: '(0028,0004)', name: 'Photometric Interpretation', vr: 'CS', note: 'MONOCHROME2 等' },
  { tag: '(0028,0010)', name: 'Rows', vr: 'US', note: '高度' },
  { tag: '(0028,0011)', name: 'Columns', vr: 'US', note: '宽度' },
  { tag: '(0028,0030)', name: 'Pixel Spacing', vr: 'DS', note: 'mm/像素' },
  { tag: '(0028,0100)', name: 'Bits Allocated', vr: 'US', note: '每样本分配位数' },
  { tag: '(0028,1052)', name: 'Rescale Intercept', vr: 'DS', note: 'CT HU' },
  { tag: '(0028,1053)', name: 'Rescale Slope', vr: 'DS', note: 'CT HU' },
  { tag: '(0028,1050)', name: 'Window Center', vr: 'DS', note: '显示' },
  { tag: '(0028,1051)', name: 'Window Width', vr: 'DS', note: '显示' },
  { tag: '(7FE0,0010)', name: 'Pixel Data', vr: 'OW/OB', note: '或 Float Pixel Data 等' },
];

/** @type {{ cat: string, items: { title: string, url: string, blurb: string, lang?: string }[] }[]} */
export const EXTERNAL_RESOURCES = [
  {
    cat: '长篇概念（英文）',
    items: [
      {
        title: 'DICOM Explained (2026 rewrite)',
        url: 'https://www.saravanansubramanian.com/blog/dicomintro/',
        blurb: '急诊 CT 全院路径 + 文件/网络/DICOMweb 总览；作者另有 27 章免费教程系列。',
        lang: 'EN',
      },
      {
        title: 'Understanding DICOM with Orthanc — Orthanc Book',
        url: 'https://orthanc.uclouvain.be/book/dicom-guide.html',
        blurb: '用工程师熟悉的术语映射 DICOM 文件与 REST 生态，适合第二遍阅读。',
        lang: 'EN',
      },
      {
        title: 'Innolitics — Overview of DCMTK',
        url: 'https://innolitics.com/articles/overview-of-DCMTK-the-DICOM-toolkit/',
        blurb: 'SCU/SCP 与 dcmdump/storescu 等工具生态全景。',
        lang: 'EN',
      },
    ],
  },
  {
    cat: '官方与规范',
    items: [
      {
        title: 'NEMA DICOM PS3 标准首页',
        url: 'https://www.dicomstandard.org/current',
        blurb: 'PS3.3–3.18 在线 HTML；查 Tag 用 PS3.6 数据字典。',
        lang: 'EN',
      },
      {
        title: 'pydicom 官方教程索引',
        url: 'https://pydicom.github.io/pydicom/stable/tutorials/index.html',
        blurb: 'Dataset、像素、DICOMDIR、SR、JSON 等分主题教程。',
        lang: 'EN',
      },
      {
        title: 'DCMTK dcmdump 手册',
        url: 'https://support.dcmtk.org/docs/dcmdump.html',
        blurb: '离线审阅 Tag 的默认手段；支持 +P 限制冗长输出。',
        lang: 'EN',
      },
    ],
  },
  {
    cat: 'GitHub / Notebook',
    items: [
      {
        title: 'pydicom/pydicom',
        url: 'https://github.com/pydicom/pydicom',
        blurb: '纯 Python 读写 DICOM；与 pynetdicom（网络）、deid（脱敏）等同生态。',
        lang: 'EN',
      },
      {
        title: 'Intro to DICOM for Computer Vision',
        url: 'https://github.com/redbrick-ai/blogs/blob/master/intro-to-dicom-for-computer-vision/dicom.ipynb',
        blurb: 'Study/Series 字典、像素与 matplotlib 显示；CV 入门经典 Notebook。',
        lang: 'EN',
      },
      {
        title: 'DICOM Using Python (PyDicom 入门)',
        url: 'https://github.com/OmarAlkousa/DICOM-Using-Python/blob/main/DICOM_Using_PyDicom/Introducing_PyDicom%2C_its_Classes%2C_Methods%2C_and_Attributes.ipynb',
        blurb: 'Dataset / DataElement / Sequence 与 pixel_array 讲解。',
        lang: 'EN',
      },
    ],
  },
  {
    cat: '命令行速查',
    items: [
      {
        title: 'DCMTK commands for developers',
        url: 'https://dicomly.io/learn/dcmtk-commands-for-developers/',
        blurb: 'echoscu / storescu / dcmdump 等八件套与真实输出示例。',
        lang: 'EN',
      },
    ],
  },
];

/** @type {{ id: string, text: string, domain: DicomDomainId }[]} */
export const LEARN_CHECKLIST = [
  { id: 'o1', domain: 'overview', text: '能说清 DICOM 同时覆盖「文件格式」与「网络服务」' },
  { id: 'o2', domain: 'overview', text: '知道查 Tag 用 PS3.6，解析字节用 PS3.5/10' },
  { id: 'o3', domain: 'overview', text: '能区分 DICOM 像素 vs HL7 医嘱/报告' },
  { id: 'h1', domain: 'hierarchy', text: '画出 Patient→Instance 并举例多 Series CT' },
  { id: 'h2', domain: 'hierarchy', text: '描述 Worklist → C-STORE → 调阅 至少三步' },
  { id: 'h3', domain: 'hierarchy', text: '解释 IOD 与 SOP Class 的区别' },
  { id: 'h4', domain: 'hierarchy', text: '能区分 Study ID、Accession 与 Study Instance UID' },
  { id: 'h5', domain: 'hierarchy', text: '说出 C-FIND 在 STUDY vs SERIES 层各查什么键' },
  { id: 'f1', domain: 'format', text: '说出 Part 10 前导 + DICM + Meta + Data Set' },
  { id: 'f2', domain: 'format', text: '知道 SQ 需递归解析，不能当普通字符串' },
  { id: 'p1', domain: 'pixel', text: '会用 Slope/Intercept 把 CT 存储值换成 HU' },
  { id: 'p2', domain: 'pixel', text: '理解窗宽窗位只影响显示，不修改 Pixel Data' },
  { id: 't1', domain: 'tags', text: '熟练查 Modality、UID 三联与 Image Position/Orientation' },
  { id: 'r1', domain: 'resources', text: '完成一次 pydicom 或 dcmdump 只读练习（合规样例）' },
];
