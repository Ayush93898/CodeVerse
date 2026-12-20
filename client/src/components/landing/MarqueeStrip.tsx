import React from 'react';

const MARQUEE_ITEMS = [
  'ZERO-CLONE RECONNAISSANCE',
  'AST-VERIFIED DEPENDENCIES',
  'TRANSITIVE CHANGE IMPACT',
  'GROUNDED AI EXPLANATIONS',
  'INTERACTIVE 3D ARCHITECTURE',
];

export const MarqueeStrip: React.FC = () => {
  return (
    <div
      aria-label="CodeVerse capabilities"
      className="cv-marquee relative w-full overflow-hidden border-y border-outline-variant bg-surface-secondary/75 py-3.5 select-none"
    >
      <div className="cv-marquee-track items-center">
        {[0, 1].map((dupIdx) => (
          <div
            key={dupIdx}
            aria-hidden={dupIdx === 1}
            className="flex items-center gap-8 pr-8 shrink-0"
          >
            {MARQUEE_ITEMS.map((item) => (
              <React.Fragment key={`${dupIdx}-${item}`}>
                <span className="font-mono text-mono-xs tracking-[0.18em] text-on-surface-secondary whitespace-nowrap">
                  {item}
                </span>
                <span
                  className="w-1.5 h-1.5 rotate-45 bg-gradient-to-br from-primary to-secondary shrink-0"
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
