import { cn } from '../../lib/utils';

interface BootScreenProps {
  progress: number;
  hidden: boolean;
}

/** FRAME 01 — black screen, identity forming, cinematic loading indicator. */
export function BootScreen({ progress, hidden }: BootScreenProps) {
  const pct = Math.round(progress * 100);
  return (
    <div
      className={cn(
        'fixed inset-0 z-[80] flex flex-col items-center justify-center bg-[#050408] transition-opacity duration-700 ease-out',
        hidden && 'pointer-events-none opacity-0',
      )}
      role="status"
      aria-live="polite"
      aria-label={`Loading DATAVISTA — ${pct} percent`}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between px-5 py-5 md:px-8">
        <span className="t-mono-sm text-cream/35">FRAME 01 / 04</span>
        <span className="t-mono-sm text-cream/35">VISTA BAY NETWORK</span>
      </div>

      <div className="t-mono-sm text-cream/40">DATAVISTA // ESTABLISHING UPLINK</div>

      <div className="mt-6 select-none overflow-hidden px-4">
        <div
          className="font-display text-[clamp(2.4rem,9vw,7rem)] leading-none text-cream/95 transition-all duration-300 ease-out"
          style={{ letterSpacing: `${0.46 - progress * 0.3}em`, opacity: 0.35 + progress * 0.65 }}
        >
          DATAVISTA
        </div>
      </div>

      <div className="mt-9 flex w-[min(340px,72vw)] items-center gap-4">
        <div className="relative h-px flex-1 overflow-hidden bg-cream/15">
          <div
            className="absolute inset-0 origin-left bg-gradient-to-r from-burgundy via-coral to-gold"
            style={{ transform: `scaleX(${Math.max(0.02, progress)})` }}
          />
          <div className="absolute -top-[2px] h-[5px] w-16 animate-shimmer bg-[linear-gradient(90deg,transparent,rgba(255,220,180,0.55),transparent)] bg-[length:200%_100%]" />
        </div>
        <span className="t-mono w-12 text-right text-cream/70">{String(pct).padStart(3, '0')}</span>
      </div>

      <div className="t-mono-sm mt-4 h-4 text-cream/40">
        {progress < 0.995 ? 'MAPPING THE COAST — STAND BY' : 'SIGNAL LOCKED — WELCOME TO VISTA BAY'}
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between px-5 py-5 md:px-8">
        <span className="t-mono-sm text-cream/35">THE DATA ANALYTICS CLUB · MIT MANIPAL</span>
        <span className="t-mono-sm hidden text-cream/35 sm:block">25.7617° N — 80.1918° W</span>
      </div>
    </div>
  );
}
