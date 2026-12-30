'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Languages } from 'lucide-react';
import { toast } from 'sonner';
import { useLanguage } from '@/lib/language-context';
import { cn } from '@/lib/utils';
import { snappySpring, tapPress } from '@/lib/motion';

interface LanguageToggleProps {
  className?: string;
  compact?: boolean;
}

export function LanguageToggle({
  className,
  compact = false,
}: LanguageToggleProps) {
  const { lang, setLang } = useLanguage();

  const handleSelect = (target: 'en' | 'bn') => {
    if (target === lang) return;
    setLang(target);
    if (target === 'bn') {
      toast.success('ভাষা বাংলা-তে পরিবর্তন করা হয়েছে (Bengali Active)', {
        description: 'এখন আপনি বাংলা ও ইংরেজি উভয় ভাষায় কোটাশন ও পরিষেবা দেখতে পাবেন।',
        duration: 2400,
      });
    } else {
      toast.success('Language switched to English', {
        description: 'All navigation, services, and WhatsApp quotes are now in English.',
        duration: 2200,
      });
    }
  };

  if (compact) {
    return (
      <motion.button
        type="button"
        whileTap={tapPress}
        onClick={() => handleSelect(lang === 'en' ? 'bn' : 'en')}
        aria-label={
          lang === 'en' ? 'Switch language to Bengali (বাংলা)' : 'Switch language to English'
        }
        title={
          lang === 'en' ? 'বাংলা ভাষায় দেখুন (Switch to Bengali)' : 'Switch to English'
        }
        className={cn(
          'inline-flex h-9 items-center gap-1.5 rounded-xl border border-border/80 dark:border-sky-300/40 bg-card dark:bg-[#102240] px-2.5 text-xs font-semibold text-foreground dark:text-white hover:border-primary/50 dark:hover:border-sky-300/70 hover:bg-muted/60 dark:hover:bg-[#162E54] transition-[color,background-color,border-color] duration-150 cursor-pointer select-none whitespace-nowrap shrink-0 overflow-hidden',
          className
        )}
      >
        <Languages className="h-3.5 w-3.5 text-[#003E9E] dark:text-sky-300 shrink-0" />
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={lang}
            initial={{ y: 6, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -6, opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="font-mono text-[0.6875rem] font-bold inline-block"
          >
            {lang === 'en' ? 'বাংলা' : 'EN'}
          </motion.span>
        </AnimatePresence>
      </motion.button>
    );
  }

  return (
    <div
      role="group"
      aria-label="Language Switcher"
      className={cn(
        'relative inline-flex items-center rounded-xl border border-border/80 dark:border-sky-300/40 bg-muted/50 dark:bg-[#081326] p-0.5 text-xs select-none shrink-0',
        className
      )}
    >
      {(['en', 'bn'] as const).map((code) => {
        const active = lang === code;
        return (
          <button
            key={code}
            type="button"
            onClick={() => handleSelect(code)}
            aria-pressed={active}
            className={cn(
              'relative px-2.5 py-1 rounded-lg text-[0.6875rem] font-bold transition-colors duration-150 cursor-pointer whitespace-nowrap z-10',
              active
                ? 'text-white dark:text-slate-950'
                : 'text-muted-foreground hover:text-foreground dark:hover:text-white'
            )}
          >
            {active && (
              <motion.span
                layoutId="langTogglePill"
                transition={snappySpring}
                className="absolute inset-0 rounded-lg bg-[#003E9E] dark:bg-sky-400 shadow-2xs -z-10"
              />
            )}
            {code === 'en' ? 'EN' : 'বাংলা'}
          </button>
        );
      })}
    </div>
  );
}
