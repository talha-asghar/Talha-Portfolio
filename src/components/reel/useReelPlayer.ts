import { useCallback, useEffect, useRef, useState } from 'react';
import { REEL_AUDIO, REEL_DURATION } from './reelConfig';

export type AudioState = 'loading' | 'ready' | 'missing';

/** Fade at the very end, for when the file is longer than the reel. */
const FADE = 0.5;

/**
 * The reel's clock. The song is the master: the pictures follow its position, so cuts stay on the beat even if
 * playback stutters. Without the song the clock runs by itself, silently; no other track is ever loaded.
 * `onFrame` is called every frame while playing, and once after each seek.
 */
export function useReelPlayer(onFrame: (t: number, playing: boolean) => void) {
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [muted, setMuted] = useState(false);
  /** The browser refused to start sound, so it runs muted until the visitor asks for it. */
  const [blocked, setBlocked] = useState(false);
  const [audioState, setAudioState] = useState<AudioState>('loading');

  const audio = useRef<HTMLAudioElement | null>(null);
  const time = useRef(0);
  const raf = useRef(0);
  const running = useRef(false);
  const wanted = useRef(false);
  const frame = useRef(onFrame);
  frame.current = onFrame;

  const stop = useCallback(() => {
    wanted.current = false;
    running.current = false;
    cancelAnimationFrame(raf.current);
    audio.current?.pause();
    setPlaying(false);
  }, []);

  useEffect(() => {
    const a = new Audio();
    audio.current = a;
    a.preload = 'auto';
    const ready = () => setAudioState('ready');
    const missing = () => {
      setAudioState('missing');
      if (import.meta.env.DEV) console.warn(`[Reel] Song not found. Place "${REEL_AUDIO.title}" at public${REEL_AUDIO.src}. No other track will be played.`);
    };
    a.addEventListener('canplay', ready);
    a.addEventListener('error', missing);
    a.src = REEL_AUDIO.src;
    a.load();
    const hidden = () => { if (document.hidden) { stop(); frame.current(time.current, false); } };
    document.addEventListener('visibilitychange', hidden);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', hidden);
      a.removeEventListener('canplay', ready);
      a.removeEventListener('error', missing);
      // drop the download as well, not only the sound
      a.removeAttribute('src');
      a.load();
      audio.current = null;
    };
  }, [stop]);

  const run = useCallback(() => {
    if (!wanted.current || running.current) return;
    running.current = true;
    let last = performance.now();
    const tick = (now: number) => {
      if (!running.current) return;
      const a = audio.current;
      time.current += Math.min(0.25, (now - last) / 1000);
      last = now;
      if (a && !a.paused && !a.ended && !a.error) {
        // small differences are eased away, large ones (a stall) are taken over at once
        const song = a.currentTime - REEL_AUDIO.startAt, off = song - time.current;
        time.current += Math.abs(off) > 0.09 ? off : off * 0.15;
        a.volume = Math.min(1, Math.max(0, (REEL_DURATION - time.current) / FADE));
      }
      if (time.current >= REEL_DURATION) {
        time.current = REEL_DURATION;
        stop();
        setEnded(true);
        frame.current(REEL_DURATION, false);
        return;
      }
      frame.current(time.current, true);
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }, [stop]);

  const play = useCallback(async () => {
    if (wanted.current) return;
    if (time.current >= REEL_DURATION) time.current = 0;
    wanted.current = true;
    setEnded(false);
    setPlaying(true);
    const a = audio.current;
    if (a && !a.error) {
      a.currentTime = REEL_AUDIO.startAt + time.current;
      a.volume = 1;
      try {
        await a.play();
      } catch (e) {
        if (wanted.current && audio.current === a && (e as DOMException).name === 'NotAllowedError') {
          a.muted = true;
          setMuted(true);
          setBlocked(true);
          await a.play().catch(() => { /* not even muted: the pictures run on their own clock */ });
        }
      }
    }
    run();
  }, [run]);

  const seek = useCallback((t: number) => {
    time.current = Math.min(REEL_DURATION, Math.max(0, t));
    const a = audio.current;
    if (a && !a.error && a.readyState > 0) a.currentTime = REEL_AUDIO.startAt + time.current;
    if (time.current < REEL_DURATION) setEnded(false);
    frame.current(time.current, running.current);
  }, []);

  const toggleMute = useCallback(() => {
    const a = audio.current;
    if (!a) return;
    a.muted = !a.muted;
    setMuted(a.muted);
    setBlocked(false);
  }, []);

  const replay = useCallback(() => { stop(); time.current = 0; seek(0); void play(); }, [stop, seek, play]);
  const toggle = useCallback(() => { if (wanted.current) { stop(); frame.current(time.current, false); } else void play(); }, [stop, play]);
  const now = useCallback(() => time.current, []);

  return { playing, ended, muted, blocked, audioState, play, toggle, seek, toggleMute, replay, now };
}
