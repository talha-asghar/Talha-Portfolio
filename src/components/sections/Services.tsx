import { motion } from 'framer-motion';
import {
  BrainCircuit, Code2, Smartphone, Workflow, Sparkles, Cloud, Database,
  Cpu, Bot, Layers, Zap, Globe, ArrowRight, ArrowUpRight, type LucideIcon,
} from 'lucide-react';
import { usePortfolio } from '../../context/PortfolioContext';

const ICONS: Record<string, LucideIcon> = {
  BrainCircuit, Code2, Smartphone, Workflow, Sparkles, Cloud, Database,
  Cpu, Bot, Layers, Zap, Globe,
};

export const ICON_NAMES = Object.keys(ICONS);

export function resolveIcon(name: string): LucideIcon {
  return ICONS[name] ?? Sparkles;
}

export default function Services() {
  const { services } = usePortfolio();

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
            <span className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-white/60">+ Services (03)</span>
            <h2 className="mt-5 font-display text-[2.4rem] font-bold leading-[1.02] tracking-[-0.035em] sm:text-5xl md:text-6xl">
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

          <ul className="border-t border-white/15">
            {services.map((s, i) => {
              const Icon = resolveIcon(s.icon);
              return (
                <motion.li
                  key={s.id}
                  initial={{ opacity: 0, x: 30 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, margin: '-40px' }}
                  transition={{ duration: 0.7, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] }}
                  className="group border-b border-white/15"
                >
                  <div className="flex items-start gap-4 py-6 sm:gap-6 sm:py-7">
                    <span className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/20 text-white/80 transition-colors duration-300 group-hover:border-white group-hover:bg-white group-hover:text-ink">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display text-2xl font-semibold tracking-[-0.03em] transition-transform duration-500 group-hover:translate-x-1 sm:text-3xl md:text-4xl">
                        {s.title}
                        <sup className="ml-1.5 font-mono text-[11px] font-medium tracking-normal text-white/50">{String(i + 1).padStart(2, '0')}</sup>
                      </h3>
                      <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/60 md:grid md:grid-rows-[0fr] md:opacity-0 md:transition-all md:duration-500 md:group-hover:grid-rows-[1fr] md:group-hover:opacity-100">
                        <span className="overflow-hidden">{s.description}</span>
                      </p>
                    </div>
                    <ArrowUpRight className="mt-2 hidden h-6 w-6 shrink-0 text-white/40 transition-all duration-300 group-hover:rotate-45 group-hover:text-white sm:block" />
                  </div>
                </motion.li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
