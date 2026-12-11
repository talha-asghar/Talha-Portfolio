import { useId, useRef, useState } from 'react';
import { prefersReducedMotion } from './useEffectLoop';

interface LiquidImageProps {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  /** Peak displacement in px while hovered. */
  strength?: number;
  loading?: 'lazy' | 'eager';
}

/**
 * Liquid distortion: on hover the picture melts through an SVG turbulence displacement that keeps flowing,
 * and settles back to still when the pointer leaves. The filter is only attached while it is moving.
 */
export default function LiquidImage({ src, alt, className = '', imgClassName = '', strength = 34, loading = 'lazy' }: LiquidImageProps) {
  const id = `liquid-${useId().replace(/:/g, '')}`;
  const turb = useRef<SVGFETurbulenceElement>(null);
  const disp = useRef<SVGFEDisplacementMapElement>(null);
  const anim = useRef({ value: 0, target: 0, raf: 0, mx: 0.5, my: 0.5 });
  const [on, setOn] = useState(false);

  const run = () => {
    const a = anim.current;
    cancelAnimationFrame(a.raf);
    const step = (now: number) => {
      const t = now / 1000;
      a.value += (a.target - a.value) * 0.07;
      const f1 = 0.008 + 0.004 * Math.sin(t * 0.9) + a.mx * 0.004;
      const f2 = 0.014 + 0.006 * Math.cos(t * 0.7) + a.my * 0.006;
      turb.current?.setAttribute('baseFrequency', `${f1.toFixed(4)} ${f2.toFixed(4)}`);
      disp.current?.setAttribute('scale', a.value.toFixed(2));
      if (a.target > 0 || a.value > 0.3) a.raf = requestAnimationFrame(step);
      else { disp.current?.setAttribute('scale', '0'); setOn(false); }
    };
    a.raf = requestAnimationFrame(step);
  };

  return (
    <div
      className={`overflow-hidden ${/\b(absolute|fixed|relative|sticky)\b/.test(className) ? '' : 'relative'} ${className}`}
      onPointerEnter={() => {
        if (prefersReducedMotion()) return;
        anim.current.target = strength;
        setOn(true);
        run();
      }}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        anim.current.mx = (e.clientX - r.left) / r.width;
        anim.current.my = (e.clientY - r.top) / r.height;
      }}
      onPointerLeave={() => { anim.current.target = 0; }}
    >
      <svg className="pointer-events-none absolute h-0 w-0" aria-hidden>
        <filter id={id} x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
          <feTurbulence ref={turb} type="fractalNoise" baseFrequency="0.01 0.016" numOctaves={2} seed={7} result="noise" />
          <feDisplacementMap ref={disp} in="SourceGraphic" in2="noise" scale={0} xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <img
        src={src}
        alt={alt}
        loading={loading}
        decoding="async"
        draggable={false}
        style={on ? { filter: `url(#${id})` } : undefined}
        className={`h-full w-full object-cover transition-transform duration-700 ${on ? 'scale-[1.06]' : ''} ${imgClassName}`}
      />
    </div>
  );
}
