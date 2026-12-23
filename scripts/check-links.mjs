#!/usr/bin/env node
// Check every link in the built site (run `npm run build` first).
//
//   npm run links                 internal links, images, and #anchors must resolve (fails the gate)
//   npm run links -- --external   also request every external URL and list the ones that fail
//
// External failures are reported but never fail the run: publishers often refuse automated
// requests, so a 403 from a journal is not evidence of a dead link. Read the list by hand.

import { readdir, readFile, stat } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const base = (process.env.SITE_BASE || '/').replace(/\/$/, '');
const checkExternal = process.argv.includes('--external');

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(path)));
    else if (entry.name.endsWith('.html')) out.push(path);
  }
  return out;
}

const exists = (path) => stat(path).then(() => true, () => false);
const attribute = (html, name) =>
  [...html.matchAll(new RegExp(`\\s${name}="([^"]*)"`, 'g'))].map((m) => m[1].replaceAll('&amp;', '&'));

const pages = await walk(dist).catch(() => []);
if (pages.length === 0) {
  console.error('dist/ is empty; run `npm run build` first');
  process.exit(1);
}

const idsByFile = new Map();
async function idsOf(file) {
  if (!idsByFile.has(file)) {
    const html = await readFile(file, 'utf8').catch(() => '');
    idsByFile.set(file, new Set(attribute(html, 'id')));
  }
  return idsByFile.get(file);
}

const problems = [];
const external = new Map();
let internalCount = 0;

for (const page of pages) {
  const html = await readFile(page, 'utf8');
  const name = relative(dist, page);
  const urls = [
    ...attribute(html, 'href'),
    ...attribute(html, 'src'),
    ...attribute(html, 'srcset').flatMap((set) => set.split(',').map((part) => part.trim().split(/\s+/)[0])),
  ];
  for (const url of new Set(urls)) {
    if (/^(mailto:|tel:|data:)/.test(url) || url === '') continue;
    if (/^https?:\/\//.test(url)) {
      // Links to the site's own public address are internal once deployed; skip them here.
      if (!url.startsWith('https://precisionomics.org')) {
        external.set(url, [...(external.get(url) ?? []), name]);
      }
      continue;
    }
    internalCount += 1;
    const [pathPart, anchor] = url.split('#');
    let target = page;
    if (pathPart) {
      if (!pathPart.startsWith('/')) {
        problems.push(`${name}: relative link "${url}" (use an absolute path)`);
        continue;
      }
      const local = decodeURIComponent(pathPart.slice(base.length).split('?')[0]);
      target = join(dist, local.endsWith('/') ? `${local}index.html` : local);
      if (!(await exists(target))) {
        problems.push(`${name}: "${url}" does not exist in the build`);
        continue;
      }
    }
    if (anchor && target.endsWith('.html') && !(await idsOf(target)).has(anchor)) {
      problems.push(`${name}: "${url}" points at a missing #${anchor}`);
    }
  }
}

console.log(`${pages.length} pages, ${internalCount} internal links, ${external.size} external URLs`);
for (const problem of problems) console.error(`  BROKEN ${problem}`);

if (checkExternal) {
  const failures = [];
  const queue = [...external.keys()];
  async function worker() {
    for (let url = queue.pop(); url; url = queue.pop()) {
      try {
        const response = await fetch(url, {
          redirect: 'follow',
          signal: AbortSignal.timeout(20000),
          headers: { 'User-Agent': 'Mozilla/5.0 (link check)', Accept: 'text/html,*/*' },
        });
        if (!response.ok) failures.push([response.status, url]);
      } catch (error) {
        failures.push([error.name, url]);
      }
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker));
  failures.sort((a, b) => String(a[0]).localeCompare(String(b[0])) || a[1].localeCompare(b[1]));
  console.log(`${external.size - failures.length} external URLs answered OK, ${failures.length} did not:`);
  for (const [status, url] of failures) console.log(`  ${status}  ${url}  (${external.get(url)[0]})`);
}

if (problems.length > 0) process.exit(1);
console.log('internal links OK');
