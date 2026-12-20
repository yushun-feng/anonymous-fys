import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { INTERFACES, STEPS } from './pc-build-data.js';

/**
 * 程序化装机沙盘：机箱 + 主要部件用几何体拼装，验证「拆解 + 选中 + 信息」交互。
 * 之后再换成真实 GLB 时，只需替换 buildParts() 里的几何构造。
 * 单位近似厘米：ATX 中塔约 46(H) × 22(W) × 45(D)。
 */

const ACCENT = 0x3d9cfd;
const CASE_COLOR = 0x2a3441;
const PANEL_COLOR = 0x1b2430;

/** @typedef {{ id: string, name: string, spec: string, note: string, dir: [number, number, number] }} PartDef */

/** @type {PartDef[]} */
const PARTS = [
  { id: 'panel', name: '侧板', spec: '钢化玻璃 · 4mm', note: '拆解时向右移出，露出内部布局。', dir: [1, 0, 0] },
  { id: 'motherboard', name: '主板', spec: 'ATX · 305 × 244 mm', note: '所有部件的安装基准面，位于机箱后侧。', dir: [0, 0, 0] },
  { id: 'cpu', name: 'CPU', spec: 'AM5 / LGA1700 封装', note: '插在主板中央偏上，上方是散热器扣具。', dir: [0, 1, 0.55] },
  { id: 'cooler', name: 'CPU 散热器', spec: '单塔风冷 · 12cm 风扇', note: '塔体在 CPU 正上方，拆解时向上抬起。', dir: [0, 1, 1] },
  { id: 'ram', name: '内存', spec: 'DDR5 · 2 × 16GB', note: '竖插在主板右侧插槽，与散热器平行。', dir: [1, 0.7, 0.2] },
  { id: 'gpu', name: '显卡', spec: '三槽厚 · 长度 320mm', note: '从主板 PCIe 插槽水平伸出，占用机箱中下部。', dir: [0, -0.35, 1] },
  { id: 'psu', name: '电源', spec: 'ATX 850W · 下置', note: '机箱底部后侧，独立风道，线材向上走。', dir: [0, -1, 0.25] },
  { id: 'storage', name: '固态硬盘', spec: 'M.2 NVMe + 2.5 英寸 SATA', note: 'M.2 直插主板，2.5 英寸盘位在电源前方。', dir: [0.8, 0, -0.4] },
  { id: 'fans', name: '机箱风扇', spec: '前置 3 × 12cm 进风', note: '进风方向：由前向后吹过硬盘架与显卡。', dir: [0, 0, -1] },
];

function canUseWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')));
  } catch {
    return false;
  }
}

/**
 * @param {number} color
 * @param {{ metalness?: number, roughness?: number, transparent?: boolean, opacity?: number }} [opts]
 */
function makeMaterial(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    metalness: opts.metalness ?? 0.55,
    roughness: opts.roughness ?? 0.42,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
  });
}

/** @param {number} w @param {number} h @param {number} d @param {THREE.Material} mat @param {[number,number,number]} pos */
function box(w, h, d, mat, pos) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(...pos);
  return mesh;
}

/**
 * 组装机箱与部件。返回 { group, parts }，parts 里带基准位置与拆解方向。
 * @returns {{ root: THREE.Group, parts: Map<string, { group: THREE.Group, def: PartDef, base: THREE.Vector3 }> }}
 */
function buildParts() {
  const root = new THREE.Group();
  /** @type {Map<string, { group: THREE.Group, def: PartDef, base: THREE.Vector3 }>} */
  const parts = new Map();

  const shellMat = makeMaterial(CASE_COLOR, { metalness: 0.35, roughness: 0.65 });
  const panelMat = makeMaterial(PANEL_COLOR, { metalness: 0.1, roughness: 0.08, transparent: true, opacity: 0.28 });
  const boardMat = makeMaterial(0x1f3a2e, { metalness: 0.2, roughness: 0.8 });
  const chipMat = makeMaterial(0x8a8f98, { metalness: 0.9, roughness: 0.25 });
  const towerMat = makeMaterial(0x9aa3ad, { metalness: 0.85, roughness: 0.3 });
  const ramMat = makeMaterial(0x2f6fd0, { metalness: 0.5, roughness: 0.35 });
  const gpuMat = makeMaterial(0x23272e, { metalness: 0.6, roughness: 0.45 });
  const psuMat = makeMaterial(0x171a1f, { metalness: 0.4, roughness: 0.6 });
  const ssdMat = makeMaterial(0x3a4150, { metalness: 0.5, roughness: 0.5 });
  const fanMat = makeMaterial(0x10151b, { metalness: 0.2, roughness: 0.7 });

  // 机箱骨架：底板 + 背板 + 顶板 + 前面板框（不做实体外壳，便于看到内部）
  const frame = new THREE.Group();
  frame.add(box(22, 0.6, 45, shellMat, [0, -23, 0]));
  frame.add(box(22, 46, 0.6, shellMat, [0, 0, 22.2]));
  frame.add(box(22, 0.6, 45, shellMat, [0, 23, 0]));
  frame.add(box(0.6, 46, 45, shellMat, [-10.9, 0, 0]));
  root.add(frame);

  /** @param {string} id @param {THREE.Group} group */
  const addPart = (id, group) => {
    const def = PARTS.find((p) => p.id === id);
    if (!def) return;
    // 每个 mesh 独立材质，否则高亮一个部件会点亮所有共用材质的部件
    group.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.material = Array.isArray(obj.material) ? obj.material.map((m) => m.clone()) : obj.material.clone();
      obj.userData.partId = id;
    });
    const base = group.position.clone();
    root.add(group);
    parts.set(id, { group, def, base });
  };

  // 侧板（玻璃）：放在机箱左侧，可整体移出
  const panel = new THREE.Group();
  panel.add(box(0.4, 44, 43, panelMat, [0, 0, 0]));
  panel.position.set(11.2, 0, 0);
  addPart('panel', panel);

  // 主板：竖立在后侧
  const board = new THREE.Group();
  board.add(box(24, 30, 0.4, boardMat, [0, 0, 0]));
  board.position.set(1, 4, 19.5);
  addPart('motherboard', board);

  // CPU：主板中央偏上
  const cpu = new THREE.Group();
  cpu.add(box(4, 4, 0.5, chipMat, [0, 0, 0]));
  cpu.add(box(4.6, 4.6, 0.2, makeMaterial(0x14181d), [0, 0, 0.3]));
  cpu.position.set(1, 8, 18.9);
  addPart('cpu', cpu);

  // 散热器：底座 + 鳍片阵列 + 顶部风扇
  const cooler = new THREE.Group();
  cooler.add(box(7, 0.6, 7, towerMat, [0, 0, 0]));
  for (let i = 0; i < 14; i += 1) {
    cooler.add(box(7, 0.18, 6.4, towerMat, [0, 0.8 + i * 0.95, 0]));
  }
  cooler.add(box(9, 9, 1.2, fanMat, [0, 7, 4]));
  cooler.position.set(1, 10.5, 18.4);
  addPart('cooler', cooler);

  // 内存：两条，竖插在主板右侧
  const ram = new THREE.Group();
  for (let i = 0; i < 2; i += 1) {
    const stick = box(0.5, 13, 3.6, ramMat, [0, 0, i * 1.1]);
    ram.add(stick);
    ram.add(box(0.6, 0.7, 1.1, makeMaterial(0x0f1216), [0, 6.6, i * 1.1]));
  }
  ram.position.set(8.6, 6, 17.4);
  addPart('ram', ram);

  // 显卡：从主板 PCIe 水平伸出，长度沿 Z
  const gpu = new THREE.Group();
  gpu.add(box(4.6, 11, 26, gpuMat, [0, 0, 0]));
  for (let i = 0; i < 3; i += 1) {
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.5, 28), fanMat);
    fan.rotation.z = Math.PI / 2;
    fan.position.set(-2.5, -2.4 + i * 2.4, -8 + i * 7);
    gpu.add(fan);
  }
  gpu.add(box(5, 0.8, 26, makeMaterial(0x8a8f98, { metalness: 0.9, roughness: 0.25 }), [0, 5.2, 0]));
  gpu.position.set(2, -4, 6);
  addPart('gpu', gpu);

  // 电源：底部后侧
  const psu = new THREE.Group();
  psu.add(box(15, 8.5, 16, psuMat, [0, 0, 0]));
  const psuFan = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.4, 32), fanMat);
  psuFan.position.set(0, -4.3, 0);
  psu.add(psuFan);
  psu.position.set(2, -18, 12);
  addPart('psu', psu);

  // 存储：M.2（贴主板）+ 2.5 英寸盘
  const storage = new THREE.Group();
  storage.add(box(8, 2.2, 0.4, ssdMat, [0, 0, 0]));
  storage.add(box(10, 7, 0.9, ssdMat, [-6, -8, 0]));
  storage.position.set(2, -7.5, 18.6);
  addPart('storage', storage);

  // 前置风扇：三个圆环
  const fans = new THREE.Group();
  for (let i = 0; i < 3; i += 1) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(5.4, 0.55, 12, 40), fanMat);
    ring.position.set(0, -13 + i * 13, 0);
    fans.add(ring);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 1.4, 24), towerMat);
    hub.rotation.x = Math.PI / 2;
    hub.position.set(0, -13 + i * 13, 0);
    fans.add(hub);
  }
  fans.position.set(0, 0, -20.5);
  addPart('fans', fans);

  return { root, parts };
}

/**
 * @param {HTMLElement} container
 * @param {{ compact?: boolean }} [options]
 */
export function mountPcBuildWidget(container, { compact = false } = {}) {
  const shell = document.createElement('section');
  shell.className = `pcbuild${compact ? ' pcbuild--compact' : ''}`;
  shell.innerHTML = `
    <div class="pcbuild__stage" role="img" aria-label="可交互的电脑机箱拆解模型">
      <p class="pcbuild__hint">点击发光点查看接口 · 拖动旋转 · 滚轮缩放</p>
    </div>
    <aside class="pcbuild__side">
      <div class="pcbuild__steps" data-pcbuild-steps></div>
      <div class="pcbuild__info" data-pcbuild-info>
        <p class="pcbuild__info-empty">先从第 1 步「主板平台」开始，按顺序往下走。</p>
      </div>
      <details class="pcbuild__fold">
        <summary>按部件查看</summary>
        <div class="pcbuild__list" data-pcbuild-list></div>
      </details>
      <label class="pcbuild__explode">
        <span>拆解程度 <b data-pcbuild-pct>0%</b></span>
        <input type="range" min="0" max="100" value="0" data-pcbuild-range />
      </label>
    </aside>
  `;
  container.appendChild(shell);

  const stage = /** @type {HTMLElement} */ (shell.querySelector('.pcbuild__stage'));
  const list = /** @type {HTMLElement} */ (shell.querySelector('[data-pcbuild-list]'));
  const info = /** @type {HTMLElement} */ (shell.querySelector('[data-pcbuild-info]'));
  const range = /** @type {HTMLInputElement} */ (shell.querySelector('[data-pcbuild-range]'));
  const pct = /** @type {HTMLElement} */ (shell.querySelector('[data-pcbuild-pct]'));
  const stepsEl = /** @type {HTMLElement} */ (shell.querySelector('[data-pcbuild-steps]'));

  list.innerHTML = PARTS.map(
    (p) => `<button type="button" class="pcbuild__item" data-pcbuild-id="${p.id}">${p.name}</button>`,
  ).join('');
  stepsEl.innerHTML = STEPS.map(
    (s) => `<button type="button" class="pcbuild__step" data-pcbuild-step="${s.id}">${s.label}</button>`,
  ).join('');

  if (!canUseWebGL()) {
    stage.innerHTML = '<p class="pcbuild__fallback">当前环境无法使用 WebGL，已跳过三维展示。</p>';
    return { dispose() { shell.remove(); } };
  }

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1116);
  scene.fog = new THREE.Fog(0x0b1116, 120, 260);

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 800);
  camera.position.set(...STEPS[0].view.pos);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  stage.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0xcbd7e6, 0.85));
  scene.add(new THREE.HemisphereLight(0x9fc4ff, 0x1a2028, 0.7));
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(45, 60, 40);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x6ea8ff, 1.1);
  rim.position.set(-50, 20, -40);
  scene.add(rim);

  const grid = new THREE.GridHelper(160, 16, 0x1d2a36, 0x141d26);
  grid.position.y = -26;
  scene.add(grid);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.minDistance = 30;
  controls.maxDistance = 190;
  controls.target.set(...STEPS[0].view.target);
  controls.addEventListener('start', () => {
    camAnim = false;
  });

  const { root, parts } = buildParts();
  scene.add(root);

  const labelRenderer = new CSS2DRenderer();
  labelRenderer.domElement.className = 'pcbuild__labels';
  stage.appendChild(labelRenderer.domElement);

  /** 接口标记：世界坐标定点 + 跟随所属部件位移 @type {Map<string, { group: THREE.Group, mat: THREE.MeshBasicMaterial, def: import('./pc-build-data.js').InterfaceDef, base: THREE.Vector3, label: CSS2DObject }>} */
  const markers = new Map();
  const markerLayer = new THREE.Group();
  root.add(markerLayer);
  for (const def of INTERFACES) {
    const group = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: 0x3d9cfd, transparent: true, opacity: 0.55 });
    group.add(new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 14), mat));
    const el = document.createElement('div');
    el.className = 'pcbuild__tag';
    el.textContent = def.abbr;
    el.style.display = 'none';
    const label = new CSS2DObject(el);
    label.center.set(-0.12, 0.5);
    group.add(label);
    group.position.set(...def.at);
    group.userData.ifaceId = def.id;
    markerLayer.add(group);
    markers.set(def.id, { group, mat, def, base: new THREE.Vector3(...def.at), label });
  }

  /** @type {Map<string, number>} */
  const originalEmissive = new Map();
  parts.forEach(({ group }, id) => {
    group.traverse((obj) => {
      if (obj.isMesh && obj.material instanceof THREE.MeshStandardMaterial) {
        originalEmissive.set(`${id}:${obj.uuid}`, obj.material.emissive.getHex());
      }
    });
  });

  let selected = '';
  /** @type {THREE.Vector3 | null} */
  let focusPoint = null;
  const camGoal = new THREE.Vector3(...STEPS[0].view.pos);
  const camLook = new THREE.Vector3(...STEPS[0].view.target);
  let camAnim = false;
  let explode = 0;
  let disposed = false;
  let raf = 0;
  let visible = true;

  let selectedIface = '';
  let selectedStep = '';

  const applyMarkerState = () => {
    const active = new Set();
    if (selectedIface) active.add(selectedIface);
    if (selectedStep) {
      STEPS.find((s) => s.id === selectedStep)?.interfaces.forEach((id) => active.add(id));
    }
    markers.forEach((m, id) => {
      const on = active.has(id);
      m.mat.color.setHex(on ? 0x8be9ff : 0x3d9cfd);
      m.mat.opacity = on ? 1 : 0.55;
      m.group.scale.setScalar(on ? 1.8 : 1);
      m.label.element.style.display = on ? '' : 'none';
    });
  };

  /** 切换组装阶段：只显示该阶段的部件与该阶段涉及的接口，并把相机移到位 */
  const applyStage = (/** @type {string} */ id) => {
    const step = STEPS.find((s) => s.id === id);
    if (!step) return;
    const show = new Set(step.parts);
    parts.forEach((entry, pid) => {
      entry.group.visible = show.has(pid);
    });
    markers.forEach((m, iid) => {
      m.group.visible = show.has(m.def.part) && step.interfaces.includes(iid);
    });
    focusPoint = null;
    camGoal.set(...step.view.pos);
    camLook.set(...step.view.target);
    camAnim = true;
  };

  const setHighlight = (/** @type {string} */ id, /** @type {boolean} */ on) => {
    const entry = parts.get(id);
    if (!entry) return;
    entry.group.traverse((obj) => {
      if (obj.isMesh && obj.material instanceof THREE.MeshStandardMaterial) {
        if (on) {
          obj.material.emissive.setHex(ACCENT);
          obj.material.emissiveIntensity = 0.55;
        } else {
          obj.material.emissive.setHex(originalEmissive.get(`${id}:${obj.uuid}`) ?? 0x000000);
          obj.material.emissiveIntensity = 1;
        }
      }
    });
  };

  const select = (/** @type {string} */ id) => {
    if (selected) setHighlight(selected, false);
    selected = id;
    selectedIface = '';
    selectedStep = '';
    stepsEl.querySelectorAll('[data-pcbuild-step]').forEach((el) => el.classList.remove('is-active'));
    applyMarkerState();
    const entry = parts.get(id);
    list.querySelectorAll('[data-pcbuild-id]').forEach((el) => {
      el.classList.toggle('is-active', el.getAttribute('data-pcbuild-id') === id);
    });
    if (!entry) return;
    setHighlight(id, true);
    const center = new THREE.Vector3();
    new THREE.Box3().setFromObject(entry.group).getCenter(center);
    focusPoint = center;
    info.innerHTML = `
      <p class="pcbuild__info-name">${entry.def.name}</p>
      <p class="pcbuild__info-spec">${entry.def.spec}</p>
      <p class="pcbuild__info-note">${entry.def.note}</p>`;
  };

  const selectIface = (/** @type {string} */ id) => {
    const def = INTERFACES.find((i) => i.id === id);
    if (!def) return;
    if (selected) select('');
    selectedIface = id;
    selectedStep = '';
    camAnim = false;
    stepsEl.querySelectorAll('[data-pcbuild-step]').forEach((el) => {
      el.classList.toggle('is-active', el.getAttribute('data-pcbuild-step') === def.steps[0]);
    });
    applyMarkerState();
    const partEntry = parts.get(def.part);
    if (partEntry) {
      const center = new THREE.Vector3();
      new THREE.Box3().setFromObject(partEntry.group).getCenter(center);
      focusPoint = center;
    }
    info.innerHTML = `
      <p class="pcbuild__info-name">${def.name} <span class="pcbuild__code">${def.abbr}</span></p>
      <p class="pcbuild__info-spec">${def.pins}</p>
      <dl class="pcbuild__kv">
        <dt>能插什么</dt><dd>${def.accepts}</dd>
        <dt>防呆 / 方向</dt><dd>${def.key}</dd>
      </dl>
      <p class="pcbuild__info-sub">易错点</p>
      <ul class="pcbuild__pitfalls">${def.pitfalls.map((p) => `<li>${p}</li>`).join('')}</ul>`;
  };

  const selectStep = (/** @type {string} */ id) => {
    const step = STEPS.find((s) => s.id === id);
    if (!step) return;
    if (selected) select('');
    selectedStep = id;
    selectedIface = '';
    stepsEl.querySelectorAll('[data-pcbuild-step]').forEach((el) => {
      el.classList.toggle('is-active', el.getAttribute('data-pcbuild-step') === id);
    });
    applyMarkerState();
    applyStage(id);
    info.innerHTML = `
      <p class="pcbuild__info-name">${step.label}</p>
      <p class="pcbuild__info-note">${step.detail}</p>
      <p class="pcbuild__info-sub">涉及接口</p>
      <div class="pcbuild__chips">${step.interfaces
        .map((iid) => {
          const d = INTERFACES.find((x) => x.id === iid);
          return d ? `<button type="button" class="pcbuild__chip" data-pcbuild-iface="${d.id}">${d.name}</button>` : '';
        })
        .join('')}</div>`;
  };

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let hovered = /** @type {{ kind: string, id: string } | null} */ (null);
  let downX = 0;
  let downY = 0;

  const pick = (/** @type {PointerEvent} */ event) => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(root.children, true);
    for (const hit of hits) {
      let node = hit.object;
      while (node && !node.userData.partId && !node.userData.ifaceId) node = node.parent;
      if (node?.userData.ifaceId) return { kind: 'iface', id: /** @type {string} */ (node.userData.ifaceId) };
      if (node?.userData.partId) return { kind: 'part', id: /** @type {string} */ (node.userData.partId) };
    }
    return null;
  };

  const onPointerMove = (/** @type {PointerEvent} */ event) => {
    hovered = pick(event);
    renderer.domElement.style.cursor = hovered ? 'pointer' : 'grab';
  };

  const onPointerDown = (/** @type {PointerEvent} */ event) => {
    downX = event.clientX;
    downY = event.clientY;
  };

  const onPointerUp = (/** @type {PointerEvent} */ event) => {
    if (Math.hypot(event.clientX - downX, event.clientY - downY) > 6) return;
    const hit = pick(event);
    if (hit?.kind === 'iface') selectIface(hit.id);
    else if (hit?.kind === 'part') select(hit.id);
  };

  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointerup', onPointerUp);

  const onListClick = (/** @type {Event} */ event) => {
    const btn = /** @type {HTMLElement | null} */ (event.target instanceof Element ? event.target.closest('[data-pcbuild-id]') : null);
    const id = btn?.getAttribute('data-pcbuild-id');
    if (id) select(id);
  };
  list.addEventListener('click', onListClick);

  const onStepsClick = (/** @type {Event} */ event) => {
    const btn = /** @type {HTMLElement | null} */ (event.target instanceof Element ? event.target.closest('[data-pcbuild-step]') : null);
    const id = btn?.getAttribute('data-pcbuild-step');
    if (id) selectStep(id);
  };
  stepsEl.addEventListener('click', onStepsClick);

  const onInfoClick = (/** @type {Event} */ event) => {
    const btn = /** @type {HTMLElement | null} */ (event.target instanceof Element ? event.target.closest('[data-pcbuild-iface]') : null);
    const id = btn?.getAttribute('data-pcbuild-iface');
    if (id) selectIface(id);
  };
  info.addEventListener('click', onInfoClick);

  const onRange = () => {
    explode = Number(range.value) / 100;
    pct.textContent = `${range.value}%`;
  };
  range.addEventListener('input', onRange);

  const resize = () => {
    const width = Math.max(stage.clientWidth, 1);
    const height = Math.max(stage.clientHeight, 1);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    labelRenderer.setSize(width, height);
  };
  const ro = new ResizeObserver(resize);
  ro.observe(stage);
  resize();

  const io =
    typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(([entry]) => { visible = entry?.isIntersecting ?? true; }, { threshold: 0.05 })
      : null;
  io?.observe(stage);

  const target = new THREE.Vector3();
  const dirTmp = new THREE.Vector3();
  const tick = () => {
    if (disposed) return;
    raf = requestAnimationFrame(tick);
    if (!visible) return;

    // 拆解：沿各自方向外移，用 lerp 保证平滑
    parts.forEach((entry) => {
      const [dx, dy, dz] = entry.def.dir;
      dirTmp.set(dx, dy, dz);
      target.copy(entry.base).addScaledVector(dirTmp, explode * 14);
      entry.group.position.lerp(target, 0.14);
    });

    if (focusPoint) {
      controls.target.lerp(focusPoint, 0.1);
      if (controls.target.distanceTo(focusPoint) < 0.08) focusPoint = null;
    } else if (camAnim) {
      camera.position.lerp(camGoal, 0.09);
      controls.target.lerp(camLook, 0.09);
      if (camera.position.distanceTo(camGoal) < 0.6) camAnim = false;
    }

    // 接口标记跟随所属部件的拆解位移
    markers.forEach((m) => {
      const partEntry = parts.get(m.def.part);
      if (!partEntry) return;
      dirTmp.copy(partEntry.group.position).sub(partEntry.base);
      m.group.position.copy(m.base).add(dirTmp);
    });

    controls.update();
    renderer.render(scene, camera);
    labelRenderer.render(scene, camera);
  };
  raf = requestAnimationFrame(tick);

  // 默认从「主板平台」开始：只显示裸板相关部件，相机贴近主板
  selectStep(STEPS[0].id);
  camAnim = false;

  return {
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io?.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      list.removeEventListener('click', onListClick);
      stepsEl.removeEventListener('click', onStepsClick);
      info.removeEventListener('click', onInfoClick);
      range.removeEventListener('input', onRange);
      scene.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.geometry?.dispose?.();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m?.dispose?.());
      });
      renderer.dispose();
      renderer.domElement.remove();
      labelRenderer.domElement.remove();
      shell.remove();
    },
  };
}
