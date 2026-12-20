# CodeVerse — 3D Node Accounting (`Ayush93898/json-jungle`)

- **Analysis ID:** `f947d03d-921b-4c06-b03f-7fe44a83636c`
- **Commit SHA:** `77d334b55aba49859789cc9d71bd6038f7b9e045`
- **Total Nodes:** `74` (`1` root, `25` directories, `48` files)
- **Total Edges:** `232` (`73` `CONTAINS`, `100` `IMPORTS`, `57` `CALLS`, `1` `DYNAMIC_IMPORTS`, `1` `ROUTE_USES`) — **0 dangling**
- **Connected Files (>=1 dep edge):** `44` | **Isolated Files (0 dep edges):** `4` | **Unexplained Rendered Dots:** `0`

## Root Cause of Visually Floating / Disconnected Dots
1. **Low-opacity background edges (`EdgeRenderer.tsx`):** `CONTAINS` edges render at `opacity: 0.25` (`#1E2536`) and unselected dependency edges render at `opacity: 0.45` (`#2D374E`), dropping to **`opacity: 0.16`** when any node is selected — nearly invisible against `#080A12`.
2. **Ambient starfield (`ParticleEffects.tsx`):** Decorative background particles can visually resemble small distant file nodes from wide zoom angles.
3. **4 legitimately isolated files:** `client/postcss.config.js`, `client/tailwind.config.js`, `client/vite.config.ts`, and `output/json-jungle-product-demo.spec.js` have zero local imports/dependents (only `CONTAINS` link to parent directory).

## Complete Node Accounting Table (All 74 Nodes)

| # | Node ID | Path | Kind | Classification | Cluster | Dep In | Dep Out | CONTAINS | Isolated |
|---:|---|---|---|---|---|---:|---:|---:|:---:|
| 1 | `root` | `Ayush93898/json-jungle` | root | root | root | 0 | 0 | 3 | No |
| 2 | `dir:client` | `client` | directory | directory | utilities | 0 | 0 | 5 | No |
| 3 | `dir:client/src` | `client/src` | directory | directory | frontend | 0 | 0 | 7 | No |
| 4 | `dir:client/src/components` | `client/src/components` | directory | directory | frontend | 0 | 0 | 7 | No |
| 5 | `dir:client/src/components/explorer` | `client/src/components/explorer` | directory | directory | frontend | 0 | 0 | 5 | No |
| 6 | `dir:client/src/components/explorer/canopy` | `client/src/components/explorer/canopy` | directory | directory | frontend | 0 | 0 | 3 | No |
| 7 | `file:client/src/components/explorer/canopy/CanopyView.tsx` | `client/src/components/explorer/canopy/CanopyView.tsx` | file | component | frontend | 1 | 5 | 1 | No |
| 8 | `file:client/src/components/explorer/canopy/CanopyNodeCard.tsx` | `client/src/components/explorer/canopy/CanopyNodeCard.tsx` | file | component | frontend | 1 | 4 | 1 | No |
| 9 | `dir:client/src/components/entry` | `client/src/components/entry` | directory | directory | frontend | 0 | 0 | 2 | No |
| 10 | `file:client/src/components/entry/EntryScreen.tsx` | `client/src/components/entry/EntryScreen.tsx` | file | component | frontend | 1 | 9 | 1 | No |
| 11 | `file:client/src/App.tsx` | `client/src/App.tsx` | file | component | frontend | 1 | 8 | 1 | No |
| 12 | `dir:client/src/components/explorer/orbit` | `client/src/components/explorer/orbit` | directory | directory | frontend | 0 | 0 | 7 | No |
| 13 | `file:client/src/components/explorer/orbit/OrbitErrorBoundary.tsx` | `client/src/components/explorer/orbit/OrbitErrorBoundary.tsx` | file | component | frontend | 2 | 2 | 1 | No |
| 14 | `file:client/postcss.config.js` | `client/postcss.config.js` | file | configuration | frontend | 0 | 0 | 1 | YES |
| 15 | `file:client/src/components/explorer/orbit/OrbitNodeMesh.tsx` | `client/src/components/explorer/orbit/OrbitNodeMesh.tsx` | file | component | frontend | 1 | 2 | 1 | No |
| 16 | `file:client/src/components/explorer/orbit/OrbitBranches.tsx` | `client/src/components/explorer/orbit/OrbitBranches.tsx` | file | component | frontend | 1 | 1 | 1 | No |
| 17 | `file:client/src/components/explorer/orbit/OrbitParticles.tsx` | `client/src/components/explorer/orbit/OrbitParticles.tsx` | file | component | frontend | 1 | 0 | 1 | No |
| 18 | `dir:client/src/components/explorer/tree` | `client/src/components/explorer/tree` | directory | directory | frontend | 0 | 0 | 2 | No |
| 19 | `file:client/src/components/explorer/tree/TreeView.tsx` | `client/src/components/explorer/tree/TreeView.tsx` | file | component | frontend | 1 | 8 | 1 | No |
| 20 | `file:client/src/components/explorer/orbit/OrbitView.tsx` | `client/src/components/explorer/orbit/OrbitView.tsx` | file | component | frontend | 1 | 7 | 1 | No |
| 21 | `file:client/src/components/explorer/orbit/OrbitScene.tsx` | `client/src/components/explorer/orbit/OrbitScene.tsx` | file | component | frontend | 1 | 4 | 1 | No |
| 22 | `dir:client/src/components/import` | `client/src/components/import` | directory | directory | frontend | 0 | 0 | 3 | No |
| 23 | `file:client/src/components/import/ImportModal.tsx` | `client/src/components/import/ImportModal.tsx` | file | component | frontend | 1 | 5 | 1 | No |
| 24 | `dir:client/src/components/inspector` | `client/src/components/inspector` | directory | directory | frontend | 0 | 0 | 2 | No |
| 25 | `file:client/src/components/inspector/NodeInspector.tsx` | `client/src/components/inspector/NodeInspector.tsx` | file | component | frontend | 1 | 9 | 1 | No |
| 26 | `dir:client/src/components/explorer/raw` | `client/src/components/explorer/raw` | directory | directory | frontend | 0 | 0 | 2 | No |
| 27 | `file:client/src/components/explorer/raw/RawView.tsx` | `client/src/components/explorer/raw/RawView.tsx` | file | component | frontend | 1 | 6 | 1 | No |
| 28 | `file:client/src/components/import/ErrorStateModal.tsx` | `client/src/components/import/ErrorStateModal.tsx` | file | component | frontend | 1 | 2 | 1 | No |
| 29 | `dir:client/src/components/ui` | `client/src/components/ui` | directory | directory | frontend | 0 | 0 | 5 | No |
| 30 | `file:client/src/components/ui/BrandLogo.tsx` | `client/src/components/ui/BrandLogo.tsx` | file | component | frontend | 2 | 0 | 1 | No |
| 31 | `dir:client/src/features` | `client/src/features` | directory | directory | frontend | 0 | 0 | 3 | No |
| 32 | `dir:client/src/features/ai` | `client/src/features/ai` | directory | directory | frontend | 0 | 0 | 2 | No |
| 33 | `file:client/src/features/ai/aiClient.ts` | `client/src/features/ai/aiClient.ts` | file | unknown | frontend | 2 | 1 | 1 | No |
| 34 | `file:client/src/components/ui/ShortcutsModal.tsx` | `client/src/components/ui/ShortcutsModal.tsx` | file | component | frontend | 1 | 2 | 1 | No |
| 35 | `dir:client/src/components/layout` | `client/src/components/layout` | directory | directory | frontend | 0 | 0 | 2 | No |
| 36 | `file:client/src/components/layout/ExplorerWorkspace.tsx` | `client/src/components/layout/ExplorerWorkspace.tsx` | file | component | frontend | 1 | 17 | 1 | No |
| 37 | `file:client/src/components/ui/TypeBadge.tsx` | `client/src/components/ui/TypeBadge.tsx` | file | component | frontend | 4 | 1 | 1 | No |
| 38 | `file:client/src/components/ui/Toast.tsx` | `client/src/components/ui/Toast.tsx` | file | component | frontend | 1 | 2 | 1 | No |
| 39 | `dir:client/src/features/document` | `client/src/features/document` | directory | directory | frontend | 0 | 0 | 13 | No |
| 40 | `file:client/src/features/document/engine.test.ts` | `client/src/features/document/engine.test.ts` | file | test | frontend | 0 | 13 | 1 | No |
| 41 | `file:client/src/features/document/canopyLayout.ts` | `client/src/features/document/canopyLayout.ts` | file | unknown | frontend | 5 | 3 | 1 | No |
| 42 | `file:client/src/features/document/jsonSyntax.test.ts` | `client/src/features/document/jsonSyntax.test.ts` | file | test | frontend | 0 | 2 | 1 | No |
| 43 | `file:client/src/features/document/engine.ts` | `client/src/features/document/engine.ts` | file | unknown | frontend | 10 | 5 | 1 | No |
| 44 | `file:client/src/features/document/parser.ts` | `client/src/features/document/parser.ts` | file | unknown | frontend | 8 | 1 | 1 | No |
| 45 | `file:client/src/features/document/pathUtils.ts` | `client/src/features/document/pathUtils.ts` | file | unknown | frontend | 8 | 1 | 1 | No |
| 46 | `file:client/src/features/document/jsonSyntax.ts` | `client/src/features/document/jsonSyntax.ts` | file | unknown | frontend | 6 | 0 | 1 | No |
| 47 | `file:client/src/features/document/orbitLayout.ts` | `client/src/features/document/orbitLayout.ts` | file | unknown | frontend | 5 | 3 | 1 | No |
| 48 | `file:client/src/features/document/search.ts` | `client/src/features/document/search.ts` | file | unknown | frontend | 8 | 1 | 1 | No |
| 49 | `file:client/src/features/document/samples.ts` | `client/src/features/document/samples.ts` | file | unknown | frontend | 9 | 0 | 1 | No |
| 50 | `dir:client/src/lib` | `client/src/lib` | directory | directory | frontend | 0 | 0 | 2 | No |
| 51 | `file:client/src/lib/clipboard.ts` | `client/src/lib/clipboard.ts` | file | utility | frontend | 8 | 0 | 1 | No |
| 52 | `file:client/src/features/document/tsGenerator.ts` | `client/src/features/document/tsGenerator.ts` | file | unknown | frontend | 4 | 3 | 1 | No |
| 53 | `file:client/src/features/document/types.ts` | `client/src/features/document/types.ts` | file | unknown | frontend | 12 | 0 | 1 | No |
| 54 | `dir:client/src/store` | `client/src/store` | directory | directory | frontend | 0 | 0 | 3 | No |
| 55 | `file:client/src/store/useExplorerStore.test.ts` | `client/src/store/useExplorerStore.test.ts` | file | test | frontend | 0 | 3 | 1 | No |
| 56 | `file:client/src/main.tsx` | `client/src/main.tsx` | file | component | frontend | 0 | 1 | 1 | No |
| 57 | `file:client/src/store/useExplorerStore.ts` | `client/src/store/useExplorerStore.ts` | file | hook | frontend | 30 | 9 | 1 | No |
| 58 | `file:client/tailwind.config.js` | `client/tailwind.config.js` | file | configuration | frontend | 0 | 0 | 1 | YES |
| 59 | `file:client/vite.config.ts` | `client/vite.config.ts` | file | configuration | frontend | 0 | 0 | 1 | YES |
| 60 | `dir:output` | `output` | directory | directory | utilities | 0 | 0 | 2 | No |
| 61 | `file:output/json-jungle-product-demo.spec.js` | `output/json-jungle-product-demo.spec.js` | file | test | utilities | 0 | 0 | 1 | YES |
| 62 | `dir:server` | `server` | directory | directory | utilities | 0 | 0 | 2 | No |
| 63 | `dir:server/src` | `server/src` | directory | directory | backend | 0 | 0 | 8 | No |
| 64 | `file:server/src/app.test.ts` | `server/src/app.test.ts` | file | test | backend | 0 | 2 | 1 | No |
| 65 | `file:server/src/app.ts` | `server/src/app.ts` | file | route | backend | 4 | 4 | 1 | No |
| 66 | `file:server/src/index.ts` | `server/src/index.ts` | file | unknown | backend | 0 | 4 | 1 | No |
| 67 | `dir:server/src/config` | `server/src/config` | directory | directory | backend | 0 | 0 | 2 | No |
| 68 | `file:server/src/config/env.ts` | `server/src/config/env.ts` | file | configuration | backend | 8 | 0 | 1 | No |
| 69 | `dir:server/src/routes` | `server/src/routes` | directory | directory | backend | 0 | 0 | 2 | No |
| 70 | `file:server/src/routes/aiRoutes.ts` | `server/src/routes/aiRoutes.ts` | file | route | backend | 2 | 6 | 1 | No |
| 71 | `dir:server/src/schemas` | `server/src/schemas` | directory | directory | backend | 0 | 0 | 2 | No |
| 72 | `file:server/src/schemas/aiSchemas.ts` | `server/src/schemas/aiSchemas.ts` | file | model | database | 3 | 0 | 1 | No |
| 73 | `dir:server/src/services` | `server/src/services` | directory | directory | backend | 0 | 0 | 2 | No |
| 74 | `file:server/src/services/groqService.ts` | `server/src/services/groqService.ts` | file | service | backend | 2 | 3 | 1 | No |
