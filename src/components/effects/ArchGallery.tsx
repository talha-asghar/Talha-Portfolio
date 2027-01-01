import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { usePortfolio } from '../../context/PortfolioContext';
import { videoPreview } from '../../lib/media';
import type { Project } from '../../types';
import { SectionLabel } from '../Section';
import { prefersReducedMotion, useEffectLoop } from './useEffectLoop';

const PROFILE = '/assets/images/profile/IMG_20230617_112838_124751.jpg';
/** Degrees between neighbouring cards, and the angle from the top past which a card is out of sight. */
const STEP = 12.6;
const HIDE = 104;
/** Degrees per second when left alone, and per pixel scrolled. */
const IDLE = 2.6;
const SCROLL = 0.018;

interface Frame { src: string; projectId: string; title: string }

/** Stills from every project (video posters, then screenshots), dealt round-robin so neighbours differ. */
function collectFrames(projects: Project[]): Frame[] {
  const per = projects.map((p) => {
    const posters = [p.video_url, ...(p.videos ?? [])].map((v) => videoPreview(v)?.poster);
    const list = [...posters, ...(p.images ?? [])].filter((s): s is string => !!s);
    return list.map((src) => ({ src, projectId: p.id, title: p.title }));
  });
  const out: Frame[] = [];
  for (let round = 0; per.some((l) => l.length > round); round++) {
    for (const l of per) if (l[round]) out.push(l[round]);
  }
  return out;
}

/**
 * Arch gallery (large screens): every frame rides a slow half circle around the title, and melts into a
 * blur where the arch leaves the screen. Scrolling pushes it along; pointing at a frame holds it still.
 */
export default function ArchGallery() {
  const { projects } = usePortfolio();
  const frames = useMemo(() => collectFrames(projects), [projects]);
  // enough cards that one only ever wraps around while it is out of sight
  const count = frames.length ? Math.max(frames.length, Math.ceil((HIDE * 2) / STEP) + 2) : 0;

  const stage = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLAnchorElement | null)[]>([]);
  const turn = useRef(0);
  const push = useRef(0);
  const pace = useRef(1);
  const arrive = useRef(0);
  const lastTop = useRef<number | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);

  useEffectLoop(stage, (_t, dt) => {
    const el = stage.current;
    if (!el || !count) return;
    const still = prefersReducedMotion();
    const box = el.getBoundingClientRect();
    const scrolled = lastTop.current === null ? 0 : lastTop.current - box.top;
    lastTop.current = box.top;
    // ignore jumps, e.g. coming back into view after the loop slept
    if (!still && Math.abs(scrolled) < 400) push.current += scrolled * SCROLL;
    const nudge = push.current * (1 - Math.exp(-dt * 6));
    push.current -= nudge;
    pace.current += ((still || hovered !== null ? 0 : 1) - pace.current) * (1 - Math.exp(-dt * 6));
    if (hovered !== null && pace.current < 0.02) pace.current = 0;
    turn.current += nudge + IDLE * pace.current * dt;
    // the arch fans open the first time it is properly on screen
    if (still) arrive.current = 1;
    else if (box.top < window.innerHeight * 0.45) arrive.current = Math.min(1, arrive.current + dt / 1.6);

    const size = cards.current[0]?.offsetWidth ?? 0;
    const radius = box.width * 0.452;
    const centreY = 120 + size / 2 + radius;
    const span = count * STEP;
    for (let i = 0; i < count; i++) {
      const card = cards.current[i];
      if (!card) continue;
      const angle = ((((i * STEP - turn.current + span / 2) % span) + span) % span) - span / 2;
      const shown = Math.abs(angle) < HIDE;
      const visibility = shown ? 'visible' : 'hidden';
      if (card.style.visibility !== visibility) card.style.visibility = visibility;
      if (!shown) continue;
      const t = Math.min(1, Math.max(0, arrive.current * 1.8 - (Math.abs(angle) / HIDE) * 0.8));
      const open = 1 - (1 - t) ** 4;
      const a = (angle * (0.35 + 0.65 * open) * Math.PI) / 180;
      const r = radius * (0.72 + 0.28 * open);
      card.style.transform = `translate3d(${(box.width / 2 + Math.sin(a) * r - size / 2).toFixed(2)}px, ${(centreY - Math.cos(a) * r - size / 2).toFixed(2)}px, 0) rotate(${((a * 180) / Math.PI).toFixed(2)}deg)`;
      card.style.opacity = open.toFixed(3);
    }
  });

  if (!count) return null;
  const active = hovered === null ? null : frames[hovered % frames.length];

  return (
    <section id="gallery" className="relative" aria-label="Gallery of project frames">
      <div ref={stage} className="relative h-[100svh] min-h-[42rem] overflow-clip">
        {Array.from({ length: count }, (_, i) => {
          const f = frames[i % frames.length];
          return (
            <Link
              key={i}
              ref={(node) => { cards.current[i] = node; }}
              to={`/projects/${f.projectId}`}
              aria-label={f.title}
              draggable={false}
              style={{ visibility: 'hidden' }}
              className={`group absolute left-0 top-0 block aspect-square w-[clamp(5rem,8.2vw,12rem)] outline-none [will-change:transform] hover:z-10 focus-visible:z-10 ${hovered === i ? 'z-10' : ''}`}
              onPointerEnter={() => setHovered(i)}
              onPointerLeave={() => setHovered(null)}
              onFocus={() => setHovered(i)}
              onBlur={() => setHovered(null)}
            >
              <img
                src={f.src}
                alt=""
                decoding="async"
                draggable={false}
                className="h-full w-full rounded-[18%] object-cover shadow-[0_14px_30px_-16px_rgba(17,17,17,0.45)] transition-[transform,border-radius] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.28] group-hover:rounded-[12%] group-focus-visible:scale-[1.28] group-focus-visible:ring-4 group-focus-visible:ring-orchid-500"
              />
            </Link>
          );
        })}

        <div className="pointer-events-none absolute inset-x-0 top-[42%] flex flex-col items-center px-6 text-center">
          <span className="relative block h-20 w-20 overflow-hidden rounded-full bg-rail shadow-glass">
            <img src={PROFILE} alt="Talha Asghar" className="h-full w-full scale-[1.5] object-cover object-[50%_0%] [transform-origin:50%_22%]" />
            {active && <img key={active.src} src={active.src} alt="" className="absolute inset-0 h-full w-full animate-[fadeIn_0.35s_ease] object-cover" />}
          </span>
          <span className="mt-5"><SectionLabel index="05">Gallery</SectionLabel></span>
          <h2 className="mt-4 whitespace-nowrap font-display text-[clamp(3.4rem,5.9vw,8rem)] font-bold leading-[0.95] tracking-[-0.05em] text-ink">
            Frames from <em>the work</em>
          </h2>
          <p className="mt-4 h-12 max-w-sm text-sm leading-relaxed text-muted" aria-live="polite">
            {active ? <span className="text-base font-semibold text-ink">{active.title}</span> : 'Every screen from every project, on one slow arch. Hover to hold it, click a frame to open its project.'}
          </p>
          <div className="pointer-events-auto mt-4 flex gap-7 text-sm font-medium text-ink">
            {[['All projects', '#projects'], ['Start a project', '#contact']].map(([text, href]) => (
              <a key={href} href={href} className="inline-flex items-center gap-1.5 transition-colors hover:text-orchid-500">{text} <ArrowUpRight className="h-4 w-4" /></a>
            ))}
          </div>
        </div>

        {/* the ends of the arch melt away */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-36 backdrop-blur-[10px] [mask-image:linear-gradient(to_bottom,transparent,#000_65%)]" />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-24 bg-gradient-to-b from-transparent to-page" />
      </div>
    </section>
  );
}

const LARGE = '(min-width: 1024px)';

/** Whether the arch has room; smaller screens keep the spiral. */
// eslint-disable-next-line react-refresh/only-export-components
export function useLargeScreen() {
  const [large, setLarge] = useState(() => window.matchMedia(LARGE).matches);
  useEffect(() => {
    const mq = window.matchMedia(LARGE);
    const onChange = () => setLarge(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return large;
}
