import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useScroll, useSpring, useTransform } from 'framer-motion';
import { usePortfolio } from '../../context/PortfolioContext';
import { videoPreview } from '../../lib/media';
import { SectionLabel, SECTION_TITLE } from '../Section';

const MAX_FRAMES = 30;
/** Room kept between neighbouring cards at their nearest point, in px. */
const CARD_GAP = 14;

/**
 * The original tight spiral (radius ~42vw, a small turn and rise per card), with one guard: neighbouring
 * cards sit on planes that cross R·tan(step/2) from each card's centre, so a card narrower than twice that
 * never cuts into its neighbour. They still fan over one another like a winding stair, they just don't merge.
 */
function spiralGeometry(vw: number) {
  const narrow = vw < 640;
  const R = narrow ? Math.max(165, vw * 0.42) : Math.min(470, vw * 0.42);
  const deg = narrow ? 40 : 30;
  const w = Math.round(2 * R * Math.tan((deg * Math.PI) / 360) - CARD_GAP);
  const h = Math.round(w * 0.66);
  const stepY = narrow ? 26 : 34;
  return { R, deg, w, h, stepY };
}

function useSpiralGeometry() {
  const [g, setG] = useState(() => spiralGeometry(typeof window === 'undefined' ? 1440 : window.innerWidth));
  useEffect(() => {
    let raf = 0;
    const onResize = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setG(spiralGeometry(window.innerWidth)));
    };
    window.addEventListener('resize', onResize);
    return () => { window.removeEventListener('resize', onResize); cancelAnimationFrame(raf); };
  }, []);
  return g;
}

interface Frame { key: string; src: string; projectId: string; title: string; glow: string }

/** Each project gets one glow colour, so its frames read as a set around the spiral. */
const GLOWS = ['#ef5a3c', '#c14bd0', '#4f8ff0', '#f2b631', '#1fb89a', '#ff5fa2'];

/** One side of a spiral card: image in a glowing, slowly turning gradient rim. */
function CardFace({ f, i, back = false }: { f: Frame; i: number; back?: boolean }) {
  return (
    <div className="spiral-card-frame absolute inset-0 rounded-2xl p-[1.5px] [backface-visibility:hidden]" style={{ ['--face' as string]: back ? '180deg' : '0deg', ['--spin' as string]: `${(i * 47) % 360}deg` }}>
      <div className="relative h-full w-full overflow-hidden rounded-[14px] bg-white">
        <img src={f.src} alt="" aria-hidden={back} loading="lazy" decoding="async" draggable={false} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.06]" />
        {/* glass sheen that sweeps across on hover */}
        <span className="spiral-card-sheen pointer-events-none absolute inset-0" />
        <span className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/55 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
        <span className="absolute left-2.5 top-2.5 rounded-full bg-white/85 px-2 py-0.5 font-mono text-[9px] font-semibold text-ink">{String(i + 1).padStart(2, '0')}</span>
        <span className="absolute inset-x-3 bottom-2.5 flex translate-y-2 items-center gap-1.5 truncate text-xs font-semibold text-white opacity-0 transition-all duration-500 group-hover:translate-y-0 group-hover:opacity-100">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: f.glow, boxShadow: `0 0 8px ${f.glow}` }} />
          {f.title}
        </span>
      </div>
    </div>
  );
}

/**
 * Spiral gallery: frames from every project wound onto a helix in 3D. Scrolling screws the helix
 * up through the viewport and spins it, so frames sweep past in front of and behind the title.
 */
export default function SpiralGallery() {
  const { projects } = usePortfolio();
  const frames = useMemo(() => {
    const out: Frame[] = [];
    // round-robin through projects so neighbours on the spiral differ
    const per = projects.map((p, pi) => {
      const list: string[] = [];
      for (const v of [p.video_url, ...(p.videos ?? [])]) {
        const pv = videoPreview(v);
        if (pv) list.push(pv.poster);
      }
      list.push(...(p.images ?? []).filter(Boolean));
      return list.map((src) => ({ key: `${p.id}-${src}`, src, projectId: p.id, title: p.title, glow: GLOWS[pi % GLOWS.length] }));
    });
    for (let round = 0; out.length < MAX_FRAMES && per.some((l) => l.length > round); round++) {
      for (const l of per) if (l[round] && out.length < MAX_FRAMES) out.push(l[round]);
    }
    return out;
  }, [projects]);

  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  // a soft, overdamped spring: follows the scroll closely without overshooting or jittering
  const p = useSpring(scrollYProgress, { stiffness: 55, damping: 20, mass: 0.6, restDelta: 0.0001 });
  const n = frames.length;
  const geo = useSpiralGeometry();
  const turn = Math.max(180, n * geo.deg - 240);
  const rise = Math.max(0, (n * geo.stepY) / 2 - 80);
  const rotateY = useTransform(p, (v) => 40 - v * turn);
  const y = useTransform(p, (v) => rise - v * 2 * rise);
  const titleScale = useTransform(p, [0, 0.5, 1], [0.92, 1, 0.92]);

  if (!n) return null;

  return (
    <section id="gallery" className="relative scroll-mt-24 pb-16 pt-24 md:pb-24 md:pt-32" aria-label="Spiral gallery of project frames">
      <motion.header
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto grid max-w-6xl gap-5 px-4 sm:px-6 md:grid-cols-[1fr_auto] md:items-end"
      >
        <div>
          <SectionLabel index="05">Gallery</SectionLabel>
          <h2 className={`mt-5 text-ink ${SECTION_TITLE}`}>Frames from <em>the work</em></h2>
        </div>
        <p className="max-w-sm leading-relaxed text-muted md:text-right">Every screen from every project, wound into one spiral. Scroll to turn it; click a frame to open its project.</p>
      </motion.header>

      <div ref={ref} className="relative h-[340vh]">
      <div className="sticky top-0 flex h-[100svh] items-center justify-center overflow-hidden [perspective:1300px]">

        <div className="relative h-0 w-0 [transform-style:preserve-3d]">
          {/* the title stands still on the spiral's axis, so frames pass in front of and behind it */}
        <motion.div style={{ y, rotateY }} className="absolute left-0 top-0 h-0 w-0 [transform-style:preserve-3d] [will-change:transform]">
          {frames.map((f, i) => {
            const angle = i * geo.deg;
            const fy = (i - n / 2) * geo.stepY;
            return (
              <Link
                key={f.key}
                to={`/projects/${f.projectId}`}
                className="spiral-card group absolute left-0 top-0 block [transform-style:preserve-3d]"
                style={{
                  width: geo.w,
                  height: geo.h,
                  transform: `translate(-50%, -50%) rotateY(${angle}deg) translateZ(${geo.R.toFixed(1)}px) translateY(${fy.toFixed(1)}px)`,
                  ['--glow' as string]: f.glow,
                }}
                aria-label={f.title}
              >
                {/* two faces, so the cards on the far side of the spiral read the right way round */}
                <CardFace f={f} i={i} />
                <CardFace f={f} i={i} back />
              </Link>
            );
          })}
        </motion.div>
        </div>

        {/* a glass orb over the spiral's axis: real backdrop blur, so the frames turning behind it are frosted.
            It lives outside the 3D scene on purpose: a backdrop filter inside preserve-3d is too heavy to composite. */}
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center" aria-hidden>
          <motion.div style={{ scale: titleScale }} className="glass-orb relative flex h-44 w-44 flex-col items-center justify-center rounded-full sm:h-56 sm:w-56">
            <span className="relative font-display text-6xl font-bold leading-none tracking-[-0.05em] text-ink sm:text-7xl">{String(n).padStart(2, '0')}</span>
            <em className="glass-gradient-text relative mt-1 text-2xl sm:text-3xl">frames</em>
          </motion.div>
        </div>

      </div>
      </div>
    </section>
  );
}
