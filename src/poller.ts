import { config } from './config.js';
import { db } from './db.js';
import { ggg, type GggItem, type StashTab } from './ggg.js';
import { getAccessToken } from './oauth.js';

type Row = [string, string, string, string | null, string, string | null, string | null];

function uniquesIn(items: GggItem[], out: GggItem[] = []) {
  for (const it of items) {
    if ((it.frameType === 3 || it.frameType === 9) && it.name) out.push(it); // 3 = unique, 9 = relic
    if (it.socketedItems?.length) uniquesIn(it.socketedItems, out);
  }
  return out;
}
const clean = (n: string) => n.replace(/^<<.*?>>/g, '').trim();

async function syncAccount(name: string) {
  const token = await getAccessToken(name);
  const rows: Row[] = [];

  const walk = async (tabs: StashTab[], parent?: StashTab) => {
    for (const tab of tabs) {
      if (tab.children?.length) { await walk(tab.children, tab); }
      if (tab.type === 'Folder') continue;
      const items = await ggg.getStashItems(token, parent ? parent.id : tab.id, parent ? tab.id : undefined);
      for (const it of uniquesIn(items)) rows.push([name, 'stash', tab.name, null, clean(it.name!), it.baseType ?? it.typeLine ?? null, it.icon ?? null]);
    }
  };
  await walk(await ggg.listStashTabs(token));

  for (const c of await ggg.listCharacters(token)) {
    if (c.league && c.league !== config.league) continue;
    for (const it of uniquesIn(await ggg.getCharacter(token, c.name)))
      rows.push([name, 'character', c.name, it.inventoryId ?? null, clean(it.name!), it.baseType ?? it.typeLine ?? null, it.icon ?? null]);
  }

  // Replace this account's holdings atomically only after a fully successful fetch.
  db.exec('BEGIN');
  try {
    db.prepare('DELETE FROM holdings WHERE account=?').run(name);
    const ins = db.prepare('INSERT INTO holdings VALUES (?,?,?,?,?,?,?)');
    for (const r of rows) ins.run(...r);
    db.prepare('UPDATE accounts SET last_sync=?, last_error=NULL, item_count=? WHERE name=?').run(Date.now(), rows.length, name);
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}

let running = false;
export async function syncAll() {
  if (running) return; running = true;
  try {
    for (const a of db.prepare('SELECT name FROM accounts').all() as { name: string }[]) {
      try { await syncAccount(a.name); console.log(`synced ${a.name}`); }
      catch (e: any) {
        console.error(`sync failed for ${a.name}:`, e.message);
        db.prepare('UPDATE accounts SET last_error=? WHERE name=?').run(String(e.message).slice(0, 300), a.name);
      }
    }
  } finally { running = false; }
}
export function startPoller() {
  setTimeout(syncAll, 2000);
  setInterval(syncAll, config.pollMinutes * 60_000);
}
