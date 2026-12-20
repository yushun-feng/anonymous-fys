/**
 * 装机教学数据：接口（插槽）与组装步骤。
 * 三维沙盘只负责渲染，接口说明与顺序全部从这里读取，
 * 以后要加新接口 / 新步骤，只改这个文件。
 */

/**
 * @typedef {Object} InterfaceDef
 * @property {string} id
 * @property {string} name        中文名
 * @property {string} abbr        简称，用于模型上的标签
 * @property {string} part        所属部件 id（拆解时标记跟随移动）
 * @property {[number, number, number]} at 世界坐标（未拆解时）
 * @property {string} pins        针脚
 * @property {string} accepts     能插什么
 * @property {string} key         防呆/方向
 * @property {string[]} pitfalls  常见错误
 * @property {string[]} steps     属于哪些组装步骤 id
 */

/** @type {InterfaceDef[]} */
export const INTERFACES = [
  {
    id: 'cpu-socket',
    name: 'CPU 插槽',
    abbr: 'LGA / AM5',
    part: 'cpu',
    at: [1, 8, 18.6],
    pins: 'LGA1700：1700 触点；AM5：1718 针（LGA）',
    accepts: '对应插槽的 CPU，注意针脚面朝下、三角标记对齐',
    key: '插槽一角与 CPU 一角各有一个三角形，压杆扣下前必须完全落位',
    pitfalls: [
      'LGA 触点弯了不可自助修复，只能换主板',
      'AM4 是 PGA（CPU 带针），AM5 改成 LGA，两者不通用',
      '散热器扣具压力不均会压弯主板',
    ],
    steps: ['platform'],
  },
  {
    id: 'dimm',
    name: '内存插槽',
    abbr: 'DIMM',
    part: 'ram',
    at: [8.6, 6, 17.2],
    pins: 'DDR5 288pin（DDR4 288pin，但缺口位置不同）',
    accepts: 'DDR5 UDIMM，插 2 条时优先 A2 / B2（第二条和第四条槽）',
    key: '金手指缺口偏心，插反插不进；两端卡扣压平才算到位',
    pitfalls: [
      'DDR4 与 DDR5 缺口位置不同，物理上都插不进，别硬压',
      '只插一条时插错槽会跑单通道，带宽减半',
      '开机无显示时先重插内存，是最常见的自检失败原因',
    ],
    steps: ['platform'],
  },
  {
    id: 'pcie-x16',
    name: 'PCIe x16 插槽',
    abbr: 'PCIe x16',
    part: 'gpu',
    at: [2, -4, 19.2],
    pins: 'x16 连接器 164pin（电气通道 16 条）',
    accepts: '显卡；也可插 x1/x4/x8 设备（向下兼容，自动降速）',
    key: '尾部有卡扣，插到底会听到咔哒；拆显卡要先按下卡扣',
    pitfalls: [
      '插槽最大供电 75W，超过必须接显卡辅助供电',
      '机箱挡板没拆、显卡没插到底，会出现“风扇转但不显示”',
      'PCIe 4.0 卡插 3.0 槽能用，但带宽减半',
    ],
    steps: ['gpu'],
  },
  {
    id: 'm2',
    name: 'M.2 插槽',
    abbr: 'M.2 M-Key',
    part: 'storage',
    at: [4, -7.5, 19.2],
    pins: 'M-Key（缺口在右侧），长度支持 2242/2260/2280',
    accepts: 'NVMe 固态（PCIe x4）；SATA 协议的 M.2 盘插 M-Key 通常不识别',
    key: '以约 30° 斜插入槽、压平后拧螺柱固定，不要平推硬塞',
    pitfalls: [
      'B-Key 与 M-Key 缺口位置不同，NVMe 盘多为 M-Key',
      '没装散热片长时间写入会降速',
      '部分主板与 SATA 口共享通道，插满 M.2 会让某个 SATA 口失效',
    ],
    steps: ['platform'],
  },
  {
    id: 'atx24',
    name: '24pin 主板供电',
    abbr: 'ATX 24pin',
    part: 'motherboard',
    at: [11.5, 4, 18.4],
    pins: '24pin（20+4 可拆分），含 +12V / +5V / +3.3V / PS-ON',
    accepts: '电源的主板供电线，卡扣侧朝外',
    key: '卡扣必须扣住，未插到底会在高负载时随机重启',
    pitfalls: [
      '20+4 拆分设计是给老主板用的，新主板要合起来插满 24',
      'PS-ON（绿线）短接可强制启动电源，用于单独测试电源',
    ],
    steps: ['psu'],
  },
  {
    id: 'eps8',
    name: 'CPU 供电',
    abbr: 'EPS 8pin',
    part: 'motherboard',
    at: [11.5, 17, 18.4],
    pins: '8pin（常为 4+4 可拆），提供 CPU VRM 的 +12V',
    accepts: '电源标有 CPU / EPS 的 8pin 线',
    key: '4+4 拆分，两个 4pin 有防呆形状，只能按唯一方向合拢',
    pitfalls: [
      'EPS 8pin 与 PCIe 8pin 外观接近但针脚定义不同，插错可能烧主板',
      '只插 4pin 能让机器点亮，但高功耗 CPU 会掉压重启',
      '高端主板有 8+8 或 8+4，需要对应数量的线',
    ],
    steps: ['psu'],
  },
  {
    id: 'pcie-power',
    name: '显卡辅助供电',
    abbr: 'PCIe 8pin / 12VHPWR',
    part: 'gpu',
    at: [2, 1.2, 10],
    pins: '6pin（75W）/ 8pin（150W）/ 12VHPWR 16pin（600W）',
    accepts: '电源标注 PCIe / VGA 的线；6+2 可组合成 8pin',
    key: '12VHPWR 要完全插到底，弯折半径不足会接触不良发热',
    pitfalls: [
      '一根线带两个 8pin 的分线（daisy chain）在高功耗卡上容易过载',
      '12VHPWR 未插到底的典型症状是接口熔毁',
      '不要用 EPS 线接显卡，针脚定义不同',
    ],
    steps: ['gpu'],
  },
  {
    id: 'sata',
    name: 'SATA 接口',
    abbr: 'SATA',
    part: 'storage',
    at: [8, -9.5, 18.4],
    pins: '数据 7pin + 供电 15pin，两个接口彼此独立',
    accepts: '2.5/3.5 英寸硬盘、光驱；数据线接主板，供电线接电源',
    key: 'L 形防呆，插反插不进；数据线有卡扣',
    pitfalls: [
      '只插了数据线没插供电，BIOS 里看不到盘',
      'SATA 3.0 上限约 600MB/s，不适合装系统盘以外的重负载场景',
    ],
    steps: ['storage'],
  },
  {
    id: 'fpanel',
    name: '前面板跳线',
    abbr: 'F_PANEL',
    part: 'motherboard',
    at: [6, -10.8, 18.4],
    pins: '9pin 排针：PWR_SW / RESET / HDD_LED / PWR_LED（含空针）',
    accepts: '机箱前面板的开关、重启、硬盘灯、电源灯',
    key: '开关与重启不分正负，LED 分正负（接反只是不亮）',
    pitfalls: [
      '最常见的“按开机键没反应”，多半是 PWR_SW 插错针',
      '主板说明书上的针脚图与丝印缩写要对照着看',
    ],
    steps: ['front'],
  },
  {
    id: 'usb3',
    name: '前置 USB 3.x',
    abbr: 'USB 3.2 19pin',
    part: 'motherboard',
    at: [9, -11.6, 18.4],
    pins: '19pin（2×10，缺一针防呆）',
    accepts: '机箱前置 USB 3.0/3.2 接口线',
    key: '缺口位置唯一，插反插不进；针脚细，歪一根整组失效',
    pitfalls: [
      '用力过猛会掰弯针脚，只能返修',
      'Type-C 前置口是另一组 Key-A / 20pin 接口，不能混插',
    ],
    steps: ['front'],
  },
  {
    id: 'audio',
    name: '前置音频',
    abbr: 'HD Audio',
    part: 'motherboard',
    at: [10.5, -12.4, 18.4],
    pins: '9pin（2×5，缺一针）',
    accepts: '机箱前置耳机 / 麦克风',
    key: '与 USB 2.0 9pin 外观相似，插错会短路，务必看丝印',
    pitfalls: [
      'AC97 是旧标准，现代机箱都是 HD Audio',
      '插错到 USB 2.0 针脚可能导致保护性关机',
    ],
    steps: ['front'],
  },
  {
    id: 'fan4',
    name: '风扇接口',
    abbr: 'SYS_FAN 4pin',
    part: 'fans',
    at: [4, 12, 18.4],
    pins: '4pin：GND / +12V / 转速信号 / PWM',
    accepts: '机箱风扇、CPU 风扇（CPU_FAN 必须有转速信号）',
    key: '3pin 风扇可插 4pin 口（少一根 PWM，靠调压调速）',
    pitfalls: [
      'CPU_FAN 空着不开机（主板会报错保护）',
      '一个口串多个风扇会超电流，用集线器更安全',
    ],
    steps: ['front'],
  },
];

/**
 * @typedef {Object} StepDef
 * @property {string} id
 * @property {string} label
 * @property {string} detail
 * @property {string[]} interfaces  相关接口 id，用于三维高亮
 * @property {string[]} parts       该阶段显示哪些部件（累积式：从主板平台开始逐步加入）
 * @property {{ pos: [number, number, number], target: [number, number, number] }} view 该阶段的相机位置与注视点
 */

/** @type {StepDef[]} */
export const STEPS = [
  {
    id: 'platform',
    label: '1 · 主板平台',
    detail: '在机箱外完成：CPU 落位并压杆 → 涂硅脂装散热器 → 内存插 A2/B2 → M.2 斜插固定。此时主板还是裸板，最容易操作。',
    interfaces: ['cpu-socket', 'dimm', 'm2'],
    parts: ['motherboard', 'cpu', 'cooler', 'ram', 'storage'],
    view: { pos: [12, 10, 64], target: [1, 4, 16] },
  },
  {
    id: 'psu',
    label: '2 · 电源与主供电',
    detail: '电源下置、风扇朝下（有防尘网时）。先接 24pin 与 EPS 8pin，线材从背板走，正面只留必要长度。',
    interfaces: ['atx24', 'eps8'],
    parts: ['motherboard', 'cpu', 'cooler', 'ram', 'storage', 'psu'],
    view: { pos: [40, -2, 60], target: [2, -6, 14] },
  },
  {
    id: 'gpu',
    label: '3 · 显卡与辅助供电',
    detail: '拆掉对应挡板，显卡插到底听到卡扣声，再接 6+2 或 12VHPWR。显卡越重越需要支撑架。',
    interfaces: ['pcie-x16', 'pcie-power'],
    parts: ['motherboard', 'cpu', 'cooler', 'ram', 'storage', 'psu', 'gpu'],
    view: { pos: [44, 6, 62], target: [2, -3, 10] },
  },
  {
    id: 'storage',
    label: '4 · 存储',
    detail: 'SATA 盘接数据线与供电线；M.2 已在第 1 步完成。装完进 BIOS 确认容量与启动顺序。',
    interfaces: ['sata'],
    parts: ['motherboard', 'cpu', 'cooler', 'ram', 'storage', 'psu'],
    view: { pos: [30, -10, 56], target: [2, -8, 14] },
  },
  {
    id: 'front',
    label: '5 · 前面板与风扇',
    detail: 'F_PANEL 按说明书逐针接；前置 USB 与音频接口形状相近，靠丝印区分；风扇接 SYS_FAN，CPU 风扇接 CPU_FAN。',
    interfaces: ['fpanel', 'usb3', 'audio', 'fan4'],
    parts: ['motherboard', 'cpu', 'cooler', 'ram', 'storage', 'psu', 'gpu', 'fans', 'panel'],
    view: { pos: [12, 8, -62], target: [0, 0, -6] },
  },
  {
    id: 'boot',
    label: '6 · 首次开机自检',
    detail: '顺序排查：电源开关 → 24pin/EPS 是否插满 → 内存是否插紧 → 显卡是否到底 → 显示器接的是独显还是主板。',
    interfaces: ['atx24', 'eps8', 'dimm', 'pcie-x16'],
    parts: ['motherboard', 'cpu', 'cooler', 'ram', 'storage', 'psu', 'gpu', 'fans', 'panel'],
    view: { pos: [58, 34, 74], target: [0, -1, 0] },
  },
];
