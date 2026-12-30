'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'motion/react';
import { Phone, Calendar, ArrowRight } from 'lucide-react';
import { businessInfo } from '@/lib/business-info';
import { CartTriggerButton } from '@/components/cart-trigger-button';
import { useLanguage } from '@/lib/language-context';
import { luxuryEasing, tapPress } from '@/lib/motion';

export function MobileQuickBar() {
  const pathname = usePathname();
  const { t } = useLanguage();

  if (pathname === '/book') return null;

  return (
    <motion.div
      initial={{ y: 24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.3, ease: luxuryEasing }}
      className="fixed bottom-0 left-0 right-0 z-40 md:hidden bg-card/95 dark:bg-[#081326]/95 backdrop-blur-md border-t border-border/85 dark:border-sky-400/25 px-3 py-2.5 shadow-crisp-lg safe-bottom"
    >
      <div className="flex items-center gap-2 max-w-md mx-auto">
        <CartTriggerButton className="h-11 w-11 shrink-0 rounded-xl" />
        <motion.a
          whileTap={tapPress}
          href={`tel:${businessInfo.phone}`}
          className="flex-1 flex items-center justify-center gap-2 h-11 px-3 rounded-xl bg-card dark:bg-[#0E203D] border border-border/85 dark:border-sky-400/30 text-foreground dark:text-white font-semibold text-xs shadow-crisp-xs transition-[color,background-color,border-color] duration-150 hover:bg-muted/60"
        >
          <Phone className="h-3.5 w-3.5 text-primary dark:text-sky-400 shrink-0" />
          <span className="truncate">{t('callHotline')}</span>
        </motion.a>

        <motion.div whileTap={tapPress} className="flex-1 min-w-0">
          <Link
            href="/book"
            className="flex items-center justify-center gap-1.5 h-11 px-3 rounded-xl bg-gradient-to-r from-[#003E9E] via-[#0E56C8] to-[#1C64EC] dark:from-[#0E5AE0] dark:via-[#1B75FA] dark:to-[#0284C7] text-white font-semibold text-xs shadow-md shadow-primary/25 dark:border dark:border-sky-400/35 btn-sheen"
          >
            <Calendar className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{t('bookService')}</span>
            <ArrowRight className="h-3 w-3 shrink-0 opacity-90" />
          </Link>
        </motion.div>
      </div>
    </motion.div>
  );
}
