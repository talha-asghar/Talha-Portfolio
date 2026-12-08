import { useState } from 'react';
import { videoPreview } from '../lib/media';

interface PreviewMediaProps {
  title: string;
  /** A project image; used when given. */
  image?: string | null;
  /** A project video; shown as its still poster with the animated WebP loop on top. */
  video?: string | null;
  /** Leave out the animated loop, for very small thumbnails. */
  still?: boolean;
  /** Hide the title in the placeholder, for very small thumbnails. */
  compact?: boolean;
  className?: string;
  imgClassName?: string;
}

const reducedMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Lightweight project media: lazy images layered over a placeholder. Each layer fades in only once it
 * has loaded and is dropped if it fails, so the frame never shows a broken image, only the placeholder.
 */
export default function PreviewMedia({ title, image, video, still = false, compact = false, className = '', imgClassName = '' }: PreviewMediaProps) {
  const preview = videoPreview(video);
  const layers = image
    ? [image]
    : preview
      ? still || reducedMotion ? [preview.poster] : [preview.poster, preview.motion]
      : [];

  const [loaded, setLoaded] = useState<Record<string, true>>({});
  const [failed, setFailed] = useState<Record<string, true>>({});
  // pulse only while something is actually on its way
  const loading = layers.some((src) => !failed[src]) && !layers.some((src) => loaded[src] && !failed[src]);

  return (
    <div role="img" aria-label={title} className={`relative overflow-hidden bg-paper ${className}`}>
      <div className={`absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-paper via-page to-line p-3 text-center ${loading ? 'animate-pulse' : ''}`} aria-hidden>
        {!compact && (
          <>
            <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">{video ? 'Preview' : 'Project'}</span>
            <span className="line-clamp-2 font-display text-lg font-bold tracking-[-0.02em] text-ink/60">{title}</span>
          </>
        )}
      </div>
      {layers.map((src) => !failed[src] && (
        <img
          key={src}
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          onLoad={() => setLoaded((s) => ({ ...s, [src]: true }))}
          onError={() => setFailed((s) => ({ ...s, [src]: true }))}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${loaded[src] ? 'opacity-100' : 'opacity-0'} ${imgClassName}`}
        />
      ))}
    </div>
  );
}
