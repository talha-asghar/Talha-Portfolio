/**
 * Light stand-ins for the heavy project videos, generated next to them in /public:
 *   /assets/videos/previews/<name>.mp4   720px, 12 s clip without audio (the 3D ring)
 *   /assets/previews/posters/<name>.webp a still frame (cards, first paint)
 *   /assets/previews/motion/<name>.webp  a 6 s animated WebP loop (cards)
 * A video added later from the admin has none of these; callers fall back gracefully.
 */
export interface VideoPreview {
  clip: string;
  poster: string;
  motion: string;
}

const LOCAL_VIDEO = /^\/assets\/videos\/([^/]+)\.mp4$/i;

export function videoPreview(src: string | null | undefined): VideoPreview | null {
  const m = src ? LOCAL_VIDEO.exec(src) : null;
  if (!m) return null;
  const name = m[1];
  return {
    clip: `/assets/videos/previews/${name}.mp4`,
    poster: `/assets/previews/posters/${name}.webp`,
    motion: `/assets/previews/motion/${name}.webp`,
  };
}
