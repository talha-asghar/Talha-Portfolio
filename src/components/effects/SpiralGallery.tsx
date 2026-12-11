import { useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useScroll, useSpring, useTransform } from 'framer-motion';
import { usePortfolio } from '../../context/PortfolioContext';
import { videoPreview } from '../../lib/media';

const MAX_FRAMES = 30;
const STEP_DEG = 26;
const STEP_Y = 34;

interface Frame { key: string; src: string; projectId: string; title: string }

/**
 * Spiral gallery: frames from every project wound onto a helix in 3D. Scrolling screws the helix
 * up through the viewport and spins it, so frames sweep past in front of and behind the title.
 */
export default function SpiralGallery() {
  const { projects } = usePortfolio();
  const frames = useMemo(() => {
    const out: Frame[] = [];
    // round-robin through projects so neighbours on the spiral differ
    const per = projects.map((p) => {
      const list: string[] = [];
      for (const v of [p.video_url, ...(p.videos ?? [])]) {
        const pv = videoPreview(v);
        if (pv) list.push(pv.poster);
      }
      list.push(...(p.images ?? []).filter(Boolean));
      return list.map((src) => ({ key: `${p.id}-${src}`, src, projectId: p.id, title: p.title }));
    });
    for (let round = 0; out.length < MAX_FRAMES && per.some((l) => l.length > round); round++) {
      for (const l of per) if (l[round] && out.length < MAX_FRAMES) out.push(l[round]);
    }
    return out;
  }, [projects]);

  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const p = useSpring(scrollYProgress, { stiffness: 70, damping: 22, mass: 0.5 });
  const n = frames.length;
  const rotateY = useTransform(p, [0, 1], [40, -n * STEP_DEG + 280]);
  const y = useTransform(p, [0, 1], [(n * STEP_Y) / 2 - 80, -(n * STEP_Y) / 2 + 80]);
  const titleScale = useTransform(p, [0, 0.5, 1], [0.92, 1, 0.92]);

  if (!n) return null;

  return (
    <section id="gallery" ref={ref} className="relative h-[320vh]" aria-label="Spiral gallery of project frames">
      <div className="sticky top-0 flex h-[100svh] items-center justify-center overflow-hidden [perspective:1300px]">
        <div className="pointer-events-none absolute inset-x-0 top-24 z-10 text-center">
          <span className="label">Gallery · {String(n).padStart(2, '0')} frames</span>
        </div>

        <div className="relative h-0 w-0 [transform-style:preserve-3d]">
          {/* the title stands still on the spiral's axis, so frames pass in front of and behind it */}
          <motion.h2
            style={{ scale: titleScale, x: '-50%', y: '-50%' }}
            className="absolute left-0 top-0 w-[90vw] max-w-4xl text-center font-display text-[clamp(2.6rem,8vw,7.5rem)] font-black uppercase leading-[0.86] tracking-[-0.05em] text-ink"
          >
            Frames from<br /><em className="normal-case">the work</em>
          </motion.h2>
        <motion.div style={{ y, rotateY }} className="absolute left-0 top-0 h-0 w-0 [transform-style:preserve-3d]">
          {frames.map((f, i) => {
            const angle = i * STEP_DEG;
            const fy = (i - n / 2) * STEP_Y;
            return (
              <Link
                key={f.key}
                to={`/projects/${f.projectId}`}
                className="group absolute left-0 top-0 block h-[150px] w-[220px] sm:h-[180px] sm:w-[270px]"
                style={{ transform: `translate(-50%, -50%) rotateY(${angle}deg) translateZ(min(42vw, 470px)) translateY(${fy}px)` }}
                aria-label={f.title}
              >
                <div className="h-full w-full overflow-hidden rounded-xl bg-paper shadow-[0_20px_40px_-20px_rgba(17,17,17,0.45)] ring-1 ring-black/5 transition-transform duration-500 group-hover:scale-105">
                  <img src={f.src} alt="" loading="lazy" decoding="async" draggable={false} className="h-full w-full object-cover" />
                </div>
                <span className="mt-1.5 block truncate font-mono text-[9px] uppercase tracking-[0.16em] text-muted opacity-0 transition-opacity group-hover:opacity-100">{f.title}</span>
              </Link>
            );
          })}
        </motion.div>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-8 z-10 text-center">
          <span className="label">Keep scrolling to wind the spiral · click a frame to open its project</span>
        </div>
      </div>
    </section>
  );
}
