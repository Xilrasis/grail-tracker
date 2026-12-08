import { config, userAgent } from './config.js';

const API = 'https://api.pathofexile.com';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export type GggItem = {
  id?: string; name?: string; typeLine?: string; baseType?: string; frameType?: number;
  icon?: string; inventoryId?: string; socketedItems?: GggItem[]; x?: number; y?: number;
};
export type StashTab = { id: string; name: string; type: string; children?: StashTab[] };

export interface GggClient {
  listStashTabs(token: string): Promise<StashTab[]>;
  getStashItems(token: string, tabId: string, subId?: string): Promise<GggItem[]>;
  listCharacters(token: string): Promise<{ name: string; league?: string }[]>;
  getCharacter(token: string, name: string): Promise<GggItem[]>;
}

// Politeness delay between calls + Retry-After handling. GGG publishes rate-limit
// headers (X-Rate-Limit-*); this simple throttle stays well under typical limits.
let lastCall = 0;
async function call(token: string, path: string): Promise<any> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const wait = lastCall + 1500 - Date.now();
    if (wait > 0) await sleep(wait);
    lastCall = Date.now();
    const res = await fetch(API + path, { headers: { Authorization: `Bearer ${token}`, 'User-Agent': userAgent } });
    if (res.status === 429) {
      const ra = Number(res.headers.get('retry-after') ?? 30);
      console.warn(`429 on ${path}, backing off ${ra}s`);
      await sleep(ra * 1000);
      continue;
    }
    if (!res.ok) throw new Error(`${res.status} ${res.statusText} on ${path}: ${(await res.text()).slice(0, 200)}`);
    return res.json();
  }
  throw new Error(`Rate limited repeatedly on ${path}`);
}

const L = () => encodeURIComponent(config.league);

export const realClient: GggClient = {
  async listStashTabs(t) { return (await call(t, `/stash/${L()}`)).stashes ?? []; },
  async getStashItems(t, id, sub) {
    const p = sub ? `/stash/${L()}/${id}/${sub}` : `/stash/${L()}/${id}`;
    const j = await call(t, p);
    return j.stash?.items ?? [];
  },
  async listCharacters(t) { return (await call(t, '/character')).characters ?? []; },
  async getCharacter(t, name) {
    const c = (await call(t, `/character/${encodeURIComponent(name)}`)).character ?? {};
    return [...(c.equipment ?? []), ...(c.inventory ?? []), ...(c.jewels ?? [])];
  },
};

// ---------- Mock client for local testing (MOCK=1) ----------
const MOCK_POOL = ['Headhunter', 'Mageblood', 'Shavronne\'s Wrappings', 'Tabula Rasa', 'Kaom\'s Heart', 'Atziri\'s Disfavour',
  'Doryani\'s Catalyst', 'The Squire', 'Dying Sun', 'Briskwrap', 'Ahn\'s Might', 'Starforge'];
function hash(s: string) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
const mk = (name: string, inv?: string): GggItem => ({ id: name + Math.random(), name, typeLine: 'Mock Base', frameType: 3, icon: '', inventoryId: inv });
export const mockClient: GggClient = {
  async listStashTabs() { return [{ id: 't1', name: 'Uniques', type: 'NormalStash' }, { id: 't2', name: 'Folder', type: 'Folder', children: [{ id: 't3', name: 'Sub', type: 'PremiumStash' }] }]; },
  async getStashItems(token, id, sub) {
    const h = hash(token + id + (sub ?? ''));
    return [mk(MOCK_POOL[h % 12]), mk(MOCK_POOL[(h >>> 3) % 12]), { id: 'x', name: 'Rare Thing', frameType: 2 }];
  },
  async listCharacters(token) { return [{ name: token + '_Marauder', league: config.league }, { name: token + '_Witch', league: 'Standard' }]; },
  async getCharacter(token, name) { const h = hash(name); return [mk(MOCK_POOL[h % 12], 'Helm'), mk(MOCK_POOL[(h >>> 5) % 12], 'Amulet')]; },
};
export const ggg: GggClient = config.mock ? mockClient : realClient;
