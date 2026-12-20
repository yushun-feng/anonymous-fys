import '@fontsource/cascadia-mono/latin-400.css';
import '@fontsource/cascadia-mono/latin-500.css';
import '@fontsource/cascadia-mono/latin-ext-400.css';
import '@fontsource/cascadia-mono/latin-ext-500.css';
import 'highlight.js/styles/github-dark.min.css';
import 'katex/dist/katex.min.css';
import {
  loadNotes,
  getNoteById,
  resolveNoteById,
  makingSoftwareLocalZhSlugs,
} from './notes.js';
import { renderMarkdown, escapeHtml, runMermaidIn, publicAssetUrl } from './render.js';
import { recoverNoteFromMdPathname } from './note-links.js';
import { isUnlocked, renderGate } from './gate.js';
import {
  mountPlayground,
  unmountPlayground,
  bindPlaygroundChrome,
  bindCodeBlockActions,
} from './playground.js';
import { mountPersonalNotes } from './personal-notes.js';
import {
  mountNoteReadingProgress,
  loadReadingProgress,
  getLastNoteId,
  marksForNote,
  noteListItemHtml,
  continueReadingBannerHtml,
} from './reading-progress.js';
import { startVisitLogging } from './visit-log.js';
import { applyShichenAtmosphere } from './shichen.js';
import msChapters from '../notes/graphics/making-software/chapters.json';

/** @type {{ dispose: () => void } | null} */
let graphicsLabHandle = null;
/** Refresh 时辰 focus when the Shanghai wall-clock crosses a slice. */
let shichenTimer = null;
/** @type {'playground' | 'graphics-lab' | 'ai-chat'} */
let sidePanelMode = 'playground';

const SIDE_PANEL_PREF_KEY = 'anonymous-fys-side-panel-mode';

function readSidePanelPref() {
  try {
    const v = localStorage.getItem(SIDE_PANEL_PREF_KEY);
    if (v === 'playground' || v === 'ai-chat') return v;
  } catch {
    /* ignore */
  }
  return 'playground';
}

/** @param {'playground' | 'ai-chat'} mode */
function writeSidePanelPref(mode) {
  try {
    localStorage.setItem(SIDE_PANEL_PREF_KEY, mode);
  } catch {
    /* ignore */
  }
}

/** @type {{ dispose?: () => void } | null} */
let aiChatHandle = null;

const TOPICS = ['cpp', 'graphics', 'gpu', 'linux', 'architecture', 'ai', 'opensource', 'daily', 'medical'];
const TOPIC_LABELS = {
  cpp: 'C++',
  graphics: 'Graphics',
  gpu: 'GPU',
  linux: 'Linux',
  architecture: '架构',
  ai: 'AI',
  opensource: '开源',
  daily: '日常',
  medical: '医学',
};

/** Display names for series folders; empty series = topic-root notes. */
const SERIES_LABELS = {
  learncpp: 'LearnCpp 教程',
  'csapp-zh': 'CSAPP 中文',
  cherno: 'Cherno 视频',
  'cpp-sort': 'cpp-sort 源码',
  'design-patterns': '设计模式',
  'awesome-architecture': '架构教程',
  'making-software': 'Making Software',
  foundation: '图形学基础',
  hellogithub: 'HelloGitHub',
  fcl: 'FCL',
  ompl: 'OMPL',
  annals: 'AI 本纪',
  houses: 'AI 世家',
  biographies: 'AI 列传',
  treatises: 'AI 书表',
};

const SERIES_ROOT_LABEL = '单篇与专题';

/** Active Three.js PC build sandbox instance. */
let pcbuildHandle = null;
/** Bumps on remount so a late dynamic import does not attach after navigate-away. */
let pcbuildMountGen = 0;

/** Active browser toolbox instance. */
let toolboxHandle = null;
/** Bumps on remount so a late dynamic import does not attach after navigate-away. */
let toolboxMountGen = 0;

/** Active Three.js Yingxian pagoda instance; disposed on every remount. */
let pagodaHandle = null;/** Bumps on remount so a late dynamic import does not attach after navigate-away. */
let pagodaMountGen = 0;
/** Active WebGL shader-toy instance; disposed on every remount. */
let shaderHandle = null;
/** Bumps on remount so a late dynamic import does not attach after navigate-away. */
let shaderMountGen = 0;
/** Active Protocol Explorer instance; disposed on every remount. */
let protocolHandle = null;
/** Bumps on remount so a late dynamic import does not attach after navigate-away. */
let protocolMountGen = 0;
/** Active Linux Systems Explorer instance; disposed on every remount. */
let linuxSysHandle = null;
/** Bumps on remount so a late dynamic import does not attach after navigate-away. */
let linuxSysMountGen = 0;
/** Active Memory Layout Sandbox instance; disposed on every remount. */
let memoryHandle = null;
/** Bumps on remount so a late dynamic import does not attach after navigate-away. */
let memoryMountGen = 0;
/** Active Transform Explorer instance; disposed on every remount. */
let transformHandle = null;
/** Bumps on remount so a late dynamic import does not attach after navigate-away. */
let transformMountGen = 0;
/** Active Pointer Ops Explorer instance; disposed on every remount. */
let pointerHandle = null;
/** Bumps on remount so a late dynamic import does not attach after navigate-away. */
let pointerMountGen = 0;
/** Active Daily Rhythm Explorer instance; disposed on every remount. */
let dailyHandle = null;
/** Bumps on remount so a late dynamic import does not attach after navigate-away. */
let dailyMountGen = 0;
/** Active AI Timeline Explorer instance; disposed on every remount. */
let aiHandle = null;
/** Bumps on remount so a late dynamic import does not attach after navigate-away. */
let aiMountGen = 0;
/** Whether the browse+playground shell has been created after unlock. */
let shellReady = false;
/** Active personal-notes panel; disposed on every remount / navigate-away. */
let personalNotesHandle = null;
/** Active note reading-progress tracker; disposed on every remount / navigate-away. */
let readingProgressHandle = null;
/** Active local-only private gallery; disposed on every remount / navigate-away. */
let localGalleryHandle = null;
/** DICOM learning explorer mount handle. */
let medicalDicomHandle = null;
let medicalDicomMountGen = 0;

function disposePagoda() {
  pagodaMountGen += 1;
  pagodaHandle?.dispose();
  pagodaHandle = null;
}

function disposeShader() {
  shaderMountGen += 1;
  shaderHandle?.dispose();
  shaderHandle = null;
}

function disposeProtocol() {
  protocolMountGen += 1;
  protocolHandle?.dispose();
  protocolHandle = null;
}

function disposeLinuxSys() {
  linuxSysMountGen += 1;
  linuxSysHandle?.dispose();
  linuxSysHandle = null;
}

function disposeMemory() {
  memoryMountGen += 1;
  memoryHandle?.dispose();
  memoryHandle = null;
}

function disposeTransform() {
  transformMountGen += 1;
  transformHandle?.dispose();
  transformHandle = null;
}

function disposePointer() {
  pointerMountGen += 1;
  pointerHandle?.dispose();
  pointerHandle = null;
}

function disposeDaily() {
  dailyMountGen += 1;
  dailyHandle?.dispose();
  dailyHandle = null;
}

function disposeAi() {
  aiMountGen += 1;
  aiHandle?.dispose();
  aiHandle = null;
}

function disposePersonalNotes() {
  personalNotesHandle?.dispose();
  personalNotesHandle = null;
}

function disposeReadingProgress() {
  readingProgressHandle?.dispose();
  readingProgressHandle = null;
}

function disposeLocalGallery() {
  localGalleryHandle?.dispose();
  localGalleryHandle = null;
}

function disposeMedicalDicom() {
  medicalDicomMountGen += 1;
  medicalDicomHandle?.dispose();
  medicalDicomHandle = null;
}

function parseRoute() {
  const raw = window.location.hash.replace(/^#/, '');
  const pathPart = raw.split('?')[0].replace(/^\//, '');
  if (!pathPart || pathPart === 'home') return { name: 'home' };
  // Prefer #/pagoda; keep #/portal, #/solar, #/moon as redirect aliases.
  if (
    pathPart === 'pagoda' ||
    pathPart === 'portal' ||
    pathPart === 'solar' ||
    pathPart === 'moon'
  ) {
    return { name: 'pagoda' };
  }
  if (pathPart === 'shader') return { name: 'shader' };
  if (pathPart === 'protocols' || pathPart === 'protocol') {
    return { name: 'protocols' };
  }
  if (
    pathPart === 'linux' ||
    pathPart === 'boot' ||
    pathPart === 'fs' ||
    pathPart === 'perm' ||
    pathPart === 'perms' ||
    pathPart === 'permissions'
  ) {
    /** @type {'boot'|'fs'|'perm'} */
    let domain = 'boot';
    if (pathPart === 'fs') domain = 'fs';
    else if (pathPart === 'perm' || pathPart === 'perms' || pathPart === 'permissions') {
      domain = 'perm';
    }
    return { name: 'linux', domain };
  }
  if (pathPart === 'memory' || pathPart === 'mem') {
    return { name: 'memory' };
  }
  if (pathPart === 'transform' || pathPart === 'math' || pathPart === 'linalg') {
    return { name: 'transform' };
  }
  if (pathPart === 'pointers' || pathPart === 'pointer' || pathPart === 'ptr') {
    return { name: 'pointers' };
  }
  if (pathPart === 'daily' || pathPart === 'habits' || pathPart === 'rhythm') {
    return { name: 'daily' };
  }
  if (
    pathPart === 'opensource' ||
    pathPart === 'oss' ||
    pathPart === 'reading' ||
    pathPart === 'hellogithub'
  ) {
    return { name: 'opensource' };
  }
  if (pathPart === 'ai' || pathPart === 'ai-history' || pathPart === 'history-of-ai') {
    return { name: 'ai' };
  }
  // Local-only private gallery — never linked from public nav/home.
  if (pathPart === 'pcbuild' || pathPart === 'rig') {
    return { name: 'pcbuild' };
  }
  if (pathPart === 'toolbox' || pathPart === 'tools') {
    return { name: 'toolbox' };
  }
  if (pathPart === 'gallery') {
    return { name: 'gallery' };
  }
  if (pathPart === 'dicom' || pathPart === 'medical' || pathPart === 'medical-dicom') {
    return { name: 'dicom' };
  }
  if (pathPart === 'csapp' || pathPart === 'csapp-zh') {
    return { name: 'csapp' };
  }
  if (pathPart === 'architecture' || pathPart === 'awesome-architecture') {
    return { name: 'architecture' };
  }
  if (pathPart === 'making-software' || pathPart === 'makingsoftware') {
    return { name: 'making-software' };
  }
  if (pathPart.startsWith('note/')) {
    return { name: 'note', id: decodeURIComponent(pathPart.slice(5)) };
  }
  return { name: 'home' };
}

function layout(content) {
  return `
    <header class="site-header">
      <a class="brand" href="#/">anonymous-fys</a>
      <nav class="site-nav" aria-label="站点导航">
        <a href="#/">笔记</a>
        <a href="#/pagoda">木塔</a>
        <a href="#/shader">Shader</a>
        <a href="#/protocols">协议</a>
        <a href="#/linux">Linux</a>
        <a href="#/memory">内存</a>
        <a href="#/pointers">指针</a>
        <a href="#/transform">变换</a>
        <a href="#/ai">AI</a>
        <a href="#/opensource">开源</a>
        <a href="#/daily">日常</a>
        <a href="#/dicom">DICOM</a>
        <a href="#/csapp">CSAPP</a>
        <a href="#/architecture">架构</a>
        <a href="#/making-software">MS</a>
        <a href="#/toolbox">工具箱</a>
        <a href="#/pcbuild">装机</a>
        <button type="button" class="site-nav-btn" data-side-playground title="侧栏：代码 Playground">Playground</button>
        <button type="button" class="site-nav-btn" data-side-ai-chat title="侧栏：DeepSeek / 千问 / 豆包">AI 对话</button>
      </nav>
      <p class="tagline">C++ · Graphics · GPU · Linux · AI · 开源 · 日常 · 医学 — 公开笔记浏览</p>
    </header>
    <main class="site-main">${content}</main>
    <footer class="site-footer">
      <span>知识正文在 <code>notes/</code>；本页仅为查看器。</span>
    </footer>
  `;
}

function tagPills(tags, activeTag) {
  return tags
    .map((tag) => {
      const active = tag === activeTag ? ' is-active' : '';
      return `<button type="button" class="tag-pill${active}" data-tag="${escapeHtml(tag)}">#${escapeHtml(tag)}</button>`;
    })
    .join('');
}

/** Tags for the home filter: scoped to topic, sorted by note count then name. */
function homeFilterTags(notes, filterTopic) {
  const pool = filterTopic ? notes.filter((n) => n.topic === filterTopic) : notes;
  /** @type {Map<string, number>} */
  const counts = new Map();
  for (const n of pool) {
    for (const tag of n.tags) {
      counts.set(tag, (counts.get(tag) || 0) + 1);
    }
  }
  const sorted = [...counts.keys()].sort((a, b) => {
    const byCount = (counts.get(b) || 0) - (counts.get(a) || 0);
    return byCount !== 0 ? byCount : a.localeCompare(b);
  });
  return sorted;
}

function renderHome() {
  const notes = loadNotes();
  const params = new URLSearchParams(window.location.hash.split('?')[1] || '');
  const filterTopic = params.get('topic') || '';
  const filterTag = params.get('tag') || '';
  const progress = loadReadingProgress();

  const scopedTags = homeFilterTags(notes, filterTopic);
  const tagSummaryHint = filterTag
    ? `当前 #${escapeHtml(filterTag)} · 共 ${scopedTags.length} 个`
    : `可选 · 共 ${scopedTags.length} 个`;

  const filtered = notes.filter((n) => {
    if (n.listed === false) return false;
    if (filterTopic && n.topic !== filterTopic) return false;
    if (filterTag && !n.tags.includes(filterTag)) return false;
    return true;
  });

  const topicFilters = TOPICS.map((topic) => {
    const active = filterTopic === topic ? ' is-active' : '';
    return `<button type="button" class="topic-chip${active}" data-topic="${topic}">${TOPIC_LABELS[topic] || topic}</button>`;
  }).join('');

  const continueId = filterTopic
    ? getLastNoteId(filterTopic)
    : getLastNoteId();
  const continueNote = continueId ? notes.find((n) => n.id === continueId) : null;
  const continueInView =
    continueNote &&
    (!filterTopic || continueNote.topic === filterTopic) &&
    (!filterTag || continueNote.tags.includes(filterTag))
      ? continueNote
      : null;
  const continueBanner = continueReadingBannerHtml(
    continueInView
      ? {
          id: continueInView.id,
          title: escapeHtml(continueInView.title),
          topic: continueInView.topic,
        }
      : null,
    filterTopic
      ? `${escapeHtml(TOPIC_LABELS[filterTopic] || filterTopic)} · 本机上次`
      : '全局 · 本机上次',
  );

  const byTopic = TOPICS.map((topic) => {
    const group = filtered.filter((n) => n.topic === topic);
    if (!group.length) return '';
    const topicLastId = progress.lastByTopic[topic] || null;
    const topicContinue = topicLastId
      ? group.find((n) => n.id === topicLastId)
      : null;
    const topicContinueLink =
      !filterTopic && topicContinue
        ? `<a class="topic-continue" href="#/note/${encodeURIComponent(topicContinue.id)}">继续 · ${escapeHtml(topicContinue.title)}</a>`
        : '';
    const renderItems = (/** @type {typeof group} */ list) =>
      list
        .map((n) =>
          noteListItemHtml(
            {
              id: n.id,
              title: escapeHtml(n.title),
              topic: n.topic,
              metaHtml: escapeHtml(n.updated),
            },
            marksForNote(n.id, n.topic, progress),
          ),
        )
        .join('');

    /** @type {Map<string, typeof group>} */
    const bySeries = new Map();
    for (const n of group) {
      const key = n.series || '';
      if (!bySeries.has(key)) bySeries.set(key, []);
      bySeries.get(key).push(n);
    }

    const body =
      bySeries.size <= 1
        ? `<ul class="note-list note-list--rows">${renderItems(group)}</ul>`
        : [...bySeries.entries()]
            .map(([key, list]) => {
              const isRecent = topicLastId ? list.some((n) => n.id === topicLastId) : false;
              const open = !key || isRecent ? ' open' : '';
              return `
                <details class="series-group"${open}>
                  <summary class="series-group__head">
                    <span class="series-group__name">${escapeHtml(SERIES_LABELS[key] || key || SERIES_ROOT_LABEL)}</span>
                    <span class="series-group__count">${list.length}</span>
                  </summary>
                  <ul class="note-list note-list--rows">${renderItems(list)}</ul>
                </details>`;
            })
            .join('');

    return `
      <section class="topic-section">
        <div class="topic-section__head">
          <h2>${TOPIC_LABELS[topic] || topic}</h2>
          ${topicContinueLink}
        </div>
        <div class="series-stack">${body}</div>
      </section>`;
  }).join('');

  const notesGridClass = filterTopic ? 'home-notes' : 'home-notes home-notes--grid';

  return layout(`
    <div class="home-layout">
      <aside class="home-aside" aria-label="筛选与展台">
        <section class="filters home-aside__filters">
          <div class="filter-row home-aside__topics">
            <span class="filter-label">Topic</span>
            <button type="button" class="topic-chip${!filterTopic ? ' is-active' : ''}" data-topic="">全部</button>
            ${topicFilters}
          </div>
          <details class="tags-filter"${filterTag ? ' open' : ''}>
            <summary class="tags-filter__summary">
              <span class="filter-label">Tags</span>
              <span class="tags-filter__hint">${tagSummaryHint}</span>
            </summary>
            <div class="tags-filter__panel">
              <p class="tags-filter__lede">按标签细筛；选定 Topic 时只显示该栏下的标签。</p>
              <div class="filter-row tags-row">
                <button type="button" class="tag-pill${!filterTag ? ' is-active' : ''}" data-tag="">全部</button>
                ${tagPills(scopedTags, filterTag)}
              </div>
            </div>
          </details>
        </section>
        <nav class="home-showcases home-aside__showcases" aria-label="交互展台入口">
          <p class="home-showcases__label">交互展台</p>
          <ul class="home-showcases__list home-showcases__list--stack">
            <li><a href="#/pagoda">木塔</a></li>
            <li><a href="#/shader">Shader</a></li>
            <li><a href="#/protocols">协议</a></li>
            <li><a href="#/linux">Linux</a></li>
            <li><a href="#/memory">内存</a></li>
            <li><a href="#/pointers">指针</a></li>
            <li><a href="#/transform">变换</a></li>
            <li><a href="#/ai">AI</a></li>
            <li><a href="#/opensource">开源</a></li>
            <li><a href="#/daily">日常</a></li>
            <li><a href="#/dicom">DICOM</a></li>
            <li><a href="#/csapp">CSAPP</a></li>
            <li><a href="#/architecture">架构</a></li>
            <li><a href="#/making-software">Making Software</a></li>
            <li><a href="#/toolbox">工具箱</a></li>
            <li><a href="#/pcbuild">装机沙盘</a></li>
          </ul>
        </nav>
      </aside>
      <div class="home-main">
        ${continueBanner}
        <p class="result-count">${filtered.length} 篇笔记</p>
        <div class="${notesGridClass}">
          ${byTopic || '<p class="empty">没有匹配的笔记。</p>'}
        </div>
      </div>
    </div>
  `);
}

function renderPagodaPage() {
  return layout(`
    <nav class="crumb"><a href="#/">首页</a> / <span>应县木塔</span></nav>
    <div class="pagoda-page-slot" data-pagoda-mount></div>
    <p class="pagoda-credit">佛宫寺释迦塔（应县木塔）三维模型来自 <a href="https://github.com/huangbai-AI/yingxian-pagoda" rel="noopener noreferrer" target="_blank">huangbai-AI/yingxian-pagoda</a>（yingxian-v20，本站二次压缩以加快加载）；科普展示性重建，非文物测绘。木纹素材见上游说明（Poly Haven CC0）。</p>
  `);
}

function renderShaderPage() {
  return layout(`
    <nav class="crumb"><a href="#/">首页</a> / <span>Shader Toy</span></nav>
    <div class="shader-page-slot" data-shader-mount></div>
    <p class="shader-credit">原生 WebGL 全屏四边形 + 片段着色器；CodeMirror 编辑 GLSL，应用/防抖自动重编译，并保留预设与 uniform 滑条。非 Shadertoy.com 嵌入。</p>
  `);
}

function renderProtocolsPage() {
  return layout(`
    <nav class="crumb"><a href="#/">首页</a> / <span>协议探索</span></nav>
    <div class="proto-page-slot site-main-breakout" data-protocol-mount></div>
    <p class="proto-credit">步进动画 + 报文表，覆盖 HTTP/HTTPS、TCP、UDP、IP、DNS、DHCP、ICMP、SMTP、POP3、IMAP、FTP、SSH、TLS 等；中文 UI。原创实现，非第三方嵌入。</p>
  `);
}

function renderLinuxSysPage(domain = 'boot') {
  const labels = { boot: '系统启动', fs: '目录结构', perm: '权限设置' };
  return layout(`
    <nav class="crumb"><a href="#/">首页</a> / <span>Linux 系统探索</span>${labels[domain] ? ` / <span>${labels[domain]}</span>` : ''}</nav>
    <div class="linux-page-slot site-main-breakout" data-linux-sys-mount data-linux-domain="${escapeHtml(domain)}"></div>
    <p class="linux-credit">交互演示：系统启动流水线、FHS 目录结构、文件权限（rwx / 特殊位 / ACL 速览）。流程模型 + 时序图 + 事件表；中文 UI。</p>
  `);
}

function renderMemoryPage() {
  return layout(`
    <nav class="crumb"><a href="#/">首页</a> / <span>内存布局沙箱</span></nav>
    <div class="memory-page-slot site-main-breakout" data-memory-mount></div>
    <p class="memory-credit">常用内存操作：调用/静态/自动变量、结构体对齐与 packed、new/move/delete，以及 10MiB 缓冲稀疏写与 memmove/memset/memcpy。教学示意，中文 UI。</p>
  `);
}

function renderTransformPage() {
  return layout(`
    <nav class="crumb"><a href="#/">首页</a> / <span>变换沙箱</span></nav>
    <div class="transform-page-slot site-main-breakout" data-transform-mount></div>
    <p class="transform-credit">列向量约定下演示 TRS、左乘/右乘与行列式几何意义；定向飞镖看朝向。对接 ch02 与<a href="#/note/graphics/linalg-geometry-map">线代几何导读</a>。</p>
  `);
}

function renderPointersPage() {
  return layout(`
    <nav class="crumb"><a href="#/">首页</a> / <span>指针操作</span></nav>
    <div class="pointer-page-slot site-main-breakout" data-pointer-mount></div>
    <p class="pointer-credit">槽位 + 箭头演示取址、解引用、算术与 unique/shared/weak；环引用警示。笔记见<a href="#/note/cpp/pointer-ops-explorer">指针操作交互页</a>；完整虚存见<a href="#/memory">内存沙箱</a>。</p>
  `);
}

function renderDailyPage() {
  return layout(`
    <nav class="crumb"><a href="#/">首页</a> / <span>日常节奏</span></nav>
    <div class="daily-page-slot site-main-breakout" data-daily-mount></div>
    <p class="daily-credit">可勾选的日/周/月/年微习惯与长期原则；本机进度记忆。笔记见<a href="#/note/daily/2026-self-discipline-checklist">2026 自律清单</a>、<a href="#/note/daily/20-minute-rule">20 分钟定律</a>、<a href="#/note/daily/howto-live-better">HowToLiveBetter 阅读地图</a>。</p>
  `);
}

/**
 * Short label for opensource index grouping.
 * Prefer non-URL `source`; else series folder; else 未标注.
 * @param {{ source?: string, series?: string }} note
 */
function opensourceSourceLabel(note) {
  const raw = String(note.source || '').trim();
  if (raw && !/^https?:\/\//i.test(raw)) return raw;
  if (note.series) return note.series;
  return '未标注来源';
}

function renderAiPage() {
  return layout(`
    <nav class="crumb"><a href="#/">首页</a> / <span>AI 史记</span></nav>
    <div class="ai-page-slot site-main-breakout" data-ai-mount></div>
    <p class="ai-credit">结构化大事年表改编自 <a href="https://github.com/zsjunai/history-of-ai" rel="noopener noreferrer" target="_blank">zsjunai/history-of-ai</a>（<a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="noopener noreferrer" target="_blank">CC BY-SA 4.0</a>）；本纪/世家/列传/书长文外链上游，站内为导读与索引。详见 <a href="#/note/ai/ATTRIBUTION">署名说明</a>。</p>
  `);
}

/** Local-dev gallery shell; production Pages never links here and shows unavailable copy. */
function renderPcBuildPage() {
  return layout(`
    <nav class="crumb"><a href="#/">首页</a> / <span>装机沙盘</span></nav>
    <div class="pcbuild-slot" data-pcbuild-mount></div>
    <p class="pcbuild-credit">程序化几何原型：机箱与部件按近似真实比例摆放，用于验证拆解、选中与信息展示交互；后续可替换为真实 GLB 模型。</p>
  `);
}

function renderToolboxPage() {
  return layout(`
    <nav class="crumb"><a href="#/">首页</a> / <span>工具箱</span></nav>
    <div class="tbx-page" data-toolbox-mount></div>
    <p class="tbx-page__credit">全部在浏览器内运行，输入内容不上传；本机脚本与便携二进制的清单骨架见仓库 <code>tools/</code>。</p>
  `);
}

function renderLocalGalleryPage() {
  return layout(`
    <nav class="crumb"><a href="#/">首页</a> / <span>本地相册</span></nav>
    <div class="local-gallery-page-slot site-main-breakout" data-gal-mount></div>
  `);
}

function renderLocalGalleryUnavailable() {
  return layout(`
    <nav class="crumb"><a href="#/">首页</a> / <span>不可用</span></nav>
    <section class="local-gallery-unavailable">
      <h1>仅本地可用</h1>
      <p>此路由只在本机 <code>npm run dev</code> 下工作，不会部署到 GitHub Pages，也不会从公开导航进入。</p>
      <p><a href="#/">← 返回首页</a></p>
    </section>
  `);
}

/** @type {{ slug: string, label: string }[]} */
const CSAPP_KIND_LABEL = {
  chapter: '整章',
  index: '目录',
  answers: '答案',
  lab: '实验',
  meta: '附录',
};

const CSAPP_CHAPTER_GROUPS = [
  { slug: 'preface', label: '前言' },
  { slug: 'ch01', label: '第 1 章' },
  { slug: 'ch02', label: '第 2 章' },
  { slug: 'ch03', label: '第 3 章' },
  { slug: 'ch04', label: '第 4 章' },
  { slug: 'ch05', label: '第 5 章' },
  { slug: 'ch06', label: '第 6 章' },
  { slug: 'ch07', label: '第 7 章' },
  { slug: 'ch08', label: '第 8 章' },
  { slug: 'ch09', label: '第 9 章' },
  { slug: 'ch10', label: '第 10 章' },
  { slug: 'ch11', label: '第 11 章' },
  { slug: 'ch12', label: '第 12 章' },
  { slug: 'appendix-a', label: '附录 A' },
  { slug: 'labs', label: '实验' },
  { slug: 'meta', label: '书末' },
];

function renderCsappPage() {
  const notes = loadNotes().filter((n) => n.series === 'csapp-zh' && n.listed !== false);
  const roadmap = notes.find((n) => n.id === 'cpp/csapp-zh/00-roadmap');
  const progress = loadReadingProgress();
  const continueId = getLastNoteId('cpp');
  const continueNote =
    continueId && continueId.includes('csapp-zh')
      ? notes.find((n) => n.id === continueId) || getNoteById(continueId)
      : null;
  const continueBanner = continueReadingBannerHtml(
    continueNote
      ? {
          id: continueNote.id,
          title: escapeHtml(continueNote.title),
          topic: continueNote.topic,
        }
      : null,
    'CSAPP · 本机上次',
  );

  const groups = CSAPP_CHAPTER_GROUPS.map(({ slug, label }) => {
    const group = notes
      .filter((n) => n.slug === slug && n.id !== 'cpp/csapp-zh/00-roadmap')
      .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, 'zh'));
    if (!group.length) return '';
    const items = group
      .map((n) => {
        const kindKey = /** @type {string} */ (n.kind || '');
        const kindLabel = CSAPP_KIND_LABEL[kindKey] || kindKey;
        const meta = kindLabel ? escapeHtml(kindLabel) : '';
        return noteListItemHtml(
          {
            id: n.id,
            title: escapeHtml(n.title),
            topic: n.topic,
            metaHtml: meta,
            extraClass: 'csapp-index__item',
            afterLinkHtml: n.sourceUrl
              ? `<a class="csapp-index__ext" href="${escapeHtml(n.sourceUrl)}" rel="noopener noreferrer" target="_blank">上游</a>`
              : '',
          },
          marksForNote(n.id, n.topic, progress),
        );
      })
      .join('');
    return `
      <section class="topic-section csapp-index__group">
        <h2>${escapeHtml(label)}</h2>
        <ul class="note-list">${items}</ul>
      </section>`;
  }).join('');

  return layout(`
    <nav class="crumb"><a href="#/">首页</a> / <span>CSAPP 中文</span></nav>
    <section class="csapp-index opensource-index">
      <header class="opensource-index__hero csapp-index__hero">
        <p class="opensource-index__eyebrow">SYSTEMS · CSAPP</p>
        <h1 class="opensource-index__brand">深入理解计算机系统</h1>
        <p class="opensource-index__lede">完整镜像 <a href="https://github.com/SunnyMaria/csapp-zh-markdown" rel="noopener noreferrer" target="_blank">SunnyMaria/csapp-zh-markdown</a>：前言至第 12 章、练习题答案、实验中文说明。正文在 <code>notes/cpp/csapp-zh/content/</code>，按需懒加载。</p>
        <p class="opensource-index__actions">
          ${roadmap ? `<a href="#/note/${encodeURIComponent(roadmap.id)}">学习路线 →</a>` : ''}
          <a href="#/?topic=cpp">C++ Topic →</a>
          <a href="#/note/cpp/learncpp/00-roadmap">LearnCpp 路线 →</a>
          <a href="#/memory">内存沙箱 →</a>
        </p>
      </header>
      ${continueBanner}
      ${groups || '<p class="empty">运行 <code>npm run sync:csapp</code> 同步正文。</p>'}
      <p class="csapp-credit opensource-credit">署名见 <a href="#/note/cpp/csapp-zh/ATTRIBUTION">ATTRIBUTION</a>。更新上游后执行 <code>npm run sync:csapp</code>。</p>
    </section>
  `);
}

/** @type {{ slug: string, label: string, desc: string, layout: 'toc' | 'cards' }[]} */
const ARCH_SECTION_GROUPS = [
  { slug: 'meta', label: '导读', desc: '项目说明与在本站的读法', layout: 'cards' },
  { slug: 'tutorial', label: '教程 · 架构思维', desc: '需求 → 约束 → 取舍 → 技术选型', layout: 'toc' },
  { slug: 'templates', label: '模板 · 系统架构地图', desc: '真实热门系统的架构地图与瓶颈', layout: 'cards' },
  { slug: 'cases', label: '案例 · 端到端推演', desc: '从立项到上线再到真实压力', layout: 'cards' },
];

/**
 * @param {string} title
 */
function archTitleParts(title) {
  const m = title.match(/^((?:\d{2}|T\d+))\s*·\s*(.+)$/);
  if (m) return { badge: m[1], text: m[2].trim() };
  if (title.includes('· 目录')) return { badge: '总览', text: title.replace(/\s*·\s*目录$/, '') };
  return { badge: '', text: title };
}

/**
 * @param {import('./notes.js').Note} n
 * @param {{ visited: boolean, isContinue: boolean, continueScope: 'global' | 'topic' | null }} marks
 * @param {'toc' | 'cards'} layout
 */
function archListItemHtml(n, marks, layout) {
  const { badge, text } = archTitleParts(n.title);
  const classes = ['note-card', 'arch-index__item'];
  if (layout === 'toc') classes.push('arch-index__item--toc');
  if (marks.visited) classes.push('is-visited');
  if (marks.isContinue) classes.push('is-continue');

  let badgeHtml = '';
  if (marks.isContinue) {
    badgeHtml = `<span class="note-progress-badge" title="本 Topic 上次阅读">继续</span>`;
  } else if (marks.visited) {
    badgeHtml = `<span class="note-progress-badge note-progress-badge--visited" title="本机已打开过">读过</span>`;
  }

  if (layout === 'toc') {
    return `
    <li class="${classes.join(' ')}">
      <a href="#/note/${encodeURIComponent(n.id)}">
        ${badge ? `<span class="arch-index__badge" aria-hidden="true">${escapeHtml(badge)}</span>` : ''}
        <span class="arch-index__link-text">
          <span class="note-title">${escapeHtml(text)}</span>
          ${badgeHtml}
        </span>
      </a>
    </li>`;
  }

  return noteListItemHtml(
    {
      id: n.id,
      title: escapeHtml(text),
      topic: n.topic,
      metaHtml: badge ? escapeHtml(`模板 · ${badge}`) : '',
      extraClass: 'arch-index__item--card',
    },
    marks,
  );
}

function renderArchitecturePage() {
  const notes = loadNotes().filter((n) => n.series === 'awesome-architecture' && n.listed !== false);
  const roadmap = notes.find((n) => n.id === 'architecture/awesome-architecture/00-roadmap');
  const progress = loadReadingProgress();
  const continueId = getLastNoteId('architecture');
  const continueNote = continueId ? notes.find((n) => n.id === continueId) || getNoteById(continueId) : null;
  const continueBanner = continueReadingBannerHtml(
    continueNote
      ? {
          id: continueNote.id,
          title: escapeHtml(continueNote.title),
          topic: continueNote.topic,
        }
      : null,
    '架构 · 本机上次',
  );

  const sectionCounts = Object.fromEntries(
    ARCH_SECTION_GROUPS.map(({ slug }) => [
      slug,
      notes.filter((n) => n.section === slug && n.id !== 'architecture/awesome-architecture/00-roadmap').length,
    ]),
  );
  const statsHtml = ARCH_SECTION_GROUPS.filter(({ slug }) => sectionCounts[slug])
    .map(
      ({ slug, label }) =>
        `<span class="arch-index__stat">${escapeHtml(label.split(' · ')[0])} <strong>${sectionCounts[slug]}</strong></span>`,
    )
    .join('');

  const groups = ARCH_SECTION_GROUPS.map(({ slug, label, desc, layout }) => {
    const group = notes
      .filter((n) => n.section === slug && n.id !== 'architecture/awesome-architecture/00-roadmap')
      .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, 'zh'));
    if (!group.length) return '';
    const items = group.map((n) => archListItemHtml(n, marksForNote(n.id, n.topic, progress), layout)).join('');
  const listClass =
      layout === 'toc' ? 'arch-index__list arch-index__list--toc' : 'arch-index__list arch-index__list--cards';
    return `
      <section class="arch-index__panel arch-index__panel--${slug}">
        <header class="arch-index__section-head">
          <h2>${escapeHtml(label)}</h2>
          <p class="arch-index__section-desc">${escapeHtml(desc)}</p>
          <span class="arch-index__count">${group.length} 篇</span>
        </header>
        <ul class="note-list ${listClass}">${items}</ul>
      </section>`;
  }).join('');

  return layout(`
    <nav class="crumb"><a href="#/">首页</a> / <span>架构图谱</span></nav>
    <section class="arch-index opensource-index">
      <header class="opensource-index__hero arch-index__hero">
        <p class="opensource-index__eyebrow">ARCHITECTURE · study8677</p>
        <h1 class="opensource-index__brand">Awesome Architecture · 架构图谱</h1>
        <p class="opensource-index__lede">完整镜像 <a href="https://github.com/study8677/awesome-architecture" rel="noopener noreferrer" target="_blank">study8677/awesome-architecture</a>：40 章架构教程、31 张系统模板、6 个端到端案例。官方在线站 <a href="https://study8677.github.io/awesome-architecture/" rel="noopener noreferrer" target="_blank">GitHub Pages</a>。</p>
        ${statsHtml ? `<div class="arch-index__stats">${statsHtml}</div>` : ''}
        <p class="opensource-index__actions">
          ${roadmap ? `<a href="#/note/${encodeURIComponent(roadmap.id)}">阅读架路线 →</a>` : ''}
          <a href="#/?topic=architecture">Topic 架构 →</a>
          <a href="https://study8677.github.io/awesome-architecture/" rel="noopener noreferrer" target="_blank">官方 Web →</a>
        </p>
      </header>
      ${continueBanner}
      ${groups || '<p class="empty">运行 <code>npm run sync:architecture</code> 同步正文。</p>'}
      <p class="arch-credit opensource-credit">正文中文；图表可配合官方 Pages。更新上游后执行 <code>npm run sync:architecture</code>。</p>
    </section>
  `);
}

/** @returns {Map<string, string>} officialSlug → local study note id */
function makingSoftwareStudyIndex() {
  const notes = loadNotes().filter(
    (n) => n.id.startsWith('graphics/making-software/study/') && n.id !== 'graphics/making-software/study/_TEMPLATE',
  );
  /** @type {Map<string, string>} */
  const map = new Map();
  for (const n of notes) {
    const slug = n.id.replace(/^graphics\/making-software\/study\//, '');
    if (slug && !slug.startsWith('_')) map.set(slug, n.id);
  }
  return map;
}

function renderMakingSoftwarePage() {
  const localZh = makingSoftwareLocalZhSlugs();
  const studyIndex = makingSoftwareStudyIndex();
  const notes = loadNotes().filter((n) => n.id.startsWith('graphics/making-software/') && n.listed !== false);
  const roadmap = notes.find((n) => n.id === 'graphics/making-software/00-roadmap');
  const progress = loadReadingProgress();
  const continueId = getLastNoteId('graphics');
  const continueNote =
    continueId && continueId.includes('making-software')
      ? notes.find((n) => n.id === continueId) || getNoteById(continueId)
      : null;
  const continueBanner = continueReadingBannerHtml(
    continueNote
      ? {
          id: continueNote.id,
          title: escapeHtml(continueNote.title),
          topic: continueNote.topic,
        }
      : null,
    'Graphics · Making Software',
  );

  const studyCount = studyIndex.size;
  const prog = msChapters.progress || { finished: 0, total: 0 };

  const groups = (msChapters.sections || [])
    .map((section) => {
      const items = (section.chapters || [])
        .map((ch) => {
          const officialUrl = `https://www.makingsoftware.com/chapters/${ch.slug}`;
          const studyId = studyIndex.get(ch.slug);
          const hasZh = localZh.has(ch.slug);
          const studyLink = studyId
            ? `<a class="ms-index__study" href="#/note/${encodeURIComponent(studyId)}">${hasZh ? '笔记 + 中文' : '本站笔记'}</a>`
            : `<span class="ms-index__study ms-index__study--missing" title="npm run scaffold:making-software -- ${escapeHtml(ch.slug)}">未建笔记</span>`;
          const titleZh = ch.titleZh || ch.title;
          const blurb = ch.blurbZh ? `<p class="ms-index__blurb">${escapeHtml(ch.blurbZh)}</p>` : '';
          return `
        <li class="note-card ms-index__item">
          <div class="ms-index__row">
            <a class="ms-index__official" href="${escapeHtml(officialUrl)}" rel="noopener noreferrer" target="_blank">
              <span class="note-title">${escapeHtml(titleZh)}</span>
              <span class="ms-index__en">${escapeHtml(ch.title)}</span>
              <span class="ms-index__ext">官方 →</span>
            </a>
            ${studyLink}
          </div>
          ${blurb}
        </li>`;
        })
        .join('');
      if (!items) return '';
      const secTitle = section.titleZh ? `${section.titleZh} · ${section.title}` : section.title;
      return `
      <section class="arch-index__panel ms-index__panel">
        <header class="arch-index__section-head">
          <h2>${escapeHtml(secTitle)}</h2>
          <p class="arch-index__section-desc">${escapeHtml(section.desc || '')}</p>
          <span class="arch-index__count">${section.chapters.length} 章</span>
        </header>
        <ul class="note-list arch-index__list arch-index__list--toc">${items}</ul>
      </section>`;
    })
    .join('');

  const localNotesList = notes
    .filter((n) => n.id !== 'graphics/making-software/00-roadmap')
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, 'zh'))
    .map((n) =>
      noteListItemHtml(
        {
          id: n.id,
          title: escapeHtml(n.title),
          topic: n.topic,
          metaHtml: '',
        },
        marksForNote(n.id, n.topic, progress),
      ),
    )
    .join('');

  return layout(`
    <nav class="crumb"><a href="#/">首页</a> / <span>Making Software</span></nav>
    <section class="arch-index opensource-index ms-index">
      <header class="opensource-index__hero arch-index__hero">
        <p class="opensource-index__eyebrow">GRAPHICS · Dan Hollick</p>
        <h1 class="opensource-index__brand">Making Software · 伴读架</h1>
        <p class="opensource-index__lede">
          正版阅读在 <a href="https://www.makingsoftware.com/chapters" rel="noopener noreferrer" target="_blank">makingsoftware.com</a>
          （早鸟约 <a href="https://www.makingsoftware.com/early-access" rel="noopener noreferrer" target="_blank">Early access</a>）。
          中文目录 + <code>private/</code> 本地整理（不进 Git）+ 自写笔记。官方进度约 <strong>${prog.finished}/${prog.total}</strong> 章；笔记 <strong>${studyCount}</strong> 篇；本机中文文件 <strong>${localZh.size}</strong> 个。
        </p>
        <p class="opensource-index__actions">
          ${roadmap ? `<a href="#/note/${encodeURIComponent(roadmap.id)}">伴读路线 →</a>` : ''}
          <a href="#/?topic=graphics">Topic Graphics →</a>
          <a href="#/note/graphics/making-software/ATTRIBUTION">署名与边界 →</a>
        </p>
      </header>
      ${continueBanner}
      ${groups}
      <section class="ms-index__meta">
        <h2>本站说明篇</h2>
        <ul class="note-list">${localNotesList}</ul>
      </section>
      <p class="arch-credit opensource-credit">
        笔记：<code>npm run scaffold:making-software -- &lt;slug&gt;</code> · 本机中文导读：<code>npm run sync:making-software-zh</code>
      </p>
    </section>
  `);
}

function renderMedicalDicomPage() {
  return layout(`
    <nav class="crumb"><a href="#/">首页</a> / <span>DICOM 学习</span></nav>
    <div class="medical-dicom-page-slot site-main-breakout" data-med-dicom-mount></div>
    <p class="med-dicom-credit">概念、院内工作流、像素与 VR、Tag 速查及 Saravanan / pydicom / Redbrick 等外链；自测勾选进度存浏览器。</p>
  `);
}

function renderOpensourcePage() {
  const notes = loadNotes().filter((n) => n.topic === 'opensource');
  const roadmap = notes.find((n) => n.id === 'opensource/00-roadmap');
  const issues = notes.filter((n) => n.id !== 'opensource/00-roadmap');
  const progress = loadReadingProgress();
  const continueId = getLastNoteId('opensource');
  const continueNote = continueId ? notes.find((n) => n.id === continueId) : null;
  const continueBanner = continueReadingBannerHtml(
    continueNote
      ? {
          id: continueNote.id,
          title: escapeHtml(continueNote.title),
          topic: continueNote.topic,
        }
      : null,
    '开源 · 本机上次',
  );

  /** @type {Map<string, typeof issues>} */
  const bySource = new Map();
  for (const n of issues) {
    const label = opensourceSourceLabel(n);
    if (!bySource.has(label)) bySource.set(label, []);
    bySource.get(label)?.push(n);
  }

  const groups = [...bySource.entries()]
    .map(([label, group]) => {
      const items = group
        .map((n) => {
          const issueBit = n.issue ? `第 ${escapeHtml(n.issue)} 期` : '';
          const meta = [issueBit, escapeHtml(n.updated)].filter(Boolean).join(' · ');
          const ext = n.sourceUrl
            ? `<a class="opensource-index__ext" href="${escapeHtml(n.sourceUrl)}" rel="noopener noreferrer" target="_blank">原文</a>`
            : '';
          return noteListItemHtml(
            {
              id: n.id,
              title: escapeHtml(n.title),
              topic: n.topic,
              metaHtml: meta,
              extraClass: 'opensource-index__item',
              afterLinkHtml: ext,
            },
            marksForNote(n.id, n.topic, progress),
          );
        })
        .join('');
      return `
      <section class="topic-section opensource-index__group">
        <h2>${escapeHtml(label)}</h2>
        <ul class="note-list">${items}</ul>
      </section>`;
    })
    .join('');

  return layout(`
    <nav class="crumb"><a href="#/">首页</a> / <span>开源精选</span></nav>
    <section class="opensource-index">
      <header class="opensource-index__hero">
        <p class="opensource-index__eyebrow">OPEN SOURCE · READING</p>
        <h1 class="opensource-index__brand">开源</h1>
        <p class="opensource-index__lede">精选阅读架：HelloGitHub 月刊摘录，以及 FCL / OMPL 等上游库中文导读；按 frontmatter <code>source</code> 分组。正文在 <code>notes/opensource/</code>。生活向清单 HowToLiveBetter 落在日常栏，见下方旁注。</p>
        <p class="opensource-index__actions">
          ${
            roadmap
              ? `<a href="#/note/${encodeURIComponent(roadmap.id)}">阅读架路线 →</a>`
              : ''
          }
          <a href="#/?topic=opensource">首页 Topic 筛选 →</a>
          <a href="#/note/daily/howto-live-better">HowToLiveBetter（日常）→</a>
        </p>
      </header>
      ${continueBanner}
      ${groups || '<p class="empty">暂无开源摘录。</p>'}
      <p class="opensource-credit">摘录为原创中文消化，非杂志/Wiki 原文镜像。HelloGitHub：<a href="https://github.com/521xueweihan/HelloGitHub" rel="noopener noreferrer" target="_blank">521xueweihan/HelloGitHub</a> · <a href="https://hellogithub.com" rel="noopener noreferrer" target="_blank">hellogithub.com</a>。库导读：<a href="https://github.com/flexible-collision-library/fcl" rel="noopener noreferrer" target="_blank">FCL</a> · <a href="https://github.com/ompl/ompl" rel="noopener noreferrer" target="_blank">OMPL</a>。相关生活向列表：<a href="https://github.com/eternity4719/HowToLiveBetter" rel="noopener noreferrer" target="_blank">eternity4719/HowToLiveBetter</a>（站内消化见<a href="#/note/daily/howto-live-better">日常笔记</a>）。</p>
    </section>
  `);
}

function renderNoteMissing(id) {
  return layout(`
    <p class="empty">未找到笔记：<code>${escapeHtml(id)}</code></p>
    <p><a href="#/">← 返回首页</a></p>
  `);
}

function renderNoteLoading(id) {
  return layout(`
    <nav class="crumb note-layout-crumb"><a href="#/">首页</a> / <span>加载中</span></nav>
    <p class="note-loading">正在加载笔记 <code>${escapeHtml(id)}</code>…</p>
  `);
}

/**
 * @param {import('./notes.js').Note} note
 */
function renderNoteArticle(note) {
  const html = renderMarkdown(note.body, { notePath: note.path });
  const csappCrumb =
    note.series === 'csapp-zh'
      ? ` / <a href="#/csapp">CSAPP</a>`
      : '';
  const archCrumb =
    note.series === 'awesome-architecture'
      ? ` / <a href="#/architecture">架构</a>`
      : '';
  const msCrumb =
    note.id.startsWith('graphics/making-software/') || note.tags?.includes('making-software')
      ? ` / <a href="#/making-software">Making Software</a>`
      : '';
  return layout(`
    <nav class="crumb note-layout-crumb"><a href="#/">首页</a>${csappCrumb}${archCrumb}${msCrumb} / <span>${escapeHtml(TOPIC_LABELS[note.topic] || note.topic)}</span></nav>
    <div class="note-layout">
      <aside class="note-rail" aria-label="阅读定位">
        <p class="note-reading-status note-rail__status" data-reading-status aria-live="polite">本机阅读进度：记录中…</p>
        <nav class="note-toc" aria-label="本页目录">
          <p class="note-toc__label">当前</p>
          <p class="note-toc__here" data-note-toc-here>—</p>
          <p class="note-toc__more note-toc__more--before" data-toc-more-before hidden>…</p>
          <ul class="note-toc__list" data-note-toc-list></ul>
          <p class="note-toc__more note-toc-more--after" data-toc-more-after hidden>…</p>
        </nav>
      </aside>
      <article class="note-article note-article--main" data-note-scroll tabindex="-1">
        <header class="note-header">
          <h1>${escapeHtml(note.title)}</h1>
          <p class="note-meta">
            <span class="topic-badge">${escapeHtml(note.topic)}</span>
            ${note.tags.map((t) => `<span class="tag-inline">#${escapeHtml(t)}</span>`).join('')}
            ${note.updated ? `<time datetime="${escapeHtml(note.updated)}">更新 ${escapeHtml(note.updated)}</time>` : ''}
            ${note.sourceUrl ? `<a href="${escapeHtml(note.sourceUrl)}" rel="noopener noreferrer" target="_blank">上游</a>` : ''}
          </p>
        </header>
        <div class="markdown-body">${html}</div>
        <div class="personal-notes-slot" data-personal-notes-mount></div>
      </article>
    </div>
  `);
}

function renderNote(id) {
  const note = getNoteById(id);
  if (!note) return renderNoteMissing(id);
  if (!note.body) return renderNoteLoading(id);
  return renderNoteArticle(note);
}

let noteRouteGen = 0;

/**
 * @param {HTMLElement} browse
 * @param {string} id
 */
async function mountNoteRoute(browse, id) {
  const gen = ++noteRouteGen;
  disposeNoteToc();
  disposePersonalNotes();
  readingProgressHandle?.dispose();
  readingProgressHandle = null;

  const cached = getNoteById(id);
  if (cached?.body) {
    browse.innerHTML = renderNoteArticle(cached);
    finishNoteMount(browse, cached);
    return;
  }

  browse.innerHTML = renderNoteLoading(id);
  const note = await resolveNoteById(id);
  if (gen !== noteRouteGen || !browse.isConnected) return;
  if (!note || !note.body) {
    browse.innerHTML = renderNoteMissing(id);
    void syncSidePanel(null);
    return;
  }
  browse.innerHTML = renderNoteArticle(note);
  finishNoteMount(browse, note);
}

/**
 * @param {HTMLElement} browse
 * @param {import('./notes.js').Note} note
 */
/** 误点章内锚点导致 hash 变成 `#171-进程` 时，拉回最近的笔记路由。 */
function recoverOrphanNoteHash() {
  const hash = window.location.hash;
  if (!hash || hash.startsWith('#/')) return;
  const anchor = decodeURIComponent(hash.slice(1));
  if (!anchor) return;
  const last = getLastNoteId('cpp') || getLastNoteId();
  if (!last) return;
  try {
    sessionStorage.setItem('pending-note-anchor', anchor);
  } catch {
    /* ignore */
  }
  window.location.replace(
    `${window.location.pathname}${window.location.search}#/note/${encodeURIComponent(last)}`,
  );
}

/** @param {ParentNode | null} root */
function hydrateNoteImages(root) {
  if (!root) return;
  const origin = window.location.origin;
  root.querySelectorAll('.markdown-body img').forEach((img) => {
    const raw = img.getAttribute('src');
    if (!raw || /^https?:\/\//i.test(raw) || raw.startsWith('data:')) return;
    const abs = new URL(publicAssetUrl(raw), `${origin}/`).href;
    if (img.getAttribute('src') !== abs) img.setAttribute('src', abs);
  });
}

/**
 * `<img src="*.svg">` cannot use page fonts → CJK in SVG text shows as "?".
 * Inline our local medical figures so Noto Sans SC applies.
 * @param {ParentNode | null} root
 */
async function inlineMedicalSvgs(root) {
  if (!root) return;
  const imgs = [...root.querySelectorAll('.markdown-body img')].filter((img) => {
    const src = img.getAttribute('src') || '';
    return /medical\/figures\/.*\.svg(?:\?|#|$)/i.test(src);
  });
  await Promise.all(
    imgs.map(async (img) => {
      const src = img.getAttribute('src');
      if (!src) return;
      try {
        const res = await fetch(src, { credentials: 'same-origin' });
        if (!res.ok) return;
        const text = await res.text();
        if (!/^\s*<svg[\s>]/i.test(text)) return;
        const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
        const svg = doc.documentElement;
        if (svg.querySelector('parsererror')) return;
        const alt = img.getAttribute('alt') || '';
        if (alt) svg.setAttribute('aria-label', alt);
        svg.removeAttribute('width');
        svg.removeAttribute('height');
        if (!svg.getAttribute('viewBox')) {
          const w = svg.getAttribute('width');
          const h = svg.getAttribute('height');
          if (w && h) svg.setAttribute('viewBox', `0 0 ${parseFloat(w)} ${parseFloat(h)}`);
        }
        img.replaceWith(svg);
      } catch {
        /* keep img fallback */
      }
    }),
  );
}

function finishNoteMount(browse, note) {
  noteTocHandle = bindNoteToc(browse);
  const body = browse.querySelector('.note-article .markdown-body');
  const articleScroll = browse.querySelector('[data-note-scroll]');
  if (body) {
    hydrateNoteImages(browse);
    void inlineMedicalSvgs(browse);
    noteAnchorHandle = bindMarkdownInPageAnchors(/** @type {HTMLElement} */ (body), articleScroll);
    let pending = null;
    try {
      pending = sessionStorage.getItem('pending-note-anchor');
      if (pending) sessionStorage.removeItem('pending-note-anchor');
    } catch {
      /* ignore */
    }
    if (pending) {
      requestAnimationFrame(() => {
        const target = body.querySelector(`#${CSS.escape(pending)}`);
        if (!target) return;
        if (articleScroll) {
          const cr = articleScroll.getBoundingClientRect();
          const hr = target.getBoundingClientRect();
          const top = hr.top - cr.top + articleScroll.scrollTop - 12;
          articleScroll.scrollTo({ top: Math.max(0, top) });
        } else {
          target.scrollIntoView({ block: 'start' });
        }
      });
    }
  }
  bindCodeBlockActions(browse);
  void runMermaidIn(browse);
  void syncSidePanel(note);
  readingProgressHandle = mountNoteReadingProgress(browse, note);
  const slot = browse.querySelector('[data-personal-notes-mount]');
  if (slot) {
    personalNotesHandle = mountPersonalNotes(/** @type {HTMLElement} */ (slot), note);
  }
}

/** @type {{ dispose: () => void } | null} */
let noteTocHandle = null;
/** @type {{ dispose: () => void } | null} */
let noteAnchorHandle = null;

function disposeNoteToc() {
  noteTocHandle?.dispose();
  noteTocHandle = null;
  noteAnchorHandle?.dispose();
  noteAnchorHandle = null;
}

/** GitHub / csapp-zh-markdown 风格的标题锚点（如 `1.7.1 进程` → `171-进程`）。 */
function headingDomId(text) {
  return (
    String(text)
      .trim()
      .toLowerCase()
      .replace(/\./g, '')
      .replace(/\s+/g, '-')
      .replace(/[^\w\u4e00-\u9fff-]/g, '')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'section'
  );
}

/**
 * CSAPP 等长文内的 `[](#171-…)` 不能走浏览器默认 hash，否则会变成 `#171-…` 并离开 `#/note/...`。
 * @param {HTMLElement} body
 * @param {HTMLElement | null} articleScroll
 * @returns {{ dispose: () => void }}
 */
function bindMarkdownInPageAnchors(body, articleScroll) {
  /** @type {((ev: Event) => void)[]} */
  const cleans = [];

  const scrollToId = (id) => {
    const target = body.querySelector(`#${CSS.escape(id)}`);
    if (!target) return false;
    const scroller = articleScroll;
    if (scroller) {
      const cr = scroller.getBoundingClientRect();
      const hr = target.getBoundingClientRect();
      const top = hr.top - cr.top + scroller.scrollTop - 12;
      scroller.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    } else {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    return true;
  };

  body.querySelectorAll('a[href^="#"]').forEach((link) => {
    const href = link.getAttribute('href') || '';
    if (href.startsWith('#/')) return;
    const id = decodeURIComponent(href.slice(1));
    if (!id) return;
    const onClick = (event) => {
      event.preventDefault();
      scrollToId(id);
    };
    link.addEventListener('click', onClick);
    cleans.push(() => link.removeEventListener('click', onClick));
  });

  return {
    dispose() {
      cleans.forEach((fn) => fn());
    },
  };
}

const NOTE_TOC_NEAR_RADIUS = 6;

/**
 * TOC + scroll spy; left rail stays pinned (no inner scrollbar).
 * @param {HTMLElement} root browse pane
 * @returns {{ dispose: () => void }}
 */
function bindNoteToc(root) {
  const browse = root;
  const articleScroll = root.querySelector('[data-note-scroll]');
  const list = root.querySelector('[data-note-toc-list]');
  const moreBefore = root.querySelector('[data-toc-more-before]');
  const moreAfter = root.querySelector('[data-toc-more-after]');
  const tocNav = root.querySelector('.note-toc');
  const here = root.querySelector('[data-note-toc-here]');
  const body = root.querySelector('.note-article .markdown-body');
  if (!list || !body) {
    return { dispose() {} };
  }

  const rawHeadings = [...body.querySelectorAll('h1, h2, h3')];
  if (!rawHeadings.length) {
    tocNav?.setAttribute('hidden', '');
    return { dispose() {} };
  }
  tocNav?.removeAttribute('hidden');

  const used = new Set();
  /** @type {{ id: string, level: number, el: HTMLElement }[]} */
  const sections = [];

  rawHeadings.forEach((el) => {
    const level = Number(el.tagName.charAt(1));
    let base = headingDomId(el.textContent || 'section');
    let id = base;
    let n = 0;
    while (used.has(id)) {
      n += 1;
      id = `${base}-${n}`;
    }
    el.id = id;
    used.add(id);
    sections.push({ id, level, el });
  });

  list.innerHTML = sections
    .map(({ id, level }) => {
      const label = escapeHtml((body.querySelector(`#${CSS.escape(id)}`)?.textContent || '').trim());
      return `<li data-level="${level}" data-toc-id="${escapeHtml(id)}"><a href="#${escapeHtml(id)}">${label}</a></li>`;
    })
    .join('');

  /** @type {Map<string, HTMLLIElement>} */
  const liById = new Map();
  list.querySelectorAll('li[data-toc-id]').forEach((li) => {
    const id = li.getAttribute('data-toc-id');
    if (id) liById.set(id, /** @type {HTMLLIElement} */ (li));
  });

  let disposed = false;
  let raf = 0;
  let activeId = '';
  let activeIndex = 0;

  function pickActiveSection() {
    const probe = Math.min(window.innerHeight * 0.26, 220);
    let active = sections[0];
    let index = 0;
    sections.forEach((sec, i) => {
      if (sec.el.getBoundingClientRect().top <= probe) {
        active = sec;
        index = i;
      }
    });
    return { section: active, index };
  }

  function updateTocWindow(index) {
    const start = Math.max(0, index - NOTE_TOC_NEAR_RADIUS);
    const end = Math.min(sections.length, index + NOTE_TOC_NEAR_RADIUS + 1);
    if (moreBefore) {
      moreBefore.hidden = start === 0;
    }
    if (moreAfter) {
      moreAfter.hidden = end >= sections.length;
    }
    sections.forEach((sec, i) => {
      const li = liById.get(sec.id);
      if (!li) return;
      const show = i >= start && i < end;
      li.hidden = !show;
      li.classList.toggle('is-active', sec.id === activeId);
    });
  }

  function refresh() {
    if (disposed) return;
    const { section: active, index } = pickActiveSection();
    if (active.id !== activeId) {
      activeId = active.id;
      activeIndex = index;
      if (here) here.textContent = (active.el.textContent || '').trim();
    } else {
      activeIndex = index;
    }
    updateTocWindow(activeIndex);
  }

  function scheduleRefresh() {
    window.cancelAnimationFrame(raf);
    raf = window.requestAnimationFrame(refresh);
  }

  list.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', (event) => {
      const href = link.getAttribute('href');
      if (!href?.startsWith('#')) return;
      const id = href.slice(1);
      const target = body.querySelector(`#${CSS.escape(id)}`);
      if (!target) return;
      event.preventDefault();
      const scroller = articleScroll;
      if (scroller) {
        const cr = scroller.getBoundingClientRect();
        const hr = target.getBoundingClientRect();
        const top = hr.top - cr.top + scroller.scrollTop - 12;
        scroller.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
      } else {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });

  articleScroll?.addEventListener('scroll', scheduleRefresh, { passive: true });
  browse.addEventListener('scroll', scheduleRefresh, { passive: true });
  window.addEventListener('scroll', scheduleRefresh, { passive: true });
  window.addEventListener('resize', scheduleRefresh);

  requestAnimationFrame(() => {
    refresh();
    requestAnimationFrame(refresh);
  });

  return {
    dispose() {
      disposed = true;
      window.cancelAnimationFrame(raf);
      articleScroll?.removeEventListener('scroll', scheduleRefresh);
      browse.removeEventListener('scroll', scheduleRefresh);
      window.removeEventListener('scroll', scheduleRefresh);
      window.removeEventListener('resize', scheduleRefresh);
    },
  };
}

function setHomeFilters({ topic, tag }) {
  const params = new URLSearchParams();
  if (topic) params.set('topic', topic);
  if (tag) params.set('tag', tag);
  const qs = params.toString();
  window.location.hash = qs ? `/?${qs}` : '/';
}

function bindHomeFilters(root) {
  root.querySelectorAll('[data-topic]').forEach((el) => {
    el.addEventListener('click', () => {
      const params = new URLSearchParams(window.location.hash.split('?')[1] || '');
      const topic = el.getAttribute('data-topic') || '';
      setHomeFilters({
        topic,
        tag: params.get('tag') || '',
      });
    });
  });
  root.querySelectorAll('[data-tag]').forEach((el) => {
    el.addEventListener('click', () => {
      const params = new URLSearchParams(window.location.hash.split('?')[1] || '');
      const tag = el.getAttribute('data-tag') || '';
      setHomeFilters({
        topic: params.get('topic') || '',
        tag,
      });
    });
  });
}

async function mountPagodaIfPresent(root) {
  const slot = root.querySelector('[data-pagoda-mount]');
  if (!slot) return;
  const compact = slot.hasAttribute('data-pagoda-compact');
  const gen = pagodaMountGen;
  try {
    const { mountYingxianPagodaWidget } = await import('./yingxian-pagoda-widget.js');
    if (gen !== pagodaMountGen || !slot.isConnected) return;
    pagodaHandle = mountYingxianPagodaWidget(slot, { compact });
  } catch {
    if (gen !== pagodaMountGen || !slot.isConnected) return;
    slot.innerHTML =
      '<p class="pagoda-widget__fallback">三维木塔展台加载失败，笔记浏览不受影响。</p>';
  }
}

async function mountShaderIfPresent(root) {
  const slot = root.querySelector('[data-shader-mount]');
  if (!slot) return;
  const compact = slot.hasAttribute('data-shader-compact');
  const gen = shaderMountGen;
  try {
    const { mountShaderToy } = await import('./shader-toy.js');
    if (gen !== shaderMountGen || !slot.isConnected) return;
    shaderHandle = mountShaderToy(slot, { compact });
  } catch {
    if (gen !== shaderMountGen || !slot.isConnected) return;
    slot.innerHTML =
      '<p class="shader-toy__fallback">Shader Toy 模块加载失败，笔记浏览不受影响。</p>';
  }
}

async function mountProtocolIfPresent(root) {
  const slot = root.querySelector('[data-protocol-mount]');
  if (!slot) return;
  const compact = slot.hasAttribute('data-protocol-compact');
  const gen = protocolMountGen;
  try {
    const { mountProtocolExplorer } = await import('./protocol-explorer.js');
    if (gen !== protocolMountGen || !slot.isConnected) return;
    protocolHandle = mountProtocolExplorer(slot, { compact });
  } catch {
    if (gen !== protocolMountGen || !slot.isConnected) return;
    slot.innerHTML =
      '<p class="proto-explorer__fallback">协议探索模块加载失败，笔记浏览不受影响。</p>';
  }
}

async function mountLinuxSysIfPresent(root) {
  const slot = root.querySelector('[data-linux-sys-mount]');
  if (!slot) return;
  const compact = slot.hasAttribute('data-linux-sys-compact');
  const domainAttr = slot.getAttribute('data-linux-domain') || 'boot';
  const domain =
    domainAttr === 'fs' || domainAttr === 'perm' || domainAttr === 'boot'
      ? domainAttr
      : 'boot';
  const gen = linuxSysMountGen;
  try {
    const { mountLinuxSysExplorer } = await import('./linux-sys-explorer.js');
    if (gen !== linuxSysMountGen || !slot.isConnected) return;
    linuxSysHandle = mountLinuxSysExplorer(slot, { compact, domain });
  } catch {
    if (gen !== linuxSysMountGen || !slot.isConnected) return;
    slot.innerHTML =
      '<p class="linux-sys__fallback">Linux 系统探索模块加载失败，笔记浏览不受影响。</p>';
  }
}

async function mountMemoryIfPresent(root) {
  const slot = root.querySelector('[data-memory-mount]');
  if (!slot) return;
  const compact = slot.hasAttribute('data-memory-compact');
  const gen = memoryMountGen;
  try {
    const { mountMemoryExplorer } = await import('./memory-explorer.js');
    if (gen !== memoryMountGen || !slot.isConnected) return;
    memoryHandle = mountMemoryExplorer(slot, { compact });
  } catch {
    if (gen !== memoryMountGen || !slot.isConnected) return;
    slot.innerHTML =
      '<p class="mem-layout__credit">内存布局沙箱加载失败，笔记浏览不受影响。</p>';
  }
}

async function mountTransformIfPresent(root) {
  const slot = root.querySelector('[data-transform-mount]');
  if (!slot) return;
  const compact = slot.hasAttribute('data-transform-compact');
  const gen = transformMountGen;
  try {
    const { mountTransformExplorer } = await import('./transform-explorer.js');
    if (gen !== transformMountGen || !slot.isConnected) return;
    transformHandle = mountTransformExplorer(slot, { compact });
  } catch {
    if (gen !== transformMountGen || !slot.isConnected) return;
    slot.innerHTML =
      '<p class="xf-explorer__credit">变换沙箱加载失败，笔记浏览不受影响。</p>';
  }
}

async function mountPointerIfPresent(root) {
  const slot = root.querySelector('[data-pointer-mount]');
  if (!slot) return;
  const compact = slot.hasAttribute('data-pointer-compact');
  const gen = pointerMountGen;
  try {
    const { mountPointerExplorer } = await import('./pointer-explorer.js');
    if (gen !== pointerMountGen || !slot.isConnected) return;
    pointerHandle = mountPointerExplorer(slot, { compact });
  } catch {
    if (gen !== pointerMountGen || !slot.isConnected) return;
    slot.innerHTML =
      '<p class="ptr-explorer__credit">指针操作模块加载失败，笔记浏览不受影响。</p>';
  }
}

async function mountDailyIfPresent(root) {
  const slot = root.querySelector('[data-daily-mount]');
  if (!slot) return;
  const compact = slot.hasAttribute('data-daily-compact');
  const gen = dailyMountGen;
  try {
    const { mountDailyExplorer } = await import('./daily-explorer.js');
    if (gen !== dailyMountGen || !slot.isConnected) return;
    dailyHandle = mountDailyExplorer(slot, { compact });
  } catch {
    if (gen !== dailyMountGen || !slot.isConnected) return;
    slot.innerHTML =
      '<p class="daily-ex__credit">日常节奏模块加载失败，笔记浏览不受影响。</p>';
  }
}

async function mountAiIfPresent(root) {
  const slot = root.querySelector('[data-ai-mount]');
  if (!slot) return;
  const compact = slot.hasAttribute('data-ai-compact');
  const gen = aiMountGen;
  try {
    const { mountAiExplorer } = await import('./ai-explorer.js');
    if (gen !== aiMountGen || !slot.isConnected) return;
    aiHandle = mountAiExplorer(slot, { compact });
  } catch {
    if (gen !== aiMountGen || !slot.isConnected) return;
    slot.innerHTML =
      '<p class="ai-ex__credit">AI 时间线模块加载失败，笔记浏览不受影响。</p>';
  }
}

async function mountPcBuildIfPresent(root) {
  const slot = root.querySelector('[data-pcbuild-mount]');
  if (!slot) return;
  const gen = ++pcbuildMountGen;
  pcbuildHandle?.dispose();
  pcbuildHandle = null;
  try {
    const { mountPcBuildWidget } = await import('./pc-build-widget.js');
    if (gen !== pcbuildMountGen || !slot.isConnected) return;
    pcbuildHandle = mountPcBuildWidget(slot);
  } catch {
    if (gen !== pcbuildMountGen || !slot.isConnected) return;
    slot.innerHTML = '<p class="pcbuild__fallback">三维沙盘加载失败，其它页面不受影响。</p>';
  }
}

async function mountToolboxIfPresent(root) {
  const slot = root.querySelector('[data-toolbox-mount]');
  if (!slot) return;
  const gen = ++toolboxMountGen;
  toolboxHandle?.dispose();
  toolboxHandle = null;
  try {
    const { mountToolbox } = await import('./toolbox.js');
    if (gen !== toolboxMountGen || !slot.isConnected) return;
    toolboxHandle = mountToolbox(slot);
  } catch {
    if (gen !== toolboxMountGen || !slot.isConnected) return;
    slot.innerHTML = '<p class="tbx__planned">工具箱加载失败，其它页面不受影响。</p>';
  }
}

async function mountLocalGalleryIfPresent(root) {
  const slot = root.querySelector('[data-gal-mount]');
  if (!slot) return;
  // Production builds replace import.meta.env.DEV with false — dynamic import is dropped.
  if (!import.meta.env.DEV) {
    slot.innerHTML =
      '<p class="local-gallery-unavailable">本地相册仅开发模式可用。</p>';
    return;
  }
  try {
    const { mountLocalGallery } = await import('./local-gallery.js');
    if (!slot.isConnected) return;
    localGalleryHandle = mountLocalGallery(/** @type {HTMLElement} */ (slot));
  } catch {
    if (!slot.isConnected) return;
    slot.innerHTML =
      '<p class="local-gallery-unavailable">本地相册模块加载失败。</p>';
  }
}

async function mountMedicalDicomIfPresent(root) {
  const slot = root.querySelector('[data-med-dicom-mount]');
  if (!slot) return;
  const gen = medicalDicomMountGen;
  try {
    const { mountMedicalDicomExplorer } = await import('./medical-dicom-explorer.js');
    if (gen !== medicalDicomMountGen || !slot.isConnected) return;
    medicalDicomHandle = mountMedicalDicomExplorer(/** @type {HTMLElement} */ (slot));
  } catch {
    if (gen !== medicalDicomMountGen || !slot.isConnected) return;
    slot.innerHTML =
      '<p class="med-dicom-ex__fallback">DICOM 学习模块加载失败，笔记浏览不受影响。</p>';
  }
}

/**
 * Ensure browse + playground shell exists; return the browse pane to fill.
 * Playground mounts once so hash navigations keep editor state.
 * @returns {HTMLElement | null}
 */
function ensureShell() {
  const app = document.querySelector('#app');
  if (!app) return null;

  if (shellReady) {
    const browse = app.querySelector('[data-browse-pane]');
    if (browse) return browse;
    shellReady = false;
  }

  app.innerHTML = `
    <div class="app-shell">
      <div class="browse-pane" data-browse-pane></div>
      <div
        class="playground-splitter"
        data-playground-splitter
        role="separator"
        aria-orientation="vertical"
        aria-label="调整侧栏宽度"
        tabindex="0"
      ></div>
      <aside class="playground-pane" data-playground-pane aria-label="代码 Playground"></aside>
    </div>
  `;

  const browse = /** @type {HTMLElement} */ (app.querySelector('[data-browse-pane]'));
  const pane = /** @type {HTMLElement} */ (app.querySelector('[data-playground-pane]'));
  const splitter = /** @type {HTMLElement} */ (app.querySelector('[data-playground-splitter]'));
  const shell = /** @type {HTMLElement} */ (app.querySelector('.app-shell'));

  const pref = readSidePanelPref();
  if (pref === 'ai-chat') {
    void applySidePanelMode('ai-chat', pane);
  } else {
    mountPlayground(pane);
    sidePanelMode = 'playground';
    graphicsLabHandle = null;
    aiChatHandle = null;
  }
  bindPlaygroundChrome(shell, splitter, pane);
  bindSidePanelNav();
  document.documentElement.dataset.sidePanel = sidePanelMode;
  shellReady = true;
  return browse;
}

/**
 * @param {'playground' | 'ai-chat' | 'graphics-lab'} mode
 * @param {HTMLElement} pane
 */
async function applySidePanelMode(mode, pane) {
  const shell = document.querySelector('.app-shell');

  if (mode === 'graphics-lab') {
    unmountPlayground();
    const { unmountAiChatHub } = await import('./ai-chat-hub.js');
    unmountAiChatHub();
    aiChatHandle = null;
    graphicsLabHandle?.dispose();
    const { mountGraphicsWebglLab } = await import('./graphics-webgl-lab.js');
    graphicsLabHandle = mountGraphicsWebglLab(pane);
    sidePanelMode = 'graphics-lab';
    document.documentElement.dataset.sidePanel = sidePanelMode;
    shell?.classList.remove('is-playground-collapsed');
    try {
      sessionStorage.setItem('anonymous-fys-playground-collapsed', '0');
    } catch {
      /* ignore */
    }
    return;
  }

  if (mode === 'ai-chat') {
    unmountPlayground();
    graphicsLabHandle?.dispose();
    graphicsLabHandle = null;
    const { unmountAiChatHub, mountAiChatHub } = await import('./ai-chat-hub.js');
    unmountAiChatHub();
    mountAiChatHub(pane);
    aiChatHandle = { dispose: unmountAiChatHub };
    sidePanelMode = 'ai-chat';
    document.documentElement.dataset.sidePanel = sidePanelMode;
    writeSidePanelPref('ai-chat');
    shell?.classList.remove('is-playground-collapsed');
    try {
      sessionStorage.setItem('anonymous-fys-playground-collapsed', '0');
    } catch {
      /* ignore */
    }
    syncSidePanelFabLabel();
    return;
  }

  const { unmountAiChatHub } = await import('./ai-chat-hub.js');
  unmountAiChatHub();
  aiChatHandle = null;
  graphicsLabHandle?.dispose();
  graphicsLabHandle = null;
  mountPlayground(pane);
  sidePanelMode = 'playground';
  document.documentElement.dataset.sidePanel = sidePanelMode;
  writeSidePanelPref('playground');
  syncSidePanelFabLabel();
}

function syncSidePanelFabLabel() {
  const shell = document.querySelector('.app-shell');
  const fab = shell?.querySelector('[data-pg-expand]');
  if (!fab) return;
  if (sidePanelMode === 'ai-chat') {
    fab.textContent = 'AI 对话';
    fab.title = '展开 AI 对话侧栏';
  } else if (sidePanelMode === 'graphics-lab') {
    fab.textContent = 'WebGL 练习';
    fab.title = '展开 WebGL 练习面板';
  } else {
    fab.textContent = 'Playground';
    fab.title = '展开代码 Playground';
  }
}

let sidePanelNavBound = false;

function bindSidePanelNav() {
  if (sidePanelNavBound) return;
  sidePanelNavBound = true;
  document.addEventListener('click', (ev) => {
    const target = ev.target instanceof Element ? ev.target.closest('[data-side-playground], [data-side-ai-chat]') : null;
    if (!target) return;
    const shell = document.querySelector('.app-shell');
    const pane = /** @type {HTMLElement | null} */ (shell?.querySelector('[data-playground-pane]'));
    if (!pane) return;
    ev.preventDefault();
    if (target.hasAttribute('data-side-ai-chat')) {
      void applySidePanelMode('ai-chat', pane);
      return;
    }
    void applySidePanelMode('playground', pane);
    shell?.classList.remove('is-playground-collapsed');
    try {
      sessionStorage.setItem('anonymous-fys-playground-collapsed', '0');
    } catch {
      /* ignore */
    }
  });
}

/**
 * Graphics notes use a WebGL practice lab in the side pane; other pages keep JS/TS/C++ playground.
 * @param {{ topic?: string } | null | undefined} note
 */
async function syncSidePanel(note) {
  const app = document.querySelector('#app');
  const pane = /** @type {HTMLElement | null} */ (app?.querySelector('[data-playground-pane]'));
  if (!pane) return;

  const wantLab = note?.topic === 'graphics';
  if (wantLab) {
    if (sidePanelMode !== 'graphics-lab') {
      await applySidePanelMode('graphics-lab', pane);
    }
    return;
  }

  if (sidePanelMode === 'graphics-lab') {
    const pref = readSidePanelPref();
    await applySidePanelMode(pref === 'ai-chat' ? 'ai-chat' : 'playground', pane);
  }
}

function ensureShichenTicker() {
  if (shichenTimer) return;
  shichenTimer = setInterval(() => {
    const route = document.documentElement.dataset.route || 'home';
    applyShichenAtmosphere({ route });
  }, 60_000);
}

function mountContent() {
  if (recoverNoteFromMdPathname()) return;

  const browse = ensureShell();
  if (!browse) return;

  disposePagoda();
  disposeShader();
  disposeProtocol();
  disposeLinuxSys();
  disposeMemory();
  disposeTransform();
  disposePointer();
  disposeDaily();
  disposeAi();
  disposePersonalNotes();
  disposeReadingProgress();
  disposeNoteToc();
  disposeLocalGallery();
  disposeMedicalDicom();

  recoverOrphanNoteHash();

  const route = parseRoute();
  // Normalize legacy showcase hashes → #/pagoda.
  const rawPath = window.location.hash.replace(/^#/, '').split('?')[0].replace(/^\//, '');
  if (rawPath === 'portal' || rawPath === 'solar' || rawPath === 'moon') {
    window.location.replace(`${window.location.pathname}${window.location.search}#/pagoda`);
    return;
  }
  if (rawPath === 'protocol') {
    window.location.replace(`${window.location.pathname}${window.location.search}#/protocols`);
    return;
  }
  if (rawPath === 'math' || rawPath === 'linalg') {
    window.location.replace(`${window.location.pathname}${window.location.search}#/transform`);
    return;
  }
  if (rawPath === 'pointer' || rawPath === 'ptr') {
    window.location.replace(`${window.location.pathname}${window.location.search}#/pointers`);
    return;
  }
  if (rawPath === 'habits' || rawPath === 'rhythm') {
    window.location.replace(`${window.location.pathname}${window.location.search}#/daily`);
    return;
  }
  if (rawPath === 'oss' || rawPath === 'reading' || rawPath === 'hellogithub') {
    window.location.replace(`${window.location.pathname}${window.location.search}#/opensource`);
    return;
  }
  if (rawPath === 'ai-history' || rawPath === 'history-of-ai') {
    window.location.replace(`${window.location.pathname}${window.location.search}#/ai`);
    return;
  }

  applyShichenAtmosphere({ route: route.name });
  ensureShichenTicker();

  // Leaving a note: reset list/page scroll so home isn't mid-pane.
  // Note routes restore their own saved scrollY via mountNoteReadingProgress.
  // Document scroll is the usual root (browse-pane grows with content).
  if (route.name !== 'note') {
    browse.scrollTop = 0;
    window.scrollTo(0, 0);
  }

  if (route.name === 'note') {
    void mountNoteRoute(browse, route.id);
  } else if (route.name === 'csapp') {
    browse.innerHTML = renderCsappPage();
    void syncSidePanel(null);
    document.querySelector('.app-shell')?.classList.add('is-playground-collapsed');
  } else if (route.name === 'architecture') {
    browse.innerHTML = renderArchitecturePage();
    void syncSidePanel(null);
    document.querySelector('.app-shell')?.classList.add('is-playground-collapsed');
  } else if (route.name === 'making-software') {
    browse.innerHTML = renderMakingSoftwarePage();
    void syncSidePanel(null);
    document.querySelector('.app-shell')?.classList.add('is-playground-collapsed');
  } else if (route.name === 'pagoda') {
    browse.innerHTML = renderPagodaPage();
    void syncSidePanel(null);
    mountPagodaIfPresent(browse);
  } else if (route.name === 'shader') {
    browse.innerHTML = renderShaderPage();
    void syncSidePanel(null);
    mountShaderIfPresent(browse);
  } else if (route.name === 'protocols') {
    browse.innerHTML = renderProtocolsPage();
    void syncSidePanel(null);
    mountProtocolIfPresent(browse);
  } else if (route.name === 'linux') {
    browse.innerHTML = renderLinuxSysPage(route.domain || 'boot');
    void syncSidePanel(null);
    mountLinuxSysIfPresent(browse);
  } else if (route.name === 'memory') {
    browse.innerHTML = renderMemoryPage();
    void syncSidePanel(null);
    // Give the VAS more horizontal room; playground can be re-opened via fab.
    document.querySelector('.app-shell')?.classList.add('is-playground-collapsed');
    mountMemoryIfPresent(browse);
  } else if (route.name === 'transform') {
    browse.innerHTML = renderTransformPage();
    void syncSidePanel(null);
    document.querySelector('.app-shell')?.classList.add('is-playground-collapsed');
    mountTransformIfPresent(browse);
  } else if (route.name === 'pointers') {
    browse.innerHTML = renderPointersPage();
    void syncSidePanel(null);
    document.querySelector('.app-shell')?.classList.add('is-playground-collapsed');
    mountPointerIfPresent(browse);
  } else if (route.name === 'daily') {
    browse.innerHTML = renderDailyPage();
    void syncSidePanel(null);
    document.querySelector('.app-shell')?.classList.add('is-playground-collapsed');
    mountDailyIfPresent(browse);
  } else if (route.name === 'pcbuild') {
    browse.innerHTML = renderPcBuildPage();
    void syncSidePanel(null);
    document.querySelector('.app-shell')?.classList.add('is-playground-collapsed');
    void mountPcBuildIfPresent(browse);
  } else if (route.name === 'toolbox') {
    browse.innerHTML = renderToolboxPage();
    void syncSidePanel(null);
    document.querySelector('.app-shell')?.classList.add('is-playground-collapsed');
    void mountToolboxIfPresent(browse);
  } else if (route.name === 'opensource') {
    browse.innerHTML = renderOpensourcePage();
    void syncSidePanel(null);
  } else if (route.name === 'ai') {
    browse.innerHTML = renderAiPage();
    void syncSidePanel(null);
    document.querySelector('.app-shell')?.classList.add('is-playground-collapsed');
    mountAiIfPresent(browse);
  } else if (route.name === 'gallery') {
    void syncSidePanel(null);
    document.querySelector('.app-shell')?.classList.add('is-playground-collapsed');
    if (import.meta.env.DEV) {
      browse.innerHTML = renderLocalGalleryPage();
      void mountLocalGalleryIfPresent(browse);
    } else {
      browse.innerHTML = renderLocalGalleryUnavailable();
    }
  } else if (route.name === 'dicom') {
    void syncSidePanel(null);
    document.querySelector('.app-shell')?.classList.add('is-playground-collapsed');
    browse.innerHTML = renderMedicalDicomPage();
    void mountMedicalDicomIfPresent(browse);
  } else {
    browse.innerHTML = renderHome();
    void syncSidePanel(null);
    bindHomeFilters(browse);
  }
}

function mount() {
  const app = document.querySelector('#app');
  if (!app) return;

  // Access logging runs even on the soft gate (external visitors who bounce).
  startVisitLogging();

  applyShichenAtmosphere({ route: 'home' });
  ensureShichenTicker();

  if (!isUnlocked()) {
    shellReady = false;
    sidePanelMode = 'playground';
    graphicsLabHandle?.dispose();
    graphicsLabHandle = null;
    renderGate(app, {
      onSuccess: () => {
        mountContent();
      },
    });
    return;
  }

  mountContent();
}

window.addEventListener('hashchange', () => {
  if (!isUnlocked()) return;
  mountContent();
});
mount();
