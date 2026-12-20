import { loadNotes } from './notes.js';

/** @param {string} notePath e.g. medical/ct-00-tube-and-detector.md */
export function noteDirFromPath(notePath) {
  const i = notePath.lastIndexOf('/');
  return i === -1 ? '' : `${notePath.slice(0, i + 1)}`;
}

/**
 * Turn relative `*.md` links into `#/note/...` for the SPA.
 * @param {string} href
 * @param {string} [fromNotePath]
 */
export function resolveMarkdownNoteHref(href, fromNotePath = '') {
  const trimmed = (href || '').trim();
  if (!trimmed || /^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return href;
  if (trimmed.startsWith('#/')) return trimmed;

  const hashIdx = trimmed.indexOf('#');
  const pathPart = hashIdx >= 0 ? trimmed.slice(0, hashIdx) : trimmed;
  const frag = hashIdx >= 0 ? trimmed.slice(hashIdx) : '';

  if (!pathPart || pathPart.startsWith('#')) return href;
  if (!/\.md$/i.test(pathPart)) return href;

  const fromDir = noteDirFromPath(fromNotePath);
  let resolved;
  try {
    resolved = new URL(pathPart, `https://local.invalid/${fromDir}`).pathname.replace(/^\//, '');
  } catch {
    return href;
  }
  const id = resolved.replace(/\.md$/i, '');
  return `#/note/${encodeURIComponent(id)}${frag}`;
}

/** @param {string} value */
function escapeAttr(value) {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}

/**
 * @param {string} html
 * @param {string} [fromNotePath]
 */
export function rewriteNoteLinksInHtml(html, fromNotePath = '') {
  return html.replace(
    /(<a\b[^>]*\bhref=")([^"]+)(")/gi,
    (_, pre, href, post) => {
      const next = resolveMarkdownNoteHref(href, fromNotePath);
      if (next === href) return `${pre}${href}${post}`;
      return `${pre}${escapeAttr(next)}${post}`;
    },
  );
}

/**
 * e.g. `/ct-figures-gallery.md` → `medical/ct-figures-gallery`
 * @param {string} pathname
 */
export function findNoteIdForMdUrl(pathname) {
  const raw = pathname.replace(/^\/+/, '');
  if (!/\.md$/i.test(raw)) return null;
  const withoutExt = raw.replace(/\.md$/i, '');
  const notes = loadNotes();

  const byId = notes.find((n) => n.id === withoutExt);
  if (byId) return byId.id;
  const byPath = notes.find((n) => n.path === raw);
  if (byPath) return byPath.id;

  const base = withoutExt.split('/').pop() || withoutExt;
  const matches = notes.filter((n) => n.id.endsWith(`/${base}`) || n.id === base);
  if (!matches.length) return null;
  if (matches.length === 1) return matches[0].id;

  const prefix = withoutExt.includes('/') ? withoutExt.replace(/\/[^/]+$/, '') : null;
  if (prefix) {
    const scoped = matches.find((n) => n.id === `${prefix}/${base}` || n.id.startsWith(`${prefix}/`));
    if (scoped) return scoped.id;
  }
  return matches[0].id;
}

/** @returns {boolean} whether a redirect was triggered */
export function recoverNoteFromMdPathname() {
  if (window.location.hash.startsWith('#/')) return false;
  const id = findNoteIdForMdUrl(window.location.pathname);
  if (!id) return false;
  const frag = window.location.hash || '';
  window.location.replace(`/#/note/${encodeURIComponent(id)}${frag}`);
  return true;
}