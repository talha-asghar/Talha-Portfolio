import { useEffect, useRef } from 'react';
import { fitCanvas, prefersReducedMotion, useEffectLoop } from './useEffectLoop';

const RAMP = ' .,:;-=+*#%@';
const FONT = '500 11px "JetBrains Mono", ui-monospace, monospace';
const CELL_H = 13;

interface AsciiFieldProps {
  text?: string;
  className?: string;
  /** Colour of the characters inside the word, and of the field around it. */
  ink?: string;
  dim?: string;
}

/**
 * ASCII animation: a flowing interference field drawn in monospace characters. Inside the word the
 * characters run dense and bright; the cursor sends a ripple through the whole field.
 */
export default function AsciiField({ text = 'TALHA ASGHAR', className = '', ink = 'rgba(255,255,255,0.92)', dim = 'rgba(255,255,255,0.22)' }: AsciiFieldProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const mask = useRef<{ cols: number; rows: number; data: Uint8Array } | null>(null);
  const pointer = useRef({ x: -1, y: -1, at: -10 });
  const last = useRef(0);
  const reduced = useRef(prefersReducedMotion());
  const cellW = useRef(6.6); // the font's real advance, measured once fonts load

  const buildMask = () => {
    const c = canvas.current;
    if (!c) return;
    const { w, h } = fitCanvas(c);
    const measure = c.getContext('2d');
    if (measure) { measure.font = FONT; cellW.current = measure.measureText('M').width || 6.6; }
    const CELL_W = cellW.current;
    const cols = Math.ceil(w / CELL_W), rows = Math.ceil(h / CELL_H);
    const off = document.createElement('canvas');
    off.width = cols; off.height = rows;
    const g = off.getContext('2d', { willReadFrequently: true });
    if (!g) return;
    g.fillStyle = '#fff';
    // the cells are taller than wide, so draw the word squashed vertically to read correctly
    const fs = rows * 0.95;
    g.font = `900 ${fs}px "Inter Tight", Inter, system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const textW = g.measureText(text).width;
    const sx = Math.min(1, (cols * 0.94) / (textW * (CELL_H / CELL_W)));
    g.setTransform((CELL_H / CELL_W) * sx, 0, 0, sx, cols / 2, rows / 2 + 1);
    g.fillText(text, 0, 0);
    const src = g.getImageData(0, 0, cols, rows).data;
    const data = new Uint8Array(cols * rows);
    for (let i = 0; i < data.length; i++) data[i] = src[i * 4 + 3];
    mask.current = { cols, rows, data };
  };

  const wake = useEffectLoop(canvas, (t) => {
    const c = canvas.current;
    const g = c?.getContext('2d');
    const m = mask.current;
    if (!c || !g || !m) return false;
    // 30 fps is plenty for text, and halves the cost
    if (t - last.current < 1 / 30) return true;
    last.current = t;
    const { w, h, dpr } = fitCanvas(c);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    g.font = FONT;
    g.textBaseline = 'top';
    const time = reduced.current ? 0 : t;
    const p = pointer.current;
    const age = t - p.at;
    const inside: string[] = [];
    const outside: string[] = [];
    for (let y = 0; y < m.rows; y++) {
      let rowIn = '', rowOut = '';
      for (let x = 0; x < m.cols; x++) {
        let v = Math.sin(x * 0.11 + time * 1.1) + Math.sin(y * 0.23 - time * 0.8) + Math.sin((x + y) * 0.07 + time * 0.6) + Math.sin(Math.hypot(x - m.cols / 2, (y - m.rows / 2) * 1.6) * 0.18 - time * 1.4);
        v = (v + 4) / 8;
        if (p.x >= 0 && age < 3) {
          const d = Math.hypot(x - p.x, (y - p.y) * 1.6);
          const wave = Math.sin(d * 0.5 - age * 9) * Math.exp(-Math.abs(d - age * 22) * 0.08) * (1 - age / 3);
          v += wave * 0.5;
        }
        const a = m.data[y * m.cols + x] / 255;
        if (a > 0.4) {
          const ch = RAMP[Math.min(RAMP.length - 1, Math.max(7, Math.floor((0.6 + v * 0.5) * RAMP.length)))];
          rowIn += ch; rowOut += ' ';
        } else {
          const ch = RAMP[Math.min(RAMP.length - 1, Math.max(0, Math.floor(v * v * 6.5)))];
          rowIn += ' '; rowOut += ch;
        }
      }
      inside.push(rowIn);
      outside.push(rowOut);
    }
    g.fillStyle = dim;
    outside.forEach((row, y) => g.fillText(row, 0, y * CELL_H));
    g.fillStyle = ink;
    inside.forEach((row, y) => g.fillText(row, 0, y * CELL_H));
    return !reduced.current || age < 3;
  });

  useEffect(() => {
    void document.fonts?.ready.then(() => { buildMask(); wake(); });
    const onResize = () => { buildMask(); wake(); };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
    // buildMask only reads refs and props
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, wake]);

  return (
    <canvas
      ref={canvas}
      aria-hidden
      className={`block h-full w-full ${className}`}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const now = performance.now() / 1000;
        // start a new ripple at most every 0.6 s, so it reads as a wave rather than noise
        if (now - pointer.current.at > 0.6) {
          pointer.current = { x: (e.clientX - r.left) / cellW.current, y: (e.clientY - r.top) / CELL_H, at: now };
          wake();
        }
      }}
    />
  );
}
