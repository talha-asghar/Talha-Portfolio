import { Github, Linkedin, Mail, ArrowUp, ArrowUpRight } from 'lucide-react';
import AsciiField from './effects/AsciiField';

const NAV_LINKS = [
  { label: 'About', href: '/#about' },
  { label: 'Skills', href: '/#skills' },
  { label: 'Services', href: '/#services' },
  { label: 'Projects', href: '/#projects' },
  { label: 'Contact', href: '/#contact' },
];

const SOCIAL = [
  { href: 'https://github.com/talha-asghar', icon: Github, label: 'GitHub' },
  { href: 'https://linkedin.com/in/talha-asghar-996b79245', icon: Linkedin, label: 'LinkedIn' },
  { href: 'mailto:ta449011@gmail.com', icon: Mail, label: 'Email' },
];

const EMAIL = 'ta449011@gmail.com';

function MarqueeLine() {
  const item = (
    <span className="flex shrink-0 items-center gap-8 pr-8">
      I don't just write code <span className="text-white/40">—</span> I <em>ship products</em>
      <span className="inline-block h-4 w-4 rounded-full bg-orchid-500 sm:h-5 sm:w-5" />
    </span>
  );
  return (
    <div className="overflow-hidden border-b border-white/10 py-6 sm:py-8" aria-hidden>
      <div className="flex w-max animate-marquee font-display text-4xl font-semibold tracking-[-0.04em] sm:text-6xl md:text-7xl">
        {item}{item}{item}{item}
      </div>
    </div>
  );
}

export default function Footer() {
  return (
    <footer className="px-3 pb-3 pt-6 sm:px-5 sm:pb-5">
      <div className="mx-auto max-w-[1400px] overflow-hidden rounded-[2rem] bg-ink text-white md:rounded-[2.5rem]">
        <MarqueeLine />

        <div className="h-[150px] border-b border-white/10 sm:h-[210px] md:h-[260px]">
          <AsciiField text="TALHA ASGHAR" />
        </div>

        <div className="grid gap-12 px-6 py-12 sm:px-10 md:grid-cols-[1.4fr_1fr_1fr] md:px-14 md:py-16">
          <div>
            <p className="font-display text-3xl font-semibold leading-tight tracking-[-0.03em] sm:text-4xl">
              Let's build your <em>next product</em>
            </p>
            <a href={`mailto:${EMAIL}`} className="group mt-6 inline-flex items-center gap-3 break-all text-lg text-white/80 hover:text-white sm:text-xl">
              {EMAIL}
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-ink transition-transform group-hover:rotate-45">
                <ArrowUpRight className="h-4 w-4" />
              </span>
            </a>
          </div>

          <div>
            <h4 className="font-mono text-[11px] uppercase tracking-[0.12em] text-white/50">Navigation</h4>
            <ul className="mt-4 space-y-2.5">
              {NAV_LINKS.map((l) => (
                <li key={l.href}>
                  <a href={l.href} className="text-white/80 transition-colors hover:text-white">{l.label}</a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-mono text-[11px] uppercase tracking-[0.12em] text-white/50">Contact</h4>
            <ul className="mt-4 space-y-2.5 text-white/80">
              <li><a href="https://wa.me/923089460061" target="_blank" rel="noopener noreferrer" className="hover:text-white">WhatsApp: 03089460061</a></li>
              <li>Pakistan, remote</li>
            </ul>
            <div className="mt-6 flex gap-2">
              {SOCIAL.map(({ href, icon: Icon, label }) => (
                <a key={label} href={href} target={href.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer" aria-label={label}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white hover:text-ink">
                  <Icon className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col items-start justify-between gap-4 border-t border-white/10 px-6 py-6 sm:flex-row sm:items-center sm:px-10 md:px-14">
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-white/50">&copy; {new Date().getFullYear()} Talha Asghar. All rights reserved.</p>
          <a href="/#hero" className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-ink transition-transform hover:-translate-y-0.5">
            Back to top <ArrowUp className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </footer>
  );
}
