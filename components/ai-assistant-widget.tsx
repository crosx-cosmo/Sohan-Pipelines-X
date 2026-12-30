'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import { AnimatePresence, motion } from 'motion/react';
import { Sparkles, MessageSquareText, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { snappySpring, tapPress } from '@/lib/motion';

const AiAssistantPanel = dynamic(() => import('@/components/ai-assistant-panel'), {
  ssr: false,
  loading: () => (
    <div className="fixed bottom-20 right-3 left-3 sm:left-auto sm:right-5 md:bottom-20 md:right-6 sm:w-[25rem] md:w-[26.25rem] h-[21.25rem] z-50 rounded-2xl border border-border/80 bg-card/95 backdrop-blur-md shadow-2xl flex flex-col items-center justify-center gap-3 p-6">
      <div className="h-10 w-10 rounded-xl bg-primary/15 text-primary flex items-center justify-center animate-pulse">
        <Sparkles className="h-5 w-5" />
      </div>
      <p className="text-xs font-medium text-muted-foreground">
        Opening SOHAN PIPELINES AI Assistant...
      </p>
    </div>
  ),
});

export function AiAssistantWidget() {
  const [isOpen, setIsOpen] = React.useState(false);
  const [hasInteracted, setHasInteracted] = React.useState(false);

  const handleToggle = () => {
    setHasInteracted(true);
    setIsOpen((prev) => !prev);
  };

  const handleClose = () => {
    setIsOpen(false);
  };

  return (
    <>
      <AnimatePresence>
        {hasInteracted && isOpen && (
          <AiAssistantPanel onClose={handleClose} onMinimize={handleClose} />
        )}
      </AnimatePresence>

      {/* Fixed Floating AI Assistant Trigger Button — Positioned above MobileQuickBar on mobile */}
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.92 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ delay: 0.2, ...snappySpring }}
        className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-40 print:hidden"
      >
        <motion.button
          type="button"
          onClick={handleToggle}
          whileHover={{ scale: 1.03, y: -2 }}
          whileTap={tapPress}
          transition={snappySpring}
          aria-expanded={isOpen}
          aria-label={
            isOpen
              ? 'Close SOHAN PIPELINES AI Customer Assistant'
              : 'Open SOHAN PIPELINES AI Customer Assistant'
          }
          className={cn(
            'group relative flex items-center gap-2.5 rounded-full border px-3.5 py-2.5 md:px-4 md:py-3 shadow-lg transition-[color,background-color,border-color] duration-200 cursor-pointer',
            isOpen
              ? 'border-border/80 bg-card text-foreground shadow-md'
              : 'border-primary/25 bg-primary text-primary-foreground shadow-primary/25 hover:shadow-xl hover:shadow-primary/30'
          )}
        >
          {!isOpen && (
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-300 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
            </span>
          )}

          <AnimatePresence mode="wait" initial={false}>
            {isOpen ? (
              <motion.span
                key="close"
                initial={{ opacity: 0, rotate: -45 }}
                animate={{ opacity: 1, rotate: 0 }}
                exit={{ opacity: 0, rotate: 45 }}
                transition={{ duration: 0.14 }}
                className="flex items-center gap-2"
              >
                <X className="h-4 w-4 shrink-0" />
                <span className="text-xs font-semibold tracking-tight">Close Assistant</span>
              </motion.span>
            ) : (
              <motion.span
                key="open"
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92 }}
                transition={{ duration: 0.14 }}
                className="flex items-center gap-2"
              >
                <Sparkles className="h-4 w-4 shrink-0" />
                <span className="text-xs font-semibold tracking-tight">AI Assistant</span>
                <MessageSquareText className="hidden sm:inline-block h-3.5 w-3.5 opacity-80 shrink-0" />
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>
      </motion.div>
    </>
  );
}
