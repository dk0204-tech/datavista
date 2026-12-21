import { Link } from 'react-router-dom';
import { Magnetic } from '../ui/Magnetic';
import { cn } from '../../lib/utils';

interface HeroOverlayProps {
  onBegin: () => void;
  /** Hide content while the boot screen is still covering it. */
  concealed: boolean;
}

const TITLE = 'DATAVISTA';

/** Frames 03 + 04 — massive title reveal, the invitation, and the ENTER interaction. */
export function HeroOverlay({ onBegin, concealed }: HeroOverlayProps) {
  return (
    <div className={cn('relative h-full w-full overflow-hidden', concealed && 'invisible')}>
      {/* legibility gradients */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/60" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_115%,rgba(255,120,80,0.22),transparent_58%)]" />

      {/* frame HUD corners */}
      <div className="hero-corner t-mono absolute left-5 top-[22px] text-cream/80 md:left-9 md:top-[26px]">
        <span className="text-coral">●</span> LIVE FEED — VISTA BAY
      </div>
      <div className="hero-corner t-mono absolute right-5 top-[22px] hidden text-cream/80 sm:block md:right-9 md:top-[26px]">
        FRAME 03 / 04 — ARRIVAL
      </div>
      <div className="hero-corner t-mono absolute bottom-6 left-5 hidden text-cream/70 md:block md:left-9">
        25.7617° N — 80.1918° W · ELEV 02 M
      </div>

      {/* main title block */}
      <div className="absolute inset-x-0 bottom-[15svh] px-5 md:bottom-[13svh] md:px-9 lg:px-12">
        <div className="hero-title-line overflow-hidden pb-[0.06em]">
          <h1
            aria-label="DATAVISTA"
            className="t-display flex whitespace-nowrap text-[clamp(4rem,19.4vw,23rem)] leading-[0.8] tracking-[-0.005em] text-cream drop-cap-shadow"
          >
            {TITLE.split('').map((ch, i) => (
              <span key={i} className="inline-block overflow-hidden pb-[0.04em]" aria-hidden="true">
                <span className={cn('hero-char inline-block will-change-transform', i === 4 && 'text-peach')}>{ch}</span>
              </span>
            ))}
          </h1>
        </div>

        <div className="hero-rule mt-4 h-px w-full origin-left bg-gradient-to-r from-cream/70 via-coral/50 to-transparent md:mt-5" />

        <div className="mt-5 flex flex-col gap-6 md:mt-6 md:flex-row md:items-end md:justify-between md:gap-10">
          <div className="min-w-0">
            <p className="hero-sub t-condensed text-[11px] tracking-[0.32em] text-cream/90 md:text-sm md:tracking-[0.36em]">
              THE DATA ANALYTICS CLUB <span className="text-coral">—</span> MIT MANIPAL
            </p>
            <p className="hero-invite t-condensed mt-3 text-[13px] tracking-[0.4em] text-peach md:mt-4 md:text-lg md:tracking-[0.44em]">
              THE CITY IS YOURS TO EXPLORE.
            </p>
          </div>

          <div className="hero-cta flex flex-wrap items-center gap-x-6 gap-y-4">
            <Magnetic>
              <button type="button" onClick={onBegin} className="btn-primary" data-cursor="ENTER">
                ENTER DATA VISTA
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                  <path d="M7 1v11M2.5 7.5 7 12l4.5-4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </Magnetic>
            <Link
              to="/access"
              className="t-mono text-cream/70 underline decoration-cream/25 underline-offset-[6px] transition-colors hover:text-cream"
              data-cursor="ACCESS"
            >
              ACCESS PORTAL →
            </Link>
          </div>
        </div>
      </div>

      {/* scroll cue */}
      <div className="hero-scroll pointer-events-none absolute bottom-[calc(6svh+14px)] right-6 hidden flex-col items-center gap-3 md:flex">
        <span className="t-mono-sm [writing-mode:vertical-rl] text-cream/70">SCROLL TO DRIVE</span>
        <span className="relative h-16 w-px overflow-hidden bg-cream/20">
          <span className="absolute inset-x-0 top-0 h-1/2 animate-[cue-drop_1.9s_cubic-bezier(0.65,0,0.35,1)_infinite] bg-coral" />
        </span>
        <style>{`@keyframes cue-drop { 0% { transform: translateY(-110%); } 60%, 100% { transform: translateY(220%); } }`}</style>
      </div>
    </div>
  );
}
