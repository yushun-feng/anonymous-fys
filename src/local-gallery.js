/**
 * Local-only private gallery shell.
 * Loaded only under `import.meta.env.DEV` via dynamic import from main.js.
 * Assets come from the Vite `/__local/gallery/` middleware — never bundled.
 */

const INDEX_URL = '/__local/gallery/index.json';
const GALLERY_EVENTS_URL = '/__local/gallery/events';
const RHYTHM_INDEX_URL = '/__local/gallery/rhythm/index.json';

/** Open album id when browsing grid; null on album list. */
/** @type {string | null} */
let galleryActiveAlbumId = null;
let galleryWatchRefreshPending = false;
/** @type {(() => void) | null} */
let flushGalleryWatchRefresh = null;
/** How many grid thumbs to mount at once (large albums stay responsive). */
const THUMB_PAGE = 48;
const LAZY_PLACEHOLDER =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const RHYTHM_STORAGE_KEY = 'gal-rhythm-v1';

/** @typedef {{ kind: 'fast' | 'mid' | 'slow' | 'hold', beats?: number, ms?: number, label: string }} RhythmSegment */

/** 参考常见 JOI / 节拍器：快→慢→停，波浪交替，递进后停顿 */
/** @type {Record<string, { label: string, hint: string, segments: RhythmSegment[] }>} */
const RHYTHM_PROGRAMS = {
  classic: {
    label: '快慢停',
    hint: '冲刺一段 → 放慢 → 停住再等',
    segments: [
      { kind: 'fast', beats: 52, label: '快' },
      { kind: 'slow', beats: 32, label: '慢' },
      { kind: 'hold', ms: 13_000, label: '停' },
    ],
  },
  wave: {
    label: '波浪',
    hint: '快慢快慢交替，停顿较短',
    segments: [
      { kind: 'fast', beats: 36, label: '快' },
      { kind: 'slow', beats: 32, label: '慢' },
      { kind: 'fast', beats: 28, label: '快' },
      { kind: 'hold', ms: 9_000, label: '停' },
    ],
  },
  climb: {
    label: '递进',
    hint: '慢→中→快提速后强制停',
    segments: [
      { kind: 'slow', beats: 28, label: '慢' },
      { kind: 'mid', beats: 34, label: '中' },
      { kind: 'fast', beats: 44, label: '快' },
      { kind: 'hold', ms: 14_000, label: '停' },
    ],
  },
};

/** @param {'panel' | 'beacon'} slot */
function rhythmStrokeSvg(slot) {
  const id = slot === 'beacon' ? 'bcn' : 'pnl';
  return `
<svg class="loc-gallery__rhythm-stroke-svg" viewBox="0 0 168 248" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>
    <linearGradient id="galMemberGrad-${id}" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#b88878"/>
      <stop offset="45%" stop-color="#ddb49a"/>
      <stop offset="100%" stop-color="#b08070"/>
    </linearGradient>
    <linearGradient id="galGlansGrad-${id}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#e8b4bc"/>
      <stop offset="100%" stop-color="#c88898"/>
    </linearGradient>
    <linearGradient id="galHandGrad-${id}" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#f0dcc8"/>
      <stop offset="100%" stop-color="#d4b090"/>
    </linearGradient>
  </defs>
  <ellipse class="gal-stroke-shadow" cx="92" cy="228" rx="34" ry="7" fill="rgba(0,0,0,0.28)"/>
  <g class="gal-stroke-member">
    <path class="gal-stroke-shaft" fill="url(#galMemberGrad-${id})" d="M 80 92 C 77 138 76 182 81 218 C 86 226 98 226 103 218 C 108 182 107 138 104 92 C 102 86 82 86 80 92 Z"/>
    <path class="gal-stroke-glans" fill="url(#galGlansGrad-${id})" d="M 74 48 C 74 34 86 26 92 26 C 98 26 110 34 110 48 C 112 66 102 78 92 80 C 82 78 72 66 74 48 Z"/>
    <path class="gal-stroke-ridge" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1.2" d="M 92 80 L 92 92"/>
    <path class="gal-stroke-vein" fill="none" stroke="rgba(140,90,80,0.35)" stroke-width="1" d="M 96 110 Q 100 150 95 195"/>
  </g>
  <g class="gal-stroke-hand">
    <path class="gal-stroke-wrist" fill="#c8a888" d="M 18 168 L 42 158 L 48 178 L 30 192 Z"/>
    <path class="gal-stroke-palm" fill="url(#galHandGrad-${id})" d="M 42 122 C 28 132 22 152 28 172 C 34 188 52 192 68 182 C 78 174 82 152 74 132 C 66 114 52 112 42 122 Z"/>
    <path class="gal-stroke-thumb" fill="#e0c8a8" d="M 70 148 C 82 142 90 152 86 166 C 82 176 70 174 66 162 C 64 154 66 150 70 148 Z"/>
    <path class="gal-stroke-fingers" fill="#ecd4b8" d="M 48 118 C 58 108 72 106 82 112 C 94 118 100 128 98 142 C 96 154 84 160 72 156 C 58 150 44 138 48 118 Z"/>
    <path class="gal-stroke-knuckle" fill="none" stroke="rgba(120,80,60,0.25)" stroke-width="0.9" d="M 56 128 Q 68 122 82 126"/>
  </g>
  <g class="gal-stroke-guides" fill="rgba(255,255,255,0.38)" font-size="11" font-family="system-ui,sans-serif">
    <text x="118" y="52">龟头</text>
    <text x="118" y="216">根部</text>
  </g>
</svg>`;
}

/** @param {'panel' | 'beacon'} slot */
function rhythmVizMarkup(slot) {
  return `
<div class="loc-gallery__rhythm-visual" data-gal-rhythm-visual data-gal-slot="${slot}">
  <div class="loc-gallery__rhythm-photo" data-gal-rhythm-photo hidden>
    <img class="loc-gallery__rhythm-photo-img loc-gallery__rhythm-photo-img--up" data-gal-rhythm-img="up" alt="" decoding="async" />
    <img class="loc-gallery__rhythm-photo-img loc-gallery__rhythm-photo-img--down" data-gal-rhythm-img="down" alt="" decoding="async" />
    <img class="loc-gallery__rhythm-photo-img loc-gallery__rhythm-photo-img--hold" data-gal-rhythm-img="hold" alt="" decoding="async" />
  </div>
  <div class="loc-gallery__rhythm-motion loc-gallery__rhythm-motion--fallback" data-gal-rhythm-fallback aria-hidden="true">
    ${rhythmStrokeSvg(slot)}
  </div>
</div>`;
}

/** @typedef {{ mode: 'photo' | 'svg', up?: string | null, down?: string | null, hold?: string | null, hint?: string }} RhythmRefs */

/** @returns {Promise<RhythmRefs | null>} */
async function fetchRhythmRefs() {
  try {
    const res = await fetch(RHYTHM_INDEX_URL, { cache: 'no-store' });
    if (!res.ok) return null;
    return /** @type {RhythmRefs} */ (await res.json());
  } catch {
    return null;
  }
}

/** @returns {boolean} */
function isGalleryVideoPlaying() {
  return document.body.classList.contains('loc-gallery--video-playing');
}

/** @returns {boolean} */
function isGalleryLbVideoOpen() {
  return document.body.classList.contains('loc-gallery--has-lb-video');
}

/**
 * @param {HTMLElement} dock
 * @param {RhythmRefs | null} refs
 */
function applyRhythmRefs(dock, refs) {
  if (isGalleryVideoPlaying()) return;
  const hint = dock.querySelector('[data-gal-rhythm-ref-hint]');
  if (!refs || refs.mode !== 'photo' || !refs.up || !refs.down) {
    if (hint) {
      hint.textContent = refs?.hint || '示意图为矢量占位；实拍请放媒体根 rhythm/up.*、down.*';
      hint.hidden = false;
    }
    return;
  }
  dock.classList.add('has-rhythm-photos');
  const holdSrc = refs.hold || refs.down;
  for (const visual of dock.querySelectorAll('[data-gal-rhythm-visual]')) {
    const photo = visual.querySelector('[data-gal-rhythm-photo]');
    const fallback = visual.querySelector('[data-gal-rhythm-fallback]');
    /** @type {Record<string, HTMLImageElement | null>} */
    const imgs = {
      up: visual.querySelector('[data-gal-rhythm-img="up"]'),
      down: visual.querySelector('[data-gal-rhythm-img="down"]'),
      hold: visual.querySelector('[data-gal-rhythm-img="hold"]'),
    };
    if (imgs.up) imgs.up.src = refs.up;
    if (imgs.down) imgs.down.src = refs.down;
    if (imgs.hold) imgs.hold.src = holdSrc;
    photo?.removeAttribute('hidden');
    if (fallback) fallback.hidden = true;
  }
  if (hint) {
    hint.textContent = `实拍参考 · ${refs.hint || 'rhythm/'}`;
    hint.hidden = false;
  }
}

const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.heic', '.avif']);
const VIDEO_EXT = new Set(['.mp4', '.webm', '.mov', '.mkv', '.m4v', '.ogv']);

/**
 * @param {HTMLElement} root
 * @returns {{ dispose: () => void }}
 */
export function mountLocalGallery(root) {
  const style = document.createElement('style');
  style.textContent = GALLERY_CSS;
  root.appendChild(style);

  const shell = document.createElement('section');
  shell.className = 'loc-gallery';
  shell.innerHTML = `
    <header class="loc-gallery__header">
      <div class="loc-gallery__hero">
        <div class="loc-gallery__hero-copy">
          <span class="loc-gallery__badge">LOCAL · DEV ONLY</span>
          <h1 class="loc-gallery__title">本地相册</h1>
          <p class="loc-gallery__lede">本机媒体浏览。只在 <code>npm run dev</code> 可用，不进 git / Pages。</p>
        </div>
        <form class="loc-gallery__fetch" data-gal-fetch>
          <label class="loc-gallery__fetch-label" for="gal-fetch-url">Twitter/X 或抖音链接</label>
          <div class="loc-gallery__fetch-row">
            <input id="gal-fetch-url" class="loc-gallery__fetch-input" type="url" name="url" placeholder="粘贴链接，下载到 twitter/ 或 douyin/" autocomplete="off" spellcheck="false" />
            <button type="submit" class="loc-gallery__fetch-btn">抓取</button>
          </div>
          <p class="loc-gallery__fetch-status" data-gal-fetch-status hidden></p>
        </form>
      </div>
      <details class="loc-gallery__about">
        <summary>路径与说明</summary>
        <p class="loc-gallery__about-text">
          默认 <code>private/gallery/</code>，或用 <code>GALLERY_ROOT</code> / <code>.gallery-root.local</code> 指向如 <code>D:/视频</code>。
          子文件夹为相册，相册内会递归收录；详见 <code>private/gallery/README.md</code>。
        </p>
      </details>
    </header>
    <div class="loc-gallery__body" data-gal-body>
      <p class="loc-gallery__status loc-gallery__pulse">正在读取本地相册…</p>
    </div>
  `;
  root.appendChild(shell);

  const body = /** @type {HTMLElement} */ (shell.querySelector('[data-gal-body]'));
  const fetchForm = /** @type {HTMLFormElement} */ (shell.querySelector('[data-gal-fetch]'));
  const fetchStatus = /** @type {HTMLElement} */ (shell.querySelector('[data-gal-fetch-status]'));
  let cancelled = false;
  /** @type {{ dispose: () => void } | null} */
  let activeLightbox = null;

  /**
   * @param {{ dispose: () => void } | null} handle
   */
  const setLightbox = (handle) => {
    activeLightbox?.dispose();
    activeLightbox = handle;
  };

  wireFetchForm(fetchForm, fetchStatus, body, () => cancelled, setLightbox);
  const stopWatch = wireGalleryFolderWatch(shell, body, () => cancelled, setLightbox);
  const stopRhythm = mountRhythmControl(shell);
  void loadAlbums(body, () => cancelled, setLightbox);

  return {
    dispose() {
      cancelled = true;
      stopWatch();
      stopRhythm();
      flushGalleryWatchRefresh = null;
      galleryActiveAlbumId = null;
      setLightbox(null);
      style.remove();
      shell.remove();
    },
  };
}

/** @returns {() => void} */
function mountRhythmControl(shell) {
  const saved = loadRhythmPrefs();
  const dock = document.createElement('aside');
  dock.className = 'loc-gallery__rhythm';
  dock.setAttribute('aria-label', '自慰节奏节拍');
  dock.innerHTML = `
    <button type="button" class="loc-gallery__rhythm-fab" data-gal-rhythm-fab aria-expanded="false" title="自慰节奏">
      <span class="loc-gallery__rhythm-fab-dot" data-gal-rhythm-dot aria-hidden="true"></span>
      <span>节奏</span>
    </button>
    <div class="loc-gallery__rhythm-panel" data-gal-rhythm-panel hidden>
      <header class="loc-gallery__rhythm-head">
        <h2 class="loc-gallery__rhythm-title">自慰节奏</h2>
        <p class="loc-gallery__rhythm-hint">参考常见快慢停指令；本机运行，数据仅存浏览器</p>
        <p class="loc-gallery__rhythm-ref-hint" data-gal-rhythm-ref-hint hidden></p>
      </header>
      <fieldset class="loc-gallery__rhythm-modes">
        <legend class="loc-gallery__rhythm-modes-legend">模式</legend>
        <label class="loc-gallery__rhythm-mode">
          <input type="radio" name="gal-rhythm-pattern" value="program" ${saved.pattern !== 'steady' ? 'checked' : ''} />
          分段方案
        </label>
        <label class="loc-gallery__rhythm-mode">
          <input type="radio" name="gal-rhythm-pattern" value="steady" ${saved.pattern === 'steady' ? 'checked' : ''} />
          匀速握松
        </label>
      </fieldset>
      <label class="loc-gallery__rhythm-program-label" data-gal-program-wrap ${saved.pattern === 'steady' ? 'hidden' : ''}>
        方案
        <select class="loc-gallery__rhythm-program" data-gal-rhythm-program>
          ${Object.entries(RHYTHM_PROGRAMS)
            .map(
              ([id, p]) =>
                `<option value="${id}" ${(saved.program || 'classic') === id ? 'selected' : ''}>${p.label} · ${p.hint}</option>`,
            )
            .join('')}
        </select>
      </label>
      <div class="loc-gallery__rhythm-viz" data-gal-rhythm-viz>
        <div class="loc-gallery__rhythm-steps" data-gal-rhythm-steps hidden aria-label="当前方案阶段"></div>
        ${rhythmVizMarkup('panel')}
        <p class="loc-gallery__rhythm-motion-action" data-gal-rhythm-action>待命</p>
        <div class="loc-gallery__rhythm-hold-ui" data-gal-hold-ui hidden>
          <div class="loc-gallery__rhythm-hold-ring" style="--hold-pct: 0">
            <span class="loc-gallery__rhythm-hold-sec" data-gal-hold-sec>0</span>
          </div>
          <p class="loc-gallery__rhythm-hold-label">憋住别动</p>
        </div>
      </div>
      <label class="loc-gallery__rhythm-bpm-label">
        BPM
        <output data-gal-rhythm-bpm-out>${saved.bpm}</output>
      </label>
      <input type="range" class="loc-gallery__rhythm-bpm" data-gal-rhythm-bpm min="32" max="140" step="1" value="${saved.bpm}" />
      <div class="loc-gallery__rhythm-presets" role="group" aria-label="预设">
        <button type="button" class="loc-gallery__rhythm-preset" data-gal-rhythm-preset="56">慢</button>
        <button type="button" class="loc-gallery__rhythm-preset" data-gal-rhythm-preset="78">中</button>
        <button type="button" class="loc-gallery__rhythm-preset" data-gal-rhythm-preset="96">快</button>
      </div>
      <label class="loc-gallery__rhythm-check">
        <input type="checkbox" data-gal-rhythm-sound ${saved.sound ? 'checked' : ''} />
        节拍音（轻）
      </label>
      <p class="loc-gallery__rhythm-live" data-gal-rhythm-live hidden>未开始</p>
      <div class="loc-gallery__rhythm-actions">
        <button type="button" class="loc-gallery__rhythm-go" data-gal-rhythm-start>开始</button>
        <button type="button" class="loc-gallery__rhythm-go loc-gallery__rhythm-go--stop" data-gal-rhythm-stop hidden>停止</button>
      </div>
      <div class="loc-gallery__rhythm-pulse" data-gal-rhythm-pulse aria-hidden="true">
        <div class="loc-gallery__rhythm-pulse-ring"></div>
      </div>
    </div>
    <div class="loc-gallery__rhythm-beacon" data-gal-rhythm-beacon hidden aria-live="polite">
      <div class="loc-gallery__rhythm-beacon-motion" aria-hidden="true">
        ${rhythmVizMarkup('beacon')}
      </div>
      <p class="loc-gallery__rhythm-beacon-phase" data-gal-rhythm-phase>—</p>
      <p class="loc-gallery__rhythm-beacon-action" data-gal-beacon-action>—</p>
      <span class="loc-gallery__rhythm-beacon-meta" data-gal-rhythm-meta></span>
    </div>
    <div class="loc-gallery__rhythm-strip" data-gal-rhythm-strip hidden aria-hidden="true"></div>
  `;
  shell.appendChild(dock);

  const fab = /** @type {HTMLButtonElement} */ (dock.querySelector('[data-gal-rhythm-fab]'));
  const panel = /** @type {HTMLElement} */ (dock.querySelector('[data-gal-rhythm-panel]'));
  const bpmInput = /** @type {HTMLInputElement} */ (dock.querySelector('[data-gal-rhythm-bpm]'));
  const bpmOut = /** @type {HTMLOutputElement} */ (dock.querySelector('[data-gal-rhythm-bpm-out]'));
  const soundCb = /** @type {HTMLInputElement} */ (dock.querySelector('[data-gal-rhythm-sound]'));
  const startBtn = /** @type {HTMLButtonElement} */ (dock.querySelector('[data-gal-rhythm-start]'));
  const stopBtn = /** @type {HTMLButtonElement} */ (dock.querySelector('[data-gal-rhythm-stop]'));
  const dot = /** @type {HTMLElement} */ (dock.querySelector('[data-gal-rhythm-dot]'));
  const pulse = /** @type {HTMLElement} */ (dock.querySelector('[data-gal-rhythm-pulse]'));
  const live = /** @type {HTMLElement} */ (dock.querySelector('[data-gal-rhythm-live]'));
  const beacon = /** @type {HTMLElement} */ (dock.querySelector('[data-gal-rhythm-beacon]'));
  const phaseEl = /** @type {HTMLElement} */ (dock.querySelector('[data-gal-rhythm-phase]'));
  const metaEl = /** @type {HTMLElement} */ (dock.querySelector('[data-gal-rhythm-meta]'));
  const actionEl = /** @type {HTMLElement} */ (dock.querySelector('[data-gal-rhythm-action]'));
  const beaconActionEl = /** @type {HTMLElement} */ (dock.querySelector('[data-gal-beacon-action]'));
  const phaseSteps = /** @type {HTMLElement} */ (dock.querySelector('[data-gal-rhythm-steps]'));
  const holdUi = /** @type {HTMLElement} */ (dock.querySelector('[data-gal-hold-ui]'));
  const holdSecEl = /** @type {HTMLElement} */ (dock.querySelector('[data-gal-hold-sec]'));
  const holdRing = /** @type {HTMLElement} */ (dock.querySelector('.loc-gallery__rhythm-hold-ring'));
  const rhythmStrip = /** @type {HTMLElement} */ (dock.querySelector('[data-gal-rhythm-strip]'));

  let running = false;
  let beatCount = 0;
  let segIdx = 0;
  let segBeat = 0;
  let inHold = false;
  /** @type {ReturnType<typeof setTimeout> | null} */
  let tickTimer = null;
  /** @type {ReturnType<typeof setInterval> | null} */
  let holdIv = null;
  /** @type {number} */
  let tickNextAt = 0;
  /** @type {AudioContext | null} */
  let audioCtx = null;

  const programWrap = /** @type {HTMLElement} */ (dock.querySelector('[data-gal-program-wrap]'));
  const programSelect = /** @type {HTMLSelectElement} */ (dock.querySelector('[data-gal-rhythm-program]'));

  const patternMode = () => {
    const picked = dock.querySelector('input[name="gal-rhythm-pattern"]:checked');
    return picked?.getAttribute('value') === 'steady' ? 'steady' : 'program';
  };

  const syncProgramUi = () => {
    const steady = patternMode() === 'steady';
    programWrap.hidden = steady;
  };

  /** @returns {RhythmSegment[]} */
  const activeSegments = () => {
    const id = programSelect?.value || saved.program || 'classic';
    return RHYTHM_PROGRAMS[id]?.segments || RHYTHM_PROGRAMS.classic.segments;
  };

  /** @param {'fast' | 'mid' | 'slow'} kind */
  const segmentBpm = (kind) => {
    const base = Number(bpmInput.value) || 72;
    if (kind === 'fast') return Math.min(140, Math.round(base * 1.32));
    if (kind === 'mid') return Math.min(120, Math.round(base * 0.95));
    if (kind === 'slow') return Math.max(34, Math.round(base * 0.68));
    return base;
  };

  /** @returns {RhythmSegment | null} */
  const currentSegment = () => {
    if (patternMode() !== 'program') return null;
    const list = activeSegments();
    return list[segIdx % list.length] ?? null;
  };

  let galLbOpen = false;
  let galLbVideoPlaying = false;
  let rhythmFrozenForVideo = false;

  const syncLightboxCompact = () => {
    const compact = galLbOpen;
    const suspend = galLbVideoPlaying || document.body.classList.contains('loc-gallery--has-lb-video');
    dock.classList.toggle('is-lb-compact', compact);
    dock.classList.toggle('is-video-playback', compact && galLbVideoPlaying);
    if (beacon) beacon.hidden = compact || !running || suspend;
    if (rhythmStrip) rhythmStrip.hidden = true;
  };

  const onLbOpen = (/** @type {Event} */ ev) => {
    const e = /** @type {CustomEvent<{ open?: boolean }>} */ (ev);
    galLbOpen = !!e.detail?.open;
    if (!galLbOpen) galLbVideoPlaying = false;
    syncLightboxCompact();
  };
  const freezeRhythmForVideo = () => {
    rhythmFrozenForVideo = true;
    if (tickTimer) clearTimeout(tickTimer);
    tickTimer = null;
    if (holdIv) clearInterval(holdIv);
    holdIv = null;
    if (rhythmStrip) rhythmStrip.hidden = true;
  };

  const resumeRhythmAfterVideo = () => {
    if (!rhythmFrozenForVideo) return;
    if (isGalleryLbVideoOpen() || galLbVideoPlaying) return;
    rhythmFrozenForVideo = false;
    if (!running || inHold) return;
    tickNextAt = performance.now();
    scheduleTick();
    syncLightboxCompact();
  };

  const onLbVideo = (/** @type {Event} */ ev) => {
    const e = /** @type {CustomEvent<{ playing?: boolean }>} */ (ev);
    galLbVideoPlaying = !!e.detail?.playing;
    if (galLbVideoPlaying) freezeRhythmForVideo();
    else resumeRhythmAfterVideo();
    syncLightboxCompact();
  };

  const onLbVideoSession = (/** @type {Event} */ ev) => {
    const e = /** @type {CustomEvent<{ open?: boolean }>} */ (ev);
    if (e.detail?.open) {
      if (running) freezeRhythmForVideo();
    } else {
      resumeRhythmAfterVideo();
    }
    syncLightboxCompact();
  };

  if (document.body.classList.contains('loc-gallery--video-playing')) {
    freezeRhythmForVideo();
  }
  window.addEventListener('gal-lb-open', onLbOpen);
  window.addEventListener('gal-lb-video', onLbVideo);
  window.addEventListener('gal-lb-video-session', onLbVideoSession);

  const refreshPhaseRail = () => {
    if (!phaseSteps) return;
    if (patternMode() !== 'program') {
      phaseSteps.hidden = true;
      phaseSteps.innerHTML = '';
      return;
    }
    const list = activeSegments();
    phaseSteps.hidden = false;
    phaseSteps.innerHTML = list
      .map((s, i) => {
        const cls = [
          'loc-gallery__rhythm-step',
          i === segIdx ? 'is-active' : '',
          i < segIdx ? 'is-done' : '',
          s.kind === 'hold' ? 'is-hold-step' : '',
        ]
          .filter(Boolean)
          .join(' ');
        return `<span class="${cls}" title="${s.kind}">${s.label}</span>`;
      })
      .join('');
  };

  /** @param {number} pct 0-1 @param {number} sec */
  const paintHoldRing = (pct, sec) => {
    if (galLbVideoPlaying) return;
    if (holdRing) holdRing.style.setProperty('--hold-pct', String(Math.max(0, Math.min(1, pct))));
    if (holdSecEl) holdSecEl.textContent = String(sec);
  };

  const persist = () => {
    saveRhythmPrefs({
      bpm: Number(bpmInput.value) || 72,
      sound: soundCb.checked,
      pattern: patternMode(),
      program: programSelect?.value || 'classic',
    });
  };

  const ensureAudio = async () => {
    try {
      if (!audioCtx) audioCtx = new AudioContext();
      if (audioCtx.state === 'suspended') await audioCtx.resume();
    } catch {
      /* ignore */
    }
  };

  /** @param {boolean} squeeze */
  const beep = (squeeze) => {
    if (!soundCb.checked || !audioCtx) return;
    try {
      const ctx = audioCtx;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = squeeze ? 620 : 380;
      g.gain.value = 0.07;
      o.connect(g);
      g.connect(ctx.destination);
      const t = ctx.currentTime;
      o.start(t);
      o.stop(t + (squeeze ? 0.07 : 0.11));
    } catch {
      /* ignore */
    }
  };

  const applyBpmCss = (bpm) => {
    if (galLbVideoPlaying || isGalleryLbVideoOpen()) return;
    dock.style.setProperty('--gal-bpm', String(bpm));
    const halfSec = 30 / bpm;
    dock.style.setProperty('--gal-half-beat', `${halfSec}s`);
  };

  /**
   * @param {string} headline
   * @param {string} sub
   * @param {'squeeze' | 'release' | 'hold'} tone
   */
  const paintUi = (headline, sub, tone) => {
    if (galLbVideoPlaying || isGalleryLbVideoOpen()) return;
    const compact = dock.classList.contains('is-lb-compact');
    const liteVideo = compact && galLbVideoPlaying;
    const actionWord =
      tone === 'hold'
        ? '松手 · 憋住别撸'
        : tone === 'squeeze'
          ? '握紧 · 往上撸'
          : tone === 'release'
            ? '松开一点 · 往下滑'
            : '待命';
    live.hidden = false;

    if (!liteVideo) {
      dock.classList.toggle('is-stroke-in', tone === 'squeeze');
      dock.classList.toggle('is-stroke-out', tone === 'release');
    } else if (rhythmStrip) {
      const pct =
        tone === 'hold' ? '100%' : tone === 'squeeze' ? '86%' : tone === 'release' ? '14%' : '50%';
      rhythmStrip.style.setProperty('--gal-strip-pct', pct);
    }

    if (holdUi) holdUi.hidden = tone !== 'hold';
    if (tone !== 'hold') paintHoldRing(0, 0);

    if (!liteVideo) {
      if (actionEl) actionEl.textContent = actionWord;
      if (beaconActionEl) beaconActionEl.textContent = actionWord;
    }

    if (compact) {
      live.textContent = sub ? `${headline} · ${sub}` : headline;
      if (liteVideo) return;
      if (running) {
        phaseEl.textContent = headline;
        metaEl.textContent = sub;
      }
      return;
    }
    phaseEl.textContent = headline;
    phaseEl.classList.toggle('is-squeeze', tone === 'squeeze');
    phaseEl.classList.toggle('is-release', tone === 'release');
    phaseEl.classList.toggle('is-hold-tone', tone === 'hold');
    metaEl.textContent = sub;
    live.textContent = sub ? `${headline} · ${sub}` : headline;
  };

  const enterHold = (/** @type {RhythmSegment} */ seg) => {
    const totalMs = seg.ms || 12_000;
    inHold = true;
    dock.classList.add('is-hold');
    dock.classList.remove('is-stroke-fast', 'is-stroke-slow', 'is-stroke-mid');
    applyBpmCss(40);
    if (!galLbVideoPlaying) refreshPhaseRail();
    syncLightboxCompact();
    let remain = totalMs;
    const holdStart = performance.now();
    const tickHoldUi = () => {
      if (galLbVideoPlaying) return;
      remain = Math.max(0, totalMs - (performance.now() - holdStart));
      const sec = Math.ceil(remain / 1000);
      paintHoldRing(1 - remain / totalMs, sec);
      paintUi(seg.label, `忍住 · 还剩 ${sec} 秒`, 'hold');
    };
    tickHoldUi();
    if (holdIv) clearInterval(holdIv);
    holdIv = setInterval(tickHoldUi, 1000);
    tickTimer = setTimeout(() => {
      if (holdIv) clearInterval(holdIv);
      holdIv = null;
      inHold = false;
      dock.classList.remove('is-hold');
      const list = activeSegments();
      segIdx = (segIdx + 1) % list.length;
      segBeat = 0;
      tickNextAt = performance.now();
      scheduleTick();
    }, totalMs);
  };

  const advanceSegmentIfDone = (/** @type {RhythmSegment} */ seg) => {
    if (seg.kind === 'hold') return false;
    if (segBeat < (seg.beats ?? 1)) return false;
    const list = activeSegments();
    segIdx = (segIdx + 1) % list.length;
    segBeat = 0;
    const next = list[segIdx % list.length];
    if (next.kind === 'hold') {
      enterHold(next);
      return true;
    }
    return false;
  };

  const beat = () => {
    if (inHold || galLbVideoPlaying || isGalleryLbVideoOpen()) return;
    const compact = dock.classList.contains('is-lb-compact');
    const mode = patternMode();

    if (mode === 'program') {
      const seg = currentSegment();
      if (!seg || seg.kind === 'hold') return;
      const bpm = segmentBpm(seg.kind);
      applyBpmCss(bpm);
      dock.classList.toggle('is-stroke-fast', seg.kind === 'fast');
      dock.classList.toggle('is-stroke-slow', seg.kind === 'slow');
      dock.classList.toggle('is-stroke-mid', seg.kind === 'mid');
      if (!compact) refreshPhaseRail();

      segBeat += 1;
      beatCount += 1;
      const squeeze = segBeat % 2 === 1;
      const micro = squeeze ? '上撸' : '下撸';
      const left = (seg.beats || 1) - segBeat;
      paintUi(seg.label, `${micro} · ${bpm} BPM · 剩 ${left} 拍`, squeeze ? 'squeeze' : 'release');
      if (!compact) beep(squeeze);
      if (advanceSegmentIfDone(seg)) return;
      return;
    }

    beatCount += 1;
    const squeeze = beatCount % 2 === 1;
    const phase = squeeze ? '上撸' : '下撸';
    const bpm = Number(bpmInput.value) || 72;
    applyBpmCss(bpm);
    dock.classList.remove('is-stroke-fast', 'is-stroke-slow', 'is-stroke-mid', 'is-hold');
    if (phaseSteps) phaseSteps.hidden = true;
    paintUi(phase, `${bpm} BPM · 第 ${beatCount} 拍`, squeeze ? 'squeeze' : 'release');
    if (!compact) beep(squeeze);
  };

  const scheduleTick = () => {
    if (!running || inHold || rhythmFrozenForVideo || isGalleryLbVideoOpen()) return;
    const mode = patternMode();
    let bpm = Math.min(140, Math.max(32, Number(bpmInput.value) || 72));
    if (mode === 'program') {
      const seg = currentSegment();
      if (seg?.kind === 'hold') {
        enterHold(seg);
        return;
      }
      if (seg && seg.kind !== 'hold') {
        bpm = segmentBpm(/** @type {'fast' | 'mid' | 'slow'} */ (seg.kind));
      }
    }
    const ms = Math.round(60_000 / bpm);
    beat();
    if (inHold || !running) return;
    tickNextAt += ms;
    const delay = Math.max(4, tickNextAt - performance.now());
    tickTimer = setTimeout(scheduleTick, delay);
  };

  const stop = () => {
    running = false;
    inHold = false;
    rhythmFrozenForVideo = false;
    beatCount = 0;
    segIdx = 0;
    segBeat = 0;
    tickNextAt = 0;
    if (tickTimer) clearTimeout(tickTimer);
    tickTimer = null;
    if (holdIv) clearInterval(holdIv);
    holdIv = null;
    dock.classList.remove(
      'is-running',
      'is-beat-flash',
      'is-hold',
      'is-stroke-fast',
      'is-stroke-slow',
      'is-stroke-mid',
      'is-stroke-in',
      'is-stroke-out',
    );
    if (beacon) beacon.hidden = true;
    startBtn.hidden = false;
    stopBtn.hidden = true;
    live.hidden = false;
    live.textContent = '已停止';
    if (holdUi) holdUi.hidden = true;
    if (actionEl) actionEl.textContent = '待命';
    if (beaconActionEl) beaconActionEl.textContent = '—';
    refreshPhaseRail();
    syncLightboxCompact();
  };

  const start = async () => {
    stop();
    await ensureAudio();
    running = true;
    segIdx = 0;
    segBeat = 0;
    const bpm = Math.min(140, Math.max(32, Number(bpmInput.value) || 72));
    const prog = patternMode() === 'program';
    applyBpmCss(prog ? segmentBpm('fast') : bpm);
    dock.classList.add('is-running');
    refreshPhaseRail();
    syncLightboxCompact();
    startBtn.hidden = true;
    stopBtn.hidden = false;
    live.hidden = false;
    live.textContent = prog ? `准备 · ${currentSegment()?.label || '快'}…` : '启动…';
    tickNextAt = performance.now();
    scheduleTick();
  };

  const onFab = () => {
    const open = panel.hidden;
    panel.hidden = !open;
    fab.setAttribute('aria-expanded', open ? 'true' : 'false');
  };

  fab.addEventListener('click', onFab);
  bpmInput.addEventListener('input', () => {
    bpmOut.value = bpmInput.value;
    applyBpmCss(Number(bpmInput.value) || 72);
    persist();
    if (running) void start();
  });
  soundCb.addEventListener('change', persist);
  dock.querySelectorAll('input[name="gal-rhythm-pattern"]').forEach((el) => {
    el.addEventListener('change', () => {
      syncProgramUi();
      refreshPhaseRail();
      persist();
      if (running) void start();
    });
  });
  programSelect?.addEventListener('change', () => {
    persist();
    refreshPhaseRail();
    if (running) void start();
  });
  syncProgramUi();
  startBtn.addEventListener('click', () => void start());
  stopBtn.addEventListener('click', () => stop());
  dock.querySelectorAll('[data-gal-rhythm-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const v = btn.getAttribute('data-gal-rhythm-preset') || '72';
      bpmInput.value = v;
      bpmOut.value = v;
      persist();
      if (running) void start();
    });
  });

  const onDoc = (ev) => {
    if (panel.hidden) return;
    if (ev.target instanceof Node && dock.contains(ev.target)) return;
    panel.hidden = true;
    fab.setAttribute('aria-expanded', 'false');
  };
  panel.addEventListener('click', (ev) => ev.stopPropagation());
  fab.addEventListener('click', (ev) => ev.stopPropagation());
  document.addEventListener('click', onDoc);

  applyBpmCss(saved.bpm);

  void fetchRhythmRefs().then((refs) => applyRhythmRefs(dock, refs));

  /** @type {EventSource | null} */
  let rhythmEs = null;
  try {
    rhythmEs = new EventSource(GALLERY_EVENTS_URL);
    rhythmEs.onmessage = () => {
      if (isGalleryVideoPlaying()) return;
      void fetchRhythmRefs().then((refs) => applyRhythmRefs(dock, refs));
    };
  } catch {
    rhythmEs = null;
  }

  return () => {
    stop();
    rhythmEs?.close();
    window.removeEventListener('gal-lb-open', onLbOpen);
    window.removeEventListener('gal-lb-video', onLbVideo);
    window.removeEventListener('gal-lb-video-session', onLbVideoSession);
    document.removeEventListener('click', onDoc);
    audioCtx?.close().catch(() => {});
    dock.remove();
  };
}

function loadRhythmPrefs() {
  try {
    const raw = localStorage.getItem(RHYTHM_STORAGE_KEY);
    if (!raw) return { bpm: 78, sound: false, pattern: 'program', program: 'classic' };
    const o = JSON.parse(raw);
    const bpm = Number(o.bpm);
    const program = Object.hasOwn(RHYTHM_PROGRAMS, o.program) ? o.program : 'classic';
    const pattern =
      o.pattern === 'steady' ? 'steady' : o.pattern === 'twitter' || o.pattern === 'program' ? 'program' : 'program';
    return {
      bpm: Number.isFinite(bpm) ? Math.min(140, Math.max(32, bpm)) : 78,
      sound: Boolean(o.sound),
      pattern,
      program,
    };
  } catch {
    return { bpm: 78, sound: false, pattern: 'program', program: 'classic' };
  }
}

/** @param {{ bpm: number, sound: boolean }} prefs */
function saveRhythmPrefs(prefs) {
  try {
    localStorage.setItem(RHYTHM_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    /* ignore */
  }
}

/**
 * @param {HTMLFormElement} form
 * @param {HTMLElement} statusEl
 * @param {HTMLElement} body
 * @param {() => boolean} isCancelled
 * @param {(h: { dispose: () => void } | null) => void} setLightbox
 */
function wireFetchForm(form, statusEl, body, isCancelled, setLightbox) {
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const input = /** @type {HTMLInputElement | null} */ (form.querySelector('[name="url"]'));
    const btn = /** @type {HTMLButtonElement | null} */ (form.querySelector('button[type="submit"]'));
    const url = (input?.value || '').trim();
    if (!url) {
      setFetchStatus(statusEl, '请粘贴链接', true);
      return;
    }
    if (btn) btn.disabled = true;
    setFetchStatus(statusEl, '正在下载（需本机已安装 yt-dlp）…', false);
    void (async () => {
      try {
        const res = await fetch('/__local/gallery/fetch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url }),
          cache: 'no-store',
        });
        const data = await res.json().catch(() => ({}));
        if (isCancelled()) return;
        if (!res.ok || !data.ok) {
          setFetchStatus(statusEl, data.error || `下载失败（HTTP ${res.status}）`, true);
          return;
        }
        const where = data.outDir || data.source || '';
        setFetchStatus(
          statusEl,
          `已保存到 ${where}${data.files?.length ? ` · ${data.files.length} 个文件` : ''}。相册列表已刷新。`,
          false,
        );
        if (input) input.value = '';
        await loadAlbums(body, isCancelled, setLightbox);
      } catch {
        if (isCancelled()) return;
        setFetchStatus(statusEl, '请求失败：请确认 npm run dev 正在运行且 yt-dlp 可用', true);
      } finally {
        if (btn) btn.disabled = false;
      }
    })();
  });
}

/**
 * @param {HTMLElement} el
 * @param {string} text
 * @param {boolean} isError
 */
function setFetchStatus(el, text, isError) {
  el.hidden = false;
  el.textContent = text;
  el.classList.toggle('is-error', isError);
}

/**
 * SSE from dev server when GALLERY_ROOT files change; debounced refresh.
 * @param {HTMLElement} shell
 * @param {HTMLElement} body
 * @param {() => boolean} isCancelled
 * @param {(h: { dispose: () => void } | null) => void} setLightbox
 */
function wireGalleryFolderWatch(shell, body, isCancelled, setLightbox) {
  if (typeof EventSource === 'undefined') return () => {};

  const toast = document.createElement('p');
  toast.className = 'loc-gallery__watch-toast';
  toast.setAttribute('role', 'status');
  toast.hidden = true;
  shell.appendChild(toast);
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let toastHide;
  const showToast = (text) => {
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(toastHide);
    toastHide = window.setTimeout(() => {
      toast.hidden = true;
    }, 2600);
  };

  const applyRefresh = async () => {
    if (isCancelled()) return;
    galleryWatchRefreshPending = false;
    const albumId = galleryActiveAlbumId;
    showToast('文件夹有变化，正在更新列表…');
    if (albumId) await openAlbum(body, albumId, isCancelled, setLightbox);
    else await loadAlbums(body, isCancelled, setLightbox);
  };

  const queueRefresh = () => {
    if (isCancelled()) return;
    if (document.body.classList.contains('loc-gallery--lb-open')) {
      galleryWatchRefreshPending = true;
      showToast('检测到新文件，关闭预览后将自动刷新');
      return;
    }
    void applyRefresh();
  };

  flushGalleryWatchRefresh = () => {
    if (galleryWatchRefreshPending) void applyRefresh();
  };

  let debounce = 0;
  /** @type {EventSource | null} */
  let es = null;
  try {
    es = new EventSource(GALLERY_EVENTS_URL);
    es.onmessage = () => {
      clearTimeout(debounce);
      debounce = window.setTimeout(queueRefresh, 320);
    };
  } catch {
    toast.remove();
    flushGalleryWatchRefresh = null;
    return () => {};
  }

  return () => {
    clearTimeout(debounce);
    clearTimeout(toastHide);
    es?.close();
    toast.remove();
  };
}

/**
 * @param {HTMLElement} body
 * @param {() => boolean} isCancelled
 * @param {(h: { dispose: () => void } | null) => void} setLightbox
 */
async function loadAlbums(body, isCancelled, setLightbox) {
  setLightbox(null);
  try {
    const res = await fetch(INDEX_URL, { cache: 'no-store' });
    if (!res.ok) throw new Error(`index ${res.status}`);
    /** @type {{ root?: string, albums?: { id: string, title: string, count: number, cover: string | null, coverKind?: string | null }[] }} */
    const data = await res.json();
    if (isCancelled()) return;

    const albums = Array.isArray(data.albums) ? data.albums : [];
    const rootHint = data.root ? escapeHtml(data.root) : 'private/gallery';
    if (!albums.length) {
      body.innerHTML = `
        <p class="loc-gallery__empty">还没有相册。当前根目录：<code>${rootHint}</code>。</p>
        <p class="loc-gallery__hint">
          子文件夹 = 相册；相册内嵌套文件夹会递归收录；根目录扁平的图片/视频也会显示。
          Windows 可在 <code>.env.local</code> 设 <code>GALLERY_ROOT=D:\\视频</code>，或写入 gitignored 的 <code>.gallery-root.local</code>。
          说明见 <code>private/gallery/README.md</code>。
        </p>
      `;
      return;
    }

    const total = albums.reduce((n, a) => n + (a.count || 0), 0);
    body.innerHTML = `
      <section class="loc-gallery__rail" data-gal-albums-wrap>
        <hgroup class="loc-gallery__rail-head">
          <h2 class="loc-gallery__rail-title">相册</h2>
          <p class="loc-gallery__rail-meta">${albums.length} 册 · ${total} 项 · <code class="loc-gallery__root-inline">${rootHint}</code></p>
        </hgroup>
        <ul class="loc-gallery__albums" data-gal-albums>
          ${albums
            .map(
              (a, i) => `
            <li class="loc-gallery__album-item">
              <button type="button" class="loc-gallery__album" data-album-id="${escapeAttr(a.id)}">
                <span class="loc-gallery__album-visual" aria-hidden="true">
                  ${renderCover(a.cover, a.coverKind)}
                  <span class="loc-gallery__album-shade"></span>
                  <span class="loc-gallery__album-count-badge">${a.count}</span>
                  ${a.coverKind === 'video' ? '<span class="loc-gallery__album-kind">视频</span>' : ''}
                </span>
                <span class="loc-gallery__album-meta">
                  <span class="loc-gallery__album-title">${escapeHtml(a.title)}</span>
                  <span class="loc-gallery__album-cta">浏览 →</span>
                </span>
              </button>
            </li>`,
            )
            .join('')}
        </ul>
      </section>
      <div class="loc-gallery__viewer" data-gal-viewer hidden></div>
    `;

    observeLazyThumbs(body);
    body.querySelectorAll('[data-album-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-album-id') || '';
        void openAlbum(body, id, isCancelled, setLightbox);
      });
    });
  } catch {
    if (isCancelled()) return;
    body.innerHTML = `
      <p class="loc-gallery__empty">本地相册接口不可用。请确认正在运行 <code>npm run dev</code>（不是 Pages / preview）。</p>
    `;
  }
}

/**
 * @param {string | null | undefined} cover
 * @param {string | null | undefined} coverKind
 */
function renderCover(cover, coverKind) {
  if (!cover) return '<span class="loc-gallery__album-placeholder">空</span>';
  if (coverKind === 'video') {
    return `<img src="${LAZY_PLACEHOLDER}" data-gal-src="${escapeAttr(cover)}" alt="" decoding="async" data-gal-lazy data-gal-poster-img class="loc-gallery__album-cover--video" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'loc-gallery__album-placeholder',textContent:'视频'}))" />`;
  }
  return `<img src="${escapeAttr(cover)}" alt="" loading="lazy" decoding="async" data-gal-poster-img onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'loc-gallery__album-placeholder',textContent:'无封面'}))" />`;
}

/**
 * @param {HTMLElement} body
 * @param {string} albumId
 * @param {() => boolean} isCancelled
 * @param {(h: { dispose: () => void } | null) => void} setLightbox
 */
async function openAlbum(body, albumId, isCancelled, setLightbox) {
  const viewer = /** @type {HTMLElement | null} */ (body.querySelector('[data-gal-viewer]'));
  const rail = /** @type {HTMLElement | null} */ (body.querySelector('[data-gal-albums-wrap]'));
  if (!viewer) return;

  galleryActiveAlbumId = albumId;
  setLightbox(null);
  viewer.hidden = false;
  viewer.classList.add('is-entering');
  if (rail) rail.hidden = true;
  viewer.innerHTML = `<p class="loc-gallery__status loc-gallery__pulse">加载相册…</p>`;

  try {
    const albumRes = await fetch(
      `/__local/gallery/albums/${encodeURIComponent(albumId)}/index.json`,
      { cache: 'no-store' },
    );

    /** @type {{ name: string, kind: 'image' | 'video', poster?: string | null }[]} */
    let items = [];
    if (albumRes.ok) {
      const albumData = await albumRes.json();
      if (Array.isArray(albumData.items) && albumData.items.length) {
        items = albumData.items.map((it) => {
          const name = String(it.name);
          const kind = it.kind === 'video' || isVideoName(name) ? 'video' : 'image';
          return {
            name,
            kind,
            poster:
              kind === 'video'
                ? it.poster ||
                  `/__local/gallery/albums/${encodeURIComponent(albumId)}/poster/${encodeURIComponent(name)}`
                : null,
          };
        });
      } else if (Array.isArray(albumData.images)) {
        items = albumData.images.map((name) => {
          const n = String(name);
          const kind = isVideoName(n) ? 'video' : 'image';
          return {
            name: n,
            kind,
            poster:
              kind === 'video'
                ? `/__local/gallery/albums/${encodeURIComponent(albumId)}/poster/${encodeURIComponent(n)}`
                : null,
          };
        });
      }
    }

    if (isCancelled()) return;

    if (!items.length) {
      viewer.innerHTML = `
        <button type="button" class="loc-gallery__back" data-gal-back>
          <span class="loc-gallery__back-icon" aria-hidden="true">←</span>
          <span>相册</span>
        </button>
        <p class="loc-gallery__empty">相册「${escapeHtml(albumId)}」里还没有图片或视频。</p>
      `;
      wireBack(viewer, rail);
      return;
    }

    /** @type {{ name: string, kind: 'image' | 'video', src: string, poster: string | null }[]} */
    const entries = items.map((it) => ({
      name: it.name,
      kind: it.kind,
      src: `/__local/gallery/albums/${encodeURIComponent(albumId)}/${encodeURIComponent(it.name)}`,
      poster: it.poster || null,
    }));

    const imgCount = entries.filter((e) => e.kind === 'image').length;
    const vidCount = entries.length - imgCount;
    const title = albumId === '__root__' ? '根目录' : albumId;

    viewer.innerHTML = `
      <header class="loc-gallery__viewer-bar">
        <button type="button" class="loc-gallery__back" data-gal-back>
          <span class="loc-gallery__back-icon" aria-hidden="true">←</span>
          <span>相册</span>
        </button>
        <div class="loc-gallery__viewer-head">
          <h2 class="loc-gallery__album-heading">${escapeHtml(title)}</h2>
          <p class="loc-gallery__viewer-sub" data-gal-viewer-count>${entries.length} 项</p>
        </div>
        <div class="loc-gallery__filters" data-gal-filters role="tablist" aria-label="筛选媒体类型">
          <button type="button" class="loc-gallery__filter is-active" data-gal-filter="all" role="tab">全部 ${entries.length}</button>
          ${imgCount ? `<button type="button" class="loc-gallery__filter" data-gal-filter="image" role="tab">图片 ${imgCount}</button>` : ''}
          ${vidCount ? `<button type="button" class="loc-gallery__filter" data-gal-filter="video" role="tab">视频 ${vidCount}</button>` : ''}
        </div>
      </header>
      <ul class="loc-gallery__grid" data-gal-grid></ul>
      <div class="loc-gallery__lightbox" data-gal-lightbox hidden>
        <div class="loc-gallery__lb-backdrop" data-gal-lb-dismiss></div>
        <div class="loc-gallery__lb-panel">
          <button type="button" class="loc-gallery__lb-close" data-gal-lb-close aria-label="关闭">×</button>
          <button type="button" class="loc-gallery__lb-nav loc-gallery__lb-nav--prev" data-gal-lb-prev aria-label="上一项">‹</button>
          <button type="button" class="loc-gallery__lb-nav loc-gallery__lb-nav--next" data-gal-lb-next aria-label="下一项">›</button>
          <div class="loc-gallery__lb-stage" data-gal-lb-stage></div>
          <footer class="loc-gallery__lb-foot">
            <p class="loc-gallery__lb-meta"><span data-gal-lb-cap></span> <span data-gal-lb-count></span></p>
            <p class="loc-gallery__lb-hints" data-gal-lb-hints>Esc 关闭 · ← → 切换 · 轻触边缘可滑动</p>
          </footer>
        </div>
      </div>
    `;
    wireAlbumViewer(viewer, entries, rail, setLightbox);
  } catch {
    if (isCancelled()) return;
    viewer.innerHTML = `
      <button type="button" class="loc-gallery__back" data-gal-back>
        <span class="loc-gallery__back-icon" aria-hidden="true">←</span>
        <span>相册</span>
      </button>
      <p class="loc-gallery__empty">无法读取相册「${escapeHtml(albumId)}」。</p>
    `;
    wireBack(viewer, rail, () => setLightbox(null));
  }
}

/** @param {string} name */
function displayFileName(name) {
  const parts = String(name).replace(/\\/g, '/').split('/');
  return parts[parts.length - 1] || String(name);
}

/**
 * @param {{ name: string, kind: 'image' | 'video', src: string, poster: string | null }[]} entries
 * @param {number} offset global index of entries[0]
 */
function renderThumbCells(entries, offset = 0) {
  return entries
    .map((it, i) => {
      const idx = offset + i;
      const label = escapeHtml(displayFileName(it.name));
      const aria = escapeAttr(it.name);
      if (it.kind === 'video') {
        return `<li class="loc-gallery__cell loc-gallery__cell--video" data-gal-kind="video">
          <button type="button" class="loc-gallery__thumb loc-gallery__thumb--video" data-gal-open="${idx}" aria-label="打开 ${aria}">
            ${
              it.poster
                ? `<img src="${LAZY_PLACEHOLDER}" data-gal-src="${escapeAttr(it.poster)}" alt="" decoding="async" data-gal-lazy data-gal-poster-retry="${escapeAttr(it.poster)}" />`
                : '<span class="loc-gallery__thumb-fallback">视频</span>'
            }
            <span class="loc-gallery__thumb-play" aria-hidden="true">▶</span>
            <span class="loc-gallery__thumb-chip">视频</span>
            <span class="loc-gallery__thumb-cap">${label}</span>
          </button>
        </li>`;
      }
      return `<li class="loc-gallery__cell" data-gal-kind="image">
        <button type="button" class="loc-gallery__thumb" data-gal-open="${idx}" aria-label="打开 ${aria}">
          <img src="${escapeAttr(it.src)}" alt="${label}" loading="lazy" decoding="async" data-gal-thumb-img onerror="this.classList.add('is-broken')" />
          <span class="loc-gallery__thumb-cap">${label}</span>
        </button>
      </li>`;
    })
    .join('');
}

/** @type {IntersectionObserver | null} */
let thumbLazyIo = null;

/** @param {ParentNode} root */
function observeLazyThumbs(root) {
  if (typeof IntersectionObserver === 'undefined') {
    root.querySelectorAll('img[data-gal-src]').forEach((img) => {
      const src = img.getAttribute('data-gal-src');
      if (src) img.src = src;
    });
    wirePosterRetries(root);
    return;
  }
  if (!thumbLazyIo) {
    thumbLazyIo = new IntersectionObserver(
      (hits) => {
        for (const hit of hits) {
          if (!hit.isIntersecting) continue;
          if (document.body.classList.contains('loc-gallery--lb-open')) continue;
          const img = /** @type {HTMLImageElement} */ (hit.target);
          const src = img.getAttribute('data-gal-src');
          if (src) {
            img.src = src;
            img.removeAttribute('data-gal-src');
            if (img.hasAttribute('data-gal-poster-retry')) wirePosterRetriesForImage(img);
          }
          thumbLazyIo?.unobserve(img);
        }
      },
      { root: null, rootMargin: '280px 0px', threshold: 0.01 },
    );
  }
  root.querySelectorAll('img[data-gal-src]').forEach((img) => {
    if (!img.getAttribute('data-gal-src')) return;
    thumbLazyIo?.observe(img);
  });
}

/**
 * Filter chips, grid, lightbox for an open album.
 * @param {HTMLElement} viewer
 * @param {{ name: string, kind: 'image' | 'video', src: string, poster: string | null }[]} allEntries
 * @param {HTMLElement | null} rail
 * @param {(h: { dispose: () => void } | null) => void} setLightbox
 */
function wireAlbumViewer(viewer, allEntries, rail, setLightbox) {
  /** @type {'all' | 'image' | 'video'} */
  let filter = 'all';
  let mounted = 0;
  const grid = /** @type {HTMLElement | null} */ (viewer.querySelector('[data-gal-grid]'));
  const filterRoot = viewer.querySelector('[data-gal-filters]');
  const moreSlot = document.createElement('div');
  moreSlot.className = 'loc-gallery__more';
  moreSlot.hidden = true;
  viewer.insertBefore(moreSlot, grid?.nextSibling || null);

  /** @type {{ list: typeof allEntries }} */
  const entriesRef = { list: allEntries };

  const filtered = () =>
    filter === 'all' ? allEntries : allEntries.filter((e) => e.kind === filter);

  const syncMeta = (total) => {
    const sub = viewer.querySelector('[data-gal-viewer-count]');
    if (sub) {
      const tag =
        filter === 'image' ? ' · 仅图片' : filter === 'video' ? ' · 仅视频' : '';
      const shown = Math.min(mounted, total);
      const extra = shown < total ? ` · 已显示 ${shown}` : '';
      sub.textContent = `${total} 项${tag}${extra}`;
    }
  };

  const syncMoreButton = (total) => {
    if (mounted >= total) {
      moreSlot.hidden = true;
      moreSlot.innerHTML = '';
      return;
    }
    moreSlot.hidden = false;
    moreSlot.innerHTML = `<button type="button" class="loc-gallery__more-btn" data-gal-more>加载更多（${total - mounted}） </button>`;
    moreSlot.querySelector('[data-gal-more]')?.addEventListener('click', () => {
      appendChunk();
    });
  };

  const appendChunk = () => {
    if (!grid) return;
    const list = filtered();
    const next = list.slice(mounted, mounted + THUMB_PAGE);
    if (!next.length) return;
    grid.insertAdjacentHTML('beforeend', renderThumbCells(next, mounted));
    mounted += next.length;
    observeLazyThumbs(grid);
    syncMeta(list.length);
    syncMoreButton(list.length);
  };

  const resetGrid = () => {
    if (!grid) return;
    entriesRef.list = filtered();
    mounted = 0;
    grid.innerHTML = '';
    appendChunk();
  };

  const lbHandle = wireLightbox(viewer, entriesRef);
  setLightbox(lbHandle);

  filterRoot?.querySelectorAll('[data-gal-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-gal-filter');
      if (!next || next === filter) return;
      filter = /** @type {'all' | 'image' | 'video'} */ (next);
      filterRoot.querySelectorAll('[data-gal-filter]').forEach((b) => {
        b.classList.toggle('is-active', b === btn);
      });
      resetGrid();
    });
  });

  resetGrid();
  wireBack(viewer, rail, () => {
    lbHandle.dispose();
    setLightbox(null);
    moreSlot.remove();
  });
}

/** Tear down any active <video> elements to free decoder / network. */
function releaseVideos(root) {
  root.querySelectorAll('video').forEach((v) => {
    v.pause();
    v.removeAttribute('src');
    v.load();
  });
}

/**
 * Poster endpoint returns 204 until ffmpeg finishes in the background.
 * Soft-retry a few times so thumbs appear without blocking video connections.
 * @param {ParentNode} root
 */
/** @param {HTMLImageElement} img */
function wirePosterRetriesForImage(img) {
  if (img.dataset.galPosterWired) return;
  img.dataset.galPosterWired = '1';
  const url = img.getAttribute('data-gal-poster-retry') || '';
  let tries = 0;
  const bump = () => {
    if (document.body.classList.contains('loc-gallery--lb-open')) return;
    tries += 1;
    if (tries > 3 || !url) {
      img.replaceWith(Object.assign(document.createElement('span'), {
        className: 'loc-gallery__thumb-fallback',
        textContent: '视频',
      }));
      return;
    }
    window.setTimeout(() => {
      img.src = `${url}${url.includes('?') ? '&' : '?'}r=${tries}`;
    }, 1500 * tries);
  };
  img.addEventListener('error', bump, { once: false });
}

/**
 * Grid → lightbox with prev/next (buttons + ←/→). Videos load only when shown.
 * @param {HTMLElement} viewer
 * @param {HTMLElement} viewer
 * @param {{ list: { name: string, kind: 'image' | 'video', src: string, poster: string | null }[] }} entriesRef
 * @returns {{ close: () => void, dispose: () => void }}
 */
function wireLightbox(viewer, entriesRef) {
  const lb = /** @type {HTMLElement} */ (viewer.querySelector('[data-gal-lightbox]'));
  const stage = /** @type {HTMLElement} */ (viewer.querySelector('[data-gal-lb-stage]'));
  const cap = /** @type {HTMLElement} */ (viewer.querySelector('[data-gal-lb-cap]'));
  const count = /** @type {HTMLElement} */ (viewer.querySelector('[data-gal-lb-count]'));
  const grid = viewer.querySelector('[data-gal-grid]');
  let index = 0;
  let touchStartX = 0;

  const entries = () => entriesRef.list;
  let playGen = 0;
  let playTimer = 0;

  const setLbVideoChrome = (/** @type {boolean} */ on) => {
    document.body.classList.toggle('loc-gallery--has-lb-video', on);
    if (!on) document.body.classList.remove('loc-gallery--video-playing');
  };

  const setScrollLock = (on) => {
    document.body.classList.toggle('loc-gallery--lb-open', on);
    window.dispatchEvent(new CustomEvent('gal-lb-open', { detail: { open: on } }));
    if (!on) {
      setLbVideoChrome(false);
      window.dispatchEvent(new CustomEvent('gal-lb-video', { detail: { playing: false } }));
      window.dispatchEvent(new CustomEvent('gal-lb-video-session', { detail: { open: false } }));
    }
  };

  const show = (i) => {
    const list = entries();
    if (!list.length) return;
    index = ((i % list.length) + list.length) % list.length;
    const it = list[index];
    playGen += 1;
    window.clearTimeout(playTimer);
    releaseVideos(stage);
    if (it.kind === 'video') {
      const posterAttr = it.poster ? ` poster="${escapeAttr(it.poster)}"` : '';
      const gen = playGen;
      stage.innerHTML = `
        <div class="loc-gallery__video-shell">
          <video class="loc-gallery__lb-media" controls playsinline preload="none"${posterAttr} title="${escapeAttr(it.name)}"></video>
          <p class="loc-gallery__lb-status" data-gal-lb-status>正在检查视频编码…</p>
        </div>`;
      const video = /** @type {HTMLVideoElement} */ (stage.querySelector('video'));
      const status = /** @type {HTMLElement | null} */ (stage.querySelector('[data-gal-lb-status]'));
      const syncVideoPlayback = () => {
        const playing = !video.paused && !video.ended;
        document.body.classList.toggle('loc-gallery--video-playing', playing);
        window.dispatchEvent(new CustomEvent('gal-lb-video', { detail: { playing } }));
      };
      video.addEventListener('playing', syncVideoPlayback, { passive: true });
      video.addEventListener('pause', syncVideoPlayback, { passive: true });
      video.addEventListener('ended', syncVideoPlayback, { passive: true });
      void attachPlayableSource(video, status, it.src, gen, () => playGen, (delay, fn) => {
        playTimer = window.setTimeout(fn, delay);
      });
      setLbVideoChrome(true);
      syncVideoPlayback();
      window.dispatchEvent(
        new CustomEvent('gal-lb-video-session', { detail: { open: true, playing: !video.paused && !video.ended } }),
      );
    } else {
      setLbVideoChrome(false);
      window.dispatchEvent(new CustomEvent('gal-lb-video-session', { detail: { open: false } }));
      stage.innerHTML = `<img class="loc-gallery__lb-media" src="${escapeAttr(it.src)}" alt="${escapeAttr(it.name)}" decoding="async" />`;
    }
    cap.textContent = displayFileName(it.name);
    const pathHint = it.name.includes('/') || it.name.includes('\\') ? ` · ${it.name}` : '';
    if (pathHint) cap.setAttribute('title', it.name);
    else cap.removeAttribute('title');
    count.textContent = `（${index + 1} / ${list.length}）`;
    lb.hidden = false;
    lb.classList.add('is-open');
    setScrollLock(true);
  };

  const close = () => {
    playGen += 1;
    window.clearTimeout(playTimer);
    releaseVideos(stage);
    stage.innerHTML = '';
    lb.classList.remove('is-open');
    lb.hidden = true;
    setScrollLock(false);
    flushGalleryWatchRefresh?.();
  };

  const onKey = (ev) => {
    if (lb.hidden) return;
    if (ev.key === 'Escape') {
      ev.preventDefault();
      close();
    } else if (ev.key === 'ArrowLeft') {
      ev.preventDefault();
      show(index - 1);
    } else if (ev.key === 'ArrowRight') {
      ev.preventDefault();
      show(index + 1);
    }
  };

  grid?.addEventListener('click', (ev) => {
    const btn = /** @type {HTMLElement | null} */ (
      ev.target instanceof Element ? ev.target.closest('[data-gal-open]') : null
    );
    if (!btn || btn.closest('[hidden]')) return;
    const i = Number(btn.getAttribute('data-gal-open') || '0');
    show(i);
  });
  viewer.querySelector('[data-gal-lb-prev]')?.addEventListener('click', () => show(index - 1));
  viewer.querySelector('[data-gal-lb-next]')?.addEventListener('click', () => show(index + 1));
  viewer.querySelector('[data-gal-lb-close]')?.addEventListener('click', () => close());
  viewer.querySelector('[data-gal-lb-dismiss]')?.addEventListener('click', () => close());
  lb.addEventListener(
    'touchstart',
    (ev) => {
      touchStartX = ev.changedTouches[0]?.clientX ?? 0;
    },
    { passive: true },
  );
  lb.addEventListener(
    'touchend',
    (ev) => {
      if (lb.hidden) return;
      const endX = ev.changedTouches[0]?.clientX ?? touchStartX;
      const dx = endX - touchStartX;
      if (Math.abs(dx) < 48) return;
      if (dx > 0) show(index - 1);
      else show(index + 1);
    },
    { passive: true },
  );
  window.addEventListener('keydown', onKey);

  return {
    close,
    dispose() {
      window.removeEventListener('keydown', onKey);
      close();
    },
  };
}

/**
 * @param {HTMLElement} viewer
 * @param {HTMLElement | null} list
 * @param {() => void} [onLeave]
 */
function wireBack(viewer, rail, onLeave) {
  viewer.querySelector('[data-gal-back]')?.addEventListener('click', () => {
    onLeave?.();
    releaseVideos(viewer);
    viewer.hidden = true;
    viewer.innerHTML = '';
    viewer.classList.remove('is-entering');
    galleryActiveAlbumId = null;
    if (rail) rail.hidden = false;
  });
}

/**
 * `/__local/gallery/albums/<id>/<file>` → compat probe/stream URL for the same file.
 * @param {string} src
 */
function toCompatUrl(src) {
  const prefix = '/__local/gallery/albums/';
  if (!src.startsWith(prefix)) return null;
  const rest = src.slice(prefix.length);
  const slash = rest.indexOf('/');
  if (slash < 0) return null;
  return `${prefix}${rest.slice(0, slash)}/compat/${rest.slice(slash + 1)}`;
}

/**
 * Point a lightbox video at the original file, or at a cached H.264 transcode
 * when the source is HEVC / Hi10P (Chrome and Edge will not decode those).
 * @param {HTMLVideoElement} video
 * @param {HTMLElement | null} status
 * @param {string} src
 * @param {number} gen
 * @param {() => number} currentGen
 * @param {(delay: number, fn: () => void) => void} schedule
 */
function attachPlayableSource(video, status, src, gen, currentGen, schedule) {
  const compat = toCompatUrl(src);
  /** @type {'probe' | 'direct' | 'compat' | 'transcode' | 'failed'} */
  let phase = 'probe';

  const setStatus = (/** @type {string} */ text) => {
    if (!status || gen !== currentGen()) return;
    status.hidden = false;
    status.textContent = text;
  };
  const clearStatus = () => {
    if (!status || gen !== currentGen()) return;
    status.hidden = true;
    status.textContent = '';
  };

  const codecLabel = (/** @type {string} */ codec) => {
    if (codec === 'hevc') return 'HEVC';
    if (codec === 'avc-hi10') return 'H.264 10-bit';
    if (codec === 'mpeg4') return 'MPEG-4';
    if (codec === 'matroska') return 'MKV 容器';
    return '浏览器不支持的编码';
  };

  /**
   * @param {boolean} force
   */
  const poll = async (force) => {
    if (gen !== currentGen() || !compat) return;
    let data;
    try {
      const res = await fetch(`${compat}?probe=1${force ? '&force=1' : ''}`, { cache: 'no-store' });
      data = await res.json();
    } catch {
      if (gen !== currentGen()) return;
      if (phase === 'probe') {
        phase = 'direct';
        video.preload = 'auto';
        video.src = src;
        clearStatus();
        return;
      }
      setStatus('转码请求失败。');
      return;
    }
    if (gen !== currentGen()) return;
    if (data.ready && data.direct) {
      phase = 'direct';
      video.preload = 'auto';
      video.src = src;
      clearStatus();
      return;
    }
    if (data.ready && !data.direct) {
      phase = 'compat';
      video.preload = 'auto';
      video.src = compat;
      clearStatus();
      return;
    }
    if (data.error) {
      phase = 'failed';
      setStatus(String(data.error));
      return;
    }
    phase = 'transcode';
    const pct = Number.isFinite(data.percent) && data.percent > 0 ? ` ${Math.round(data.percent)}%` : '';
    const hint =
      String(data.codec || '') === 'matroska'
        ? '正在重新封装容器（不重新编码），通常几秒完成…'
        : '正在转成 H.264，转完就能播…';
    setStatus(`这个视频是 ${codecLabel(String(data.codec || ''))}，${hint}${pct}`);
    schedule(1200, () => {
      void poll(force);
    });
  };

  video.addEventListener('error', () => {
    if (gen !== currentGen()) return;
    if (video.dataset.galSuppress === '1') {
      delete video.dataset.galSuppress;
      return;
    }
    if (phase === 'direct') {
      phase = 'transcode';
      video.dataset.galSuppress = '1';
      video.removeAttribute('src');
      video.load();
      void poll(true);
      return;
    }
    if (phase === 'compat' || phase === 'failed') {
      setStatus('无法播放。转码结果仍打不开，或文件读取失败。');
    }
  });

  if (!compat) {
    phase = 'direct';
    video.preload = 'auto';
    video.src = src;
    clearStatus();
    return;
  }
  void poll(false);
}

/** @param {string} name */
function isVideoName(name) {
  const i = name.lastIndexOf('.');
  const ext = i >= 0 ? name.slice(i).toLowerCase() : '';
  if (VIDEO_EXT.has(ext)) return true;
  if (IMAGE_EXT.has(ext)) return false;
  return false;
}

/** @param {string} s */
function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** @param {string} s */
function escapeAttr(s) {
  return escapeHtml(s).replace(/'/g, '&#39;');
}

const GALLERY_CSS = `
body.loc-gallery--lb-open { overflow: hidden; }

.loc-gallery {
  padding: 0.25rem 0 3rem;
  --gal-glass: rgba(15, 20, 28, 0.62);
  --gal-line: color-mix(in srgb, var(--border) 85%, transparent);
}

.loc-gallery__header { margin-bottom: 1.35rem; }

.loc-gallery__hero {
  display: grid;
  gap: 1rem;
  padding: 1.1rem 1.15rem;
  border-radius: calc(var(--radius) + 6px);
  border: 1px solid var(--gal-line);
  background:
    radial-gradient(900px 240px at 0% 0%, var(--accent-soft), transparent 55%),
  var(--gal-glass);
}
@media (min-width: 760px) {
  .loc-gallery__hero {
    grid-template-columns: 1fr minmax(16rem, 22rem);
    align-items: end;
  }
}

.loc-gallery__watch-toast {
  position: fixed;
  left: 50%;
  bottom: 1.35rem;
  z-index: 90;
  margin: 0;
  padding: 0.45rem 0.85rem;
  max-width: min(92vw, 24rem);
  transform: translateX(-50%);
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--accent) 40%, var(--border));
  background: rgba(12, 18, 26, 0.92);
  color: var(--text);
  font-size: 0.82rem;
  text-align: center;
  box-shadow: 0 10px 32px rgba(0, 0, 0, 0.45);
  pointer-events: none;
}
.loc-gallery__watch-toast[hidden] { display: none !important; }

.loc-gallery__badge {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.18rem 0.55rem;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--accent) 35%, var(--border));
  background: rgba(61, 156, 253, 0.08);
  font-size: 0.68rem;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--accent);
}
.loc-gallery__title {
  margin: 0.45rem 0 0.25rem;
  font-size: clamp(1.5rem, 3vw, 1.9rem);
  font-weight: 680;
  letter-spacing: -0.02em;
}
.loc-gallery__lede {
  margin: 0;
  color: var(--muted);
  font-size: 0.9rem;
  max-width: 28rem;
}

.loc-gallery__fetch {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}
.loc-gallery__fetch-label {
  font-size: 0.78rem;
  color: var(--muted);
}
.loc-gallery__fetch-row {
  display: flex;
  gap: 0.45rem;
  flex-wrap: wrap;
}
.loc-gallery__fetch-input {
  flex: 1 1 10rem;
  min-width: 0;
  padding: 0.58rem 0.72rem;
  border: 1px solid var(--gal-line);
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.28);
  color: inherit;
  font: inherit;
  font-size: 0.88rem;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}
.loc-gallery__fetch-input:focus-visible {
  outline: none;
  border-color: var(--accent);
  box-shadow: 0 0 0 3px var(--accent-soft);
}
.loc-gallery__fetch-btn {
  padding: 0.58rem 1rem;
  border: 0;
  border-radius: 999px;
  background: linear-gradient(135deg, color-mix(in srgb, var(--accent) 88%, #fff 8%), var(--accent));
  color: #071018;
  font: inherit;
  font-size: 0.88rem;
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.12s ease, filter 0.12s ease;
}
.loc-gallery__fetch-btn:hover,
.loc-gallery__fetch-btn:focus-visible {
  filter: brightness(1.06);
  outline: none;
  transform: translateY(-1px);
}
.loc-gallery__fetch-btn:disabled {
  opacity: 0.55;
  cursor: wait;
  transform: none;
}
.loc-gallery__fetch-status {
  margin: 0;
  font-size: 0.8rem;
  color: var(--muted);
}
.loc-gallery__fetch-status.is-error { color: #e8a0a0; }

.loc-gallery__about {
  margin-top: 0.65rem;
  font-size: 0.84rem;
  color: var(--muted);
}
.loc-gallery__about summary {
  cursor: pointer;
  color: var(--accent);
  user-select: none;
}
.loc-gallery__about-text {
  margin: 0.45rem 0 0;
  line-height: 1.55;
}

.loc-gallery__pulse {
  animation: loc-gal-pulse 1.2s ease-in-out infinite;
}
@keyframes loc-gal-pulse {
  0%, 100% { opacity: 0.55; }
  50% { opacity: 1; }
}

.loc-gallery__status,
.loc-gallery__empty,
.loc-gallery__hint { color: var(--muted); }

.loc-gallery__rail-head {
  margin: 0 0 1rem;
}
.loc-gallery__rail-title {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 650;
}
.loc-gallery__rail-meta {
  margin: 0.25rem 0 0;
  font-size: 0.82rem;
  color: var(--muted);
}
.loc-gallery__root-inline {
  font-size: 0.78em;
  opacity: 0.9;
}

.loc-gallery__albums {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 1rem;
  grid-template-columns: repeat(auto-fill, minmax(188px, 1fr));
}
.loc-gallery__album {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  padding: 0;
  border: 1px solid var(--gal-line);
  border-radius: calc(var(--radius) + 4px);
  background: var(--gal-glass);
  color: inherit;
  cursor: pointer;
  text-align: left;
  overflow: hidden;
  transition: border-color 0.15s ease;
}
.loc-gallery__album:hover,
.loc-gallery__album:focus-visible {
  border-color: color-mix(in srgb, var(--accent) 55%, var(--border));
  outline: none;
}
.loc-gallery__album-visual {
  position: relative;
  aspect-ratio: 5 / 4;
  background: rgba(0, 0, 0, 0.35);
  overflow: hidden;
}
.loc-gallery__album-visual img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.loc-gallery__album-shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, transparent 40%, rgba(0, 0, 0, 0.72) 100%);
  pointer-events: none;
}
.loc-gallery__album-count-badge {
  position: absolute;
  top: 0.55rem;
  right: 0.55rem;
  padding: 0.15rem 0.45rem;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 600;
  background: rgba(8, 12, 18, 0.78);
  border: 1px solid rgba(255, 255, 255, 0.12);
}
.loc-gallery__album-kind {
  position: absolute;
  bottom: 0.55rem;
  left: 0.55rem;
  font-size: 0.68rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #cfe8ff;
}
.loc-gallery__album-placeholder {
  color: var(--muted);
  font-size: 0.85rem;
}
.loc-gallery__album-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.62rem 0.75rem 0.72rem;
}
.loc-gallery__album-title {
  font-weight: 600;
  font-size: 0.92rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.loc-gallery__album-cta {
  flex-shrink: 0;
  font-size: 0.78rem;
  color: var(--accent);
  opacity: 0;
  transform: translateX(-4px);
  transition: opacity 0.18s ease, transform 0.18s ease;
}
.loc-gallery__album:hover .loc-gallery__album-cta,
.loc-gallery__album:focus-visible .loc-gallery__album-cta {
  opacity: 1;
  transform: translateX(0);
}

.loc-gallery__viewer-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.65rem 1rem;
  margin-bottom: 1rem;
  padding-bottom: 0.85rem;
  border-bottom: 1px solid var(--gal-line);
}
.loc-gallery__back {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.35rem 0.65rem 0.35rem 0.45rem;
  border: 1px solid var(--gal-line);
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.25);
  color: var(--text);
  cursor: pointer;
  font: inherit;
  font-size: 0.85rem;
  transition: border-color 0.15s ease, background 0.15s ease;
}
.loc-gallery__back:hover,
.loc-gallery__back:focus-visible {
  border-color: var(--accent);
  outline: none;
}
.loc-gallery__back-icon { color: var(--accent); }
.loc-gallery__viewer-head { flex: 1 1 12rem; min-width: 0; }
.loc-gallery__album-heading {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 650;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.loc-gallery__viewer-sub {
  margin: 0.15rem 0 0;
  font-size: 0.8rem;
  color: var(--muted);
}

.loc-gallery__filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}
.loc-gallery__filter {
  appearance: none;
  border: 1px solid var(--gal-line);
  border-radius: 999px;
  padding: 0.3rem 0.65rem;
  background: rgba(0, 0, 0, 0.22);
  color: var(--muted);
  font: inherit;
  font-size: 0.78rem;
  cursor: pointer;
  transition: border-color 0.15s ease, color 0.15s ease, background 0.15s ease;
}
.loc-gallery__filter.is-active {
  color: var(--text);
  border-color: color-mix(in srgb, var(--accent) 50%, var(--border));
  background: var(--accent-soft);
}
.loc-gallery__filter:hover,
.loc-gallery__filter:focus-visible {
  border-color: var(--accent);
  outline: none;
}

.loc-gallery__grid {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.65rem;
  grid-template-columns: repeat(auto-fill, minmax(148px, 1fr));
}
.loc-gallery__cell {
  content-visibility: auto;
  contain-intrinsic-size: 148px 148px;
  contain: layout style paint;
}
.loc-gallery__more {
  display: flex;
  justify-content: center;
  margin: 1rem 0 0.5rem;
}
.loc-gallery__more-btn {
  appearance: none;
  border: 1px solid var(--gal-line);
  border-radius: 999px;
  padding: 0.5rem 1.1rem;
  background: rgba(0, 0, 0, 0.3);
  color: var(--text);
  font: inherit;
  font-size: 0.85rem;
  cursor: pointer;
}
.loc-gallery__more-btn:hover,
.loc-gallery__more-btn:focus-visible {
  border-color: var(--accent);
  outline: none;
}
.loc-gallery__thumb {
  position: relative;
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  border-radius: calc(var(--radius) + 2px);
  background: rgba(0, 0, 0, 0.35);
  color: inherit;
  cursor: pointer;
  overflow: hidden;
  font: inherit;
  box-shadow: inset 0 0 0 1px var(--gal-line);
  transition: border-color 0.12s ease;
}
.loc-gallery__thumb:hover,
.loc-gallery__thumb:focus-visible {
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 45%, var(--border));
  outline: none;
}
.loc-gallery__thumb img {
  width: 100%;
  aspect-ratio: 1;
  object-fit: cover;
  display: block;
  background: rgba(0, 0, 0, 0.35);
}
.loc-gallery__thumb img.is-broken {
  object-fit: none;
  background:
    repeating-linear-gradient(-45deg, rgba(80, 80, 80, 0.25), rgba(80, 80, 80, 0.25) 6px, rgba(40, 40, 40, 0.35) 6px, rgba(40, 40, 40, 0.35) 12px);
}
.loc-gallery__thumb-cap {
  position: absolute;
  left: 0.35rem;
  right: 0.35rem;
  bottom: 0.3rem;
  font-size: 0.68rem;
  color: #eef3f7;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.85);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  pointer-events: none;
}
.loc-gallery__thumb-chip {
  position: absolute;
  top: 0.45rem;
  left: 0.45rem;
  padding: 0.12rem 0.4rem;
  border-radius: 999px;
  font-size: 0.65rem;
  background: rgba(8, 12, 18, 0.8);
  border: 1px solid rgba(255, 255, 255, 0.1);
}
.loc-gallery__thumb-fallback {
  display: grid;
  place-items: center;
  min-height: 140px;
  color: var(--muted);
  font-size: 0.85rem;
}
.loc-gallery__thumb-play {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  display: grid;
  place-items: center;
  width: 2.75rem;
  height: 2.75rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(8, 12, 18, 0.72);
  color: var(--accent);
  font-size: 0.85rem;
  pointer-events: none;
}

.loc-gallery__lightbox {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: grid;
  place-items: center;
  padding: 0;
}
.loc-gallery__lightbox[hidden] { display: none !important; }
.loc-gallery__lb-backdrop {
  position: absolute;
  inset: 0;
  background: rgba(4, 7, 11, 0.92);
}
.loc-gallery__lb-panel {
  position: relative;
  z-index: 1;
  width: min(96vw, 1140px);
  max-height: 96vh;
  display: grid;
  grid-template-rows: 1fr auto;
  align-items: center;
  justify-items: center;
  padding: 3.25rem 3rem 1rem;
}
.loc-gallery__lb-stage {
  width: 100%;
  max-height: calc(96vh - 7rem);
  display: grid;
  place-items: center;
}
.loc-gallery__lb-media {
  max-width: 100%;
  max-height: calc(96vh - 7rem);
  width: auto;
  height: auto;
  object-fit: contain;
  background: #000;
  border-radius: calc(var(--radius) + 2px);
  box-shadow: 0 24px 80px rgba(0, 0, 0, 0.55);
}
video.loc-gallery__lb-media {
  box-shadow: none;
}
.loc-gallery__lightbox.is-open .loc-gallery__lb-stage {
  contain: layout paint style;
}
.loc-gallery__video-shell {
  width: 100%;
  max-width: min(96vw, 1100px);
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}
.loc-gallery__video-shell video.loc-gallery__lb-media {
  width: 100%;
}
.loc-gallery__video-shell video.loc-gallery__lb-media:not([src]) {
  min-height: 36vh;
  background: #000;
}
.loc-gallery__lb-foot {
  margin-top: 0.65rem;
  text-align: center;
  max-width: 92vw;
}
.loc-gallery__lb-meta {
  margin: 0;
  color: #e8edf2;
  font-size: 0.86rem;
  word-break: break-word;
}
.loc-gallery__lb-hints {
  margin: 0.35rem 0 0;
  font-size: 0.72rem;
  color: rgba(255, 255, 255, 0.45);
}
.loc-gallery__lb-status {
  margin: 0.5rem 0 0;
  color: #ccc;
  font-size: 0.85rem;
  text-align: center;
  max-width: 36rem;
}
.loc-gallery__lb-close,
.loc-gallery__lb-nav {
  position: absolute;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(15, 20, 25, 0.55);
  color: #eee;
  cursor: pointer;
  font: inherit;
  line-height: 1;
  transition: border-color 0.15s ease;
}
.loc-gallery__lb-close {
  top: 0.65rem;
  right: 0.65rem;
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 999px;
  font-size: 1.35rem;
}
.loc-gallery__lb-nav {
  top: 50%;
  transform: translateY(-50%);
  width: 2.75rem;
  height: 2.75rem;
  border-radius: 999px;
  font-size: 1.55rem;
}
.loc-gallery__lb-nav--prev { left: 0.35rem; }
.loc-gallery__lb-nav--next { right: 0.35rem; }
.loc-gallery__lb-close:hover,
.loc-gallery__lb-nav:hover,
.loc-gallery__lb-close:focus-visible,
.loc-gallery__lb-nav:focus-visible {
  border-color: var(--accent);
  outline: none;
}
.loc-gallery__rhythm {
  position: fixed;
  right: 1rem;
  bottom: 1.25rem;
  z-index: 95;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.5rem;
  pointer-events: none;
  contain: layout style;
  isolation: isolate;
}
.loc-gallery__rhythm > * { pointer-events: auto; }

.loc-gallery__rhythm-fab {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.45rem 0.85rem 0.45rem 0.65rem;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, #d4849a 45%, var(--border));
  background: rgba(18, 14, 20, 0.92);
  color: #f2dce4;
  font: inherit;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.45);
  transition: border-color 0.15s ease, transform 0.12s ease;
}
.loc-gallery__rhythm-fab:hover,
.loc-gallery__rhythm-fab:focus-visible {
  border-color: #d4849a;
  outline: none;
  transform: translateY(-1px);
}
.loc-gallery__rhythm-fab-dot {
  width: 0.55rem;
  height: 0.55rem;
  border-radius: 999px;
  background: rgba(212, 132, 154, 0.35);
  transition: transform 0.08s ease, background 0.08s ease;
}
.loc-gallery__rhythm.is-running .loc-gallery__rhythm-fab {
  border-color: #e8a0b8;
  box-shadow: 0 0 0 2px rgba(232, 160, 184, 0.25), 0 8px 28px rgba(0, 0, 0, 0.45);
}
.loc-gallery__rhythm.is-running:not(.is-lb-compact) .loc-gallery__rhythm-fab-dot {
  animation: gal-rhythm-dot var(--gal-half-beat, 0.42s) ease-in-out infinite alternate;
}
.loc-gallery__rhythm.is-running:not(.is-lb-compact) .loc-gallery__rhythm-pulse-ring {
  animation: gal-rhythm-bar var(--gal-half-beat, 0.42s) ease-in-out infinite alternate;
}
@keyframes gal-rhythm-dot {
  from { transform: scale(1); background: rgba(212, 132, 154, 0.35); }
  to { transform: scale(1.35); background: #e8a0b8; box-shadow: 0 0 10px rgba(232, 160, 184, 0.75); }
}
@keyframes gal-rhythm-bar {
  from { width: 12%; opacity: 0.35; }
  to { width: 100%; opacity: 1; }
}
.loc-gallery__rhythm.is-lb-compact .loc-gallery__rhythm-fab-dot {
  animation: none !important;
  box-shadow: none;
}
.loc-gallery__rhythm.is-lb-compact .loc-gallery__rhythm-pulse-ring {
  animation: none !important;
  width: 40%;
  opacity: 0.5;
}
.loc-gallery__rhythm-live {
  margin: 0 0 0.5rem;
  font-size: 0.8rem;
  font-weight: 600;
  color: #e8a0b8;
  font-variant-numeric: tabular-nums;
}
.loc-gallery__rhythm-panel {
  width: min(19.5rem, calc(100vw - 2rem));
  padding: 0.85rem 0.95rem 1rem;
  border-radius: calc(var(--radius) + 4px);
  border: 1px solid color-mix(in srgb, #d4849a 38%, var(--border));
  background: rgba(14, 12, 18, 0.96);
  box-shadow: 0 16px 48px rgba(0, 0, 0, 0.55);
}
.loc-gallery__rhythm-panel[hidden] { display: none !important; }
.loc-gallery__rhythm-modes {
  margin: 0 0 0.65rem;
  padding: 0;
  border: 0;
  display: grid;
  gap: 0.35rem;
}
.loc-gallery__rhythm-modes-legend {
  font-size: 0.76rem;
  color: var(--muted);
  margin-bottom: 0.15rem;
  padding: 0;
}
.loc-gallery__rhythm-mode {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.82rem;
  cursor: pointer;
}
.loc-gallery__rhythm-program-label {
  display: grid;
  gap: 0.3rem;
  margin: 0 0 0.6rem;
  font-size: 0.78rem;
  color: var(--muted);
}
.loc-gallery__rhythm-program-label[hidden] { display: none !important; }
.loc-gallery__rhythm-program {
  width: 100%;
  padding: 0.45rem 0.55rem;
  border-radius: var(--radius);
  border: 1px solid var(--gal-line);
  background: rgba(0, 0, 0, 0.28);
  color: inherit;
  font: inherit;
  font-size: 0.8rem;
}
.loc-gallery__rhythm-head { margin: 0 0 0.65rem; }
.loc-gallery__rhythm-title {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 650;
  color: #f0d4de;
}
.loc-gallery__rhythm-hint {
  margin: 0.2rem 0 0;
  font-size: 0.72rem;
  color: var(--muted);
}
.loc-gallery__rhythm-bpm-label {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  font-size: 0.78rem;
  color: var(--muted);
  margin-bottom: 0.25rem;
}
.loc-gallery__rhythm-bpm-label output {
  font-variant-numeric: tabular-nums;
  color: #e8a0b8;
  font-weight: 650;
}
.loc-gallery__rhythm-bpm {
  width: 100%;
  margin: 0 0 0.55rem;
  accent-color: #d4849a;
}
.loc-gallery__rhythm-presets {
  display: flex;
  gap: 0.35rem;
  margin-bottom: 0.55rem;
}
.loc-gallery__rhythm-preset {
  flex: 1;
  border: 1px solid var(--gal-line);
  border-radius: 999px;
  padding: 0.28rem 0.5rem;
  background: rgba(0, 0, 0, 0.25);
  color: var(--muted);
  font: inherit;
  font-size: 0.76rem;
  cursor: pointer;
}
.loc-gallery__rhythm-preset:hover,
.loc-gallery__rhythm-preset:focus-visible {
  border-color: #d4849a;
  color: var(--text);
  outline: none;
}
.loc-gallery__rhythm-check {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.78rem;
  color: var(--muted);
  margin-bottom: 0.6rem;
  cursor: pointer;
}
.loc-gallery__rhythm-actions {
  display: flex;
  gap: 0.4rem;
}
.loc-gallery__rhythm-go {
  flex: 1;
  border: 0;
  border-radius: 999px;
  padding: 0.48rem 0.75rem;
  font: inherit;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  background: linear-gradient(135deg, #c96d8f, #a84d6e);
  color: #fff8fa;
}
.loc-gallery__rhythm-go--stop {
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid var(--gal-line);
  color: var(--text);
}
.loc-gallery__rhythm-go[hidden] { display: none !important; }
.loc-gallery__rhythm-pulse {
  margin-top: 0.65rem;
  height: 0.35rem;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.06);
  overflow: hidden;
}
.loc-gallery__rhythm-pulse-ring {
  height: 100%;
  width: 0%;
  border-radius: inherit;
  background: linear-gradient(90deg, transparent, #e8a0b8, transparent);
  opacity: 0.35;
  transition: width 0.12s ease, opacity 0.12s ease;
}
.loc-gallery__rhythm-ref-hint {
  margin: 0.35rem 0 0;
  font-size: 0.72rem;
  line-height: 1.45;
  color: rgba(255, 210, 220, 0.55);
}
.loc-gallery__rhythm-ref-hint[hidden] { display: none !important; }
.loc-gallery__rhythm-viz {
  margin: 0 0 0.75rem;
  padding: 0.55rem 0.5rem 0.65rem;
  border-radius: calc(var(--radius) + 2px);
  border: 1px solid rgba(232, 160, 184, 0.22);
  background: rgba(0, 0, 0, 0.22);
}
.loc-gallery__rhythm-visual {
  position: relative;
  width: 100%;
  margin: 0 auto;
}
.loc-gallery__rhythm-photo {
  position: relative;
  width: 100%;
  aspect-ratio: 3 / 4;
  max-height: 13.5rem;
  margin: 0 auto;
  border-radius: calc(var(--radius) + 2px);
  overflow: hidden;
  background: #08080a;
  border: 1px solid rgba(255, 255, 255, 0.08);
}
.loc-gallery__rhythm-photo[hidden] { display: none !important; }
.loc-gallery__rhythm-photo-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: center;
  opacity: 0;
  transition: opacity calc(var(--gal-half-beat, 0.42s) * 0.9) ease-out;
  pointer-events: none;
}
.loc-gallery__rhythm.has-rhythm-photos.is-running.is-stroke-in .loc-gallery__rhythm-photo-img--up {
  opacity: 1;
}
.loc-gallery__rhythm.has-rhythm-photos.is-running.is-stroke-out .loc-gallery__rhythm-photo-img--down {
  opacity: 1;
}
.loc-gallery__rhythm.has-rhythm-photos.is-hold .loc-gallery__rhythm-photo-img--hold {
  opacity: 1;
  filter: brightness(0.88) saturate(0.8);
}
.loc-gallery__rhythm.has-rhythm-photos .loc-gallery__rhythm-motion--fallback {
  display: none !important;
}
.loc-gallery__rhythm-beacon-motion .loc-gallery__rhythm-photo {
  max-height: 15rem;
}
.loc-gallery__rhythm-steps {
  display: flex;
  flex-wrap: wrap;
  gap: 0.28rem;
  margin-bottom: 0.55rem;
}
.loc-gallery__rhythm-step {
  font-size: 0.68rem;
  font-weight: 600;
  padding: 0.15rem 0.45rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: var(--muted);
  opacity: 0.55;
}
.loc-gallery__rhythm-step.is-done {
  opacity: 0.4;
  border-color: rgba(168, 200, 255, 0.2);
  color: #8ba8d0;
}
.loc-gallery__rhythm-step.is-active {
  opacity: 1;
  border-color: #e8a0b8;
  color: #ffc8dc;
  box-shadow: 0 0 10px rgba(232, 160, 184, 0.25);
}
.loc-gallery__rhythm-step.is-hold-step.is-active {
  border-color: #e8c070;
  color: #ffd28a;
  box-shadow: 0 0 10px rgba(255, 210, 138, 0.2);
}
.loc-gallery__rhythm-motion,
.loc-gallery__rhythm-beacon-motion {
  position: relative;
  width: 100%;
  margin: 0 auto;
  max-width: 12.5rem;
}
.loc-gallery__rhythm-beacon-motion {
  max-width: 14rem;
  margin-bottom: 0.2rem;
}
.loc-gallery__rhythm-stroke-svg {
  display: block;
  width: 100%;
  height: auto;
  max-height: 10.5rem;
}
.loc-gallery__rhythm-beacon-motion .loc-gallery__rhythm-stroke-svg {
  max-height: 12.5rem;
}
.gal-stroke-hand {
  transform: translateY(18px);
  transform-origin: 70px 150px;
  transition: transform calc(var(--gal-half-beat, 0.42s) * 0.88) cubic-bezier(0.42, 0, 0.38, 1);
}
.gal-stroke-member {
  transition: transform calc(var(--gal-half-beat, 0.42s) * 0.88) ease-out;
  transform-origin: 92px 120px;
}
.loc-gallery__rhythm.is-running.is-stroke-in .gal-stroke-hand {
  transform: translateY(-22px) scale(1.03);
}
.loc-gallery__rhythm.is-running.is-stroke-out .gal-stroke-hand {
  transform: translateY(26px) scale(0.98);
}
.loc-gallery__rhythm.is-running.is-stroke-in .gal-stroke-member {
  transform: scaleY(1.03);
}
.loc-gallery__rhythm.is-running.is-stroke-out .gal-stroke-member {
  transform: scaleY(0.99);
}
.loc-gallery__rhythm.is-hold:not(.has-rhythm-photos) .loc-gallery__rhythm-motion--fallback,
.loc-gallery__rhythm.is-hold:not(.has-rhythm-photos) .loc-gallery__rhythm-beacon-motion .loc-gallery__rhythm-motion--fallback {
  opacity: 0.42;
  filter: saturate(0.65);
}
.loc-gallery__rhythm.is-hold .gal-stroke-hand {
  transform: translateY(4px) scale(1.01);
  transition: none;
}
.loc-gallery__rhythm.is-hold .loc-gallery__rhythm-motion-action {
  display: none;
}
.loc-gallery__rhythm-motion-action {
  margin: 0.4rem 0 0;
  text-align: center;
  font-size: 0.92rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: #f2dce4;
}
.loc-gallery__rhythm.is-stroke-in .loc-gallery__rhythm-motion-action { color: #ff9ec0; }
.loc-gallery__rhythm.is-stroke-out .loc-gallery__rhythm-motion-action { color: #a8c8ff; }
.loc-gallery__rhythm.is-hold .loc-gallery__rhythm-motion-action { color: #ffd28a; }
.loc-gallery__rhythm-hold-ui {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  margin-top: 0.35rem;
}
.loc-gallery__rhythm-hold-ui[hidden] { display: none !important; }
.loc-gallery__rhythm-hold-ring {
  --hold-pct: 0;
  position: relative;
  width: 4.25rem;
  height: 4.25rem;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background:
    conic-gradient(#ffd28a calc(var(--hold-pct) * 360deg), rgba(255, 255, 255, 0.08) 0);
  mask: radial-gradient(farthest-side, transparent 62%, #000 63%);
  -webkit-mask: radial-gradient(farthest-side, transparent 62%, #000 63%);
}
.loc-gallery__rhythm-hold-sec {
  font-size: 1.35rem;
  font-weight: 750;
  font-variant-numeric: tabular-nums;
  color: #ffd28a;
  text-shadow: 0 0 12px rgba(255, 210, 138, 0.35);
}
.loc-gallery__rhythm-hold-label {
  margin: 0;
  font-size: 0.78rem;
  font-weight: 600;
  color: #e8c070;
  letter-spacing: 0.2em;
}
.loc-gallery__rhythm-strip {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  height: 5px;
  z-index: 131;
  pointer-events: none;
  overflow: hidden;
  background: rgba(0, 0, 0, 0.35);
}
.loc-gallery__rhythm-strip::after {
  content: '';
  display: block;
  height: 100%;
  width: 35%;
  background: linear-gradient(90deg, transparent, #e8a0b8, transparent);
  opacity: 0.85;
}
.loc-gallery__rhythm.is-running.is-lb-compact:not(.is-video-playback) .loc-gallery__rhythm-strip:not([hidden])::after {
  animation: gal-rhythm-bar var(--gal-half-beat, 0.42s) ease-in-out infinite alternate;
}
.loc-gallery__rhythm.is-video-playback.is-running .loc-gallery__rhythm-strip:not([hidden])::after {
  animation: none;
  width: var(--gal-strip-pct, 50%);
  transition: width calc(var(--gal-half-beat, 0.42s) * 0.92) ease-out;
  opacity: 0.9;
}
.loc-gallery__rhythm.is-hold.is-lb-compact .loc-gallery__rhythm-strip:not([hidden])::after {
  animation: gal-rhythm-hold 2.2s ease-in-out infinite !important;
  width: 100%;
  background: linear-gradient(90deg, #e8c070, #ffd28a, #e8c070);
}
.loc-gallery__rhythm.is-hold.is-video-playback .loc-gallery__rhythm-strip:not([hidden])::after {
  animation: none !important;
  width: 100%;
  opacity: 0.85;
  background: linear-gradient(90deg, #c8a050, #e8c070, #c8a050);
}
.loc-gallery__rhythm.is-video-playback .loc-gallery__rhythm-fab-dot,
.loc-gallery__rhythm.is-video-playback .loc-gallery__rhythm-pulse-ring {
  animation: none !important;
}
.loc-gallery__rhythm-beacon-action {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 650;
  letter-spacing: 0.15em;
  color: #e8d0dc;
}
.loc-gallery__rhythm-beacon {
  position: fixed;
  left: 50%;
  bottom: 4.5rem;
  z-index: 94;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.15rem;
  padding: 0.55rem 1.25rem 0.65rem;
  border-radius: calc(var(--radius) + 6px);
  border: 1px solid rgba(232, 160, 184, 0.45);
  background: rgba(12, 10, 14, 0.88);
  pointer-events: none;
  transition: transform 0.1s ease, box-shadow 0.1s ease;
}
.loc-gallery__rhythm-beacon[hidden] { display: none !important; }
.loc-gallery__rhythm-beacon-phase {
  font-size: 1.65rem;
  font-weight: 750;
  letter-spacing: 0.2em;
  text-indent: 0.2em;
  line-height: 1.1;
}
.loc-gallery__rhythm-beacon-phase.is-squeeze { color: #ff9ec0; }
.loc-gallery__rhythm-beacon-phase.is-release { color: #a8c8ff; }
.loc-gallery__rhythm-beacon-phase.is-hold-tone {
  color: #ffd28a;
  letter-spacing: 0.35em;
}
.loc-gallery__rhythm.is-hold .loc-gallery__rhythm-fab {
  border-color: #e8c070;
  box-shadow: 0 0 12px rgba(255, 210, 138, 0.25);
}
.loc-gallery__rhythm.is-hold .loc-gallery__rhythm-fab-dot {
  animation: gal-rhythm-hold 2.2s ease-in-out infinite !important;
  background: #e8c070;
}
@keyframes gal-rhythm-hold {
  0%, 100% { opacity: 0.35; transform: scale(1); }
  50% { opacity: 1; transform: scale(1.15); }
}
.loc-gallery__rhythm.is-stroke-fast .loc-gallery__rhythm-pulse-ring {
  background: linear-gradient(90deg, transparent, #ff9ec0, transparent);
}
.loc-gallery__rhythm.is-stroke-slow .loc-gallery__rhythm-pulse-ring {
  background: linear-gradient(90deg, transparent, #a8c8ff, transparent);
}
.loc-gallery__rhythm.is-stroke-mid .loc-gallery__rhythm-pulse-ring {
  background: linear-gradient(90deg, transparent, #c8b4ff, transparent);
}
.loc-gallery__rhythm-beacon-meta {
  font-size: 0.72rem;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

body.loc-gallery--lb-open .loc-gallery__rhythm {
  z-index: 90;
}
body.loc-gallery--lb-open .loc-gallery__lightbox {
  z-index: 120;
}
body.loc-gallery--has-lb-video .loc-gallery__rhythm,
body.loc-gallery--video-playing .loc-gallery__rhythm,
body.loc-gallery--video-playing .loc-gallery__watch-toast {
  display: none !important;
}
body.loc-gallery--video-playing .loc-gallery__lightbox {
  z-index: 200;
}
body.loc-gallery--lb-open .loc-gallery__rhythm-beacon,
.loc-gallery__rhythm.is-lb-compact .loc-gallery__rhythm-beacon {
  display: none !important;
}
body.loc-gallery--has-lb-video .loc-gallery__rhythm-strip,
body.loc-gallery--video-playing .loc-gallery__rhythm-strip {
  display: none !important;
}

.loc-gallery__lb-stage video {
  will-change: auto;
}
.loc-gallery__lb-status {
  min-height: 1.15rem;
}

@media (prefers-reduced-motion: reduce) {
  .loc-gallery__pulse { animation: none; }
  .loc-gallery__rhythm.is-running .loc-gallery__rhythm-fab-dot,
  .loc-gallery__rhythm.is-running .loc-gallery__rhythm-pulse-ring { animation: none; }
  .gal-stroke-hand,
  .gal-stroke-member { transition: none !important; }
  .loc-gallery__rhythm.is-running.is-lb-compact .loc-gallery__rhythm-strip:not([hidden])::after {
    animation: none;
  }
}
`;
