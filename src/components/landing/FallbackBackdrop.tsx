import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

/**
 * Cinematic image fallback for devices without WebGL, with reduced motion,
 * or when ?quality=low is requested. Scroll still drives a colour + scene shift.
 */
export function FallbackBackdrop({ reduced }: { reduced: boolean }) {
  const coastRef = useRef<HTMLImageElement>(null);
  const aerialRef = useRef<HTMLImageElement>(null);
  const tintRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reduced) return;
    const st = ScrollTrigger.create({
      trigger: '#stage-track',
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (self) => {
        const p = self.progress;
        const d = Math.min(1, Math.max(0, (p - 0.62) / 0.22));
        if (aerialRef.current) aerialRef.current.style.opacity = String(0.08 + d * 0.92);
        if (coastRef.current) coastRef.current.style.transform = `scale(${1.1 + p * 0.1}) translate3d(0, ${-p * 3.5}%, 0)`;
        if (tintRef.current) tintRef.current.style.opacity = String(Math.min(0.72, p * 0.9));
      },
    });
    return () => st.kill();
  }, [reduced]);

  return (
    <div className="absolute inset-0 overflow-hidden bg-ink">
      <img
        ref={coastRef}
        src="/assets/scenes/coast-sunset.jpg"
        alt=""
        className="absolute inset-0 h-full w-full object-cover will-change-transform"
        style={{ transform: reduced ? 'scale(1.05)' : 'scale(1.1)' }}
      />
      <img
        ref={aerialRef}
        src="/assets/world/aerial-map.jpg"
        alt=""
        className="absolute inset-0 h-full w-full object-cover opacity-0 mix-blend-luminosity"
        style={{ opacity: reduced ? 0.4 : undefined }}
      />
      <div ref={tintRef} className="absolute inset-0 bg-[#1a0d33] opacity-0 mix-blend-color" />
      <div className="absolute inset-0 bg-gradient-to-b from-ink/45 via-transparent to-ink/75" />
    </div>
  );
}
