-- RUNOVA PostgreSQL production schema — target: 10,000,000+ accounts
-- Apply with: psql "$DATABASE_URL" -f database/postgres.sql
-- Declarative hash partitioning keeps indexes and tables manageable at large scale.

CREATE TABLE IF NOT EXISTS accounts (
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  sign_up_no TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  roles JSONB NOT NULL DEFAULT '["Player"]'::jsonb,
  under18 BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (id)
) PARTITION BY HASH (id);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT NOT NULL,
  account_id TEXT NOT NULL,
  expires_at BIGINT NOT NULL,
  PRIMARY KEY (token, account_id)
) PARTITION BY HASH (account_id);

CREATE TABLE IF NOT EXISTS datasets (
  account_id TEXT NOT NULL PRIMARY KEY,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
) PARTITION BY HASH (account_id);

CREATE TABLE IF NOT EXISTS otp_codes (
  phone TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  expires_at BIGINT NOT NULL
);

-- Atomic RNV sequence — O(1) registration at any scale.
CREATE TABLE IF NOT EXISTS counters (
  name TEXT PRIMARY KEY,
  value BIGINT NOT NULL
);
INSERT INTO counters (name, value) VALUES ('account', 1000) ON CONFLICT (name) DO NOTHING;

DO $$
BEGIN
  FOR i IN 0..15 LOOP
    EXECUTE format('CREATE TABLE IF NOT EXISTS accounts_p%s PARTITION OF accounts FOR VALUES WITH (MODULUS 16, REMAINDER %s)', i, i);
    EXECUTE format('CREATE TABLE IF NOT EXISTS sessions_p%s PARTITION OF sessions FOR VALUES WITH (MODULUS 16, REMAINDER %s)', i, i);
    EXECUTE format('CREATE TABLE IF NOT EXISTS datasets_p%s PARTITION OF datasets FOR VALUES WITH (MODULUS 16, REMAINDER %s)', i, i);
  END LOOP;
END $$;

CREATE INDEX IF NOT EXISTS accounts_phone_idx ON accounts (phone);
CREATE INDEX IF NOT EXISTS accounts_signup_idx ON accounts (sign_up_no);
CREATE INDEX IF NOT EXISTS accounts_signup_lower_idx ON accounts (lower(sign_up_no));
CREATE INDEX IF NOT EXISTS accounts_email_idx ON accounts (lower(email)) WHERE email IS NOT NULL;
CREATE INDEX IF NOT EXISTS sessions_token_idx ON sessions (token);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions (expires_at);
CREATE INDEX IF NOT EXISTS datasets_updated_idx ON datasets (updated_at);

-- For very large deployments, move media and reports out of the database:
--   video_assets / share_cards -> object storage (S3/GCS) with signed URLs
--   search            -> OpenSearch / PostgreSQL full-text with GIN indexes
--   sessions          -> Redis with TTL
--   analytics events  -> columnar store / warehouse
