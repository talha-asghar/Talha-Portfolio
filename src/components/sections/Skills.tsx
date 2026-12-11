import { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Atom, Box, Cloud, Code2, Cpu, Database, FileCode, GitBranch, Github, Globe, Layers,
  Layout, Server, Terminal, type LucideIcon,
} from 'lucide-react';
import Section from '../Section';
import { usePortfolio } from '../../context/PortfolioContext';
import type { Skill } from '../../types';
import ExplodedView, { type ExplodedLayer } from '../effects/ExplodedView';

/** Bottom plate first. */
const STACK: ExplodedLayer[] = [
  { name: 'Cloud', detail: 'Azure CI/CD · AWS · Vercel', plate: 'bg-ink text-white border-white/10' },
  { name: 'Data', detail: 'SQL · MongoDB · Supabase · Firebase', plate: 'bg-sky text-ink border-ink/10' },
  { name: 'API', detail: 'Node · Express · Django · REST', plate: 'bg-white text-ink border-line' },
  { name: 'AI agents', detail: 'Agentic AI · RAG · MCP servers', plate: 'bg-orchid-500 text-white border-white/20' },
  { name: 'State', detail: 'Redux Toolkit · TypeScript', plate: 'bg-sun text-ink border-ink/10' },
  { name: 'Interface', detail: 'React · Next.js · React Native', plate: 'bg-white/90 text-ink border-line backdrop-blur' },
];

function getTechIcon(name: string): LucideIcon {
  const n = name.toLowerCase();
  if (n.includes('github')) return Github;
  if (n === 'git') return GitBranch;
  if (n.includes('tailwind') || n.includes('css') || n.includes('html') || n.includes('bootstrap')) return Globe;
  if (n.includes('react') || n.includes('vue') || n.includes('angular')) return Atom;
  if (n.includes('next') || n.includes('nuxt')) return Layout;
  if (n.includes('node') || n.includes('express') || n.includes('nest')) return Server;
  if (n.includes('sql') || n.includes('mongo') || n.includes('database') || n.includes('prisma') || n.includes('supabase') || n.includes('firebase')) return Database;
  if (n.includes('python') || n.includes('java') || n.includes('c++') || n.includes('c#')) return Terminal;
  if (n.includes('ts') || n.includes('typescript') || n.includes('javascript') || n.includes('js')) return FileCode;
  if (n.includes('ai') || n.includes('machine') || n.includes('gpt') || n.includes('rag') || n.includes('agent') || n.includes('mcp')) return Cpu;
  if (n.includes('cloud') || n.includes('aws') || n.includes('azure') || n.includes('gcp')) return Cloud;
  if (n.includes('tailwind') || n.includes('css') || n.includes('html') || n.includes('bootstrap')) return Globe;
  if (n.includes('docker') || n.includes('kubernetes') || n.includes('ci/cd')) return Box;
  if (n.includes('redux') || n.includes('toolkit') || n.includes('state')) return Layers;
  return Code2;
}

/** Colour treatments cycled across category cards, matching the site's colour blocks. */
const THEMES = [
  { card: 'bg-orchid-500 text-white', sub: 'text-white/70', line: 'border-white/15', track: 'bg-white/20', bar: 'bg-white', icon: 'bg-white/15' },
  { card: 'bg-white text-ink shadow-glass', sub: 'text-muted', line: 'border-line', track: 'bg-ink/[0.07]', bar: 'bg-ink', icon: 'bg-page' },
  { card: 'bg-ink text-white', sub: 'text-white/55', line: 'border-white/10', track: 'bg-white/15', bar: 'bg-sun', icon: 'bg-white/10' },
];

const ease = [0.22, 1, 0.36, 1] as const;

function CategoryCard({ name, items, index }: { name: string; items: Skill[]; index: number }) {
  const t = THEMES[index % THEMES.length];
  const avg = Math.round(items.reduce((sum, s) => sum + s.proficiency, 0) / items.length);

  return (
    <motion.article
      initial={{ opacity: 0, y: 32 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.75, ease, delay: index * 0.1 }}
      className={`flex flex-col rounded-[1.75rem] p-6 sm:p-7 ${t.card}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <span className={`font-mono text-[10px] uppercase tracking-[0.14em] ${t.sub}`}>({String(index + 1).padStart(2, '0')}) · avg {avg}%</span>
          <h3 className="mt-3 font-display text-[1.75rem] font-bold leading-[1.05] tracking-[-0.035em] sm:text-3xl">{name}</h3>
        </div>
        <span className="font-display text-5xl font-black leading-none tracking-[-0.05em] opacity-90">{String(items.length).padStart(2, '0')}</span>
      </div>

      <ul className={`mt-7 border-t ${t.line}`}>
        {items.map((s, i) => {
          const Icon = getTechIcon(s.name);
          return (
            <li key={s.id} className={`group border-b py-3 last:border-b-0 ${t.line}`}>
              <div className="flex items-center gap-3">
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110 ${t.icon}`}>
                  <Icon className="h-4 w-4" strokeWidth={1.8} aria-hidden />
                </span>
                <span className="min-w-0 flex-1 truncate text-[15px] font-medium transition-transform duration-300 group-hover:translate-x-1">{s.name}</span>
                <span className={`font-mono text-xs ${t.sub}`}>{s.proficiency}%</span>
              </div>
              <div className={`ml-11 mt-2 h-[3px] overflow-hidden rounded-full ${t.track}`}>
                <motion.div
                  initial={{ width: 0 }}
                  whileInView={{ width: `${s.proficiency}%` }}
                  viewport={{ once: true }}
                  transition={{ duration: 1, ease, delay: 0.2 + i * 0.05 }}
                  className={`h-full rounded-full ${t.bar}`}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </motion.article>
  );
}

function SkillPill({ name }: { name: string }) {
  const Icon = getTechIcon(name);
  return (
    <span className="flex shrink-0 items-center gap-2.5 rounded-full border border-line bg-white px-5 py-3 font-display text-base font-semibold tracking-[-0.01em] text-ink sm:text-lg">
      <Icon className="h-4 w-4 text-orchid-500" strokeWidth={2} aria-hidden /> {name}
    </span>
  );
}

export default function Skills() {
  const { skills } = usePortfolio();

  const groups = useMemo(() => {
    const sorted = [...skills].sort((a, b) => a.sort_order - b.sort_order);
    const map = new Map<string, Skill[]>();
    sorted.forEach((s) => map.set(s.category, [...(map.get(s.category) ?? []), s]));
    return Array.from(map, ([name, items]) => ({ name, items }));
  }, [skills]);

  const avg = skills.length ? Math.round(skills.reduce((sum, s) => sum + s.proficiency, 0) / skills.length) : 0;
  const names = skills.map((s) => s.name);
  const half = Math.ceil(names.length / 2);
  const rows = [names.slice(0, half), names.slice(half)];

  return (
    <Section id="skills" index="02" title={<>Skills &amp; <em>expertise</em></>} subtitle="A focused toolkit across languages, frameworks and AI / cloud platforms.">
      {/* summary */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.7, ease }}
        className="mb-4 grid grid-cols-3 divide-x divide-line rounded-[1.5rem] bg-white shadow-glass"
      >
        {[
          { v: String(skills.length).padStart(2, '0'), l: 'Technologies' },
          { v: `${avg}%`, l: 'Avg. proficiency' },
          { v: String(groups.length).padStart(2, '0'), l: 'Disciplines' },
        ].map((s) => (
          <div key={s.l} className="px-3 py-5 text-center sm:px-6 sm:py-6">
            <p className="font-display text-3xl font-black tracking-[-0.04em] text-ink sm:text-5xl">{s.v}</p>
            <p className="label mt-1 !text-[9px] sm:!text-[11px]">{s.l}</p>
          </div>
        ))}
      </motion.div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 md:[&>*:last-child:nth-child(odd)]:col-span-2 lg:[&>*:last-child:nth-child(odd)]:col-span-1">
        {groups.map((g, i) => (
          <CategoryCard key={g.name} name={g.name} items={g.items} index={i} />
        ))}
      </div>

      <div className="mt-4">
        <ExplodedView layers={STACK} />
      </div>

      {/* moving stack */}
      <div className="-mx-4 mt-14 space-y-3 overflow-hidden sm:mx-0 [mask-image:linear-gradient(90deg,transparent,black_8%,black_92%,transparent)]" aria-hidden>
        {rows.map((row, r) => (
          <div key={r} className={`flex w-max animate-marquee gap-3 ${r === 1 ? '[animation-direction:reverse]' : ''}`}>
            {[...row, ...row].map((n, i) => <SkillPill key={`${n}-${i}`} name={n} />)}
          </div>
        ))}
      </div>
    </Section>
  );
}
