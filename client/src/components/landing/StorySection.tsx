import React, { Suspense, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'framer-motion';
import { SignatureGraphPoster } from './SignatureGraphPoster';

const LazySignatureGraph3D = React.lazy(() => import('./SignatureGraph3D'));

const EASE_APPLE = [0.22, 1, 0.36, 1] as const;

const BEATS = [
  {
    id: 0 as const,
    index: '01',
    label: 'Explore',
    status: 'Clustering modules',
    title: 'Scattered files become clear modules.',
    body: 'CodeVerse groups your repository into architectural clusters so you can orient yourself in seconds.',
  },
  {
    id: 1 as const,
    index: '02',
    label: 'Understand',
    status: 'Drawing AST edges',
    title: 'Every dependency draws into view.',
    body: 'AST-parsed imports, re-exports, and path aliases connect each module with verified edges.',
  },
  {
    id: 2 as const,
    index: '03',
    label: 'Impact',
    status: 'Tracing downstream pulse',
    title: 'See what depends on a change.',
    body: 'Select any node to trace downstream dependents before editing a single line of code.',
  },
];

export const StorySection: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef(0);
  const [activeBeat, setActiveBeat] = useState<0 | 1 | 2>(0);
  const [isCompact, setIsCompact] = useState(false);

  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsCompact(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end end'],
  });

  // Zero-lag scroll: write directly to a ref for Three.js, only setState when discrete beat changes
  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    progressRef.current = latest;
    const nextBeat: 0 | 1 | 2 = latest < 0.34 ? 0 : latest < 0.67 ? 1 : 2;
    setActiveBeat((prev) => (prev === nextBeat ? prev : nextBeat));
  });

  const current = BEATS[activeBeat];

  function jumpToBeat(beatId: 0 | 1 | 2) {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const totalScrollable = Math.max(1, el.offsetHeight - window.innerHeight);
    const targetFraction = beatId === 0 ? 0.12 : beatId === 1 ? 0.5 : 0.92;
    const top = window.scrollY + rect.top + totalScrollable * targetFraction;
    window.scrollTo({ top, behavior: 'smooth' });
  }

  // Mobile (<768px) or reduced motion: nothing pinned — show 3 stacked still frames
  if (isCompact || reducedMotion) {
    return (
      <section
        id="story"
        className="py-20 px-5 md:px-8 border-t border-hairline max-w-content mx-auto w-full"
      >
        <div className="mb-12 flex items-end justify-between gap-4">
          <h2 className="type-h2 text-ink">From files to impact.</h2>
          <span className="px-2.5 py-1 rounded-full bg-surface-dark border border-hairline text-[12px] text-ink-secondary shrink-0">
            Illustrative
          </span>
        </div>

        <div className="flex flex-col gap-10">
          {BEATS.map((beat) => (
            <article key={beat.id} className="flex flex-col gap-4">
              <div className="relative h-[220px] rounded-[20px] bg-[#0B0D12] border border-white/[0.12] p-3 overflow-hidden">
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      beat.id === 2
                        ? 'radial-gradient(ellipse 75% 65% at 50% 50%, rgba(255,159,10,0.14) 0%, transparent 72%)'
                        : 'radial-gradient(ellipse 75% 65% at 50% 50%, rgba(41,151,255,0.14) 0%, transparent 72%)',
                  }}
                  aria-hidden="true"
                />
                <div className="absolute top-3 left-3 cv-glass border border-hairline rounded-full px-2.5 py-1 flex items-center gap-1.5 text-[11px] pointer-events-none z-10">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      beat.id === 2 ? 'bg-[#FF9F0A]' : 'bg-[#2997FF]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="font-mono text-ink-secondary">{beat.index}</span>
                  <span className="text-ink font-medium">{beat.status}</span>
                </div>
                <SignatureGraphPoster beat={beat.id} />
              </div>
              <div>
                <p
                  className={`text-[12px] font-medium uppercase tracking-[0.04em] ${
                    beat.id === 2 ? 'text-[#FF9F0A]' : 'text-link'
                  }`}
                >
                  {beat.index} · {beat.label}
                </p>
                <h3 className="type-h3 text-ink mt-1">{beat.title}</h3>
                <p className="type-body text-ink-secondary mt-1.5">{beat.body}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
    );
  }

  // Desktop: cleanly aligned pinned section — entire header + 3D stage + step switcher fit in 1 viewport
  return (
    <section
      id="story"
      ref={containerRef}
      className="relative h-[220vh] border-t border-hairline"
    >
      <div className="sticky top-14 h-[calc(100dvh-3.5rem)] max-w-content mx-auto px-8 py-8 flex flex-col justify-center gap-6">
        {/* Clean single-row header — never wraps awkwardly */}
        <div className="flex items-end justify-between gap-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.28, ease: EASE_APPLE }}
              className="flex-1 min-w-0"
            >
              <p className="text-[13px] font-medium mb-1.5 flex items-center gap-2">
                <span className="font-mono text-ink-secondary">{current.index}</span>
                <span className={current.id === 2 ? 'text-[#FF9F0A]' : 'text-link'}>
                  {current.label}
                </span>
              </p>
              <h2 className="text-[clamp(1.75rem,3.4vw,2.75rem)] leading-[1.1] tracking-[-0.025em] font-semibold text-ink">
                {current.title}
              </h2>
              <p className="text-[16px] leading-[1.5] text-ink-secondary mt-2 max-w-[70ch]">
                {current.body}
              </p>
            </motion.div>
          </AnimatePresence>
          <span className="px-2.5 py-1 rounded-full bg-surface-dark border border-hairline text-[12px] text-ink-secondary shrink-0">
            Illustrative
          </span>
        </div>

        {/* Flex-fitted 3D stage with subtle optical spotlight & legend */}
        <div className="relative flex-1 min-h-[280px] max-h-[440px] w-full rounded-[24px] bg-[#0B0D12] border border-white/[0.12] overflow-hidden">
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                current.id === 2
                  ? 'radial-gradient(ellipse 65% 58% at 50% 50%, rgba(255, 159, 10, 0.11) 0%, rgba(158, 112, 255, 0.05) 48%, transparent 78%)'
                  : 'radial-gradient(ellipse 65% 58% at 50% 50%, rgba(41, 151, 255, 0.11) 0%, rgba(158, 112, 255, 0.05) 48%, transparent 78%)',
            }}
            aria-hidden="true"
          />
          <Suspense fallback={<SignatureGraphPoster beat={activeBeat} />}>
            <LazySignatureGraph3D progressRef={progressRef} />
          </Suspense>

          <div className="absolute top-4 left-4 cv-glass border border-hairline rounded-full px-3.5 py-1.5 flex items-center gap-2 text-[12px] pointer-events-none">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                current.id === 2 ? 'bg-[#FF9F0A]' : 'bg-[#2997FF]'
              }`}
              aria-hidden="true"
            />
            <span className="font-mono text-ink-secondary">{current.index} / 03</span>
            <span className="text-ink font-medium">{current.status}</span>
          </div>

          <div className="absolute bottom-3 left-4 hidden sm:flex items-center gap-4 text-[12px] text-ink-secondary pointer-events-none">
            <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#52B8FF]" />Frontend</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#2984FF]" />Routes</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#9E70FF]" />Services</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#30D16B]" />Models</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#B2BCD0]" />Utils</span>
          </div>
        </div>

        {/* Clickable step switcher */}
        <div className="flex items-center gap-8 text-[13px] shrink-0">
          {BEATS.map((beat) => {
            const isActive = beat.id === activeBeat;
            return (
              <button
                key={beat.id}
                type="button"
                onClick={() => jumpToBeat(beat.id)}
                className="flex items-center gap-2.5 cursor-pointer group"
              >
                <span
                  className={`h-1 rounded-full transition-all duration-200 ${
                    isActive
                      ? beat.id === 2
                        ? 'w-10 bg-[#FF9F0A]'
                        : 'w-10 bg-[#2997FF]'
                      : 'w-5 bg-white/15 group-hover:bg-white/30'
                  }`}
                  aria-hidden="true"
                />
                <span
                  className={`transition-colors duration-150 ${
                    isActive ? 'text-ink font-medium' : 'text-ink-secondary group-hover:text-ink'
                  }`}
                >
                  {beat.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
