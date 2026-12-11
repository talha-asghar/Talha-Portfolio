import { useEffect, useRef } from 'react';
import { fitCanvas, prefersReducedMotion, useEffectLoop } from './useEffectLoop';

interface Dot { hx: number; hy: number; x: number; y: number; vx: number; vy: number; a: number }

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
].map((row) => row.map((v) => (v + 0.5) / 16));

interface DitherExplosionProps {
  text?: string;
  className?: string;
  /** Size of one dither pixel, in CSS px. */
  pixel?: number;
}

/**
 * Dither explosion: a shaded sphere and a word, rendered as 1-bit ordered (Bayer) dither pixels.
 * A click detonates it from the cursor; hovering brushes pixels aside; they always drift back home.
 */
export default function DitherExplosion({ text = 'SAY HI', className = '', pixel = 3 }: DitherExplosionProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const dots = useRef<Dot[]>([]);
  const pointer = useRef({ x: 0, y: 0, active: false });
  const assemble = useRef(0); // seconds until pixels start heading home again

  const wake = useEffectLoop(canvas, (_t, dt) => {
    const c = canvas.current;
    const g = c?.getContext('2d');
    if (!c || !g || !dots.current.length) return false;
    const { w, h, dpr } = fitCanvas(c);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    assemble.current = Math.max(0, assemble.current - dt);
    const pull = assemble.current > 0 ? 0 : 0.035;
    const step = Math.min(dt * 60, 2.5);
    const p = pointer.current;
    let energy = 0;
    g.fillStyle = '#111111';
    for (const d of dots.current) {
      if (p.active) {
        const dx = d.x - p.x, dy = d.y - p.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 1600) {
          const k = (1 - Math.sqrt(d2) / 40) * 1.4;
          d.vx += dx * 0.05 * k * step;
          d.vy += dy * 0.05 * k * step;
        }
      }
      d.vx += (d.hx - d.x) * pull * step;
      d.vy += (d.hy - d.y) * pull * step;
      const damp = Math.pow(assemble.current > 0 ? 0.965 : 0.86, step);
      d.vx *= damp;
      d.vy *= damp;
      d.x += d.vx * step;
      d.y += d.vy * step;
      energy += Math.abs(d.vx) + Math.abs(d.vy) + Math.abs(d.hx - d.x) * 0.02;
      g.fillRect(d.x, d.y, pixel * d.a, pixel * d.a);
    }
    return energy > 0.3 || p.active || assemble.current > 0;
  });

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const build = () => {
      const { w, h } = fitCanvas(c);
      const cols = Math.floor(w / pixel), rows = Math.floor(h / pixel);
      const off = document.createElement('canvas');
      off.width = cols; off.height = rows;
      const g = off.getContext('2d', { willReadFrequently: true });
      if (!g) return;
      g.fillStyle = '#fff';
      g.fillRect(0, 0, cols, rows);
      // a lit sphere on the right
      const r = rows * 0.42, cx = cols * 0.72, cy = rows * 0.5;
      const grad = g.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.05, cx, cy, r);
      grad.addColorStop(0, '#f4f4f4');
      grad.addColorStop(0.55, '#8a8a8a');
      grad.addColorStop(1, '#0d0d0d');
      g.fillStyle = grad;
      g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
      // its soft shadow
      const sh = g.createRadialGradient(cx, cy + r * 1.02, 1, cx, cy + r * 1.02, r * 0.9);
      sh.addColorStop(0, 'rgba(0,0,0,0.55)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = sh;
      g.fillRect(cx - r, cy + r * 0.7, r * 2, r * 0.7);
      // the word, with a fading gradient so it dithers too
      const fs = Math.min(rows * 0.34, cols * 0.13);
      g.font = `900 ${fs}px "Inter Tight", Inter, system-ui, sans-serif`;
      g.textBaseline = 'middle';
      const tg = g.createLinearGradient(0, rows * 0.3, 0, rows * 0.75);
      tg.addColorStop(0, '#000'); tg.addColorStop(1, '#6a6a6a');
      g.fillStyle = tg;
      g.fillText(text, cols * 0.06, rows * 0.52);

      const data = g.getImageData(0, 0, cols, rows).data;
      const reduced = prefersReducedMotion();
      const list: Dot[] = [];
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = (y * cols + x) * 4;
          const lum = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) / 255;
          if (lum >= BAYER[y & 3][x & 3]) continue;
          const hx = x * pixel, hy = y * pixel;
          const ang = Math.random() * Math.PI * 2, dist = reduced ? 0 : 200 + Math.random() * 500;
          list.push({ hx, hy, x: hx + Math.cos(ang) * dist, y: hy + Math.sin(ang) * dist, vx: 0, vy: 0, a: 0.9 });
        }
      }
      dots.current = list;
      wake();
    };
    void document.fonts?.ready.then(build);
    let lastW = c.getBoundingClientRect().width;
    const onResize = () => {
      const nw = c.getBoundingClientRect().width;
      if (Math.abs(nw - lastW) > 8) { lastW = nw; build(); }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [text, pixel, wake]);

  const explode = (x: number, y: number) => {
    if (prefersReducedMotion()) return;
    for (const d of dots.current) {
      const dx = d.x - x, dy = d.y - y;
      const dist = Math.hypot(dx, dy) || 1;
      const f = (14 + Math.random() * 16) * Math.min(1, 160 / dist + 0.35);
      d.vx += (dx / dist) * f;
      d.vy += (dy / dist) * f - Math.random() * 4;
    }
    assemble.current = 0.9;
    wake();
  };

  return (
    <canvas
      ref={canvas}
      className={`block h-full w-full cursor-crosshair touch-pan-y ${className}`}
      role="img"
      aria-label={`${text}, drawn in dithered pixels`}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        pointer.current = { x: e.clientX - r.left, y: e.clientY - r.top, active: true };
        wake();
      }}
      onPointerLeave={() => { pointer.current.active = false; }}
      onPointerDown={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        explode(e.clientX - r.left, e.clientY - r.top);
      }}
    />
  );
}
