import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';

fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
export const db = new DatabaseSync(config.dbPath);
db.exec(`
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS accounts (
  name TEXT PRIMARY KEY,
  access_token TEXT, refresh_token TEXT, expires_at INTEGER,
  last_sync INTEGER, last_error TEXT, item_count INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS holdings (
  account TEXT NOT NULL, source_type TEXT NOT NULL, source TEXT NOT NULL,
  slot TEXT, item_name TEXT NOT NULL, base_type TEXT, icon TEXT
);
CREATE INDEX IF NOT EXISTS idx_hold_item ON holdings(item_name);
CREATE INDEX IF NOT EXISTS idx_hold_acct ON holdings(account);
CREATE TABLE IF NOT EXISTS overrides (
  item_name TEXT PRIMARY KEY, mode TEXT NOT NULL CHECK (mode IN ('include','exclude')),
  item_class TEXT, note TEXT
);
`);
export type Holding = { account: string; source_type: 'stash' | 'character'; source: string; slot: string | null; item_name: string; base_type: string | null; icon: string | null };
