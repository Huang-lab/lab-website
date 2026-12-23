// Press coverage from src/data/press.yaml, newest first, each with the paper it is about.

import { getCollection } from 'astro:content';
import { byDoi } from './publications';

const formatter = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });

export async function pressStories() {
  const entries = await getCollection('press');
  return entries
    .map(({ data }) => ({
      ...data,
      year: Number(data.date.slice(0, 4)),
      // A story dated with only a year shows the year, and sorts after the dated stories of that year.
      day: data.date.length === 4 ? data.date : formatter.format(new Date(`${data.date}T00:00:00Z`)),
      paper: data.paper ? byDoi(data.paper, `press.yaml (${data.title})`) : undefined,
    }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export type PressStory = Awaited<ReturnType<typeof pressStories>>[number];

/** The newest stories, at most one per paper or topic, so the home page shows a range of work. */
export function headlines(stories: PressStory[], count: number): PressStory[] {
  const seen = new Set<string>();
  return stories
    .filter((story) => {
      const key = story.paper?.doi ?? story.topic ?? story.url;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, count);
}
