import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowUpRight, Download, Mail, MessageCircle } from 'lucide-react';
import { usePortfolio } from '../../context/PortfolioContext';
import { videoPreview } from '../../lib/media';
import type { Project, Service, Skill } from '../../types';
import Halftone from './Halftone';
import Sheet, { Fit, INKS, type Plate } from './Sheet';

const PROFILE = '/assets/images/profile/IMG_20230617_112838_124751.jpg';
const RESUME = '/assets/images/Talha_Asghar_FullStack_resume.pdf';
const PHONE = '03089460061';
const EMAIL = 'ta449011@gmail.com';
const WHATSAPP = `https://wa.me/92${PHONE.slice(1)}`;

const PLATES: Plate[] = [
  { id: 'hero', label: 'Front', ink: INKS.paper },
  { id: 'about', label: 'About', ink: INKS.cyan },
  { id: 'services', label: 'Services', ink: INKS.pink },
  { id: 'projects', label: 'Projects', ink: INKS.yellow },
  { id: 'skills', label: 'Skills', ink: INKS.green },
  { id: 'gallery', label: 'Pictures', ink: INKS.lilac },
  { id: 'contact', label: 'Classified', ink: INKS.coral },
];
const pageOf = (id: string) => PLATES.findIndex((p) => p.id === id) + 1;

const JOURNEY = [
  { year: '2019', title: 'Started at COMSATS', text: 'BS Software Engineering, Islamabad.' },
  { year: '2023', title: 'Graduated', text: 'Shipped my first production apps for clients.' },
  { year: 'Jul 2023', title: 'Joined f3 technologies', text: 'Full-stack and AI developer on enterprise products.' },
  { year: 'Now', title: 'Building with AI', text: 'Agents, RAG and MCP across web and mobile.' },
];

interface Settings { night: boolean; motion: boolean }

const today = () => new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

/** The still and the light clip that stand for a project, if it has any. */
function mediaOf(p: Project) {
  const v = videoPreview(p.video_url) ?? (p.videos ?? []).map(videoPreview).find(Boolean) ?? null;
  return { still: v?.poster ?? p.images?.[0], clip: v?.clip };
}

/** A printed picture. Pointing at it shows the real thing: the clip, or the photo in colour. */
function Picture({ src, clip, alt, s, ratio, cell, focus }: { src: string; clip?: string; alt: string; s: Settings; ratio: string; cell?: number; focus?: number }) {
  const [live, setLive] = useState(false);
  return (
    <div className="fd-picture" style={{ aspectRatio: ratio }} onPointerEnter={() => setLive(true)} onPointerLeave={() => setLive(false)}>
      <Halftone src={src} alt={alt} cell={cell} focus={focus} {...s} />
      {live && (clip && s.motion
        ? <video src={clip} poster={src} autoPlay muted loop playsInline aria-hidden />
        : <img src={src} alt="" />)}
    </div>
  );
}

function Story({ p, s, ratio = '16 / 10', cell = 4.6, size }: { p: Project; s: Settings; ratio?: string; cell?: number; size?: number }) {
  const { still, clip } = mediaOf(p);
  return (
    <Link to={`/projects/${p.id}`} className="fd-story">
      {still
        ? <Picture src={still} clip={clip} alt={`${p.title}, ${p.category}`} s={s} ratio={ratio} cell={cell} focus={0} />
        : <div className="fd-picture fd-block flex items-center justify-center" style={{ aspectRatio: ratio }}><span className="fd-tag">No photograph yet</span></div>}
      <h3 style={size ? { fontSize: `min(${size}px, 13vw)` } : undefined}>{p.title}</h3>
      <p><span className="fd-lede">{[p.category, p.year].filter(Boolean).join(', ')}.</span> {p.description}</p>
      <span className="fd-more">Full story</span>
    </Link>
  );
}

/* ------------------------------------------------ front page ------------------------------------------------ */

const WORDS: ((t: string) => ReactNode)[] = [
  (t) => <span className="fd-word fd-block">{t}</span>,
  (t) => <span className="fd-word" style={{ border: '2px solid var(--fd-ink)' }}>{t}</span>,
  (t) => <span className="fd-word" style={{ borderBlock: `7px solid ${INKS.yellow}`, paddingInline: 0 }}>{t}</span>,
  (t) => <span className="fd-word" style={{ background: INKS.pink, color: '#222426' }}>{t}</span>,
];
/** The word a service is known by, for its label; its full name is the headline. */
function shortName(s: Service) {
  const rule: [RegExp, string][] = [[/automation/i, 'Automation'], [/rag/i, 'RAG'], [/mobile/i, 'Mobile'], [/web/i, 'Web'], [/cloud/i, 'Cloud']];
  return rule.find(([r]) => r.test(s.title))?.[1] ?? s.title.split(' ')[0];
}
const SERVICE_ART: [RegExp, RegExp][] = [
  [/automation/i, /unitbers/i], [/\bai\b|rag/i, /ai studio|synapse/i], [/mobile/i, /blendy/i], [/web/i, /krung|homevista/i],
];

function Coupon() {
  const [form, setForm] = useState({ name: '', message: '' });
  // opens the visitor's own mail program with the letter written out
  const send = (e: FormEvent) => {
    e.preventDefault();
    window.location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(`Project enquiry from ${form.name}`)}&body=${encodeURIComponent(`${form.message}\n\n${form.name}`)}`;
  };
  return (
    <form className="fd-coupon" onSubmit={send}>
      <label>Your name<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Name" autoComplete="name" /></label>
      <label>Your project<textarea required rows={3} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="What are you working on?" /></label>
      <button type="submit" className="fd-button"><Mail size={16} /> Write the email</button>
      <p className="fd-caption">Opens your mail app with this letter ready to send.</p>
    </form>
  );
}

export function FrontPage() {
  const { projects, services, skills } = usePortfolio();
  useEffect(() => { document.title = 'Talha Asghar — Frontend & AI Developer'; }, []);

  const groups = useMemo(() => {
    const map = new Map<string, Skill[]>();
    [...skills].sort((a, b) => a.sort_order - b.sort_order).forEach((k) => map.set(k.category, [...(map.get(k.category) ?? []), k]));
    return Array.from(map);
  }, [skills]);
  // screenshots that no story above already shows
  const pictures = useMemo(() => {
    const piles = projects.map((p) => (p.images ?? []).slice(p.video_url ? 0 : 1).map((src) => ({ src, p })));
    // one from each project in turn
    return Array.from({ length: Math.max(0, ...piles.map((x) => x.length)) }, (_, i) => piles.flatMap((x) => x[i] ?? [])).flat().slice(0, 7); // a wide one and six squares fill two rows
  }, [projects]);

  // stories with a picture lead the page
  const ranked = [...projects].sort((a, b) => Number(!mediaOf(a).still) - Number(!mediaOf(b).still));
  const lead = ranked.slice(0, 1), second = ranked.slice(1, 3), rest = ranked.slice(3);

  const above = (s: Settings) => (
    <>
      <header className="fd-masthead" id="hero">
        <div className="fd-ear"><strong>Status</strong><b>Open</b>Taking on web, mobile<br />and AI projects.</div>
        <span className="fd-name">Talha Asghar</span>
        <div className="fd-ear"><strong>Edition</strong><b>No.{projects.length}</b>One for every project.<br />Free. Unfold to read.</div>
      </header>
      <div className="fd-dateline"><span>{today()}</span><b>Full-Stack &amp; AI Developer</b><span>Pakistan, remote or on-site</span></div>

      <h1 className="mt-5" aria-label="I build intelligent products that scale">
        <span className="hidden sm:block">
          <Fit>I build intelligent</Fit>
          <Fit className="fd-block mt-2">products that scale</Fit>
        </span>
        <span className="block sm:hidden">
          <Fit>I build</Fit>
          <Fit>intelligent</Fit>
          <Fit className="fd-block mt-2">products</Fit>
          <Fit className="fd-block">that scale</Fit>
        </span>
      </h1>
      <p className="fd-deck">I don't just write code. I take products from the first sketch to production.</p>

      <div className="mt-6 grid gap-7 pb-5 lg:grid-cols-[2.1fr_1fr]">
        <figure>
          <div className="fd-picture" style={{ aspectRatio: '16 / 9.2' }}>
            <Halftone src={PROFILE} alt="Portrait of Talha Asghar" cell={6.4} spot={INKS.yellow} rest={[0.84, 0.42, 0.52]} focus={0.2} {...s} />
          </div>
          <figcaption className="fd-caption">The developer, in dots. Move the sun with your pointer or finger.</figcaption>
        </figure>
        <div className="flex flex-col gap-6">
          <div>
            <span className="fd-word fd-block !mt-0 !text-[52px]">AI <span className="fd-tag"><i style={{ background: INKS.cyan }} />Page {pageOf('about')}</span></span>
            <h2 className="mt-4 text-[40px]">Developer puts agents to work at f3</h2>
            <p className="mt-3"><span className="fd-lede">Pakistan.</span> Talha Asghar is a full-stack and AI developer at f3 technologies. The work joins modern frontend craft to RAG workflows, MCP servers and agents that automate long, multi-step jobs.</p>
            <a href="#about" className="fd-more mt-2 inline-block">Continued on page {pageOf('about')}</a>
          </div>
          <div className="fd-box mt-auto">
            <header>Index</header>
            <div className="fd-index grid grid-cols-2 gap-x-6">
              {PLATES.map((p, i) => <a key={p.id} href={`#${p.id}`}>{p.label}<b>{i + 1}</b></a>)}
            </div>
          </div>
        </div>
      </div>
      <div className="fd-fold"><span>FOLD</span></div>
    </>
  );

  const below = (s: Settings) => (
    <>
      <section id="about" className="pt-8">
        <div className="fd-tag"><i style={{ background: INKS.cyan }} />From above the fold · About</div>
        <div className="fd-cols mt-5 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1.1fr]">
          <p><span className="fd-lede">The work.</span> Scalable web and mobile apps with React, Next.js and React Native. RAG workflows and MCP servers that connect LLMs to custom data. Agentic AI models that automate complex, multi-step workflows.</p>
          <p><span className="fd-lede">The desk.</span> Full-stack and AI developer at f3 technologies since July 2023, on enterprise products. Healthcare and FHIR are part of the beat, along with Next.js, React Native and agents.</p>
          <p><span className="fd-lede">The training.</span> BS Software Engineering, COMSATS Islamabad, 2019 to 2023. The first production apps for clients shipped in the final year.<br /><a href={RESUME} download="Talha_Asghar_FullStack_resume.pdf" className="fd-more">Take the full résumé</a></p>
          <div>
            <div className="fd-box"><header>The story so far</header>
              <ol className="!py-2">
                {JOURNEY.map((j) => <li key={j.title} className="px-3.5 py-1.5 text-[15px] leading-snug"><span className="fd-lede">{j.year}.</span> {j.title}. <span style={{ color: 'var(--fd-soft)' }}>{j.text}</span></li>)}
              </ol>
            </div>
          </div>
        </div>
        <div className="fd-stats">
          <div><b>4+</b><small>Years building</small></div>
          <div><b>{projects.length}</b><small>Projects shipped</small></div>
          <div><b>7</b><small>Countries reached</small></div>
          <div><b>{skills.length}</b><small>Technologies in use</small></div>
        </div>
      </section>

      <section id="services">
        <header className="fd-section !mt-10"><h2>What I do</h2><p>Services, from the first prompt to the app store.</p></header>
        <div className={`fd-cols gap-y-8 sm:grid-cols-2 ${services.length > 3 ? 'lg:grid-cols-4' : services.length === 3 ? 'lg:grid-cols-3' : ''}`}>
          {services.map((v, i) => {
            const match = SERVICE_ART.find(([r]) => r.test(v.title))?.[1];
            const art = projects.find((p) => match?.test(p.title) && mediaOf(p).still) ?? projects.filter((p) => mediaOf(p).still)[i];
            const m = art && mediaOf(art);
            return (
              <article key={v.id}>
                {m?.still && <Picture src={m.still} clip={m.clip} alt={art.title} s={s} ratio="16 / 8" cell={4.4} focus={0} />}
                {WORDS[i % WORDS.length](shortName(v))}
                <h3 className="mb-2 mt-4 text-[30px]">{v.title}</h3>
                <p className="text-[15.5px]">{v.description}</p>
                <a href="#contact" className="fd-more mt-1 inline-block">Start a project</a>
              </article>
            );
          })}
        </div>
      </section>

      <section id="projects">
        <header className="fd-section"><h2>The projects</h2><p>{projects.length} stories from the workbench. Point at or touch a picture to see it run.</p></header>
        <div className="grid gap-8 lg:grid-cols-[1.9fr_1fr]">
          {lead.map((p) => <Story key={p.id} p={p} s={s} ratio="16 / 9" cell={5.6} size={76} />)}
          <div className="grid gap-7 sm:grid-cols-2 lg:flex lg:flex-col lg:border-l lg:pl-8" style={{ borderColor: 'var(--fd-rule)' }}>
            {second.map((p) => <Story key={p.id} p={p} s={s} ratio="16 / 7" />)}
          </div>
        </div>
        {Array.from({ length: Math.ceil(rest.length / 4) }, (_, r) => (
          <div key={r} className="fd-row fd-cols sm:grid-cols-2 lg:grid-cols-4">
            {rest.slice(r * 4, r * 4 + 4).map((p) => <Story key={p.id} p={p} s={s} />)}
          </div>
        ))}
      </section>

      <section id="skills">
        <header className="fd-section"><h2>The markets</h2><p>Skills at the close of trading, out of 100.</p></header>
        <div className="fd-cols sm:grid-cols-2 lg:grid-cols-3">
          {groups.map(([name, items]) => (
            <div key={name}>
              <h3 className="text-[32px]">{name}</h3>
              <table className="fd-table mt-3"><tbody>
                {items.map((k) => <tr key={k.id}><td>{k.name}</td><td aria-hidden><i style={{ width: `${k.proficiency}%` }} /></td><td>{k.proficiency}</td></tr>)}
              </tbody></table>
            </div>
          ))}
        </div>
      </section>

      {pictures.length > 0 && (
        <section id="gallery">
          <header className="fd-section"><h2>In pictures</h2><p>Frames from the work, straight off the picture desk.</p></header>
          <div className="grid grid-cols-2 gap-x-3 gap-y-4 lg:grid-cols-4 lg:gap-4">
            {pictures.map(({ src, p }, i) => (
              <Link key={src + i} to={`/projects/${p.id}`} className={i === 0 ? 'col-span-2' : ''}>
                <Picture src={src} alt={`${p.title} screenshot`} s={s} ratio={i === 0 ? '2.06 / 1' : '1 / 1'} cell={3.3} focus={0} />
                <span className="fd-caption block">{p.title}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section id="contact">
        <header className="fd-section"><h2>Classified</h2><p>Have a project in mind? I usually reply within a day.</p></header>
        <div className="grid items-start gap-7 sm:grid-cols-2 lg:grid-cols-[1.25fr_1fr_0.9fr]">
          <Coupon />
          <div className="fd-box"><header>Direct lines</header>
            <div className="flex flex-col gap-4">
              <p><span className="fd-lede">WhatsApp.</span> {PHONE}. Quickest for a first question.</p>
              <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" className="fd-button self-start"><MessageCircle size={16} /> Open a chat</a>
              <p className="border-t pt-4" style={{ borderColor: 'var(--fd-rule)' }}><span className="fd-lede">Post.</span> {EMAIL}</p>
              <a href={`mailto:${EMAIL}`} className="fd-button self-start"><Mail size={16} /> Send an email</a>
            </div>
          </div>
          <div className="fd-block p-5">
            <h3 className="text-[38px]">Developer available</h3>
            <p className="mt-3 text-[16px]">Web, mobile and AI. Remote or on-site, from Pakistan.</p>
            <a href={RESUME} download="Talha_Asghar_FullStack_resume.pdf" className="mt-5 flex items-center gap-2 border-t border-current pt-3 font-sans text-[13px] font-bold"><Download size={16} /> Résumé (PDF)</a>
            <a href="https://github.com/talha-asghar" target="_blank" rel="noopener noreferrer" className="mt-3 flex items-center gap-2 border-t border-current pt-3 font-sans text-[13px] font-bold"><ArrowUpRight size={16} /> GitHub</a>
            <a href="https://linkedin.com/in/talha-asghar-996b79245" target="_blank" rel="noopener noreferrer" className="mt-3 flex items-center gap-2 border-t border-current pt-3 font-sans text-[13px] font-bold"><ArrowUpRight size={16} /> LinkedIn</a>
          </div>
        </div>
      </section>
      <p className="fd-deck mt-16 border-t pt-5 text-center" style={{ borderColor: 'var(--fd-rule)' }}>Printed in the browser by Talha Asghar. Please recycle the code.</p>
    </>
  );

  return <Sheet plates={PLATES} onFront pageName="Front" above={above} below={below} />;
}

/* ------------------------------------------------ project page ------------------------------------------------ */

export function StoryPage() {
  const { id } = useParams();
  const { projects } = usePortfolio();
  const index = projects.findIndex((p) => p.id === id);
  const p = projects[index];

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    if (p) document.title = `${p.title} | Talha Asghar`;
  }, [p]);

  const head = (
    <header className="mt-5 grid grid-cols-[1fr_auto] items-end border-b sm:grid-cols-[1fr_auto_1fr] pb-2.5" style={{ borderColor: 'var(--fd-rule)' }} id="hero">
      <Link to="/" className="fd-name !text-[34px]">Talha Asghar</Link>
      <span className="hidden font-sans text-[12px] sm:block">{p ? `Project ${index + 1} of ${projects.length}` : 'Page missing'}</span>
      <Link to="/#projects" className="fd-more text-right font-sans text-[13px]">All projects</Link>
    </header>
  );

  if (!p) {
    return <Sheet plates={PLATES} onFront={false} pageName="Missing" below={() => null} above={() => (
      <div className="min-h-screen">{head}<h1 className="mt-10 text-[9vw]">This story was pulled</h1><p className="fd-deck">The project may have been removed or renamed. <Link to="/#projects" className="fd-more">See all projects</Link></p></div>
    )} />;
  }

  const { still } = mediaOf(p);
  const videos = (p.videos ?? []).filter((v) => v && v !== p.video_url);
  const prev = projects[(index - 1 + projects.length) % projects.length];
  const next = projects[(index + 1) % projects.length];
  const facts: [string, string | undefined][] = [['Role', p.role], ['Year', p.year], ['Section', p.category]];
  const links: [string, string | null | undefined][] = [['Visit the site', p.live_url], ['Read the code', p.code_url]];

  return (
    <Sheet
      key={p.id}
      plates={PLATES}
      onFront={false}
      pageName={p.title}
      above={(s) => (
        <>
          {head}
          <h1 className="mt-5"><Fit className="fd-block" max={300}>{p.title}</Fit></h1>
          <p className="fd-deck">{[p.category, p.role, p.year].filter(Boolean).join(' · ')}</p>
          <div className="mt-5 grid gap-7 pb-5 lg:grid-cols-[2.1fr_1fr]">
            <figure>
              {p.video_url
                ? <div className="fd-picture" style={{ aspectRatio: '16 / 9' }}><video key={p.video_url} src={p.video_url} poster={still} controls autoPlay={s.motion} muted loop playsInline className="bg-black !object-contain" /></div>
                : still ? <Picture src={still} alt={p.title} s={s} ratio="16 / 9" cell={5.6} focus={0} />
                  : <div className="fd-picture flex items-center justify-center" style={{ aspectRatio: '16 / 9' }}><span className="fd-tag">No photograph yet</span></div>}
              <figcaption className="fd-caption">{p.video_url ? `${p.title}, on film.` : still ? 'Point at or touch the picture to see it in colour.' : 'Pictures to follow in a later edition.'}</figcaption>
            </figure>
            <div className="flex flex-col gap-6">
              <p className="text-[21px] leading-[1.34]"><span className="fd-lede !text-[0.7em]">{p.category}.</span> {p.description}</p>
              <div className="fd-box mt-auto"><header>In brief</header>
                <div>
                  <table className="fd-table"><tbody>{facts.filter(([, v]) => v).map(([k, v]) => <tr key={k}><td>{k}</td><td className="!w-auto !pr-0 text-right font-bold">{v}</td></tr>)}</tbody></table>
                  {links.some(([, u]) => u) && <div className="mt-3 flex flex-wrap gap-2">{links.map(([t, u]) => u && <a key={t} href={u} target="_blank" rel="noopener noreferrer" className="fd-button">{t} <ArrowUpRight size={15} /></a>)}</div>}
                </div>
              </div>
            </div>
          </div>
          <div className="fd-fold"><span>FOLD</span></div>
        </>
      )}
      below={(s) => (
        <>
          {p.tech_stack.length > 0 && (
            <section className="pt-8">
              <div className="fd-tag"><i style={{ background: INKS.green }} />Set in</div>
              <p className="mt-3 font-serif text-[clamp(38px,4.4vw,72px)] leading-[1.02] tracking-[-0.03em]">{p.tech_stack.join(', ')}.</p>
            </section>
          )}
          {(p.images ?? []).length > 0 && (
            <section>
              <header className="fd-section"><h2>In pictures</h2><p>{p.images.length} {p.images.length === 1 ? 'frame' : 'frames'}. Point at or touch one to see it in colour.</p></header>
              <div className="grid gap-4 sm:grid-cols-2">{p.images.map((src, i) => <Picture key={src} src={src} alt={`${p.title} screenshot ${i + 1}`} s={s} ratio="16 / 10" cell={4} focus={0} />)}</div>
            </section>
          )}
          {videos.length > 0 && (
            <section>
              <header className="fd-section"><h2>More film</h2><p>Extra footage from {p.title}.</p></header>
              <div className="grid gap-4 sm:grid-cols-2">{videos.map((v) => <div key={v} className="fd-picture" style={{ aspectRatio: '16 / 9' }}><video src={v} poster={videoPreview(v)?.poster} controls muted playsInline preload="none" className="bg-black !object-contain" /></div>)}</div>
            </section>
          )}
          <header className="fd-section"><h2>Read next</h2><p>Two more stories from the workbench.</p></header>
          <div className="fd-cols sm:grid-cols-2"><Story p={next} s={s} ratio="16 / 7" size={48} /><Story p={prev} s={s} ratio="16 / 7" size={48} /></div>
        </>
      )}
    />
  );
}
