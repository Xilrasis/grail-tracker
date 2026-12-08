import express from 'express';
import { config } from './config.js';
import { db } from './db.js';
import { effectiveCatalog, loadBaseCatalog } from './catalog.js';
import { registerAuthRoutes } from './oauth.js';
import { startPoller, syncAll } from './poller.js';

const app = express();
app.use(express.json());
app.use(express.static('public'));
registerAuthRoutes(app);

if (config.mock) {
  for (const n of ['Alice', 'Bob', 'Cara'])
    db.prepare('INSERT OR IGNORE INTO accounts(name, access_token, refresh_token, expires_at) VALUES (?,?,?,?)').run(n, n, n, Date.now() + 1e9);
}

app.get('/api/grail', (_req, res) => {
  const cat = effectiveCatalog();
  const holds = db.prepare('SELECT * FROM holdings').all() as any[];
  const by = new Map<string, any[]>();
  const icons = new Map<string, string>();
  for (const h of holds) {
    if (!by.has(h.item_name)) by.set(h.item_name, []);
    by.get(h.item_name)!.push({ account: h.account, type: h.source_type, source: h.source, slot: h.slot });
    if (h.icon) icons.set(h.item_name, h.icon);
  }
  const classes = new Map<string, any[]>();
  let owned = 0;
  for (const c of cat) {
    const copies = by.get(c.name) ?? [];
    if (copies.length) owned++;
    if (!classes.has(c.itemClass)) classes.set(c.itemClass, []);
    classes.get(c.itemClass)!.push({ name: c.name, baseType: c.baseType, icon: c.icon ?? icons.get(c.name) ?? null, copies });
  }
  const names = new Set(cat.map((c) => c.name));
  const unknown = [...by.keys()].filter((n) => !names.has(n)).sort(); // found in-game but not in catalog
  const accounts = db.prepare('SELECT name, last_sync, last_error, item_count FROM accounts ORDER BY name').all();
  res.json({
    league: config.league, total: cat.length, owned,
    catalog: { source: loadBaseCatalog().source, generated: loadBaseCatalog().generated ?? null },
    classes: [...classes.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([name, items]) => ({ name, items: items.sort((a, b) => a.name.localeCompare(b.name)) })),
    unknown, accounts,
  });
});

// ---- Admin (Bearer ADMIN_TOKEN) ----
const admin: express.RequestHandler = (req, res, next) => {
  if (!config.adminToken || config.adminToken === 'change-me' && !config.mock) return res.status(503).json({ error: 'Set ADMIN_TOKEN' });
  if (req.headers.authorization !== `Bearer ${config.adminToken}`) return res.status(401).json({ error: 'unauthorized' });
  next();
};
app.get('/api/admin/overrides', admin, (_req, res) => res.json(db.prepare('SELECT * FROM overrides ORDER BY item_name').all()));
app.post('/api/admin/overrides', admin, (req, res) => {
  const { item_name, mode, item_class, note } = req.body ?? {};
  if (!item_name || !['include', 'exclude'].includes(mode)) return res.status(400).json({ error: 'item_name and mode (include|exclude) required' });
  db.prepare(`INSERT INTO overrides(item_name, mode, item_class, note) VALUES (?,?,?,?)
    ON CONFLICT(item_name) DO UPDATE SET mode=excluded.mode, item_class=excluded.item_class, note=excluded.note`).run(item_name, mode, item_class ?? null, note ?? null);
  res.json({ ok: true });
});
app.delete('/api/admin/overrides/:name', admin, (req, res) => { db.prepare('DELETE FROM overrides WHERE item_name=?').run(req.params.name); res.json({ ok: true }); });
app.post('/api/admin/sync', admin, (_req, res) => { syncAll(); res.json({ started: true }); });

app.listen(config.port, () => {
  console.log(`Grail tracker on ${config.baseUrl} (port ${config.port})${config.mock ? '  [MOCK MODE]' : ''}`);
  startPoller();
});
