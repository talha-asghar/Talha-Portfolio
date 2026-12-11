import { motion } from 'framer-motion';
import type { ReactNode } from 'react';

interface SectionProps {
  id: string;
  index: string;
  /** Wrap words in <em> to set them in italic serif. */
  title: ReactNode;
  subtitle?: string;
  children: ReactNode;
  align?: 'left' | 'center';
}

/** The one section eyebrow used across the site: (+) Name (NN). */
export function SectionLabel({ children, index, tone = 'dark' }: { children: ReactNode; index?: string; tone?: 'dark' | 'light' }) {
  const light = tone === 'light';
  return (
    <span className={`label inline-flex items-center gap-2 ${light ? '!text-white' : '!text-ink'}`}>
      <span className={`flex h-4 w-4 items-center justify-center rounded-full border text-[10px] leading-none ${light ? 'border-white' : 'border-ink'}`}>+</span>
      {children}
      {index && <span className={light ? 'text-white/50' : 'text-muted'}>({index})</span>}
    </span>
  );
}

/** Shared section title style, so every heading on the page has the same size, weight and rhythm. */
export const SECTION_TITLE = 'text-balance font-display text-[2.4rem] font-bold leading-[1.02] tracking-[-0.035em] sm:text-5xl md:text-6xl';

export default function Section({ id, index, title, subtitle, children, align = 'left' }: SectionProps) {
  const centered = align === 'center';
  return (
    <section id={id} className="relative scroll-mt-24 px-4 py-20 sm:px-6 md:py-28">
      <div className="mx-auto max-w-6xl">
        <motion.header
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className={`mb-12 md:mb-16 ${centered ? 'mx-auto max-w-3xl text-center' : 'grid gap-5 md:grid-cols-[1fr_auto] md:items-end'}`}
        >
          <div>
            <SectionLabel index={index}>{id}</SectionLabel>
            <h2 className={`mt-5 text-ink ${SECTION_TITLE}`}>
              {title}
            </h2>
          </div>
          {subtitle && (
            <p className={`text-muted leading-relaxed ${centered ? 'mx-auto mt-5 max-w-xl' : 'max-w-sm md:text-right'}`}>{subtitle}</p>
          )}
        </motion.header>
        {children}
      </div>
    </section>
  );
}
