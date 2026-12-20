/**
 * Mirror study8677/awesome-architecture (架构图谱) into notes.
 *
 *   npm run sync:architecture
 *   ARCH_SRC=vendor/awesome-architecture-main npm run sync:architecture
 */

import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, join, posix, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(__dirname, '..');
const DEFAULT_SRC = resolve(REPO, 'vendor', 'awesome-architecture-main');
const OUT_DIR = resolve(REPO, 'notes', 'architecture', 'awesome-architecture');
const UPSTREAM = 'https://github.com/study8677/awesome-architecture';
const PAGES = 'https://study8677.github.io/awesome-architecture';

const VENDOR = resolve(REPO, 'vendor');
const ZIP_PATH = join(VENDOR, 'awesome-architecture.zip');
const CODELOAD = 'https://codeload.github.com/study8677/awesome-architecture/zip/refs/heads/main';

const SKIP_DIR = new Set([
  '.git',
  '.github',
  'node_modules',
  '.vitepress',
  'public',
  'en',
  'scripts',
  'skills',
  '.skills',
]);

/** @type {{ slug: string, dir: string, label: string, order: number }[]} */
const SECTIONS = [
  { slug: 'tutorial', dir: 'tutorial', label: '教程 · 架构思维', order: 0 },
  { slug: 'templates', dir: 'templates', label: '模板 · 系统架构地图', order: 1 },
  { slug: 'cases', dir: 'cases', label: '案例 · 端到端推演', order: 2 },
];

/**
 * @param {string} raw
 * @param {string} fallback
 */
function titleFromMarkdown(raw, fallback) {
  const m = raw.match(/^#\s+(.+)$/m);
  if (m) return m[1].trim();
  const base = basename(fallback, '.md');
  if (/^\d{2}-/.test(base)) return base.replace(/^\d{2}-/, '');
  if (/^T\d+-/.test(base)) return base.replace(/^T\d+-/, '');
  return base;
}

/**
 * Strip YAML / VitePress frontmatter only when `---` is the first line (not `---` HR in body).
 * @param {string} body
 */
function stripUpstreamFrontmatter(body) {
  if (!body.startsWith('---')) return body;
  const m = body.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return body;
  const yaml = m[1];
  if (!/^\s*\w+\s*:/m.test(yaml) && !/^\s*layout\s*:/m.test(yaml)) return body;
  return body.slice(m[0].length);
}

/**
 * @param {string} repoPath posix path under upstream root
 */
function pagesUrl(repoPath) {
  return `${PAGES}/${repoPath.split('/').map(encodeURIComponent).join('/')}`;
}

/**
 * @param {string} body
 * @param {string} upstreamDir posix
 */
function rewriteMarkdownAssets(body, upstreamDir) {
  let out = body.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_m, alt, rawUrl) => {
    const url = rawUrl.trim().split(/\s/)[0];
    if (/^(https?:|data:)/i.test(url)) return `![${alt}](${url})`;
    const cleaned = url.replace(/^\.\//, '');
    const resolved = posix.normalize(posix.join(upstreamDir, cleaned));
    return `![${alt}](${pagesUrl(resolved)})`;
  });
  return out;
}

/**
 * @param {string} relFromSection posix
 * @param {string} fileName
 * @param {string} sectionSlug
 */
function isListed(relFromSection, fileName, sectionSlug) {
  if (fileName.startsWith('_')) return false;
  if (sectionSlug === 'tutorial') {
    if (relFromSection.includes('/')) return false;
    return fileName.endsWith('.md');
  }
  if (fileName !== 'README.md') return false;
  if (relFromSection === 'README.md') return true;
  return relFromSection.split('/').length === 2;
}

/**
 * @param {string} fileName
 * @param {number} sectionOrder
 * @param {string} relFromSection
 * @param {Map<string, number>} folderRank
 */
function orderFromFileName(fileName, sectionOrder, relFromSection, folderRank) {
  const n = fileName.match(/^(\d{2})-/);
  if (n) return sectionOrder * 1000 + Number(n[1], 10);
  const t = fileName.match(/^T(\d+)-/);
  if (t) return sectionOrder * 1000 + 500 + Number(t[1], 10);
  if (relFromSection.includes('/')) {
    const folder = relFromSection.split('/')[0];
    const rank = folderRank.get(folder) ?? 500;
    return sectionOrder * 1000 + rank;
  }
  if (fileName === 'README.md') return sectionOrder * 1000;
  if (fileName === '术语表.md') return sectionOrder * 1000 + 999;
  return sectionOrder * 1000 + 900;
}

/**
 * @param {string} title
 * @param {number} order
 * @param {boolean} listed
 * @param {string} section
 */
function frontmatter(title, order, listed, section) {
  return `---
title: "${title.replace(/"/g, '\\"')}"
topic: architecture
tags: [architecture, awesome-architecture, ${section}]
source: study8677/awesome-architecture
sourceUrl: ${UPSTREAM}
order: ${order}
listed: ${listed ? 'true' : 'false'}
section: ${section}
---

`;
}

/**
 * @param {string} dir
 */
async function walkMd(dir) {
  /** @type {string[]} */
  const files = [];
  async function walk(current) {
    const entries = await readdir(current, { withFileTypes: true });
    for (const ent of entries) {
      if (ent.name.startsWith('.')) continue;
      const full = join(current, ent.name);
      if (ent.isDirectory()) {
        if (SKIP_DIR.has(ent.name)) continue;
        await walk(full);
      } else if (ent.isFile() && ent.name.endsWith('.md')) {
        files.push(full);
      }
    }
  }
  await walk(dir);
  return files;
}

async function ensureSource(srcRoot) {
  try {
    await stat(join(srcRoot, 'tutorial'));
    return;
  } catch {
    /* need vendor */
  }
  await mkdir(VENDOR, { recursive: true });
  const extracted = join(VENDOR, 'awesome-architecture-main');
  const nested = join(VENDOR, 'awesome-architecture-main', 'awesome-architecture-main');
  if (await stat(extracted).catch(() => null)) {
    if (await stat(join(extracted, 'tutorial')).catch(() => null)) return;
    if (await stat(nested).catch(() => null)) {
      await rm(extracted, { recursive: true, force: true });
    }
  }
  let haveZip = await stat(ZIP_PATH).catch(() => null);
  async function zipIsStudy8677() {
    if (!haveZip) return false;
    const head = await readFile(ZIP_PATH, { encoding: null });
    return head.includes(Buffer.from('tutorial/')) || head.includes(Buffer.from('tutorial\\'));
  }
  if (!haveZip || haveZip.size < 500_000 || !(await zipIsStudy8677())) {
    if (haveZip && !(await zipIsStudy8677())) {
      console.warn('[sync-awesome-architecture] replacing zip (not study8677/awesome-architecture)');
      await rm(ZIP_PATH, { force: true });
    }
    console.info('[sync-awesome-architecture] downloading upstream zip…');
    const res = spawnSync(
      'curl.exe',
      ['-fsSL', '-o', ZIP_PATH, CODELOAD],
      { stdio: 'inherit', timeout: 600_000 },
    );
    if (res.status !== 0) {
      console.error('[sync-awesome-architecture] curl download failed');
      process.exit(1);
    }
    haveZip = await stat(ZIP_PATH);
  }
  console.info('[sync-awesome-architecture] extracting zip…');
  const res = spawnSync(
    'tar',
    ['-xf', ZIP_PATH, '-C', VENDOR],
    { stdio: 'inherit', timeout: 600_000 },
  );
  if (res.status !== 0) {
    console.error('[sync-awesome-architecture] tar extract failed');
    process.exit(1);
  }
  const candidates = [
    join(VENDOR, 'awesome-architecture-main'),
    join(VENDOR, 'awesome-architecture-master'),
  ];
  /** @type {string | null} */
  let found = null;
  for (const dir of candidates) {
    if (await stat(join(dir, 'tutorial')).catch(() => null)) {
      found = dir;
      break;
    }
  }
  if (found && found !== srcRoot) {
    await rm(srcRoot, { recursive: true, force: true }).catch(() => {});
    const { rename } = await import('node:fs/promises');
    await rename(found, srcRoot);
  }
  if (!(await stat(join(srcRoot, 'tutorial')).catch(() => null))) {
    console.error(`[sync-awesome-architecture] extract OK but missing tutorial in ${srcRoot}`);
    process.exit(1);
  }
}

async function main() {
  const srcRoot = resolve(process.env.ARCH_SRC || DEFAULT_SRC);
  await ensureSource(srcRoot);

  const contentRoot = join(OUT_DIR, 'content');
  await rm(contentRoot, { recursive: true, force: true });
  await mkdir(contentRoot, { recursive: true });

  /** @type {object[]} */
  const manifest = [];

  for (const sec of SECTIONS) {
    const sectionSrc = join(srcRoot, sec.dir);
    try {
      await stat(sectionSrc);
    } catch {
      console.warn(`[sync-awesome-architecture] skip missing: ${sec.dir}`);
      continue;
    }
    const mdFiles = await walkMd(sectionSrc);
    /** @type {Map<string, number>} */
    const folderRank = new Map();
    let folderSeq = 10;
    for (const file of mdFiles) {
      const rel = relative(sectionSrc, file).replace(/\\/g, '/');
      const parts = rel.split('/');
      if (parts.length === 2 && parts[1] === 'README.md' && !folderRank.has(parts[0])) {
        folderRank.set(parts[0], folderSeq++);
      }
    }
    for (const file of mdFiles) {
      const relInSection = relative(sectionSrc, file).replace(/\\/g, '/');
      const destRel = `architecture/awesome-architecture/content/${sec.slug}/${relInSection}`;
      const destPath = join(REPO, 'notes', destRel);
      await mkdir(dirname(destPath), { recursive: true });
      const upstreamRel = `${sec.dir}/${relInSection}`;
      const upstreamDir = posix.dirname(upstreamRel);
      const raw = await readFile(file, 'utf8');
      const stripped = stripUpstreamFrontmatter(raw);
      const body = rewriteMarkdownAssets(stripped, upstreamDir);
      const fileName = basename(file);
      const listed = isListed(relInSection, fileName, sec.slug);
      const title =
        fileName === 'README.md' && !relInSection.includes('/')
          ? `${sec.label} · 目录`
          : titleFromMarkdown(body, fileName);
      const order = orderFromFileName(fileName, sec.order, relInSection, folderRank);
      await writeFile(destPath, frontmatter(title, order, listed, sec.slug) + body, 'utf8');
      manifest.push({
        id: destRel.replace(/\.md$/i, ''),
        path: destRel,
        title,
        tags: ['architecture', 'awesome-architecture', sec.slug],
        topic: 'architecture',
        updated: '',
        order,
        series: 'awesome-architecture',
        source: 'study8677/awesome-architecture',
        sourceUrl: `${UPSTREAM}/blob/main/${upstreamRel}`,
        issue: '',
        body: '',
        listed,
        section: sec.slug,
      });
    }
  }

  const rootReadme = join(srcRoot, 'README.md');
  if (await stat(rootReadme).catch(() => null)) {
    const destRel = 'architecture/awesome-architecture/content/meta/README';
    const destPath = join(REPO, 'notes', `${destRel}.md`);
    await mkdir(dirname(destPath), { recursive: true });
    const raw = await readFile(rootReadme, 'utf8');
    const stripped = stripUpstreamFrontmatter(raw);
    const body = rewriteMarkdownAssets(stripped, '.');
    const title = 'Awesome Architecture · 项目导读';
    await writeFile(destPath, frontmatter(title, 3000, true, 'meta') + body, 'utf8');
    manifest.push({
      id: destRel,
      path: `${destRel}.md`,
      title,
      tags: ['architecture', 'awesome-architecture', 'meta'],
      topic: 'architecture',
      updated: '',
      order: 3000,
      series: 'awesome-architecture',
      source: 'study8677/awesome-architecture',
      sourceUrl: UPSTREAM,
      issue: '',
      body: '',
      listed: true,
      section: 'meta',
    });
  }

  const hash = createHash('sha256')
    .update(manifest.map((m) => m.id).sort().join('\n'))
    .digest('hex')
    .slice(0, 12);

  await writeFile(
    join(OUT_DIR, 'manifest.json'),
    JSON.stringify(
      { syncedAt: new Date().toISOString(), upstream: UPSTREAM, web: PAGES, noteCount: manifest.length, hash },
      null,
      2,
    ),
    'utf8',
  );
  await writeFile(join(OUT_DIR, 'manifest-notes.json'), JSON.stringify(manifest, null, 2), 'utf8');
  console.info(`[sync-awesome-architecture] wrote ${manifest.length} pages`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
