import { useEffect, useRef } from 'react';
import { fitCanvas, loadImg, prefersReducedMotion, useEffectLoop } from './useEffectLoop';

interface Particle { hx: number; hy: number; x: number; y: number; vx: number; vy: number; r: number; heat: number }

interface ParticlePortraitProps {
  src: string;
  className?: string;
  /** Grid spacing between particles, in CSS px. */
  gap?: number;
  /** Width of the crop as a fraction of the photo's width. */
  zoom?: number;
  /** Centre of the crop, as fractions of the photo's width and height. */
  focus?: [number, number];
}

/**
 * Particle portrait: the photo resampled into a halftone of dots. They fly in from a scatter the first
 * time it is seen, and the cursor blows them aside (tinting them) before they spring back home.
 */
export default function ParticlePortrait({ src, className = '', gap = 5, zoom = 0.6, focus = [0.47, 0.3] }: ParticlePortraitProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const parts = useRef<Particle[]>([]);
  const pointer = useRef({ x: -9999, y: -9999, active: false });
  const reduced = useRef(prefersReducedMotion());

  const wake = useEffectLoop(canvas, (_t, dt) => {
    const c = canvas.current;
    const g = c?.getContext('2d');
    if (!c || !g || !parts.current.length) return false;
    const { w, h, dpr } = fitCanvas(c);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);

    const p = pointer.current;
    const R = 70;
    const step = Math.min(dt * 60, 2.5);
    let energy = 0;
    g.fillStyle = '#111111';
    const hot: Particle[] = [];
    for (const q of parts.current) {
      if (p.active) {
        const dx = q.x - p.x, dy = q.y - p.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < R * R) {
          const d = Math.sqrt(d2) || 1;
          const f = (1 - d / R) * 2.6;
          q.vx += (dx / d) * f * step;
          q.vy += (dy / d) * f * step;
          q.heat = 1;
        }
      }
      // spring home, with damping
      q.vx += (q.hx - q.x) * 0.045 * step;
      q.vy += (q.hy - q.y) * 0.045 * step;
      q.vx *= Math.pow(0.84, step);
      q.vy *= Math.pow(0.84, step);
      q.x += q.vx * step;
      q.y += q.vy * step;
      q.heat = Math.max(0, q.heat - dt * 1.2);
      energy += Math.abs(q.vx) + Math.abs(q.vy) + q.heat;
      if (q.heat > 0.05) { hot.push(q); continue; }
      g.beginPath();
      g.arc(q.x, q.y, q.r, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#ef5a3c';
    for (const q of hot) {
      g.globalAlpha = 0.4 + q.heat * 0.6;
      g.beginPath();
      g.arc(q.x, q.y, q.r * (1 + q.heat * 0.4), 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    return energy > 0.5 || p.active;
  });

  useEffect(() => {
    let cancelled = false;
    const c = canvas.current;
    if (!c) return;
    const build = async () => {
      const img = await loadImg(src).catch(() => null);
      if (!img || cancelled) return;
      const { w, h } = fitCanvas(c);
      const cols = Math.floor(w / gap), rows = Math.floor(h / gap);
      const off = document.createElement('canvas');
      off.width = cols; off.height = rows;
      const og = off.getContext('2d', { willReadFrequently: true });
      if (!og) return;
      // crop in on the face (focus is a fraction of the photo), at the canvas aspect
      let sw = img.width * zoom, sh = (sw * rows) / cols;
      if (sh > img.height) { sh = img.height; sw = (sh * cols) / rows; }
      const sx = Math.min(img.width - sw, Math.max(0, focus[0] * img.width - sw / 2));
      const sy = Math.min(img.height - sh, Math.max(0, focus[1] * img.height - sh / 2));
      og.filter = 'grayscale(1) contrast(1.45) brightness(1.08)';
      og.drawImage(img, sx, sy, sw, sh, 0, 0, cols, rows);
      const data = og.getImageData(0, 0, cols, rows).data;
      const list: Particle[] = [];
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = (y * cols + x) * 4;
          const lum = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) / 255;
          // fade the background out with distance from the middle, so the face carries the picture
          const ex = (x / cols - 0.5) / 0.5, ey = (y / rows - 0.46) / 0.56;
          const fall = 1 - Math.min(1, Math.max(0, (Math.hypot(ex, ey) - 0.55) / 0.4));
          const dark = (1 - lum) * fall;
          if (dark < 0.16) continue;
          const hx = x * gap + gap / 2, hy = y * gap + gap / 2;
          const start = reduced.current
            ? { x: hx, y: hy }
            : { x: w / 2 + (Math.random() - 0.5) * w * 2.2, y: h / 2 + (Math.random() - 0.5) * h * 2.2 };
          list.push({ hx, hy, ...start, vx: 0, vy: 0, r: Math.max(0.5, dark * gap * 0.56), heat: 0 });
        }
      }
      parts.current = list;
      wake();
    };
    void build();
    let lastW = c.getBoundingClientRect().width;
    const onResize = () => {
      const nw = c.getBoundingClientRect().width;
      if (Math.abs(nw - lastW) > 8) { lastW = nw; void build(); }
    };
    window.addEventListener('resize', onResize);
    return () => { cancelled = true; window.removeEventListener('resize', onResize); };
  // focus is a tuple; compare by value
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, gap, zoom, focus[0], focus[1], wake]);

  return (
    <canvas
      ref={canvas}
      className={`block h-full w-full touch-pan-y ${className}`}
      role="img"
      aria-label="Portrait of Talha Asghar drawn in particles"
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        pointer.current = { x: e.clientX - r.left, y: e.clientY - r.top, active: true };
        wake();
      }}
      onPointerLeave={() => { pointer.current.active = false; }}
    />
  );
}
