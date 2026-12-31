import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  bareDoi,
  buildPublications,
  cleanTitle,
  findSelf,
  isGroupAuthor,
  isSelected,
  isLabLed,
  normalize,
  passesAffiliationGate,
} from '../scripts/lib/pubs-core.mjs';
// Namespace import for the rules added by the 2026-12-31 review, so that running these
// tests against a tree without them fails the test rather than the module load.
import * as core from '../scripts/lib/pubs-core.mjs';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

const SELF = {
  openAlexId: 'A5032718790',
  names: ['Kuan-lin Huang'],
  affiliations: ['Mount Sinai', 'Washington University'],
};

const SINAI = [{ display_name: 'Icahn School of Medicine at Mount Sinai' }];

// The configuration the site actually ships, with whole institution names and ROR ids.
const FULL_SELF = {
  openAlexId: 'A5032718790',
  names: ['Kuan-lin Huang'],
  institutionRors: ['04a9tmd77', '01yc7t268', '05h7xva58'],
  affiliations: [
    'Icahn School of Medicine at Mount Sinai',
    'Mount Sinai School of Medicine',
    'Washington University in St. Louis',
    'Washington University School of Medicine',
    'Wesleyan University',
  ],
};

function author(name, { id = null, position = 'middle', institutions = [], raw = [], corresponding = false } = {}) {
  return {
    author: { id: id ? `https://openalex.org/${id}` : null, display_name: name },
    author_position: position,
    institutions,
    raw_affiliation_strings: raw,
    is_corresponding: corresponding,
  };
}

function work(overrides = {}) {
  return {
    id: 'https://openalex.org/W1',
    doi: 'https://doi.org/10.1000/one',
    title: 'A paper',
    publication_year: 2025,
    publication_date: '2025-01-01',
    type: 'article',
    primary_location: { source: { display_name: 'Journal' } },
    authorships: [
      author('First Author', { position: 'first' }),
      author('Kuan‐lin Huang', { id: 'A5032718790', position: 'last', institutions: SINAI }),
    ],
    open_access: {},
    ...overrides,
  };
}

test('normalize treats Unicode hyphens, case and accents alike', () => {
  assert.equal(normalize('Kuan‐lin Huang'), normalize('kuan-lin huang'));
  assert.equal(normalize('Zeynep Gümüş'), 'zeynep gumus');
});

test('bareDoi accepts URLs and prefixes, rejects non-DOIs', () => {
  assert.equal(bareDoi('https://doi.org/10.1016/J.CELL.2018.03.039'), '10.1016/j.cell.2018.03.039');
  assert.equal(bareDoi('doi:10.1000/x'), '10.1000/x');
  assert.equal(bareDoi('W123'), null);
  assert.equal(bareDoi(undefined), null);
});

test('cleanTitle strips publisher markup and a trailing period', () => {
  assert.equal(cleanTitle('LIF in <i>LKB1</i>-mutant  cancer.'), 'LIF in LKB1-mutant cancer');
  assert.equal(cleanTitle('Niche in <i>LKB1</i> -Mutant Lung Cancer'), 'Niche in LKB1-Mutant Lung Cancer');
});

test('findSelf falls back to the name when the author id is missing', () => {
  const w = work({ authorships: [author('Kuan-Lin Huang', { position: 'first' })] });
  assert.equal(findSelf(w, SELF).author_position, 'first');
});

test('affiliation gate keeps the PI and rejects a namesake elsewhere', () => {
  assert.equal(passesAffiliationGate(work(), SELF), true);
  const namesake = work({
    authorships: [
      author('Kuan‐lin Huang', {
        id: 'A5032718790',
        institutions: [{ display_name: 'National Cheng Kung University' }],
        raw: ['Department of Electrical Engineering, National Cheng Kung University'],
      }),
    ],
  });
  assert.equal(passesAffiliationGate(namesake, SELF), false);
});

test('affiliation gate reads raw affiliation strings when institutions are empty', () => {
  const w = work({
    authorships: [author('Kuan-lin Huang', { id: 'A5032718790', raw: ['Washington University in St. Louis'] })],
  });
  assert.equal(passesAffiliationGate(w, SELF), true);
});

test('buildPublications holds a namesake paper instead of showing it', () => {
  const namesake = work({
    id: 'https://openalex.org/W2',
    doi: 'https://doi.org/10.1000/two',
    title: 'High-pass sigma-delta modulator',
    authorships: [author('Kuan‐lin Huang', { id: 'A5032718790', institutions: [{ display_name: 'NCKU' }] })],
  });
  const { publications, held } = buildPublications([work(), namesake], SELF);
  assert.deepEqual(publications.map((p) => p.id), ['W1']);
  assert.deepEqual(held.map((h) => h.id), ['W2']);
});

test('buildPublications drops errata, abstracts and datasets silently', () => {
  const types = ['erratum', 'conference-abstract', 'dataset', 'dissertation', 'paratext'];
  const works = types.map((type, i) =>
    work({ id: `https://openalex.org/W9${i}`, doi: `https://doi.org/10.1000/t${i}`, type }),
  );
  const { publications, held } = buildPublications(works, SELF);
  assert.equal(publications.length, 0);
  assert.equal(held.length, 0);
});

test('include overrides the type filter and the gate, and can relabel', () => {
  const dataset = work({
    type: 'dataset',
    authorships: [author('Kuan-lin Huang', { id: 'A5032718790', position: 'first' })],
  });
  const { publications } = buildPublications([dataset], SELF, {
    include: [{ doi: '10.1000/one', as: 'preprint', venue: 'Zenodo' }],
  });
  assert.equal(publications.length, 1);
  assert.equal(publications[0].type, 'preprint');
  assert.equal(publications[0].venue, 'Zenodo');
});

test('exclude wins over everything, by DOI or by OpenAlex id', () => {
  const byDoi = buildPublications([work()], SELF, { exclude: [{ doi: '10.1000/ONE', reason: 'thesis' }] });
  assert.equal(byDoi.publications.length, 0);
  const byId = buildPublications([work()], SELF, { exclude: [{ id: 'W1' }] });
  assert.equal(byId.publications.length, 0);
});

test('a preprint disappears once the published version with the same title exists', () => {
  const preprint = work({
    id: 'https://openalex.org/W3',
    doi: 'https://doi.org/10.1101/pre',
    type: 'preprint',
    title: 'Mutation impact on mRNA versus protein expression',
    publication_date: '2024-01-01',
  });
  const published = work({
    id: 'https://openalex.org/W4',
    doi: 'https://doi.org/10.1093/pub',
    title: 'Mutation Impact on mRNA versus Protein Expression.',
  });
  const alone = buildPublications([preprint], SELF);
  assert.equal(alone.publications.length, 1);
  const both = buildPublications([preprint, published], SELF);
  assert.deepEqual(both.publications.map((p) => p.id), ['W4']);
});

test('duplicate works are emitted once and the list is newest first', () => {
  const older = work({ id: 'https://openalex.org/W5', doi: 'https://doi.org/10.1000/old', title: 'Older', publication_date: '2019-05-01' });
  const { publications } = buildPublications([older, work(), work()], SELF);
  assert.deepEqual(publications.map((p) => p.id), ['W1', 'W5']);
});

test('extras attach code links and co-authorship flags by DOI', () => {
  const middle = work({
    authorships: [
      author('First Author', { position: 'first' }),
      author('Kuan-lin Huang', { id: 'A5032718790', position: 'middle', institutions: SINAI }),
      author('Senior Author', { position: 'last' }),
    ],
  });
  const plain = buildPublications([middle], SELF).publications[0];
  assert.equal(isLabLed(plain), false);
  const flagged = buildPublications([middle], SELF, {
    extras: { '10.1000/one': { coFirst: true, code: 'https://github.com/x/y' } },
  }).publications[0];
  assert.equal(isLabLed(flagged), true);
  assert.equal(flagged.code, 'https://github.com/x/y');
});

test('the PI is marked in the author list and long lists are flagged truncated', () => {
  const p = buildPublications([work()], SELF).publications[0];
  assert.deepEqual(p.authors, [{ name: 'First Author' }, { name: 'Kuan-lin Huang', self: true }]);
  assert.equal(p.authorsTruncated, false);
  const many = work({
    authorships: [
      author('Kuan-lin Huang', { id: 'A5032718790', position: 'first', institutions: SINAI }),
      ...Array.from({ length: 99 }, (_, i) => author(`Author ${i}`)),
    ],
  });
  assert.equal(buildPublications([many], SELF).publications[0].authorsTruncated, true);
});

test('an include entry that never resolves is reported as missing', () => {
  const { missing } = buildPublications([work()], SELF, { include: ['10.9999/not-there'] });
  assert.deepEqual(missing, ['10.9999/not-there']);
});

test('authorsText replaces the author list for consortium papers', () => {
  const p = buildPublications([work()], SELF, {
    extras: { '10.1000/one': { authorsText: 'A Consortium' } },
  }).publications[0];
  assert.equal(p.authorsText, 'A Consortium');
  assert.deepEqual(p.authors, []);
});

test('group names are recognised, people are not', () => {
  for (const name of ['TCGA Analysis Network', "The International Genomics of Alzheimer's Project", 'PCAWG Consortium'])
    assert.equal(isGroupAuthor(name), true, name);
  for (const name of ['Kuan-lin Huang', 'Andrew D. Cherniack', 'Li Ding']) assert.equal(isGroupAuthor(name), false, name);
});

test('a consortium listed first does not hide the real first author', () => {
  const w = work({
    authorships: [
      author('The International Genomics of Alzheimer’s Project', { position: 'first' }),
      author('Kuan-lin Huang', { id: 'A5032718790', position: 'middle', institutions: SINAI }),
      author('Edoardo Marcora'),
      author('Alison Goate', { position: 'last' }),
    ],
  });
  const p = buildPublications([w], SELF).publications[0];
  assert.equal(p.position, 'first');
  assert.deepEqual(p.authors.map((a) => a.name), ['Kuan-lin Huang', 'Edoardo Marcora', 'Alison Goate']);
  assert.deepEqual(p.groups, ['The International Genomics of Alzheimer’s Project']);
  assert.equal(isLabLed(p), true);
});

test('an authors override replaces a list OpenAlex got wrong and still marks the PI', () => {
  const p = buildPublications([work()], SELF, {
    extras: { '10.1000/one': { authors: ['Ninad Oak', 'TCGA Analysis Network', 'Kuan-lin Huang'] } },
  }).publications[0];
  assert.deepEqual(p.authors, [{ name: 'Ninad Oak' }, { name: 'Kuan-lin Huang', self: true }]);
  assert.deepEqual(p.groups, ['TCGA Analysis Network']);
  assert.equal(p.position, 'last');
});

test('a free-copy link is added only for paywalled papers with a repository copy', () => {
  const copy = 'https://europepmc.org/articles/PMC1';
  const build = (extra) => buildPublications([work(extra)], SELF).publications[0];
  assert.equal(build({ open_access: { oa_status: 'green', oa_url: copy } }).freeCopy, copy);
  assert.equal(build({ open_access: { oa_status: 'gold', oa_url: 'https://journal.org/a.pdf' } }).freeCopy, undefined);
  assert.equal(build({ type: 'preprint', open_access: { oa_status: 'green', oa_url: copy } }).freeCopy, undefined);
  assert.equal(build({ open_access: { oa_status: 'closed', oa_url: null } }).freeCopy, undefined);
});

test('only lab-led work that is recent or well cited is selected', () => {
  const rule = { recentMonths: 24, minCitations: 20 };
  const now = new Date('2026-12-23T00:00:00Z');
  const pub = (extra) => ({ position: 'last', date: '2020-06-01', citations: 0, ...extra });
  assert.equal(isSelected(pub({ citations: 20 }), rule, now), true, 'old but cited enough');
  assert.equal(isSelected(pub({ citations: 19 }), rule, now), false, 'old and little cited');
  assert.equal(isSelected(pub({ date: '2025-01-15' }), rule, now), true, 'recent, not yet cited');
  assert.equal(isSelected(pub({ date: '2024-12-22' }), rule, now), false, 'just past the recent window');
  assert.equal(isSelected(pub({ position: 'middle', citations: 900 }), rule, now), false, 'not led by the lab');
  assert.equal(isSelected(pub({ position: 'middle', coFirst: true, citations: 900 }), rule, now), true, 'co-first counts as led');
  assert.equal(isSelected(pub({ citations: undefined }), rule, now), false, 'missing count is zero');
});

test('citation counts are carried into the record', () => {
  assert.equal(buildPublications([work({ cited_by_count: 42 })], SELF).publications[0].citations, 42);
  assert.equal(buildPublications([work()], SELF).publications[0].citations, 0);
});

// --- Added by the 2026-12-31 review: what must never reach the public page. ---

test('an affiliation pattern matches whole words, not a run of letters inside one', () => {
  // The gate used a plain substring test, so a pattern could match across word boundaries
  // or inside a longer word. Matching runs of whole words is what the names now rely on.
  assert.equal(core.matchesAffiliationPhrase('icahn school of medicine at mount sinai', 'mount sinai'), true);
  assert.equal(core.matchesAffiliationPhrase('mount sinaifoundation of elsewhere', 'mount sinai'), false);
  assert.equal(core.matchesAffiliationPhrase('george washington university', 'washington university in st louis'), false);
  assert.equal(core.matchesAffiliationPhrase('mount sinai hospital toronto', 'icahn school of medicine at mount sinai'), false);
});

test('the PI is still recognised at every institution of the lab', () => {
  for (const home of [
    'Icahn School of Medicine at Mount Sinai',
    'Department of Genetics and Genomic Sciences, Icahn School of Medicine at Mount Sinai, New York, NY',
    'Washington University in St. Louis',
    'Wesleyan University',
  ]) {
    const w = work({
      authorships: [author('Kuan-lin Huang', { id: 'A5032718790', institutions: [{ display_name: home }] })],
    });
    assert.equal(passesAffiliationGate(w, FULL_SELF), true, home);
  }
});

test('a ROR id decides the gate before any name is read', () => {
  const byRor = work({
    authorships: [
      author('Kuan-lin Huang', {
        id: 'A5032718790',
        institutions: [{ display_name: 'A name the patterns do not list', ror: 'https://ror.org/04a9tmd77' }],
      }),
    ],
  });
  assert.equal(passesAffiliationGate(byRor, FULL_SELF), true);

  const wrongRor = work({
    authorships: [
      author('Kuan-lin Huang', {
        id: 'A5032718790',
        institutions: [{ display_name: 'Icahn School of Medicine at Mount Sinai', ror: 'https://ror.org/05h7xva58' }],
      }),
    ],
  });
  assert.equal(passesAffiliationGate(wrongRor, FULL_SELF), true, 'a listed ROR still passes');
});

test('a retracted paper is held back, even when it is pinned by hand', () => {
  const retracted = work({
    doi: 'https://doi.org/10.1000/retracted',
    title: 'A result that was later retracted',
    is_retracted: true,
    authorships: [author('Kuan-lin Huang', { id: 'A5032718790', institutions: SINAI, position: 'first' })],
  });
  const plain = buildPublications([retracted], FULL_SELF, {});
  assert.equal(plain.publications.length, 0);
  assert.deepEqual(plain.held.map((h) => h.reason), ['retracted']);

  const pinned = buildPublications([retracted], FULL_SELF, { include: ['10.1000/retracted'] });
  assert.equal(pinned.publications.length, 0, 'include: does not override a retraction');
});

test('the same manuscript posted to two preprint servers is listed once', () => {
  const common = {
    title: 'Pathogenic germline variants in 10,389 cancers: 2026 update',
    type: 'preprint',
    authorships: [author('Kuan-lin Huang', { id: 'A5032718790', institutions: SINAI, position: 'first' })],
  };
  const zenodo = work({ ...common, id: 'https://openalex.org/W1', doi: 'https://doi.org/10.5281/zenodo.1', publication_date: '2026-12-08' });
  const medrxiv = work({ ...common, id: 'https://openalex.org/W2', doi: 'https://doi.org/10.64898/2026.12.18.1', publication_date: '2026-12-21' });
  const { publications } = buildPublications([zenodo, medrxiv], FULL_SELF, {});
  assert.equal(publications.length, 1);
  assert.equal(publications[0].doi, '10.64898/2026.12.18.1', 'the newest posting is kept');
});

test('a preprint retitled on publication is reported, never merged away', () => {
  const base = { authorships: [author('Kuan-lin Huang', { id: 'A5032718790', institutions: SINAI, position: 'first' })] };
  const preprint = work({
    ...base,
    id: 'https://openalex.org/W1',
    doi: 'https://doi.org/10.1101/pre',
    title: 'Germline determinants of treatment response in 10,000 cancers',
    type: 'preprint',
    publication_date: '2026-01-01',
  });
  const published = work({
    ...base,
    id: 'https://openalex.org/W2',
    doi: 'https://doi.org/10.1016/published',
    title: 'Germline determinants of treatment response across 10,000 cancers',
    publication_date: '2026-09-01',
  });
  const { publications, nearDuplicates } = buildPublications([preprint, published], FULL_SELF, {});
  assert.equal(publications.length, 2, 'both stay until a person decides');
  assert.equal(nearDuplicates.length, 1);
  assert.equal(nearDuplicates[0].preprint, '10.1101/pre');
});

test('a link OpenAlex supplies is published only when a reader can follow it', () => {
  const base = { authorships: [author('Kuan-lin Huang', { id: 'A5032718790', institutions: SINAI, position: 'first' })] };
  const noDoi = work({
    ...base,
    doi: null,
    primary_location: { source: { display_name: 'A journal' }, landing_page_url: 'javascript:alert(document.domain)' },
  });
  assert.equal(buildPublications([noDoi], FULL_SELF, {}).publications[0].url, null);

  const green = work({
    ...base,
    doi: 'https://doi.org/10.1000/green',
    open_access: { oa_status: 'green', oa_url: 'javascript:alert(1)' },
  });
  assert.equal(buildPublications([green], FULL_SELF, {}).publications[0].freeCopy, undefined);

  const realGreen = work({
    ...base,
    doi: 'https://doi.org/10.1000/green2',
    open_access: { oa_status: 'green', oa_url: 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC1/' },
  });
  assert.equal(
    buildPublications([realGreen], FULL_SELF, {}).publications[0].freeCopy,
    'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC1/',
  );
});

test('a refresh that collapsed is refused before anything is written', () => {
  assert.equal(core.refuseShrink(79, 79), null);
  assert.equal(core.refuseShrink(79, 72), null, 'a few papers may come and go');
  assert.deepEqual(core.refuseShrink(79, 22), { previousCount: 79, nextCount: 22, floor: 71 });
  assert.deepEqual(core.refuseShrink(79, 0), { previousCount: 79, nextCount: 0, floor: 71 });
  assert.equal(core.refuseShrink(79, 0, { allowShrink: true }), null, '--allow-shrink is the way out');
  assert.equal(core.refuseShrink(0, 0), null, 'the first run has nothing to compare with');
});

test('the shipped overrides name institutions specifically enough to exclude a namesake', () => {
  const self = parse(readFileSync(new URL('../src/data/publication-overrides.yaml', import.meta.url), 'utf8')).self;
  const at = (institution) => ({
    authorships: [author('Kuan-Lin Huang', { id: self.openAlexId, institutions: [{ display_name: institution }] })],
  });
  for (const elsewhere of ['George Washington University', 'Mount Sinai Hospital, Toronto', 'University of Washington']) {
    assert.equal(passesAffiliationGate(at(elsewhere), self), false, elsewhere);
  }
  for (const home of ['Icahn School of Medicine at Mount Sinai', 'Washington University in St. Louis', 'Wesleyan University']) {
    assert.equal(passesAffiliationGate(at(home), self), true, home);
  }
});
