import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { pad2 } from '../../lib/utils';

gsap.registerPlugin(ScrollTrigger);

function MaskWords({ text, className, wordClass }: { text: string; className?: string; wordClass: string }) {
  return (
    <span className={className}>
      {text.split(' ').map((word, i) => (
        <span key={i} className="mr-[0.2em] inline-block overflow-hidden pb-[0.07em] align-bottom">
          <span className={`inline-block will-change-transform ${wordClass}`}>{word}</span>
        </span>
      ))}
    </span>
  );
}

/** SCENES 01–03: scroll-controlled typography over the live world. */
export function ActsOverlay() {
  const rootRef = useRef<HTMLDivElement>(null);
  const clockRef = useRef<HTMLSpanElement>(null);
  const coordRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      /* ---------- SCENE 01 — THE COAST ---------- */
      const coast = gsap.timeline({
        defaults: { ease: 'power3.out' },
        scrollTrigger: { trigger: '#coast', start: 'top top', end: 'bottom bottom', scrub: 0.7 },
      });
      coast
        .fromTo('.coast-kicker', { opacity: 0, x: -30 }, { opacity: 1, x: 0, duration: 0.08 }, 0.02)
        .fromTo('.coast-rule', { scaleX: 0 }, { scaleX: 1, duration: 0.14, ease: 'power2.inOut' }, 0.05)
        .fromTo('.coast-word', { yPercent: 120 }, { yPercent: 0, duration: 0.2, stagger: 0.04 }, 0.06)
        .fromTo('.coast-copy', { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.13 }, 0.2)
        .fromTo('.coast-aside', { opacity: 0, x: 26 }, { opacity: 1, x: 0, duration: 0.12 }, 0.15)
        .to('.coast-inner', { opacity: 0, yPercent: -9, duration: 0.14, ease: 'power1.in' }, 0.86);

      /* ---------- SCENE 02 — THE CITY ---------- */
      const city = gsap.timeline({
        defaults: { ease: 'power3.out' },
        scrollTrigger: { trigger: '#city', start: 'top top', end: 'bottom bottom', scrub: 0.7 },
      });
      city
        .fromTo('.city-kicker', { opacity: 0, x: 30 }, { opacity: 1, x: 0, duration: 0.08 }, 0.02)
        .fromTo('.city-line', { yPercent: 115, rotate: 2 }, { yPercent: 0, rotate: 0, duration: 0.2, stagger: 0.045 }, 0.06)
        .fromTo('.city-copy', { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.13 }, 0.22)
        .fromTo('.city-clock', { opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1, duration: 0.12 }, 0.2)
        .fromTo('.city-meter', { scaleY: 0 }, { scaleY: 1, duration: 0.5, ease: 'none' }, 0.1)
        .to('.city-inner', { opacity: 0, yPercent: -9, duration: 0.14, ease: 'power1.in' }, 0.86);

      // live timecode + street address readout tied to scroll
      ScrollTrigger.create({
        trigger: '#city',
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: (self) => {
          const p = self.progress;
          const mins = 18 * 60 + 42 + p * 310;
          const hh = Math.floor(mins / 60) % 24;
          const mm = Math.floor(mins % 60);
          const ss = Math.floor(((mins % 1) * 60) % 60);
          if (clockRef.current) clockRef.current.textContent = `${pad2(hh)}:${pad2(mm)}:${pad2(ss)}`;
        },
      });

      /* ---------- SCENE 03 — THE DATA ---------- */
      const data = gsap.timeline({
        defaults: { ease: 'power3.out' },
        scrollTrigger: { trigger: '#data', start: 'top top', end: 'bottom bottom', scrub: 0.7 },
      });
      data
        .fromTo('.data-kicker', { opacity: 0, y: -18 }, { opacity: 1, y: 0, duration: 0.08 }, 0.02)
        .fromTo('.data-line', { yPercent: 118 }, { yPercent: 0, duration: 0.24, stagger: 0.045 }, 0.08)
        .fromTo('.data-copy', { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.14 }, 0.28)
        .fromTo('.data-cell', { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.12, stagger: 0.03 }, 0.34)
        .fromTo('.data-rail', { scaleY: 0 }, { scaleY: 1, duration: 0.6, ease: 'none' }, 0.05)
        .to('.data-inner', { opacity: 0, yPercent: -8, duration: 0.14, ease: 'power1.in' }, 0.86);

      ScrollTrigger.create({
        trigger: '#data',
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: (self) => {
          const p = self.progress;
          const lat = 25.7617 + Math.sin(p * 6.2) * 0.012;
          const lng = -80.1918 + Math.cos(p * 4.4) * 0.016;
          if (coordRef.current) {
            coordRef.current.textContent = `${Math.abs(lat).toFixed(4)}° N — ${Math.abs(lng).toFixed(4)}° W`;
          }
        },
      });
    }, rootRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={rootRef}>
      {/* ============================ SCENE 01 — THE COAST ============================ */}
      <section id="coast" className="relative h-[150svh]" aria-label="Scene 01 — The Coast">
        <div className="sticky top-0 h-[100svh] overflow-hidden">
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-ink/85 via-ink/30 to-transparent" />
          <div className="coast-inner absolute inset-x-0 bottom-0 px-5 pb-16 md:px-9 md:pb-20 lg:px-14">
            <div className="coast-kicker flex items-center gap-3">
              <span className="h-px w-10 bg-coral" />
              <span className="t-mono text-peach">SCENE 01 — THE COAST</span>
            </div>
            <h2 className="t-display mt-4 text-[clamp(3rem,10.6vw,11rem)] leading-[0.84] text-cream drop-cap-shadow">
              <MaskWords text="FOLLOW THE COAST." wordClass="coast-word" />
            </h2>
            <div className="coast-rule mt-5 h-px w-full max-w-2xl origin-left bg-gradient-to-r from-cream/60 to-transparent" />
            <p className="coast-copy mt-5 max-w-lg text-base font-light leading-relaxed tracking-wide text-cream/85 md:text-lg">
              A coastal boulevard. An open ocean. A city waking up in gold. Keep moving and the street will tell you where to go.
            </p>
          </div>
          <aside className="coast-aside pointer-events-none absolute right-10 top-[22svh] hidden flex-col items-end gap-1.5 text-right md:flex">
            <span className="t-mono-sm text-cream/50">MILE MARKER</span>
            <span className="t-condensed text-2xl text-cream/90">000 → 012</span>
            <span className="mt-3 t-mono-sm text-cream/50">SUNSET</span>
            <span className="t-condensed text-2xl text-cream/90">18:42</span>
            <span className="mt-3 t-mono-sm text-cream/50">WIND</span>
            <span className="t-condensed text-2xl text-cream/90">04 KN</span>
          </aside>
        </div>
      </section>

      {/* ============================ SCENE 02 — THE CITY ============================ */}
      <section id="city" className="relative h-[150svh]" aria-label="Scene 02 — The City">
        <div className="sticky top-0 h-[100svh] overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-l from-ink/80 via-ink/25 to-transparent" />
          <div className="city-inner absolute inset-0 flex items-center">
            <div className="ml-auto w-full max-w-5xl px-5 text-right md:px-9 lg:px-14">
              <div className="city-kicker flex items-center justify-end gap-3">
                <span className="t-mono text-peach">SCENE 02 — THE CITY</span>
                <span className="h-px w-10 bg-coral" />
              </div>
              <h2 className="t-display mt-4 text-[clamp(3rem,10.2vw,10.5rem)] leading-[0.85] text-cream drop-cap-shadow">
                <span className="block overflow-hidden pb-[0.05em]">
                  <span className="city-line block">THE CITY</span>
                </span>
                <span className="block overflow-hidden pb-[0.05em]">
                  <span className="city-line block text-peach">AFTER DARK.</span>
                </span>
              </h2>
              <div className="mt-6 flex items-start justify-end gap-8">
                <p className="city-copy max-w-md text-base font-light leading-relaxed tracking-wide text-cream/85 md:text-lg">
                  Neon wakes up. Windows flicker on. The boulevard starts to move. Blue hour rolls in over the towers and the whole coast changes its tune.
                </p>
                <div className="city-clock hidden shrink-0 flex-col items-end gap-1 md:flex">
                  <span className="t-mono-sm text-cream/50">LOCAL TIME</span>
                  <span ref={clockRef} className="t-condensed text-4xl tabular-nums text-cream md:text-5xl">
                    18:42:00
                  </span>
                  <span className="relative mt-2 h-20 w-px overflow-hidden bg-cream/15">
                    <span className="city-meter absolute inset-0 origin-top bg-gradient-to-b from-coral to-gold" />
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================ SCENE 03 — THE DATA ============================ */}
      <section id="data" className="relative h-[160svh]" aria-label="Scene 03 — The Data">
        <div className="sticky top-0 h-[100svh] overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_50%,rgba(7,6,10,0.55),rgba(7,6,10,0.15)_65%,transparent)]" />
          <div className="data-inner absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
            <div className="data-kicker flex items-center gap-3">
              <span className="h-px w-8 bg-turquoise" />
              <span className="t-mono text-turquoise">SCENE 03 — THE DATA</span>
              <span className="h-px w-8 bg-turquoise" />
            </div>

            <h2 className="t-display mt-5 text-[clamp(2.6rem,8.6vw,9rem)] leading-[0.86] text-cream drop-cap-shadow">
              <span className="block overflow-hidden pb-[0.05em]">
                <span className="data-line block">EVERY LIGHT</span>
              </span>
              <span className="block overflow-hidden pb-[0.05em]">
                <span className="data-line block text-coral">IS A DATA POINT.</span>
              </span>
            </h2>

            <p className="data-copy mt-5 max-w-xl text-base font-light leading-relaxed tracking-wide text-cream/80 md:text-lg">
              Every street, every pulse, every pattern leaves a trace. Map the trace. Read the city. Turn noise into a decision.
            </p>

            <div className="data-signals mt-9 grid w-full max-w-3xl grid-cols-3 gap-px border border-cream/10 bg-cream/10">
              {[
                ['LIVE NODES', '04', 'DESTINATIONS MAPPED'],
                ['SIGNAL ARCS', '11', 'ROUTES ACROSS THE BAY'],
                ['DISTRICTS', '06', 'ZONES IN THE GRID'],
              ].map(([label, value, sub]) => (
                <div key={label} className="data-cell bg-ink/80 px-3 py-4 text-left backdrop-blur-sm md:px-5 md:py-5">
                  <div className="t-mono-sm text-cream/50">{label}</div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="font-display text-3xl leading-none text-cream md:text-5xl">{value}</span>
                    <span className="t-mono-sm hidden text-turquoise/90 sm:inline">{sub}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 flex items-center gap-3">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-turquoise opacity-70" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-turquoise" />
              </span>
              <span ref={coordRef} className="t-mono text-cream/70">
                25.7617° N — 80.1918° W
              </span>
              <span className="t-mono hidden text-cream/35 sm:inline">SIGNAL LOCKED</span>
            </div>
          </div>

          {/* side rails */}
          <div className="pointer-events-none absolute inset-y-[18svh] left-7 hidden w-px bg-cream/10 lg:block">
            <div className="data-rail h-full w-full origin-top bg-gradient-to-b from-turquoise/80 to-transparent" />
          </div>
          <div className="pointer-events-none absolute inset-y-[18svh] right-7 hidden w-px bg-cream/10 lg:block">
            <div className="data-rail h-full w-full origin-top bg-gradient-to-b from-coral/80 to-transparent" />
          </div>
          <span className="t-mono-sm pointer-events-none absolute left-4 top-1/2 hidden -translate-y-1/2 -rotate-90 text-cream/35 lg:block">
            DATA LAYER — 03
          </span>
          <span className="t-mono-sm pointer-events-none absolute right-4 top-1/2 hidden -translate-y-1/2 rotate-90 text-cream/35 lg:block">
            VISTA BAY GRID — LIVE
          </span>
        </div>
      </section>
    </div>
  );
}
