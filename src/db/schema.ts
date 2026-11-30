// Drizzle ORM schema for the RUNOVA SQL target.
// STATUS: schema only — no database client, connection string or credentials are configured here.
// Browser code must NOT import a database driver or service-role credentials.
import { boolean, char, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  phone: char("phone", { length: 10 }).unique(),
  signUpNo: text("sign_up_no").notNull().unique(),
  under18: boolean("under18").notNull().default(false),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
});

export const userRoles = pgTable("user_roles", {
  userId: uuid("user_id").references(() => users.id).notNull(),
  role: text("role").notNull(),
});

export const playerProfiles = pgTable("player_profiles", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id).unique(),
  name: text("name").notNull(),
  role: text("role").notNull(),
  battingStyle: text("batting_style"),
  bowlingStyle: text("bowling_style"),
  under18: boolean("under18").notNull().default(false),
  guardianContact: text("guardian_contact"),
  discoverable: boolean("discoverable").notNull().default(false),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
});

export const teams = pgTable("teams", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  shortName: char("short_name", { length: 4 }).notNull(),
  city: text("city").notNull(),
  ownerId: uuid("owner_id").references(() => users.id),
  privacy: text("privacy").notNull().default("private"),
  logoDataUrl: text("logo_data_url"),
  jerseyPrimary: char("jersey_primary", { length: 7 }),
  jerseySecondary: char("jersey_secondary", { length: 7 }),
  inviteToken: text("invite_token").notNull().unique(),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
});

export const teamMembers = pgTable("team_members", {
  teamId: uuid("team_id").references(() => teams.id).notNull(),
  playerId: uuid("player_id").references(() => playerProfiles.id).notNull(),
  roles: jsonb("roles").$type<string[]>().notNull(),
  jerseyNumber: integer("jersey_number"),
  status: text("status").notNull().default("active"),
  consented: boolean("consented").notNull().default(false),
  verified: boolean("verified").notNull().default(false),
  joinedAt: timestamptz("joined_at").notNull().defaultNow(),
});

export const matches = pgTable("matches", {
  id: uuid("id").primaryKey().defaultRandom(),
  config: jsonb("config").notNull(),
  status: text("status").notNull().default("live"),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
});

export const matchEvents = pgTable("match_events", {
  id: uuid("id").primaryKey(),
  matchId: uuid("match_id").references(() => matches.id).notNull(),
  seq: integer("seq").notNull(),
  kind: text("kind").notNull(),
  innings: integer("innings"),
  payload: jsonb("payload").notNull(),
  at: timestamptz("at").notNull(),
});

export const tournaments = pgTable("tournaments", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  shortName: text("short_name"),
  season: text("season"),
  format: text("format").notNull(),
  overs: integer("overs").notNull(),
  venue: text("venue").notNull(),
  visibility: text("visibility").notNull().default("private"),
  rules: jsonb("rules").notNull(),
  inviteToken: text("invite_token").notNull().unique(),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
});

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  actorId: uuid("actor_id").references(() => users.id),
  action: text("action").notNull(),
  entity: text("entity").notNull(),
  entityId: text("entity_id").notNull(),
  at: timestamptz("at").notNull().defaultNow(),
});
