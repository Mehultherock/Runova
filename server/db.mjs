import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const { Pool } = pg;
const rawDatabaseUrl = (process.env.DATABASE_URL ?? "").trim();
const looksLikePostgres = /^postgres(?:ql)?:\/\/\S+$/.test(rawDatabaseUrl);
export let backend = looksLikePostgres ? "postgres" : "sqlite";

let pool = null;
let sqlite = null;

function pgParams(sql, params) {
  let i = 0;
  return { text: sql.replace(/\?/g, () => `$${++i}`), values: params };
}

export async function initDb() {
  if (backend === "postgres") {
   try {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: Number(process.env.DATABASE_POOL_MAX ?? 20),
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
      ssl: process.env.DATABASE_SSL === "require" ? { rejectUnauthorized: false } : undefined,
    });
    await pool.query(`
      CREATE TABLE IF NOT EXISTS accounts (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL, email TEXT,
        sign_up_no TEXT NOT NULL UNIQUE, password_hash TEXT, roles TEXT NOT NULL DEFAULT '["Player"]',
        under18 BOOLEAN NOT NULL DEFAULT false, created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS accounts_phone_idx ON accounts(phone);
      CREATE INDEX IF NOT EXISTS accounts_signup_idx ON accounts(sign_up_no);
      CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY, account_id TEXT NOT NULL, expires_at BIGINT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);
      CREATE TABLE IF NOT EXISTS datasets (
        account_id TEXT PRIMARY KEY, data JSONB NOT NULL, updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS public_matches (
        match_id TEXT PRIMARY KEY, account_id TEXT NOT NULL, data JSONB NOT NULL, updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS public_matches_account_idx ON public_matches(account_id);
      CREATE TABLE IF NOT EXISTS public_tournaments (
        tournament_id TEXT PRIMARY KEY, account_id TEXT NOT NULL, data JSONB NOT NULL, updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS otp_codes (
        phone TEXT PRIMARY KEY, code TEXT NOT NULL, expires_at BIGINT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS counters (
        name TEXT PRIMARY KEY, value BIGINT NOT NULL
      );
      INSERT INTO counters (name, value) VALUES ('account', 1000) ON CONFLICT (name) DO NOTHING;
      CREATE TABLE IF NOT EXISTS avatars (
        id TEXT PRIMARY KEY, user_id TEXT NOT NULL, image_url TEXT NOT NULL, style TEXT NOT NULL,
        options JSONB NOT NULL DEFAULT '{}'::jsonb, is_active BOOLEAN NOT NULL DEFAULT false, created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS ai_usage (
        user_id TEXT NOT NULL, day TEXT NOT NULL, kind TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (user_id, day, kind)
      );
      CREATE TABLE IF NOT EXISTS player_stats_cache (
        player_id TEXT NOT NULL, scope TEXT NOT NULL, filters_hash TEXT NOT NULL,
        data JSONB NOT NULL, updated_at TEXT NOT NULL,
        PRIMARY KEY (player_id, scope, filters_hash)
      );
    `);
    return;
   } catch (error) {
    console.warn("Postgres unavailable, falling back to SQLite:", error?.message ?? error);
    pool = null;
    backend = "sqlite";
   }
  }
  const dbPath = process.env.RUNOVA_DB ?? path.join(process.cwd(), "data", "runova.db");
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  sqlite = new DatabaseSync(dbPath);
  sqlite.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL, email TEXT,
      sign_up_no TEXT NOT NULL UNIQUE, password_hash TEXT, roles TEXT NOT NULL DEFAULT '["Player"]',
      under18 INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS accounts_phone_idx ON accounts(phone);
    CREATE INDEX IF NOT EXISTS accounts_signup_idx ON accounts(sign_up_no);
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY, account_id TEXT NOT NULL, expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);
    CREATE TABLE IF NOT EXISTS datasets (
      account_id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS public_matches (
      match_id TEXT PRIMARY KEY, account_id TEXT NOT NULL, data TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS public_matches_account_idx ON public_matches(account_id);
    CREATE TABLE IF NOT EXISTS public_tournaments (
      tournament_id TEXT PRIMARY KEY, account_id TEXT NOT NULL, data TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS otp_codes (
      phone TEXT PRIMARY KEY, code TEXT NOT NULL, expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS counters (
      name TEXT PRIMARY KEY, value INTEGER NOT NULL
    );
    INSERT OR IGNORE INTO counters (name, value) VALUES ('account', 1000);
    CREATE TABLE IF NOT EXISTS avatars (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL, image_url TEXT NOT NULL, style TEXT NOT NULL,
      options TEXT NOT NULL DEFAULT '{}', is_active INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS ai_usage (
      user_id TEXT NOT NULL, day TEXT NOT NULL, kind TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (user_id, day, kind)
    );
    CREATE TABLE IF NOT EXISTS player_stats_cache (
      player_id TEXT NOT NULL, scope TEXT NOT NULL, filters_hash TEXT NOT NULL,
      data TEXT NOT NULL, updated_at TEXT NOT NULL,
      PRIMARY KEY (player_id, scope, filters_hash)
    );
  `);
}

export async function all(sql, params = []) {
  if (backend === "postgres") {
    const { rows } = await pool.query(pgParams(sql, params)); return rows;
  }
  return sqlite.prepare(sql).all(...params.map((v) => (typeof v === "boolean" ? (v ? 1 : 0) : v)));
}
export async function one(sql, params = []) {
  const rows = await all(sql, params); return rows[0] ?? null;
}
export async function run(sql, params = []) {
  if (backend === "postgres") {
    await pool.query(pgParams(sql, params)); return;
  }
  sqlite.prepare(sql).run(...params.map((v) => (typeof v === "boolean" ? (v ? 1 : 0) : v)));
}
export async function close() {
  if (pool) await pool.end();
  if (sqlite) sqlite.close();
}
