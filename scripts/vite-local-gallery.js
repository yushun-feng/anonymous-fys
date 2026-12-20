import { createReadStream, existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, isAbsolute, join, normalize, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
import {
  classifyGalleryFetchUrl,
  fetchGalleryVideo,
  resolveFetchOutDir,
} from './local-gallery-fetch.js';
import {
  ensureVideoPoster,
  getCachedPosterPath,
  isPosterCacheName,
} from './local-gallery-poster.js';
import {
  getCachedCompatPath,
  kickCompatVideo,
  sniffVideoCodec,
} from './local-gallery-compat.js';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const REPO_ROOT = resolve(__dirname, '..');
const DEFAULT_GALLERY_ROOT = resolve(REPO_ROOT, 'private', 'gallery');
const LOCAL_PREFIX = '/__local/gallery';
/** Optional gitignored one-line path override (same idea as GALLERY_ROOT). */
const LOCAL_ROOT_FILE = resolve(REPO_ROOT, '.gallery-root.local');

const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.heic', '.avif']);
const VIDEO_EXT = new Set(['.mp4', '.webm', '.mov', '.mkv', '.m4v', '.ogv']);

const MIME = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.heic': 'image/heic',
  '.avif': 'image/avif',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.mkv': 'video/x-matroska',
  '.m4v': 'video/x-m4v',
  '.ogv': 'video/ogg',
  '.json': 'application/json; charset=utf-8',
};

/**
 * Dev-only middleware + production build guard for local private gallery media.
 * Never copies private / external media into `dist`; refuses emit if paths leak.
 * Media roots (private/gallery or GALLERY_ROOT e.g. D:\\视频) are never bundled.
 */
export function localGalleryPlugin() {
  return {
    name: 'local-gallery',
    apply: undefined, // both serve + build (guard on build)
    configureServer(server) {
      const envDir = server.config.envDir || REPO_ROOT;
      const mode = server.config.mode;
      const bootRoot = resolveGalleryRoot(envDir, mode);
      logRootOnce(bootRoot, resolveAlbumLayout(bootRoot));
      attachGalleryFolderWatch(server, () => resolveGalleryRoot(envDir, mode));

      server.middlewares.use((req, res, next) => {
        const rawUrl = req.url || '';
        // Strip query (?import etc.) before prefix check — browsers may append cache busters.
        const pathOnly = rawUrl.split('?', 1)[0];
        if (!pathOnly.startsWith(LOCAL_PREFIX)) {
          next();
          return;
        }

        let subPath = '';
        try {
          const url = new URL(pathOnly, 'http://local.dev');
          subPath = safeDecodeURIComponent(url.pathname.slice(LOCAL_PREFIX.length)).replace(
            /^\/+/,
            '',
          );
        } catch {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'text/plain; charset=utf-8');
          res.end('Bad URL');
          return;
        }
        // Re-resolve each request so newly downloaded album folders appear.
        const root = resolveGalleryRoot(envDir, mode);
        const layout = resolveAlbumLayout(root);

        if (subPath === 'fetch' || subPath === 'fetch/') {
          void handleFetch(req, res, layout);
          return;
        }

        if (subPath === 'events' || subPath === 'events/') {
          handleGalleryEvents(req, res);
          return;
        }

        if (!subPath || subPath === 'index.json') {
          const payload = getCachedGalleryJson(layout.root, '__index__', () => buildIndex(layout));
          sendJson(res, payload);
          return;
        }

        if (subPath === 'rhythm/index.json' || subPath === 'rhythm/index.json/') {
          const payload = getCachedGalleryJson(layout.root, '__rhythm__', () => buildRhythmIndex(layout.root));
          sendJson(res, payload);
          return;
        }

        const rhythmFileMatch = /^rhythm\/([^/]+)$/i.exec(subPath);
        if (rhythmFileMatch) {
          const rhythmDir = join(layout.root, 'rhythm');
          if (!existsSync(rhythmDir)) {
            res.statusCode = 404;
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            res.end('Not found');
            return;
          }
          const filePath = safeResolveUnder(rhythmDir, rhythmFileMatch[1]);
          if (!filePath || !existsSync(filePath) || !statSync(filePath).isFile()) {
            res.statusCode = 404;
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            res.end('Not found');
            return;
          }
          streamFile(req, res, filePath, { cacheControl: 'no-store' });
          return;
        }

        // Synthetic per-album listing: /__local/gallery/albums/<id>/index.json
        const albumIndexMatch = /^albums\/([^/]+)\/index\.json$/i.exec(subPath);
        if (albumIndexMatch) {
          const albumId = albumIndexMatch[1];
          const albumDir = resolveAlbumDir(layout, albumId);
          if (!albumDir || !existsSync(albumDir) || !statSync(albumDir).isDirectory()) {
            res.statusCode = 404;
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            res.end('Not found');
            return;
          }
          const items = getCachedGalleryJson(layout.root, `album:${albumId}`, () =>
            listMedia(albumDir, albumId),
          );
          sendJson(res, {
            id: albumId,
            items,
            // Backward-compatible name list (images + videos).
            images: items.map((it) => it.name),
          });
          return;
        }

        // Lazy poster JPEG: /__local/gallery/albums/<id>/poster/<videofile>
        const posterMatch = /^albums\/([^/]+)\/poster\/(.+)$/i.exec(subPath);
        if (posterMatch) {
          void handlePoster(req, res, layout, posterMatch[1], posterMatch[2]);
          return;
        }

        // HEVC / Hi10P → cached H.264: /__local/gallery/albums/<id>/compat/<videofile>
        const compatMatch = /^albums\/([^/]+)\/compat\/(.+)$/i.exec(subPath);
        if (compatMatch) {
          handleCompat(req, res, layout, compatMatch[1], compatMatch[2], rawUrl);
          return;
        }

        // Media file: /__local/gallery/albums/<id>/<file>
        const albumFileMatch = /^albums\/([^/]+)\/(.+)$/i.exec(subPath);
        if (albumFileMatch) {
          const albumId = albumFileMatch[1];
          const fileRel = albumFileMatch[2];
          // Do not serve cache internals as album media via this path.
          if (fileRel.split(/[/\\]/).some((p) => isPosterCacheName(p) || p === '.gallery-cache')) {
            res.statusCode = 404;
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            res.end('Not found');
            return;
          }
          const albumDir = resolveAlbumDir(layout, albumId);
          if (!albumDir) {
            res.statusCode = 404;
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            res.end('Not found');
            return;
          }
          const filePath = safeResolveUnder(albumDir, fileRel);
          if (!filePath || !existsSync(filePath) || !statSync(filePath).isFile()) {
            res.statusCode = 404;
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            res.end('Not found');
            return;
          }
          streamFile(req, res, filePath);
          return;
        }

        res.statusCode = 404;
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.end('Not found');
      });
    },
    generateBundle(_options, bundle) {
      for (const fileName of Object.keys(bundle)) {
        if (isPrivateLeakPath(fileName)) {
          throw new Error(
            `[local-gallery] Refusing to emit private path into production bundle: ${fileName}`,
          );
        }
      }
    },
    writeBundle(options) {
      const outDir = options.dir ? resolve(options.dir) : resolve(REPO_ROOT, 'dist');
      assertNoPrivateInDist(outDir);
    },
  };
}

/**
 * Resolve media root: GALLERY_ROOT env → .gallery-root.local → private/gallery.
 * Intended Windows path for this machine: D:\\视频
 * @param {string} envDir
 * @param {string} mode
 */
function resolveGalleryRoot(envDir, mode) {
  const fromShell = (process.env.GALLERY_ROOT || '').trim();
  if (fromShell) return resolve(normalizeRootInput(fromShell));

  const env = loadEnv(mode || 'development', envDir || REPO_ROOT, '');
  const fromDotenv = (env.GALLERY_ROOT || '').trim();
  if (fromDotenv) return resolve(normalizeRootInput(fromDotenv));

  if (existsSync(LOCAL_ROOT_FILE)) {
    const line = readFileSync(LOCAL_ROOT_FILE, 'utf8')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l && !l.startsWith('#'));
    if (line) return resolve(normalizeRootInput(line));
  }

  return DEFAULT_GALLERY_ROOT;
}

/**
 * Windows .env tip: prefer D:/视频 — quoted "D:\\视频" can mangle \\v as an escape.
 * @param {string} raw
 */
function normalizeRootInput(raw) {
  return raw.trim().replace(/^["']|["']$/g, '');
}

/**
 * Album layout:
 * - Prefer `<root>/albums/<album>/` when that folder exists (repo scaffold).
 * - Else each immediate subdirectory is an album (typical for D:\\视频).
 * - Flat media files at root become a synthetic album named after the folder (or "root").
 * @param {string} root
 */
function resolveAlbumLayout(root) {
  const albumsNested = resolve(root, 'albums');
  if (existsSync(albumsNested) && statSync(albumsNested).isDirectory()) {
    return { root, albumsParent: albumsNested, mode: /** @type {const} */ ('nested-albums') };
  }
  return { root, albumsParent: root, mode: /** @type {const} */ ('direct') };
}

/**
 * @param {{ root: string, albumsParent: string, mode: 'nested-albums' | 'direct' }} layout
 * @param {string} albumId
 */
function resolveAlbumDir(layout, albumId) {
  if (layout.mode === 'direct' && albumId === '__root__') {
    return layout.root;
  }
  return safeResolveUnder(layout.albumsParent, albumId);
}

let didLogRoot = false;
/**
 * @param {string} root
 * @param {{ mode: string, albumsParent: string }} layout
 */
function logRootOnce(root, layout) {
  if (didLogRoot) return;
  didLogRoot = true;
  const exists = existsSync(root);
  console.info(
    `[local-gallery] media root: ${root} (${exists ? 'found' : 'missing'}) · layout=${layout.mode}`,
  );
}

/** @param {string} outDir */
function assertNoPrivateInDist(outDir) {
  if (!existsSync(outDir)) return;
  /** @type {string[]} */
  const leaked = [];
  walk(outDir, (abs) => {
    const rel = relative(outDir, abs).split(sep).join('/');
    if (isPrivateLeakPath(rel)) leaked.push(rel);
  });
  if (leaked.length) {
    throw new Error(
      `[local-gallery] Private assets leaked into dist:\n${leaked.map((p) => `  - ${p}`).join('\n')}`,
    );
  }
}

/** @param {string} relPath */
function isPrivateLeakPath(relPath) {
  const n = relPath.replace(/\\/g, '/').toLowerCase();
  return (
    n.includes('private/gallery') ||
    n.includes('__local/gallery') ||
    /(^|\/)private(\/|$)/.test(n)
  );
}

/**
 * @param {{ root: string, albumsParent: string, mode: 'nested-albums' | 'direct' }} layout
 */
function buildIndex(layout) {
  /** @type {{ root: string, albums: { id: string, title: string, count: number, cover: string | null, coverKind: 'image' | 'video' | null }[] }} */
  const payload = { root: layout.root, albums: [] };
  if (!existsSync(layout.albumsParent)) return payload;

  /** @type {{ id: string, title: string, dir: string }[]} */
  const albumSpecs = [];

  if (layout.mode === 'direct') {
    const rootItems = listMedia(layout.root, undefined, { recursive: false });
    if (rootItems.length) {
      albumSpecs.push({
        id: '__root__',
        title: folderDisplayName(layout.root) || '全部',
        dir: layout.root,
      });
    }
  }

  const dirs = readdirSync(layout.albumsParent, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('.') && !isPosterCacheName(d.name))
    .map((d) => d.name)
    .sort((a, b) => a.localeCompare(b, 'en'));

  for (const id of dirs) {
    albumSpecs.push({ id, title: id, dir: join(layout.albumsParent, id) });
  }

  for (const spec of albumSpecs) {
    const items = listMedia(spec.dir, spec.id, {
      recursive: spec.id !== '__root__',
    });
    const coverItem = pickCover(items);
    payload.albums.push({
      id: spec.id,
      title: spec.title,
      count: items.length,
      cover: coverItem
        ? coverItem.kind === 'video' && coverItem.poster
          ? coverItem.poster
          : `${LOCAL_PREFIX}/albums/${encodeURIComponent(spec.id)}/${encodeURIComponent(coverItem.name)}`
        : null,
      coverKind: coverItem ? coverItem.kind : null,
    });
  }
  return payload;
}

/** @param {string} absPath */
function folderDisplayName(absPath) {
  const parts = absPath.replace(/[\\/]+$/, '').split(/[\\/]/);
  return parts[parts.length - 1] || '';
}

/**
 * @param {{ name: string, kind: 'image' | 'video', poster?: string | null }[]} items
 */
function pickCover(items) {
  return items.find((it) => it.kind === 'image') || items[0] || null;
}

/**
 * List image/video files under `dir`. With `recursive`, includes nested subfolders (paths use `/` in API).
 * @param {string} dir
 * @param {string} [albumId]
 * @param {{ recursive?: boolean }} [opts]
 */
function listMedia(dir, albumId, opts = {}) {
  if (!existsSync(dir)) return [];
  const recursive = opts.recursive !== false;
  /** @type {{ name: string, kind: 'image' | 'video', poster?: string | null }[]} */
  const items = [];

  /** @param {string} currentDir @param {string} relPrefix */
  const walk = (currentDir, relPrefix) => {
    let entries;
    try {
      entries = readdirSync(currentDir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const ent of entries) {
      if (ent.name.startsWith('.') || isPosterCacheName(ent.name)) continue;
      const abs = join(currentDir, ent.name);
      const rel = relPrefix ? `${relPrefix}/${ent.name}` : ent.name;
      if (ent.isDirectory()) {
        if (!recursive || ent.name === CACHE_DIR_NAME) continue;
        walk(abs, rel);
        continue;
      }
      if (!ent.isFile()) continue;
      const ext = extname(ent.name).toLowerCase();
      if (IMAGE_EXT.has(ext)) items.push({ name: rel, kind: 'image' });
      else if (VIDEO_EXT.has(ext)) {
        /** @type {{ name: string, kind: 'image' | 'video', poster?: string | null }} */
        const item = { name: rel, kind: 'video' };
        if (albumId) {
          item.poster = `${LOCAL_PREFIX}/albums/${encodeURIComponent(albumId)}/poster/${encodeURIComponent(rel)}`;
        }
        items.push(item);
      }
    }
  };

  walk(dir, '');
  return items.sort((a, b) => a.name.localeCompare(b.name, 'en'));
}

/** Matches local-gallery-poster cache folder name; skipped when recursing albums. */
const CACHE_DIR_NAME = '.gallery-cache';

const RHYTHM_SLOT_ALIASES = {
  up: new Set(['up', 'stroke-up', 'shang', '上', 'upstroke', 'in', 'jin', '进']),
  down: new Set(['down', 'stroke-down', 'xia', '下', 'downstroke', 'out', 'chu', '出']),
  hold: new Set(['hold', 'stop', '停', 'pause', 'holdstroke', 'edge']),
};

/**
 * @param {string} galleryRoot GALLERY_ROOT
 * @returns {{ mode: 'photo' | 'svg', up: string | null, down: string | null, hold: string | null, hint: string }}
 */
function buildRhythmIndex(galleryRoot) {
  const rhythmDir = join(galleryRoot, 'rhythm');
  const emptyHint = '在媒体根创建 rhythm/，放 up.* 与 down.*（撸上/撸下实拍），或写 manifest.json';
  if (!existsSync(rhythmDir) || !statSync(rhythmDir).isDirectory()) {
    return { mode: 'svg', up: null, down: null, hold: null, hint: emptyHint };
  }

  const manifestPath = join(rhythmDir, 'manifest.json');
  if (existsSync(manifestPath)) {
    try {
      const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
      const up = rhythmManifestUrl(galleryRoot, manifest.up);
      const down = rhythmManifestUrl(galleryRoot, manifest.down);
      const hold = rhythmManifestUrl(galleryRoot, manifest.hold) || down;
      if (up && down) {
        return {
          mode: 'photo',
          up,
          down,
          hold,
          hint: 'rhythm/manifest.json',
        };
      }
    } catch {
      /* fall through to filename scan */
    }
  }

  /** @type {Record<'up' | 'down' | 'hold', string | null>} */
  const found = { up: null, down: null, hold: null };
  let names;
  try {
    names = readdirSync(rhythmDir);
  } catch {
    return { mode: 'svg', up: null, down: null, hold: null, hint: emptyHint };
  }
  for (const name of names) {
    const ext = extname(name).toLowerCase();
    if (!IMAGE_EXT.has(ext)) continue;
    const base = name.slice(0, -ext.length).toLowerCase();
    for (const slot of /** @type {const} */ (['up', 'down', 'hold'])) {
      if (RHYTHM_SLOT_ALIASES[slot].has(base) && !found[slot]) {
        found[slot] = `${LOCAL_PREFIX}/rhythm/${encodeURIComponent(name)}`;
      }
    }
  }
  if (found.up && found.down) {
    return {
      mode: 'photo',
      up: found.up,
      down: found.down,
      hold: found.hold || found.down,
      hint: 'rhythm/ 实拍图',
    };
  }
  return { mode: 'svg', up: found.up, down: found.down, hold: found.hold, hint: emptyHint };
}

/**
 * @param {string} galleryRoot
 * @param {unknown} value
 * @returns {string | null}
 */
function rhythmManifestUrl(galleryRoot, value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const v = value.trim().replace(/\\/g, '/');
  if (v.startsWith('http://') || v.startsWith('https://') || v.startsWith(LOCAL_PREFIX)) return v;
  if (v.startsWith('albums/')) {
    const rest = v.slice('albums/'.length);
    const slash = rest.indexOf('/');
    if (slash <= 0) return null;
    const albumId = rest.slice(0, slash);
    const fileRel = rest.slice(slash + 1);
    const albumDir = join(galleryRoot, 'albums', albumId);
    if (!existsSync(albumDir)) {
      const altDir = join(galleryRoot, albumId);
      if (existsSync(altDir)) {
        return `${LOCAL_PREFIX}/albums/${encodeURIComponent(albumId)}/${fileRel
          .split('/')
          .map((p) => encodeURIComponent(p))
          .join('/')}`;
      }
    }
    return `${LOCAL_PREFIX}/albums/${encodeURIComponent(albumId)}/${fileRel
      .split('/')
      .map((p) => encodeURIComponent(p))
      .join('/')}`;
  }
  return `${LOCAL_PREFIX}/rhythm/${encodeURIComponent(v)}`;
}

/** Dev middleware JSON cache — avoids re-walking huge folders on every thumb/index request. */
/** @type {Map<string, { at: number, payload: unknown }>} */
const galleryJsonCache = new Map();
const GALLERY_JSON_CACHE_MS = 5000;

function galleryCacheKey(root, id) {
  return `${root}\0${id}`;
}

/** @template T @param {string} root @param {string} id @param {() => T} build @returns {T} */
function getCachedGalleryJson(root, id, build) {
  const key = galleryCacheKey(root, id);
  const hit = galleryJsonCache.get(key);
  const now = Date.now();
  if (hit && now - hit.at < GALLERY_JSON_CACHE_MS) return /** @type {T} */ (hit.payload);
  const payload = build();
  galleryJsonCache.set(key, { at: now, payload });
  return payload;
}

function bustGalleryJsonCache() {
  galleryJsonCache.clear();
}

/** @type {Set<import('http').ServerResponse>} */
const gallerySseClients = new Set();
/** @type {ReturnType<typeof setTimeout> | null} */
let galleryNotifyTimer = null;

function scheduleGalleryFolderNotify() {
  if (galleryNotifyTimer) clearTimeout(galleryNotifyTimer);
  galleryNotifyTimer = setTimeout(() => {
    galleryNotifyTimer = null;
    bustGalleryJsonCache();
    broadcastGallerySse({ type: 'change', at: Date.now() });
  }, 450);
}

/**
 * @param {import('http').IncomingMessage} req
 * @param {import('http').ServerResponse} res
 */
function handleGalleryEvents(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Use GET');
    return;
  }
  if (req.method === 'HEAD') {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.end();
    return;
  }
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-store, no-transform',
    Connection: 'keep-alive',
  });
  res.write(': gallery-watch\n\n');
  gallerySseClients.add(res);
  const drop = () => {
    gallerySseClients.delete(res);
  };
  req.on('close', drop);
  res.on('close', drop);
}

/** @param {Record<string, unknown>} payload */
function broadcastGallerySse(payload) {
  const line = `data: ${JSON.stringify(payload)}\n\n`;
  for (const client of gallerySseClients) {
    try {
      client.write(line);
    } catch {
      gallerySseClients.delete(client);
    }
  }
}

/** @param {string} absPath */
function shouldIgnoreGalleryWatchPath(absPath) {
  const rel = absPath.replace(/\\/g, '/');
  if (rel.includes(`/${CACHE_DIR_NAME}/`) || rel.endsWith(`/${CACHE_DIR_NAME}`)) return true;
  if (isPosterCacheName(rel.split('/').pop() || '')) return true;
  const base = rel.split('/').pop() || '';
  if (base.startsWith('.')) return true;
  return false;
}

/**
 * Watch GALLERY_ROOT via Vite's chokidar instance (recursive on supported platforms).
 * @param {import('vite').ViteDevServer} server
 * @param {() => string} resolveRoot
 */
function attachGalleryFolderWatch(server, resolveRoot) {
  let watchedRoot = '';
  /** @type {((event: string, file: string) => void) | null} */
  let watchHandler = null;

  const attach = (root) => {
    if (!root || !existsSync(root)) return;
    const normalized = resolve(root);
    if (normalized === watchedRoot) return;
    if (watchedRoot) {
      try {
        server.watcher.unwatch(watchedRoot);
      } catch {
        /* ignore */
      }
      if (watchHandler) server.watcher.off('all', watchHandler);
    }
    watchedRoot = normalized;
    try {
      server.watcher.add(watchedRoot);
    } catch (err) {
      console.warn(`[local-gallery] could not watch media root: ${watchedRoot}`, err);
      watchedRoot = '';
      return;
    }
    watchHandler = (event, file) => {
      const abs = resolve(file);
      const rel = relative(watchedRoot, abs);
      if (rel.startsWith('..') || isAbsolute(rel)) return;
      if (shouldIgnoreGalleryWatchPath(abs)) return;
      if (event !== 'add' && event !== 'unlink' && event !== 'change') return;
      scheduleGalleryFolderNotify();
    };
    server.watcher.on('all', watchHandler);
    console.info(`[local-gallery] folder watch: ${watchedRoot}`);
  };

  attach(resolveRoot());
}

/**
 * Serve cached JPEG poster immediately; never block HTTP on ffmpeg.
 * Cache miss → 204 + background generate so video Range requests keep connections free
 * (otherwise many slow posters starve playback and the lightbox spins forever).
 * @param {import('http').IncomingMessage} req
 * @param {import('http').ServerResponse} res
 * @param {{ root: string, albumsParent: string, mode: string }} layout
 * @param {string} albumId
 * @param {string} videoName
 */
function handlePoster(req, res, layout, albumId, videoName) {
  const albumDir = resolveAlbumDir(layout, albumId);
  if (!albumDir) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Not found');
    return;
  }
  const videoPath = safeResolveUnder(albumDir, videoName);
  if (!videoPath || !existsSync(videoPath) || !statSync(videoPath).isFile()) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Not found');
    return;
  }
  const ext = extname(videoPath).toLowerCase();
  if (!VIDEO_EXT.has(ext)) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Not a video');
    return;
  }

  const cached = getCachedPosterPath(videoPath);
  if (cached) {
    streamFile(req, res, cached, { cacheControl: 'private, max-age=86400' });
    return;
  }

  // Kick off ffmpeg in the background; do not await.
  void ensureVideoPoster(videoPath).catch(() => {});
  res.statusCode = 204;
  res.setHeader('Cache-Control', 'no-store');
  res.end();
}

/**
 * Probe or stream a browser-playable rendition.
 * `?probe=1` is JSON status. `?force=1` transcodes even when the source looks like AVC.
 * @param {import('http').IncomingMessage} req
 * @param {import('http').ServerResponse} res
 * @param {{ root: string, albumsParent: string, mode: string }} layout
 * @param {string} albumId
 * @param {string} videoName
 * @param {string} rawUrl
 */
function handleCompat(req, res, layout, albumId, videoName, rawUrl) {
  const videoPath = resolveAlbumVideo(layout, albumId, videoName);
  if (!videoPath) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Not found');
    return;
  }

  const query = rawUrl.split('?', 2)[1] || '';
  const params = new URLSearchParams(query);
  const probe = params.has('probe');
  const force = params.has('force');
  const info = sniffVideoCodec(videoPath);
  const cached = getCachedCompatPath(videoPath);
  const needsTranscode = force || !info.browser;

  if (!needsTranscode) {
    if (probe) {
      sendJson(res, {
        codec: info.codec,
        browser: true,
        ready: true,
        direct: true,
        percent: 100,
        error: null,
      });
      return;
    }
    streamFile(req, res, videoPath);
    return;
  }

  if (cached) {
    if (probe) {
      sendJson(res, {
        codec: info.codec,
        browser: info.browser,
        ready: true,
        direct: false,
        percent: 100,
        error: null,
      });
      return;
    }
    streamFile(req, res, cached, { cacheControl: 'private, max-age=86400' });
    return;
  }

  const job = kickCompatVideo(videoPath, { restart: force });
  if (probe || (req.method || 'GET').toUpperCase() === 'GET') {
    sendJson(
      res,
      {
        codec: info.codec,
        browser: false,
        ready: false,
        direct: false,
        percent: job.percent,
        error: job.error,
      },
      job.error ? 500 : 202,
    );
  }
}

/**
 * @param {{ root: string, albumsParent: string, mode: string }} layout
 * @param {string} albumId
 * @param {string} videoName
 * @returns {string | null}
 */
function resolveAlbumVideo(layout, albumId, videoName) {
  const albumDir = resolveAlbumDir(layout, albumId);
  if (!albumDir) return null;
  const videoPath = safeResolveUnder(albumDir, videoName);
  if (!videoPath || !existsSync(videoPath) || !statSync(videoPath).isFile()) return null;
  const ext = extname(videoPath).toLowerCase();
  if (!VIDEO_EXT.has(ext)) return null;
  if (videoName.split(/[/\\]/).some((p) => isPosterCacheName(p) || p === '.gallery-cache')) {
    return null;
  }
  return videoPath;
}

/** @param {string} s */
function safeDecodeURIComponent(s) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

/**
 * Resolve subPath under root without path traversal (Windows-safe via path.relative).
 * @param {string} root
 * @param {string} subPath
 */
function safeResolveUnder(root, subPath) {
  const cleaned = normalize(subPath).replace(/^(\.\.(\/|\\|$))+/, '');
  const abs = resolve(root, cleaned);
  const rel = relative(root, abs);
  if (rel.startsWith('..') || isAbsolute(rel)) return null;
  return abs;
}

/** Max bytes for an open-ended Range on non-video assets only. */
const OPEN_RANGE_CHUNK = 4 * 1024 * 1024;
const STREAM_READ_HIGH_WATER = 512 * 1024;
const VIDEO_STREAM_HIGH_WATER = 1024 * 1024;
/**
 * Stream a local file; supports Range for video seeking. Handles HEAD, abort, errors.
 * @param {import('http').IncomingMessage} req
 * @param {import('http').ServerResponse} res
 * @param {string} filePath
 * @param {{ cacheControl?: string }} [opts]
 */
function streamFile(req, res, filePath, opts = {}) {
  const ext = extname(filePath).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  let size;
  try {
    size = statSync(filePath).size;
  } catch {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Not found');
    return;
  }

  res.setHeader('Accept-Ranges', 'bytes');
  const defaultCache = VIDEO_EXT.has(ext) ? 'private, max-age=3600' : 'no-store';
  res.setHeader('Cache-Control', opts.cacheControl || defaultCache);
  res.setHeader('Content-Type', type);
  // Help Chromium treat local mp4 as seekable media.
  res.setHeader('Content-Disposition', 'inline');

  const method = (req.method || 'GET').toUpperCase();
  if (method === 'HEAD') {
    res.statusCode = 200;
    res.setHeader('Content-Length', String(size));
    res.end();
    return;
  }

  let start = 0;
  let end = size - 1;
  let status = 200;
  const range = req.headers.range;
  if (range && size > 0) {
    // Take first range only (ignore multipart).
    const first = String(range).split(',', 1)[0].trim();
    const m = /^bytes=(\d*)-(\d*)$/i.exec(first);
    if (!m) {
      res.statusCode = 416;
      res.setHeader('Content-Range', `bytes */${size}`);
      res.end();
      return;
    }
    if (m[1] === '') {
      // Suffix range `bytes=-N` means the last N bytes (browsers use it to read trailing moov).
      const suffix = Number(m[2]);
      if (!Number.isFinite(suffix) || suffix <= 0) {
        res.statusCode = 416;
        res.setHeader('Content-Range', `bytes */${size}`);
        res.end();
        return;
      }
      start = Math.max(0, size - suffix);
      end = size - 1;
    } else {
      start = Number(m[1]);
      end = m[2] === '' ? size - 1 : Number(m[2]);
    }
    // Video: never chop open-ended Range — chunked 206 responses cause visible stutter in dev.
    if (m[2] === '' && !VIDEO_EXT.has(ext) && end - start + 1 > OPEN_RANGE_CHUNK) {
      end = start + OPEN_RANGE_CHUNK - 1;
    }
    if (Number.isNaN(start) || Number.isNaN(end) || start < 0 || end < start || start >= size) {
      res.statusCode = 416;
      res.setHeader('Content-Range', `bytes */${size}`);
      res.end();
      return;
    }
    end = Math.min(end, size - 1);
    status = 206;
    res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
  }

  const chunkSize = end - start + 1;
  res.statusCode = status;
  res.setHeader('Content-Length', String(chunkSize));

  if (chunkSize <= 0) {
    res.end();
    return;
  }

  const stream = createReadStream(filePath, {
    start,
    end,
    highWaterMark: VIDEO_EXT.has(ext) ? VIDEO_STREAM_HIGH_WATER : STREAM_READ_HIGH_WATER,
  });
  const onClose = () => {
    stream.destroy();
  };
  req.on('close', onClose);
  stream.on('error', () => {
    req.off('close', onClose);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.end('Read error');
    } else {
      res.destroy();
    }
  });
  stream.on('end', () => {
    req.off('close', onClose);
  });
  stream.pipe(res);
}

/**
 * @param {import('http').ServerResponse} res
 * @param {unknown} data
 * @param {number} [status]
 */
function sendJson(res, data, status = 200) {
  res.statusCode = status;
  res.setHeader('Content-Type', MIME['.json']);
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data, null, 2));
}

/**
 * POST /__local/gallery/fetch  { "url": "https://..." }
 * Downloads via yt-dlp into GALLERY_ROOT/twitter|douyin (never into the git tree on purpose
 * when GALLERY_ROOT points outside the repo, e.g. D:\\视频).
 * @param {import('http').IncomingMessage} req
 * @param {import('http').ServerResponse} res
 * @param {{ root: string, albumsParent: string, mode: string }} layout
 */
async function handleFetch(req, res, layout) {
  if (req.method === 'GET' || req.method === 'HEAD') {
    sendJson(res, {
      ok: true,
      hint: 'POST JSON { "url": "<twitter|douyin link>" }. Needs yt-dlp on PATH.',
      root: layout.root,
    });
    return;
  }
  if (req.method !== 'POST') {
    sendJson(res, { ok: false, error: 'Use POST' }, 405);
    return;
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    sendJson(res, { ok: false, error: 'Invalid JSON body' }, 400);
    return;
  }

  const classified = classifyGalleryFetchUrl(body?.url);
  if (!classified.ok) {
    sendJson(res, { ok: false, error: classified.error }, 400);
    return;
  }

  const outDir = resolveFetchOutDir(layout, classified.source);
  console.info(`[local-gallery] fetch ${classified.source} → ${outDir}`);
  const result = await fetchGalleryVideo({
    url: classified.url,
    source: classified.source,
    outDir,
  });
  if (!result.ok) {
    sendJson(res, result, 502);
    return;
  }
  bustGalleryJsonCache();
  scheduleGalleryFolderNotify();
  sendJson(res, result);
}

/**
 * @param {import('http').IncomingMessage} req
 */
function readJsonBody(req) {
  return new Promise((resolvePromise, reject) => {
    /** @type {Buffer[]} */
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > 64 * 1024) {
        reject(new Error('body too large'));
        req.destroy();
        return;
      }
      chunks.push(Buffer.from(c));
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8') || '{}';
        resolvePromise(JSON.parse(raw));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

/**
 * @param {string} dir
 * @param {(abs: string) => void} visitFile
 */
function walk(dir, visitFile) {
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const abs = join(dir, ent.name);
    if (ent.isDirectory()) walk(abs, visitFile);
    else visitFile(abs);
  }
}
