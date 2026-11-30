-- RUNOVA PostgreSQL schema (SQL DDL)
-- STATUS: schema definition only. No database is provisioned or connected in this build.
-- Runtime persistence is localStorage; this DDL is the migration target for a real deployment.

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  phone char(10) UNIQUE,
  sign_up_no text UNIQUE NOT NULL,
  under18 boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE user_roles (
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL,
  PRIMARY KEY (user_id, role)
);

CREATE TABLE player_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE REFERENCES users(id),
  name text NOT NULL,
  role text NOT NULL,
  batting_style text,
  bowling_style text,
  under18 boolean NOT NULL DEFAULT false,
  guardian_contact text,
  discoverable boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  short_name char(4) NOT NULL,
  city text NOT NULL,
  owner_id uuid REFERENCES users(id),
  privacy text NOT NULL DEFAULT 'private' CHECK (privacy IN ('public','private','hidden')),
  logo_data_url text,
  jersey_primary char(7),
  jersey_secondary char(7),
  invite_token text UNIQUE NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (lower(name), lower(city))
);

CREATE TABLE team_members (
  team_id uuid REFERENCES teams(id) ON DELETE CASCADE,
  player_id uuid REFERENCES player_profiles(id) ON DELETE CASCADE,
  roles text[] NOT NULL DEFAULT '{}',
  jersey_number smallint,
  status text NOT NULL DEFAULT 'active',
  consented boolean NOT NULL DEFAULT false,
  verified boolean NOT NULL DEFAULT false,
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (team_id, player_id)
);

CREATE TABLE team_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid REFERENCES teams(id) ON DELETE CASCADE,
  phone_or_code text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  config jsonb NOT NULL,
  status text NOT NULL DEFAULT 'live',
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE match_events (
  id uuid PRIMARY KEY,
  match_id uuid REFERENCES matches(id) ON DELETE CASCADE,
  seq integer NOT NULL,
  kind text NOT NULL,
  innings smallint,
  payload jsonb NOT NULL,
  at timestamptz NOT NULL,
  UNIQUE (match_id, seq)
);

-- Append-only: corrections and undo are separate event kinds referencing target_seq.
CREATE TABLE event_corrections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid REFERENCES matches(id) ON DELETE CASCADE,
  target_seq integer NOT NULL,
  payload jsonb NOT NULL,
  decided_by uuid REFERENCES users(id),
  at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE innings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid REFERENCES matches(id) ON DELETE CASCADE,
  innings_number smallint NOT NULL,
  batting_team text NOT NULL,
  bowling_team text NOT NULL,
  target integer,
  status text NOT NULL DEFAULT 'pending',
  UNIQUE (match_id, innings_number)
);

CREATE TABLE tournaments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  short_name text,
  season text,
  format text NOT NULL,
  overs integer NOT NULL,
  venue text NOT NULL,
  visibility text NOT NULL DEFAULT 'private',
  rules jsonb NOT NULL DEFAULT '{}',
  invite_token text UNIQUE NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE tournament_teams (
  tournament_id uuid REFERENCES tournaments(id) ON DELETE CASCADE,
  team_id uuid REFERENCES teams(id) ON DELETE CASCADE,
  PRIMARY KEY (tournament_id, team_id)
);

CREATE TABLE match_performances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id uuid REFERENCES player_profiles(id) ON DELETE CASCADE,
  match_id uuid REFERENCES matches(id) ON DELETE CASCADE,
  batting jsonb,
  bowling jsonb,
  fielding jsonb
);

CREATE TABLE audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES users(id),
  action text NOT NULL,
  entity text NOT NULL,
  entity_id text NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_events_match_seq ON match_events (match_id, seq);
CREATE INDEX idx_perf_player ON match_performances (player_id);
CREATE INDEX idx_members_team ON team_members (team_id);
