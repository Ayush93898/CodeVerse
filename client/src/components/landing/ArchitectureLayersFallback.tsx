import React from 'react';

export const ArchitectureLayersFallback: React.FC = () => (
  <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-6 bg-obsidian bg-spatial-grid">
    {[
      { label: 'Frontend', color: '#55DEFF' },
      { label: 'Routes & API', color: '#FF7958' },
      { label: 'Services', color: '#926BFF' },
      { label: 'Models & Data', color: '#C9F66C' },
    ].map((l) => (
      <div
        key={l.label}
        className="w-full max-w-xs px-4 py-3 rounded-xl border border-white/10 bg-white/[0.04] flex items-center justify-between"
      >
        <span className="text-[13px] font-medium text-on-surface">{l.label}</span>
        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: l.color }} />
      </div>
    ))}
  </div>
);
