/**
 * The showcase reel: its song, its beats and its shots. Every shot is a section or effect of this site.
 * `npm run reel` films them from the running site with the timing below (see scripts/reel-render.mjs).
 */

export const REEL_AUDIO = {
  /** The one song of the reel. If it is missing the reel says so and stays silent; no other track is ever used. */
  src: '/assets/videos/vintage_vuitton_-_earfzilla-64.mp3',
  title: 'vintage vuitton - earfzilla',
  /** Second of the song at which the reel begins. */
  startAt: 0,
};

/** The finished film, captions included. It is also what the download button gives. */
export const REEL_FILM = '/assets/videos/reel/talha-asghar-reel.mp4';

// Measured on the song. Its hits are on the odd beats, and that is where the cuts go.
const BPM = 126.75;
const FIRST_BEAT = 0.07;
const BEATS = 25;
/** Time of a beat, in reel seconds; 0 is the first frame. */
const at = (beat: number) => (beat === 0 ? 0 : +(FIRST_BEAT + (beat * 60) / BPM).toFixed(3));

export const REEL_DURATION = at(BEATS);

export interface ReelBeat { time: number; strong: boolean }
/** Every beat; the strong ones are the hits. */
export const REEL_BEATS: ReelBeat[] = Array.from({ length: BEATS }, (_, i) => ({ time: at(i), strong: i % 2 === 1 }));

export interface ReelSegment {
  id: string;
  /** In reel seconds. */
  startTime: number;
  endTime: number;
  /** Speed over the shot, as [seconds into the shot, speed] points joined by straight ramps. 1 is real time. */
  playbackRate: [at: number, rate: number][];
  /** Shown instead of the film when it cannot play, or when the visitor prefers reduced motion. */
  poster: string;
  eyebrow: string;
  title: string;
  /** Last words of the title, set in the italic serif. */
  accent?: string;
  /** The section this shows. */
  href: string;
}

const shot = (id: string, fromBeat: number, toBeat: number, playbackRate: [number, number][], eyebrow: string, title: string, accent: string, href: string): ReelSegment =>
  ({ id, startTime: at(fromBeat), endTime: at(toBeat), playbackRate, poster: `/assets/videos/reel/${id}.webp`, eyebrow, title, accent, href });

/** Every shot bursts in on its cut and eases into slower motion, but never stands still. */
export const REEL_SEGMENTS: ReelSegment[] = [
  // the notebook opens and turns its pages
  shot('notebook', 0, 7, [[0, 1.3], [0.5, 1.5], [1, 1.1], [1.6, 1.5], [2.2, 1.1], [2.7, 1.5], [3.385, 1]], 'Services', 'The', 'notebook', '/#services'),
  // one card on every beat
  shot('works', 7, 11, [[0, 3], [0.38, 1.2], [0.47, 3], [0.85, 1.2], [0.95, 3], [1.33, 1.2], [1.42, 3], [1.893, 1.2]], 'Projects', 'Selected', 'works', '/#projects'),
  shot('newspaper', 11, 17, [[0, 1.8], [0.7, 1.1], [0.95, 2], [1.65, 1.1], [1.9, 2], [2.84, 1]], 'Newspaper mode', 'Running', 'press', '/#hero'),
  shot('frames', 17, 21, [[0, 11], [0.5, 5], [0.95, 10], [1.893, 4]], 'Gallery', 'Frames from', 'the work', '/#gallery'),
  shot('top-view', 21, BEATS, [[0, 1.1], [0.6, 0.8], [0.95, 1.4], [1.893, 1.1]], 'Projects', 'Seen', 'from above', '/#projects'),
];

export const segmentAt = (t: number) => {
  const i = REEL_SEGMENTS.findIndex((s) => t < s.endTime);
  return i < 0 ? REEL_SEGMENTS.length - 1 : i;
};
