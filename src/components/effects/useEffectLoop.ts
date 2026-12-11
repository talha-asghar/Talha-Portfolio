import { useEffect, useRef, type RefObject } from 'react';

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Runs `tick(t, dt)` every animation frame while `ref` is on screen, and stops when it scrolls away.
 * `tick` returns false to sleep until `wake()` is called (e.g. once particles have settled).
 */
export function useEffectLoop(ref: RefObject<Element>, tick: (t: number, dt: number) => boolean | void) {
  const tickRef = useRef(tick);
  tickRef.current = tick;
  const wakeRef = useRef<() => void>(() => {});

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    let visible = false;
    let running = false;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const keep = tickRef.current(now / 1000, dt);
      if (visible && keep !== false) raf = requestAnimationFrame(loop);
      else running = false;
    };
    const wake = () => {
      if (running || !visible) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    };
    wakeRef.current = wake;

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) wake();
      else { cancelAnimationFrame(raf); running = false; }
    }, { rootMargin: '100px' });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [ref]);

  // stable identity, so callers can list it as an effect dependency
  const wake = useRef(() => wakeRef.current()).current;
  return wake;
}

/** Sizes a canvas to its CSS box at the device pixel ratio; returns the CSS size. */
export function fitCanvas(canvas: HTMLCanvasElement, maxDpr = 2) {
  const r = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  const w = Math.max(1, Math.round(r.width * dpr));
  const h = Math.max(1, Math.round(r.height * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  return { w: r.width, h: r.height, dpr };
}

export function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}
