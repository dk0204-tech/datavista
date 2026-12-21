import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { createLandingWorld, type LandingWorld } from '../../engine/landingWorld';
import { useEnvironment } from '../../hooks/useEnvironment';
import { useSound } from '../../context/SoundContext';
import { SITE, type ActId } from '../../data/site';
import { BootScreen } from './BootScreen';
import { HeroOverlay } from './HeroOverlay';
import { LandingHud } from './LandingHud';
import { ActsOverlay } from './ActsOverlay';
import { MissionsSection } from './MissionsSection';
import { EnterSection } from './EnterSection';
import { FallbackBackdrop } from './FallbackBackdrop';

gsap.registerPlugin(ScrollTrigger);

/**
 * Maps the page scroll position to the engine's world progress (0..0.98).
 * Track layout: hero 100svh, then coast 150svh, city 150svh, data 160svh.
 * The engine moves only a little through the hero, then through coast -> city -> data.
 */
function mapScrollToWorld(y: number, trackTop: number, range: number): number {
  const seg = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, Math.max(0, t));
  if (y <= trackTop) return seg(0.02, 0.14, y / Math.max(1, trackTop));
  const s = Math.min(1, Math.max(0, (y - trackTop) / Math.max(1, range)));
  const coastEnd = 150 / 460;
  const cityEnd = 300 / 460;
  if (s <= coastEnd) return seg(0.14, 0.4, s / coastEnd);
  if (s <= cityEnd) return seg(0.4, 0.66, (s - coastEnd) / (cityEnd - coastEnd));
  return seg(0.66, 0.98, (s - cityEnd) / (1 - cityEnd));
}

type Phase = 'boot' | 'intro' | 'ready';

export default function LandingPage() {
  const navigate = useNavigate();
  const env = useEnvironment();
  const { play } = useSound();

  // `?skipintro` jumps straight to the interactive hero (useful for returning visitors and QA).
  const skipIntroRef = useRef<boolean>(
    env.reducedMotion || new URLSearchParams(window.location.search).has('skipintro'),
  );
  const skipIntro = skipIntroRef.current;
  const [phase, setPhase] = useState<Phase>(() => (skipIntro ? 'ready' : 'boot'));
  const phaseRef = useRef<Phase>(phase);
  phaseRef.current = phase;

  const [bootProgress, setBootProgress] = useState(0);
  const [bootHidden, setBootHidden] = useState(skipIntro);
  const [bootMounted, setBootMounted] = useState(!skipIntro);
  const [activeAct, setActiveAct] = useState('hero');
  const [engineFailed, setEngineFailed] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const railFillRef = useRef<HTMLDivElement>(null);
  const wipeRef = useRef<HTMLDivElement>(null);

  const worldRef = useRef<LandingWorld | null>(null);
  const lenisRef = useRef<Lenis | null>(null);
  const engineReadyRef = useRef(false);
  const bootFinishedRef = useRef(false);
  const leavingRef = useRef(false);

  const useCanvas = env.use3D && !engineFailed;

  /* ------------------------------------------------------------------ */
  /*  Scroll lock + reset                                                */
  /* ------------------------------------------------------------------ */
  useEffect(() => {
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (env.reducedMotion) return;
    const lenis = new Lenis({
      lerp: 0.085,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.5,
      smoothWheel: true,
    });
    lenisRef.current = lenis;
    if (phaseRef.current !== 'ready') lenis.stop();
    const onScroll = () => ScrollTrigger.update();
    lenis.on('scroll', onScroll);
    const raf = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(raf);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [env.reducedMotion]);

  useEffect(() => {
    const lenis = lenisRef.current;
    if (!lenis) return;
    if (phase === 'ready') lenis.start();
    else lenis.stop();
  }, [phase]);

  /* ------------------------------------------------------------------ */
  /*  WebGL world                                                        */
  /* ------------------------------------------------------------------ */
  useEffect(() => {
    if (!useCanvas) {
      engineReadyRef.current = true;
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    let world: LandingWorld | null = null;
    try {
      world = createLandingWorld(canvas, { tier: env.tier });
    } catch (err) {
      console.warn('DATAVISTA: WebGL world unavailable — using the cinematic image fallback.', err);
      engineReadyRef.current = true;
      setEngineFailed(true);
      return;
    }
    worldRef.current = world;
    world.setScroll(0.02);
    engineReadyRef.current = true;
    return () => {
      world?.dispose();
      worldRef.current = null;
    };
  }, [useCanvas, env.tier]);

  /* ------------------------------------------------------------------ */
  /*  FRAME 01 — boot                                                    */
  /* ------------------------------------------------------------------ */
  const finishBoot = useCallback(() => {
    if (bootFinishedRef.current) return;
    bootFinishedRef.current = true;
    setPhase('intro');
    setBootHidden(true);
    window.setTimeout(() => setBootMounted(false), 800);
  }, []);

  useEffect(() => {
    if (phase !== 'boot') return;
    const start = performance.now();
    const minDuration = 1700;
    let assetOk = false;
    const img = new Image();
    img.onload = () => (assetOk = true);
    img.onerror = () => (assetOk = true);
    img.src = '/assets/scenes/coast-sunset.jpg';
    let raf = 0;
    const step = (now: number) => {
      const elapsed = now - start;
      const t = elapsed / minDuration;
      const ready = assetOk && engineReadyRef.current;
      if (ready && t >= 1) {
        setBootProgress(1);
        finishBoot();
        return;
      }
      const p = ready ? Math.min(0.99, t) : Math.min(0.9, t * 0.9);
      setBootProgress(p);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [phase, finishBoot]);

  /* ------------------------------------------------------------------ */
  /*  FRAMES 02–04 — opening dolly, title reveal, invitation             */
  /* ------------------------------------------------------------------ */
  useLayoutEffect(() => {
    if (phase !== 'intro') return;
    const ctx = gsap.context(() => {
      const introState = { t: 0 };
      const tl = gsap.timeline({
        defaults: { ease: 'power3.out' },
        onComplete: () => setPhase('ready'),
      });
      tl.set('.hero-char', { yPercent: 116, rotate: 6 })
        .set(['.hero-sub', '.hero-invite', '.hero-cta', '.hero-scroll'], { opacity: 0 })
        .set('.hero-corner', { opacity: 0 })
        .set('.hero-rule', { scaleX: 0 })
        .to(introState, {
          t: 1,
          duration: 4.6,
          ease: 'power2.inOut',
          onUpdate: () => worldRef.current?.setIntro(introState.t),
        }, 0)
        .to('.letterbox-top', { yPercent: -100, duration: 1.5, ease: 'power3.inOut' }, 0.35)
        .to('.letterbox-bottom', { yPercent: 100, duration: 1.5, ease: 'power3.inOut' }, 0.35)
        .to('.hero-char', { yPercent: 0, rotate: 0, duration: 1.5, stagger: 0.06, ease: 'expo.out' }, 1.25)
        .call(() => worldRef.current?.pulseCA(0.012), undefined, 1.3)
        .to('.hero-rule', { scaleX: 1, duration: 1.3, ease: 'power2.inOut' }, 2.35)
        .fromTo('.hero-sub', { y: 22, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9 }, 2.5)
        .fromTo('.hero-invite', { y: 22, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9 }, 3.05)
        .fromTo('.hero-cta', { y: 22, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9 }, 3.4)
        .to('.hero-corner', { opacity: 0.85, duration: 0.8, stagger: 0.1 }, 3.6)
        .to('.hero-scroll', { opacity: 1, duration: 0.8 }, 3.9)
        .call(() => worldRef.current?.pulseFlash(0.14), undefined, 3.0);
      return () => tl.kill();
    }, rootRef);
    return () => ctx.revert();
  }, [phase]);

  // In case the intro never ran (reduced motion / ?skipintro), jump the camera to the hero framing.
  useEffect(() => {
    if (phase === 'ready') worldRef.current?.setIntro(1);
  }, [phase]);

  useEffect(() => {
    if (phase === 'ready') {
      requestAnimationFrame(() => ScrollTrigger.refresh());
    }
  }, [phase]);

  /* ------------------------------------------------------------------ */
  /*  Scroll orchestration                                               */
  /* ------------------------------------------------------------------ */
  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      // page scroll -> world camera
      ScrollTrigger.create({
        trigger: '#stage-track',
        start: 'top bottom',
        end: 'bottom bottom',
        onUpdate: (self) => {
          const track = document.getElementById('stage-track');
          if (!track) return;
          const y = self.scroll();
          const trackTop = track.offsetTop;
          const range = Math.max(1, track.offsetHeight - window.innerHeight);
          worldRef.current?.setScroll(mapScrollToWorld(y, trackTop, range));
          if (railFillRef.current) {
            railFillRef.current.style.transform = `scaleY(${Math.min(1, Math.max(0.06, self.progress * 0.8 + 0.1))})`;
          }
        },
        onLeave: () => worldRef.current?.setScroll(0.98),
      });

      // active scene for the HUD rail
      SITE.acts.forEach((act) => {
        const el = document.getElementById(act.id);
        if (!el) return;
        ScrollTrigger.create({
          trigger: el,
          start: 'top 60%',
          end: 'bottom 40%',
          onToggle: (self) => {
            if (self.isActive) setActiveAct(act.id);
          },
        });
      });

      // hero drifts away as the journey begins
      gsap.to('#hero-inner', {
        yPercent: -16,
        opacity: 0.1,
        ease: 'none',
        scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true },
      });

    }, rootRef);

    const refresh = () => ScrollTrigger.refresh();
    const raf = requestAnimationFrame(refresh);
    if (document.fonts?.ready) void document.fonts.ready.then(refresh);
    window.addEventListener('load', refresh);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('load', refresh);
      ctx.revert();
    };
  }, [env.reducedMotion]);

  /* ------------------------------------------------------------------ */
  /*  Pointer -> camera parallax                                         */
  /* ------------------------------------------------------------------ */
  useEffect(() => {
    if (env.reducedMotion || env.isTouch) return;
    const onMove = (e: PointerEvent) => {
      worldRef.current?.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [env.reducedMotion, env.isTouch]);
  /* ------------------------------------------------------------------ */
  /*  Navigation helpers                                                 */
  /* ------------------------------------------------------------------ */
  const scrollToId = useCallback(
    (id: string) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (lenisRef.current) {
        lenisRef.current.scrollTo(el, {
          duration: id === 'hero' ? 2.6 : 1.8,
          easing: (t: number) => 1 - Math.pow(1 - t, 3),
        });
      } else {
        el.scrollIntoView({ behavior: env.reducedMotion ? 'auto' : 'smooth', block: 'start' });
      }
    },
    [env.reducedMotion],
  );

  const handleBegin = useCallback(() => {
    play('click');
    worldRef.current?.pulseCA(0.01);
    scrollToId('coast');
  }, [play, scrollToId]);

  const handleNavigate = useCallback(
    (id: ActId) => {
      play('click');
      scrollToId(id);
    },
    [play, scrollToId],
  );

  const handleBackToTop = useCallback(() => {
    play('click');
    scrollToId('hero');
  }, [play, scrollToId]);

  const handleEnter = useCallback(() => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    play('confirm');
    worldRef.current?.pulseCA(0.02);
    worldRef.current?.pulseFlash(0.32);
    const overlay = wipeRef.current;
    const go = () => navigate('/access');
    if (overlay && !env.reducedMotion) {
      gsap
        .timeline({ onComplete: go })
        .set(overlay, { display: 'flex' })
        .fromTo(overlay, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.62, ease: 'power4.inOut' })
        .fromTo('.wipe-mark', { yPercent: 115 }, { yPercent: 0, duration: 0.45, ease: 'power3.out' }, '-=0.22');
    } else {
      go();
    }
  }, [env.reducedMotion, navigate, play]);

  return (
    <div ref={rootRef} className="relative bg-ink text-cream">
      {/* ---------- Fixed world layer ---------- */}
      <div className="fixed inset-0 z-0">
        {useCanvas ? (
          <canvas ref={canvasRef} className="block h-full w-full" aria-hidden="true" />
        ) : (
          <FallbackBackdrop reduced={env.reducedMotion} />
        )}
      </div>

      {/* ---------- Cinematic overlays ---------- */}
      <div className="pointer-events-none fixed inset-0 z-10 bg-[radial-gradient(ellipse_at_center,transparent_52%,rgba(7,6,10,0.5)_100%)]" />
      <div className="grain pointer-events-none fixed inset-0 z-10 overflow-hidden" />
      {!env.reducedMotion && (
        <>
          <div className="letterbox-top pointer-events-none fixed inset-x-0 top-0 z-30 h-[6svh] bg-black" />
          <div className="letterbox-bottom pointer-events-none fixed inset-x-0 bottom-0 z-30 h-[6svh] bg-black" />
        </>
      )}

      <LandingHud visible={phase !== 'boot'} activeAct={activeAct} onNavigate={handleNavigate} railFillRef={railFillRef} />

      {/* ---------- Scroll content ---------- */}
      <main className="relative z-20">
        <section id="hero" ref={heroRef} className="relative h-[100svh] min-h-[520px]" aria-label="DATAVISTA — Arrival">
          <div id="hero-inner" className="h-full w-full">
            <HeroOverlay onBegin={handleBegin} concealed={phase === 'boot'} />
          </div>
        </section>

        <div id="stage-track">
          <ActsOverlay />
        </div>

        <MissionsSection />
        <EnterSection onEnter={handleEnter} onBackToTop={handleBackToTop} />
      </main>

      {/* ---------- Frame 01 ---------- */}
      {bootMounted && <BootScreen progress={bootProgress} hidden={bootHidden} />}

      {/* ---------- Stage transition wipe ---------- */}
      <div
        ref={wipeRef}
        className="fixed inset-0 z-[90] hidden items-center justify-center bg-gradient-to-b from-burgundy-deep via-burgundy to-coral"
        aria-hidden="true"
      >
        <div className="overflow-hidden px-4 text-center">
          <div className="wipe-mark font-display text-[clamp(2.4rem,9vw,7rem)] leading-none tracking-[0.12em] text-cream">DATAVISTA</div>
          <div className="t-mono mt-4 text-cream/80">ENTERING ACCESS TERMINAL — STAGE 02</div>
        </div>
      </div>
    </div>
  );
}
