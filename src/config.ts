import fs from 'node:fs';

// Minimal .env loader (no dependency)
if (fs.existsSync('.env')) {
  for (const line of fs.readFileSync('.env', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !line.trim().startsWith('#') && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
}
const e = process.env;
export const config = {
  port: Number(e.PORT ?? 3000),
  baseUrl: (e.BASE_URL ?? 'http://127.0.0.1:3000').replace(/\/$/, ''),
  dbPath: e.DB_PATH ?? './data/grail.sqlite',
  adminToken: e.ADMIN_TOKEN ?? '',
  league: e.LEAGUE ?? 'MockLeague',
  pollMinutes: Number(e.POLL_MINUTES ?? 10),
  clientId: e.GGG_CLIENT_ID ?? '',
  clientSecret: e.GGG_CLIENT_SECRET ?? '',
  contactEmail: e.CONTACT_EMAIL ?? 'unknown@example.com',
  mock: e.MOCK === '1' || process.argv.includes('--mock'),
  scopes: 'account:profile account:stashes account:characters',
};
export const userAgent = `OAuth ${config.clientId || 'grailtracker'}/0.1.0 (contact: ${config.contactEmail})`;
