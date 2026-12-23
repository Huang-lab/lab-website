// Pure functions that turn raw OpenAlex works into the publication list shown on the site.
// No network and no file access here, so every rule below is covered by tests/pubs-core.test.mjs.

/** Work types that count as a publication. Errata, abstracts, datasets and theses are dropped. */
export const KEEP_TYPES = new Set([
  'article',
  'review',
  'preprint',
  'editorial',
  'letter',
  'conference-paper',
  'book-chapter',
]);

/** Lowercase, strip accents, and collapse every run of non-alphanumerics (including the
 *  Unicode hyphens OpenAlex uses in names) to one space. */
export function normalize(text) {
  return (text ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Bare lowercase DOI ("10.1016/j.cell.2018.03.039") from any DOI-ish string, or null. */
export function bareDoi(value) {
  if (!value) return null;
  const doi = String(value)
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//, '')
    .replace(/^doi:/, '');
  return doi.startsWith('10.') ? doi : null;
}

/** Short OpenAlex id ("W2796208126") from a full OpenAlex URL. */
export function shortId(openAlexUrl) {
  return (openAlexUrl ?? '').split('/').pop() || null;
}

/** The authorship entry that belongs to the PI: matched by OpenAlex author id, else by name. */
export function findSelf(work, self) {
  const authorships = work.authorships ?? [];
  const byId = authorships.find((a) => shortId(a.author?.id) === self.openAlexId);
  if (byId) return byId;
  const names = new Set(self.names.map(normalize));
  return authorships.find((a) => names.has(normalize(a.author?.display_name))) ?? null;
}

/** True when the PI's affiliation on this work matches one of the known institutions.
 *  This is what keeps papers by other people who share the PI's name off the site. */
export function passesAffiliationGate(work, self) {
  const mine = findSelf(work, self);
  if (!mine) return false;
  const affiliations = [
    ...(mine.institutions ?? []).map((i) => i.display_name),
    ...(mine.raw_affiliation_strings ?? []),
  ].map(normalize);
  return self.affiliations.some((pattern) => {
    const needle = normalize(pattern);
    return affiliations.some((affiliation) => affiliation.includes(needle));
  });
}

const TITLE_FIXES = [
  [/(<\/[a-z]+>)\s+-/gi, '$1-'], // "<i>LKB1</i> -Mutant" -> "LKB1-Mutant"
  [/<\/?[a-z]+[^>]*>/gi, ''], // stray <i>, <sub> markup from publishers
  [/\s+/g, ' '],
];

export function cleanTitle(title) {
  let out = title ?? '';
  for (const [pattern, replacement] of TITLE_FIXES) out = out.replace(pattern, replacement);
  return out.trim().replace(/\.$/, '');
}

// Consortia are deposited as "authors" by some publishers, usually at the front of the list.
const GROUP_NAME = /\b(consortium|consortia|network|project|initiative|investigators|collaboration|collaborative|alliance|working group|study group|research group)\b/i;

/** True for a consortium or other group name rather than a person. */
export function isGroupAuthor(name) {
  return GROUP_NAME.test(name ?? '');
}

/** Convert one OpenAlex work into the compact record stored in publications.json. */
export function toPublication(work, self, extra = {}) {
  const mine = findSelf(work, self);
  const authorships = work.authorships ?? [];
  const selfNames = new Set(self.names.map(normalize));
  const source = work.primary_location?.source?.display_name ?? null;
  const doi = bareDoi(work.doi);
  const type = extra.as ?? work.type;

  // `authors:` in the overrides replaces a list OpenAlex got wrong.
  const listed = extra.authors
    ? extra.authors.map((name) => ({ name, ...(selfNames.has(normalize(name)) ? { self: true } : {}) }))
    : authorships.map((a) => ({
        name: (a.author?.display_name ?? '').replace(/[\u2010\u2011]/g, '-'),
        ...(a === mine ? { self: true } : {}),
      }));
  const authors = listed.filter((author) => !isGroupAuthor(author.name));
  const groups = listed.filter((author) => isGroupAuthor(author.name)).map((author) => author.name);

  // OpenAlex list responses cap authorships at 100, so a list this long is incomplete.
  const authorsTruncated = !extra.authors && authorships.length >= 100;

  // Position is recomputed among the people, because a consortium listed first would
  // otherwise push the real first author to "middle".
  const selfIndex = authors.findIndex((author) => author.self);
  let position = mine?.author_position ?? null;
  if (selfIndex === 0) position = 'first';
  else if (selfIndex > 0 && !authorsTruncated) position = selfIndex === authors.length - 1 ? 'last' : 'middle';

  const publication = {
    id: shortId(work.id),
    doi,
    title: cleanTitle(extra.title ?? work.title),
    year: work.publication_year,
    date: work.publication_date,
    type,
    venue: extra.venue ?? cleanVenue(source),
    url: doi ? `https://doi.org/${doi}` : (work.primary_location?.landing_page_url ?? null),
    authors,
    authorsTruncated,
    position,
    corresponding: Boolean(mine?.is_corresponding),
    citations: work.cited_by_count ?? 0,
  };
  if (groups.length > 0) publication.groups = groups;
  // Link a free copy only when the journal page itself is paywalled ("green" open access:
  // the open version lives in a repository such as PubMed Central). For open journals and
  // preprints the main link is already free, and publisher PDF links go stale.
  const openAccess = work.open_access ?? {};
  if (openAccess.oa_status === 'green' && type !== 'preprint' && openAccess.oa_url && openAccess.oa_url !== publication.url) {
    publication.freeCopy = openAccess.oa_url;
  }
  for (const key of ['code', 'links', 'coFirst', 'coCorresponding', 'authorsText']) {
    if (extra[key] !== undefined) publication[key] = extra[key];
  }
  // A consortium byline replaces the (truncated) author list.
  if (publication.authorsText) {
    publication.authors = [];
    delete publication.groups;
  }
  return publication;
}

const VENUE_FIXES = new Map([
  ['bioRxiv (Cold Spring Harbor Laboratory)', 'bioRxiv'],
  ['medRxiv (Cold Spring Harbor Laboratory)', 'medRxiv'],
  ['Zenodo (CERN European Organization for Nuclear Research)', 'Zenodo'],
  ['arXiv (Cornell University)', 'arXiv'],
]);

export function cleanVenue(name) {
  if (!name) return null;
  return VENUE_FIXES.get(name) ?? name;
}

/** A paper counts as lab-led when the PI is first, last, corresponding, or flagged so by hand. */
export function isLabLed(publication) {
  return (
    publication.position === 'first' ||
    publication.position === 'last' ||
    publication.corresponding ||
    Boolean(publication.coFirst) ||
    Boolean(publication.coCorresponding)
  );
}

/**
 * The site shows only the lab's strongest work: papers the lab led that are either recent
 * (the current direction, too new to have been cited) or cited often enough to have mattered.
 * `rule` is { recentMonths, minCitations }, set in src/site.config.ts.
 */
export function isSelected(publication, rule, now = new Date()) {
  if (!isLabLed(publication)) return false;
  const cutoff = new Date(now);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - rule.recentMonths);
  const recent = new Date(publication.date) >= cutoff;
  return recent || (publication.citations ?? 0) >= rule.minCitations;
}

/**
 * Apply every rule and return what the site shows plus what was held back.
 *
 * @param works      raw OpenAlex works (the PI's list plus any fetched by DOI for `include`)
 * @param self       { openAlexId, names[], affiliations[] }
 * @param overrides  { include[], exclude[], extras{} } from publication-overrides.yaml
 */
export function buildPublications(works, self, overrides = {}) {
  const include = new Map();
  for (const entry of overrides.include ?? []) {
    const item = typeof entry === 'string' ? { doi: entry } : entry;
    include.set(bareDoi(item.doi), item);
  }
  const exclude = new Map(
    (overrides.exclude ?? []).map((entry) => {
      const item = typeof entry === 'string' ? { doi: entry } : entry;
      return [bareDoi(item.doi) ?? item.id, item.reason ?? 'excluded by hand'];
    }),
  );
  const extras = new Map(
    Object.entries(overrides.extras ?? {}).map(([doi, value]) => [bareDoi(doi), value]),
  );

  const seen = new Set();
  const publications = [];
  const held = [];

  for (const work of works) {
    const id = shortId(work.id);
    if (seen.has(id)) continue;
    seen.add(id);

    const doi = bareDoi(work.doi);
    const summary = { id, doi, title: cleanTitle(work.title), year: work.publication_year };
    const forced = include.get(doi);

    if (exclude.has(doi) || exclude.has(id)) continue;
    if (!forced) {
      if (!KEEP_TYPES.has(work.type)) continue;
      if (!passesAffiliationGate(work, self)) {
        held.push({ ...summary, reason: 'affiliation not recognised' });
        continue;
      }
    }
    publications.push(toPublication(work, self, { ...forced, ...extras.get(doi) }));
  }

  // A preprint is dropped once a published version with the same title is present.
  const publishedTitles = new Set(
    publications.filter((p) => p.type !== 'preprint').map((p) => normalize(p.title)),
  );
  const deduped = publications.filter(
    (p) => p.type !== 'preprint' || !publishedTitles.has(normalize(p.title)),
  );

  deduped.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || a.title.localeCompare(b.title));
  held.sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || a.title.localeCompare(b.title));

  const missing = [...include.keys()].filter((doi) => !deduped.some((p) => p.doi === doi));
  return { publications: deduped, held, missing };
}
