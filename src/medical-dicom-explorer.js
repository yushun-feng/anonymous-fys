/**
 * Medical DICOM learning explorer (like Linux / Protocol explorers).
 */

import {
  CLINICAL_WORKFLOW,
  CODE_RECIPES,
  DICOM_DOMAINS,
  EXTERNAL_RESOURCES,
  FORMAT_TOPICS,
  HIERARCHY_KEY_TAGS,
  HIERARCHY_LEVELS,
  LEARN_CHECKLIST,
  MODEL_GLOSSARY,
  MODALITIES,
  OVERVIEW_BLOCKS,
  PIXEL_TOPICS,
  QUERY_RETRIEVE_LEVELS,
  STUDY_SERIES_TREE,
  TAG_REFERENCE,
  VR_REFERENCE,
} from './medical-dicom-data.js';

const STORAGE_KEY = 'anonymous-fys-medical-dicom-learn-v3';

/** @typedef {import('./medical-dicom-data.js').DicomDomainId} DomainId */

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeAttr(text) {
  return escapeHtml(text).replace(/'/g, '&#39;');
}

/** Markdown-lite: **bold** only (trusted static strings). */
function formatLede(text) {
  const safe = escapeHtml(text);
  return safe.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}

function loadChecks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const p = JSON.parse(raw);
    return p?.checks && typeof p.checks === 'object' ? p.checks : {};
  } catch {
    return {};
  }
}

/** @param {Record<string, boolean>} checks */
function saveChecks(checks) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ checks }));
  } catch {
    /* ignore */
  }
}

function extLink(url, label) {
  return `<a href="${escapeAttr(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`;
}

/**
 * @param {HTMLElement} root
 * @param {{ domain?: DomainId }} [opts]
 */
export function mountMedicalDicomExplorer(root, opts = {}) {
  /** @type {DomainId} */
  let domain = opts.domain || 'overview';
  let checks = loadChecks();

  const shell = document.createElement('div');
  shell.className = 'med-dicom-ex';

  const paint = () => {
    const domainMeta = DICOM_DOMAINS.find((d) => d.id === domain) || DICOM_DOMAINS[0];
    shell.innerHTML = `
      <header class="med-dicom-ex__head">
        <h1 class="med-dicom-ex__title">医学影像 · DICOM 学习</h1>
        <p class="med-dicom-ex__sub">${escapeHtml(domainMeta.label)} — ${escapeHtml(domainMeta.hint)}</p>
        <div class="med-dicom-ex__tabs" role="tablist">
          ${DICOM_DOMAINS.map(
            (d) =>
              `<button type="button" class="med-dicom-ex__tab${d.id === domain ? ' is-active' : ''}" data-domain="${d.id}" role="tab">${escapeHtml(d.label)}</button>`,
          ).join('')}
        </div>
      </header>
      <div class="med-dicom-ex__body" data-med-body>
        ${renderDomain(domain, checks)}
      </div>
      <p class="med-dicom-ex__note">
        站内笔记：<a href="#/note/medical/dicom-intro">DICOM 学习路线</a> ·
        <a href="#/note/medical/dicom-study-series">Study / Series</a> ·
        外部链接为第三方教程（多为英文）；练习请用匿名教学样例，勿上传 PHI。
      </p>
    `;

    wireDomain(shell, domain, checks, (next) => {
      domain = next;
      paint();
    }, (nextChecks) => {
      checks = nextChecks;
      saveChecks(checks);
    });
  };

  root.replaceChildren(shell);
  paint();

  return {
    dispose() {
      shell.remove();
    },
  };
}

/**
 * @param {DomainId} domain
 * @param {Record<string, boolean>} checks
 */
function renderDomain(domain, checks) {
  if (domain === 'hierarchy') {
    return `
      <p class="med-dicom-ex__lede">${formatLede('层级模型回答「图像属于哪次检查」；**工作流**回答「图像如何产生并进 PACS」。')}</p>
      <div class="med-dicom-ex__table-wrap">
        <table class="med-dicom-ex__table">
          <thead><tr><th>层级</th><th>UID / Tag</th><th>含义</th></tr></thead>
          <tbody>
            ${HIERARCHY_LEVELS.map(
              (row) =>
                `<tr>
              <td><strong>${escapeHtml(row.level)}</strong></td>
              <td><code>${escapeHtml(row.uidTag)}</code></td>
              <td>${escapeHtml(row.meaning)}</td>
            </tr>`,
            ).join('')}
          </tbody>
        </table>
      </div>
      <h2 class="med-dicom-ex__h2">各层高频 Tag（Study / Series 重点）</h2>
      <div class="med-dicom-ex__table-wrap med-dicom-ex__table-wrap--workflow">
        <table class="med-dicom-ex__table">
          <thead><tr><th>层级</th><th>Tag</th><th>常见名称</th><th>说明</th></tr></thead>
          <tbody>
            ${HIERARCHY_KEY_TAGS.map(
              (row) =>
                `<tr>
              <td><strong>${escapeHtml(row.level)}</strong></td>
              <td><code>${escapeHtml(row.keyTags)}</code></td>
              <td>${escapeHtml(row.humanKeys)}</td>
              <td>${escapeHtml(row.note)}</td>
            </tr>`,
            ).join('')}
          </tbody>
        </table>
      </div>
      <h2 class="med-dicom-ex__h2">示例：一次 CT 检查下的 Study → 多 Series</h2>
      <ul class="med-dicom-ex__res-list med-dicom-ex__tree">
        ${STUDY_SERIES_TREE.map(
          (row) => `<li><strong>${escapeHtml(row.label)}</strong> — ${escapeHtml(row.detail)}</li>`,
        ).join('')}
      </ul>
      <p class="med-dicom-ex__lede">
        深读笔记：<a href="#/note/medical/dicom-study-series">Study / Series 与查询层级</a> ·
        Tag 子集见本页「数据元素」分栏。
      </p>
      <h2 class="med-dicom-ex__h2">查询 / 调阅（C-FIND 与 DICOMweb）</h2>
      <dl class="med-dicom-ex__dl">
        ${QUERY_RETRIEVE_LEVELS.map((row) => `<dt>${escapeHtml(row.topic)}</dt><dd>${escapeHtml(row.detail)}</dd>`).join('')}
      </dl>
      ${renderCodeRecipes((r) => /Study|Series|findscu/i.test(r.caption))}
      <h2 class="med-dicom-ex__h2">院内成像路径（缩写）</h2>
      <p class="med-dicom-ex__lede">改编自 ${extLink('https://www.saravanansubramanian.com/blog/dicomintro/', 'Saravanan Subramanian · DICOM Explained')} 急诊 CT 叙事。</p>
      <div class="med-dicom-ex__table-wrap med-dicom-ex__table-wrap--workflow">
        <table class="med-dicom-ex__table">
          <thead><tr><th>步骤</th><th>协议</th><th>说明</th></tr></thead>
          <tbody>
            ${CLINICAL_WORKFLOW.map(
              (row) =>
                `<tr>
              <td>${escapeHtml(row.step)}</td>
              <td><code>${escapeHtml(row.protocol)}</code></td>
              <td>${escapeHtml(row.detail)}</td>
            </tr>`,
            ).join('')}
          </tbody>
        </table>
      </div>
      <h2 class="med-dicom-ex__h2">术语</h2>
      <dl class="med-dicom-ex__dl">
        ${MODEL_GLOSSARY.map((row) => `<dt>${escapeHtml(row.term)}</dt><dd>${escapeHtml(row.explain)}</dd>`).join('')}
      </dl>
      <h2 class="med-dicom-ex__h2">模态一览</h2>
      <div class="med-dicom-ex__table-wrap">
        <table class="med-dicom-ex__table">
          <thead><tr><th>Code</th><th>名称</th><th>备注</th></tr></thead>
          <tbody>
            ${MODALITIES.map(
              (row) =>
                `<tr><td><code>${escapeHtml(row.mod)}</code></td><td>${escapeHtml(row.name)}</td><td>${escapeHtml(row.note)}</td></tr>`,
            ).join('')}
          </tbody>
        </table>
      </div>
      ${renderChecklist(domain, checks)}
    `;
  }

  if (domain === 'format') {
    return `
      <p class="med-dicom-ex__lede">${formatLede('推荐阅读顺序：Orthanc Book 文件部分 → pydicom **Dataset basics** → 用 dcmdump 对照真文件。')}</p>
      <dl class="med-dicom-ex__dl">
        ${FORMAT_TOPICS.map((row) => `<dt>${escapeHtml(row.topic)}</dt><dd>${escapeHtml(row.detail)}</dd>`).join('')}
      </dl>
      <h2 class="med-dicom-ex__h2">常见 VR（值表示）</h2>
      <div class="med-dicom-ex__table-wrap">
        <table class="med-dicom-ex__table">
          <thead><tr><th>VR</th><th>名称</th><th>说明</th></tr></thead>
          <tbody>
            ${VR_REFERENCE.map(
              (row) =>
                `<tr><td><code>${escapeHtml(row.vr)}</code></td><td>${escapeHtml(row.name)}</td><td>${escapeHtml(row.note)}</td></tr>`,
            ).join('')}
          </tbody>
        </table>
      </div>
      ${renderCodeRecipes()}
      ${renderChecklist(domain, checks)}
    `;
  }

  if (domain === 'pixel') {
    return `
      <p class="med-dicom-ex__lede">${formatLede('从 **numpy 像素** 到 **诊断显示** 还差：Photometric、Rescale、窗宽窗位、切片几何。')}</p>
      <dl class="med-dicom-ex__dl">
        ${PIXEL_TOPICS.map((row) => `<dt>${escapeHtml(row.topic)}</dt><dd>${escapeHtml(row.detail)}</dd>`).join('')}
      </dl>
      <p class="med-dicom-ex__lede">动手：${extLink('https://pydicom.github.io/pydicom/stable/tutorials/pixel_data.html', 'pydicom · Pixel Data')} · ${extLink('https://github.com/redbrick-ai/blogs/blob/master/intro-to-dicom-for-computer-vision/dicom.ipynb', 'Redbrick CV Notebook')}。</p>
      ${renderChecklist(domain, checks)}
    `;
  }

  if (domain === 'tags') {
    return `
      <p class="med-dicom-ex__lede">完整字典：${extLink('https://www.dicomstandard.org/current', 'dicomstandard.org')}（PS3.6）。下表为开发/阅读器高频子集。</p>
      <div class="med-dicom-ex__table-wrap med-dicom-ex__table-wrap--tall">
        <table class="med-dicom-ex__table">
          <thead><tr><th>Tag</th><th>名称</th><th>VR</th><th>说明</th></tr></thead>
          <tbody>
            ${TAG_REFERENCE.map(
              (row) =>
                `<tr>
              <td><code>${escapeHtml(row.tag)}</code></td>
              <td>${escapeHtml(row.name)}</td>
              <td><code>${escapeHtml(row.vr)}</code></td>
              <td>${escapeHtml(row.note)}</td>
            </tr>`,
            ).join('')}
          </tbody>
        </table>
      </div>
      ${renderChecklist(domain, checks)}
    `;
  }

  if (domain === 'resources') {
    return `
      <p class="med-dicom-ex__lede">下列为社区常用教程（非本站维护）。建议路径：概念长文 → pydicom 教程 → Notebook 练手 → DCMTK 命令行审阅 Tag。</p>
      ${EXTERNAL_RESOURCES.map(
        (group) => `
        <section class="med-dicom-ex__res-group">
          <h2 class="med-dicom-ex__h2">${escapeHtml(group.cat)}</h2>
          <ul class="med-dicom-ex__res-list">
            ${group.items
              .map(
                (item) => `<li>
              <p class="med-dicom-ex__res-title">
                ${extLink(item.url, item.title)}
                ${item.lang ? `<span class="med-dicom-ex__lang">${escapeHtml(item.lang)}</span>` : ''}
              </p>
              <p class="med-dicom-ex__res-blurb">${escapeHtml(item.blurb)}</p>
            </li>`,
              )
              .join('')}
          </ul>
        </section>`,
      ).join('')}
      ${renderChecklist(domain, checks)}
    `;
  }

  const blocks = OVERVIEW_BLOCKS.map(
    (b) => `
      <section class="med-dicom-ex__card">
        <h2 class="med-dicom-ex__h2">${escapeHtml(b.title)}</h2>
        <p class="med-dicom-ex__lede">${formatLede(b.body)}</p>
      </section>`,
  ).join('');

  return `
    ${blocks}
    <p class="med-dicom-ex__lede">入门长文：${extLink('https://www.saravanansubramanian.com/blog/dicomintro/', 'DICOM Explained (2026)')} · 服务器视角：${extLink('https://orthanc.uclouvain.be/book/dicom-guide.html', 'Orthanc Book')}。</p>
    ${renderChecklist(domain, checks)}
  `;
}

/** @param {(r: import('./medical-dicom-data.js').typeof CODE_RECIPES[number]) => boolean} [pick] */
function renderCodeRecipes(pick) {
  const recipes = pick ? CODE_RECIPES.filter(pick) : CODE_RECIPES;
  if (!recipes.length) return '';
  return `
    <h2 class="med-dicom-ex__h2">代码/命令片段（摘自公开教程）</h2>
    ${recipes.map(
      (r) => `
      <figure class="med-dicom-ex__code">
        <figcaption class="med-dicom-ex__code-cap">${escapeHtml(r.caption)} — ${extLink(r.sourceUrl, r.sourceLabel)}</figcaption>
        <pre class="med-dicom-ex__pre"><code class="language-${escapeHtml(r.lang)}">${escapeHtml(r.code)}</code></pre>
      </figure>`,
    ).join('')}
  `;
}

/**
 * @param {DomainId} domain
 * @param {Record<string, boolean>} checks
 */
function renderChecklist(domain, checks) {
  const items = LEARN_CHECKLIST.filter((i) => i.domain === domain);
  if (!items.length) return '';

  const lis = items
    .map(
      (item) => `<li>
      <label class="med-dicom-ex__check">
        <input type="checkbox" data-check-id="${escapeHtml(item.id)}"${checks[item.id] ? ' checked' : ''} />
        <span>${escapeHtml(item.text)}</span>
      </label>
    </li>`,
    )
    .join('');

  return `
    <h2 class="med-dicom-ex__h2">自测勾选（仅存浏览器）</h2>
    <ul class="med-dicom-ex__checks">${lis}</ul>
  `;
}

/**
 * @param {HTMLElement} shell
 * @param {DomainId} domain
 * @param {Record<string, boolean>} checks
 * @param {(d: DomainId) => void} onDomain
 * @param {(c: Record<string, boolean>) => void} onChecks
 */
function wireDomain(shell, domain, checks, onDomain, onChecks) {
  shell.querySelectorAll('[data-domain]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-domain');
      if (next) onDomain(/** @type {DomainId} */ (next));
    });
  });

  shell.querySelectorAll('[data-check-id]').forEach((input) => {
    input.addEventListener('change', () => {
      const id = input.getAttribute('data-check-id');
      if (!id) return;
      onChecks({ ...checks, [id]: /** @type {HTMLInputElement} */ (input).checked });
    });
  });
}
