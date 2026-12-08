import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Download } from 'lucide-react';

const PROFILE = '/assets/images/profile/IMG_20230617_112838_124751.jpg';

const RESUME = '/assets/images/Talha_Asghar_FullStack_resume.pdf';

type Tile = { h: string; node: ReactNode };

const block = (cls: string, content?: ReactNode): ReactNode => (
  <div className={`flex h-full w-full flex-col justify-between p-4 ${cls}`}>{content}</div>
);

const NL = '\n';
const mono =(t: string, cls = 'text-muted') => <span className={`font-mono text-[10px] uppercase tracking-[0.14em] ${cls}`}>{t}</span>;

const COLUMNS: { anim: string; tiles: Tile[] }[] = [
  {
    anim: 'animate-marquee-up',
    tiles: [
      { h: 'h-44 md:h-56', node: block('bg-orchid-500 text-white', <>{mono('Stack', 'text-white/70')}<span className="font-display text-3xl font-black leading-none tracking-[-0.04em]">React<br />Next.js</span></>) },
      { h: 'h-52 md:h-60', node: block('bg-ink text-white', <>{mono('index.ts', 'text-white/50')}<pre className="whitespace-pre-wrap font-mono text-[10px] leading-relaxed text-white/80 md:text-[11px]"><span className="text-sun">const</span> talha = {'{'}{NL}  web: <span className="text-sky">true</span>,{NL}  mobile: <span className="text-sky">true</span>,{NL}  ai: <span className="text-orchid-300">'agentic'</span>{NL}{'}'}</pre></>) },
      { h: 'h-40 md:h-48', node: block('bg-white', <>{mono('Experience')}<span className="font-display text-5xl font-black tracking-[-0.04em] text-ink">4+<span className="block font-sans text-xs font-medium tracking-normal text-muted">years shipping</span></span></>) },
      { h: 'h-48 md:h-56', node: block('bg-sky', <>{mono('Platforms', 'text-ink/60')}<span className="font-display text-2xl font-bold leading-tight tracking-[-0.03em] text-ink">Web, iOS<br />&amp; Android</span></>) },
    ],
  },
  {
    anim: 'animate-marquee-down',
    tiles: [
      { h: 'h-32 md:h-40', node: block('bg-sun', <>{mono('Status', 'text-ink/60')}<span className="flex items-center gap-2 font-display text-xl font-bold tracking-[-0.02em] text-ink"><span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-600" />Available</span></>) },
      { h: 'h-64 md:h-80', node: <img src={PROFILE} alt="Talha Asghar" className="!grayscale-0" /> },
      { h: 'h-48 md:h-56', node: block('bg-white', <>{mono('Focus')}<span className="font-display text-2xl font-bold leading-tight tracking-[-0.03em] text-ink">Agentic AI,<br />RAG &amp; MCP</span></>) },
      { h: 'h-40 md:h-48', node: block('bg-ink text-white', <>{mono('Reach', 'text-white/50')}<span className="font-display text-5xl font-black tracking-[-0.04em]">7<span className="block font-sans text-xs font-medium tracking-normal text-white/60">countries</span></span></>) },
      { h: 'h-44 md:h-52', node: block('bg-orchid-100', <>{mono('Healthcare', 'text-ink/60')}<span className="font-display text-2xl font-bold leading-tight tracking-[-0.03em] text-ink">FHIR-ready<br />systems</span></>) },
      { h: 'h-36 md:h-44', node: block('bg-paper', <>{mono('Based in')}<span className="font-display text-2xl font-bold tracking-[-0.03em] text-ink">Pakistan<span className="block font-sans text-xs font-medium tracking-normal text-muted">remote worldwide</span></span></>) },
    ],
  },
  {
    anim: 'animate-marquee-up [animation-duration:52s]',
    tiles: [
      { h: 'h-44 md:h-56', node: block('bg-sky', <>{mono('Backend', 'text-ink/60')}<span className="font-display text-3xl font-black leading-none tracking-[-0.04em] text-ink">Node<br />&amp; APIs</span></>) },
      { h: 'h-40 md:h-48', node: block('bg-white', <>{mono('Projects')}<span className="font-display text-5xl font-black tracking-[-0.04em] text-ink">16</span></>) },
      { h: 'h-52 md:h-60', node: block('bg-orchid-500 text-white', <>{mono('Approach', 'text-white/70')}<span className="font-display text-2xl font-bold leading-tight tracking-[-0.03em]">Design.<br />Build.<br />Ship.</span></>) },
      { h: 'h-44 md:h-52', node: block('bg-ink text-white', <>{mono('Degree', 'text-white/50')}<span className="font-display text-2xl font-bold leading-tight tracking-[-0.03em]">BS Software<br />Engineering</span></>) },
    ],
  },
];

const ease = [0.22, 1, 0.36, 1] as const;
const rise = {
  initial: { opacity: 0, y: 28 },
  animate: (i: number) => ({ opacity: 1, y: 0, transition: { duration: 0.8, ease, delay: 0.15 + i * 0.08 } }),
};

function TileWall() {
  return (
    <div className="relative grid h-full grid-cols-3 gap-2.5 overflow-hidden sm:gap-3 [mask-image:linear-gradient(180deg,transparent,black_8%,black_88%,transparent)]">
      {COLUMNS.map((col, c) => (
        <div key={c} className={`${c === 1 ? 'pt-10' : ''}`}>
          <div className={`flex flex-col gap-2.5 sm:gap-3 ${col.anim}`}>
            {[...col.tiles, ...col.tiles].map((t, i) => (
              <div key={i} className={`tile ${t.h}`} aria-hidden={i >= col.tiles.length}>{t.node}</div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Hero() {
  return (
    <section id="hero" className="relative overflow-hidden px-4 pb-14 pt-28 sm:px-6 lg:min-h-screen lg:pb-0 lg:pt-0">
      <div className="mx-auto grid max-w-[1400px] gap-10 lg:h-screen lg:min-h-[720px] lg:grid-cols-[1fr_1.05fr] lg:gap-14">
        <div className="flex flex-col justify-center lg:pb-10 lg:pt-32">
          <motion.div custom={0} variants={rise} initial="initial" animate="animate" className="flex w-fit items-center rounded-full bg-white p-1 pr-4 text-sm shadow-glass">
            <span className="rounded-full bg-tag px-3 py-1 font-medium text-ink">developer</span>
            <span className="ml-3 text-muted">Open to new work</span>
          </motion.div>

          <motion.h1 custom={1} variants={rise} initial="initial" animate="animate"
            className="mt-7 font-display text-[clamp(2.7rem,7.4vw,5.9rem)] font-black uppercase leading-[0.9] tracking-[-0.045em] text-ink">
            I build smart products for web &amp; mobile
          </motion.h1>

          <motion.p custom={2} variants={rise} initial="initial" animate="animate" className="mt-7 max-w-md text-[17px] leading-relaxed text-ink-soft">
            Talha Asghar is a Full-Stack &amp; AI Developer at <strong className="font-semibold text-ink">f3 technologies</strong>, building
            React, Next.js and React Native products powered by <strong className="font-semibold text-ink">Agentic AI, RAG and MCP servers</strong>.
          </motion.p>

          <motion.div custom={3} variants={rise} initial="initial" animate="animate" className="mt-9 flex flex-wrap items-center gap-x-8 gap-y-5">
            <div className="flex items-center">
              <a href="#contact" className="btn-primary !px-7 !py-4">Hire me</a>
              <a href={RESUME} download="Talha_Asghar_FullStack_resume.pdf" className="icon-btn-dark -ml-1 h-[52px] w-[52px]" aria-label="Download resume" title="Download resume">
                <Download className="h-4 w-4" />
              </a>
            </div>
            <a href="#projects" className="link-arrow">
              View projects <span className="dot"><ArrowRight className="h-4 w-4" /></span>
            </a>
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, ease, delay: 0.3 }}
          className="relative h-[420px] sm:h-[520px] lg:h-auto"
        >
          <div className="absolute inset-0">
            <TileWall />
          </div>
        </motion.div>
      </div>
    </section>
  );
}
