'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import {
  MapPin,
  Navigation,
  Phone,
  Clock,
  ArrowRight,
  ShieldCheck,
  Search,
  RefreshCw,
  Building2,
  Copy,
  Check,
  ExternalLink,
  X,
  Settings2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { businessInfo } from '@/lib/business-info';
import { supabase } from '@/lib/supabase';
import { DispatchHubMap } from '@/components/dispatch-hub-map';
import { ServiceAreaCardMedia } from '@/components/service-area-card-media';
import {
  WorkshopCard,
  WorkshopAdminModal,
  WorkshopRlsSyncCard,
} from '@/components/workshop-card';
import {
  fetchLiveServiceAreas,
  fetchLiveWorkshops,
  getCachedWorkshops,
  type DbServiceArea,
  type DbWorkshopAddress,
} from '@/lib/supabase-data';
import {
  formatWorkshopFullAddress,
  formatWorkshopShortAddress,
} from '@/lib/workshop-mapping';
import { luxuryEasing } from '@/lib/motion';
import { toast } from 'sonner';

function formatDistrictHeading(district: string): string {
  const normalized = district.trim().toLowerCase();
  if (normalized === 'west medinipur' || normalized === 'paschim medinipur') {
    return 'Paschim Medinipur (West Medinipur)';
  }
  if (normalized === 'east medinipur' || normalized === 'purba medinipur') {
    return 'Purba Medinipur (East Medinipur)';
  }
  return district;
}

export function ServiceAreasSection() {
  const [areas, setAreas] = React.useState<DbServiceArea[]>([]);
  const [workshops, setWorkshops] = React.useState<DbWorkshopAddress[]>(
    () => getCachedWorkshops() ?? []
  );
  const [workshopRlsBlocked, setWorkshopRlsBlocked] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [copiedAddress, setCopiedAddress] = React.useState(false);

  // Admin session for managing Workshop records
  const [activeUserEmail, setActiveUserEmail] = React.useState<string | null>(
    null
  );
  const [showWorkshopModal, setShowWorkshopModal] = React.useState(false);
  const [editingWorkshop, setEditingWorkshop] =
    React.useState<DbWorkshopAddress | null>(null);

  const loadData = React.useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError(null);
    const [areasRes, workshopsRes] = await Promise.all([
      fetchLiveServiceAreas({ forceRefresh: true }),
      fetchLiveWorkshops({ forceRefresh: true }),
    ]);
    setWorkshopRlsBlocked(Boolean(workshopsRes.rlsBlocked));
    if (areasRes.error && workshopsRes.error) {
      setError(areasRes.error);
      setAreas([]);
    } else {
      setAreas(areasRes.data || []);
      setWorkshops(workshopsRes.data || []);
    }
    setLoading(false);
  }, []);

  React.useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setActiveUserEmail(data.session?.user?.email ?? null);
    });

    Promise.all([fetchLiveServiceAreas(), fetchLiveWorkshops()]).then(
      ([areasRes, workshopsRes]) => {
        if (!active) return;
        setWorkshopRlsBlocked(Boolean(workshopsRes.rlsBlocked));
        if (areasRes.error && workshopsRes.error) {
          setError(areasRes.error);
          setAreas([]);
        } else {
          setAreas(areasRes.data || []);
          setWorkshops(workshopsRes.data || []);
        }
        setLoading(false);
      }
    );

    const workshopChannel = supabase
      .channel('public-workshop-addresses-areas')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'workshop_addresses' },
        () => {
          if (active) {
            loadData(false);
          }
        }
      )
      .subscribe();

    const handleVisibilityRefresh = () => {
      if (document.visibilityState === 'visible' && active) {
        loadData(false);
      }
    };

    window.addEventListener('focus', handleVisibilityRefresh);
    document.addEventListener('visibilitychange', handleVisibilityRefresh);

    return () => {
      active = false;
      window.removeEventListener('focus', handleVisibilityRefresh);
      document.removeEventListener('visibilitychange', handleVisibilityRefresh);
      supabase.removeChannel(workshopChannel);
    };
  }, [loadData]);

  const primaryWorkshop = workshops[0] ?? null;

  const displayWorkshopName =
    primaryWorkshop?.name ||
    `${businessInfo.name} — Central Engineering Depot & Parts Counter`;
  const displayFullAddress = primaryWorkshop
    ? formatWorkshopFullAddress(primaryWorkshop)
    : businessInfo.address;
  const displayShortAddress = primaryWorkshop
    ? formatWorkshopShortAddress(primaryWorkshop)
    : businessInfo.addressShort;
  const displayPincode = primaryWorkshop?.postal_code || businessInfo.pincode;
  const displayCity = primaryWorkshop?.city || 'Bahardaltitia';
  const displayAddressLine1 =
    primaryWorkshop?.address_line_1 || 'Vill : - Bahardaltitia, PO : - Keshrambha';
  const displayAddressLine2 = primaryWorkshop
    ? primaryWorkshop.address_line_2 || '—'
    : 'PS : - Dantan';
  const displayLandmark = primaryWorkshop
    ? primaryWorkshop.landmark || '—'
    : 'Keshrambha';
  const displayDistrictState = primaryWorkshop
    ? `${primaryWorkshop.district}, ${primaryWorkshop.state}`
    : `${businessInfo.district}, ${businessInfo.state}`;

  const handleCopyAddress = async () => {
    try {
      await navigator.clipboard.writeText(
        `${displayWorkshopName} — ${displayFullAddress} (Phone: ${businessInfo.phoneDisplay})`
      );
      setCopiedAddress(true);
      toast.success('Official Workshop Address Copied', {
        description: displayFullAddress,
      });
      setTimeout(() => setCopiedAddress(false), 2500);
    } catch {
      toast.info(displayFullAddress);
    }
  };

  // Filter areas in real time by search query
  const filteredAreas = React.useMemo(() => {
    if (!searchQuery.trim()) return areas;
    const q = searchQuery.toLowerCase().trim();
    return areas.filter(
      (a) =>
        a.locality.toLowerCase().includes(q) ||
        a.district.toLowerCase().includes(q) ||
        formatDistrictHeading(a.district).toLowerCase().includes(q) ||
        (a.pincode && a.pincode.includes(q)) ||
        (a.block && a.block.toLowerCase().includes(q)) ||
        (a.subdivision && a.subdivision.toLowerCase().includes(q))
    );
  }, [areas, searchQuery]);

  // Group filtered areas by district
  const districtGroups = React.useMemo(() => {
    const groups: Record<string, DbServiceArea[]> = {};
    for (const a of filteredAreas) {
      const d = a.district || 'West Medinipur';
      if (!groups[d]) groups[d] = [];
      groups[d].push(a);
    }
    return groups;
  }, [filteredAreas]);

  return (
    <section className="py-12 lg:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Official Registered Service Address & Base Operations HQ Command Card */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: luxuryEasing }}
          className="rounded-2xl border border-[#DCE5F2] dark:border-border bg-white dark:bg-card shadow-crisp-sm overflow-hidden"
        >
          <div className="h-1.5 w-full bg-gradient-to-r from-[#071936] via-[#003E9E] to-[#1C64EC]" />
          <div className="p-6 sm:p-7 lg:p-8 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[#DCE5F2] dark:border-border/60">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#003E9E]/10 dark:bg-sky-400/15 text-[#003E9E] dark:text-sky-300 border border-[#003E9E]/20 dark:border-sky-300/35">
                  <Building2 className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                    <span className="font-mono font-bold text-[#003E9E] dark:text-sky-300 uppercase">
                      Official Base Workshop &amp; Service Address
                    </span>
                    <span aria-hidden="true" className="text-[#CBD5E1] dark:text-slate-600">
                      ·
                    </span>
                    <span className="font-mono text-emerald-700 dark:text-emerald-400 font-semibold tabular-nums">
                      PIN {displayPincode}
                    </span>
                  </div>
                  <h2 className="font-display text-lg sm:text-xl font-bold text-[#071936] dark:text-foreground">
                    {displayWorkshopName}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#475569] dark:text-muted-foreground">
                    {displayFullAddress}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full lg:w-auto shrink-0">
                {activeUserEmail && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditingWorkshop(null);
                      setShowWorkshopModal(true);
                    }}
                    className="col-span-2 sm:col-span-1 h-10 px-3.5 rounded-xl text-xs font-semibold gap-1.5 justify-center whitespace-nowrap border-[#003E9E]/30 dark:border-sky-300/40 text-[#003E9E] dark:text-sky-300"
                  >
                    <Settings2 className="h-3.5 w-3.5 shrink-0" />
                    <span>Manage Workshops ({workshops.length})</span>
                  </Button>
                )}

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCopyAddress}
                  className="h-10 px-3 sm:px-3.5 rounded-xl text-xs font-semibold gap-1.5 justify-center whitespace-nowrap border-[#DCE5F2] dark:border-sky-300/40"
                >
                  {copiedAddress ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span className="truncate">Address Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-[#003E9E] dark:text-sky-300 shrink-0" />
                      <span className="truncate">Copy Full Address</span>
                    </>
                  )}
                </Button>

                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="h-10 px-3 sm:px-3.5 rounded-xl text-xs font-semibold gap-1.5 justify-center whitespace-nowrap border-[#DCE5F2] dark:border-sky-300/40"
                >
                  <a
                    href={businessInfo.googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink className="h-3.5 w-3.5 text-[#003E9E] dark:text-sky-300 shrink-0" />
                    <span className="truncate">Open Google Maps</span>
                  </a>
                </Button>

                <Button
                  asChild
                  size="sm"
                  className="col-span-2 sm:col-span-1 h-10 px-4 rounded-xl text-xs font-semibold gap-1.5 justify-center whitespace-nowrap"
                >
                  <a href={`tel:${businessInfo.phone}`}>
                    <Phone className="h-3.5 w-3.5 shrink-0" />
                    <span>{businessInfo.phoneDisplay}</span>
                  </a>
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="rounded-xl border border-[#DCE5F2] dark:border-sky-300/25 bg-[#F6F9FC] dark:bg-[#081326] p-3.5">
                <span className="text-[0.625rem] font-mono uppercase tracking-wider text-[#475569] dark:text-muted-foreground block">
                  Address Line 1
                </span>
                <span className="font-display font-bold text-xs sm:text-sm text-[#071936] dark:text-foreground mt-0.5 block truncate">
                  {displayAddressLine1}
                </span>
              </div>

              <div className="rounded-xl border border-[#DCE5F2] dark:border-sky-300/25 bg-[#F6F9FC] dark:bg-[#081326] p-3.5">
                <span className="text-[0.625rem] font-mono uppercase tracking-wider text-[#475569] dark:text-muted-foreground block">
                  Address Line 2
                </span>
                <span className="font-display font-bold text-xs sm:text-sm text-[#071936] dark:text-foreground mt-0.5 block truncate">
                  {displayAddressLine2}
                </span>
              </div>

              <div className="rounded-xl border border-[#DCE5F2] dark:border-sky-300/25 bg-[#F6F9FC] dark:bg-[#081326] p-3.5">
                <span className="text-[0.625rem] font-mono uppercase tracking-wider text-[#475569] dark:text-muted-foreground block">
                  Landmark
                </span>
                <span className="font-display font-bold text-xs sm:text-sm text-[#071936] dark:text-foreground mt-0.5 block truncate">
                  {displayLandmark}
                </span>
              </div>

              <div className="rounded-xl border border-[#DCE5F2] dark:border-sky-300/25 bg-[#F6F9FC] dark:bg-[#081326] p-3.5">
                <span className="text-[0.625rem] font-mono uppercase tracking-wider text-[#475569] dark:text-muted-foreground block">
                  City / Locality
                </span>
                <span className="font-display font-bold text-xs sm:text-sm text-[#071936] dark:text-foreground mt-0.5 block truncate">
                  {displayCity}
                </span>
              </div>

              <div className="rounded-xl border border-[#DCE5F2] dark:border-sky-300/25 bg-[#F6F9FC] dark:bg-[#081326] p-3.5">
                <span className="text-[0.625rem] font-mono uppercase tracking-wider text-[#475569] dark:text-muted-foreground block">
                  District &amp; State
                </span>
                <span className="font-display font-bold text-xs sm:text-sm text-[#071936] dark:text-foreground mt-0.5 block truncate">
                  {displayDistrictState}
                </span>
              </div>

              <div className="rounded-xl border border-[#003E9E]/25 dark:border-sky-300/40 bg-[#003E9E]/5 dark:bg-sky-400/15 p-3.5">
                <span className="text-[0.625rem] font-mono uppercase tracking-wider text-[#003E9E] dark:text-sky-300 block">
                  Postal PIN Code
                </span>
                <span className="font-mono font-extrabold text-xs sm:text-sm text-[#003E9E] dark:text-sky-300 mt-0.5 block tabular-nums">
                  {displayPincode}
                </span>
              </div>
            </div>
          </div>
        </motion.div>

        {!loading && workshopRlsBlocked && workshops.length === 0 && (
          <WorkshopRlsSyncCard onSynced={() => loadData(false)} />
        )}

        {/* Active Workshops Showcase (Connected to `public.workshop_addresses` & `Plumbing Assets/workshop`) */}
        {!loading && workshops.length > 0 && !searchQuery.trim() && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-[#DCE5F2] dark:border-border gap-2">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#003E9E]/10 text-[#003E9E] dark:text-[#60A5FA] border border-[#003E9E]/20">
                  <Building2 className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#071936] dark:text-foreground">
                    Base Workshop &amp; Regional Dispatch HQ
                  </h2>
                  <p className="text-xs text-[#475569] dark:text-muted-foreground">
                    {workshops.length} active workshop{' '}
                    {workshops.length === 1 ? 'location' : 'locations'}
                  </p>
                </div>
              </div>
              <span className="text-xs text-[#475569] dark:text-muted-foreground flex items-center gap-1.5 font-medium">
                <Clock className="h-3.5 w-3.5 text-[#003E9E] dark:text-[#60A5FA]" />
                <span>
                  {businessInfo.hoursDays}: {businessInfo.hours}
                </span>
              </span>
            </div>

            <div
              className={
                workshops.length === 1
                  ? 'grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch'
                  : 'grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch'
              }
            >
              {workshops.map((workshop, wIdx) => (
                <WorkshopCard
                  key={workshop.id || `ws-${wIdx}`}
                  workshop={workshop}
                  index={wIdx}
                  priority={wIdx === 0}
                  canManage={Boolean(activeUserEmail)}
                  onEdit={(w) => {
                    setEditingWorkshop(w);
                    setShowWorkshopModal(true);
                  }}
                />
              ))}
            </div>
          </div>
        )}

        {/* Interactive Dispatch Topology Map */}
        <DispatchHubMap />

        {/* Live Search Filter Control */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-card border border-[#DCE5F2] dark:border-sky-300/35 shadow-crisp-xs">
          <div className="relative w-full">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#475569] dark:text-slate-300 pointer-events-none" />
            <Input
              type="text"
              placeholder="Search service areas by town, locality, block, district, or PIN code..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 pr-9 h-11 text-xs sm:text-sm bg-[#F6F9FC] dark:bg-[#081326] border-[#DCE5F2] dark:border-sky-300/35 rounded-xl"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#475569] dark:text-slate-300 hover:text-[#071936] dark:hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          {searchQuery && (
            <div className="mt-2.5 text-xs text-[#475569] dark:text-muted-foreground flex items-center justify-between">
              <span>
                Found{' '}
                <strong className="text-[#071936] dark:text-foreground font-mono">
                  {filteredAreas.length}
                </strong>{' '}
                matching coverage area{filteredAreas.length === 1 ? '' : 's'}
              </span>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-[#003E9E] dark:text-sky-300 hover:underline font-semibold cursor-pointer"
              >
                Clear filter
              </button>
            </div>
          )}
        </div>

        {/* Loading State */}
        {loading && (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="rounded-2xl border border-[#DCE5F2] dark:border-border bg-white dark:bg-card overflow-hidden animate-pulse"
              >
                <div className="h-44 w-full bg-slate-100 dark:bg-slate-800/70" />
                <div className="p-5 space-y-2.5">
                  <div className="h-4 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-3 w-1/2 rounded bg-slate-100 dark:bg-slate-800/70" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Error State */}
        {!loading && error && (
          <div className="rounded-2xl border border-[#DCE5F2] dark:border-border bg-white dark:bg-card p-10 sm:p-14 text-center max-w-xl mx-auto space-y-4 shadow-crisp-md">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#003E9E]/10 text-[#003E9E] mx-auto">
              <MapPin className="h-7 w-7" />
            </div>
            <h3 className="font-display font-bold text-xl sm:text-2xl text-[#071936] dark:text-foreground">
              Unable to Load Service Areas
            </h3>
            <p className="text-sm text-[#475569] leading-relaxed max-w-md mx-auto">
              Please check back shortly or call our hotline directly to confirm
              coverage in your area.
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <Button
                asChild
                size="sm"
                className="rounded-xl font-semibold bg-[#003E9E] hover:bg-[#071936] text-white"
              >
                <a href={`tel:${businessInfo.phone}`}>
                  Call {businessInfo.phoneDisplay}
                </a>
              </Button>
              <Button
                onClick={() => loadData(true)}
                size="sm"
                variant="outline"
                className="rounded-xl"
              >
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                Retry
              </Button>
            </div>
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && areas.length === 0 && (
          <div className="rounded-2xl border border-[#DCE5F2] dark:border-border bg-white dark:bg-card p-10 sm:p-14 text-center max-w-xl mx-auto space-y-4 shadow-crisp-md">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#003E9E]/10 text-[#003E9E] mx-auto">
              <MapPin className="h-7 w-7" />
            </div>
            <h3 className="font-display font-bold text-xl sm:text-2xl text-[#071936] dark:text-foreground">
              Service Coverage Directory Updating
            </h3>
            <p className="text-sm text-[#475569] leading-relaxed max-w-md mx-auto">
              Please call our dispatch desk directly at{' '}
              {businessInfo.phoneDisplay} to confirm coverage at your address.
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <Button
                asChild
                size="sm"
                className="rounded-xl font-semibold bg-[#003E9E] hover:bg-[#071936] text-white"
              >
                <a href={`tel:${businessInfo.phone}`}>
                  Call {businessInfo.phoneDisplay}
                </a>
              </Button>
              <Button
                onClick={() => loadData(true)}
                size="sm"
                variant="outline"
                className="rounded-xl"
              >
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                Refresh
              </Button>
            </div>
          </div>
        )}

        {/* Empty Filter State */}
        {!loading &&
          !error &&
          areas.length > 0 &&
          filteredAreas.length === 0 && (
            <div className="rounded-2xl border border-[#DCE5F2] dark:border-border bg-white dark:bg-card p-10 text-center max-w-md mx-auto space-y-3">
              <h3 className="font-display font-bold text-lg text-[#071936] dark:text-foreground">
                No Matching Locality Found
              </h3>
              <p className="text-xs text-[#475569]">
                No service areas matching &quot;{searchQuery}&quot;. We still
                provide on-request dispatch to surrounding blocks—call{' '}
                {businessInfo.phoneDisplay} or clear the filter.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <Button
                  onClick={() => setSearchQuery('')}
                  size="sm"
                  variant="outline"
                  className="rounded-xl"
                >
                  Clear Filter
                </Button>
                <Button
                  asChild
                  size="sm"
                  className="rounded-xl bg-[#003E9E] hover:bg-[#071936] text-white"
                >
                  <a href={`tel:${businessInfo.phone}`}>
                    Call {businessInfo.phoneDisplay}
                  </a>
                </Button>
              </div>
            </div>
          )}

        {/* Live District Breakdowns with Strict 1-to-1 Storage Bucket Visuals */}
        {!loading && !error && areas.length > 0 && (
          <div className="space-y-12">
            {Object.entries(districtGroups).map(
              ([district, districtAreas]) => (
                <div key={district} className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-[#DCE5F2] dark:border-border gap-2">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#003E9E]/10 text-[#003E9E] dark:text-[#60A5FA] border border-[#003E9E]/20">
                        <Navigation className="h-4 w-4" />
                      </div>
                      <div>
                        <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#071936] dark:text-foreground">
                          {formatDistrictHeading(district)}
                        </h2>
                        <p className="text-xs text-[#475569] dark:text-muted-foreground">
                          {districtAreas.length} verified service coverage zone
                          {districtAreas.length === 1 ? '' : 's'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-xs text-[#475569] dark:text-muted-foreground flex items-center gap-1.5 font-medium">
                        <Clock className="h-3.5 w-3.5 text-[#003E9E] dark:text-[#60A5FA]" />
                        <span>Same-Day &amp; Scheduled Technician Dispatch</span>
                      </span>
                    </div>
                  </div>

                  {/* Area Cards Grid with Live Records */}
                  <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 items-stretch">
                    {districtAreas.map((area, idx) => (
                      <motion.article
                        key={`${area.id || area.locality}-${idx}`}
                        itemScope
                        itemType="https://schema.org/Place"
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: 0.28,
                          delay: Math.min(idx * 0.03, 0.2),
                          ease: luxuryEasing,
                        }}
                        whileHover={{ y: -3 }}
                        className="group rounded-2xl border border-[#DCE5F2] dark:border-border bg-white dark:bg-card overflow-hidden transition-[border-color,box-shadow] duration-200 shadow-crisp-sm hover:shadow-crisp-lg hover:border-[#003E9E]/60 flex flex-col justify-between"
                      >
                        <div>
                          <ServiceAreaCardMedia
                            title={area.locality}
                            subtitle={
                              area.pincode
                                ? `PIN Code: ${area.pincode}${
                                    area.block || area.subdivision
                                      ? ` · ${area.block || area.subdivision}`
                                      : ''
                                  }`
                                : area.block || area.subdivision || null
                            }
                            badgeLeft={area.locality}
                            badgeRight="Active Zone"
                            imageUrl={area.image_url}
                            alt={`${area.locality}${area.pincode ? ` (PIN ${area.pincode})` : ''}, ${formatDistrictHeading(area.district)} — Verified Plumbing Service Coverage Area by Sohan Pipeline's`}
                            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 48vw, (max-width: 1280px) 32vw, 400px"
                            variant="area"
                            priority={idx < 3}
                            objectPosition="50% 48%"
                          />

                          <div className="p-5 space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <h3
                                itemProp="name"
                                className="text-base sm:text-lg font-display font-bold text-[#071936] dark:text-foreground truncate group-hover:text-[#003E9E] transition-colors"
                              >
                                {area.locality}
                              </h3>
                              {(area.block || area.subdivision) && (
                                <span className="text-xs font-mono text-[#003E9E] dark:text-[#60A5FA] font-semibold shrink-0">
                                  {area.block || area.subdivision}
                                </span>
                              )}
                            </div>

                            <div
                              itemProp="address"
                              itemScope
                              itemType="https://schema.org/PostalAddress"
                              className="space-y-1 text-xs text-[#475569] dark:text-muted-foreground"
                            >
                              <meta
                                itemProp="addressLocality"
                                content={area.locality}
                              />
                              <meta
                                itemProp="addressRegion"
                                content="West Bengal"
                              />
                              {area.pincode && (
                                <meta
                                  itemProp="postalCode"
                                  content={area.pincode}
                                />
                              )}
                              <p className="text-xs">
                                District:{' '}
                                <strong className="text-[#071936] dark:text-foreground font-medium">
                                  {formatDistrictHeading(area.district)}
                                </strong>
                              </p>
                              <p className="text-xs leading-relaxed pt-0.5">
                                Pipe fitting, acoustic leak diagnosis, tank
                                installation &amp; spare parts delivery.
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="px-5 pb-5 pt-3 border-t border-[#DCE5F2] dark:border-border/60 flex items-center justify-between text-xs">
                          <span className="text-[0.6875rem] font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
                            Verified Coverage Zone
                          </span>
                          <Link
                            href={`/book?locality=${encodeURIComponent(
                              area.locality
                            )}&pincode=${encodeURIComponent(
                              area.pincode || ''
                            )}`}
                            className="text-[#003E9E] dark:text-[#60A5FA] font-bold text-xs flex items-center gap-1 group-hover:underline"
                          >
                            <span>Book Service Here</span>
                            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                          </Link>
                        </div>
                      </motion.article>
                    ))}
                  </div>
                </div>
              )
            )}
          </div>
        )}

        {/* Central Operations Depot Callout */}
        <div className="rounded-2xl border border-[#DCE5F2] dark:border-border bg-white dark:bg-card p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-crisp-xs">
          <div className="space-y-2.5 text-left max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#003E9E] dark:text-[#60A5FA]">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Surrounding Blocks &amp; On-Request Field Dispatch</span>
            </div>
            <h3 className="font-display text-lg sm:text-xl font-bold text-[#071936] dark:text-foreground leading-snug">
              Need a Plumber in a Nearby Medinipur Village or Block?
            </h3>
            <p className="text-xs sm:text-sm text-[#475569] dark:text-muted-foreground leading-relaxed">
              Our workshop at{' '}
              <strong className="text-[#071936] dark:text-foreground font-semibold">
                {displayShortAddress} (PIN {displayPincode})
              </strong>{' '}
              dispatches mobile technicians equipped with solvent-weld tools,
              motorized drain cleaners, and genuine spare parts across adjacent
              localities on call.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex items-center gap-3 shrink-0 w-full lg:w-auto">
            <Button
              asChild
              size="lg"
              className="w-full lg:w-auto font-semibold text-xs sm:text-sm h-11 px-6 rounded-xl shadow-xs justify-center"
            >
              <Link href="/book">
                Book Visit in Your Area
                <ArrowRight className="ml-2 h-4 w-4 shrink-0" />
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              size="lg"
              className="w-full lg:w-auto font-semibold text-xs sm:text-sm h-11 px-6 rounded-xl border-[#DCE5F2] dark:border-sky-300/40 justify-center"
            >
              <a href={`tel:${businessInfo.phone}`}>
                <Phone className="mr-2 h-4 w-4 text-[#003E9E] dark:text-sky-300 shrink-0" />
                Call {businessInfo.phoneDisplay}
              </a>
            </Button>
          </div>
        </div>
      </div>

      {/* Admin Workshop Manager Modal */}
      <WorkshopAdminModal
        open={showWorkshopModal}
        onClose={() => {
          setShowWorkshopModal(false);
          setEditingWorkshop(null);
        }}
        onSaved={() => loadData(false)}
        initialEditingWorkshop={editingWorkshop}
      />
    </section>
  );
}
