/**
 * Mirror SunnyMaria/csapp-zh-markdown into notes/cpp/csapp-zh/ for the site reader.
 *
 * Usage:
 *   node scripts/sync-csapp-zh.mjs
 *   CSAPP_SRC=vendor/csapp-zh-markdown-main node scripts/sync-csapp-zh.mjs
 */

import { createHash } from 'node:crypto';
import {
  copyFile,
  mkdir,
  readdir,
  readFile,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { basename, dirname, join, posix, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(__dirname, '..');
const DEFAULT_SRC = resolve(REPO, 'vendor', 'csapp-zh-markdown-main');
const OUT_DIR = resolve(REPO, 'notes', 'cpp', 'csapp-zh');
const PAGES_BASE = 'https://sunnymaria.github.io/csapp-zh-markdown';
const UPSTREAM = 'https://github.com/SunnyMaria/csapp-zh-markdown';

const SKIP_DIR = new Set(['.git', '.github', 'node_modules', '__pycache__']);

/** @type {{ slug: string, dir: string, order: number, title: string }[]} */
const CHAPTER_MAP = [
  { slug: 'preface', dir: '前言', order: 0, title: '前言' },
  { slug: 'ch01', dir: '第01章-计算机系统漫游', order: 1, title: '第 1 章 · 计算机系统漫游' },
  { slug: 'ch02', dir: '第02章-信息的表示和处理', order: 2, title: '第 2 章 · 信息的表示和处理' },
  { slug: 'ch03', dir: '第03章-程序的机器级表示', order: 3, title: '第 3 章 · 程序的机器级表示' },
  { slug: 'ch04', dir: '第04章-处理器体系结构', order: 4, title: '第 4 章 · 处理器体系结构' },
  { slug: 'ch05', dir: '第05章-优化程序性能', order: 5, title: '第 5 章 · 优化程序性能' },
  { slug: 'ch06', dir: '第06章-存储器层次结构', order: 6, title: '第 6 章 · 存储器层次结构' },
  { slug: 'ch07', dir: '第07章-链接', order: 7, title: '第 7 章 · 链接' },
  { slug: 'ch08', dir: '第08章-异常控制流', order: 8, title: '第 8 章 · 异常控制流' },
  { slug: 'ch09', dir: '第09章-虚拟内存', order: 9, title: '第 9 章 · 虚拟内存' },
  { slug: 'ch10', dir: '第10章-系统级IO', order: 10, title: '第 10 章 · 系统级 I/O' },
  { slug: 'ch11', dir: '第11章-网络编程', order: 11, title: '第 11 章 · 网络编程' },
  { slug: 'ch12', dir: '第12章-并发编程', order: 12, title: '第 12 章 · 并发编程' },
  { slug: 'appendix-a', dir: '附录A-错误处理', order: 90, title: '附录 A · 错误处理' },
];

const ROOT_FILES = [
  { src: '参考文献.md', dest: 'refs.md', title: '参考文献', order: 95, listed: true },
  { src: '答案编校说明.md', dest: 'answer-errata.md', title: '答案编校说明', order: 96, listed: true },
];

/**
 * @param {string} repoPath posix path under upstream root
 */
function pagesUrl(repoPath) {
  return `${PAGES_BASE}/${repoPath.split('/').map(encodeURIComponent).join('/')}`;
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
  out = out.replace(/\]\(([^)]+\.md[^)]*)\)/g, (m, link) => {
    if (/^(https?:|#|\/)/i.test(link.trim())) return m;
    return m;
  });
  return out;
}

/**
 * @param {string} relFromChapter posix e.g. chapter.md or 1.1/foo.md
 */
function isListed(relFromChapter) {
  const base = basename(relFromChapter);
  if (relFromChapter.includes('/')) {
    return false;
  }
  if (base === 'chapter.md' || base === 'README.md' || base === '练习题答案.md') return true;
  return false;
}

/**
 * @param {string} title
 * @param {number} order
 * @param {boolean} listed
 * @param {string} [kind]
 */
function frontmatter(title, order, listed, kind = 'section') {
  return `---
title: "${title.replace(/"/g, '\\"')}"
topic: cpp
tags: [csapp, csapp-zh, systems]
source: SunnyMaria/csapp-zh-markdown
sourceUrl: ${UPSTREAM}
order: ${order}
listed: ${listed ? 'true' : 'false'}
kind: ${kind}
---

`;
}

/** @param {typeof CHAPTER_MAP[number]} ch */
function titleForListedChapterFile(ch, filePath) {
  const base = basename(filePath, '.md');
  if (base === 'chapter') return `${ch.title} · 整章阅读`;
  if (base === 'README') return `${ch.title} · 小节目录`;
  if (base === '练习题答案') return `${ch.title} · 练习题答案`;
  return base;
}

const LAB_TITLES = {
  'datalab-zh': 'Data Lab · 位级表示',
  'bomblab-zh': 'Bomb Lab · 拆弹',
  'attacklab-zh': 'Attack Lab · 缓冲区攻击',
  'archlab-zh': 'Architecture Lab · Y86-64',
  'cachelab-zh': 'Cache Lab · 高速缓存',
  'shlab-zh': 'Shell Lab · 作业控制',
  'malloclab-zh': 'Malloc Lab · 动态分配',
  'proxylab-zh': 'Proxy Lab · Web 代理',
  'simguide-zh': 'Y86-64 模拟器指南',
  COMPATIBILITY: '自学包差异说明',
  PACKAGES: '实验包校验',
  README: '实验总览',
};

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

async function main() {
  const srcRoot = resolve(process.env.CSAPP_SRC || DEFAULT_SRC);
  try {
    await stat(srcRoot);
  } catch {
    console.error(`[sync-csapp-zh] Missing source: ${srcRoot}`);
    console.error('Download ZIP or clone into vendor/csapp-zh-markdown-main, then re-run.');
    process.exit(1);
  }

  const syncRoot = join(OUT_DIR, 'content');
  await rm(syncRoot, { recursive: true, force: true });
  await mkdir(syncRoot, { recursive: true });

  /** @type {import('../src/notes.js').Note[]} */
  const manifest = [];

  for (const ch of CHAPTER_MAP) {
    const chapterSrc = join(srcRoot, ch.dir);
    try {
      await stat(chapterSrc);
    } catch {
      console.warn(`[sync-csapp-zh] skip missing chapter: ${ch.dir}`);
      continue;
    }
    const mdFiles = await walkMd(chapterSrc);
    for (const file of mdFiles) {
      const relInChapter = relative(chapterSrc, file).replace(/\\/g, '/');
      const destRel = `cpp/csapp-zh/content/${ch.slug}/${relInChapter.replace(/\\/g, '/')}`;
      const destPath = join(REPO, 'notes', destRel);
      await mkdir(dirname(destPath), { recursive: true });
      const upstreamRel = `${ch.dir}/${relInChapter}`.replace(/\\/g, '/');
      const upstreamDir = posix.dirname(upstreamRel);
      const raw = await readFile(file, 'utf8');
      const body = rewriteMarkdownAssets(raw.replace(/^---[\s\S]*?---\s*/m, ''), upstreamDir);
      const title = titleForListedChapterFile(ch, file);
      const listed = isListed(relInChapter);
      const kind =
        basename(file) === 'chapter.md'
          ? 'chapter'
          : basename(file) === '练习题答案.md'
            ? 'answers'
            : basename(file) === 'README.md'
              ? 'index'
              : 'section';
      await writeFile(
        destPath,
        frontmatter(title, ch.order, listed, kind) + body,
        'utf8',
      );
      const id = destRel.replace(/\.md$/i, '');
      manifest.push({
        id,
        path: destRel,
        title,
        tags: ['csapp', 'csapp-zh', 'systems'],
        topic: 'cpp',
        updated: '',
        order: ch.order,
        series: 'csapp-zh',
        source: 'SunnyMaria/csapp-zh-markdown',
        sourceUrl: UPSTREAM,
        issue: '',
        body: '',
        listed,
        kind,
        slug: ch.slug,
      });
    }
  }

  const labsSrc = join(srcRoot, '实验');
  if (await stat(labsSrc).catch(() => null)) {
    const labFiles = await walkMd(labsSrc);
    for (const file of labFiles) {
      const rel = relative(labsSrc, file).replace(/\\/g, '/');
      const destRel = `cpp/csapp-zh/content/labs/${rel}`;
      const destPath = join(REPO, 'notes', destRel);
      await mkdir(dirname(destPath), { recursive: true });
      const upstreamRel = `实验/${rel}`;
      const raw = await readFile(file, 'utf8');
      const body = rewriteMarkdownAssets(raw, posix.dirname(upstreamRel));
      const labKey = basename(file, '.md');
      const title = LAB_TITLES[labKey] || `实验 · ${labKey}`;
      await writeFile(
        destPath,
        frontmatter(title, 100, true, 'lab') + body,
        'utf8',
      );
      manifest.push({
        id: destRel.replace(/\.md$/i, ''),
        path: destRel,
        title,
        tags: ['csapp', 'csapp-zh', 'lab'],
        topic: 'cpp',
        updated: '',
        order: 100,
        series: 'csapp-zh',
        source: 'SunnyMaria/csapp-zh-markdown',
        sourceUrl: UPSTREAM,
        issue: '',
        body: '',
        listed: true,
        kind: 'lab',
        slug: 'labs',
      });
    }
  }

  for (const rf of ROOT_FILES) {
    const srcFile = join(srcRoot, rf.src);
    try {
      await stat(srcFile);
    } catch {
      continue;
    }
    const destRel = `cpp/csapp-zh/content/${rf.dest}`;
    const destPath = join(REPO, 'notes', destRel);
    const raw = await readFile(srcFile, 'utf8');
    const body = rewriteMarkdownAssets(raw, '.');
    await writeFile(
      destPath,
      frontmatter(rf.title, rf.order, rf.listed, 'meta') + body,
      'utf8',
    );
    manifest.push({
      id: destRel.replace(/\.md$/i, ''),
      path: destRel,
      title: rf.title,
      tags: ['csapp', 'csapp-zh'],
      topic: 'cpp',
      updated: '',
      order: rf.order,
      series: 'csapp-zh',
      source: 'SunnyMaria/csapp-zh-markdown',
      sourceUrl: UPSTREAM,
      issue: '',
      body: '',
      listed: true,
      kind: 'meta',
      slug: 'meta',
    });
  }

  const hash = createHash('sha256')
    .update(manifest.map((m) => m.id).sort().join('\n'))
    .digest('hex')
    .slice(0, 12);

  await writeFile(
    join(OUT_DIR, 'manifest.json'),
    JSON.stringify({ syncedAt: new Date().toISOString(), upstream: UPSTREAM, noteCount: manifest.length, hash }, null, 2),
    'utf8',
  );
  await writeFile(join(OUT_DIR, 'manifest-notes.json'), JSON.stringify(manifest, null, 2), 'utf8');

  console.info(`[sync-csapp-zh] wrote ${manifest.length} notes under notes/cpp/csapp-zh/content`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
