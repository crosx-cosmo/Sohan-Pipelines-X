import * as React from 'react';
import { cn } from '@/lib/utils';

interface AquaticWaveDividerProps {
  className?: string;
  variant?: 'section' | 'cta';
}

/**
 * Multi-layered translucent flowing aquatic wave divider.
 * Uses GPU-accelerated horizontal translation for a calm, continuous hydro-dynamic wave effect.
 */
export function AquaticWaveDivider({
  className,
  variant = 'section',
}: AquaticWaveDividerProps) {
  const isCta = variant === 'cta';

  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-x-0 bottom-0 overflow-hidden leading-none select-none',
        isCta ? 'h-12 sm:h-16 opacity-35' : 'h-8 sm:h-11 opacity-75 dark:opacity-90',
        className
      )}
    >
      {/* Back Slow Wave Layer */}
      <svg
        viewBox="0 0 1440 80"
        fill="none"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 w-[200%] h-full animate-aquatic-wave-slow"
      >
        <path
          d="M0,36 C240,74 480,-2 720,36 C960,74 1200,-2 1440,36 L1440,80 L0,80 Z"
          className={
            isCta
              ? 'fill-sky-300/30'
              : 'fill-sky-500/[0.07] dark:fill-sky-400/[0.12]'
          }
        />
      </svg>

      {/* Front Luminous Wave Crest Layer */}
      <svg
        viewBox="0 0 1440 80"
        fill="none"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 w-[200%] h-full animate-aquatic-wave-fast"
      >
        <path
          d="M0,48 C320,8 400,72 720,44 C1040,16 1120,72 1440,48 L1440,80 L0,80 Z"
          className={
            isCta
              ? 'fill-cyan-200/25'
              : 'fill-primary/[0.06] dark:fill-cyan-400/[0.10]'
          }
        />
        <path
          d="M0,48 C320,8 400,72 720,44 C1040,16 1120,72 1440,48"
          strokeWidth="1.5"
          className={
            isCta
              ? 'stroke-sky-200/50'
              : 'stroke-sky-500/25 dark:stroke-sky-400/40'
          }
        />
      </svg>
    </div>
  );
}
