#!/usr/bin/env node
// Refresh src/data/publications.json from OpenAlex.
//
//   npm run pubs            fetch, apply the rules, write the file if anything changed
//   npm run pubs -- --check same, but write nothing and exit 1 if the file is out of date
//
// The site builds from the committed JSON, so a failed fetch never breaks a deploy.
// Rules live in scripts/lib/pubs-core.mjs; hand edits go in src/data/publication-overrides.yaml.

import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { bareDoi, buildPublications, refuseShrink } from './lib/pubs-core.mjs';

const root = new URL('../', import.meta.url);
const OUT = new URL('src/data/publications.json', root);
const OVERRIDES = new URL('src/data/publication-overrides.yaml', root);
const API = 'https://api.openalex.org';
const FIELDS = [
  'id', 'doi', 'title', 'publication_year', 'publication_date', 'type',
  'primary_location', 'authorships', 'open_access', 'cited_by_count', 'is_retracted',
].join(',');

const checkOnly = process.argv.includes('--check');
const allowShrink = process.argv.includes('--allow-shrink');
const apiKey = process.env.OPENALEX_API_KEY; // optional; raises the anonymous shared rate limit

// `--allow-shrink` is for a deliberate cut, such as a new `exclude:` entry. The rule itself
// is `refuseShrink` in lib/pubs-core.mjs, where the tests can reach it.

async function getJson(path, params = {}) {
  const url = new URL(path, API);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  if (apiKey) url.searchParams.set('api_key', apiKey);
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, { headers: { 'User-Agent': 'lab-website-publications' } });
    if (response.ok) return response.json();
    if (response.status === 404) return null;
    if (attempt >= 4) throw new Error(`OpenAlex ${response.status} for ${url.pathname}`);
    await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
  }
}

async function fetchAuthorWorks(openAlexId) {
  const works = [];
  let cursor = '*';
  while (cursor) {
    const page = await getJson('/works', {
      filter: `author.id:${openAlexId}`,
      'per-page': '200',
      select: FIELDS,
      cursor,
    });
    works.push(...page.results);
    cursor = page.results.length ? page.meta.next_cursor : null;
  }
  return works;
}

const overrides = parse(await readFile(OVERRIDES, 'utf8')) ?? {};
const self = overrides.self;
if (!self?.openAlexId) throw new Error('publication-overrides.yaml needs self.openAlexId');

const works = await fetchAuthorWorks(self.openAlexId);
console.log(`OpenAlex lists ${works.length} works for ${self.openAlexId}`);

// Papers OpenAlex did not attach to the PI's profile are fetched one by one.
const known = new Set(works.map((w) => bareDoi(w.doi)));
for (const entry of overrides.include ?? []) {
  const doi = bareDoi(typeof entry === 'string' ? entry : entry.doi);
  if (!doi || known.has(doi)) continue;
  const work = await getJson(`/works/doi:${doi}`, { select: FIELDS });
  if (work) works.push(work);
  else console.warn(`  not in OpenAlex yet: ${doi}`);
}

const { publications, held, missing, nearDuplicates } = buildPublications(works, self, overrides);
const next = `${JSON.stringify({ publications, held }, null, 1)}\n`;
const previous = await readFile(OUT, 'utf8').catch(() => '');

const previousPublications = previous ? JSON.parse(previous).publications : [];
const before = new Set(previousPublications.map((p) => p.id));
const added = publications.filter((p) => !before.has(p.id));
const dropped = previousPublications.filter((p) => !publications.some((q) => q.id === p.id));
console.log(`${publications.length} shown, ${held.length} held back, ${added.length} new`);
for (const p of added.slice(0, 20)) console.log(`  + ${p.year} ${p.title}`);
for (const p of dropped) console.log(`  - ${p.year} ${p.title}`);
for (const h of held) console.log(`  held (${h.reason}): ${h.year} ${h.title} (${h.doi ?? h.id})`);
for (const doi of missing) console.warn(`  include entry not found: ${doi}`);
for (const pair of nearDuplicates ?? []) {
  console.warn(`  possible preprint of a published paper: ${pair.preprint} vs ${pair.published} (${pair.title})`);
}

// Refuse a collapse before anything is written, so a bad refresh cannot be committed.
const collapse = refuseShrink(previousPublications.length, publications.length, { allowShrink });
if (collapse) {
  console.error(
    `publications.json would fall from ${collapse.previousCount} to ${collapse.nextCount} ` +
      `(below the floor of ${collapse.floor}); nothing was written.\n` +
      `${held.length} works are held back: ${[...new Set(held.map((h) => h.reason))].join(', ')}.\n` +
      'Check the OpenAlex author id and the affiliations in src/data/publication-overrides.yaml, ' +
      'then rerun with --allow-shrink if the shorter list is right.',
  );
  process.exit(1);
}

if (next === previous) {
  console.log('publications.json is already up to date');
} else if (checkOnly) {
  console.error('publications.json is out of date; run `npm run pubs`');
  process.exit(1);
} else {
  await writeFile(OUT, next);
  console.log(`wrote ${fileURLToPath(OUT)}`);
}
