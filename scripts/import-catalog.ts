/**
 * Builds data/catalog.json — the list of uniques that count toward the grail.
 *
 *   npm run import-catalog -- trade [--retired data/retired.txt]
 *   npm run import-catalog -- file path/to/list.json     ([{name,itemClass,baseType?}, ...] or {items:[...]})
 *
 * `trade` pulls GGG's trade-site item list (has every unique, INCLUDING retired/drop-disabled ones),
 * so supply a retired list (one name per line) or use the Exclude overrides to remove them.
 * Review the output before trusting it: no automatic source here is guaranteed to match 3.30 exactly.
 */
import fs from 'node:fs';

const [mode = 'trade', ...rest] = process.argv.slice(2);
const arg = (f: string) => { const i = rest.indexOf(f); return i >= 0 ? rest[i + 1] : undefined; };
const UA = `OAuth grailtracker/0.1.0 (contact: ${process.env.CONTACT_EMAIL ?? 'unknown@example.com'})`;
type Item = { name: string; itemClass: string; baseType?: string };
let items: Item[] = [];

if (mode === 'trade') {
  const res = await fetch('https://www.pathofexile.com/api/trade/data/items', { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`trade data ${res.status}`);
  const j: any = await res.json();
  for (const g of j.result ?? []) for (const e of g.entries ?? []) {
    if (e.flags?.unique && e.name) items.push({ name: e.name, itemClass: g.label ?? 'Other', baseType: e.type });
  }
} else if (mode === 'file') {
  const j = JSON.parse(fs.readFileSync(rest[0], 'utf8'));
  items = Array.isArray(j) ? j : j.items;
} else throw new Error('mode must be trade|file');

const retired = new Set((arg('--retired') ? fs.readFileSync(arg('--retired')!, 'utf8').split(/\r?\n/) : []).map((s) => s.trim()).filter(Boolean));
// Collapse duplicates by name (variants/alternate bases share a grail slot) — keep first base type.
const byName = new Map<string, Item>();
for (const i of items) if (!retired.has(i.name) && !byName.has(i.name)) byName.set(i.name, i);
const out = { generated: new Date().toISOString().slice(0, 10), items: [...byName.values()].sort((a, b) => a.itemClass.localeCompare(b.itemClass) || a.name.localeCompare(b.name)) };
fs.writeFileSync('data/catalog.json', JSON.stringify(out, null, 1));
console.log(`Wrote data/catalog.json with ${out.items.length} uniques (${retired.size} retired names removed).`);
