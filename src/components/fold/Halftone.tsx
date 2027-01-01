import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../effects/useEffectLoop';
import { PRINT_EVENT, type PrintRequest } from './snapshot';

interface HalftoneProps {
  src: string;
  alt: string;
  /** Distance between dots, in px. */
  cell?: number;
  /** Ink for the second plate: a disc of colour that follows the pointer. */
  spot?: string;
  /** Where the disc rests, as shares of the width and height, and its radius as a share of the height. */
  rest?: [x: number, y: number, r: number];
  /** Vertical crop, 0 (top) to 1 (bottom). */
  focus?: number;
  night: boolean;
  motion: boolean;
  className?: string;
}

interface Dot { x: number; y: number; v: number }

const ANGLE = Math.PI / 4;

/** A picture printed as a screen of dots at 45 degrees, the way newspapers print photographs. */
export default function Halftone({ src, alt, cell: pitch = 5, spot, rest = [0.8, 0.45, 0.6], focus = 0.5, night, motion, className = '' }: HalftoneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [rx, ry, rr] = rest;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const still = !motion || prefersReducedMotion();
    let dots: Dot[] = [];
    let w = 0, h = 0, raf = 0, shown = false, dead = false, cell = pitch;
    let grow = still ? 1 : 0;
    const disc = { x: 0, y: 0, tx: 0, ty: 0 };
    const paper = night ? '#222426' : '#e6e1d6';
    const ink = night ? '#e6e1d6' : '#222426';

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';

    const screen = () => {
      w = canvas.clientWidth; h = canvas.clientHeight;
      if (!w || !h || !img.naturalWidth) return;
      // a finer screen for small pictures, or there are too few dots to make them out
      cell = w < 480 && window.innerWidth < 1024 ? Math.max(2.4, pitch * 0.62) : pitch;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // one sample per dot is enough: shrink the picture to the size of the screen first
      const sw = Math.ceil(w / cell) * 2, sh = Math.ceil(h / cell) * 2;
      const small = document.createElement('canvas');
      small.width = sw; small.height = sh;
      const sctx = small.getContext('2d', { willReadFrequently: true });
      if (!sctx) return;
      const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      const cw = w / scale, chh = h / scale;
      sctx.drawImage(img, (img.naturalWidth - cw) / 2, (img.naturalHeight - chh) * focus, cw, chh, 0, 0, sw, sh);
      let px: Uint8ClampedArray;
      try { px = sctx.getImageData(0, 0, sw, sh).data; } catch { return; }
      // stretch the tones so dull screenshots still print with contrast
      const lum = new Float32Array(sw * sh);
      for (let i = 0; i < lum.length; i++) lum[i] = (px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11) / 255;
      const sorted = Float32Array.from(lum).sort();
      const lo = sorted[Math.floor(sorted.length * 0.03)], hi = Math.max(lo + 0.15, sorted[Math.floor(sorted.length * 0.97)]);
      dots = [];
      const c = Math.cos(ANGLE), s = Math.sin(ANGLE), reach = Math.ceil((w + h) / cell);
      for (let i = -reach; i <= reach; i++) for (let j = -reach; j <= reach; j++) {
        const x = (i * c - j * s) * cell, y = (i * s + j * c) * cell;
        if (x < -cell || y < -cell || x > w + cell || y > h + cell) continue;
        const ix = Math.min(sw - 1, Math.max(0, Math.floor((x / w) * sw))), iy = Math.min(sh - 1, Math.max(0, Math.floor((y / h) * sh)));
        const v = Math.min(1, Math.max(0, (lum[iy * sw + ix] - lo) / (hi - lo)));
        dots.push({ x, y, v: night ? v : 1 - v });
      }
      disc.x = disc.tx = rx * w; disc.y = disc.ty = ry * h;
    };

    const draw = () => {
      ctx.fillStyle = paper;
      ctx.fillRect(0, 0, w, h);
      const R = spot ? rr * h : 0;
      const max = cell * 0.68 * grow;
      for (const plate of spot ? [ink, spot] : [ink]) {
        ctx.fillStyle = plate;
        ctx.beginPath();
        for (const d of dots) {
          const dist = R ? Math.hypot(d.x - disc.x, d.y - disc.y) : 1;
          const inside = R > 0 && dist < R;
          if (inside !== (plate === spot)) continue;
          // the colour plate prints heavier, fading towards one edge
          const v = inside ? Math.max(d.v * 0.95, 0.34 + 0.4 * ((d.x - disc.x) / R + 1) * 0.5) : d.v;
          const r = Math.sqrt(v) * max;
          if (r < 0.3) continue;
          ctx.moveTo(d.x + r, d.y);
          ctx.arc(d.x, d.y, r, 0, 6.2832);
        }
        ctx.fill();
      }
    };

    const loop = () => {
      if (dead) return;
      grow = Math.min(1, grow + 0.035);
      disc.x += (disc.tx - disc.x) * 0.1; disc.y += (disc.ty - disc.y) * 0.1;
      draw();
      const busy = grow < 1 || Math.hypot(disc.tx - disc.x, disc.ty - disc.y) > 0.5;
      raf = busy && shown ? requestAnimationFrame(loop) : 0;
    };
    const wake = () => { if (!raf && shown && dots.length) raf = requestAnimationFrame(loop); };

    // a printout or a run through the press needs every picture, also those not scrolled to yet
    const printNow = (e: Event) => {
      const finish = () => { if (dead) return; if (!dots.length) screen(); if (dots.length) { grow = 1; draw(); } };
      (e as CustomEvent<PrintRequest>).detail.jobs.push(new Promise<void>((resolve) => {
        if (img.complete && img.naturalWidth) { finish(); resolve(); return; }
        img.addEventListener('load', () => { finish(); resolve(); }, { once: true });
        img.addEventListener('error', () => resolve(), { once: true });
        if (!img.src) { img.onload = () => { if (!dead && !dots.length) ready(); }; img.src = src; }
      }));
    };
    window.addEventListener(PRINT_EVENT, printNow);

    const ready = () => { screen(); if (!dots.length) return; draw(); wake(); };
    const io = new IntersectionObserver(([e]) => {
      shown = e.isIntersecting;
      if (!shown) return;
      if (!img.src) { img.onload = () => { if (!dead) ready(); }; img.src = src; } else wake();
    }, { rootMargin: '120px' });
    io.observe(canvas);

    const ro = new ResizeObserver(() => { if (img.complete && img.naturalWidth && (canvas.clientWidth !== w || canvas.clientHeight !== h)) { screen(); draw(); } });
    ro.observe(canvas);

    const move = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      disc.tx = ((e.clientX - r.left) / r.width) * w; disc.ty = ((e.clientY - r.top) / r.height) * h;
      wake();
    };
    const leave = () => { disc.tx = rx * w; disc.ty = ry * h; wake(); };
    if (spot && !still) { canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerleave', leave); }

    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      window.removeEventListener(PRINT_EVENT, printNow);
      io.disconnect(); ro.disconnect();
      canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerleave', leave);
    };
  }, [src, pitch, spot, rx, ry, rr, focus, night, motion]);

  return <canvas ref={canvasRef} role="img" aria-label={alt} className={`fd-halftone ${className}`} />;
}
