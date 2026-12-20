# CodeVerse 4.0 — Production Readiness & Deployment Architecture Audit

**Audit Type:** Read-Only Architecture, Security, Persistence, Performance & Deployment Audit  
**Scope:** Full inspected codebase (`client/`, `server/`, `shared/`) and Phase 1–3.2 reports  
**Date:** December 19, 2026

> Every finding below separates **Observed Facts** (directly verified in source files), **Proposed Improvements**, and **Assumptions**. No source files were modified and no infrastructure was added during this audit.

---

## 1. Current Architecture (Observed Facts)

CodeVerse is a modular-monolith TypeScript workspace (`shared/`, `server/`, `client/`):
- **Frontend (`client/`):** React 18, Vite 5, Tailwind CSS, React Three Fiber / Three.js / Drei, Framer Motion, Zustand, Lucide React.
- **Backend (`server/`):** Express 4, Helmet, CORS, `express-rate-limit`, Zod, TypeScript Compiler API AST engine, Groq SDK, `p-limit` concurrency limiter.
- **Shared (`shared/`):** Shared TypeScript contracts and Zod schemas.
- **Persistence & Jobs:** In-memory `Map<string, AnalysisJob>` (`server/src/modules/analysis/analysis.store.ts`) with a 60s `setInterval` TTL reaper and `p-limit(3)` (`analysis.queue.ts`). No database, no Redis, no authentication, no Dockerfile.

### Proposed Production System Architecture

```mermaid
flowchart LR
  User["Developer Browser"] -->|HTTPS| CDN["Frontend CDN (Static Vite Build)"]
  User -->|HTTPS / API| Proxy["Reverse Proxy / TLS Terminator"]
  Proxy --> API["Node.js Express API (trust proxy = 1)"]
  API -->|Read/Write metadata| DB["PostgreSQL (or MongoDB)"]
  API -->|Optional large graphs| Obj["Object Storage (S3 / R2)"]
  API -->|Enqueue job| Queue["Redis + BullMQ (Phase B)"]
  Queue --> Worker["Analysis Worker Process (AST + GitHub)"]
  Worker -->|Fixed HTTPS hosts| GH["api.github.com / raw.githubusercontent.com"]
  API -->|Bounded tokens + cache| Groq["Groq API"]
```

---

## 2. Existing Infrastructure (Observed Facts)

| Component | Current Implementation | File |
| :--- | :--- | :--- |
| HTTP Server | `app.listen(env.PORT)` with no `SIGTERM`/`SIGINT` shutdown | `server/src/server.ts` |
| Security Headers | `helmet()` enabled | `server/src/app.ts:15` |
| CORS | Origin allowlist via `CLIENT_URL` + localhost in non-production | `server/src/config/cors.ts` |
| Body Limit | `express.json({ limit: '64kb' })` | `server/src/app.ts:17` |
| Rate Limiting | `apiRateLimiter` (120/min), `analyzeRateLimiter` (15/min), `aiRateLimiter` (25/min) — in-memory store | `server/src/middleware/rate-limiter.ts` |
| Analysis Store | In-memory `Map` (`MAX_STORED_JOBS=50`, `ANALYSIS_TTL_MS=30m`) | `server/src/modules/analysis/analysis.store.ts` |
| Job Queue | `pLimit(env.MAX_CONCURRENT_JOBS)` (`default: 3`) | `server/src/modules/analysis/analysis.queue.ts` |
| Container / CI | No `Dockerfile` or CI/CD deployment config present | Root workspace |

---

## 3. Critical Risks (Observed Facts)

1. **Unprotected AI call on `GET /api/analyses/:id/summary`:** `analysis.routes.ts:37` invokes `getOrGenerateOverview()` (Groq API call) without `aiRateLimiter`. Repeated GET requests can trigger unthrottled Groq charges on uncached jobs.
2. **Missing `trust proxy` setting:** `server/src/app.ts` does not call `app.set('trust proxy', 1)`. Behind Render/Railway/Nginx/Cloudflare, `express-rate-limit` collapses all users to the proxy IP.
3. **Memory / OOM ceiling:** `MAX_STORED_JOBS=50` × `MAX_TOTAL_SOURCE_BYTES=15 MB` allows up to **750 MB of raw source text alone** (plus AST maps, graphs, and caches — easily > 1 GB RAM), causing OOM kills on starter 512 MB–1 GB instances.
4. **Zero persistence across restarts:** Deploys, crashes, or horizontal scaling wipe all active analyses, graphs, and cached AI explanations.
5. **In-memory rate limiting:** Resets on every restart and cannot coordinate across multiple API instances.
6. **Health endpoint information disclosure:** `GET /api/health` returns `groqModel` (`server/src/app.ts:25`). Minor, but unnecessary in public production responses.

---

## 4. Database Recommendations

### Observed
No database exists. `AnalysisJob` stores `graph`, `parsedFiles`, `sourceFiles`, `configFiles`, `resolvedImportsByFile`, `flows`, `readmeContent`, `aiExplanationCache`, and `aiOverview` in RAM.

### Proposed Comparison
| Criteria | PostgreSQL (Recommended for long-term) | MongoDB (Simplest document fit) |
| :--- | :--- | :--- |
| Graph/JSON payloads | `jsonb` works well for < 2 MB graphs | Native BSON documents (16 MB max doc limit) |
| Relational integrity | Strong FKs for users, analyses, share links | Manual/app-level references |
| TTL expiration | Cron/pg_cron or app sweep on `expires_at` | Native TTL index on `expiresAt` |
| Hosting cost (MVP) | Free/low tiers (Neon, Supabase, Railway) | Free/low tiers (MongoDB Atlas M0) |

**Recommendation:** Use **PostgreSQL (with `jsonb` for small graphs + Object Storage for large graphs > 1 MB)** if adding accounts/shareable reports, OR **MongoDB Atlas** for fastest document-only MVP persistence. **Do not** persist full `sourceFiles` or `parsedFiles` AST maps in the primary database long-term — re-fetch single files on demand from GitHub raw content pinned to the analyzed `commitSha`, or store temporary blobs in object storage with a short TTL.

### Proposed Schema (PostgreSQL example)
- `repositories(id, owner, name, default_branch, created_at)` — UNIQUE `(owner, name)`
- `analyses(id, repository_id, branch, commit_sha, analyzer_version, schema_version, status, is_partial, partial_reason, stats_jsonb, summary_jsonb, graph_url_or_jsonb, ai_overview, created_at, expires_at)` — INDEX `(repository_id, commit_sha, analyzer_version, schema_version)`, INDEX `(expires_at)`
- `ai_explanations(id, analysis_id, node_id, prompt_kind, content, references_jsonb, created_at)` — UNIQUE `(analysis_id, node_id, prompt_kind)`
- `shared_reports(slug, analysis_id, created_at, expires_at, is_public)` — UNIQUE `(slug)`

---

## 5. Background Job Recommendations

- **Observed:** `p-limit(3)` runs jobs inside the Express HTTP process. A crash, OOM, or restart kills in-flight analyses with no retry or recovery.
- **Comparison:**
  - **Phase A (Single-instance MVP launch):** Keep `p-limit` but lower `MAX_CONCURRENT_JOBS=2`, drop `sourceFiles`/`parsedFiles` from memory after completion (or cap `MAX_STORED_JOBS=15`), and add graceful `SIGTERM` draining.
  - **Phase B (Multi-user / horizontal scale):** Introduce **Redis + BullMQ** with a **separate worker process** so CPU-heavy TypeScript AST parsing never blocks Express event-loop latency for `/api/health` or cached graph reads.

---

## 6. GitHub Ingestion Security

### Observed Facts (`server/src/engine/scanner/github-scanner.ts`)
- **Fixed hosts:** `GITHUB_API_BASE = 'https://api.github.com'`, `GITHUB_RAW_BASE = 'https://raw.githubusercontent.com'`. User URLs are parsed and never fetched directly.
- **Timeouts:** 15s `AbortController` per request.
- **Encoding:** `encodeURIComponent` applied to owner, repo, commit SHA, and each path segment.
- **Code execution:** Repository code is **never** executed (`npm install` / scripts are never run).
- **Resource bounds:** `MAX_ANALYZED_FILES=500`, `MAX_FILE_SIZE_BYTES=256 KB`, `MAX_TOTAL_SOURCE_BYTES=15 MB`, `DOWNLOAD_CONCURRENCY=8`, `ANALYSIS_TIMEOUT_MS=90_000`.

### Risks & Proposed Hardening
1. **Redirect handling:** Explicitly pass `redirect: 'error'` (or validate redirect host against `raw.githubusercontent.com` / `api.github.com`) to prevent unexpected redirects.
2. **Response byte-streaming cap:** Check `Content-Length` and stream-truncate raw responses so a malicious/mislabeled file cannot exceed `MAX_FILE_SIZE_BYTES` in RAM before `.text()`.
3. **Symlinks & path normalization:** Verify GitHub tree items reject `..` segments or non-`blob` modes (`120000` symlinks) before fetching.
4. **GitHub rate limits:** Unauthenticated GitHub API allows 60 req/hr; production **must** configure a read-only `GITHUB_TOKEN` (5,000 req/hr) or GitHub App installation token.

---

## 7. Groq Cost Controls & Security

### Observed Facts (`server/src/modules/assistant/assistant.service.ts`)
- API key is backend-only (`env.GROQ_API_KEY`) and never sent to the client.
- `max_tokens: 1800` with at most **1** bounded continuation (`max_tokens: 700`) on `finish_reason === 'length'`.
- `timeout: 20_000`, 1 retry with 600–800ms backoff on `429`/5xx.
- Node explanations and overview are cached per analysis (`aiExplanationCache`, `aiOverview`).
- Prompt-injection framing treats repository files as untrusted data; file references are validated against actual graph nodes.

### Proposed Hardening for Public Launch
1. Add `aiRateLimiter` to `GET /api/analyses/:id/summary` (or split cached summary read from AI generation `POST /api/analyses/:id/overview`).
2. Add **per-analysis AI budget** (e.g., max 15 Q&A calls / analysis) and **daily global spend/token cap** tracked in Redis/DB.
3. Add **per-IP daily quota** (e.g., 5 analyses/day, 30 AI requests/day) suitable for an anonymous MVP without forcing mandatory signup.
4. Consider disabling or capping the `700`-token continuation under high load.

---

## 8. API Protection Strategy (Endpoint Inventory)

| Endpoint | Compute | GitHub | Groq | Returns Source | Rate Limiter (Current) | Proposed Requirement |
| :--- | :---: | :---: | :---: | :---: | :--- | :--- |
| `GET /api/health` | Low | No | No | No | `apiRateLimiter` | Remove `groqModel`; split `/ready` |
| `POST /api/repositories/analyze` | High | Yes | No | No | `api` + `analyze` (15/m) | Tighter `5/min`, `20/day` per IP + dedup |
| `POST /api/repositories/demo` | Low | No | No | No | `api` + `analyze` | Keep lightweight |
| `GET /api/analyses/:id` | Low | No | No | No | `apiRateLimiter` | Validate UUID |
| `GET /api/analyses/:id/graph` | Med | No | No | No | `apiRateLimiter` | Add ETag / gzip compression |
| `GET /api/analyses/:id/summary` | Med | No | **Yes** | No | `apiRateLimiter` **ONLY** | **Add `aiRateLimiter` / split AI gen** |
| `GET /api/analyses/:id/files/:nodeId` | Low | No | No | **Yes** | `apiRateLimiter` | Enforce node ownership + cap response size |
| `GET /api/analyses/:id/flows` | Low | No | No | No | `apiRateLimiter` | Validate UUID |
| `POST /api/analyses/:id/impact` | Med | No | No | No | `apiRateLimiter` | Enforce `maxDepth <= 5` (Zod) |
| `POST /api/analyses/:id/explain` | Med | No | **Yes** | No | `api` + `ai` (25/m) | Add per-analysis cap |
| `POST /api/analyses/:id/ask` | Med | No | **Yes** | No | `api` + `ai` (25/m) | Add per-analysis cap + question length limit |
| `POST /api/analyses/:id/impact/explain` | Med | No | **Yes** | No | `api` + `ai` (25/m) | Add per-analysis cap |

**Anonymous vs Auth:** Anonymous access is acceptable for initial public MVP launch *with* `trust proxy`, stricter daily IP limits, and optional GitHub OAuth later for saved/shareable reports and higher quotas.

---

## 9. Caching Architecture

**Cache Key Identity:**
`{owner}/{repo}:{branch}:{commitSha}:{analyzerVersion}:{schemaVersion}`
- **Observed:** `analysisStore.findActiveByCacheKey()` deduplicates active in-memory analyses using repository + commit SHA.
- **Proposed Multi-Layer Cache:**
  1. **GitHub metadata & tree:** Short TTL (5–10 min) in memory/Redis to save GitHub API quota.
  2. **AST / Graph / Summary:** Keyed by `commitSha + analyzerVersion + schemaVersion` (immutable per commit SHA — safe to cache 7–30 days in DB/object storage).
  3. **AI Explanations & Overview:** Keyed by `analysisId + nodeId + modelName + promptVersion` (invalidate automatically when `GROQ_MODEL` or prompt version changes).

---

## 10. Large Repository Performance Strategy

- **Observed Limits:** `500` files, `256 KB`/file, `15 MB` total source text, `90s` timeout.
- **Verified Benchmarks (from Phase 3.1 live QA):**
  - `Ayush93898/json-jungle` (48 files, 159 edges): `145 FPS` idle / `141 FPS` OrbitControls, `63 MB` browser JS heap.
  - `pmndrs/zustand` (49 files, 106 edges): Clean rendering, `28` reverse-BFS impact nodes.
- **Not Yet Stress-Tested (Assumptions / Required Testing):** `250` and `500` file repos, `200 KB+` dense files, and `>1000` edges have **not** been benchmarked.
- **Proposed Strategy:**
  - Add gzip/Brotli compression middleware on Express for `/graph` responses.
  - Run AST parsing inside a **worker thread** or separate BullMQ worker so 250–500 file repos never stall API responses.
  - Add a benchmark script testing synthetic `50`, `250`, and `500`-file fixtures for peak RSS memory, parse duration, JSON payload size, and browser FPS.

---

## 11. Shareable Report Architecture

To let developers safely share an analysis URL (`/r/:slug`):
- **Include:** Repository metadata (`owner`, `name`, `branch`, `commitSha`), architecture overview, entry points, normalized dependency graph (no raw file contents), computed impact summaries, and cached AI overview.
- **Exclude:** Raw source code (`sourceFiles`), internal tokens, and server errors.
- **Policy:** Read-only immutable snapshot tied to `commitSha`, 30-day default expiration (or permanent for authenticated owners in a future phase).

---

## 12. Deployment Architecture

| Layer | Low-Cost MVP Option | Growth Option |
| :--- | :--- | :--- |
| Frontend (`client/dist`) | Cloudflare Pages / Vercel (Free) | Cloudflare Pages / Vercel |
| Backend API (`server/dist`) | Render / Railway / Fly.io (1 GB RAM) | Multi-instance container behind LB |
| Worker Process | Co-located (`MAX_CONCURRENT_JOBS=2`) | Dedicated worker service (BullMQ) |
| Database | Neon Postgres / MongoDB Atlas M0 | Managed Postgres + Object Storage |
| Redis | Not required day-1 if single-instance | Upstash Redis (rate limits + BullMQ) |

**Required Prod Config:** `NODE_ENV=production`, `CLIENT_URL=https://app.example.com`, `GROQ_API_KEY`, `GROQ_MODEL`, `GITHUB_TOKEN`, `app.set('trust proxy', 1)`, HTTPS-only termination, `SIGTERM` graceful shutdown, and a multi-stage `Dockerfile`.

---

## 13. Observability

- **Observed:** Basic structured `logger` (`server/src/utils/logger.ts`). No request IDs, no error tracking SDK, no latency/Groq metrics.
- **Proposed Lightweight Stack:**
  1. Request ID middleware (`X-Request-Id` via `crypto.randomUUID()`).
  2. Structured JSON logs including `requestId`, `analysisId`, `repo`, `durationMs`, `status`, `filesAnalyzed`, `edgesCount`, `groqTokensUsed` (never log `GROQ_API_KEY`, `GITHUB_TOKEN`, or raw source code).
  3. Error tracking (e.g., Sentry free tier) on backend + frontend.
  4. Separate `/api/health` (liveness) and `/api/ready` (DB/Redis/Groq config check).

---

## 14. Security Checklist

- [x] `GROQ_API_KEY` stays strictly server-side (`server/src/config/env.ts`).
- [x] Fixed GitHub API & raw-content hosts (`github-scanner.ts`).
- [x] Repository code is never executed.
- [x] `helmet()` and `64kb` JSON body limit enabled.
- [x] Zod validation on request bodies.
- [x] Safe Markdown rendering (no `dangerouslySetInnerHTML`).
- [ ] `app.set('trust proxy', 1)` enabled for reverse-proxy deployments.
- [ ] `aiRateLimiter` applied to `GET /api/analyses/:id/summary`.
- [ ] `redirect: 'error'` and streaming byte cap on GitHub raw fetches.
- [ ] Persistent/distributed rate limiting across restarts.
- [ ] Per-analysis & global daily Groq token/cost caps.
- [ ] Remove `groqModel` from public `GET /api/health`.

---

## 15. Production Readiness Scorecard

| Dimension | Score | Basis (Observed Facts) |
| :--- | :---: | :--- |
| **Security (Core)** | **7 / 10** | Helmet, Zod, fixed GitHub hosts, no code exec; missing `trust proxy`, redirect guard, summary limiter |
| **Reliability** | **4 / 10** | In-memory store, no `SIGTERM` shutdown, no crash recovery |
| **Persistence** | **1 / 10** | 100% in-memory `Map`; wiped on restart |
| **Background Jobs** | **4 / 10** | `p-limit(3)` works for MVP load; no retries or worker isolation |
| **API Protection** | **5 / 10** | In-memory rate limits; `GET /summary` bypasses `aiRateLimiter`; no `trust proxy` |
| **AI Cost Control** | **6 / 10** | Caching + `max_tokens: 1800` + 1 bounded continuation; no per-analysis or daily cap |
| **Performance** | **7 / 10** | `141–145 FPS` on 48–49 file repos; 250–500 file repos untested |
| **Caching** | **6 / 10** | Commit-SHA dedup + per-analysis AI cache; lost on restart |
| **Observability** | **3 / 10** | Basic logger; no request IDs, Sentry, or metrics |
| **Deployment Readiness** | **3 / 10** | Builds cleanly, zero Dockerfile/CI/CD/process shutdown config |
| **Data Privacy** | **7 / 10** | Public repos only, no mandatory accounts, TTL cleanup; no source-free share mode yet |
| **Recovery Behavior** | **3 / 10** | Graceful client errors, but restarts lose all active jobs |
| **Overall** | **4.7 / 10** | **Ready for private beta / single-instance soft launch after Phase A; NOT ready for high-traffic public production yet.** |

---

## 16. Phased Implementation Roadmap & 17. Complexity Estimates

| Phase | Scope | Complexity |
| :--- | :--- | :---: |
| **Phase A — Safe Soft-Launch Hardening (1–2 days)** | Add `app.set('trust proxy', 1)`, protect `GET /summary` with `aiRateLimiter`, add `redirect: 'error'` + streaming size cap, lower `MAX_STORED_JOBS=15`, add `SIGTERM` shutdown, request IDs, remove `groqModel` from `/health`, add multi-stage `Dockerfile`, run 250/500-file stress test. | **Low** |
| **Phase B — Persistence & Shareable Reports (3–5 days)** | Add PostgreSQL (or MongoDB) for `repositories`, `analyses`, `ai_explanations`, and `shared_reports` (`/r/:slug` excluding raw source); add per-analysis & daily Groq token budgets. | **Medium** |
| **Phase C — Horizontal Scale & Worker Isolation (4–6 days)** | Add Redis + BullMQ + dedicated AST worker process, distributed rate limiting, Sentry monitoring, and optional GitHub OAuth for higher quotas. | **Medium–High** |

---

## 18. Remaining Known Product Limitations

| Limitation | Status | Notes |
| :--- | :--- | :--- |
| Wildcard `exports` in `IMPORTANT ENTRY POINTS` | **Unresolved** | `ModuleResolver` resolves wildcard subpaths for Impact, but Overview entry-point list may omit them (seen on `pmndrs/zustand`) |
| Production vs Tests & Examples classification | **Partial** | Addressed in frontend `ChangeImpactPanel.tsx` UI pills; backend `ChangeImpactResponse` unchanged |
| In-memory analysis persistence | **Unresolved** | Wiped on server restart |
| Static-analysis boundaries | **Expected MVP** | AST-based; does not prove runtime execution paths |
| Large repository stress testing (250–500 files) | **Untested** | Only 48–49 file real repos benchmarked live |
| Shareable report URLs | **Unresolved** | Not yet implemented |
