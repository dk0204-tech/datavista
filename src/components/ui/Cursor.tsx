import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useMediaQuery } from '../../hooks/useEnvironment';

/**
 * Custom crosshair cursor. Only active on fine-pointer devices.
 * Interactive elements opt in with `data-cursor="LABEL"` (or an empty value).
 */
export function Cursor() {
  const fine = useMediaQuery('(hover: hover) and (pointer: fine)');
  const rootRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!fine) return;
    const root = rootRef.current;
    const ring = ringRef.current;
    const dot = dotRef.current;
    const label = labelRef.current;
    if (!root || !ring || !dot || !label) return;

    document.documentElement.classList.add('has-cursor');
    gsap.set([ring, dot], { xPercent: -50, yPercent: -50, x: window.innerWidth / 2, y: window.innerHeight / 2 });

    const ringX = gsap.quickTo(ring, 'x', { duration: 0.5, ease: 'power3' });
    const ringY = gsap.quickTo(ring, 'y', { duration: 0.5, ease: 'power3' });
    const dotX = gsap.quickTo(dot, 'x', { duration: 0.12, ease: 'power2' });
    const dotY = gsap.quickTo(dot, 'y', { duration: 0.12, ease: 'power2' });

    let active: Element | null = null;

    const onMove = (e: PointerEvent) => {
      root.style.opacity = '1';
      ringX(e.clientX);
      ringY(e.clientY);
      dotX(e.clientX);
      dotY(e.clientY);
      const target = (e.target as Element | null)?.closest?.('[data-cursor]') ?? null;
      if (target === active) return;
      active = target;
      if (target) {
        const text = target.getAttribute('data-cursor') || '';
        label.textContent = text;
        gsap.to(ring, { scale: text ? 2.1 : 1.55, rotate: 45, duration: 0.35, ease: 'power3.out', overwrite: 'auto' });
        gsap.to(label, { opacity: text ? 1 : 0, duration: 0.2, overwrite: 'auto' });
        gsap.to(dot, { scale: 0.4, duration: 0.25, overwrite: 'auto' });
      } else {
        gsap.to(ring, { scale: 1, rotate: 0, duration: 0.35, ease: 'power3.out', overwrite: 'auto' });
        gsap.to(label, { opacity: 0, duration: 0.15, overwrite: 'auto' });
        gsap.to(dot, { scale: 1, duration: 0.25, overwrite: 'auto' });
      }
    };
    const onDown = () => gsap.to(ring, { scale: 0.82, duration: 0.15, overwrite: 'auto' });
    const onUp = () => {
      const text = active?.getAttribute('data-cursor') || '';
      gsap.to(ring, { scale: text ? 2.1 : active ? 1.55 : 1, duration: 0.25, overwrite: 'auto' });
    };
    const onLeave = () => {
      root.style.opacity = '0';
    };
    const onEnter = () => {
      root.style.opacity = '1';
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    document.documentElement.addEventListener('pointerenter', onEnter);

    return () => {
      document.documentElement.classList.remove('has-cursor');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      document.documentElement.removeEventListener('pointerenter', onEnter);
    };
  }, [fine]);

  if (!fine) return null;

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-[200] opacity-0 mix-blend-difference"
    >
      <div ref={ringRef} className="absolute left-0 top-0 h-9 w-9">
        <div className="absolute inset-0 rounded-full border border-white/80" />
        <span className="absolute left-1/2 top-0 h-2 w-px -translate-x-1/2 bg-white/80" />
        <span className="absolute bottom-0 left-1/2 h-2 w-px -translate-x-1/2 bg-white/80" />
        <span className="absolute left-0 top-1/2 h-px w-2 -translate-y-1/2 bg-white/80" />
        <span className="absolute right-0 top-1/2 h-px w-2 -translate-y-1/2 bg-white/80" />
      </div>
      <div ref={dotRef} className="absolute left-0 top-0 h-1 w-1 rounded-full bg-white" />
      <span
        ref={labelRef}
        className="absolute left-0 top-0 translate-x-4 translate-y-4 whitespace-nowrap font-mono text-[9px] uppercase tracking-[0.28em] text-white opacity-0"
      />
    </div>
  );
}
