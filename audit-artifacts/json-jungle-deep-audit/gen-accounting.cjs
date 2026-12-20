const fs = require('fs');
const g = JSON.parse(fs.readFileSync('audit-artifacts/json-jungle-deep-audit/graph.json', 'utf8'));
const inDeg = new Map();
const outDeg = new Map();
const containsDeg = new Map();
for (const e of g.edges) {
  if (e.type === 'CONTAINS') {
    containsDeg.set(e.source, (containsDeg.get(e.source) || 0) + 1);
    containsDeg.set(e.target, (containsDeg.get(e.target) || 0) + 1);
  } else {
    outDeg.set(e.source, (outDeg.get(e.source) || 0) + 1);
    inDeg.set(e.target, (inDeg.get(e.target) || 0) + 1);
  }
}
const lines = [
  '# CodeVerse — 3D Node Accounting (`Ayush93898/json-jungle`)',
  '',
  '- **Analysis ID:** `f947d03d-921b-4c06-b03f-7fe44a83636c`',
  '- **Commit SHA:** `77d334b55aba49859789cc9d71bd6038f7b9e045`',
  '- **Total Nodes:** `74` (`1` root, `25` directories, `48` files)',
  '- **Total Edges:** `232` (`73` `CONTAINS`, `100` `IMPORTS`, `57` `CALLS`, `1` `DYNAMIC_IMPORTS`, `1` `ROUTE_USES`) — **0 dangling**',
  '- **Connected Files (>=1 dep edge):** `44` | **Isolated Files (0 dep edges):** `4` | **Unexplained Rendered Dots:** `0`',
  '',
  '## Root Cause of Visually Floating / Disconnected Dots',
  '1. **Low-opacity background edges (`EdgeRenderer.tsx`):** `CONTAINS` edges render at `opacity: 0.25` (`#1E2536`) and unselected dependency edges render at `opacity: 0.45` (`#2D374E`), dropping to **`opacity: 0.16`** when any node is selected — nearly invisible against `#080A12`.',
  '2. **Ambient starfield (`ParticleEffects.tsx`):** Decorative background particles can visually resemble small distant file nodes from wide zoom angles.',
  '3. **4 legitimately isolated files:** `client/postcss.config.js`, `client/tailwind.config.js`, `client/vite.config.ts`, and `output/json-jungle-product-demo.spec.js` have zero local imports/dependents (only `CONTAINS` link to parent directory).',
  '',
  '## Complete Node Accounting Table (All 74 Nodes)',
  '',
  '| # | Node ID | Path | Kind | Classification | Cluster | Dep In | Dep Out | CONTAINS | Isolated |',
  '|---:|---|---|---|---|---|---:|---:|---:|:---:|',
];
g.nodes.forEach((n, i) => {
  const ideg = inDeg.get(n.id) || 0;
  const odeg = outDeg.get(n.id) || 0;
  const cdeg = containsDeg.get(n.id) || 0;
  const iso = n.kind === 'file' && ideg === 0 && odeg === 0 ? 'YES' : 'No';
  lines.push(
    `| ${i + 1} | \`${n.id}\` | \`${n.path}\` | ${n.kind} | ${n.classification} | ${n.cluster || '-'} | ${ideg} | ${odeg} | ${cdeg} | ${iso} |`
  );
});
fs.writeFileSync('CODEVERSE_3D_NODE_ACCOUNTING.md', lines.join('\n') + '\n');
console.log('WROTE CODEVERSE_3D_NODE_ACCOUNTING.md with', g.nodes.length, 'rows');
