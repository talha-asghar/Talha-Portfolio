import { motion } from 'framer-motion';
import {
  BrainCircuit, Code2, Smartphone, Workflow, Sparkles, Cloud, Database,
  Cpu, Bot, Layers, Zap, Globe, ArrowRight, type LucideIcon,
} from 'lucide-react';
import { usePortfolio } from '../../context/PortfolioContext';
import { SectionLabel, SECTION_TITLE } from '../Section';
import { videoPreview } from '../../lib/media';
import ImageAccordion from '../effects/ImageAccordion';
import type { Project } from '../../types';

/** Only projects with a video: its light preview clip plays in the open panel, its poster shows in the folded ones. */
function videoOf(p: Project): { title: string; poster: string; clip: string } | null {
  const v = videoPreview(p.video_url) ?? (p.videos ?? []).map(videoPreview).find(Boolean) ?? null;
  return v ? { title: p.title, poster: v.poster, clip: v.clip } : null;
}

/** Which video project best illustrates a service, by keywords; falls back to the next unused one. */
// first match wins, so the more specific "automation" rule comes before the general "AI" one
const PICKS: [RegExp, RegExp][] = [
  [/automation/i, /healthcare|unitbers/i],
  [/\bai\b|rag/i, /synapse|ai studio/i],
  [/web/i, /homevista|krung|mossline|novu|maison|savarra/i],
  [/mobile/i, /blendy|dream cafe|tidewell/i],
];

const ICONS: Record<string, LucideIcon> = {
  BrainCircuit, Code2, Smartphone, Workflow, Sparkles, Cloud, Database,
  Cpu, Bot, Layers, Zap, Globe,
};

export const ICON_NAMES = Object.keys(ICONS);

export function resolveIcon(name: string): LucideIcon {
  return ICONS[name] ?? Sparkles;
}

export default function Services() {
  const { services, projects } = usePortfolio();

  const reels = projects.map(videoOf).filter((v): v is NonNullable<typeof v> => !!v);
  const used = new Set<string>();
  const panels = services.map((s, i) => {
    const pick = PICKS.find(([svc]) => svc.test(s.title));
    let reel = pick ? reels.find((r) => pick[1].test(r.title) && !used.has(r.clip)) : undefined;
    reel ??= reels.find((r) => !used.has(r.clip)) ?? reels[i % Math.max(1, reels.length)];
    if (reel) used.add(reel.clip);
    const Icon = resolveIcon(s.icon);
    return {
      id: s.id, title: s.title, text: s.description,
      image: reel?.poster ?? '/assets/images/technology-mesh.jpg', video: reel?.clip, project: reel?.title,
      icon: <Icon className="h-4 w-4" />,
    };
  });

  return (
    <section id="services" className="relative scroll-mt-24 px-3 py-10 sm:px-5 md:py-16">
      <div className="mx-auto max-w-[1400px] overflow-hidden rounded-[2rem] bg-ink px-5 py-14 text-white sm:px-10 md:rounded-[2.5rem] md:px-14 md:py-20">
        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col"
          >
            <SectionLabel index="03" tone="light">Services</SectionLabel>
            <h2 className={`mt-5 ${SECTION_TITLE}`}>
              What I <em>do</em>
            </h2>
            <div className="mt-8 flex items-end gap-4">
              <div className="flex h-40 w-32 shrink-0 flex-col justify-between rounded-[1.25rem] bg-orchid-500 p-4 sm:h-48 sm:w-40">
                <Sparkles className="h-5 w-5" />
                <div>
                  <span className="block font-display text-5xl font-black leading-none tracking-[-0.04em]">{String(services.length).padStart(2, '0')}</span>
                  <span className="mt-1 block font-mono text-[10px] uppercase tracking-[0.14em] text-white/75">Core services</span>
                </div>
              </div>
              <p className="max-w-xs text-sm leading-relaxed text-white/65">
                Specialised services blending full-stack engineering with AI-driven development, from first sketch to production.
              </p>
            </div>
            <a href="#contact" className="mt-10 inline-flex w-fit items-center gap-3 text-sm font-semibold text-white">
              Start a project
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-ink"><ArrowRight className="h-4 w-4" /></span>
            </a>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          >
            <ImageAccordion panels={panels} />
          </motion.div>
        </div>
      </div>
    </section>
  );
}
