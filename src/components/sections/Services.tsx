import {
  BrainCircuit, Code2, Smartphone, Workflow, Sparkles, Cloud, Database,
  Cpu, Bot, Layers, Zap, Globe, type LucideIcon,
} from 'lucide-react';
import { usePortfolio } from '../../context/PortfolioContext';
import { SectionLabel } from '../Section';
import { videoPreview } from '../../lib/media';
import JournalBook from '../effects/JournalBook';
import type { Project } from '../../types';

const PROFILE = '/assets/images/profile/IMG_20230617_112838_124751.jpg';

/** Only projects with a video: its light preview clip plays on the page, over its poster. */
function videoOf(p: Project): { id: string; title: string; poster: string; clip: string } | null {
  const v = videoPreview(p.video_url) ?? (p.videos ?? []).map(videoPreview).find(Boolean) ?? null;
  return v ? { id: p.id, title: p.title, poster: v.poster, clip: v.clip } : null;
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
  const take = (match?: RegExp) => {
    const reel = reels.find((r) => !used.has(r.clip) && (!match || match.test(r.title)));
    if (reel) used.add(reel.clip);
    return reel;
  };
  const picks = services.map((s) => PICKS.find(([svc]) => svc.test(s.title))?.[1]);
  // every service gets its best match first, then a second print from what is left
  const mains = picks.map((match) => (match && take(match)) ?? take());
  const entries = services.map((s, i) => {
    const Icon = resolveIcon(s.icon);
    return {
      id: s.id, title: s.title, text: s.description, icon: <Icon className="h-4 w-4" />,
      main: mains[i], also: picks[i] && take(picks[i]),
    };
  });

  if (!entries.length) return null;

  return (
    <section id="services" className="relative" aria-label="Services">
      <JournalBook
        entries={entries}
        words={['What I', <em key="do">do</em>]}
        label={<SectionLabel index="03">Services</SectionLabel>}
        portrait={PROFILE}
        caption="Full-Stack & AI Developer · Pakistan"
      />
    </section>
  );
}
