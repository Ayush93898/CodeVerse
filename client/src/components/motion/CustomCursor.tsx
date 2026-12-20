import React, { useEffect, useState } from 'react';

export const CustomCursor: React.FC = () => {
  const [enabled, setEnabled] = useState(false);
  const [pos, setPos] = useState({ x: -100, y: -100 });
  const [mode, setMode] = useState<'default' | 'interactive' | 'cta' | 'hidden'>('hidden');

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || reducedMotion) return;

    setEnabled(true);

    let rafId = 0;
    let targetX = -100;
    let targetY = -100;
    let currX = -100;
    let currY = -100;

    function onMove(e: MouseEvent) {
      targetX = e.clientX;
      targetY = e.clientY;
      const el = e.target as HTMLElement | null;
      if (!el) return;

      // Never interfere with inputs, code editors, text selection, or 3D canvases
      if (
        el.closest('input, textarea, pre, code, canvas, [data-cursor="off"]')
      ) {
        setMode('hidden');
        return;
      }

      if (el.closest('button[type="submit"], [data-cursor="cta"]')) {
        setMode('cta');
        return;
      }

      if (el.closest('a, button, [role="button"]')) {
        setMode('interactive');
        return;
      }

      setMode('default');
    }

    function onLeave() {
      setMode('hidden');
    }

    function tick() {
      currX += (targetX - currX) * 0.24;
      currY += (targetY - currY) * 0.24;
      setPos({ x: currX, y: currY });
      rafId = requestAnimationFrame(tick);
    }

    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    rafId = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
      cancelAnimationFrame(rafId);
    };
  }, []);

  if (!enabled || mode === 'hidden') return null;

  const size = mode === 'cta' ? 38 : mode === 'interactive' ? 28 : 16;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 z-[9999] transition-[width,height,border-color,background-color,opacity] duration-150 ease-out rounded-full"
      style={{
        width: size,
        height: size,
        transform: `translate3d(${pos.x - size / 2}px, ${pos.y - size / 2}px, 0)`,
        border:
          mode === 'cta'
            ? '1.5px solid rgba(76, 215, 246, 0.85)'
            : mode === 'interactive'
            ? '1.5px solid rgba(139, 92, 246, 0.8)'
            : '1px solid rgba(160, 166, 184, 0.4)',
        backgroundColor:
          mode === 'cta'
            ? 'rgba(76, 215, 246, 0.08)'
            : mode === 'interactive'
            ? 'rgba(139, 92, 246, 0.08)'
            : 'transparent',
      }}
    />
  );
};
