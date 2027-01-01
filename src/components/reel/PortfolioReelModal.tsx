import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Download, Music, Pause, Play, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { SectionLabel } from '../Section';
import { prefersReducedMotion } from '../effects/useEffectLoop';
import { REEL_AUDIO, REEL_BEATS, REEL_DURATION, REEL_FILM, REEL_SEGMENTS, segmentAt } from './reelConfig';
import { useReelPlayer } from './useReelPlayer';

const percent = (t: number) => `${(t / REEL_DURATION) * 100}%`;
const clock = (t: number) => `0:${String(Math.floor(t)).padStart(2, '0')}`;
const beatStep = REEL_BEATS[2].time - REEL_BEATS[1].time;

export default function PortfolioReelModal({ onClose }: { onClose: () => void }) {
  const [still] = useState(prefersReducedMotion);
  const [index, setIndex] = useState(0);
  const [film, setFilm] = useState(!still);

  const panel = useRef<HTMLDivElement>(null);
  const filmRef = useRef<HTMLVideoElement>(null);
  const range = useRef<HTMLInputElement>(null);
  const fill = useRef<HTMLDivElement>(null);
  const readout = useRef<HTMLSpanElement>(null);
  const shown = useRef(-1);

  const onFrame = useCallback((t: number, playing: boolean) => {
    const i = segmentAt(t), s = REEL_SEGMENTS[i];
    if (fill.current) fill.current.style.width = percent(t);
    if (range.current) {
      range.current.value = String(t);
      if (i !== shown.current) range.current.setAttribute('aria-valuetext', `${clock(t)}, ${s.title}${s.accent ? ` ${s.accent}` : ''}`);
    }
    const label = clock(t);
    if (readout.current && readout.current.textContent !== label) readout.current.textContent = label;

    if (i !== shown.current) { shown.current = i; setIndex(i); }

    // the film follows the song: large gaps are jumped, small ones are run in
    const v = filmRef.current;
    // a jump under way is left to land: asking again every frame would keep it from ever arriving
    if (!v || v.readyState < 1 || (playing && v.seeking)) return;
    const goal = Math.min(t, Math.max(0, v.duration - 0.02)), off = goal - v.currentTime;
    if (Math.abs(off) > (playing ? 0.2 : 0.01)) v.currentTime = goal;
    if (playing) {
      const rate = Math.abs(off) < 0.025 ? 1 : 1 + Math.max(-0.15, Math.min(0.15, off * 2));
      if (Math.abs(v.playbackRate - rate) > 0.02) v.playbackRate = rate;
      if (v.paused && goal === t) v.play().catch(() => { /* the still underneath shows */ });
    } else if (!v.paused) v.pause();
  }, []);

  const player = useReelPlayer(onFrame);
  const { playing, ended, muted, blocked, audioState, play, toggle, seek, toggleMute, replay, now } = player;

  // begin once the song has answered and the film can be shown, but never keep anyone waiting for long
  const started = useRef(false);
  useEffect(() => {
    if (still || started.current) return;
    const begin = () => { if (!started.current) { started.current = true; void play(); } };
    const since = performance.now();
    const poll = setInterval(() => {
      const shows = !filmRef.current || filmRef.current.readyState >= 3;
      if ((audioState !== 'loading' && shows) || performance.now() - since > 5000) begin();
    }, 80);
    return () => clearInterval(poll);
  }, [audioState, play, still, film]);

  // stop the download when the reel closes
  useEffect(() => {
    const v = filmRef.current;
    return () => {
      v?.pause();
      // only once it is really gone: StrictMode runs this cleanup on a modal that stays
      setTimeout(() => { if (v && !v.isConnected) { v.removeAttribute('src'); v.load(); } });
    };
  }, [film]);

  // page behind: no scrolling, and focus returns to the button that opened the reel
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel.current?.focus({ preventScroll: true });
    return () => { document.body.style.overflow = overflow; opener?.focus?.({ preventScroll: true }); };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      const key = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (key === 'tab') {
        const list = [...(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input') ?? [])];
        const first = list[0], last = list[list.length - 1];
        if (!panel.current?.contains(el) || (e.shiftKey && (el === first || el === panel.current))) { e.preventDefault(); (e.shiftKey ? last : first)?.focus(); }
        else if (!e.shiftKey && el === last) { e.preventDefault(); first?.focus(); }
        return;
      }
      const actions: Record<string, () => void> = {
        escape: onClose,
        k: toggle,
        m: toggleMute,
        r: replay,
        arrowleft: () => seek(now() - beatStep),
        arrowright: () => seek(now() + beatStep),
        home: () => seek(0),
      };
      // Space presses a focused button or link by itself
      if (key === ' ' && !el.closest('button, a')) actions[' '] = toggle;
      if (!actions[key] || (e.repeat && !key.startsWith('arrow'))) return;
      e.preventDefault();
      // the page behind has arrow-key controls of its own
      e.stopImmediatePropagation();
      actions[key]();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose, toggle, toggleMute, replay, seek, now]);

  const s = REEL_SEGMENTS[index];

  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-ink/60 p-3 backdrop-blur-md sm:p-6"
      onClick={onClose}
    >
      <motion.div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label="Showreel of selected work"
        tabIndex={-1}
        initial={still ? false : { scale: 0.95, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        exit={still ? undefined : { scale: 0.95, y: 20 }}
        transition={{ type: 'spring', stiffness: 300, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
        className="glass-strong my-auto w-full max-w-[min(72rem,calc((100svh-15rem)*16/9))] min-w-[min(100%,20rem)] rounded-[1.5rem] p-3 outline-none sm:rounded-[1.75rem] sm:p-4"
      >
        <div className="mb-3 flex items-center justify-between gap-3 pl-1">
          <SectionLabel>Showreel</SectionLabel>
          <button type="button" onClick={onClose} className="icon-btn" aria-label="Close the reel"><X className="h-4 w-4" /></button>
        </div>

        <div className="relative">
        <div className="relative aspect-video overflow-hidden rounded-2xl bg-ink sm:rounded-[1.25rem]" onClick={toggle}>
          {/* stills, for reduced motion and for when the film cannot be loaded; the song and the cuts go on */}
          <img src={film ? REEL_SEGMENTS[0].poster : s.poster} alt={`${s.eyebrow}: ${s.title}${s.accent ? ` ${s.accent}` : ''}`} className="absolute inset-0 h-full w-full object-cover" />
          {film && <video ref={filmRef} src={REEL_FILM} muted playsInline preload="auto" onError={() => setFilm(false)} className="absolute inset-0 h-full w-full object-cover" aria-hidden />}

          <AnimatePresence>
            {!playing && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="absolute inset-0 flex items-center justify-center bg-black/25">
                <button type="button" onClick={(e) => { e.stopPropagation(); if (ended) replay(); else toggle(); }} className="btn-primary" aria-label={ended ? 'Replay the reel' : 'Play the reel'}>
                  {ended ? <RotateCcw className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />} {ended ? 'Watch again' : 'Play'}
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {blocked && (
            <button type="button" onClick={(e) => { e.stopPropagation(); toggleMute(); }} className="btn-glass absolute right-3 top-3 !px-4 !py-2.5">
              <VolumeX className="h-4 w-4" /> Turn sound on
            </button>
          )}
        </div>
        {audioState === 'missing' && (
          <div role="status" className={`rounded-2xl text-xs text-ink ${import.meta.env.DEV ? 'mt-3 bg-tag p-3 sm:absolute sm:left-3 sm:top-3 sm:mt-0 sm:max-w-sm sm:p-4' : 'absolute left-3 top-3 bg-white/90 px-3 py-2'}`}>
            {import.meta.env.DEV ? (
              <>
                <strong className="block text-sm">Missing song file</strong>
                <span className="mt-1 block">Place <b>{REEL_AUDIO.title}</b> here:</span>
                <code className="mt-1 block break-all font-mono text-[11px]">public{REEL_AUDIO.src}</code>
                <span className="mt-1 hidden sm:block">The reel plays silently until then. No other track is used.</span>
              </>
            ) : 'Sound is unavailable right now'}
          </div>
        )}
        </div>

        {/* progress: cuts are gaps in the track, beats are ticks above it */}
        <div className="relative mx-1 mt-3 h-9 rounded-lg focus-within:ring-2 focus-within:ring-ink focus-within:ring-offset-2">
          <div className="pointer-events-none absolute inset-x-0 top-1 h-3" aria-hidden>
            {REEL_BEATS.map((b) => <span key={b.time} className={`absolute bottom-0 w-px ${b.strong ? 'h-3 bg-orchid-500' : 'h-1.5 bg-ink/40'}`} style={{ left: percent(b.time) }} />)}
          </div>
          <div className="pointer-events-none absolute inset-x-0 top-5 h-1.5 overflow-hidden rounded-full bg-ink/15" aria-hidden>
            <div ref={fill} className="h-full bg-ink" style={{ width: 0 }} />
            {REEL_SEGMENTS.slice(1).map((seg) => <span key={seg.id} className="absolute inset-y-0 w-0.5 bg-white" style={{ left: percent(seg.startTime) }} />)}
          </div>
          <input
            ref={range}
            type="range"
            min={0}
            max={REEL_DURATION}
            step={0.01}
            defaultValue={0}
            onInput={(e) => seek(Number(e.currentTarget.value))}
            aria-label="Position in the reel"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button type="button" onClick={toggle} className="icon-btn-dark !h-11 !w-11" aria-label={playing ? 'Pause' : 'Play'}>{playing ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}</button>
          <button type="button" onClick={replay} className="icon-btn !h-11 !w-11" aria-label="Replay"><RotateCcw className="h-4 w-4" /></button>
          <button type="button" onClick={toggleMute} disabled={audioState === 'missing'} className="icon-btn !h-11 !w-11 disabled:pointer-events-none disabled:opacity-40" aria-label={muted ? 'Unmute' : 'Mute'} aria-pressed={muted}>{muted || audioState === 'missing' ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}</button>
          <span className="ml-1 font-mono text-xs text-ink-soft tabular"><span ref={readout}>0:00</span> / {clock(REEL_DURATION)}</span>
          <span className="ml-3 hidden min-w-0 items-center gap-2 truncate text-xs text-ink-soft md:flex"><Music className="h-3.5 w-3.5 shrink-0" aria-hidden /> {REEL_AUDIO.title}</span>
          <a href={REEL_FILM} download className="icon-btn !h-11 !w-11 ml-auto" aria-label="Download the video" title="Download the video"><Download className="h-4 w-4" /></a>
          <Link to={s.href} onClick={onClose} className="link-arrow">
            <span className="hidden max-w-[16rem] truncate sm:inline">{s.href === '/#contact' ? 'Start a project' : 'Go to this section'}</span>
            <span className="sr-only sm:hidden">Go to this section</span>
            <span className="dot"><ArrowRight className="h-4 w-4" /></span>
          </Link>
        </div>
      </motion.div>
    </motion.div>,
    document.body,
  );
}
