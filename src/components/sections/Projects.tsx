import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, ArrowUpRight, Play } from 'lucide-react';
import { usePortfolio } from '../../context/PortfolioContext';
import { RingEngine, type RingItem, type RingMedia } from '../ring/RingEngine';
import PreviewMedia from '../PreviewMedia';
import type { Project } from '../../types';

const MAX_MEDIA = 4;
const revealEase = [0.22, 1, 0.36, 1] as const;

function mediaOf(p: Project): RingMedia[] {
  const list: RingMedia[] = [];
  if (p.video_url) list.push({ type: 'video', src: p.video_url });
  for (const v of p.videos ?? []) if (v) list.push({ type: 'video', src: v });
  for (const img of p.images ?? []) if (img) list.push({ type: 'image', src: img });
  return list.slice(0, MAX_MEDIA);
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Masked line: slides up from below its own clip box. */
function Line({ children, delay = 0, className = '' }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <span className={`block overflow-hidden ${className}`}>
      <motion.span
        className="block"
        initial={{ y: '105%' }}
        animate={{ y: 0, transition: { duration: 1, ease: revealEase, delay } }}
        exit={{ y: '105%', transition: { duration: 0.45, ease: [0.65, 0, 0.35, 1] } }}
      >
        {children}
      </motion.span>
    </span>
  );
}

function summaryLines(p: Project): string[] {
  const text = p.summary || p.description;
  // split after . ! ? followed by a space, so numbers like "2.5" stay intact
  const sentences = text.split(/(?<=[.!?])\s+(?=[A-Z0-9])/).map((s) => s.trim()).filter(Boolean);
  return sentences.slice(0, 3);
}

function CaseStudy({ project, index, total, onClose }: { project: Project; index: number; total: number; onClose: () => void }) {
  const d = 0.75; // let the ring straighten before the text arrives
  const meta = [
    { k: 'Stack', v: project.tech_stack.slice(0, 4).join(', ') || '—' },
    { k: 'Type', v: project.category },
    { k: 'Year', v: project.year || '—' },
    { k: 'Role', v: project.role || 'Full-Stack Developer' },
  ];
  return (
    <motion.aside
      key={project.id}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { delay: d - 0.2, duration: 0.6 } }}
      exit={{ opacity: 0, transition: { duration: 0.4, delay: 0.15 } }}
      className="glass-strong pointer-events-auto absolute inset-x-3 bottom-3 max-h-[44%] overflow-y-auto rounded-3xl p-6 md:inset-x-auto md:bottom-auto md:left-[56%] md:right-6 md:top-1/2 md:max-h-[80%] md:-translate-y-1/2 md:p-9 lg:right-10"
      aria-live="polite"
    >
      <Line delay={d} className="label">No {pad(index + 1)} / {pad(total)}</Line>
      <h3 className="mt-2 font-display text-3xl font-bold leading-tight text-ink md:text-5xl">
        <Line delay={d + 0.06}>{project.title}</Line>
      </h3>

      <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-5">
        {meta.map((m, i) => (
          <div key={m.k}>
            <dt><Line delay={d + 0.12 + i * 0.04} className="label">{m.k}</Line></dt>
            <dd className="mt-1 text-sm font-medium text-ink"><Line delay={d + 0.14 + i * 0.04}>{m.v}</Line></dd>
          </div>
        ))}
      </dl>

      {(project.live_url || project.code_url) && (
        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2">
          {project.live_url && (
            <Line delay={d + 0.3}>
              <a href={project.live_url} target="_blank" rel="noopener noreferrer" className="label inline-flex items-center gap-1 !text-ink underline-offset-4 hover:!text-orchid-600 hover:underline">
                Live demo <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </Line>
          )}
          {project.code_url && (
            <Line delay={d + 0.33}>
              <a href={project.code_url} target="_blank" rel="noopener noreferrer" className="label inline-flex items-center gap-1 !text-ink underline-offset-4 hover:!text-orchid-600 hover:underline">
                GitHub <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </Line>
          )}
        </div>
      )}

      <div className="mt-6 space-y-1.5 text-[15px] leading-relaxed text-ink-soft">
        {summaryLines(project).map((s, i) => (
          <Line key={i} delay={d + 0.38 + i * 0.06}>{s}</Line>
        ))}
      </div>

      <div className="mt-7 flex flex-wrap gap-3">
        <Line delay={d + 0.55}>
          <button onClick={onClose} className="btn-glass !px-5 !py-2.5 text-xs uppercase tracking-[0.14em]">
            <ArrowLeft className="h-3.5 w-3.5" /> Return to prints
          </button>
        </Line>
        <Line delay={d + 0.6}>
          <Link to={`/projects/${project.id}`} className="btn-primary !px-5 !py-2.5 text-xs uppercase tracking-[0.14em]">
            Full case study <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Line>
      </div>
    </motion.aside>
  );
}

function Thumbs({ media, active, onPick }: { media: RingMedia[]; active: number; onPick: (i: number, x: number, y: number) => void }) {
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  if (media.length < 2) return null;
  const pick = (i: number, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    onPick(i, r.left + r.width / 2, r.top + r.height / 2);
  };
  return (
    <div className="flex gap-2">
      {media.map((m, i) => (
        <motion.button
          key={m.src}
          type="button"
          aria-label={`Show ${m.type} ${i + 1}`}
          aria-pressed={i === active}
          initial={{ clipPath: 'inset(0 100% 0 0)' }}
          animate={{ clipPath: 'inset(0 0% 0 0)', transition: { duration: 0.8, ease: revealEase, delay: 1.3 + i * 0.07 } }}
          exit={{ clipPath: 'inset(0 0 0 100%)', transition: { duration: 0.35 } }}
          onMouseEnter={(e) => {
            const el = e.currentTarget;
            hoverTimer.current = setTimeout(() => pick(i, el), 60);
          }}
          onMouseLeave={() => { if (hoverTimer.current) clearTimeout(hoverTimer.current); }}
          onClick={(e) => pick(i, e.currentTarget)}
          className={`relative h-[54px] w-[72px] overflow-hidden rounded-lg bg-paper ring-offset-2 ring-offset-page transition-shadow ${i === active ? 'ring-2 ring-ink' : 'ring-1 ring-rail hover:ring-orchid-400'}`}
        >
          <PreviewMedia
            title={`${m.type} ${i + 1}`}
            image={m.type === 'image' ? m.src : null}
            video={m.type === 'video' ? m.src : null}
            still
            compact
            className="h-full w-full"
          />
          {m.type === 'video' && (
            <span className="absolute inset-0 flex items-center justify-center bg-ink/20">
              <Play className="h-3.5 w-3.5 fill-page text-page" />
            </span>
          )}
        </motion.button>
      ))}
    </div>
  );
}

/** Used when WebGL2 is not available: a horizontal, draggable slider. */
function FallbackSlider({ projects }: { projects: Project[] }) {
  const track = useRef<HTMLDivElement>(null);
  const scrollBy = (dir: number) => track.current?.scrollBy({ left: dir * track.current.clientWidth * 0.8, behavior: 'smooth' });
  return (
    <div className="relative px-6 pb-16 pt-32">
      <div className="mx-auto mb-8 flex max-w-6xl items-end justify-between">
        <div>
          <span className="label">04 / Projects</span>
          <h2 className="mt-3 font-display text-4xl font-bold text-ink md:text-6xl">Selected works</h2>
        </div>
        <div className="flex gap-2">
          <button onClick={() => scrollBy(-1)} className="icon-btn" aria-label="Previous projects"><ArrowLeft className="h-4 w-4" /></button>
          <button onClick={() => scrollBy(1)} className="icon-btn" aria-label="Next projects"><ArrowRight className="h-4 w-4" /></button>
        </div>
      </div>
      <div ref={track} className="flex snap-x snap-mandatory gap-5 overflow-x-auto pb-6 [scrollbar-width:none]">
        {projects.map((p, i) => (
          <motion.div key={p.id} initial={{ opacity: 0, x: 40 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }}
            transition={{ duration: 0.7, delay: Math.min(i, 4) * 0.06, ease: revealEase }}
            className="w-[78vw] max-w-[420px] shrink-0 snap-center first:ml-[max(1.5rem,calc((100vw-72rem)/2))]">
            <Link to={`/projects/${p.id}`} className="glass-card group block overflow-hidden rounded-3xl p-2 transition-shadow hover:shadow-glass-hover">
              <PreviewMedia
                title={p.title}
                image={p.video_url ? null : p.images[0]}
                video={p.video_url}
                className="aspect-[4/3] rounded-[1.25rem]"
                imgClassName="transition-transform duration-700 group-hover:scale-105"
              />
              <div className="p-4">
                <p className="label">No {pad(i + 1)} · {p.category}</p>
                <h3 className="mt-1 font-display text-xl font-bold text-ink">{p.title}</h3>
              </div>
            </Link>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

export default function Projects() {
  const { projects } = usePortfolio();
  // Projects are re-fetched every few seconds; only rebuild the ring when the content really changes.
  const signature = useMemo(
    () => JSON.stringify(projects.map((p) => ({ id: p.id, title: p.title, category: p.category, media: mediaOf(p) }))),
    [projects],
  );
  const items = useMemo(() => JSON.parse(signature) as RingItem[], [signature]);

  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const thumbsRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<RingEngine | null>(null);
  const [supported, setSupported] = useState(true);
  const [front, setFront] = useState(0);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [mediaIndex, setMediaIndex] = useState(0);
  const [tilted, setTilted] = useState(false);

  useEffect(() => {
    const host = hostRef.current, canvas = canvasRef.current;
    if (!host || !canvas || !items.length) return;
    let engine: RingEngine | null = null;
    try {
      engine = new RingEngine(host, canvas, items, { marker: null, thumbs: thumbsRef.current }, {
        onFrontChange: setFront,
        onOpenChange: setOpenIndex,
        onMediaChange: setMediaIndex,
      });
      engineRef.current = engine;
      setSupported(true);
    } catch (err) {
      console.warn('Project ring unavailable, using the slider instead.', err);
      setSupported(false);
    }
    return () => {
      engine?.destroy();
      engineRef.current = null;
      setOpenIndex(null);
    };
  }, [items]);

  if (!supported) {
    return <section id="projects" className="relative scroll-mt-0"><FallbackSlider projects={projects} /></section>;
  }

  const total = projects.length;
  const current = projects[front];
  const opened = openIndex !== null ? projects[openIndex] : null;
  const engine = () => engineRef.current;

  return (
    <section id="projects" className="relative scroll-mt-0">
      <div
        ref={hostRef}
        tabIndex={0}
        role="region"
        aria-roledescription="carousel"
        aria-label="Projects hall. Use the left and right arrow keys to turn, up and down to tilt, Enter to open the front project and Escape to close it."
        className="mirror-hall relative h-[100svh] min-h-[600px] w-full select-none overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-orchid-300"
      >
        {/* the hall: a pale sky and a still-water floor; the engine moves the waterline */}
        <div className="mirror-sky pointer-events-none absolute inset-0" aria-hidden />
        <div className="mirror-water pointer-events-none absolute inset-x-0 bottom-0" aria-hidden>
          <div className="mirror-caustics absolute inset-0" />
        </div>

        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full cursor-grab touch-pan-y active:cursor-grabbing" />

        {/* header */}
        <motion.div
          animate={{ opacity: openIndex === null ? 1 : 0, y: openIndex === null ? 0 : -12 }}
          transition={{ duration: 0.5 }}
          className="pointer-events-none absolute inset-x-0 top-0 px-6 pt-24 text-center md:pt-28 [@media(max-height:620px)]:pt-16"
        >
          <span className="font-mono text-[10px] uppercase tracking-[0.38em] text-muted">
            04 · Projects <span className="text-ink">· Collection N° {pad(total)}</span>
          </span>
          <h2 className="mt-3 font-display text-5xl font-light leading-none tracking-[-0.03em] text-ink md:text-7xl [@media(max-height:620px)]:text-4xl">
            Selected <em>works</em>
          </h2>
          <p className="mt-3 text-xs tracking-[0.08em] text-muted md:text-sm">Live products, suspended over still water</p>
        </motion.div>

        <AnimatePresence>
          {openIndex === null && (
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
              className="absolute right-4 top-24 z-10 flex gap-2 md:right-10 md:top-28">
              <button
                onClick={() => {
                  if (tilted) engine()?.frontView(); else engine()?.tilt(84);
                  setTilted((t) => !t);
                }}
                className="btn-glass hidden !px-4 !py-2 text-[11px] uppercase tracking-[0.16em] sm:inline-flex"
              >
                {tilted ? 'Front view' : 'Top view'}
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* footer HUD */}
        <AnimatePresence>
          {openIndex === null && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.6 } }} exit={{ opacity: 0 }}
              className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center px-6 pb-7 text-center">
              <p className="font-mono text-[11px] tracking-[0.3em] text-muted tabular"><span className="font-semibold text-ink">{pad(front + 1)}</span> / {pad(total)}</p>
              <div className="relative mt-1 h-10 overflow-hidden md:h-12">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.p
                    key={current?.id}
                    initial={{ y: '100%', opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: '-100%', opacity: 0 }}
                    transition={{ duration: 0.6, ease: revealEase }}
                    className="font-display text-3xl font-light uppercase leading-[2.5rem] tracking-[0.12em] text-ink/80 md:text-4xl md:leading-[3rem]"
                  >
                    {current?.title}
                  </motion.p>
                </AnimatePresence>
              </div>
              <div className="pointer-events-auto mt-3 flex items-center gap-3">
                <button onClick={() => engine()?.step(-1)} className="icon-btn !h-8 !w-8" aria-label="Previous project"><ArrowLeft className="h-3.5 w-3.5" /></button>
                <div className="flex items-center gap-1.5" aria-hidden>
                  {projects.map((p, i) => (
                    <span key={p.id} className={`h-1 rounded-full transition-all duration-500 ${i === front ? 'w-6 bg-ink' : 'w-1 bg-ink/25'}`} />
                  ))}
                </div>
                <button onClick={() => engine()?.step(1)} className="icon-btn !h-8 !w-8" aria-label="Next project"><ArrowRight className="h-3.5 w-3.5" /></button>
              </div>
              <p className="label mt-3 hidden !text-[10px] sm:block">Drag to spin · click the front print to open</p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* case study */}
        <AnimatePresence>
          {opened && openIndex !== null && (
            <CaseStudy project={opened} index={openIndex} total={total} onClose={() => engine()?.close()} />
          )}
        </AnimatePresence>

        {/* media thumbnails, positioned by the engine under the open print */}
        <div ref={thumbsRef} className="pointer-events-auto absolute left-0 top-0">
          <AnimatePresence>
            {opened && (
              <Thumbs
                key={opened.id}
                media={mediaOf(opened)}
                active={mediaIndex}
                onPick={(i, x, y) => engine()?.showMedia(i, x, y)}
              />
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* plain links for screen readers and search engines */}
      <ul className="sr-only">
        {projects.map((p) => (
          <li key={p.id}><Link to={`/projects/${p.id}`}>{p.title}: {p.category}</Link></li>
        ))}
      </ul>
    </section>
  );
}
