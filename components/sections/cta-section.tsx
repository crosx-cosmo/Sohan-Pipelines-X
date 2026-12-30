'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowRight, Phone, Clock, ShieldCheck, CheckCircle2, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AquaticWaveDivider } from '@/components/ui/aquatic-wave-divider';
import { businessInfo } from '@/lib/business-info';
import { useLanguage } from '@/lib/language-context';

export function CtaSection() {
  const { t } = useLanguage();

  return (
    <section className="py-16 lg:py-24 relative overflow-hidden">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 22 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 'some' }}
          transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
          className="relative overflow-hidden rounded-3xl border border-[#003E9E]/30 dark:border-sky-400/35 bg-gradient-to-br from-[#071936] via-[#003E9E] to-[#1C64EC] dark:from-[#06152D] dark:via-[#0B3B8C] dark:to-[#0284C7] p-8 sm:p-12 lg:p-16 text-center text-white shadow-crisp-lg dark:shadow-[0_16px_42px_-8px_rgba(14,165,233,0.32)] render-crisp"
        >
          {/* Aquatic Caustic Radial Lighting */}
          <div className="absolute inset-0 pointer-events-none opacity-25">
            <div className="absolute -top-24 left-1/4 h-80 w-80 rounded-full bg-sky-300 blur-3xl animate-aquatic-caustics" />
            <div className="absolute -bottom-24 right-1/4 h-80 w-80 rounded-full bg-cyan-300 blur-3xl animate-aquatic-caustics" />
          </div>

          <div className="relative z-10 max-w-3xl mx-auto space-y-6">
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-semibold uppercase tracking-[0.065em] text-sky-200">
              <CheckCircle2 className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
              <span>{t('ctaBadge')}</span>
            </div>

            <h2 className="font-display text-2xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-tight text-balance">
              {t('ctaHeading')}
            </h2>

            <p className="text-white/95 text-sm sm:text-base lg:text-lg leading-relaxed max-w-2xl mx-auto text-pretty font-normal tracking-[0.002em]">
              {t('ctaDesc')}
            </p>

            {/* High-Intent Dual CTAs */}
            <div className="pt-2 flex flex-col sm:flex-row gap-3 sm:gap-3.5 justify-center items-stretch sm:items-center max-w-lg sm:max-w-none mx-auto">
              <motion.div
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="w-full sm:w-auto"
              >
                <Button
                  asChild
                  size="lg"
                  className="w-full sm:w-auto h-12 px-6 sm:px-7 font-bold text-sm !bg-none !bg-white !text-[#071936] hover:!bg-sky-50 !border-white rounded-xl shadow-xl shadow-black/20 group whitespace-nowrap justify-center"
                >
                  <Link href="/book">
                    <Calendar className="mr-2 h-4 w-4 text-[#003E9E] shrink-0" />
                    {t('scheduleOnlineBtn')}
                    <ArrowRight className="ml-2 h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
                  </Link>
                </Button>
              </motion.div>

              <motion.div
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="w-full sm:w-auto"
              >
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="w-full sm:w-auto h-12 px-6 sm:px-7 font-bold text-sm !bg-white/12 hover:!bg-white/22 !text-white !border-white/35 backdrop-blur-md rounded-xl whitespace-nowrap justify-center"
                >
                  <a href={`tel:${businessInfo.phone}`}>
                    <Phone className="mr-2 h-4 w-4 shrink-0 text-sky-200" />
                    {t('hotlineLabel')}: {businessInfo.phoneDisplay}
                  </a>
                </Button>
              </motion.div>
            </div>

            {/* Reassurance Checklist */}
            <div className="pt-6 border-t border-white/20 flex flex-wrap items-center justify-center gap-x-6 sm:gap-x-8 gap-y-2.5 text-xs text-white">
              <span className="flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="h-4 w-4 text-cyan-300 shrink-0" />
                {t('zeroAdvanceFee')}
              </span>
              <span className="flex items-center gap-1.5 font-medium">
                <ShieldCheck className="h-4 w-4 text-cyan-300 shrink-0" />
                {t('payAfterSatisfaction')}
              </span>
              <span className="flex items-center gap-1.5 font-medium">
                <Clock className="h-4 w-4 text-cyan-300 shrink-0" />
                Mon–Sat: {businessInfo.hours}
              </span>
            </div>
          </div>

          {/* Flowing Aquatic Wave Crest at Bottom of CTA Banner */}
          <AquaticWaveDivider variant="cta" />
        </motion.div>
      </div>
    </section>
  );
}
