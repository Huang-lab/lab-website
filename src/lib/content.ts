// Collections in the order their entries appear in the YAML file.
// (Astro returns collection entries in no guaranteed order.)

import { getCollection, type CollectionKey } from 'astro:content';

export async function inFileOrder<K extends CollectionKey>(name: K) {
  const entries = await getCollection(name);
  return entries.sort((a, b) => a.data.order - b.data.order);
}
