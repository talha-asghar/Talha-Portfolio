import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { FoldModeButton } from './fold/FoldMode';
import { ArrowRight, Download, Lock, Mail, Menu, Phone, X, ArrowUpRight } from 'lucide-react';

const LINKS = [
  { label: 'About', href: '/#about' },
  { label: 'Skills', href: '/#skills' },
  { label: 'Services', href: '/#services' },
  { label: 'Projects', href: '/#projects' },
  { label: 'Gallery', href: '/#gallery' },
  { label: 'Contact', href: '/#contact' },
];

const RESUME = '/assets/images/Talha_Asghar_FullStack_resume.pdf';
const PHONE = '03089460061';
const EMAIL = 'ta449011@gmail.com';

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', onKey); };
  }, [open]);

  return (
    <motion.header
      initial={{ y: -40, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: 0.05 }}
      className="fixed inset-x-0 top-0 z-50 px-3 sm:px-5"
    >
      {/* utility bar */}
      <div className={`mx-auto hidden max-w-[1400px] items-center justify-between overflow-hidden px-6 text-xs font-medium text-ink-soft transition-all duration-500 lg:flex ${
        scrolled ? 'h-0 opacity-0' : 'h-9 opacity-100'
      }`}>
        <div className="flex items-center divide-x divide-line">
          <a href={`https://wa.me/92${PHONE.slice(1)}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 pr-5 hover:text-ink">
            <Phone className="h-3.5 w-3.5" /> WhatsApp : {PHONE}
          </a>
          <a href={`mailto:${EMAIL}`} className="flex items-center gap-2 pl-5 hover:text-ink">
            <Mail className="h-3.5 w-3.5" /> {EMAIL}
          </a>
        </div>
        <div className="flex items-center gap-6">
          <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Available for work</span>
          <a href="https://github.com/talha-asghar" target="_blank" rel="noopener noreferrer" className="hover:text-ink">GitHub</a>
          <a href="https://linkedin.com/in/talha-asghar-996b79245" target="_blank" rel="noopener noreferrer" className="hover:text-ink">LinkedIn</a>
          <Link to="/admin" className="flex h-7 w-7 items-center justify-center rounded-md bg-ink/5 hover:bg-ink hover:text-white" aria-label="Admin">
            <Lock className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* main bar */}
      <div className={`mx-auto flex max-w-[1400px] items-center justify-between gap-3 glass-nav rounded-2xl py-2.5 pl-4 pr-2.5 transition-all duration-500 sm:rounded-[1.4rem] sm:pl-6 ${
        scrolled ? 'mt-3 is-scrolled' : 'mt-3 lg:mt-0'
      }`}>
        <a href="/#hero" className="flex min-w-0 flex-col leading-none">
          <span className="whitespace-nowrap font-display text-lg font-black tracking-[-0.03em] text-ink sm:text-[1.35rem]">TALHA ASGHAR</span>
          <span className="mt-1 hidden whitespace-nowrap font-mono text-[9px] font-medium uppercase tracking-[0.14em] text-muted sm:block">Full-stack & AI developer</span>
        </a>

        <nav className="hidden items-center lg:flex" aria-label="Primary">
          <a href="/#projects" className="flex items-center gap-2.5 px-4 py-2 text-[15px] font-medium text-ink">
            Projects <span className="flex h-6 w-6 items-center justify-center rounded-full bg-ink text-white"><ArrowRight className="h-3.5 w-3.5" /></span>
          </a>
          <span className="mx-1 h-7 w-px xl:mx-3 bg-line" />
          {LINKS.filter((l) => l.label !== 'Projects').map((l) => (
            <a key={l.href} href={l.href} className="rounded-full px-2.5 py-2 text-[15px] xl:px-4 font-medium text-ink-soft transition-colors hover:text-ink">
              {l.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <button onClick={() => setOpen(true)} className="flex items-center gap-2.5 rounded-full px-3 py-2 text-[15px] font-medium text-ink hover:bg-ink/5 lg:hidden" aria-label="Open menu" aria-expanded={open}>
            <Menu className="h-5 w-5" /> <span className="hidden sm:inline">Menu</span>
          </button>
          <FoldModeButton />
          <a href="/#contact" className="btn-primary hidden whitespace-nowrap !py-3 sm:inline-flex">Hire me</a>
          <a href={RESUME} download="Talha_Asghar_FullStack_resume.pdf" className="icon-btn-dark !h-10 !w-10 max-[359px]:!hidden sm:!h-12 sm:!w-12" aria-label="Download resume" title="Download resume">
            <Download className="h-4 w-4" />
          </a>
        </div>
      </div>

      {/* menu overlay */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] bg-ink/30 backdrop-blur-sm lg:hidden"
            onClick={() => setOpen(false)}
          >
            <motion.div
              initial={{ y: -24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -24, opacity: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="mx-3 mt-3 rounded-[1.6rem] bg-white p-5 shadow-glass-hover sm:mx-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <span className="font-display text-lg font-black tracking-[-0.03em]">TALHA ASGHAR</span>
                <button onClick={() => setOpen(false)} className="icon-btn" aria-label="Close menu"><X className="h-4 w-4" /></button>
              </div>
              <nav className="mt-6 flex flex-col" aria-label="Mobile">
                {LINKS.map((l, i) => (
                  <motion.a
                    key={l.href}
                    href={l.href}
                    onClick={() => setOpen(false)}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0, transition: { delay: 0.05 + i * 0.04 } }}
                    className="flex items-center justify-between border-b border-line py-4 font-display text-3xl font-bold tracking-[-0.03em] text-ink"
                  >
                    {l.label} <ArrowUpRight className="h-6 w-6 text-muted" />
                  </motion.a>
                ))}
              </nav>
              <div className="mt-6 flex flex-wrap gap-2">
                <a href="/#contact" onClick={() => setOpen(false)} className="btn-primary flex-1">Hire me</a>
                <a href={RESUME} download="Talha_Asghar_FullStack_resume.pdf" className="btn-glass flex-1"><Download className="h-4 w-4" /> Resume</a>
              </div>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
                <a href={`mailto:${EMAIL}`} className="flex items-center gap-2"><Mail className="h-3.5 w-3.5" /> {EMAIL}</a>
                <Link to="/admin" className="flex items-center gap-1.5"><Lock className="h-3.5 w-3.5" /> Admin</Link>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}
