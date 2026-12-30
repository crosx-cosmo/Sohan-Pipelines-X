import { cn } from '@/lib/utils';
import { safeJsonLd } from '@/lib/json-ld';
import Link from 'next/link';
import {
  ArrowLeft,
  ChevronRight,
  Phone,
  ShieldCheck,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import { businessInfo } from '@/lib/business-info';

interface PageHeaderProps {
  badge?: string;
  title: string;
  description?: string;
  className?: string;
  showBackLink?: boolean;
  breadcrumbPath?: string;
}

export function PageHeader({
  badge,
  title,
  description,
  className,
  showBackLink = false,
  breadcrumbPath,
}: PageHeaderProps) {
  const baseUrl = 'https://sohan-pipelines.netlify.app';
  const label = badge || title;

  const breadcrumbSchema = breadcrumbPath
    ? {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Home',
            item: baseUrl,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: label,
            item: `${baseUrl}${breadcrumbPath}`,
          },
        ],
      }
    : null;

  return (
    <section
      className={cn(
        'border-b border-border/60 dark:border-border/80 bg-muted/20 dark:bg-[#071224] relative overflow-hidden',
        className
      )}
    >
      {breadcrumbSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbSchema) }}
        />
      )}
      <div className="absolute inset-0 pointer-events-none opacity-35 dark:opacity-25 bg-[radial-gradient(#003E9E_1px,transparent_1px)] dark:bg-[radial-gradient(#38BDF8_1px,transparent_1px)] [background-size:24px_24px]" />
      <div className="relative mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 lg:py-14">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 lg:gap-8">
          <div className="max-w-3xl min-w-0">
            {/* Breadcrumb Navigation for SEO & UX */}
            {breadcrumbPath && (
              <nav
                aria-label="Breadcrumb"
                className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground mb-3"
              >
                <Link href="/" className="hover:text-primary transition-colors shrink-0">
                  Home
                </Link>
                <ChevronRight className="h-3 w-3 text-muted-foreground shrink-0" />
                <span
                  className="text-foreground font-medium truncate max-w-[15rem] sm:max-w-none"
                  aria-current="page"
                >
                  {label}
                </span>
              </nav>
            )}

            {showBackLink && !breadcrumbPath && (
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary dark:text-sky-300 hover:underline mb-3.5"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                Back to Home
              </Link>
            )}

            {badge && (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold uppercase tracking-[0.065em] text-primary dark:text-sky-300 mb-2.5">
                <span>{badge}</span>
                <span aria-hidden="true" className="text-border">
                  ·
                </span>
                <span className="text-muted-foreground font-normal normal-case tracking-normal">
                  Est. {businessInfo.established} · Paschim &amp; Purba Medinipur
                </span>
              </div>
            )}

            <h1 className="font-display text-[clamp(1.625rem,3vw+0.75rem,3rem)] font-bold tracking-tight text-foreground text-balance leading-tight break-words">
              {title}
            </h1>

            {description && (
              <p className="mt-3 sm:mt-4 text-sm sm:text-base lg:text-lg text-muted-foreground leading-relaxed max-w-2xl text-pretty font-normal tracking-[0.002em]">
                {description}
              </p>
            )}
          </div>

          {/* Executive Dispatch Assurance Card */}
          <div className="hidden lg:flex flex-col justify-between rounded-2xl border border-border/80 dark:border-sky-300/35 bg-card/95 dark:bg-[#0D1B32] backdrop-blur-sm p-4 shadow-crisp-xs min-w-[18.125rem] space-y-2.5 text-xs">
            <div className="flex items-center justify-between border-b border-border/60 dark:border-sky-300/25 pb-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                On-Duty Engineering Desk
              </span>
              <span className="font-mono text-[0.6875rem] text-primary dark:text-sky-300 font-bold">
                Same-Day Dispatch
              </span>
            </div>

            <div className="space-y-1.5 text-[0.6875rem] text-muted-foreground">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>ISI Certified Fittings &amp; 12-Month Warranty</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-primary dark:text-sky-300 shrink-0" />
                <span>Upfront Estimate · Zero Advance Fee</span>
              </div>
            </div>

            <div className="pt-1 flex items-center justify-between border-t border-border/60 dark:border-sky-300/25">
              <span className="text-[0.6875rem] text-muted-foreground flex items-center gap-1">
                <Clock className="h-3 w-3 text-primary dark:text-sky-300" />
                {businessInfo.hours}
              </span>
              <a
                href={`tel:${businessInfo.phone}`}
                className="inline-flex items-center gap-1 font-mono font-bold text-primary dark:text-sky-300 hover:underline"
              >
                <Phone className="h-3 w-3" />
                {businessInfo.phoneDisplay}
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
