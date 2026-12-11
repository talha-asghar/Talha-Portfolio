import { useEffect, useRef } from 'react';
import { animate, motion, useInView } from 'framer-motion';
import { ArrowRight, ArrowUpRight, GraduationCap, MapPin } from 'lucide-react';
import { SectionLabel } from '../Section';
import { usePortfolio } from '../../context/PortfolioContext';
import ParticlePortrait from '../effects/ParticlePortrait';

const PROFILE = '/assets/images/profile/IMG_20230617_112838_124751.jpg';

const FOCUS = ['Agentic AI', 'RAG pipelines', 'MCP servers', 'Next.js', 'React Native', 'Healthcare / FHIR'];

const EXPERIENCE = [
  'Scalable web and mobile apps with React, Next.js and React Native.',
  'RAG workflows and MCP servers that connect LLMs to custom data.',
  'Agentic AI models that automate complex, multi-step workflows.',
];

const JOURNEY = [
  { year: '2019', title: 'Started at COMSATS', text: 'BS Software Engineering, Islamabad.' },
  { year: '2023', title: 'Graduated', text: 'Shipped my first production apps for clients.' },
  { year: 'Jul 2023', title: 'Joined f3 technologies', text: 'Full-stack and AI developer on enterprise products.' },
  { year: 'Now', title: 'Building with AI', text: 'Agents, RAG and MCP across web and mobile.' },
];

const ease = [0.22, 1, 0.36, 1] as const;
const inView = (delay = 0) => ({
  initial: { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-60px' },
  transition: { duration: 0.75, ease, delay },
});

/** Counts up from 0 to `to` the first time it scrolls into view. */
function Counter({ to, suffix = '' }: { to: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true, margin: '-40px' });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!seen) { el.textContent = `0${suffix}`; return; }
    const controls = animate(0, to, {
      duration: 1.4,
      ease,
      onUpdate: (v) => { el.textContent = `${Math.round(v)}${suffix}`; },
    });
    return () => controls.stop();
  }, [seen, to, suffix]);
  return <span ref={ref}>0{suffix}</span>;
}

function Stat({ to, suffix, label, cls, sub, delay }: { to: number; suffix?: string; label: string; cls: string; sub: string; delay: number }) {
  return (
    <motion.div {...inView(delay)} className={`flex min-h-[170px] flex-col justify-between rounded-[1.5rem] p-5 sm:min-h-[200px] sm:p-6 ${cls}`}>
      <span className={`font-mono text-[10px] uppercase tracking-[0.14em] ${sub}`}>{label}</span>
      <span className="font-display text-[3.4rem] font-black leading-none tracking-[-0.05em] sm:text-7xl">
        <Counter to={to} suffix={suffix} />
      </span>
    </motion.div>
  );
}

export default function About() {
  const { projects } = usePortfolio();

  return (
    <section id="about" className="relative scroll-mt-24 px-4 py-20 sm:px-6 md:py-28">
      <div className="mx-auto max-w-6xl">
        {/* statement + bio */}
        <div className="grid gap-10 lg:grid-cols-[1.35fr_1fr] lg:items-end lg:gap-16">
          <motion.div {...inView()}>
            <SectionLabel index="01">About me</SectionLabel>
            <h2 className="mt-6 text-balance font-display text-[2.2rem] font-bold leading-[1.04] tracking-[-0.04em] text-ink sm:text-5xl md:text-[3.6rem]">
              <span className="text-ink/35">I don't just write code.</span> I build <em>intelligent</em> products that <em>scale</em>.
            </h2>
          </motion.div>
          <motion.div {...inView(0.1)}>
            <p className="text-[17px] leading-relaxed text-ink-soft">
              Full-Stack &amp; AI Developer at <strong className="font-semibold text-ink">f3 technologies</strong>. I bridge modern
              frontend craft with AI integrations, from the first sketch to production.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
              <a href="#contact" className="link-arrow">Let's chat <span className="dot"><ArrowRight className="h-4 w-4" /></span></a>
              <span className="flex items-center gap-1.5 text-sm text-muted"><MapPin className="h-4 w-4" /> Pakistan · remote</span>
            </div>
          </motion.div>
        </div>

        {/* bento */}
        <div className="mt-14 grid grid-cols-2 gap-3 sm:gap-4 md:mt-20 lg:grid-cols-4">
          <motion.article {...inView()} className="relative col-span-2 flex flex-col overflow-hidden rounded-[1.75rem] bg-ink p-6 text-white sm:p-8 lg:row-span-2">
            <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-orchid-500/25 blur-3xl" />
            <div className="relative flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-white/80">
                <span className="relative flex h-2 w-2"><span className="absolute inset-0 animate-ping rounded-full bg-emerald-400 opacity-75" /><span className="relative h-2 w-2 rounded-full bg-emerald-400" /></span>
                Currently
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/50">Jul 2023 to now</span>
            </div>
            <h3 className="relative mt-10 font-display text-3xl font-bold leading-[1.05] tracking-[-0.035em] sm:text-[2.6rem]">
              Full-Stack &amp; AI Developer <span className="text-white/40">at f3 technologies</span>
            </h3>
            <ul className="relative mt-8 space-y-3">
              {EXPERIENCE.map((p, i) => (
                <li key={p} className="flex gap-4 border-t border-white/10 pt-3 text-sm leading-relaxed text-white/70">
                  <span className="font-mono text-[11px] text-white/40">{String(i + 1).padStart(2, '0')}</span> {p}
                </li>
              ))}
            </ul>
            <div className="relative mt-auto flex flex-wrap gap-2 pt-8">
              {FOCUS.map((f) => (
                <span key={f} className="rounded-full border border-white/15 px-3 py-1.5 text-xs text-white/80 transition-colors hover:border-white hover:bg-white hover:text-ink">{f}</span>
              ))}
            </div>
          </motion.article>

          <Stat to={4} suffix="+" label="Years building" cls="bg-orchid-500 text-white" sub="text-white/75" delay={0.05} />
          <Stat to={projects.length || 16} label="Projects shipped" cls="bg-sun text-ink" sub="text-ink/60" delay={0.1} />
          <Stat to={7} label="Countries reached" cls="bg-white text-ink shadow-glass" sub="text-muted" delay={0.15} />

          <motion.article {...inView(0.2)} className="group flex min-h-[170px] flex-col justify-between rounded-[1.5rem] bg-sky p-5 text-ink sm:min-h-[200px] sm:p-6">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink/60">Education</span>
              <GraduationCap className="h-5 w-5 transition-transform duration-300 group-hover:-rotate-12" />
            </div>
            <div>
              <p className="font-display text-xl font-bold leading-tight tracking-[-0.03em] sm:text-2xl">BS Software Engineering</p>
              <p className="mt-1 text-xs text-ink/65 sm:text-sm">COMSATS Islamabad · 2019 to 2023</p>
            </div>
          </motion.article>
        </div>

        {/* particle portrait + journey */}
        <div className="mt-3 grid gap-3 sm:mt-4 sm:gap-4 lg:grid-cols-[0.75fr_1.6fr]">
        <motion.div {...inView()} className="relative flex min-h-[380px] flex-col overflow-hidden rounded-[1.75rem] bg-white shadow-glass">
          <div className="flex items-center justify-between px-6 pt-6">
            <span className="label">Particle portrait</span>
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">hover me</span>
          </div>
          <div className="relative min-h-[320px] flex-1">
            <ParticlePortrait src={PROFILE} className="absolute inset-0" />
          </div>
        </motion.div>
        <motion.div {...inView(0.05)} className="rounded-[1.75rem] bg-white p-6 shadow-glass sm:p-8">
          <div className="flex items-center justify-between">
            <span className="label">My journey</span>
            <ArrowUpRight className="h-5 w-5 text-muted" />
          </div>
          <ol className="relative mt-8 grid gap-7 md:grid-cols-2 md:gap-x-6 md:gap-y-10">
            <span className="absolute bottom-2 left-[5px] top-2 w-px bg-line md:hidden" aria-hidden />
            {JOURNEY.map((j, i) => (
              <motion.li key={j.title} {...inView(i * 0.08)} className="relative pl-7 md:border-t md:border-line md:pl-0 md:pt-8">
                <span className={`absolute left-0 top-1 h-[11px] w-[11px] rounded-full border-2 border-white md:top-0 ${i === JOURNEY.length - 1 ? 'bg-orchid-500 ring-4 ring-orchid-500/20' : 'bg-ink'}`} />
                <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">{j.year}</span>
                <p className="mt-1.5 font-display text-lg font-bold tracking-[-0.02em] text-ink">{j.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted">{j.text}</p>
              </motion.li>
            ))}
          </ol>
        </motion.div>
        </div>
      </div>
    </section>
  );
}
