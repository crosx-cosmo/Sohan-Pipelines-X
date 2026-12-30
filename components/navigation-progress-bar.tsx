'use client';

import * as React from 'react';
import { motion } from 'motion/react';
import { usePathname, useSearchParams } from 'next/navigation';
import { luxuryEasing } from '@/lib/motion';

/**
 * Compositor-only route navigation progress bar using GPU scaleX transform.
 * Zero layout thrashing during SPA transitions.
 */
export function NavigationProgressBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [visible, setVisible] = React.useState(false);
  const [progress, setProgress] = React.useState(0);

  const timerRef = React.useRef<NodeJS.Timeout | null>(null);
  const safetyTimeoutRef = React.useRef<NodeJS.Timeout | null>(null);
  const activeNavigationRef = React.useRef(false);

  const clearTimers = React.useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (safetyTimeoutRef.current) clearTimeout(safetyTimeoutRef.current);
  }, []);

  const completeProgress = React.useCallback(() => {
    clearTimers();
    activeNavigationRef.current = false;
    setProgress(1);

    timerRef.current = setTimeout(() => {
      setVisible(false);
      timerRef.current = setTimeout(() => {
        setProgress(0);
      }, 200);
    }, 150);
  }, [clearTimers]);

  const startProgress = React.useCallback(() => {
    clearTimers();
    activeNavigationRef.current = true;
    setVisible(true);
    setProgress(0.18);

    timerRef.current = setTimeout(() => {
      setProgress(0.48);
      timerRef.current = setTimeout(() => {
        setProgress(0.76);
        timerRef.current = setTimeout(() => {
          setProgress(0.9);
        }, 280);
      }, 220);
    }, 100);

    safetyTimeoutRef.current = setTimeout(() => {
      completeProgress();
    }, 6000);
  }, [clearTimers, completeProgress]);

  React.useEffect(() => {
    if (activeNavigationRef.current) {
      completeProgress();
    }
  }, [pathname, searchParams, completeProgress]);

  React.useEffect(() => {
    const handleDocumentClick = (e: MouseEvent) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;

      const target = (e.target as HTMLElement)?.closest('a');
      if (!target) return;

      const href = target.getAttribute('href');
      if (!href) return;

      if (
        target.getAttribute('target') === '_blank' ||
        target.getAttribute('download') ||
        href.startsWith('http://') ||
        href.startsWith('https://') ||
        href.startsWith('mailto:') ||
        href.startsWith('tel:') ||
        href.startsWith('#')
      ) {
        return;
      }

      const url = new URL(target.href, window.location.href);
      const isSamePath =
        url.pathname === window.location.pathname &&
        url.search === window.location.search;

      if (isSamePath && url.hash) return;

      if (url.origin === window.location.origin && !isSamePath) {
        startProgress();
      }
    };

    const handlePopState = () => {
      startProgress();
    };

    document.addEventListener('click', handleDocumentClick, { capture: true });
    window.addEventListener('popstate', handlePopState);

    return () => {
      document.removeEventListener('click', handleDocumentClick, { capture: true });
      window.removeEventListener('popstate', handlePopState);
      clearTimers();
    };
  }, [startProgress, clearTimers]);

  if (!visible && progress === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 z-[9999] h-[3px] pointer-events-none overflow-hidden"
    >
      <motion.div
        initial={{ scaleX: 0, opacity: 1 }}
        animate={{ scaleX: progress, opacity: visible ? 1 : 0 }}
        transition={{
          scaleX: { duration: progress === 1 ? 0.14 : 0.24, ease: luxuryEasing },
          opacity: { duration: 0.18, ease: 'easeOut' },
        }}
        className="h-full w-full origin-left bg-gradient-to-r from-[#003E9E] via-[#0EA5E9] to-[#2DD4BF] shadow-[0_0_10px_rgba(56,189,248,0.75)]"
      />
    </div>
  );
}
