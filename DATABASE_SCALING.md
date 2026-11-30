# RUNOVA database — 10M+ accounts

## Two modes
| Mode | When | Use |
|---|---|---|
| SQLite | `DATABASE_URL` empty | Local development only. Single file `data/runova.db`. |
| PostgreSQL | `DATABASE_URL` set | Production target. Connection pool, hash-partitioned tables. |

The server (`server/index.mjs`) uses one query adapter (`server/db.mjs`) for both, so the API is identical.

## Enable PostgreSQL
1. Create a PostgreSQL database (Cloud SQL in `asia-southeast1`, RDS, Supabase, Neon, etc.).
2. Apply the partitioned schema: `psql "$DATABASE_URL" -f database/postgres.sql`.
3. Set env vars (see `.env.example`):
   ```
   DATABASE_URL=postgresql://user:pass@host:5432/runova
   DATABASE_SSL=require
   DATABASE_POOL_MAX=20
   ```
4. Start the API: `npm run server` (or both: `npm run dev:full`).

`/api/health` reports the active backend.

## Capacity design
- `accounts`, `sessions` and `datasets` are **hash-partitioned into 16 partitions** on `id` / `account_id`, keeping indexes small and allowing future partition-by-partition growth.
- Indexes: phone, sign-up number (including lowercase), email, session token, expiry and dataset update time.
- `/api/auth/profiles` uses **cursor pagination** (`cursor` + `limit`, max 100) so a number with many profiles never loads all rows.
- Passwords are scrypt-hashed with a per-account salt; only hashes are stored.
- Sessions are bearer tokens with a 30-day expiry and are deleted on logout; add Redis with TTL in a multi-server deployment.

## Beyond one database server
At 10M accounts, also plan for:
- **Read replicas** for profile/leaderboard reads; writes go to primary.
- **Object storage** (S3/GCS) for video clips, share cards and images — never store blobs in PostgreSQL.
- **Redis** for sessions, rate limits and notification queues.
- **Columnar warehouse** for analytics events and reporting.
- **Sharding** by account_id hash across database clusters if a single primary is exhausted.
- PITR backups, connection pooling (PgBouncer), WAL archiving, and monitoring of p95 query latency.

## Honest limitation
I can write the schema, pooling and API code here, but I cannot provision a hosted Cloud SQL instance or its credentials from your machine. Without `DATABASE_URL`, the app genuinely runs on local SQLite and says so in `/api/health` — nothing is presented as a live 10M-account deployment.
