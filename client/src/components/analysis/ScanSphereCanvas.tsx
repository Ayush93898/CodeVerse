import React, { useEffect, useRef } from 'react';

export const ScanSphereCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let t = 0;
    let rafId = 0;

    const pts = Array.from({ length: 42 }, (_, i) => {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / 42);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      return {
        x: Math.sin(phi) * Math.cos(theta),
        y: Math.sin(phi) * Math.sin(theta),
        z: Math.cos(phi),
        color: i % 3 === 0 ? '#8B5CF6' : i % 3 === 1 ? '#4CD7F6' : '#36D399',
      };
    });

    function render() {
      if (!ctx) return;
      ctx.clearRect(0, 0, 224, 224);
      if (!prefersReducedMotion) t += 0.015;
      const R = 82;
      const proj = pts.map((p) => {
        const rx = p.x * Math.cos(t) - p.z * Math.sin(t);
        const rz = p.x * Math.sin(t) + p.z * Math.cos(t);
        const scale = 280 / (280 + rz * R);
        return {
          sx: 112 + rx * R * scale,
          sy: 112 + p.y * R * scale,
          scale,
          color: p.color,
        };
      });

      ctx.strokeStyle = 'rgba(76, 215, 246, 0.18)';
      ctx.lineWidth = 1;
      for (let i = 0; i < proj.length; i += 2) {
        const next = proj[(i + 5) % proj.length];
        ctx.beginPath();
        ctx.moveTo(proj[i].sx, proj[i].sy);
        ctx.lineTo(next.sx, next.sy);
        ctx.stroke();
      }

      proj.forEach((p) => {
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, 2.6 * p.scale, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
      });

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(render);
      }
    }

    render();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={224}
      height={224}
      aria-label="3D repository scanning visualization"
    />
  );
};
