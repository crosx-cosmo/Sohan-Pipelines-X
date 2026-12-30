'use client';

import * as React from 'react';

interface WaterRipple {
  id: number;
  x: number;
  y: number;
}

/**
 * Global interactive water-drop ripple effect when clicking or tapping
 * interactive elements (buttons, links, cards, inputs).
 * Purely decorative (pointer-events: none) and respects prefers-reduced-motion.
 */
export function AquaticClickRipple() {
  const [ripples, setRipples] = React.useState<WaterRipple[]>([]);
  const nextIdRef = React.useRef(1);

  React.useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mediaQuery.matches) return;

    const handlePointerDown = (e: PointerEvent) => {
      // Only trigger on primary mouse click or touch
      if (e.button !== 0 && e.pointerType === 'mouse') return;

      const target = e.target as HTMLElement | null;
      const interactive = target?.closest(
        'button, a, [role="button"], input, select, summary, .hover-lift'
      );
      if (!interactive) return;

      const id = nextIdRef.current++;
      const x = e.clientX;
      const y = e.clientY;

      setRipples((prev) => [...prev.slice(-4), { id, x, y }]);

      window.setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== id));
      }, 680);
    };

    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    return () => window.removeEventListener('pointerdown', handlePointerDown);
  }, []);

  if (ripples.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[9990] pointer-events-none overflow-hidden"
    >
      {ripples.map((ripple) => (
        <span
          key={ripple.id}
          style={{
            left: ripple.x,
            top: ripple.y,
          }}
          className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
        >
          {/* Outer Expanding Water Ring */}
          <span className="block h-16 w-16 rounded-full border border-sky-400/65 dark:border-sky-300/75 shadow-[0_0_14px_rgba(56,189,248,0.45)] animate-aquatic-ripple-outer" />
          {/* Secondary Inner Concentric Ripple */}
          <span className="absolute inset-2 rounded-full border border-cyan-300/55 dark:border-cyan-200/65 animate-aquatic-ripple-inner" />
        </span>
      ))}
    </div>
  );
}
