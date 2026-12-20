#!/usr/bin/env node
/**
 * Usage:
 *   node scripts/scaffold-making-software-study.mjs <slug>
 *   node scripts/scaffold-making-software-study.mjs --all
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const chaptersPath = path.join(root, 'notes/graphics/making-software/chapters.json');
const studyDir = path.join(root, 'notes/graphics/making-software/study');
const templatePath = path.join(studyDir, '_TEMPLATE.md');

const chaptersDoc = JSON.parse(fs.readFileSync(chaptersPath, 'utf8'));
const template = fs.readFileSync(templatePath, 'utf8');

/** @type {Map<string, { title: string, titleZh: string, section: string, order: number }>} */
const bySlug = new Map();
for (const section of chaptersDoc.sections) {
  for (const ch of section.chapters) {
    bySlug.set(ch.slug, {
      title: ch.title,
      titleZh: ch.titleZh || ch.title,
      section: section.slug,
      order: ch.order ?? (section.chapters.indexOf(ch) + 1) * 10,
    });
  }
}

function fill(tpl, { slug, title, titleZh, section, order }) {
  return tpl
    .replaceAll('{{SLUG}}', slug)
    .replaceAll('{{TITLE}}', title)
    .replaceAll('{{TITLE_ZH}}', titleZh)
    .replaceAll('{{SECTION}}', section)
    .replaceAll('{{ORDER}}', String(order))
    .replace('listed: false', 'listed: true');
}

function writeStudy(slug) {
  const meta = bySlug.get(slug);
  if (!meta) {
    console.error(`Unknown slug "${slug}". See notes/graphics/making-software/chapters.json`);
    process.exit(1);
  }
  const out = path.join(studyDir, `${slug}.md`);
  if (fs.existsSync(out)) {
    console.log(`skip (exists): ${path.relative(root, out)}`);
    return;
  }
  fs.writeFileSync(out, fill(template, { slug, ...meta }), 'utf8');
  console.log(`wrote: ${path.relative(root, out)}`);
}

const arg = process.argv[2];
if (!arg) {
  console.error('Usage: node scripts/scaffold-making-software-study.mjs <slug> | --all');
  process.exit(1);
}

if (arg === '--all') {
  for (const slug of bySlug.keys()) writeStudy(slug);
} else {
  writeStudy(arg);
}