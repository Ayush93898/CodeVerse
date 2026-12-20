# CodeVerse — Understand Any Codebase. Explore Every Connection.

CodeVerse is an AI-powered 3D GitHub codebase explorer built with React, Three.js / React Three Fiber, Node.js, TypeScript Compiler AST analysis, and Groq.

Paste any public GitHub repository URL to inspect its file hierarchy, statically extract imports/exports/routes/calls, explore an interactive 3D architecture universe, step through statically inferred execution flows, and ask grounded AI questions with clickable source references.

---

## Architecture Overview

CodeVerse is structured as a modular monolith using npm workspaces:

- `shared/` (`@codeverse/shared`): Shared TypeScript contracts and Zod schemas for graphs, analysis jobs, file details, execution flows, and AI responses.
- `server/` (`@codeverse/server`): Express + TypeScript backend containing:
  - **GitHub Ingestion** (`src/engine/scanner/`): Validates public `github.com` URLs, fetches metadata, commit SHA, recursive tree, and bounded source files from fixed GitHub API/raw hosts.
  - **AST Analysis Engine** (`src/engine/parser/`, `src/engine/resolver/`, `src/engine/graph-builder/`): Uses the TypeScript Compiler API (`typescript`) to parse `.js`, `.jsx`, `.mjs`, `.cjs`, `.ts`, and `.tsx` files, resolve relative imports and `tsconfig.json` path aliases, extract Express routes and static calls, classify files, and validate the dependency graph.
  - **In-Memory Job Registry** (`src/modules/analysis/`): Asynchronous job queue with bounded concurrency, duplicate cache keys, and 30-minute TTL cleanup (restarting the server clears in-memory analysis sessions).
  - **Groq AI Assistant** (`src/modules/assistant/`): Server-side Groq integration with keyword + neighbor context retrieval, prompt-injection hardening, response reference validation, rate limiting, and per-analysis explanation caching.
- `client/` (`@codeverse/client`): React + Vite + TypeScript + Tailwind CSS + Three.js (`@react-three/fiber`, `@react-three/drei`) + Zustand frontend preserving the CodeVerse Spatial Explorer design system.

---

## Project Structure

```text
codeverse/
├── package.json
├── .gitignore
├── README.md
├── shared/
│   ├── package.json
│   ├── tsconfig.json
│   └── src/index.ts
├── server/
│   ├── .env
│   ├── .env.example
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── app.ts
│       ├── server.ts
│       ├── config/
│       ├── engine/
│       │   ├── demo-fixture.ts
│       │   ├── scanner/
│       │   ├── parser/
│       │   ├── resolver/
│       │   └── graph-builder/
│       ├── middleware/
│       ├── modules/
│       │   ├── analysis/
│       │   ├── assistant/
│       │   ├── graph/
│       │   └── repository/
│       ├── tests/
│       └── utils/
└── client/
    ├── index.html
    ├── package.json
    ├── tailwind.config.js
    ├── tsconfig.json
    ├── vite.config.ts
    └── src/
        ├── App.tsx
        ├── main.tsx
        ├── components/
        ├── pages/
        ├── services/
        ├── store/
        ├── styles/
        ├── test/
        ├── three/
        └── utils/
```

---

## Prerequisites

- **Node.js** `>= 20` (verified on `v23.1.0`)
- **npm** `>= 10`
- A **Groq API key** for AI explanations and Q&A (optional for static 3D exploration; required for `CodeVerse AI`)

---

## Environment Configuration

Configure `server/.env` (see `server/.env.example`):

```env
GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=llama-3.3-70b-versatile
PORT=5000
CLIENT_URL=http://localhost:5173
GITHUB_TOKEN=
```

- `GROQ_API_KEY`: Your Groq API key (kept strictly on the backend, never sent to the browser).
- `GROQ_MODEL`: Any supported Groq text model identifier.
- `PORT`: Backend HTTP port (default `5000`).
- `CLIENT_URL`: Allowed CORS origin(s) for the frontend.
- `GITHUB_TOKEN`: Optional GitHub personal access token to increase GitHub REST API rate limits for public repositories.

---

## Installation & Running

```bash
# 1. Install all workspace dependencies
npm install

# 2. Build the shared contracts package
npm run build --workspace=shared

# 3. Run both backend (port 5000) and frontend (port 5173) in development
npm run dev
```

Or run them individually:

```bash
npm run dev:server
npm run dev:client
```

Open `http://localhost:5173` in your browser.

---

## Scripts

- `npm run dev` — Start both server and client in watch mode
- `npm run build` — Build `shared`, `server`, and `client` production bundles
- `npm run typecheck` — Run TypeScript type checking across all workspaces
- `npm run test` — Run backend unit/integration tests and frontend component tests

---

## REST API Endpoints

- `GET /api/health` — Server health and Groq configuration status
- `POST /api/repositories/analyze` — Queue a public GitHub repository analysis (`202 Accepted`)
- `POST /api/repositories/demo` — Run real AST analysis on the local `orbit-labs/commerce-platform` fixture (`202 Accepted`)
- `GET /api/analyses/:id` — Poll analysis job progress and stage status
- `GET /api/analyses/:id/graph` — Retrieve the validated dependency graph
- `GET /api/analyses/:id/summary` — Retrieve repository statistics and overview
- `GET /api/analyses/:id/files/:nodeId` — Retrieve file metadata, source preview, and incoming/outgoing dependencies
- `GET /api/analyses/:id/flows` — Retrieve statically inferred execution flows
- `POST /api/analyses/:id/explain` — Generate a grounded Groq explanation for a selected node
- `POST /api/analyses/:id/ask` — Ask a grounded question about the codebase with validated source references

---

## Analysis Scope, Limits & Security

- **Supported languages:** `.js`, `.jsx`, `.mjs`, `.cjs`, `.ts`, `.tsx`
- **Public repositories only:** Private repositories and non-`github.com` URLs are rejected.
- **No code execution:** Target repository scripts are never executed and dependencies are never installed.
- **Resource limits:** Max `500` analyzed files, `256 KB` per file, `15 MB` total downloaded source text. Repositories exceeding these limits are marked as `partial` with clear reasons.
- **In-memory storage:** Analysis sessions expire after 30 minutes and are cleared on server restart.
- **Prompt injection defense:** Repository source code and READMEs are treated strictly as untrusted data in Groq prompts.
