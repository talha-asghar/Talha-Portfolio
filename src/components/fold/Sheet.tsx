import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ChevronLeft, ChevronRight, List, Moon, Newspaper, Plus, Printer, RotateCcw, Sun, X } from 'lucide-react';
import { prefersReducedMotion } from '../effects/useEffectLoop';
import { useFoldMode } from './FoldMode';
import { PressWeb, TILE } from './PressWeb';
import { printAllPictures, snapshot } from './snapshot';
import './fold.css';

export const INKS = { paper: 'var(--fd-ink)', cyan: '#62bfe4', pink: '#ea8fb0', yellow: '#ead94f', coral: '#ef5a3c', green: '#a9d8b0', lilac: '#cbbdf0' };

export interface Plate { id: string; label: string; ink: string }

const FONTS = 'https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,600;1,6..72,400&family=Grenze+Gotisch:wght@500&display=swap';

interface Settings { night: boolean; motion: boolean }
const KEY = 'newspaper-settings';
function readSettings(): Settings {
  try { return { night: true, motion: true, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return { night: true, motion: true }; }
}

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => v * v * (3 - 2 * v);

interface SheetProps {
  /** Contents, in order. Each id is an element on this sheet, or a link back to the front page. */
  plates: Plate[];
  onFront: boolean;
  pageName: string;
  /** What shows before the paper is unfolded, and what lies below the fold. */
  above: (s: Settings) => ReactNode;
  below: (s: Settings) => ReactNode;
}

/**
 * The newspaper itself. While it is being scrolled the paper runs through a press: the camera pulls back
 * and the page flows over a roller and hangs down in front of it. At rest it lies flat and is an ordinary
 * page again. "Press view" keeps it in the press and lets it run by itself.
 *
 * The bent paper is a WebGL copy (see PressWeb) of a picture of this page. Until that picture is ready, or
 * where it cannot be made, the sheet itself is tilted and unfolded with CSS instead.
 */
export default function Sheet({ plates, onFront, pageName, above, below }: SheetProps) {
  const { setOn } = useFoldMode();
  const [settings, setSettings] = useState(readSettings);
  const { night } = settings;
  const motion = settings.motion && !prefersReducedMotion();
  const [press, setPress] = useState(false);
  const [contents, setContents] = useState(false);
  const [here, setHere] = useState(plates[0]?.id);

  const aim = useRef<number | null>(null);
  const state = useRef({ q: 0, press: false, motion: true });
  state.current.press = press;
  state.current.motion = motion;

  const sheet = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const web = useRef<PressWeb | null>(null);
  const rig = useRef<HTMLDivElement>(null);
  const light = useRef<HTMLDivElement>(null);
  const ticks = useRef<HTMLSpanElement>(null);
  const status = useRef<HTMLSpanElement>(null);

  const change = (s: Partial<Settings>) => setSettings((old) => {
    const next = { ...old, ...s };
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* not saved */ }
    return next;
  });

  useEffect(() => {
    if (document.querySelector(`link[href="${FONTS}"]`)) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = FONTS;
    document.head.appendChild(link);
  }, []);

  /** Position on the flat sheet, whatever angle the paper is held at. */
  const goTo = useCallback((id: string, instant = false) => {
    let el = document.getElementById(id);
    if (!el) return;
    let y = 0;
    while (el) { y += el.offsetTop; el = el.offsetParent as HTMLElement | null; }
    // a running press winds on to the page itself; a browser scroll would fight with it
    if (state.current.press && state.current.motion) { aim.current = Math.max(0, y - 20); return; }
    window.scrollTo({ top: Math.max(0, y - 20), behavior: instant || prefersReducedMotion() ? 'instant' as ScrollBehavior : 'smooth' });
  }, []);

  // photograph the page for the press, again whenever it changes
  useEffect(() => {
    const el = sheet.current, c = canvas.current;
    if (!el || !c || prefersReducedMotion()) return;
    let run = 0, timer = 0, engine: PressWeb;
    try { engine = new PressWeb(c); } catch { return; }
    const take = async () => {
      const mine = ++run;
      const alive = () => mine === run;
      const scale = Math.min(window.devicePixelRatio || 1, el.offsetWidth < 700 ? 2 : 1.5);
      const rgb = (getComputedStyle(el.firstElementChild!).backgroundColor.match(/[\d.]+/g) ?? ['34', '36', '38']).slice(0, 3).map((v) => Number(v) / 255) as [number, number, number];
      try {
        const done = await snapshot(el, TILE, scale, alive, (i, tile) => engine.setTile(i, tile));
        if (!done || !alive()) return;
        engine.setPaper(el.offsetHeight, rgb);
        web.current = engine;
      } catch { /* keep the CSS version */ }
    };
    const later = () => { run++; web.current = null; clearTimeout(timer); timer = window.setTimeout(take, 700); };
    const ro = new ResizeObserver(later);
    ro.observe(el);
    const lost = (e: Event) => { e.preventDefault(); run++; web.current = null; };
    c.addEventListener('webglcontextlost', lost);
    return () => { run++; web.current = null; clearTimeout(timer); ro.disconnect(); c.removeEventListener('webglcontextlost', lost); };
  }, [night]);

  const names = useRef(plates);
  names.current = plates;

  useLayoutEffect(() => {
    let stops: { id: string; at: number }[] = [];
    let crease = 0, end = 0, lastY = -1, shownStatus = '';
    const measure = () => {
      crease = top.current?.offsetHeight ?? 0;
      end = document.documentElement.scrollHeight - window.innerHeight;
      stops = names.current.flatMap((p) => {
        let node = document.getElementById(p.id), at = 0;
        if (!node) return [];
        while (node) { at += node.offsetTop; node = node.offsetParent as HTMLElement | null; }
        return [{ id: p.id, at }];
      });
      lastY = -1;
    };
    const ro = new ResizeObserver(measure);
    if (sheet.current) ro.observe(sheet.current);
    window.addEventListener('resize', measure);
    let byHand = -1e4;
    const onWheel = () => { byHand = performance.now(); aim.current = null; };
    const touch = ['touchstart', 'touchmove', 'touchend'] as const;
    window.addEventListener('wheel', onWheel, { passive: true });
    for (const t of touch) window.addEventListener(t, onWheel, { passive: true });

    let raf = 0, last = performance.now(), feed = window.scrollY, hinge = 0, moved = 0, pace = 0, beforeY = window.scrollY;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const s = state.current, el = sheet.current, down = bottom.current;
      if (!el || !down) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const vh = window.innerHeight;

      // the press feeds the paper by itself; any scrolling by hand is taken over from
      if (s.press && s.motion && end > 0) {
        if (now - byHand < 700) feed = window.scrollY;
        else {
          if (Math.abs(feed - window.scrollY) > 3) feed = window.scrollY;
          if (aim.current !== null) {
            const to = Math.min(end, aim.current);
            feed += (to - feed) * (1 - Math.exp(-dt * 4));
            if (Math.abs(to - feed) < 2) { feed = to; aim.current = null; }
          } else feed = Math.min(end, feed + 70 * dt);
          window.scrollTo({ top: feed, behavior: 'instant' as ScrollBehavior });
        }
      } else { feed = window.scrollY; aim.current = null; }
      const y = window.scrollY;

      // how fast the paper is being pulled, in px per second
      const travel = y - beforeY; beforeY = y;
      if (travel) moved = now;
      pace += (Math.abs(travel) / Math.max(dt, 0.004) - pace) * (1 - Math.exp(-dt * 10));

      const press = web.current, view = canvas.current;
      if (press && view && (s.motion || s.press)) {
        // every new page passes over the roller, and so does anything scrolled quickly
        let seam = 0;
        for (const stop of stops) { const c = (stop.at - y) / vh; if (stop.at > vh * 0.5 && c > 0.02 && c < 0.9) seam = Math.max(seam, Math.sin((Math.PI * (c - 0.02)) / 0.88)); }
        const busy = now - moved < 260;
        const goal = s.press ? 1 : busy ? Math.max(Math.min(1, seam * 1.5), smooth(clamp((pace - 350) / 1300))) : 0;
        s.q += (goal - s.q) * (1 - Math.exp(-dt * (goal > s.q ? 5.5 : 4.2)));
        if (Math.abs(goal - s.q) < 0.0015) s.q = goal;
        const shown = s.q > 0;
        if (shown) press.draw(document.documentElement.clientWidth, vh, y, s.q, travel);
        view.style.visibility = shown ? 'visible' : 'hidden';
        // the real page waits underneath, out of sight and out of reach
        el.style.transform = ''; down.style.transform = ''; el.style.willChange = '';
        el.style.opacity = shown ? '0' : ''; el.style.pointerEvents = s.q > 0.15 ? 'none' : '';
        if (rig.current) rig.current.style.opacity = '0';
        if (light.current) light.current.style.opacity = '0';
        hinge = 1;
        report(y, vh);
        return;
      }
      if (view) view.style.visibility = 'hidden';
      el.style.opacity = ''; el.style.pointerEvents = '';

      // 0 while the crease is still under the bottom edge, 1 once it has passed the upper part of the screen
      const x = s.motion ? clamp((0.97 - (crease - y) / vh) / 0.8) : 1;
      const turning = x > 0 && x < 1;
      const want = s.press ? 1 : turning ? Math.sin(Math.PI * smooth(x)) * 0.9 : 0;
      const k = 1 - Math.exp(-dt * (s.press || want ? 9 : 14));
      s.q += (want - s.q) * k;
      if (Math.abs(want - s.q) < 0.002) s.q = want;
      const open = x <= 0 ? 0 : smooth(clamp(x / 0.8));
      hinge += (open - hinge) * (1 - Math.exp(-dt * 16));
      if (Math.abs(open - hinge) < 0.002) hinge = open;

      const q = s.q;
      const flat = q === 0 && (hinge === 1 || x <= 0);
      if (flat) {
        el.style.transform = ''; down.style.transform = '';
        el.style.willChange = '';
      } else {
        el.style.willChange = 'transform';
        el.style.transformOrigin = `50% ${y + vh / 2}px`;
        el.style.transform = `perspective(2200px) translate3d(${q * 3}vw, ${q * -2}vh, ${-900 * q}px) rotateX(${-13 * q}deg) rotateY(${-19 * q}deg) rotateZ(${-5 * q}deg)`;
        down.style.transform = hinge < 1 ? `rotateX(${-84 * (1 - hinge)}deg)` : '';
      }
      if (rig.current) rig.current.style.opacity = String(Math.min(1, q * 1.6));
      if (light.current) light.current.style.opacity = String(q * 0.55);

      report(y, vh);
    };
    const report = (y: number, vh: number) => {
      if (y === lastY) return;
      lastY = y;
      const done = end > 0 ? y / end : 0;
      ticks.current?.style.setProperty('--done', String(done));
      const text = y < crease - vh * 0.6 ? 'Above the fold' : done > 0.985 ? 'End of the run' : `Below the fold · ${Math.round(done * 100)}% read`;
      if (status.current && text !== shownStatus) status.current.textContent = shownStatus = text;
      let current = stops[0]?.id;
      for (const stop of stops) if (stop.at < y + vh * 0.45) current = stop.id;
      setHere(current);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('resize', measure); window.removeEventListener('wheel', onWheel); for (const t of touch) window.removeEventListener(t, onWheel); };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setContents(false); setPress(false); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // arriving with a section in the address, e.g. from a project page
  useEffect(() => {
    const go = () => { const id = window.location.hash.slice(1); if (id) goTo(id, true); };
    const t = setTimeout(go, 120);
    window.addEventListener('hashchange', go);
    return () => { clearTimeout(t); window.removeEventListener('hashchange', go); };
  }, [goTo]);

  const at = onFront ? plates.findIndex((p) => p.id === here) : -1;
  const step = (by: number) => { const p = plates[at + by]; if (p) goTo(p.id); };

  const jump = (p: Plate, children: ReactNode, className: string) => onFront
    ? <a key={p.id} href={`#${p.id}`} className={className} aria-current={here === p.id ? 'true' : undefined} onClick={(e) => { e.preventDefault(); setContents(false); setPress(false); goTo(p.id); }}>{children}</a>
    : <Link key={p.id} to={p.id === 'hero' ? '/' : `/#${p.id}`} className={className}>{children}</Link>;

  return (
    <div className={`fd ${night ? '' : 'fd-day'}`}>
      <div ref={rig} className="fd-press" aria-hidden><i /><i /><i /></div>

      <div ref={sheet} className="fd-sheet">
        <div ref={top} className="fd-half">
          <nav className="fd-plates" aria-label="Sections">
            {plates.map((p) => jump(p, <><i style={{ background: p.ink }} />{p.label}</>, 'fd-plate'))}
            <span className="fd-register" aria-hidden />
          </nav>
          {above({ night, motion })}
        </div>
        <div ref={bottom} className="fd-half fd-lower">{below({ night, motion })}</div>
      </div>

      <div ref={light} className="fd-light" aria-hidden />
      <canvas ref={canvas} className="fd-web" aria-hidden />

      {press && onFront && (
        <div className="fd-stepper" role="group" aria-label="Pages">
          <button type="button" onClick={() => step(-1)} disabled={at <= 0} aria-label="Previous page"><ChevronLeft /></button>
          <button type="button" onClick={() => setPress(false)} title="Stop the press and read">{plates[at]?.label ?? pageName}<small>Read this page</small></button>
          <button type="button" onClick={() => step(1)} disabled={at >= plates.length - 1} aria-label="Next page"><ChevronRight /></button>
        </div>
      )}

      <footer className="fd-bar">
        {onFront ? <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}><b>TALHA ASGHAR</b></button> : <Link to="/"><b>TALHA ASGHAR</b></Link>}
        <button type="button" onClick={() => setContents((c) => !c)} aria-expanded={contents} aria-label="Contents">{contents ? <X /> : <List />}<b>CONTENTS</b> <span>{onFront ? plates.find((p) => p.id === here)?.label : pageName}</span><Plus /></button>
        <span className="fd-progress"><span ref={ticks} className="fd-ticks" aria-hidden /><span ref={status}>Above the fold</span></span>
        <span className="fd-bar-right">
          <button type="button" onClick={() => setPress((p) => !p)} aria-pressed={press}><Newspaper /><b>PRESS</b> <span>{press ? 'running' : 'view'}</span></button>
          <button type="button" className="fd-wide" onClick={() => { setPress(false); printAllPictures().then(() => setTimeout(() => window.print(), 500)); }}><Printer /><b>PRINT</b> a copy</button>
          <button type="button" onClick={() => change({ motion: !settings.motion })} aria-pressed={settings.motion} aria-label="Motion"><Activity /><span>Motion <b>{settings.motion ? 'ON' : 'OFF'}</b></span></button>
          <button type="button" onClick={() => change({ night: !night })} aria-label={night ? 'Day edition' : 'Night edition'}>{night ? <Sun /> : <Moon />}<span><b>{night ? 'DAY' : 'NIGHT'}</b> edition</span></button>
          <button type="button" onClick={() => setOn(false)} className="fd-exit"><RotateCcw /><b>ORIGINAL</b> <span>site</span></button>
        </span>
        {contents && (
          <nav className="fd-contents" aria-label="Contents">
            {plates.map((p, i) => jump(p, <><i style={{ background: p.ink }} /><span>{p.label}</span><b>{i + 1}</b></>, ''))}
          </nav>
        )}
      </footer>
    </div>
  );
}

/** One headline line, set as large as its column allows. */
export function Fit({ children, className = '', max = 400 }: { children: string; className?: string; max?: number }) {
  const box = useRef<HTMLSpanElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const b = box.current, t = text.current;
    if (!b || !t) return;
    const fit = () => {
      t.style.fontSize = '100px';
      const style = getComputedStyle(b);
      const room = b.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      t.style.fontSize = `${Math.min(max, (room / t.offsetWidth) * 98.2)}px`;
    };
    fit();
    let alive = true;
    document.fonts.ready.then(() => alive && fit());
    const ro = new ResizeObserver(fit);
    ro.observe(b);
    return () => { alive = false; ro.disconnect(); };
  }, [children, max]);
  return <span ref={box} className={`fd-fit ${className}`}><span ref={text}>{children}</span></span>;
}
