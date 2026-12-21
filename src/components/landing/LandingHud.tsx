import type { RefObject } from 'react';
import { Link } from 'react-router-dom';
import { SITE, type ActId } from '../../data/site';
import { cn } from '../../lib/utils';
import { Logo } from '../ui/Logo';
import { SoundToggle } from '../ui/SoundToggle';

interface LandingHudProps {
  visible: boolean;
  activeAct: string;
  onNavigate: (id: ActId) => void;
  railFillRef: RefObject<HTMLDivElement>;
}

/** GTA-style HUD: thin top strip + interactive scene rail. */
export function LandingHud({ visible, activeAct, onNavigate, railFillRef }: LandingHudProps) {
  return (
    <>
      <header
        className={cn(
          'pointer-events-none fixed inset-x-0 top-0 z-40 transition-opacity duration-700',
          visible ? 'opacity-100' : 'opacity-0',
        )}
      >
        <div className="pointer-events-auto flex items-center justify-between gap-4 bg-gradient-to-b from-ink/70 to-transparent px-5 py-3.5 md:px-9 md:py-4">
          <Link to="/" className="flex items-center gap-3 text-cream" aria-label="DATAVISTA home" data-cursor="HOME">
            <Logo />
            <span className="hidden h-4 w-px bg-cream/20 sm:block" />
            <span className="t-mono-sm hidden text-cream/60 sm:block">THE DATA ANALYTICS CLUB · MIT MANIPAL</span>
          </Link>
          <div className="flex items-center gap-3 md:gap-5">
            <SoundToggle />
            <span className="hidden h-4 w-px bg-cream/20 sm:block" />
            <Link
              to="/access"
              className="t-mono inline-flex items-center gap-2 border border-cream/25 px-3 py-2 text-cream/90 transition-colors hover:border-peach/80 hover:text-peach"
              data-cursor="LOGIN"
            >
              <span className="hidden sm:inline">ACCESS&nbsp;</span>PORTAL
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </header>

      {/* scene rail */}
      <nav
        aria-label="Scenes"
        className={cn(
          'fixed right-7 top-1/2 z-40 hidden -translate-y-1/2 items-stretch gap-5 transition-opacity duration-700 xl:flex',
          visible ? 'opacity-100' : 'opacity-0',
        )}
      >
        <div className="relative w-px bg-cream/15">
          <div ref={railFillRef} className="absolute inset-0 origin-top bg-gradient-to-b from-coral to-gold" style={{ transform: 'scaleY(0)' }} />
        </div>
        <ul className="flex flex-col gap-4">
          {SITE.acts.map((act) => {
            const active = activeAct === act.id;
            return (
              <li key={act.id}>
                <button
                  type="button"
                  onClick={() => onNavigate(act.id)}
                  data-cursor={act.label}
                  className={cn(
                    'group flex items-center gap-3 text-left transition-colors duration-300',
                    active ? 'text-cream' : 'text-cream/40 hover:text-cream/85',
                  )}
                >
                  <span className="t-mono-sm tabular-nums">{act.index}</span>
                  <span className={cn('h-px transition-all duration-500', active ? 'w-7 bg-coral' : 'w-3 bg-cream/30 group-hover:w-5')} />
                  <span className="t-mono-sm">{act.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
