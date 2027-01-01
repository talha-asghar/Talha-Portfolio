import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { animate, useInView, useMotionValue, useMotionValueEvent, useScroll, type AnimationPlaybackControls } from 'framer-motion';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { prefersReducedMotion } from './useEffectLoop';

interface Print {
  id: string;
  title: string;
  poster: string;
  clip: string;
}

export interface JournalEntry {
  id: string;
  title: string;
  text: string;
  icon: ReactNode;
  /** The project taped into the page: its clip plays while the page is open. */
  main?: Print;
  /** A second, smaller print beside it. */
  also?: Print;
}

interface JournalBookProps {
  entries: JournalEntry[];
  /** The two halves of the big section title; the closed journal lies between them. */
  words: [ReactNode, ReactNode];
  label: ReactNode;
  portrait: string;
  caption: string;
}

/** A turning page is cut into this many strips, each bent a little further than the last. */
const STRIPS = 9;
/** Total bend of a page, in degrees, when it stands upright. */
const BEND = 78;
/** How far the cover sticks out around the pages. */
const BOARD = 9;
const TURN_SECONDS = 1.05;

const DOTS: CSSProperties = { backgroundImage: 'radial-gradient(rgba(17,17,17,0.13) 0.8px, transparent 1px)', backgroundSize: '18px 18px' };

/** Page size. On narrow screens the journal is a reporter's pad: pages stack and turn upwards. */
function bookGeometry() {
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  if (vw < 768) return { flip: true, w: Math.min(vw - 48, 460), h: Math.max(230, Math.min(330, (vh - 230) / 2)) };
  const w = Math.min((vw - 110) / 2, (vh - 230) * 0.86, 560);
  return { flip: false, w, h: Math.min(vh - 230, w * (w < 400 ? 1.6 : 1.3), 660) };
}

function useBookGeometry() {
  const [g, setG] = useState(bookGeometry);
  useEffect(() => {
    const onResize = () => setG(bookGeometry());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return g;
}

function Tape({ className }: { className: string }) {
  return <span aria-hidden className={`absolute z-10 h-5 w-16 bg-[#f6d65c]/75 shadow-[0_1px_2px_rgba(17,17,17,0.15)] ${className}`} />;
}

function TextPage({ entry, i, n, flip }: { entry: JournalEntry; i: number; n: number; flip: boolean }) {
  return (
    <div className={`relative flex h-full flex-col bg-[#fbfaf5] text-ink ${flip ? 'px-5 pb-5 pt-4' : 'px-7 pb-14 pt-6 lg:px-10 lg:pb-16 lg:pt-8'}`} style={DOTS}>
      <span className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.12em] text-ink/70">
        Entry {String(i + 1).padStart(2, '0')}/{String(n).padStart(2, '0')}
        {entry.icon}
      </span>
      <span aria-hidden className={`mt-auto font-serif italic leading-[0.8] text-orchid-500 ${flip ? 'hidden' : 'text-[6rem] lg:text-[8.5rem]'}`}>{i + 1}</span>
      <h3 className={`text-balance font-display font-bold leading-[1] tracking-[-0.04em] ${flip ? 'mt-auto text-[1.45rem] min-[380px]:text-[1.6rem]' : 'mt-5 text-[1.9rem] lg:text-[2.6rem]'}`}>{entry.title}</h3>
      <svg aria-hidden viewBox="0 0 220 12" className="mt-2 h-2.5 w-36 shrink-0 text-orchid-500 lg:mt-3 lg:w-48" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
        <path d="M3 8C40 2 70 3 104 6s70 4 113-3" />
      </svg>
      <p className={`max-w-[26rem] leading-relaxed text-ink-soft ${flip ? 'mt-2 text-[0.8rem] !leading-normal min-[380px]:text-[0.84rem]' : 'mt-4 text-sm lg:text-base'}`}>{entry.text}</p>
      <div className={`flex gap-2 ${flip ? 'mt-3' : 'mt-6 flex-wrap'}`}>
        <a href="#contact" className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-ink px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-orchid-500 hover:text-ink">
          Start a project <ArrowUpRight className="h-3.5 w-3.5" />
        </a>
        {entry.main && (
          <Link to={`/projects/${entry.main.id}`} className="min-w-0 truncate rounded-full border border-ink px-4 py-2.5 text-xs font-semibold transition-colors hover:bg-ink hover:text-white">
            See {entry.main.title}
          </Link>
        )}
      </div>
    </div>
  );
}

function PhotoPage({ entry, i, flip, playing }: { entry: JournalEntry; i: number; flip: boolean; playing: boolean }) {
  const { main, also } = entry;
  const tilt = i % 2 ? 1.6 : -1.6;
  return (
    <div className="relative h-full bg-[#fbfaf5] text-ink" style={DOTS}>
      {main && (
        <figure className={`absolute bg-white p-2 shadow-[0_14px_28px_-14px_rgba(17,17,17,0.45)] ${flip ? 'left-5 top-7 w-[74%]' : 'left-[9%] top-[9%] w-[80%] lg:p-3'}`} style={{ transform: `rotate(${tilt}deg)` }}>
          <Tape className="-top-2.5 left-1/2 -ml-8 -rotate-2" />
          <div className={`relative overflow-hidden bg-rail ${flip ? 'aspect-[16/10]' : 'aspect-[4/3]'}`}>
            <img src={main.poster} alt="" decoding="async" className="h-full w-full object-cover" />
            {playing && <video src={main.clip} poster={main.poster} autoPlay muted loop playsInline preload="metadata" aria-hidden className="absolute inset-0 h-full w-full object-cover" />}
          </div>
          <figcaption className="truncate pt-2 font-serif text-lg italic leading-none lg:text-xl">{main.title}</figcaption>
        </figure>
      )}
      {also && (
        <figure className={`absolute bg-white p-1.5 shadow-[0_14px_28px_-14px_rgba(17,17,17,0.5)] lg:p-2 ${flip ? 'bottom-5 right-4 w-[42%]' : 'bottom-[9%] right-[8%] w-[46%]'}`} style={{ transform: `rotate(${-tilt * 2.4}deg)` }}>
          <Tape className="-top-2.5 left-1/2 -ml-8 rotate-3" />
          <img src={also.poster} alt="" decoding="async" className="aspect-[16/10] w-full bg-rail object-cover" />
          <figcaption className="truncate pt-1.5 font-serif text-base italic leading-none">{also.title}</figcaption>
        </figure>
      )}
    </div>
  );
}

function Cover({ portrait, caption, flip }: { portrait: string; caption: string; flip: boolean }) {
  return (
    <div className="relative h-full overflow-hidden bg-orchid-500 text-ink">
      <span aria-hidden className={`absolute bg-black/15 ${flip ? 'inset-x-0 top-7 h-px' : 'inset-y-0 left-9 w-px'}`} />
      <div className={`absolute ${flip ? 'left-5 top-11' : 'left-16 top-10'}`}>
        <span className="block font-mono text-[11px] font-semibold uppercase tracking-[0.12em]">Services</span>
        <span className={`mt-2 block font-serif italic leading-[0.9] tracking-[-0.03em] ${flip ? 'text-[3.4rem]' : 'text-[4.6rem] lg:text-[6.2rem]'}`}>Journal</span>
      </div>
      <figure className={`absolute bg-white p-2 shadow-[0_16px_30px_-16px_rgba(17,17,17,0.6)] ${flip ? 'bottom-6 right-9 w-[31%]' : 'bottom-[9%] right-[17%] w-[37%]'}`} style={{ transform: 'rotate(4deg)' }}>
        <Tape className="-top-2.5 left-1/2 -ml-8 -rotate-3" />
        <img src={portrait} alt="" className="aspect-[4/5] w-full object-cover object-top" />
      </figure>
      <span className={`absolute text-xs font-semibold leading-snug ${flip ? 'bottom-6 left-5 max-w-[8.5rem]' : 'bottom-[9%] left-16 max-w-[5rem] lg:max-w-[9rem]'}`}>{caption}</span>
      {/* elastic band */}
      <span aria-hidden className={`absolute bg-ink ${flip ? 'inset-y-0 right-4 w-2' : 'inset-y-0 right-7 w-2.5'}`} />
    </div>
  );
}

/**
 * A journal with one spread per entry. It lies closed until scrolled to; scrolling then opens the cover and
 * turns the pages one by one. Each step of the scroll plays a whole turn, so a page never stops half way.
 *
 * At rest the two open pages are plain flat elements (so links and videos behave normally). Only while a page
 * turns is it swapped for a chain of nested strips, which is what lets the paper curl.
 */
export default function JournalBook({ entries, words, label, portrait, caption }: JournalBookProps) {
  const { flip, w, h } = useBookGeometry();
  const n = entries.length;
  const reduced = prefersReducedMotion();

  const track = useRef<HTMLDivElement>(null);
  const inView = useInView(track);
  const { scrollYProgress } = useScroll({ target: track, offset: ['start start', 'end end'] });

  /** Pages turned so far: 0 is closed, 1 shows the first entry. Fractions are a turn in progress. */
  const pos = useMotionValue(0);
  const target = useRef(0);
  const anim = useRef<AnimationPlaybackControls>();
  const [step, setStep] = useState(0);
  const [turning, setTurning] = useState(false);

  const book = useRef<HTMLDivElement>(null);
  const cover = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const shadeA = useRef<HTMLDivElement>(null);
  const shadeB = useRef<HTMLDivElement>(null);
  const wordA = useRef<HTMLSpanElement>(null);
  const wordB = useRef<HTMLSpanElement>(null);
  const firstPages = useRef<(HTMLDivElement | null)[]>([]);
  const secondPages = useRef<(HTMLDivElement | null)[]>([]);
  const leaves = useRef<(HTMLDivElement | null)[]>([]);

  const draw = useCallback((v: number) => {
    const k = Math.min(n - 1, Math.floor(v)); // the leaf that is turning
    const t = v - k;
    const moving = t > 0.0005 && t < 0.9995;
    const done = t >= 0.9995 ? k + 1 : k; // leaves lying on the first side
    const show = (el: HTMLElement | null, on: boolean) => { if (el) el.style.visibility = on ? 'visible' : 'hidden'; };
    const lift = moving ? Math.sin(Math.PI * t) : 0;
    const sign = flip ? 1 : -1;
    const turn = (deg: number) => (flip ? `rotateX(${deg}deg)` : `rotateY(${deg}deg)`);

    // the closed book sits in the middle and slides over as the cover opens
    const slide = (1 - Math.min(1, v)) * (flip ? h : w) * -0.5;
    if (book.current) book.current.style.transform = flip ? `translateY(${slide}px)` : `translateX(${slide}px)`;

    // the title makes way on both sides
    const out = Math.min(1, v);
    if (wordA.current) wordA.current.style.transform = `translateX(${-75 * out}vw)`;
    if (wordB.current) wordB.current.style.transform = `translateX(${75 * out}vw)`;
    show(wordA.current, out < 1);
    show(wordB.current, out < 1);

    firstPages.current.forEach((el, i) => show(el, i === done - 1));
    secondPages.current.forEach((el, i) => show(el, i === Math.min(n - 1, moving ? k : Math.max(0, done - 1))));
    show(board.current, done > 0);

    const c = cover.current;
    if (c) {
      show(c, done === 0);
      c.style.transform = `translateZ(1px) ${turn(sign * 180 * Math.min(1, v))}`;
    }

    leaves.current.forEach((leaf, i) => {
      const on = moving && i === k && k > 0;
      show(leaf, on);
      if (!leaf || !on) return;
      const bend = BEND * lift;
      let angle = 0;
      leaf.querySelectorAll<HTMLElement>('[data-strip]').forEach((strip, s) => {
        const own = s === 0 ? 180 * t - bend / 2 : bend / (STRIPS - 1);
        angle += own;
        strip.style.transform = `${s === 0 ? 'translateZ(1px) ' : ''}${turn(sign * own)}`;
        // paper darkens as it turns away from the light above the desk
        const dark = Math.sin((Math.max(0, Math.min(180, angle)) * Math.PI) / 180) * 0.26;
        strip.querySelectorAll<HTMLElement>(':scope > [data-face] > [data-dark]').forEach((el) => { el.style.opacity = String(dark); });
      });
    });

    // the turning page shades whichever side it hangs over
    if (shadeB.current) shadeB.current.style.opacity = String(moving ? (1 - t) * 0.3 : 0);
    if (shadeA.current) shadeA.current.style.opacity = String(done > 0 && moving ? t * 0.28 : 0);
  }, [flip, w, h, n]);

  useLayoutEffect(() => draw(pos.get()), [draw, pos]);
  useMotionValueEvent(pos, 'change', draw);

  const stepAt = useCallback((v: number) => Math.max(0, Math.min(n, Math.floor(v * (n + 0.6) + 0.55))), [n]);

  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    const next = stepAt(v);
    if (next === target.current) return;
    target.current = next;
    setStep(next);
    anim.current?.stop();
    if (reduced) { pos.set(next); return; }
    setTurning(true);
    // several pages at once riffle past faster
    const pages = Math.abs(next - pos.get());
    anim.current = animate(pos, next, {
      duration: TURN_SECONDS * Math.max(0.5, Math.pow(pages, 0.6)),
      ease: [0.45, 0.05, 0.25, 1],
      onComplete: () => setTurning(false),
    });
  });
  useEffect(() => () => anim.current?.stop(), []);

  const goTo = (s: number) => {
    const el = track.current;
    if (!el) return;
    const at = s === 0 ? 0 : Math.min(1, (s - 0.05) / (n + 0.6));
    const top = el.getBoundingClientRect().top + window.scrollY + at * (el.offsetHeight - window.innerHeight);
    window.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' });
  };

  const stripSize = (flip ? h : w) / STRIPS;
  const page: CSSProperties = { width: w, height: h };
  /** Position of a page on the first (left or top) and second (right or bottom) side; the spine is the origin. */
  const first: CSSProperties = flip ? { ...page, left: -w / 2, top: -h } : { ...page, left: -w, top: -h / 2 };
  const second: CSSProperties = flip ? { ...page, left: -w / 2, top: 0 } : { ...page, left: 0, top: -h / 2 };
  const boardFirst: CSSProperties = flip
    ? { left: -w / 2 - BOARD, top: -h - BOARD, width: w + 2 * BOARD, height: h + BOARD }
    : { left: -w - BOARD, top: -h / 2 - BOARD, width: w + BOARD, height: h + 2 * BOARD };
  const boardSecond: CSSProperties = { ...boardFirst, ...(flip ? { top: 0 } : { left: 0 }) };
  const radiusFirst = flip ? 'rounded-t-xl' : 'rounded-l-xl';
  const radiusSecond = flip ? 'rounded-b-xl' : 'rounded-r-xl';
  const gutterFirst = `pointer-events-none absolute from-black/15 to-transparent ${flip ? 'inset-x-0 bottom-0 h-8 bg-gradient-to-t' : 'inset-y-0 right-0 w-12 bg-gradient-to-l'}`;
  const gutterSecond = `pointer-events-none absolute from-black/15 to-transparent ${flip ? 'inset-x-0 top-0 h-8 bg-gradient-to-b' : 'inset-y-0 left-0 w-12 bg-gradient-to-r'}`;

  const textPage = (i: number) => (
    <>
      <TextPage entry={entries[i]} i={i} n={n} flip={flip} />
      <span className={gutterFirst} />
    </>
  );
  const photoPage = (i: number, playing = false) => (
    <>
      <PhotoPage entry={entries[i]} i={i} flip={flip} playing={playing} />
      <span className={gutterSecond} />
    </>
  );

  /** Strip `s` of leaf `k` with all strips further out nested inside it, so their bends add up. */
  const strip = (k: number, s: number): ReactNode => {
    const at = s * stripSize;
    const last = s === STRIPS - 1;
    // half a pixel of overlap hides the seams
    const size = stripSize + (last ? 0 : 0.6);
    const box: CSSProperties = flip ? { width: w, height: size } : { width: size, height: h };
    const backOffset = (flip ? h : w) - at - size;
    return (
      <div
        data-strip
        className="absolute [transform-style:preserve-3d]"
        style={{ ...box, transformOrigin: flip ? '50% 0' : '0 50%', ...(flip ? { left: 0, top: s ? stripSize : 0 } : { top: 0, left: s ? stripSize : 0 }) }}
      >
        <div data-face className="absolute inset-0 overflow-hidden [backface-visibility:hidden]">
          <div className="absolute" style={{ ...page, ...(flip ? { top: -at, left: 0 } : { left: -at, top: 0 }) }}>{photoPage(k - 1)}</div>
          <span data-dark className="absolute inset-0 bg-black opacity-0" />
        </div>
        <div data-face className="absolute inset-0 overflow-hidden [backface-visibility:hidden]" style={{ transform: flip ? 'rotateX(180deg)' : 'rotateY(180deg)' }}>
          <div className="absolute" style={{ ...page, ...(flip ? { top: -backOffset, left: 0 } : { left: -backOffset, top: 0 }) }}>{textPage(k)}</div>
          <span data-dark className="absolute inset-0 bg-black opacity-0" />
        </div>
        {!last && strip(k, s + 1)}
      </div>
    );
  };

  // on tight screens the open book reaches over the section label, so the label steps aside
  const labelCovered = step > 0 && window.innerHeight / 2 + 20 - (flip ? h : h / 2) - BOARD < (flip ? 118 : 134)
    && document.documentElement.clientWidth / 2 - w - BOARD < 170;

  const vw = document.documentElement.clientWidth;
  // "What I" is about 2.75em wide and has to fit beside the closed journal
  const wordSize = flip ? Math.min(vw * 0.24, 120) : Math.min(vw * 0.125, ((vw - w) / 2 - 50) / 2.75);
  const word = 'pointer-events-none absolute whitespace-nowrap font-display font-bold leading-none tracking-[-0.06em] text-ink';

  const corner = 'absolute z-10 flex h-11 w-11 items-center justify-center rounded-full text-ink/60 transition-colors hover:bg-ink hover:text-white';

  return (
    <div ref={track} className="relative" style={{ height: `${130 + n * 70}vh` }}>
      <div className="sticky top-0 h-[100svh] overflow-clip">
        <div className={`absolute left-4 top-24 transition-opacity duration-300 sm:left-6 md:left-10 md:top-28 ${labelCovered ? 'opacity-0' : ''}`}>{label}</div>
        <h2 aria-label="What I do">
          <span ref={wordA} className={`${word} ${flip ? 'left-5' : '-mt-[0.5em]'}`} style={{ fontSize: wordSize, ...(flip ? { bottom: `calc(50% + ${h / 2 - 2}px)` } : { top: 'calc(50% + 20px)', right: `calc(50% + ${w / 2 + 18}px)` }) }}>{words[0]}</span>
          <span ref={wordB} className={`${word} ${flip ? 'right-5' : '-mt-[0.5em]'}`} style={{ fontSize: wordSize, ...(flip ? { top: `calc(50% + ${h / 2 + 74}px)` } : { top: 'calc(50% + 20px)', left: `calc(50% + ${w / 2 + 24}px)` }) }}>{words[1]}</span>
        </h2>

        <div className="absolute inset-0 [perspective:2600px]" style={{ perspectiveOrigin: '50% 50%' }}>
          <div className="absolute left-1/2 top-1/2 mt-5 h-0 w-0 [transform-style:preserve-3d]">
            <div ref={book} className="absolute left-0 top-0 h-0 w-0 [transform-style:preserve-3d]">
              {/* index tabs, sticking out from under the back cover */}
              <nav
                aria-label="Services"
                className="absolute flex gap-1"
                style={{ left: flip ? -w / 2 + 14 : 20, top: (flip ? h : h / 2) + BOARD - 6, width: flip ? w - 28 : w - 40 }}
              >
                {entries.map((e, i) => (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => goTo(i + 1)}
                    aria-label={e.title}
                    aria-current={step === i + 1}
                    className={`flex h-12 flex-1 items-center justify-center gap-2 rounded-b-lg pt-1.5 font-mono text-[11px] font-semibold transition-[background-color,color,transform] duration-300 ${step === i + 1 ? 'bg-ink text-white' : '-translate-y-2 bg-rail text-ink hover:translate-y-0'}`}
                  >
                    {e.icon}<span className="hidden lg:inline">{String(i + 1).padStart(2, '0')}</span>
                  </button>
                ))}
              </nav>

              <div ref={board} className={`absolute bg-orchid-500 shadow-[0_40px_60px_-35px_rgba(17,17,17,0.55)] ${radiusFirst}`} style={{ ...boardFirst, visibility: 'hidden' }} />
              <div className={`absolute bg-orchid-500 shadow-[0_40px_60px_-35px_rgba(17,17,17,0.55)] ${radiusSecond}`} style={boardSecond} />

              {/* the open pages */}
              {entries.map((e, i) => (
                <div key={`a${e.id}`} ref={(el) => { firstPages.current[i] = el; }} className="absolute overflow-hidden" style={first}>
                  {textPage(i)}
                  {step === i + 1 && (
                    <button type="button" onClick={() => goTo(i)} aria-label={i ? 'Previous page' : 'Close the journal'} className={`${corner} ${flip ? 'hidden' : 'bottom-2 left-2'}`}><ArrowLeft className="h-4 w-4" /></button>
                  )}
                </div>
              ))}
              {entries.map((e, i) => (
                <div key={`b${e.id}`} ref={(el) => { secondPages.current[i] = el; }} className="absolute overflow-hidden" style={second}>
                  {photoPage(i, inView && !turning && !reduced && step === i + 1)}
                  {step === i + 1 && i < n - 1 && (
                    <button type="button" onClick={() => goTo(i + 2)} aria-label="Next page" className={`${corner} ${flip ? 'bottom-1 left-2' : 'bottom-2 right-2'}`}>{flip ? <ArrowDown className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}</button>
                  )}
                </div>
              ))}
              <div ref={shadeA} className="pointer-events-none absolute bg-black opacity-0" style={first} />
              <div ref={shadeB} className="pointer-events-none absolute bg-black opacity-0" style={second} />

              {/* the pages while they turn */}
              {entries.map((e, k) => k > 0 && (
                <div key={`l${e.id}`} ref={(el) => { leaves.current[k] = el; }} aria-hidden className="pointer-events-none absolute [transform-style:preserve-3d]" style={{ ...second, visibility: 'hidden' }}>
                  {strip(k, 0)}
                </div>
              ))}

              {/* the cover, a stiff board */}
              <div
                ref={cover}
                className="absolute [transform-style:preserve-3d]"
                style={{ ...boardSecond, transformOrigin: flip ? '50% 0' : '0 50%' }}
              >
                <button type="button" onClick={() => goTo(1)} aria-label="Open the journal" className={`absolute inset-0 block overflow-hidden text-left [backface-visibility:hidden] ${radiusSecond}`}>
                  <Cover portrait={portrait} caption={caption} flip={flip} />
                </button>
                <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden bg-orchid-500 [backface-visibility:hidden] ${radiusFirst}`} style={{ transform: flip ? 'rotateX(180deg)' : 'rotateY(180deg)' }}>
                  <div className="absolute" style={{ ...page, left: BOARD, top: BOARD }}>{textPage(0)}</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <p aria-hidden className={`pointer-events-none absolute inset-x-0 bottom-4 text-center font-mono text-[11px] uppercase tracking-[0.12em] text-muted transition-opacity duration-300 ${step ? 'opacity-0' : ''}`}>Scroll to open</p>
      </div>
    </div>
  );
}
