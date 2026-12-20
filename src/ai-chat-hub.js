/**
 * 侧栏官方网页对话（无需 API）。
 * 官网普遍禁止 iframe（CSP frame-ancestors / X-Frame-Options），
 * 故用「停靠弹窗」对齐侧栏区域，视觉上接近内嵌。
 */

const PROVIDER_STORAGE = 'anonymous-fys-ai-chat-provider';
const POPUP_NAME = 'anonymous-fys-ai-chat-dock';

/** @typedef {'deepseek' | 'qwen' | 'doubao'} ProviderId */

/** @type {Array<{ id: ProviderId, label: string, webChat: string }>} */
export const AI_CHAT_PROVIDERS = [
  {
    id: 'deepseek',
    label: 'DeepSeek',
    webChat: 'https://chat.deepseek.com/',
  },
  {
    id: 'qwen',
    label: '通义千问',
    webChat: 'https://tongyi.aliyun.com/qianwen/',
  },
  {
    id: 'doubao',
    label: '豆包',
    webChat: 'https://www.doubao.com/chat/',
  },
];

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function readProvider() {
  const id = localStorage.getItem(PROVIDER_STORAGE);
  if (id === 'deepseek' || id === 'qwen' || id === 'doubao') return id;
  return 'deepseek';
}

/** @param {ProviderId} id */
function writeProvider(id) {
  try {
    localStorage.setItem(PROVIDER_STORAGE, id);
  } catch {
    /* ignore */
  }
}

/** 复制笔记标题或选中文本，便于粘贴到官网对话框。 */
export function grabPageContext() {
  const el =
    document.querySelector('.note-body h1') ||
    document.querySelector('.site-main h1') ||
    document.querySelector('.site-main h2');
  const title = el?.textContent?.trim() || '';
  const sel = window.getSelection?.()?.toString?.().trim() || '';
  if (title && sel) return `【页面】${title}\n【选中】\n${sel}`;
  if (sel) return sel;
  if (title) return `【页面】${title}`;
  return '';
}

const COLLAPSE_BTN = `
  <button type="button" class="playground-collapse-btn" data-ac-collapse title="收起侧栏" aria-label="收起侧栏">
    <svg class="playground-collapse-btn__icon" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M15 6l-6 6 6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  </button>`;

/**
 * @typedef {object} AiChatState
 * @property {HTMLElement} root
 * @property {HTMLElement | null} copyHint
 * @property {Window | null} popup
 * @property {ResizeObserver | null} resizeObs
 * @property {MutationObserver | null} shellObs
 * @property {number} syncRaf
 * @property {() => void} onLayout
 */

/** @type {AiChatState | null} */
let state = null;

function shellCollapsed() {
  return document.querySelector('.app-shell')?.classList.contains('is-playground-collapsed');
}

/** @returns {HTMLElement | null} */
function dockTarget() {
  return document.querySelector('[data-playground-pane]');
}

/** @param {string} [text] */
function flashHint(text) {
  const el = state?.copyHint;
  if (!el) return;
  if (!text) {
    el.hidden = true;
    el.textContent = '';
    return;
  }
  el.hidden = false;
  el.textContent = text;
}

function positionDock() {
  const win = state?.popup;
  const pane = dockTarget();
  if (!win || win.closed || !pane || shellCollapsed()) return;

  const r = pane.getBoundingClientRect();
  if (r.width < 32 || r.height < 32) return;

  const left = Math.round(window.screenX + r.left);
  const top = Math.round(window.screenY + r.top);
  const w = Math.max(280, Math.round(r.width));
  const h = Math.max(320, Math.round(r.height));

  try {
    win.moveTo(left, top);
    win.resizeTo(w, h);
  } catch {
    /* 部分环境限制脚本移动窗口 */
  }
}

function scheduleSync() {
  if (!state) return;
  if (state.syncRaf) cancelAnimationFrame(state.syncRaf);
  state.syncRaf = requestAnimationFrame(() => {
    if (state) state.syncRaf = 0;
    positionDock();
  });
}

function closeDock() {
  if (state?.popup && !state.popup.closed) {
    try {
      state.popup.close();
    } catch {
      /* ignore */
    }
  }
  if (state) state.popup = null;
  flashHint();
}

/**
 * @param {string} url
 * @param {boolean} [forceNew]
 */
function openDock(url, forceNew = false) {
  if (shellCollapsed()) {
    return null;
  }

  if (!forceNew && state?.popup && !state.popup.closed) {
    try {
      if (state.popup.location.href !== url) state.popup.location.href = url;
    } catch {
      /* 跨域读 href 可能失败，直接 navigate */
      try {
        state.popup.location.replace(url);
      } catch {
        /* ignore */
      }
    }
    scheduleSync();
    flashHint();
    return state.popup;
  }

  const pane = dockTarget();
  const r = pane?.getBoundingClientRect();
  const w = Math.max(320, r ? Math.round(r.width) : 400);
  const h = Math.max(400, r ? Math.round(r.height) : 700);
  const left = Math.round(window.screenX + (r?.left ?? window.innerWidth - w));
  const top = Math.round(window.screenY + (r?.top ?? 80));
  const features = `popup=yes,width=${w},height=${h},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const win = window.open(url, POPUP_NAME, features);
  if (state) state.popup = win;

  if (!win) {
    flashHint('弹窗被拦截时可点「新标签」。');
    return null;
  }

  scheduleSync();
  flashHint();
  return win;
}

export function unmountAiChatHub() {
  if (state?.syncRaf) cancelAnimationFrame(state.syncRaf);
  state?.resizeObs?.disconnect();
  state?.shellObs?.disconnect();
  if (state?.onLayout) {
    window.removeEventListener('resize', state.onLayout);
    window.removeEventListener('scroll', state.onLayout);
  }
  closeDock();
  if (state?.root) state.root.innerHTML = '';
  state = null;
}

export function isAiChatHubMounted() {
  return !!state;
}

/**
 * @param {HTMLElement} pane
 */
export function mountAiChatHub(pane) {
  if (state?.root === pane) return;

  /** @type {ProviderId} */
  let providerId = readProvider();
  const provider = () => AI_CHAT_PROVIDERS.find((p) => p.id === providerId) || AI_CHAT_PROVIDERS[0];

  pane.innerHTML = `
    <div class="ai-chat" data-ai-chat>
      <header class="playground-header">
        <div class="playground-title-row">
          <h2 class="playground-title">AI 对话</h2>
          ${COLLAPSE_BTN}
        </div>
        <div class="playground-tabs" role="tablist" aria-label="官方网页对话">
          ${AI_CHAT_PROVIDERS.map(
            (p) =>
              `<button type="button" class="playground-tab" role="tab" data-ac-provider="${p.id}" aria-selected="false">${escapeHtml(p.label)}</button>`,
          ).join('')}
        </div>
      </header>
      <div class="playground-actions ai-chat__toolbar">
        <button type="button" class="playground-btn playground-btn--primary" data-ac-dock>停靠到侧栏</button>
        <button type="button" class="playground-btn" data-ac-tab>新标签</button>
        <button type="button" class="playground-btn" data-ac-focus>聚焦停靠窗</button>
        <button type="button" class="playground-btn" data-ac-copy>复制上下文</button>
      </div>
      <p class="ai-chat__copy-hint" data-ac-copy-hint hidden></p>
    </div>
  `;

  const copyHint = /** @type {HTMLElement} */ (pane.querySelector('[data-ac-copy-hint]'));

  const onLayout = () => scheduleSync();

  state = {
    root: pane,
    copyHint,
    popup: null,
    resizeObs: null,
    shellObs: null,
    syncRaf: 0,
    onLayout,
  };

  function syncProviderUi() {
    const p = provider();
    providerId = p.id;
    writeProvider(providerId);

    pane.querySelectorAll('[data-ac-provider]').forEach((btn) => {
      const id = btn.getAttribute('data-ac-provider');
      const on = id === providerId;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });

    flashHint();
    openDock(p.webChat);
  }

  const target = dockTarget();
  if (target) {
    const ro = new ResizeObserver(() => scheduleSync());
    ro.observe(target);
    state.resizeObs = ro;
  }
  window.addEventListener('resize', onLayout);
  window.addEventListener('scroll', onLayout, { passive: true });

  const shell = document.querySelector('.app-shell');
  if (shell) {
    const mo = new MutationObserver(() => {
      if (shellCollapsed()) closeDock();
      else openDock(provider().webChat);
    });
    mo.observe(shell, { attributes: true, attributeFilter: ['class'] });
    state.shellObs = mo;
  }

  pane.querySelectorAll('[data-ac-provider]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-ac-provider');
      if (next === 'deepseek' || next === 'qwen' || next === 'doubao') {
        providerId = next;
        syncProviderUi();
      }
    });
  });

  pane.querySelector('[data-ac-dock]')?.addEventListener('click', () => {
    openDock(provider().webChat, true);
  });

  pane.querySelector('[data-ac-tab]')?.addEventListener('click', () => {
    window.open(provider().webChat, '_blank', 'noopener,noreferrer');
  });

  pane.querySelector('[data-ac-focus]')?.addEventListener('click', () => {
    const win = state?.popup;
    if (win && !win.closed) {
      win.focus();
    } else {
      openDock(provider().webChat);
    }
  });

  pane.querySelector('[data-ac-copy]')?.addEventListener('click', async () => {
    const text = grabPageContext();
    if (!text) {
      copyHint.hidden = false;
      copyHint.textContent = '当前页无可复制内容；请在笔记里选中一段文字再试。';
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      copyHint.hidden = false;
      copyHint.textContent = '已复制到剪贴板，粘贴到停靠窗口中的对话框即可。';
    } catch {
      copyHint.hidden = false;
      copyHint.textContent = text.length > 200 ? `${text.slice(0, 200)}…` : text;
    }
  });

  pane.querySelector('[data-ac-collapse]')?.addEventListener('click', () => {
    closeDock();
    const shellEl = document.querySelector('.app-shell');
    shellEl?.classList.add('is-playground-collapsed');
    try {
      sessionStorage.setItem('anonymous-fys-playground-collapsed', '1');
    } catch {
      /* ignore */
    }
    document.dispatchEvent(new CustomEvent('anonymous-fys:side-collapsed'));
  });

  syncProviderUi();
}