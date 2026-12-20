# CodeVerse 2.0 — Phase 2 Implementation Report
**Repository Intelligence + Guided Onboarding + Transitive Change Impact Explorer**

---

## 1. Architecture Changes

Phase 2 extends CodeVerse from a static 3D repository viewer into a codebase intelligence platform while preserving the modular-monolith architecture, in-memory job store, and dark-obsidian design system:

- **Shared Contracts (`shared/src/index.ts`):** Extended `SummaryResponseSchema` with `repoKind`, `entryPoints`, `architectureAreas`, `explorationRecommendations`, `tourSteps`, and `suggestedQuestions`. Added `ImpactRequestSchema`, `ImpactResponseSchema`, `ExplainImpactRequestSchema`, and `ExplainImpactResponseSchema`.
- **Deterministic Onboarding Builder (`server/src/modules/graph/onboarding.builder.ts`):** Generates repository-kind-aware (`fullstack`, `backend`, `frontend`, `library`) architecture areas, `package.json` + startup entry points, exploration recommendations, grounded tour steps, and dynamic suggested questions.
- **Deterministic Transitive Change Impact Engine (`server/src/modules/graph/impact.engine.ts`):** Computes reverse-BFS transitive dependents across verified static edges with cycle safety, shortest-hop deduplication, relationship filtering, path reconstruction, and evidence preservation.
- **Groq Impact Explanation (`server/src/modules/assistant/assistant.service.ts`):** Feeds the deterministic impact graph and bounded target source snippet to Groq (`explainChangeImpact()`), validates cited file references, and caches explanations per `(nodeId, maxDepth, relationshipTypes)`.
- **Frontend Explorer & Mobile Parity (`client/src/`):** Added `RepositoryOverviewPanel`, `ArchitectureTourBar`, `ChangeImpactPanel`, `MobileInspectorSheet`, and Three.js `Impact` mode highlighting.

---

## 2. Files Created

- `server/src/modules/graph/onboarding.builder.ts`
- `server/src/modules/graph/impact.engine.ts`
- `server/src/tests/impact.test.ts`
- `client/src/components/explorer/RepositoryOverviewPanel.tsx`
- `client/src/components/explorer/ArchitectureTourBar.tsx`
- `client/src/components/explorer/ChangeImpactPanel.tsx`
- `client/src/components/explorer/MobileInspectorSheet.tsx`

## 3. Files Modified

- `shared/src/index.ts`
- `server/src/modules/analysis/analysis.routes.ts`
- `server/src/modules/assistant/assistant.routes.ts`
- `server/src/modules/assistant/assistant.service.ts`
- `client/src/services/api.ts`
- `client/src/store/explorerStore.ts`
- `client/src/three/NodeRenderer.tsx`
- `client/src/three/UniverseCanvas.tsx`
- `client/src/components/assistant/AiAssistantPanel.tsx`
- `client/src/components/explorer/NodeInspectorPanel.tsx`
- `client/src/pages/ExplorerPage.tsx`
- `client/src/test/app.test.tsx`

---

## 4. Repository Overview & Entry-Point Detection

- `GET /api/analyses/:id/summary` now returns `overview` (Groq-generated when configured, deterministic fallback otherwise) plus `buildOnboardingBundle(job)`.
- **Entry-Point Detection:** Uses `detectPackageEntryPoints()` (`package.json` `main`, `module`, `types`, `exports` + root/monorepo startup conventions such as `src/index.ts`, `server/src/app.ts`, `client/src/main.tsx`), falling back to highest static connectivity when no standard entry exists.
- **Repo-Kind Adaptation:** Classifies repositories as `library`, `fullstack`, `backend`, or `frontend` so libraries (e.g., `pmndrs/zustand`) display `Core Package & Bindings`, `Middleware & Extensions`, `Examples & Demos`, and `Test Suite` instead of MERN labels.

## 5. Architecture Tour

- Triggered via **Start Architecture Tour** in `RepositoryOverviewPanel`.
- `ArchitectureTourBar` steps through verified `summary.tourSteps`, updating `selectedNodeId`, focusing the 3D camera, opening the `Inspect` tab, and providing `Previous`, `Next`, and `Exit` controls.

## 6. Transitive Change Impact Engine & Edge Direction

- **Edge Direction Convention:** In CodeVerse, `edge.source -> edge.target` means `source` depends on `target` (e.g., `auth.controller.ts -> auth.service.ts`). If `target` changes, `source` is potentially affected.
- **Algorithm:** `computeChangeImpact()` builds a reverse adjacency map (`target -> incoming edges`) and runs bounded BFS (`maxDepth` 1–5, default `3`, result cap `150` nodes).
- **Cycle & Duplicate-Path Handling:** `visited` set prevents infinite loops on circular imports and self-loops, and places each affected file strictly in its **shortest-hop** group. Hierarchical `CONTAINS` edges are never traversed.
- **API Contracts:**
  - `POST /api/analyses/:id/impact` — Validates `{ nodeId, maxDepth, relationshipTypes }` with Zod; returns `{ selectedNode, summary, levels, paths, limitations }`.
  - `POST /api/analyses/:id/impact/explain` — Validates `{ nodeId, maxDepth, relationshipTypes, question? }`; returns `{ nodeId, explanation, references, cached }`.

## 7. 3D Impact Visualization & Groq Integration

- `UniverseCanvas.tsx` and `NodeRenderer.tsx` differentiate Hop 0 (origin `#8B5CF6` + halo), Hop 1 (`#4CD7F6`), Hop 2 (`#FBBF24`), Hop 3+ (`#A78BFA`), and dimmed unaffected nodes (with a **Hide Unaffected Nodes** toggle).
- `EdgeRenderer.tsx` and `ParticleEffects.tsx` highlight verified `impactResult.paths` edges and animate particles along them.
- `explainChangeImpact()` supplies Groq with the deterministic impact summary, hop levels, evidence lines, limitations, and target file snippet, and validates all file references via `extractValidatedReferences()`.

## 8. Mobile Inspector Parity

- `MobileInspectorSheet.tsx` replaces the minimal mobile card with an expandable/collapsible bottom sheet (`44vh` / `75vh`) featuring 4 tabs:
  - **Overview** (LOC, Imports, Exports, exported symbols, Ask AI)
  - **Deps** (grouped Incoming & Outgoing dependencies with clickable navigation)
  - **Source** (horizontally & vertically scrollable source preview)
  - **Impact** (hop selector `H1`–`H3`, `Analyze Impact`, hop-tagged affected files)
- Includes a **Flow** button when inferred execution flows exist.

---

## 9. Automated Tests & Build Results

- `npm run typecheck` (`shared`, `server`, `client`): **Passed** (0 errors)
- `npm run lint` (`server`, `client`): **Passed** (0 errors)
- `npm test` (run with `BypassSandbox: true` for `supertest` socket binding):
  - `server/src/tests/impact.test.ts`: **6 passed** (Hop 1/2/3 reverse BFS, cycles, shortest-hop multi-path, relationship filters, maxDepth, directory handling, 150-node budget cap, `/summary` & `/impact` API validation)
  - `server/src/tests/retrieval.test.ts`: **2 passed**
  - `server/src/tests/engine.test.ts`: **8 passed**
  - `server/src/tests/api.integration.test.ts`: **5 passed**
  - `client/src/test/app.test.tsx`: **8 passed** (including `RepositoryOverviewPanel`, `ArchitectureTourBar`, `ChangeImpactPanel`, and `MobileInspectorSheet`)
- `npm run build` (`shared`, `server`, `client`): **Passed** (`vite build` succeeded in `7.43s`)

---

## 10. Browser Verification

Verified live in headless Chrome via Chrome DevTools MCP (`http://localhost:5173`):
- **1440 × 900 (Demo):** Verified `Repository Overview` (`FULLSTACK`), Groq `AI PROJECT SUMMARY`, `Start Architecture Tour (5 stops)` camera focus, `Impact` mode on `user.model.ts` (`Direct (H1): 1`, `Indirect: 2`, `Total: 3`), and `Explain Impact` Groq output with clickable file chips.
- **390 × 844 (Mobile):** Verified `MobileInspectorSheet` with `Overview | Deps | Source | Impact` tabs, `Expand` toggle, `Flow` button, and `0` console errors.

---

## 11. Known Limitations & Remaining Issues

- **In-Memory Store:** Analyses expire after 30 minutes or on server restart (per MVP no-DB constraint).
- **Static Analysis Scope:** Reverse-BFS impact identifies *potentially affected* files via static AST relationships (`IMPORTS`, `RE_EXPORTS`, `DYNAMIC_IMPORTS`, `REQUIRES`, `CALLS`, `ROUTE_USES`); dynamic runtime dispatch or untyped reflection is outside static scope.
- **Unimplemented (Out of Scope):** Persistent user accounts, database storage, shareable permalinks, git blame/history, and non-JS/TS languages.
