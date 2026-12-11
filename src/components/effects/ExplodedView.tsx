import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useScroll, useSpring, useTransform, type MotionValue } from 'framer-motion';
import { prefersReducedMotion } from './useEffectLoop';

export interface ExplodedLayer {
  name: string;
  detail: string;
  /** Tailwind classes for the plate. */
  plate: string;
}

interface ExplodedViewProps {
  layers: ExplodedLayer[];
  title?: string;
}

const PLATE = 250;
/** How far the hovered plate rises, and how fast the ripple falls off and travels to its neighbours. */
const LIFT = 40;
const FALLOFF = 0.55;
const WAVE_DELAY = 70;

function Plate({ layer, i, n, spread, hovered, onHover }: {
  layer: ExplodedLayer; i: number; n: number; spread: MotionValue<number>; hovered: number | null; onHover: (i: number) => void;
}) {
  // each plate rides its own soft spring, so a lift eases in with a little give instead of jumping
  const lift = useSpring(0, { stiffness: 90, damping: 13, mass: 1 });
  useEffect(() => {
    const d = hovered === null ? 0 : Math.abs(i - hovered);
    // the hovered plate rises most; its neighbours follow a beat later and less, like a ripple through the stack
    const target = hovered === null ? 0 : (hovered === i ? LIFT : LIFT * 0.5 * Math.pow(FALLOFF, d - 1) * Math.sign(i - hovered));
    if (prefersReducedMotion()) { lift.jump(target); return; }
    const t = window.setTimeout(() => lift.set(target), hovered === null ? 0 : d * WAVE_DELAY);
    return () => window.clearTimeout(t);
  }, [hovered, i, lift]);
  // stacked flat when collapsed; fanned out along the z axis as the section scrolls into view
  const z = useTransform([spread, lift], ([s, l]: number[]) => (i - (n - 1) / 2) * (6 + s * 74) + l);
  return (
    <motion.div
      style={{ translateZ: z }}
      onPointerEnter={() => onHover(i)}
      className={`absolute inset-0 flex flex-col justify-between rounded-[1.6rem] border p-5 transition-[opacity,box-shadow] duration-500 ease-out [backface-visibility:hidden] ${layer.plate} ${hovered !== null && hovered !== i ? 'opacity-55' : 'opacity-[0.96]'} ${hovered === i ? 'shadow-[0_30px_60px_-20px_rgba(17,17,17,0.45)]' : 'shadow-[0_18px_40px_-24px_rgba(17,17,17,0.35)]'}`}
    >
      <span className="font-mono text-[10px] uppercase tracking-[0.16em] opacity-60">L{String(n - i).padStart(2, '0')}</span>
      <div>
        <p className="font-display text-2xl font-bold leading-none tracking-[-0.03em]">{layer.name}</p>
        <p className="mt-1.5 text-[11px] leading-snug opacity-70">{layer.detail}</p>
      </div>
    </motion.div>
  );
}

/**
 * Hover state that doesn't flicker. A lifted plate can slide out from under the cursor and expose the one
 * below, which would hand hover back and forth every frame; so a change waits briefly and then holds for a
 * moment before the next one is taken. Leaving the stack clears it.
 */
function useSteadyHover(hold = 260, settle = 60) {
  const [hovered, setHovered] = useState<number | null>(null);
  const want = useRef<number | null>(null);
  const lockedUntil = useRef(0);
  const timer = useRef(0);
  const apply = useCallback(() => {
    window.clearTimeout(timer.current);
    const wait = Math.max(settle, lockedUntil.current - performance.now());
    timer.current = window.setTimeout(() => {
      setHovered((cur) => {
        if (cur !== want.current) lockedUntil.current = performance.now() + hold;
        return want.current;
      });
    }, wait);
  }, [hold, settle]);
  const enter = useCallback((i: number) => { want.current = i; apply(); }, [apply]);
  const clear = useCallback(() => { want.current = null; lockedUntil.current = 0; apply(); }, [apply]);
  /** Immediate set, for the legend, where nothing moves under the cursor. */
  const set = useCallback((i: number | null) => {
    window.clearTimeout(timer.current);
    want.current = i;
    lockedUntil.current = 0;
    setHovered(i);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return { hovered, enter, clear, set };
}

/**
 * Exploded view: a product's stack as isometric plates that sit flat on one another,
 * then pull apart as the section scrolls through. Hovering a plate (or its legend entry) lifts it out.
 */
export default function ExplodedView({ layers, title = 'How a product comes together' }: ExplodedViewProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const raw = useTransform(scrollYProgress, [0.12, 0.45], [0, 1], { clamp: true });
  const spread = useSpring(raw, { stiffness: 80, damping: 20 });
  const turn = useTransform(scrollYProgress, [0, 1], [-48, -30]);
  const { hovered, enter, clear, set: setHovered } = useSteadyHover();
  const n = layers.length;

  return (
    <div ref={ref} className="grid items-center gap-10 overflow-hidden rounded-[1.75rem] bg-white px-6 py-12 shadow-glass sm:px-10 lg:grid-cols-[1fr_1.1fr] lg:py-6">
      <div>
        <span className="label">The stack</span>
        <h3 className="mt-3 font-display text-3xl font-bold leading-[1.05] tracking-[-0.035em] text-ink sm:text-4xl">{title}</h3>
        <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted">Every product I ship is the same honest stack, layer by layer. Scroll to pull it apart; hover a layer to lift it out.</p>
        <ol className="mt-7 border-t border-line">
          {layers.map((l, i) => {
            const idx = n - 1 - i; // legend lists top layer first
            return (
              <li
                key={l.name}
                onPointerEnter={() => setHovered(idx)}
                onPointerLeave={() => setHovered(null)}
                className={`flex cursor-default items-baseline gap-4 border-b border-line py-2.5 transition-colors ${hovered === idx ? 'text-ink' : 'text-ink-soft'}`}
              >
                <span className="font-mono text-[10px] text-muted">L{String(i + 1).padStart(2, '0')}</span>
                <span className={`font-display text-lg font-semibold tracking-[-0.02em] transition-transform duration-500 ease-out ${hovered === idx ? 'translate-x-1.5' : ''}`}>{layers[idx].name}</span>
                <span className="ml-auto hidden text-right text-xs text-muted sm:block">{layers[idx].detail}</span>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="relative flex h-[520px] items-center justify-center [perspective:1800px] sm:h-[600px]" aria-hidden>
        <motion.div
          style={{ rotateX: 58, rotateZ: turn, width: PLATE, height: PLATE }}
          onPointerLeave={clear}
          className="relative [transform-style:preserve-3d]"
        >
          {layers.map((l, i) => (
            <Plate key={l.name} layer={l} i={i} n={n} spread={spread} hovered={hovered} onHover={enter} />
          ))}
        </motion.div>
      </div>
    </div>
  );
}
