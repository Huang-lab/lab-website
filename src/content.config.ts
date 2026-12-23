// Schemas for the hand-edited data files in src/data/.
// A typo or a missing field stops the build with a message naming the file and the field,
// so a broken edit can never reach the live site.

import { defineCollection } from 'astro:content';
import { file } from 'astro/loaders';
import { z } from 'astro/zod';
import { parse } from 'yaml';

/**
 * Load a YAML list and remember each entry's position, so pages can show entries in file order.
 * Entries without an `id` are numbered, for lists where nobody should have to invent one.
 */
const list = (path: string) =>
  file(path, {
    parser: (text) =>
      (parse(text) as Record<string, unknown>[]).map((entry, order) => ({ id: `entry-${order}`, ...entry, order })),
  });

const link = z.object({ label: z.string(), url: z.url() }).strict();
const doi = z.string().regex(/^10\.\d{4,9}\/\S+$/, 'must be a bare DOI such as 10.1016/j.cell.2018.03.039');

const team = defineCollection({
  loader: list('src/data/team.yaml'),
  schema: ({ image }) =>
    z
      .object({
        id: z.string(),
        order: z.number(),
        name: z.string(),
        role: z.string(),
        aka: z.string().optional(),
        photo: image().optional(),
        pi: z.boolean().default(false),
        bio: z.string(),
        more: z.string().optional(),
        links: z.array(link).default([]),
        pubName: z.array(z.string()).default([]),
      })
      .strict(),
});

const alumni = defineCollection({
  loader: list('src/data/alumni.yaml'),
  schema: z
    .object({
      id: z.string(),
      order: z.number(),
      name: z.string(),
      position: z.string(),
      where: z.string(),
      years: z.coerce.string(),
      next: z.string().optional(),
      url: z.url().optional(),
      pubName: z.array(z.string()).default([]),
    })
    .strict(),
});

const research = defineCollection({
  loader: list('src/data/research.yaml'),
  schema: z
    .object({
      id: z.string(),
      order: z.number(),
      title: z.string(),
      short: z.string(),
      summary: z.string(),
      papers: z.array(doi).max(3).default([]),
    })
    .strict(),
});

const software = defineCollection({
  loader: list('src/data/software.yaml'),
  schema: z
    .object({
      id: z.string(),
      order: z.number(),
      name: z.string(),
      group: z.enum(['Genomics tools', 'AI agents', 'Web apps', 'Data resources']),
      language: z.string().optional(),
      tagline: z.string(),
      description: z.string(),
      code: z.url().optional(),
      web: z.url().optional(),
      data: z.url().optional(),
      papers: z.array(doi).default([]),
    })
    .strict(),
});

const press = defineCollection({
  loader: list('src/data/press.yaml'),
  schema: z
    .object({
      id: z.string(),
      order: z.number(),
      // A full date, or just the year for a story that prints no day (YAML reads a bare year as a number).
      date: z.coerce
        .string()
        .regex(/^\d{4}(-\d{2}-\d{2})?$/, 'must be a date written as YYYY-MM-DD, such as 2024-02-28, or just the year')
        .refine((value) => !Number.isNaN(Date.parse(value)), 'is not a real date'),
      outlet: z.string(),
      title: z.string(),
      url: z.url(),
      paper: doi.optional(),
      topic: z.string().optional(),
    })
    .strict(),
});

export const collections = { team, alumni, research, software, press };
