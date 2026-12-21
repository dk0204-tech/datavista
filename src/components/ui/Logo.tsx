import { cn } from '../../lib/utils';

interface LogoProps {
  className?: string;
  mark?: boolean;
}

/** Compact DATAVISTA wordmark used in HUD headers. */
export function Logo({ className, mark = true }: LogoProps) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      {mark && (
        <span className="relative grid h-6 w-6 place-items-center overflow-hidden rounded-[5px] bg-gradient-to-b from-burgundy via-coral to-gold">
          <span className="font-display text-[11px] leading-none text-cream" style={{ transform: 'translateY(0.5px)' }}>
            D
          </span>
        </span>
      )}
      <span className="font-display text-[15px] leading-none tracking-[0.14em] text-current">DATAVISTA</span>
    </span>
  );
}
