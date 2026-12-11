import { useState, type ReactNode } from 'react';
import LiquidImage from './LiquidImage';

export interface AccordionPanel {
  id: string;
  title: string;
  text: string;
  image: string;
  /** Optional looping clip, played (muted) while the panel is open; `image` is its poster. */
  video?: string;
  /** Name of the project the media comes from. */
  project?: string;
  icon?: ReactNode;
}

const reducedMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Image accordion: one panel per item, side by side. The active panel widens to show its picture in
 * full colour with its copy; the others fold down to slim, desaturated strips with a vertical title.
 * Stacks vertically on small screens.
 */
export default function ImageAccordion({ panels }: { panels: AccordionPanel[] }) {
  const [active, setActive] = useState(0);
  return (
    <div className="flex h-[640px] flex-col gap-2 md:h-[520px] md:flex-row" role="tablist" aria-orientation="horizontal">
      {panels.map((p, i) => {
        const on = i === active;
        return (
          <div
            key={p.id}
            role="tab"
            tabIndex={0}
            aria-selected={on}
            onPointerEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            onClick={() => setActive(i)}
            className={`group relative min-h-0 min-w-0 cursor-pointer overflow-hidden rounded-[1.4rem] outline-none transition-[flex-grow] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:ring-2 focus-visible:ring-white ${on ? 'grow-[5]' : 'grow'} basis-0`}
          >
            <LiquidImage
              src={p.image}
              alt=""
              strength={26}
              className="absolute inset-0"
              imgClassName={`transition-[filter,transform] duration-700 ${on ? 'grayscale-0' : 'grayscale'}`}
            />
            {p.video && on && !reducedMotion && (
              <video
                key={p.video}
                src={p.video}
                poster={p.image}
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                aria-hidden
                className="pointer-events-none absolute inset-0 h-full w-full animate-[fadeIn_0.6s_ease] object-cover"
              />
            )}
            <div className={`pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/5 transition-opacity duration-500 ${on ? 'opacity-100' : 'opacity-80'}`} />

            <span className="pointer-events-none absolute left-4 top-4 font-mono text-[11px] text-white/70">{String(i + 1).padStart(2, '0')}</span>

            {/* folded: vertical title */}
            <span className={`pointer-events-none absolute bottom-5 left-1/2 hidden origin-center -translate-x-1/2 whitespace-nowrap font-display text-lg font-semibold tracking-[-0.01em] text-white transition-opacity duration-300 [writing-mode:vertical-rl] md:block md:rotate-180 ${on ? 'opacity-0' : 'opacity-100 delay-200'}`}>
              {p.title}
            </span>
            <span className={`pointer-events-none absolute bottom-4 left-12 right-4 truncate font-display text-lg font-semibold text-white transition-opacity duration-300 md:hidden ${on ? 'opacity-0' : 'opacity-100'}`}>{p.title}</span>

            {/* open: full copy */}
            <div className={`pointer-events-none absolute inset-x-0 bottom-0 p-6 text-white transition-all duration-500 sm:p-8 ${on ? 'translate-y-0 opacity-100 delay-200' : 'translate-y-6 opacity-0'}`}>
              {p.icon && <span className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-white text-ink">{p.icon}</span>}
              <h3 className="max-w-md font-display text-2xl font-semibold leading-tight tracking-[-0.03em] sm:text-3xl md:text-4xl">{p.title}</h3>
              <p className="mt-2 line-clamp-3 max-w-md text-sm leading-relaxed text-white/75">{p.text}</p>
              {p.project && (
                <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-white/85">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-orchid-400" /> {p.project}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
