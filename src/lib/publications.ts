// Read-side helpers for the generated publication list (src/data/publications.json).

import { getCollection } from 'astro:content';
import data from '../data/publications.json';
import { bareDoi, isLabLed, isSelected, normalize } from '../../scripts/lib/pubs-core.mjs';
import { site } from '../site.config';

export interface Author {
  name: string;
  self?: boolean;
}

export interface Publication {
  id: string;
  doi: string | null;
  title: string;
  year: number;
  date: string;
  type: string;
  venue: string | null;
  url: string | null;
  authors: Author[];
  authorsTruncated: boolean;
  position: string | null;
  corresponding: boolean;
  citations?: number;
  freeCopy?: string;
  code?: string;
  links?: { label: string; url: string }[];
  coFirst?: boolean;
  coCorresponding?: boolean;
  authorsText?: string;
  groups?: string[];
}

/** Every paper in the generated file. Pages show `selected`; this is for looking papers up. */
export const publications = data.publications as Publication[];

/** The papers the site shows, newest first. The rule is `selection` in src/site.config.ts. */
export const selected = publications.filter((publication) => isSelected(publication, site.selection));

/** The same papers, most cited first. */
export const mostCited = [...selected].sort((a, b) => (b.citations ?? 0) - (a.citations ?? 0));

export { isLabLed };

const byDoiIndex = new Map(publications.filter((p) => p.doi).map((p) => [p.doi as string, p]));

/** Look a paper up by DOI. Throws with the offending DOI so a bad reference fails the build. */
export function byDoi(doi: string, usedIn: string): Publication {
  const publication = byDoiIndex.get(bareDoi(doi) ?? '');
  if (!publication) {
    throw new Error(
      `${usedIn} refers to DOI "${doi}", which is not in src/data/publications.json. ` +
        'Fix the DOI, or add it under `include:` in src/data/publication-overrides.yaml and run `npm run pubs`.',
    );
  }
  return publication;
}

/** When each lab member's name should be highlighted: normalized name -> [first year, last year]. */
export type LabYears = Map<string, [number, number]>;

const PUBLICATION_LAG = 3; // papers keep appearing for a few years after someone leaves

/** Everyone who is or was in the lab, with the years their papers can carry the lab's name.
 *  The window stops a namesake on an older paper from being highlighted by mistake. */
export async function labMemberNames(): Promise<LabYears> {
  const years: LabYears = new Map();
  const add = (names: string[], window: [number, number]) => {
    for (const name of names) years.set(normalize(name.split(',')[0]), window);
  };
  for (const { data: person } of await getCollection('team')) {
    add([person.name, ...person.pubName], [site.founded, Infinity]);
  }
  for (const { data: person } of await getCollection('alumni')) {
    const found = person.years.match(/\d{4}/g)?.map(Number) ?? [site.founded];
    const start = /^\s*[–-]/.test(person.years) ? site.founded : Math.min(...found); // "–2026": start unknown
    add([person.name, ...person.pubName], [start, Math.max(...found) + PUBLICATION_LAG]);
  }
  return years;
}

export type AuthorPart = { text: string; kind: 'self' | 'lab' | 'plain' | 'gap' };

const MAX_FULL = 10; // author lists up to this long are shown whole

/** The author line: the PI always marked, lab members marked on lab-led papers,
 *  and long lists shortened to first three … highlighted … last. */
export function authorParts(publication: Publication, labNames: LabYears): AuthorPart[] {
  if (publication.authorsText) return [{ text: publication.authorsText, kind: 'plain' }];
  const highlightLab = isLabLed(publication);
  const inLab = (name: string) => {
    const window = labNames.get(normalize(name));
    return Boolean(window) && publication.year >= window![0] && publication.year <= window![1];
  };
  const parts: AuthorPart[] = publication.authors.map((author) => ({
    text: author.name,
    kind: author.self ? 'self' : highlightLab && inLab(author.name) ? 'lab' : 'plain',
  }));
  const groups: AuthorPart[] = (publication.groups ?? []).map((text) => ({ text, kind: 'plain' }));
  if (parts.length <= MAX_FULL) return [...parts, ...groups];

  const lastIndex = parts.length - 1;
  const keep = new Set<number>([0, 1, 2]);
  parts.forEach((part, index) => {
    if (part.kind !== 'plain') keep.add(index);
  });
  if (!publication.authorsTruncated) keep.add(lastIndex);

  const shortened: AuthorPart[] = [];
  let previous = -1;
  for (const index of [...keep].sort((a, b) => a - b)) {
    if (index !== previous + 1) shortened.push({ text: '…', kind: 'gap' });
    shortened.push(parts[index]);
    previous = index;
  }
  if (previous !== lastIndex || publication.authorsTruncated) {
    shortened.push({ text: publication.authorsTruncated ? '… et al.' : '…', kind: 'gap' });
  }
  return [...shortened, ...groups];
}

/** Marks shown after the PI's name: * co-first, # co-corresponding. */
export function selfMarks(publication: Publication): string {
  return `${publication.coFirst ? '*' : ''}${publication.coCorresponding ? '#' : ''}`;
}

export function groupByYear(list: Publication[]): [number, Publication[]][] {
  const groups = new Map<number, Publication[]>();
  for (const publication of list) {
    const group = groups.get(publication.year) ?? [];
    group.push(publication);
    groups.set(publication.year, group);
  }
  return [...groups.entries()].sort((a, b) => b[0] - a[0]);
}
