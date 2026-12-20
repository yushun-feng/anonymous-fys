import { seriesFromPath, chapterOrderFrom, compareNotes } from './note-sort.js';
import csappManifest from '../notes/cpp/csapp-zh/manifest-notes.json';
import archManifest from '../notes/architecture/awesome-architecture/manifest-notes.json';

const eagerModules = import.meta.glob(
  [
    '../notes/**/*.md',
    '!../notes/cpp/csapp-zh/content/**',
    '!../notes/architecture/awesome-architecture/content/**',
  ],
  { query: '?raw', import: 'default', eager: true },
);

const lazyCsappModules = import.meta.glob('../notes/cpp/csapp-zh/content/**/*.md', {
  query: '?raw',
  import: 'default',
});

const lazyArchModules = import.meta.glob('../notes/architecture/awesome-architecture/content/**/*.md', {
  query: '?raw',
  import: 'default',
});

/** 本机 private 中文整理；目录被 gitignore，仅你本地有文件时才会被 Vite 打到 bundle。 */
const privateMsZhModules = import.meta.glob('../private/making-software/zh/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** @type {Map<string, string>} */
const lazyBodyCache = new Map();

const EXTERNAL_MANIFESTS = [...csappManifest, ...archManifest];

/**
 * @param {string} raw
 * @returns {{ meta: Record<string, unknown>, body: string }}
 */
export function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    return { meta: {}, body: raw };
  }

  const yaml = match[1];
  const body = match[2];
  /** @type {Record<string, unknown>} */
  const meta = {};

  for (const line of yaml.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const colon = trimmed.indexOf(':');
    if (colon === -1) continue;
    const key = trimmed.slice(0, colon).trim();
    let value = trimmed.slice(colon + 1).trim();

    if (value === 'true') {
      meta[key] = true;
    } else if (value === 'false') {
      meta[key] = false;
    } else if (value.startsWith('[') && value.endsWith(']')) {
      meta[key] = value
        .slice(1, -1)
        .split(',')
        .map((s) => s.trim().replace(/^["']|["']$/g, ''))
        .filter(Boolean);
    } else {
      meta[key] = value.replace(/^["']|["']$/g, '');
    }
  }

  return { meta, body };
}

/**
 * @typedef {{
 *   id: string,
 *   path: string,
 *   title: string,
 *   tags: string[],
 *   topic: string,
 *   updated: string,
 *   order: number,
 *   series: string,
 *   source: string,
 *   sourceUrl: string,
 *   issue: string,
 *   body: string,
 *   listed?: boolean,
 *   kind?: string,
 *   slug?: string,
 *   collection?: string,
 *   section?: string,
 * }} Note
 */

export { seriesFromPath, chapterOrderFrom, compareNotes };

/** @param {Record<string, unknown>} row */
function manifestRowToNote(row) {
  const path = String(row.path || '');
  const id = String(row.id || path.replace(/\.md$/i, ''));
  return {
    id,
    path,
    title: String(row.title ?? id),
    tags: Array.isArray(row.tags) ? row.tags.map(String) : [],
    topic: String(row.topic ?? 'cpp'),
    updated: String(row.updated ?? ''),
    order: Number(row.order ?? 1000),
    series: String(row.series ?? 'csapp-zh'),
    source: String(row.source ?? ''),
    sourceUrl: String(row.sourceUrl ?? ''),
    issue: String(row.issue ?? ''),
    body: '',
    listed: row.listed !== false,
    kind: row.kind ? String(row.kind) : '',
    slug: row.slug ? String(row.slug) : '',
    collection: row.collection ? String(row.collection) : '',
    section: row.section ? String(row.section) : row.collection ? String(row.collection) : '',
  };
}

/** @returns {Note[]} */
export function loadNotes() {
  /** @type {Note[]} */
  const notes = [];
  const ids = new Set();

  for (const [modulePath, raw] of Object.entries(eagerModules)) {
    if (modulePath.endsWith('/CONVENTIONS.md')) continue;

    const { meta, body } = parseFrontmatter(/** @type {string} */ (raw));
    const relative = modulePath.replace(/^\.\.\/notes\//, '');
    const id = relative.replace(/\.md$/, '');
    const series = seriesFromPath(relative);

    notes.push({
      id,
      path: relative,
      title: String(meta.title ?? id),
      tags: Array.isArray(meta.tags) ? meta.tags.map(String) : [],
      topic: String(meta.topic ?? relative.split('/')[0] ?? 'misc'),
      updated: String(meta.updated ?? ''),
      order: chapterOrderFrom(relative, meta),
      series,
      source: String(meta.source ?? ''),
      sourceUrl: String(meta.sourceUrl ?? ''),
      issue: String(meta.issue ?? ''),
      body,
      listed: meta.listed !== false,
      kind: meta.kind ? String(meta.kind) : '',
      collection: meta.collection ? String(meta.collection) : '',
      section: meta.section ? String(meta.section) : meta.collection ? String(meta.collection) : '',
    });
    ids.add(id);
  }

  for (const row of EXTERNAL_MANIFESTS) {
    const note = manifestRowToNote(row);
    if (ids.has(note.id)) continue;
    notes.push(note);
    ids.add(note.id);
  }

  notes.sort(compareNotes);

  return notes;
}

/** @param {string} id */
function lazyModuleKey(id) {
  return `../notes/${id}.md`;
}

/** @param {string} id */
export function makingSoftwareStudySlug(id) {
  const m = id.match(/^graphics\/making-software\/study\/([^/]+)$/);
  if (!m || m[1].startsWith('_')) return null;
  return m[1];
}

/** @param {string} slug */
export function getMakingSoftwareLocalZhBody(slug) {
  if (!import.meta.env.DEV) return null;
  const key = `../private/making-software/zh/${slug}.md`;
  const raw = privateMsZhModules[key];
  if (!raw) return null;
  return parseFrontmatter(/** @type {string} */ (raw)).body;
}

/** @returns {Set<string>} */
export function makingSoftwareLocalZhSlugs() {
  /** @type {Set<string>} */
  const slugs = new Set();
  if (!import.meta.env.DEV) return slugs;
  for (const key of Object.keys(privateMsZhModules)) {
    const m = key.match(/\/([^/]+)\.md$/);
    if (m) slugs.add(m[1]);
  }
  return slugs;
}

/** @param {Note} note */
function attachMakingSoftwareLocalZh(note) {
  if (!import.meta.env.DEV) return note;
  const slug = makingSoftwareStudySlug(note.id);
  if (!slug) return note;
  const local = getMakingSoftwareLocalZhBody(slug);
  if (!local) return note;
  const body = note.body || '';
  return {
    ...note,
    body: `${body}\n\n---\n\n## 本地中文整理\n\n> 来自 \`private/making-software/zh/${slug}.md\`，不进 Git。\n\n${local}`,
  };
}

/**
 * @param {string} id
 * @returns {Promise<string | null>}
 */
export async function loadNoteBody(id) {
  if (lazyBodyCache.has(id)) return lazyBodyCache.get(id) ?? null;
  const key = lazyModuleKey(id);
  const loader = lazyCsappModules[key] || lazyArchModules[key];
  if (!loader) return null;
  const raw = await loader();
  const { body } = parseFrontmatter(/** @type {string} */ (raw));
  lazyBodyCache.set(id, body);
  return body;
}

/** @param {string} id */
export function getNoteById(id) {
  const note = loadNotes().find((n) => n.id === id) ?? null;
  if (!note) return null;
  if (note.body) return note;
  const cached = lazyBodyCache.get(id);
  if (cached) return { ...note, body: cached };
  return note;
}

/**
 * @param {string} id
 * @returns {Promise<Note | null>}
 */
export async function resolveNoteById(id) {
  const base = getNoteById(id);
  if (!base) return null;
  let note = base;
  if (!note.body) {
    const body = await loadNoteBody(id);
    if (body) note = { ...note, body };
  }
  return attachMakingSoftwareLocalZh(note);
}
