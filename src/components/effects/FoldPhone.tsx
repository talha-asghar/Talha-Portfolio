import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion, useInView, useMotionValueEvent, useScroll, useSpring, useTransform } from 'framer-motion';
import { ArrowUpRight, BatteryMedium, ChevronDown } from 'lucide-react';
import { prefersReducedMotion } from './useEffectLoop';

export interface FoldScreen {
  id: string;
  title: string;
  text: string;
  image: string;
  /** Optional looping clip, played (muted) while this screen is open; `image` is its poster. */
  video?: string;
  /** The project the media comes from. */
  project?: { id: string; title: string };
  icon: ReactNode;
}

interface FoldPhoneProps {
  screens: FoldScreen[];
  /** The two halves of the big title that the closed phone splits. */
  words: [ReactNode, ReactNode];
  label: ReactNode;
  portrait: string;
  caption: string;
}

/** Share of the scroll track spent unfolding; the rest is split evenly between the screens. */
const UNFOLD = 0.3;

const FINISHES = [
  { name: 'Porcelain', screen: '#faf9f6', text: '#111111', swatch: '#ffffff' },
  { name: 'Graphite', screen: '#1b1b1c', text: '#f6f5f1', swatch: '#1b1b1c' },
  { name: 'Coral', screen: '#ef5a3c', text: '#111111', swatch: '#ef5a3c' },
  { name: 'Sun', screen: '#f6d65c', text: '#111111', swatch: '#f6d65c' },
];

/** Size of one half. On narrow screens the phone is a flip: its halves stack and it opens upwards. */
function phoneGeometry() {
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  if (vw < 768) return { flip: true, w: Math.min(vw - 40, 440), h: Math.min(330, (vh - 240) / 2), word: Math.min(vw * 0.25, 130) };
  const h = Math.min(620, vh - 230, (vw - 80) / 1.5);
  const w = h * 0.75;
  // "What I" is about 2.75em wide and has to fit beside the closed phone
  return { flip: false, w, h, word: Math.min(vw * 0.125, ((vw - w) / 2 - 50) / 2.75) };
}

function usePhoneGeometry() {
  const [g, setG] = useState(phoneGeometry);
  useEffect(() => {
    const onResize = () => setG(phoneGeometry());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return g;
}

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 10_000);
    return () => clearInterval(t);
  }, []);
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

/**
 * Foldable phone: it stands closed in front of a huge title, showing a lock screen. Scrolling pushes the
 * title off both sides and opens the phone; further scrolling steps through one screen per item.
 */
export default function FoldPhone({ screens, words, label, portrait, caption }: FoldPhoneProps) {
  const { flip, w, h, word: wordSize } = usePhoneGeometry();
  const clock = useClock();
  const n = screens.length;

  const track = useRef<HTMLDivElement>(null);
  const inView = useInView(track);
  const reduced = prefersReducedMotion();
  const { scrollYProgress } = useScroll({ target: track, offset: ['start start', 'end end'] });
  const spring = useSpring(scrollYProgress, { stiffness: 110, damping: 26, mass: 0.5, restDelta: 0.0001 });
  const p = reduced ? scrollYProgress : spring;

  const fold = useTransform(p, [0.03, UNFOLD - 0.04], [0, 1]);
  // the leaf swings towards the viewer, from lying on top of the base to lying beside it
  const angle = useTransform(fold, (v) => (flip ? -1 : 1) * 180 * (1 - v));
  const shift = useTransform(fold, [0, 1], [0, (flip ? h : w) / 2]);
  // ease back while the leaf swings out, so it never grows past the screen
  const depth = useTransform(fold, (v) => -Math.sin(Math.PI * v) * (flip ? h : w) * 0.9);
  const shade = useTransform(fold, [0.5, 1], [0.45, 0]);
  const wordsOut = useTransform(p, [0, UNFOLD * 0.6], [0, 1]);
  const leftX = useTransform(wordsOut, (v) => `${-v * 75}vw`);
  const rightX = useTransform(wordsOut, (v) => `${v * 75}vw`);

  const [active, setActive] = useState(0);
  // past 90° the leaf shows its inside; `open` is once it lies flat
  const [inside, setInside] = useState(false);
  const [open, setOpen] = useState(false);
  const [finish, setFinish] = useState(FINISHES[0]);

  const sync = (v: number) => {
    const f = (v - 0.03) / (UNFOLD - 0.07);
    setInside(f > 0.5);
    setOpen(f > 0.92);
    setActive(Math.min(n - 1, Math.max(0, Math.floor(((v - UNFOLD) / (1 - UNFOLD)) * n))));
  };
  useMotionValueEvent(p, 'change', sync);

  const goTo = (i: number) => {
    const el = track.current;
    if (!el) return;
    const at = UNFOLD + ((i + 0.5) / n) * (1 - UNFOLD);
    const top = el.getBoundingClientRect().top + window.scrollY + at * (el.offsetHeight - window.innerHeight);
    window.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' });
  };

  const colours: CSSProperties = { backgroundColor: finish.screen, color: finish.text };
  const half = 'absolute inset-0 overflow-hidden border-[5px] border-ink transition-colors duration-500';
  const word = 'pointer-events-none absolute whitespace-nowrap font-display font-bold leading-none tracking-[-0.06em] text-ink';

  return (
    <div ref={track} className="relative" style={{ height: `${160 + n * 65}vh` }}>
      <div className="sticky top-0 h-[100svh] overflow-clip">
        <div className="absolute left-4 top-24 sm:left-6 md:left-10 md:top-28">{label}</div>

        <h2>
          <motion.span
            style={{ x: leftX, fontSize: wordSize, ...(flip ? { bottom: `calc(50% + ${h / 2 + 4}px)` } : { right: `calc(50% + ${w / 2 + 12}px)` }) }}
            className={`${word} ${flip ? 'left-5' : 'top-1/2 -mt-[0.5em]'}`}
          >
            {words[0]}
          </motion.span>{' '}
          <motion.span
            style={{ x: rightX, fontSize: wordSize, ...(flip ? { top: `calc(50% + ${h / 2 + 4}px)` } : { left: `calc(50% + ${w / 2 + 14}px)` }) }}
            className={`${word} ${flip ? 'right-5' : 'top-1/2 -mt-[0.5em]'}`}
          >
            {words[1]}
          </motion.span>
        </h2>

        <div className="absolute inset-0 flex items-center justify-center pt-6 [perspective:1900px]">
          <motion.div
            style={{ width: w, height: h, z: depth, ...(flip ? { y: shift } : { x: shift }) }}
            className="relative [transform-style:preserve-3d]"
          >
            {/* base half: the picture */}
            <div
              className={`${half} shadow-[0_40px_60px_-35px_rgba(17,17,17,0.5)] ${flip ? 'rounded-[2rem]' : 'rounded-[2.25rem]'}`}
              style={{ ...colours, ...(inside ? (flip ? { borderTopLeftRadius: 0, borderTopRightRadius: 0, borderTopWidth: 0 } : { borderTopLeftRadius: 0, borderBottomLeftRadius: 0, borderLeftWidth: 0 }) : {}) }}
            >
              {screens.map((s, i) => (
                <div key={s.id} className={`absolute inset-0 transition-opacity duration-500 ${i === active ? 'opacity-100' : 'opacity-0'}`}>
                  <img src={s.image} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                  {s.video && i === active && inside && inView && !reduced && (
                    <video src={s.video} poster={s.image} autoPlay muted loop playsInline preload="metadata" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
                  )}
                </div>
              ))}
              <span className="absolute right-5 top-4 flex items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 font-mono text-[10px] text-white">5G <BatteryMedium className="h-3.5 w-3.5" /></span>
              {/* soft crease along the hinge */}
              <span className={`pointer-events-none absolute from-black/25 to-transparent ${flip ? 'inset-x-0 top-0 h-6 bg-gradient-to-b' : 'inset-y-0 left-0 w-8 bg-gradient-to-r'}`} />
            </div>

            {/* moving half: lock screen outside, copy inside */}
            <motion.div
              className={`absolute left-0 [transform-style:preserve-3d] [will-change:transform] ${flip ? 'origin-bottom' : 'top-0 origin-right'}`}
              style={{ width: w, height: h, z: 1, ...(flip ? { top: -h, rotateX: angle } : { left: -w, rotateY: angle }) }}
            >
              <div
                aria-hidden={inside}
                className={`${half} ${flip ? 'rounded-[2rem]' : 'rounded-[2.25rem]'} ${inside ? 'invisible' : ''}`}
                style={{ ...colours, transform: flip ? 'rotateX(180deg)' : 'rotateY(180deg)' }}
              >
                <img
                  src={portrait}
                  alt=""
                  className={`absolute bottom-0 object-cover object-top [mask-image:linear-gradient(to_bottom,transparent,#000_16%)] ${flip ? 'right-0 h-full w-[56%] [mask-image:linear-gradient(to_right,transparent,#000_35%)]' : 'inset-x-0 h-[76%] w-full'}`}
                />
                <div className={`relative ${flip ? 'p-5' : 'pt-[7%] text-center'}`}>
                  <span className="block font-display font-bold leading-none tracking-[-0.05em]" style={{ fontSize: flip ? 52 : h * 0.13 }}>{clock}</span>
                  <span className={`mt-2 block text-xs font-medium ${flip ? 'max-w-[9rem]' : ''}`}>{caption}</span>
                </div>
                <div className={`absolute bottom-[4.25rem] space-y-1.5 ${flip ? 'left-3 w-[64%]' : 'inset-x-4'}`}>
                  {screens.slice(0, 2).map((s) => (
                    <div key={s.id} className="flex items-center gap-2.5 rounded-2xl bg-white/80 p-2 text-left text-ink backdrop-blur-md">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[0.6rem] bg-orchid-500 text-white">{s.icon}</span>
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-semibold">{s.title}</span>
                        {s.project && <span className="block truncate font-mono text-[9px] uppercase tracking-[0.1em] text-ink/65">{s.project.title} · now</span>}
                      </span>
                    </div>
                  ))}
                </div>
                <span className="absolute inset-x-0 bottom-4 flex justify-center">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-ink shadow-glass">Scroll to unfold <ChevronDown className="h-3.5 w-3.5 animate-bounce" /></span>
                </span>
              </div>

              <div
                className={`${half} shadow-[0_40px_60px_-35px_rgba(17,17,17,0.5)] ${flip ? 'rounded-t-[2rem] border-b-0' : 'rounded-l-[2.25rem] border-r-0'} ${inside ? '' : 'invisible'}`}
                style={colours}
              >
                <span className="absolute left-6 top-5 font-mono text-[11px] font-semibold">{clock}</span>
                {screens.map((s, i) => {
                  const on = i === active;
                  return (
                    <div
                      key={s.id}
                      aria-hidden={!on}
                      className={`absolute inset-0 flex flex-col justify-end p-5 transition-[opacity,transform,visibility] duration-500 md:p-7 ${flip ? '' : 'pb-24 md:pb-24'} ${on ? (inside ? 'visible opacity-100' : 'invisible') : `invisible opacity-0 ${i < active ? '-translate-y-6' : 'translate-y-6'}`}`}
                    >
                      <span className="mb-auto mt-7 flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.12em] md:mt-9">
                        Service {String(i + 1).padStart(2, '0')}/{String(n).padStart(2, '0')}
                        {s.icon}
                      </span>
                      <h3 className="text-balance font-display text-[1.75rem] font-bold leading-[0.98] tracking-[-0.045em] lg:text-[2.6rem]">{s.title}</h3>
                      <p className="mt-3 max-w-sm text-sm leading-relaxed opacity-80">{s.text}</p>
                      <div className="mt-4 flex flex-wrap gap-2 md:mt-5">
                        <a href="#contact" className="inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold" style={{ background: finish.text, color: finish.screen }}>
                          Start a project <ArrowUpRight className="h-3.5 w-3.5" />
                        </a>
                        {s.project && (
                          <Link to={`/projects/${s.project.id}`} className="inline-flex items-center rounded-full border border-current px-4 py-2.5 text-xs font-semibold">
                            See {s.project.title}
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
                <motion.span style={{ opacity: shade }} className="pointer-events-none absolute inset-0 bg-black" />
                <span className={`pointer-events-none absolute from-black/15 to-transparent ${flip ? 'inset-x-0 bottom-0 h-5 bg-gradient-to-t' : 'inset-y-0 right-0 w-8 bg-gradient-to-l'}`} />
              </div>
            </motion.div>

            {/* dock: appears once the phone lies flat */}
            <nav
              aria-label="Services"
              className={`absolute bottom-5 flex gap-1 rounded-full bg-ink/80 p-1 backdrop-blur-md transition-[opacity,visibility] duration-500 ${flip ? 'left-1/2' : 'left-0'} ${open ? 'visible opacity-100' : 'invisible opacity-0'}`}
              style={{ transform: 'translateX(-50%) translateZ(3px)' }}
            >
              {screens.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => goTo(i)}
                  aria-label={s.title}
                  aria-current={i === active}
                  className={`flex h-10 w-12 items-center justify-center rounded-full transition-colors duration-300 ${i === active ? 'bg-white text-ink' : 'text-white hover:bg-white/15'}`}
                >
                  {s.icon}
                </button>
              ))}
            </nav>
          </motion.div>
        </div>

        <div className="absolute inset-x-0 bottom-3 flex justify-center md:bottom-6" role="group" aria-label="Phone finish">
          {FINISHES.map((f) => (
            <button key={f.name} type="button" onClick={() => setFinish(f)} aria-label={f.name} aria-pressed={f === finish} className="group p-1.5">
              <span className={`block h-4 w-4 rounded-full border border-ink/25 ring-offset-2 ring-offset-page transition-shadow ${f === finish ? 'ring-1 ring-ink' : 'group-hover:ring-1 group-hover:ring-ink/40'}`} style={{ background: f.swatch }} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
