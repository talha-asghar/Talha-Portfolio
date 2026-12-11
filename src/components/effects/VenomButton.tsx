import { useRef, type ReactNode, type MouseEventHandler } from 'react';
import { prefersReducedMotion } from './useEffectLoop';

/** The shared "goo" filter; rendered once by <EffectDefs />. */
export const VENOM_FILTER = 'venom-goo';

export function EffectDefs() {
  return (
    <svg className="pointer-events-none fixed h-0 w-0" aria-hidden>
      <defs>
        <filter id={VENOM_FILTER} x="-50%" y="-80%" width="200%" height="260%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="7" result="blur" />
          <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" result="goo" />
          <feComposite in="SourceGraphic" in2="goo" operator="atop" />
        </filter>
      </defs>
    </svg>
  );
}

interface VenomButtonProps {
  children: ReactNode;
  href?: string;
  download?: string;
  type?: 'button' | 'submit';
  disabled?: boolean;
  onClick?: MouseEventHandler;
  className?: string;
  /** Tailwind background class for the body and the tendrils. */
  tone?: string;
}

const BLOBS = 6;

/**
 * Venom button: a black pill whose body is liquid. Hovering pulls a chain of tendrils out after the cursor,
 * which merge back through a goo filter; drips hang from the bottom edge while the pointer is over it.
 */
export default function VenomButton({ children, href, download, type = 'button', disabled, onClick, className = '', tone = 'bg-ink' }: VenomButtonProps) {
  const blobs = useRef<(HTMLSpanElement | null)[]>([]);
  const s = useRef({ raf: 0, px: 0, py: 0, cx: 0, cy: 0, hover: false, pts: Array.from({ length: BLOBS }, () => ({ x: 0, y: 0 })) });

  const loop = () => {
    const st = s.current;
    cancelAnimationFrame(st.raf);
    const step = () => {
      let moving = false;
      st.pts.forEach((p, i) => {
        // each tendril bead chases the one before it; the first chases the cursor
        const lead = i === 0 ? (st.hover ? { x: st.px, y: st.py } : { x: st.cx, y: st.cy }) : st.pts[i - 1];
        const k = st.hover ? 0.32 - i * 0.03 : 0.16;
        p.x += (lead.x - p.x) * k;
        p.y += (lead.y - p.y) * k;
        if (Math.abs(lead.x - p.x) + Math.abs(lead.y - p.y) > 0.4) moving = true;
        const el = blobs.current[i];
        if (el) {
          const size = st.hover ? 1 - i * 0.1 : 0.2;
          el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) scale(${size})`;
        }
      });
      if (moving || st.hover) st.raf = requestAnimationFrame(step);
    };
    st.raf = requestAnimationFrame(step);
  };

  const enter = (e: React.PointerEvent) => {
    if (prefersReducedMotion() || disabled) return;
    const r = e.currentTarget.getBoundingClientRect();
    const st = s.current;
    st.cx = r.width / 2;
    st.cy = r.height / 2;
    st.pts.forEach((p) => { p.x = st.cx; p.y = st.cy; });
    st.hover = true;
    move(e);
    loop();
  };
  const move = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    const st = s.current;
    // the cursor pulls venom up to ~26px beyond the edge
    st.px = Math.min(r.width + 26, Math.max(-26, e.clientX - r.left));
    st.py = Math.min(r.height + 26, Math.max(-26, e.clientY - r.top));
  };
  const leave = () => { s.current.hover = false; };

  const inner = (
    <>
      <span className="venom-body pointer-events-none absolute inset-0" style={{ filter: `url(#${VENOM_FILTER})` }} aria-hidden>
        <span className={`absolute inset-0 rounded-full ${tone}`} />
        {Array.from({ length: BLOBS }, (_, i) => (
          <span
            key={i}
            ref={(el) => { blobs.current[i] = el; }}
            className={`absolute left-0 top-0 h-7 w-7 rounded-full ${tone}`}
            style={{ transform: 'scale(0)' }}
          />
        ))}
        <span className={`venom-drip absolute left-[28%] top-full h-4 w-4 rounded-full ${tone}`} />
        <span className={`venom-drip venom-drip-2 absolute left-[66%] top-full h-3 w-3 rounded-full ${tone}`} />
      </span>
      <span className="relative z-[1] inline-flex items-center gap-2">{children}</span>
    </>
  );

  const cls = `venom group relative isolate inline-flex items-center justify-center rounded-full px-6 py-3.5 text-sm font-semibold text-white transition-transform duration-300 hover:-translate-y-0.5 disabled:pointer-events-none disabled:opacity-60 ${className}`;
  const handlers = { onPointerEnter: enter, onPointerMove: move, onPointerLeave: leave };

  if (href) {
    return (
      <a href={href} download={download} onClick={onClick} className={cls} {...handlers}>
        {inner}
      </a>
    );
  }
  return (
    <button type={type} disabled={disabled} onClick={onClick} className={cls} {...handlers}>
      {inner}
    </button>
  );
}
