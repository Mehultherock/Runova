# RUNOVA permanent public deployment

The app is split into two deployable parts:

| Part | Contains | Host used in this guide |
|---|---|---|
| Frontend | Vite/React static build | Vercel |
| API | `server/index.mjs` (auth, SQLite/Postgres, Gemini proxy) | Render (Docker) |

Files already added: `vercel.json`, `Dockerfile`, `render.yaml`.

## 1. Deploy the API (Render)
1. Push this repo to GitHub.
2. Render → **New** → **Blueprint** → select the repo → it reads `render.yaml`.
3. In the service settings, add environment variables:
   - `DATABASE_URL` — a PostgreSQL connection string (**required** for durable data; SQLite in a container is ephemeral).
   - `DATABASE_SSL=require` (if your provider needs it)
   - `GEMINI_API_KEY`
   - Twilio variables only if you want server-side demo OTP SMS (Firebase phone auth does not need them).
4. Render builds the Docker image and gives you `https://runova-api.onrender.com`.
5. Apply the Postgres schema: `psql "$DATABASE_URL" -f database/postgres.sql`.

## 2. Deploy the frontend (Vercel)
1. Vercel → **Import** the same GitHub repo. Framework preset: Vite (auto-detected).
2. Add environment variables:
   - All `VITE_FIREBASE_*` values from `.env.example`.
   - `VITE_API_URL=https://runova-api.onrender.com`
3. Deploy. Vercel gives you `https://your-app.vercel.app`.
4. SPA routing is handled by `vercel.json` rewrites.

## 3. Firebase / Google Cloud
- **Authentication → Settings → Authorized domains**: add the Vercel domain.
- **Phone provider**: add the Vercel domain for reCAPTCHA, and keep SMS quota available.
- Google/Apple provider domains must be configured for the deployed domain.
- reCAPTCHA Enterprise/Keys: allow the deployed domain.

## 4. Verify
- Open `https://your-app.vercel.app`.
- Sign in with Google/Apple/Phone/Email.
- Check `/api/health` through the frontend domain — it should report `backend: postgres` when `DATABASE_URL` is set.

## Notes
- The temporary `localtunnel` URL is not permanent; this deployment is the stable public URL.
- Never put service-role keys or DB passwords in `VITE_*` variables — they would be bundled into the browser.
- For a custom domain, add it in Vercel and then to Firebase Authorized domains.
