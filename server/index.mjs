import http from "node:http";
import { createVerify, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { all, one, run, initDb, backend } from "./db.mjs";

const parsedPort = Number(process.env.PORT);
const PORT = Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort < 65536 ? parsedPort : 10000;
await initDb();

const hash = (password, salt) => scryptSync(password, salt, 32).toString("hex");
const makeHash = (password) => { const salt = randomBytes(16).toString("hex"); return `${salt}:${hash(password, salt)}`; };
const checkHash = (password, stored) => {
  if (!stored) return false;
  const [salt, expected] = stored.split(":");
  if (!salt || !expected) return false;
  const actual = Buffer.from(hash(password, salt), "hex"), target = Buffer.from(expected, "hex");
  return actual.length === target.length && timingSafeEqual(actual, target);
};
const parseData = (raw) => (typeof raw === "string" ? JSON.parse(raw) : raw);
/** Union two datasets by record id; merge match event logs by event id. */
const mergeDatasets = (a = {}, b = {}) => {
  const out = {};
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const key of keys) {
    const av = Array.isArray(a[key]) ? a[key] : [];
    const bv = Array.isArray(b[key]) ? b[key] : [];
    const byId = new Map();
    for (const item of [...av, ...bv]) {
      if (!item || typeof item.id !== "string") continue;
      const prev = byId.get(item.id);
      if (!prev) { byId.set(item.id, item); continue; }
      if (Array.isArray(prev.events) && Array.isArray(item.events)) {
        const events = new Map(prev.events.map((e) => [e.id, e]));
        item.events.forEach((e) => events.set(e.id, e));
        byId.set(item.id, { ...prev, ...item, events: [...events.values()].sort((x, y) => (x.seq ?? 0) - (y.seq ?? 0)) });
      } else byId.set(item.id, item);
    }
    out[key] = [...byId.values()];
  }
  return out;
};
const emptyDataset = () => ({ players: [], performances: [], teams: [], invitations: [], joinRequests: [], transfers: [], blocked: [], matches: [], tournaments: [], goals: [], finance: [] });
const accountView = (a) => ({ id: a.id, name: a.name, phone: a.phone, email: a.email, signUpNo: a.sign_up_no ?? a.signUpNo, roles: typeof a.roles === "string" ? JSON.parse(a.roles) : a.roles, under18: !!a.under18, createdAt: a.created_at ?? a.createdAt });

function json(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8", "Content-Length": Buffer.byteLength(payload),
    "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Cache-Control": "no-store",
  });
  res.end(payload);
}
const readBody = (req) => new Promise((resolve, reject) => {
  let raw = "";
  req.on("data", (c) => { raw += c; if (raw.length > 4_000_000) req.destroy(); });
  req.on("end", () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch (e) { reject(e); } });
  req.on("error", reject);
});
async function authenticate(req) {
  const token = (req.headers.authorization ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const row = await one("SELECT account_id FROM sessions WHERE token = ? AND expires_at > ?", [token, Date.now()]);
  if (!row) return null;
  return one("SELECT * FROM accounts WHERE id = ?", [row.account_id]);
}
async function issueToken(accountId) {
  const token = randomBytes(32).toString("hex");
  await run("INSERT INTO sessions (token, account_id, expires_at) VALUES (?, ?, ?)", [token, accountId, Date.now() + 30 * 86400000]);
  return token;
}

const FIREBASE_PROJECT = process.env.FIREBASE_PROJECT_ID || "runova-8d468";
const FIREBASE_CERTS_URL = "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";
let certsCache = { certs: {}, expires: 0 };
async function firebaseCerts() {
  if (Date.now() < certsCache.expires) return certsCache.certs;
  const response = await fetch(FIREBASE_CERTS_URL);
  if (!response.ok) throw new Error("Could not load Firebase signing certificates.");
  const certs = await response.json();
  const maxAge = Number((response.headers.get("cache-control")?.match(/max-age=(\d+)/) ?? [])[1] ?? 3600);
  certsCache = { certs, expires: Date.now() + Math.max(60, maxAge) * 1000 };
  return certs;
}
async function verifyFirebaseIdToken(token) {
  const parts = String(token ?? "").split(".");
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(Buffer.from(parts[0], "base64url").toString());
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString());
    const cert = (await firebaseCerts())[header.kid];
    if (!cert) return null;
    const verifier = createVerify("RSA-SHA256");
    verifier.update(`${parts[0]}.${parts[1]}`);
    if (!verifier.verify(cert, Buffer.from(parts[2], "base64url"))) return null;
    if (payload.aud !== FIREBASE_PROJECT) return null;
    if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT}`) return null;
    if (Number(payload.exp) * 1000 <= Date.now()) return null;
    return payload;
  } catch { return null; }
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") return json(res, 204, {});
  const url = new URL(req.url ?? "/", `http://localhost:${PORT}`);
  const route = url.pathname;
  try {
    if (route === "/api/auth/firebase" && req.method === "POST") {
      const b = await readBody(req);
      const payload = await verifyFirebaseIdToken(b.idToken);
      if (!payload?.sub) return json(res, 401, { error: "Firebase session is invalid or expired. Sign in again." });
      const uid = String(payload.sub);
      const name = String(b.name || payload.name || payload.email?.split("@")[0] || "Player").slice(0, 80);
      const phone = String(b.phone || payload.phone_number || "").slice(0, 30);
      const email = payload.email || null;
      const signUpNo = `RNV-G${uid.slice(0, 5).toUpperCase()}`;
      await run("INSERT INTO accounts (id,name,phone,email,sign_up_no,password_hash,roles,under18,created_at) VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT (id) DO NOTHING",
        [uid, name, phone, email, signUpNo, null, '["Player"]', false, new Date().toISOString()]);
      const account = await one("SELECT * FROM accounts WHERE id = ?", [uid]);
      const token = await issueToken(uid);
      return json(res, 200, { token, account: accountView(account) });
    }

    if (route === "/api/health") return json(res, 200, { ok: true, backend, ai: !!process.env.GEMINI_API_KEY, maxAccounts: backend === "postgres" ? "10M+ with partitioning" : "local development" });

    if (route === "/api/auth/register" && req.method === "POST") {
      const b = await readBody(req);
      if (!/^\d{10}$/.test(b.phone ?? "")) return json(res, 400, { error: "Enter a valid 10-digit mobile number." });
      if (!(b.name ?? "").trim()) return json(res, 400, { error: "Enter your name." });
      if ((b.password ?? "").length < 6) return json(res, 400, { error: "Password must be at least 6 characters." });
      if (b.email && await one("SELECT 1 FROM accounts WHERE email = ?", [b.email])) return json(res, 409, { error: "Email already registered." });
      const counter = await one("UPDATE counters SET value = value + 1 WHERE name = 'account' RETURNING value");
      const sequence = counter?.value ?? ((await one("SELECT COUNT(*) AS n FROM accounts"))?.n ?? 0) + 1001;
      const account = {
        id: randomBytes(16).toString("hex"), name: String(b.name).trim(), phone: b.phone,
        email: b.email || null, signUpNo: `RNV-${sequence}`, passwordHash: makeHash(b.password),
        roles: b.roles?.length ? b.roles : ["Player"], under18: !!b.under18, createdAt: new Date().toISOString(),
      };
      await run("INSERT INTO accounts (id,name,phone,email,sign_up_no,password_hash,roles,under18,created_at) VALUES (?,?,?,?,?,?,?,?,?)",
        [account.id, account.name, account.phone, account.email, account.signUpNo, account.passwordHash, JSON.stringify(account.roles), account.under18, account.createdAt]);
      await run("INSERT INTO datasets (account_id,data,updated_at) VALUES (?,?,?)", [account.id, JSON.stringify(emptyDataset()), account.createdAt]);
      return json(res, 201, { account: accountView(account), token: await issueToken(account.id) });
    }

    if (route === "/api/auth/login" && req.method === "POST") {
      const b = await readBody(req);
      const candidates = await all("SELECT * FROM accounts WHERE phone = ?", [b.phone ?? ""]);
      const account = (b.accountId ? candidates.find((a) => a.id === b.accountId) : undefined)
        ?? candidates.find((a) => checkHash(b.password ?? "", a.password_hash));
      if (!account) return json(res, 404, { error: `No account found for ${b.phone}.` });
      if (!checkHash(b.password ?? "", account.password_hash)) return json(res, 401, { error: "Incorrect password for this profile." });
      return json(res, 200, { account: accountView(account), token: await issueToken(account.id) });
    }

    if (route === "/api/accounts/lookup" && req.method === "POST") {
      const b = await readBody(req);
      const raw = String(b.phoneOrCode ?? "").trim();
      const digits = raw.replace(/\D/g, "");
      const query = digits.length >= 10 ? digits.slice(-10) : raw;
      const row = await one("SELECT id,name,phone,sign_up_no,roles FROM accounts WHERE phone = ? OR lower(sign_up_no) = lower(?) LIMIT 1", [query, query]);
      if (!row) return json(res, 404, { found: false });
      return json(res, 200, { found: true, account: accountView(row) });
    }

    if (route === "/api/auth/profiles" && req.method === "POST") {
      const b = await readBody(req);
      const limit = Math.min(Number(b.limit ?? 50), 100);
      const cursor = b.cursor ?? "";
      const rows = await all("SELECT * FROM accounts WHERE phone = ? AND id > ? ORDER BY id LIMIT ?", [b.phone ?? "", cursor, limit]);
      return json(res, 200, { profiles: rows.map(accountView), nextCursor: rows.length === limit ? rows[rows.length - 1].id : null });
    }

    if (route === "/api/auth/otp/request" && req.method === "POST") {
      const b = await readBody(req);
      if (!/^\d{10}$/.test(b.phone ?? "")) return json(res, 400, { error: "Invalid mobile number." });
      const code = String(Math.floor(100000 + Math.random() * 900000));
      await run("INSERT INTO otp_codes (phone,code,expires_at) VALUES (?,?,?) ON CONFLICT(phone) DO UPDATE SET code=excluded.code, expires_at=excluded.expires_at", [b.phone, code, Date.now() + 5 * 60000]);
      const sid = process.env.TWILIO_ACCOUNT_SID;
      const token = process.env.TWILIO_AUTH_TOKEN;
      const from = process.env.TWILIO_FROM;
      if (sid && token && from) {
        try {
          const to = `+91${b.phone}`;
          const auth = Buffer.from(`${sid}:${token}`).toString("base64");
          const sms = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
            method: "POST",
            headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({ To: to, From: from, Body: `Your RUNOVA verification code is ${code}. It expires in 5 minutes.` }),
            signal: AbortSignal.timeout(10000),
          });
          if (!sms.ok) {
            const info = await sms.json().catch(() => ({}));
            return json(res, 502, { error: info?.message ?? "SMS provider rejected the request." });
          }
          return json(res, 200, { delivered: true, note: "OTP sent by SMS." });
        } catch (error) {
          return json(res, 502, { error: error instanceof Error ? error.message : "SMS provider unavailable." });
        }
      }
      return json(res, 200, { code, note: "Demo OTP returned by the server. No SMS provider is connected." });
    }

    if (route === "/api/auth/otp/login" && req.method === "POST") {
      const b = await readBody(req);
      const record = await one("SELECT * FROM otp_codes WHERE phone = ? AND expires_at > ?", [b.phone ?? "", Date.now()]);
      if (!record || record.code !== String(b.code ?? "")) return json(res, 401, { error: "Invalid or expired OTP." });
      const candidates = await all("SELECT * FROM accounts WHERE phone = ?", [b.phone ?? ""]);
      const account = b.accountId ? candidates.find((a) => a.id === b.accountId) : candidates[0];
      if (!account) return json(res, 404, { error: "No account found for this number." });
      await run("DELETE FROM otp_codes WHERE phone = ?", [b.phone]);
      return json(res, 200, { account: accountView(account), token: await issueToken(account.id) });
    }

    if (route === "/api/auth/logout" && req.method === "POST") {
      const token = (req.headers.authorization ?? "").replace(/^Bearer\s+/i, "");
      if (token) await run("DELETE FROM sessions WHERE token = ?", [token]);
      return json(res, 200, { ok: true });
    }

    if (route === "/api/ai/gemini" && req.method === "POST") {
      const key = process.env.GEMINI_API_KEY;
      if (!key) return json(res, 503, { error: "AI provider is not configured on the server." });
      const b = await readBody(req);
      const prompt = String(b.prompt ?? "").slice(0, 12000);
      if (!prompt) return json(res, 400, { error: "Empty prompt." });
      let lastError = "AI request failed.";
      for (const model of ["gemini-3-flash-preview", "gemini-3.8-flash", "gemini-3.7-flash"]) {
        try {
          const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
            {
              method: "POST", headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                contents: [{ role: "user", parts: [{ text: prompt }] }],
                generationConfig: { temperature: 0.3 },
              }),
              signal: AbortSignal.timeout(12000),
            },
          );
          const data = await response.json();
          if (!response.ok) { lastError = data?.error?.message ?? "AI provider request failed."; continue; }
          const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
          if (text) return json(res, 200, { text, model });
          lastError = "AI provider returned an empty response.";
        } catch (error) {
          lastError = error instanceof Error ? error.message : "AI request failed.";
        }
      }
      return json(res, 502, { error: lastError });
    }

    if (route === "/api/ai/usage") {
      const account = await authenticate(req);
      if (!account) return json(res, 401, { error: "Not signed in." });
      const day = new Date().toISOString().slice(0, 10);
      const rows = await all("SELECT kind, count FROM ai_usage WHERE user_id = ? AND day = ?", [account.id, day]);
      const used = Object.fromEntries(rows.map((r) => [r.kind, r.count]));
      return json(res, 200, { avatar: { used: used.avatar ?? 0, limit: 5 }, sticker: { used: used.sticker ?? 0, limit: 10 } });
    }

    if (route === "/api/ai/avatar/generate" && req.method === "POST") {
      const account = await authenticate(req);
      if (!account) return json(res, 401, { error: "Not signed in." });
      const b = await readBody(req);
      const style = String(b.style ?? "Cartoon Hero").slice(0, 60);
      const options = b.options && typeof b.options === "object" ? b.options : {};
      const mode = String(b.mode ?? "describe");
      if (account.under18 && mode !== "describe") return json(res, 403, { error: "Photo mode is disabled for under-18 accounts." });
      const text = [style, options.pose, options.background, options.description].filter(Boolean).join(" ").toLowerCase();
      const blocked = /(messi|ronaldo|kohli|sachin|disney|marvel|nike|adidas|real madrid|mumbai indians|sexual|violent|hate|political|terror)/i.test(text);
      if (blocked) return json(res, 400, { error: "We couldn't create that. Try different options." });
      const day = new Date().toISOString().slice(0, 10);
      const usedRow = await one("SELECT count FROM ai_usage WHERE user_id = ? AND day = ? AND kind = 'avatar'", [account.id, day]);
      if ((usedRow?.count ?? 0) >= 5) return json(res, 429, { error: "Daily avatar limit reached. Try again tomorrow." });
      const key = process.env.GEMINI_API_KEY;
      if (!key) return json(res, 503, { error: "AI provider is not configured." });
      const model = process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-lite-image";
      const prompt = `Create a ${style} cricket player avatar, ${options.pose ?? "batting stance"}, wearing team colours ${options.kit ?? "lime and navy"} with jersey number ${options.jersey ?? "none"}, ${options.background ?? "stadium floodlights"}, ${options.expression ?? "focused"}. Centered, head-and-shoulders, clean shapes, high detail, square 1:1, no text, no watermark. Family-friendly, no real celebrities, no copyrighted characters, no real brand logos.`;
      const images = [];
      for (let i = 0; i < 4; i++) {
        try {
          const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
            {
              method: "POST", headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ contents: [{ role: "user", parts: [{ text }] }], generationConfig: { responseModalities: ["TEXT", "IMAGE"] } }),
              signal: AbortSignal.timeout(20000),
            },
          );
          const data = await response.json();
          if (!response.ok) continue;
          const part = data?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
          if (part?.inlineData?.data) images.push(`data:${part.inlineData.mimeType ?? "image/png"};base64,${part.inlineData.data}`);
        } catch { /* try next variation */ }
      }
      let fallback = false;
      if (!images.length) {
        fallback = true;
        const initials = String(account.name ?? "R").trim().split(/\s+/).slice(0, 2).map((w) => w[0] ?? "").join("").toUpperCase();
        const accent = /^#[0-9a-f]{6}$/i.test(String(options.kit ?? "")) ? options.kit : "#C6FF3D";
        const safe = (s) => String(s).replace(/[<>&]/g, "");
        for (let i = 0; i < 4; i++) {
          const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" rx="48" fill="#121B2E"/><circle cx="128" cy="100" r="54" fill="${safe(accent)}" opacity="0.9"/><text x="128" y="122" font-family="Arial" font-size="58" font-weight="800" text-anchor="middle" fill="#0B1220">${safe(initials)}</text><text x="128" y="206" font-family="Arial" font-size="18" font-weight="700" text-anchor="middle" fill="${safe(accent)}">${safe(style)} ${i + 1}</text></svg>`;
          images.push(`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`);
        }
      }
      if (!fallback) await run("INSERT INTO ai_usage (user_id,day,kind,count) VALUES (?,?, 'avatar',1) ON CONFLICT(user_id,day,kind) DO UPDATE SET count=count+1", [account.id, day]);
      const saved = [];
      for (const image of images) {
        const id = randomBytes(12).toString("hex");
        await run("INSERT INTO avatars (id,user_id,image_url,style,options,is_active,created_at) VALUES (?,?,?,?,?,0,?)", [id, account.id, image, style, JSON.stringify(options), new Date().toISOString()]);
        saved.push({ id, imageUrl: image, style, aiGenerated: !fallback });
      }
      return json(res, 200, { avatars: saved, fallback });
    }

    if (route === "/api/ai/avatars" && req.method === "GET") {
      const account = await authenticate(req);
      if (!account) return json(res, 401, { error: "Not signed in." });
      const rows = await all("SELECT * FROM avatars WHERE user_id = ? ORDER BY created_at DESC LIMIT 10", [account.id]);
      return json(res, 200, { avatars: rows.map((r) => ({ id: r.id, imageUrl: r.image_url, style: r.style, aiGenerated: true })) });
    }

    if (route.startsWith("/api/ai/avatars/") && req.method === "DELETE") {
      const account = await authenticate(req);
      if (!account) return json(res, 401, { error: "Not signed in." });
      const id = route.split("/").pop();
      await run("DELETE FROM avatars WHERE id = ? AND user_id = ?", [id, account.id]);
      return json(res, 200, { ok: true });
    }

    if (/^\/api\/ai\/avatars\/[^/]+\/activate$/.test(route) && req.method === "POST") {
      const account = await authenticate(req);
      if (!account) return json(res, 401, { error: "Not signed in." });
      const id = route.split("/")[4];
      const avatar = await one("SELECT image_url FROM avatars WHERE id = ? AND user_id = ?", [id, account.id]);
      if (!avatar) return json(res, 404, { error: "Avatar not found." });
      const row = await one("SELECT data FROM datasets WHERE account_id = ?", [account.id]);
      const dataset = row ? parseData(row.data) : emptyDataset();
      const player = dataset.players.find((p) => p.signUpNo === account.sign_up_no);
      if (player) { player.photoDataUrl = avatar.image_url; }
      await run("UPDATE datasets SET data = ?, updated_at = ? WHERE account_id = ?", [JSON.stringify(dataset), new Date().toISOString(), account.id]);
      return json(res, 200, { ok: true });
    }

    if (route === "/api/players/stats" && req.method === "GET") {
      const account = await authenticate(req);
      if (!account) return json(res, 401, { error: "Not signed in." });
      const playerId = url.searchParams.get("playerId") ?? "";
      const format = url.searchParams.get("format") ?? "";
      const key = `${playerId}|${format}`;
      const cached = await one("SELECT data FROM player_stats_cache WHERE player_id = ? AND scope = 'career' AND filters_hash = ?", [playerId, key]);
      if (cached) return json(res, 200, { stats: parseData(cached.data), cached: true });
      const row = await one("SELECT data FROM datasets WHERE account_id = ?", [account.id]);
      const dataset = row ? parseData(row.data) : emptyDataset();
      const records = dataset.performances.filter((p) => p.playerId === playerId && (!format || p.format === format));
      const battingInnings = records.filter((p) => p.batting && p.batting.balls > 0);
      const runs = battingInnings.reduce((s, p) => s + p.batting.runs, 0);
      const notOuts = battingInnings.filter((p) => p.batting.notOut).length;
      const dismissals = battingInnings.length - notOuts;
      const balls = battingInnings.reduce((s, p) => s + p.batting.balls, 0);
      const wickets = records.reduce((s, p) => s + (p.bowling?.wickets ?? 0), 0);
      const stats = {
        matches: records.length, innings: battingInnings.length, runs, balls,
        average: dismissals ? Number((runs / dismissals).toFixed(2)) : null,
        strikeRate: balls ? Number(((runs / balls) * 100).toFixed(2)) : null,
        wickets,
      };
      await run("INSERT INTO player_stats_cache (player_id,scope,filters_hash,data,updated_at) VALUES (?,?,?,?,?) ON CONFLICT(player_id,scope,filters_hash) DO UPDATE SET data=excluded.data, updated_at=excluded.updated_at", [playerId, "career", key, JSON.stringify(stats), new Date().toISOString()]);
      return json(res, 200, { stats, cached: false });
    }

    if (route === "/api/me") {
      const account = await authenticate(req);
      return account ? json(res, 200, { account: accountView(account) }) : json(res, 401, { error: "Not signed in." });
    }

    if (route === "/api/data" && req.method === "GET") {
      const account = await authenticate(req);
      if (!account) return json(res, 401, { error: "Not signed in." });
      const row = await one("SELECT data FROM datasets WHERE account_id = ?", [account.id]);
      return json(res, 200, { data: row ? parseData(row.data) : emptyDataset() });
    }

    if (route === "/api/data" && req.method === "PUT") {
      const account = await authenticate(req);
      if (!account) return json(res, 401, { error: "Not signed in." });
      const b = await readBody(req);
      const incoming = b.data ?? emptyDataset();
      const existingRow = await one("SELECT data FROM datasets WHERE account_id = ?", [account.id]);
      const payload = mergeDatasets(existingRow ? parseData(existingRow.data) : emptyDataset(), incoming);
      await run("INSERT INTO datasets (account_id,data,updated_at) VALUES (?,?,?) ON CONFLICT(account_id) DO UPDATE SET data=excluded.data, updated_at=excluded.updated_at",
        [account.id, JSON.stringify(payload), new Date().toISOString()]);
      // Keep a public, read-only copy of each match so shared live links work
      // on any device, even before/without signing in.
      const now = new Date().toISOString();
      for (const match of Array.isArray(payload.matches) ? payload.matches : []) {
        if (!match?.id) continue;
        await run("INSERT INTO public_matches (match_id,account_id,data,updated_at) VALUES (?,?,?,?) ON CONFLICT(match_id) DO UPDATE SET data=excluded.data, updated_at=excluded.updated_at",
          [match.id, account.id, JSON.stringify(match), now]);
      }
      for (const tournament of Array.isArray(payload.tournaments) ? payload.tournaments : []) {
        if (!tournament?.id) continue;
        const snapshot = {
          ...tournament,
          teams: (Array.isArray(payload.teams) ? payload.teams : []).filter((t) => (tournament.teamIds ?? []).includes(t.id)),
          matches: (Array.isArray(payload.matches) ? payload.matches : []).filter((m) => m?.config?.tournamentId === tournament.id),
        };
        await run("INSERT INTO public_tournaments (tournament_id,account_id,data,updated_at) VALUES (?,?,?,?) ON CONFLICT(tournament_id) DO UPDATE SET data=excluded.data, updated_at=excluded.updated_at",
          [tournament.id, account.id, JSON.stringify(snapshot), now]);
      }
      return json(res, 200, { ok: true });
    }

    if (route.startsWith("/api/public/match/") && req.method === "GET") {
      const matchId = decodeURIComponent(route.slice("/api/public/match/".length));
      const row = await one("SELECT data, updated_at FROM public_matches WHERE match_id = ?", [matchId]);
      if (!row) return json(res, 404, { error: "Match not found" });
      return json(res, 200, { match: parseData(row.data), updatedAt: row.updated_at ?? null });
    }

    if (route.startsWith("/api/public/tournament/") && req.method === "GET") {
      const tournamentId = decodeURIComponent(route.slice("/api/public/tournament/".length));
      const row = await one("SELECT data, updated_at FROM public_tournaments WHERE tournament_id = ?", [tournamentId]);
      if (!row) return json(res, 404, { error: "Tournament not found" });
      return json(res, 200, { tournament: parseData(row.data), updatedAt: row.updated_at ?? null });
    }

    return json(res, 404, { error: "Not found" });
  } catch (error) {
    return json(res, 500, { error: error instanceof Error ? error.message : "Server error" });
  }
});

server.on("error", (error) => {
  if (error?.code === "EADDRINUSE") console.log(`RUNOVA API already running on port ${PORT}; using that instance.`);
  else console.error("RUNOVA API error:", error);
});
server.listen(PORT, () => console.log(`RUNOVA API listening on http://localhost:${PORT} (backend: ${backend})`));
