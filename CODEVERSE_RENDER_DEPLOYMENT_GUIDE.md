# CodeVerse — Render Deployment Guide (Single Web Service)

This guide deploys **CodeVerse** as a **single Render Web Service** where Express serves both the `/api` backend and the built React (`client/dist`) frontend on the same origin.

> **Important MVP Limitation:** CodeVerse uses an in-memory analysis store (`MAX_STORED_JOBS=12`, `ANALYSIS_TTL_MS=20m`). All active analyses, graphs, and cached AI explanations are **temporary** and clear automatically when the server restarts or sleeps (Render Free spins down after 15 minutes of inactivity).

---

## 1. Exact Render Configuration (`render.yaml`)

| Setting | Value |
| :--- | :--- |
| **Service Type** | Web Service |
| **Runtime** | Node |
| **Plan** | Free (512 MB RAM) |
| **Build Command** | `npm install --include=dev && npm run build` |
| **Start Command** | `npm run start` |
| **Health Check Path** | `/api/health` |
| **Auto-Deploy** | Enabled (`true`) |

The included [render.yaml](file:///d:/githelp/render.yaml) applies these settings automatically when using a Render Blueprint.

---

## 2. Required Environment Variables

Configure these in the **Render Dashboard → Environment**:

| Variable | Required | Default / Example | Notes |
| :--- | :---: | :--- | :--- |
| `NODE_ENV` | Yes | `production` | Enables production CORS & optimizations |
| `GROQ_API_KEY` | Yes (for AI) | *(set manually)* | Server-side only; never commit or expose to client |
| `GROQ_MODEL` | Yes (for AI) | `openai/gpt-oss-120b` | Verify against currently active Groq models |
| `GITHUB_TOKEN` | Strongly Recommended | *(read-only PAT)* | Raises GitHub API limit from 60 → 5,000 req/hr |
| `CLIENT_URL` | Optional | `https://<your-app>.onrender.com` | Only needed if accessed cross-origin |
| `MAX_CONCURRENT_JOBS` | Optional | `2` | Safe default for Render Free (512 MB) |
| `MAX_STORED_JOBS` | Optional | `12` | Safe default to prevent OOM |
| `MAX_TOTAL_SOURCE_BYTES` | Optional | `8388608` (8 MB) | Caps source text per analysis |
| `ANALYSIS_TTL_MS` | Optional | `1200000` (20 mins) | In-memory session expiration |
| `DOWNLOAD_CONCURRENCY` | Optional | `6` | Bounded parallel GitHub raw downloads |

> Do **not** manually set `PORT` on Render — Render injects `PORT` automatically and `server.ts` binds to `0.0.0.0:${PORT}`.

---

## 3. Push to GitHub

From your local project root (`d:\githelp`):

```powershell
git status
git add .
git commit -m "Prepare CodeVerse for Render single-service production deployment"
git push origin main
```

Double-check that `.env` and `server/.env` are **ignored** and **not** staged (`git status` must not show them).

---

## 4. Deploy on Render

### Option A — Blueprint (`render.yaml`)
1. Log in to [Render](https://dashboard.render.com/).
2. Click **New → Blueprint** and connect your GitHub repository.
3. Render reads `render.yaml` automatically.
4. Enter secret values for `GROQ_API_KEY` (and `GITHUB_TOKEN` if available).
5. Click **Apply**.

### Option B — Manual Web Service
1. Click **New → Web Service** and select your GitHub repository.
2. Set **Build Command:** `npm install --include=dev && npm run build`
3. Set **Start Command:** `npm run start`
4. Under **Advanced**, set **Health Check Path:** `/api/health`
5. Add the environment variables from Section 2.
6. Click **Create Web Service**.

---

## 5. Post-Deployment Smoke Tests

Replace `YOUR_URL` with `https://<your-app>.onrender.com`:

1. **Health check:** `GET https://YOUR_URL/api/health` → expects HTTP `200`, `{ "status": "ok", "service": "codeverse-server", "groqConfigured": true, ... }` (no `groqModel` exposed).
2. **Frontend loads:** Open `https://YOUR_URL/` → Landing page & 3D Hero render with zero console errors.
3. **SPA deep link:** Open `https://YOUR_URL/explorer/demo` → serves `index.html` cleanly (no 404).
4. **API 404 handling:** `GET https://YOUR_URL/api/does-not-exist` → HTTP `404` JSON `{ "error": { "code": "NOT_FOUND", ... } }`.
5. **Live repository analysis:** Paste `https://github.com/Ayush93898/json-jungle` → completes analysis, opens 3D Explorer, Overview, Change Impact, and Groq AI Q&A.
6. **Check `X-Request-Id` header:** Returned on every API response for tracing in Render logs.

---

## 6. Known Limitations

- **Ephemeral in-memory storage:** Restarting, redeploying, or sleeping clears all active analysis sessions.
- **No database / auth / Redis:** Designed for a simple, cost-conscious soft launch; rate limits reset on restart.
- **Render Free cold starts:** First request after 15 minutes idle takes ~30–60s to wake.
- **Static analysis only:** AST-verified imports/exports/calls; does not prove runtime execution paths.
