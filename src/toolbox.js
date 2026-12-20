/**
 * Browser-only micro tools. Everything runs locally; nothing is uploaded.
 * Add a tool: push a descriptor here and handle its id in `renderToolBody`.
 */

/** @typedef {{ id: string, name: string, group: string, desc: string, ready?: boolean }} ToolDef */

/** @type {ToolDef[]} */
const TOOLS = [
  { id: 'json', name: 'JSON 格式化', group: '文本与数据', desc: '格式化、压缩、校验 JSON，并标出错误位置。', ready: true },
  { id: 'regex', name: '正则测试', group: '文本与数据', desc: '实时匹配与分组高亮。' },
  { id: 'base64', name: 'Base64', group: '编码与转换', desc: '文本与 Base64 互转，支持 URL-safe（UTF-8）。', ready: true },
  { id: 'url', name: 'URL 编解码', group: '编码与转换', desc: 'encodeURIComponent / 查询串拆解。' },
  { id: 'hash', name: '哈希', group: '编码与转换', desc: 'SHA-1 / SHA-256 / SHA-512 摘要。' },
  { id: 'timestamp', name: '时间戳', group: '时间', desc: 'Unix 时间戳与本地时间 / UTC / ISO 互转。', ready: true },
  { id: 'uuid', name: 'UUID', group: '其他', desc: '批量生成 UUID v4。' },
  { id: 'image', name: '图片压缩', group: '其他', desc: '本地缩放并导出 WebP / JPEG。' },
];

const GROUPS = [...new Set(TOOLS.map((t) => t.group))];

/**
 * @param {HTMLElement} slot
 * @returns {{ dispose: () => void }}
 */
export function mountToolbox(slot) {
  let activeId = TOOLS.find((t) => t.ready)?.id ?? TOOLS[0].id;

  slot.innerHTML = `
    <div class="tbx">
      <aside class="tbx__side" aria-label="工具列表">
        <p class="tbx__label">本机可用</p>
        <div data-tbx-nav></div>
        <p class="tbx__note">全部在浏览器内运行，输入内容不会离开本机。</p>
      </aside>
      <section class="tbx__panel">
        <header class="tbx__head">
          <h2 data-tbx-title></h2>
          <p data-tbx-desc></p>
        </header>
        <div class="tbx__body" data-tbx-body></div>
      </section>
    </div>`;

  const nav = slot.querySelector('[data-tbx-nav]');
  const body = slot.querySelector('[data-tbx-body]');
  const title = slot.querySelector('[data-tbx-title]');
  const desc = slot.querySelector('[data-tbx-desc]');

  nav.innerHTML = GROUPS.map(
    (group) => `
      <div class="tbx__group">
        <p class="tbx__group-label">${group}</p>
        <ul class="tbx__items">
          ${TOOLS.filter((t) => t.group === group)
            .map(
              (t) => `<li>
                <button type="button" class="tbx__item${t.ready ? '' : ' is-planned'}" data-tbx-id="${t.id}"${t.ready ? '' : ' title="尚未接入"'}>
                  <span>${t.name}</span>
                  ${t.ready ? '' : '<span class="tbx__badge">待接入</span>'}
                </button>
              </li>`,
            )
            .join('')}
        </ul>
      </div>`,
  ).join('');

  let cleanup = () => {};

  const select = (/** @type {string} */ id) => {
    cleanup();
    activeId = id;
    const tool = TOOLS.find((t) => t.id === id) ?? TOOLS[0];
    title.textContent = tool.name;
    desc.textContent = tool.desc;
    nav.querySelectorAll('[data-tbx-id]').forEach((el) => {
      el.classList.toggle('is-active', el.getAttribute('data-tbx-id') === id);
    });
    body.innerHTML = '';
    if (tool.ready) cleanup = renderToolBody(tool.id, body) ?? (() => {});
    else {
      body.innerHTML = `<p class="tbx__planned">「${tool.name}」还没接入。在 <code>src/toolbox.js</code> 的 <code>renderToolBody</code> 里补一个分支即可。</p>`;
      cleanup = () => {};
    }
  };

  const onClick = (/** @type {Event} */ event) => {
    const btn = /** @type {HTMLElement | null} */ (event.target instanceof Element ? event.target.closest('[data-tbx-id]') : null);
    if (!btn) return;
    const id = btn.getAttribute('data-tbx-id');
    if (id) select(id);
  };
  nav.addEventListener('click', onClick);

  select(activeId);

  return {
    dispose() {
      nav.removeEventListener('click', onClick);
      slot.innerHTML = '';
    },
  };
}

/**
 * @param {string} id
 * @param {HTMLElement} body
 */
function renderToolBody(id, body) {
  if (id === 'json') return renderJsonTool(body);
  if (id === 'base64') return renderBase64Tool(body);
  if (id === 'timestamp') return renderTimestampTool(body);
  return () => {};
}

/** @param {HTMLElement} body */
function renderJsonTool(body) {
  body.innerHTML = `
    <div class="tbx-json">
      <label class="tbx-field">
        <span class="tbx-field__label">输入</span>
        <textarea class="tbx-area" data-json-in spellcheck="false" placeholder='{"hello": "world"}'></textarea>
      </label>
      <div class="tbx-actions">
        <button type="button" class="tbx-btn" data-json-act="format">格式化</button>
        <button type="button" class="tbx-btn" data-json-act="minify">压缩</button>
        <button type="button" class="tbx-btn" data-json-act="copy">复制输出</button>
        <button type="button" class="tbx-btn tbx-btn--ghost" data-json-act="clear">清空</button>
      </div>
      <p class="tbx-status" data-json-status role="status"></p>
      <label class="tbx-field">
        <span class="tbx-field__label">输出</span>
        <textarea class="tbx-area tbx-area--out" data-json-out readonly spellcheck="false"></textarea>
      </label>
    </div>`;

  const input = /** @type {HTMLTextAreaElement} */ (body.querySelector('[data-json-in]'));
  const output = /** @type {HTMLTextAreaElement} */ (body.querySelector('[data-json-out]'));
  const status = /** @type {HTMLElement} */ (body.querySelector('[data-json-status]'));

  const setStatus = (/** @type {string} */ text, /** @type {string} */ tone = '') => {
    status.textContent = text;
    status.className = `tbx-status${tone ? ` is-${tone}` : ''}`;
  };

  const parse = () => {
    const raw = input.value.trim();
    if (!raw) {
      setStatus('等待输入', '');
      output.value = '';
      return null;
    }
    try {
      return JSON.parse(raw);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const pos = /position (\d+)/.exec(message);
      let where = '';
      if (pos) {
        const index = Number(pos[1]);
        const before = raw.slice(0, index);
        const line = before.split('\n').length;
        const col = index - before.lastIndexOf('\n');
        where = `（第 ${line} 行第 ${col} 列）`;
      }
      setStatus(`解析失败${where}：${message}`, 'bad');
      output.value = '';
      return null;
    }
  };

  const run = (/** @type {string} */ act) => {
    if (act === 'clear') {
      input.value = '';
      output.value = '';
      setStatus('');
      input.focus();
      return;
    }
    if (act === 'copy') {
      if (!output.value) {
        setStatus('还没有输出可复制', 'bad');
        return;
      }
      navigator.clipboard?.writeText(output.value).then(
        () => setStatus('已复制到剪贴板', 'ok'),
        () => {
          output.select();
          setStatus('自动复制被拒绝，已选中输出，请按 Ctrl+C', 'bad');
        },
      );
      return;
    }
    const data = parse();
    if (data === null) return;
    output.value = act === 'minify' ? JSON.stringify(data) : JSON.stringify(data, null, 2);
    const size = new Blob([output.value]).size;
    setStatus(`有效 JSON · 输出 ${size} 字节`, 'ok');
  };

  const onBodyClick = (/** @type {Event} */ event) => {
    const btn = /** @type {HTMLElement | null} */ (event.target instanceof Element ? event.target.closest('[data-json-act]') : null);
    if (!btn) return;
    run(btn.getAttribute('data-json-act') || '');
  };
  body.addEventListener('click', onBodyClick);

  input.addEventListener('input', () => {
    if (input.value.trim()) parse();
  });

  input.focus();

  return () => body.removeEventListener('click', onBodyClick);
}

/** @param {HTMLElement} body */
function renderBase64Tool(body) {
  body.innerHTML = `
    <div class="tbx-b64">
      <label class="tbx-field">
        <span class="tbx-field__label">输入</span>
        <textarea class="tbx-area" data-b64-in spellcheck="false" placeholder="文本或 Base64"></textarea>
      </label>
      <label class="tbx-check">
        <input type="checkbox" data-b64-urlsafe />
        <span>URL-safe（用 <code>-</code> <code>_</code> 替代 <code>+</code> <code>/</code>，去掉 <code>=</code> 填充）</span>
      </label>
      <div class="tbx-actions">
        <button type="button" class="tbx-btn" data-b64-act="encode">编码</button>
        <button type="button" class="tbx-btn" data-b64-act="decode">解码</button>
        <button type="button" class="tbx-btn" data-b64-act="copy">复制输出</button>
        <button type="button" class="tbx-btn tbx-btn--ghost" data-b64-act="clear">清空</button>
      </div>
      <p class="tbx-status" data-b64-status role="status"></p>
      <label class="tbx-field">
        <span class="tbx-field__label">输出</span>
        <textarea class="tbx-area tbx-area--out" data-b64-out readonly spellcheck="false"></textarea>
      </label>
    </div>`;

  const input = /** @type {HTMLTextAreaElement} */ (body.querySelector('[data-b64-in]'));
  const output = /** @type {HTMLTextAreaElement} */ (body.querySelector('[data-b64-out]'));
  const status = /** @type {HTMLElement} */ (body.querySelector('[data-b64-status]'));
  const urlSafe = /** @type {HTMLInputElement} */ (body.querySelector('[data-b64-urlsafe]'));

  const setStatus = (/** @type {string} */ text, /** @type {string} */ tone = '') => {
    status.textContent = text;
    status.className = `tbx-status${tone ? ` is-${tone}` : ''}`;
  };

  const run = (/** @type {string} */ act) => {
    if (act === 'clear') {
      input.value = '';
      output.value = '';
      setStatus('');
      input.focus();
      return;
    }
    if (act === 'copy') {
      if (!output.value) {
        setStatus('还没有输出可复制', 'bad');
        return;
      }
      navigator.clipboard?.writeText(output.value).then(
        () => setStatus('已复制到剪贴板', 'ok'),
        () => setStatus('自动复制被拒绝，请手动选中输出', 'bad'),
      );
      return;
    }
    const raw = input.value;
    if (!raw) {
      setStatus('等待输入', 'bad');
      return;
    }
    try {
      if (act === 'encode') {
        output.value = encodeBase64(raw, urlSafe.checked);
        setStatus(`已编码 · ${new Blob([output.value]).size} 字节`, 'ok');
      } else {
        output.value = decodeBase64(raw, urlSafe.checked);
        setStatus(`已解码 · ${[...output.value].length} 字符`, 'ok');
      }
    } catch {
      output.value = '';
      setStatus('解码失败：不是合法的 Base64 文本', 'bad');
    }
  };

  const onClick = (/** @type {Event} */ event) => {
    const btn = /** @type {HTMLElement | null} */ (event.target instanceof Element ? event.target.closest('[data-b64-act]') : null);
    if (btn) run(btn.getAttribute('data-b64-act') || '');
  };
  body.addEventListener('click', onClick);
  input.focus();

  return () => body.removeEventListener('click', onClick);
}

/**
 * @param {string} text
 * @param {boolean} urlSafe
 */
function encodeBase64(text, urlSafe) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const encoded = btoa(binary);
  return urlSafe ? encoded.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : encoded;
}

/**
 * @param {string} text
 * @param {boolean} urlSafe
 */
function decodeBase64(text, urlSafe) {
  let normalized = text.trim().replace(/\s+/g, '');
  if (urlSafe || /[-_]/.test(normalized)) {
    normalized = normalized.replace(/-/g, '+').replace(/_/g, '/');
  }
  const pad = normalized.length % 4;
  if (pad) normalized += '='.repeat(4 - pad);
  const binary = atob(normalized);
  const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** @param {HTMLElement} body */
function renderTimestampTool(body) {
  body.innerHTML = `
    <div class="tbx-ts">
      <label class="tbx-field">
        <span class="tbx-field__label">输入</span>
        <input class="tbx-input" data-ts-in spellcheck="false" placeholder="1700000000 / 1700000000000 / 2026-12-20 08:00" />
      </label>
      <div class="tbx-actions">
        <button type="button" class="tbx-btn" data-ts-act="convert">转换</button>
        <button type="button" class="tbx-btn" data-ts-act="now">填当前时间戳</button>
      </div>
      <p class="tbx-status" data-ts-status role="status"></p>
      <dl class="tbx-kv" data-ts-out></dl>
    </div>`;

  const input = /** @type {HTMLInputElement} */ (body.querySelector('[data-ts-in]'));
  const status = /** @type {HTMLElement} */ (body.querySelector('[data-ts-status]'));
  const out = /** @type {HTMLElement} */ (body.querySelector('[data-ts-out]'));

  const setStatus = (/** @type {string} */ text, /** @type {string} */ tone = '') => {
    status.textContent = text;
    status.className = `tbx-status${tone ? ` is-${tone}` : ''}`;
  };

  const render = () => {
    const raw = input.value.trim();
    if (!raw) {
      out.innerHTML = '';
      setStatus('等待输入');
      return;
    }
    const date = parseTimestamp(raw);
    if (!date) {
      out.innerHTML = '';
      setStatus('无法识别：填 10 位（秒）/ 13 位（毫秒）数字，或日期字符串', 'bad');
      return;
    }
    const rows = [
      ['本地时间', date.toLocaleString('zh-CN', { hour12: false })],
      ['UTC', date.toLocaleString('zh-CN', { hour12: false, timeZone: 'UTC' })],
      ['ISO 8601', date.toISOString()],
      ['Unix（秒）', String(Math.floor(date.getTime() / 1000))],
      ['Unix（毫秒）', String(date.getTime())],
      ['相对现在', relativeToNow(date)],
    ];
    out.innerHTML = rows
      .map(
        ([term, value]) =>
          `<div class="tbx-kv__row"><dt>${term}</dt><dd>${value}</dd></div>`,
      )
      .join('');
    setStatus('', '');
  };

  const onClick = (/** @type {Event} */ event) => {
    const btn = /** @type {HTMLElement | null} */ (event.target instanceof Element ? event.target.closest('[data-ts-act]') : null);
    if (!btn) return;
    if (btn.getAttribute('data-ts-act') === 'now') input.value = String(Math.floor(Date.now() / 1000));
    render();
  };
  body.addEventListener('click', onClick);
  input.addEventListener('input', render);
  input.focus();

  return () => {
    body.removeEventListener('click', onClick);
  };
}

/** @param {string} raw */
function parseTimestamp(raw) {
  if (/^\d{10}$/.test(raw)) return new Date(Number(raw) * 1000);
  if (/^\d{13}$/.test(raw)) return new Date(Number(raw));
  const date = new Date(raw.replace(' ', 'T'));
  return Number.isNaN(date.getTime()) ? null : date;
}

/** @param {Date} date */
function relativeToNow(date) {
  const diff = date.getTime() - Date.now();
  const abs = Math.abs(diff);
  const units = [
    ['天', 86400000],
    ['小时', 3600000],
    ['分钟', 60000],
    ['秒', 1000],
  ];
  for (const [label, ms] of units) {
    if (abs >= ms) {
      const n = Math.floor(abs / ms);
      return diff < 0 ? `${n} ${label}前` : `${n} ${label}后`;
    }
  }
  return '刚刚';
}
