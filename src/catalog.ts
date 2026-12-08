import fs from 'node:fs';
import { db } from './db.js';

export type CatItem = { name: string; itemClass: string; baseType?: string; icon?: string };

export function loadBaseCatalog(): { items: CatItem[]; source: string; generated?: string } {
  const f = fs.existsSync('data/catalog.json') ? 'data/catalog.json' : 'data/catalog.seed.json';
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  return { items: j.items as CatItem[], source: f, generated: j.generated };
}

/** Base catalog + admin overrides. 'exclude' removes an item; 'include' adds (or re-adds) one. */
export function effectiveCatalog(): CatItem[] {
  const base = new Map(loadBaseCatalog().items.map((i) => [i.name, i]));
  const ov = db.prepare('SELECT * FROM overrides').all() as { item_name: string; mode: string; item_class: string | null }[];
  for (const o of ov) {
    if (o.mode === 'exclude') base.delete(o.item_name);
    else if (!base.has(o.item_name)) base.set(o.item_name, { name: o.item_name, itemClass: o.item_class || 'Other' });
  }
  return [...base.values()];
}
