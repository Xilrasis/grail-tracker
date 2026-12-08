import crypto from 'node:crypto';
import type { Express } from 'express';
import { config, userAgent } from './config.js';
import { db } from './db.js';

const b64 = (b: Buffer) => b.toString('base64url');
const pending = new Map<string, { verifier: string; at: number }>();
const redirectUri = () => `${config.baseUrl}/auth/callback`;

export type Tokens = { access_token: string; refresh_token: string; expires_in: number };

async function tokenRequest(params: Record<string, string>): Promise<Tokens> {
  const body = new URLSearchParams({ client_id: config.clientId, ...params });
  if (config.clientSecret) body.set('client_secret', config.clientSecret);
  const res = await fetch('https://www.pathofexile.com/oauth/token', {
    method: 'POST', body, headers: { 'User-Agent': userAgent, 'Content-Type': 'application/x-www-form-urlencoded' },
  });
  if (!res.ok) throw new Error(`token endpoint ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json() as Promise<Tokens>;
}

export function saveTokens(name: string, t: Tokens) {
  db.prepare(`INSERT INTO accounts(name, access_token, refresh_token, expires_at) VALUES (?,?,?,?)
    ON CONFLICT(name) DO UPDATE SET access_token=excluded.access_token, refresh_token=excluded.refresh_token, expires_at=excluded.expires_at, last_error=NULL`)
    .run(name, t.access_token, t.refresh_token, Date.now() + t.expires_in * 1000);
}

/** Returns a valid access token for the account, refreshing if within 2 minutes of expiry. */
export async function getAccessToken(name: string): Promise<string> {
  const a = db.prepare('SELECT * FROM accounts WHERE name=?').get(name) as any;
  if (!a) throw new Error('unknown account');
  if (config.mock) return name;
  if (a.expires_at - Date.now() > 120_000) return a.access_token;
  const t = await tokenRequest({ grant_type: 'refresh_token', refresh_token: a.refresh_token });
  saveTokens(name, t);
  return t.access_token;
}

export function registerAuthRoutes(app: Express) {
  app.get('/auth/login', (_req, res) => {
    if (!config.clientId) return res.status(500).send('GGG_CLIENT_ID is not set. See README.');
    const verifier = b64(crypto.randomBytes(48));
    const state = b64(crypto.randomBytes(16));
    pending.set(state, { verifier, at: Date.now() });
    for (const [k, v] of pending) if (Date.now() - v.at > 10 * 60_000) pending.delete(k);
    const u = new URL('https://www.pathofexile.com/oauth/authorize');
    u.search = new URLSearchParams({
      client_id: config.clientId, response_type: 'code', scope: config.scopes, state,
      redirect_uri: redirectUri(), code_challenge: b64(crypto.createHash('sha256').update(verifier).digest()), code_challenge_method: 'S256',
    }).toString();
    res.redirect(u.toString());
  });

  app.get('/auth/callback', async (req, res) => {
    try {
      const state = String(req.query.state ?? ''); const code = String(req.query.code ?? '');
      const p = pending.get(state); pending.delete(state);
      if (!p || !code) return res.status(400).send('Invalid or expired login attempt. Try again.');
      const t = await tokenRequest({ grant_type: 'authorization_code', code, redirect_uri: redirectUri(), scope: config.scopes, code_verifier: p.verifier });
      const prof = await fetch('https://api.pathofexile.com/profile', { headers: { Authorization: `Bearer ${t.access_token}`, 'User-Agent': userAgent } });
      if (!prof.ok) throw new Error(`profile ${prof.status}`);
      const name = ((await prof.json()) as any).name as string;
      saveTokens(name, t);
      res.redirect('/?connected=' + encodeURIComponent(name));
    } catch (e: any) { console.error(e); res.status(500).send('Login failed: ' + e.message); }
  });
}
