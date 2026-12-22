import React from 'react';

const MARQUEE_ITEMS = [
  { label: 'TYPESCRIPT AST PARSER', accent: 'bg-secondary' },
  { label: 'ZERO-CLONE INGESTION', accent: 'bg-acid' },
  { label: '3D DEPENDENCY TOPOLOGY', accent: 'bg-primary' },
  { label: 'REVERSE-BFS IMPACT ENGINE', accent: 'bg-warning' },
  { label: 'GROUNDED GROQ INTELLIGENCE', accent: 'bg-secondary' },
  { label: 'STATIC EXECUTION FLOWS', accent: 'bg-acid' },
];

export const MarqueeStrip: React.FC = () => {
  return (
    <div
      aria-label="CodeVerse capabilities"
      className="cv-marquee relative w-full overflow-hidden border-y border-outline bg-surface-secondary/85 py-3.5 select-none"
    >
      <div className="cv-marquee-track items-center">
        {[0, 1].map((dupIdx) => (
          <div
            key={dupIdx}
            aria-hidden={dupIdx === 1}
            className="flex items-center gap-10 pr-10 shrink-0"
          >
            {MARQUEE_ITEMS.map((item) => (
              <React.Fragment key={`${dupIdx}-${item.label}`}>
                <span className="font-mono text-[11px] font-medium tracking-[0.22em] text-on-surface-secondary whitespace-nowrap">
                  {item.label}
                </span>
                <span
                  className={`w-1.5 h-1.5 rotate-45 ${item.accent} shrink-0 opacity-80`}
                  aria-hidden="true"
                />
              </React.Fragment>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};
