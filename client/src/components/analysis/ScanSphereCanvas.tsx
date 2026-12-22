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

    const palette = ['#8B72FF', '#54D9FF', '#C8FF61', '#FF794F'];
    const pts = Array.from({ length: 48 }, (_, i) => {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / 48);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      return {
        x: Math.sin(phi) * Math.cos(theta),
        y: Math.sin(phi) * Math.sin(theta),
        z: Math.cos(phi),
        color: palette[i % palette.length],
      };
    });

    function render() {
      if (!ctx) return;
      ctx.clearRect(0, 0, 224, 224);
      if (!prefersReducedMotion) t += 0.014;

      // Outer telemetry rings
      ctx.save();
      ctx.translate(112, 112);
      ctx.strokeStyle = 'rgba(84, 217, 255, 0.2)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, 0, 98, 34, t * 0.3, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(139, 114, 255, 0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 94, 42, -t * 0.22 + 1.1, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      const R = 78;
      const proj = pts.map((p) => {
        const rx = p.x * Math.cos(t) - p.z * Math.sin(t);
        const rz = p.x * Math.sin(t) + p.z * Math.cos(t);
        const ry = p.y * Math.cos(t * 0.35) - rz * Math.sin(t * 0.35);
        const scale = 280 / (280 + rz * R);
        return {
          sx: 112 + rx * R * scale,
          sy: 112 + ry * R * scale,
          scale,
          color: p.color,
        };
      });

      ctx.strokeStyle = 'rgba(84, 217, 255, 0.16)';
      ctx.lineWidth = 0.9;
      for (let i = 0; i < proj.length; i += 2) {
        const next = proj[(i + 5) % proj.length];
        ctx.beginPath();
        ctx.moveTo(proj[i].sx, proj[i].sy);
        ctx.lineTo(next.sx, next.sy);
        ctx.stroke();
      }

      proj.forEach((p) => {
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, 2.5 * p.scale, 0, Math.PI * 2);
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
