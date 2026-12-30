import { requestJson } from './request';
import { newId } from './new-id';
import { canonicalPhone, reference, isRecord } from './booking/contract';
import {
  WORK_HIGHLIGHT_OPTIONS,
  roles,
  type ReviewSort,
  type VerifiedWorkReview as ServerReview,
} from './reviews/model';

export { WORK_HIGHLIGHT_OPTIONS };

export interface WorkBasisMetrics {
  workmanship: number;
  punctuality: number;
  pricingTransparency: number;
  siteCleanliness: number;
  technicianCourtesy?: number;
  materialQuality?: number;
}

export interface VerifiedWorkReview {
  id: string;
  bookingId: string;
  bookingUuid?: string | null;
  customerName: string;
  customerRole: string;
  locality: string;
  serviceName: string;
  bookingStatus: string;
  workDate: string;
  rating: number;
  metrics: WorkBasisMetrics;
  headline: string;
  comment: string;
  highlights: string[];
  wouldRecommend: boolean;
  helpfulCount: number;
  verifiedWorkOrder: boolean;
  createdAt: string;
  updatedAt?: string;
  version?: number;
  voted?: boolean;
}

export interface VerifiableBookingRecord {
  bookingId: string;
  bookingUuid?: string | null;
  customerName: string;
  phoneMasked?: string;
  verifiedPhone?: string;
  serviceId?: string | null;
  serviceName: string;
  urgency: string;
  status: string;
  preferredDate: string;
  preferredTimeSlot: string;
  locality: string;
  notes?: string | null;
  createdAt: string;
  source: 'dispatch' | 'local';
  reviewVersion?: number;
}

export interface ReviewAnalyticsSummary {
  totalReviews: number;
  averageRating: number;
  recommendationRate: number;
  starCounts: Record<1 | 2 | 3 | 4 | 5, number>;
  pillarAverages: Required<WorkBasisMetrics>;
  topHighlights: Array<{ label: string; count: number }>;
}

export const WORK_EXPERIENCE_TEMPLATES: Array<{
  id: string;
  label: string;
  headline: string;
  snippet: string;
  highlights: string[];
}> = [
  {
    id: 'leak-repair',
    label: 'Concealed Leak & Pipe Repair',
    headline: 'Pinpoint leak detection and zero-drip concealed pipe repair',
    snippet:
      'The technician arrived on schedule, identified the concealed pipeline leak without unnecessary wall breakage, and pressure-tested all new joints thoroughly.',
    highlights: ['Leak-Free Precision', 'On-Time Arrival', 'Clean Worksite Post-Job'],
  },
  {
    id: 'tank-pump',
    label: 'Water Tank & Motor Line',
    headline: 'Heavy-duty overhead tank & pressure pump manifold installation',
    snippet:
      'Installed our overhead storage tank connections, non-return brass valves, and motor line with neat alignment and steady water pressure across all floors.',
    highlights: ['Durable Pipe Fitting', 'Genuine Spare Parts Used', 'Transparent Pricing'],
  },
  {
    id: 'bathroom-sanitary',
    label: 'Bathroom & Sanitary Fitting',
    headline: 'Precision concealed diverter and sanitaryware installation',
    snippet:
      'All bathroom mixers, concealed diverters, and drainage traps were fitted with exact level alignment. The worksite was left spotless after testing.',
    highlights: ['Leak-Free Precision', 'Polite & Licensed Technician', 'Clean Worksite Post-Job'],
  },
  {
    id: 'emergency-response',
    label: 'Rapid Emergency Fix',
    headline: 'Fast emergency dispatch that stopped an active main line burst',
    snippet:
      'Responded rapidly to our urgent call, isolated the burst line immediately, and replaced the damaged fitting with genuine heavy-duty hardware at fair rates.',
    highlights: ['Fast Emergency Response', 'Genuine Spare Parts Used', 'Transparent Pricing'],
  },
];

// Ephemeral in-memory map for optimistic review versions and voted flags (no PII stored in browser storage).
const verifiedVersionByRef = new Map<string, number>();
const votedReviewIds = new Set<string>();

function mapServerReview(raw: ServerReview): VerifiedWorkReview {
  if (raw.voted) votedReviewIds.add(raw.id);
  return {
    id: raw.id,
    // Public feed deliberately omits booking IDs to protect customer privacy.
    bookingId: '',
    bookingUuid: null,
    customerName: raw.customerName || 'V',
    customerRole: raw.customerRole || 'Homeowner',
    locality: '',
    serviceName: raw.serviceName || 'Plumbing Service',
    bookingStatus: 'Completed',
    workDate: raw.workDate || raw.createdAt,
    rating: raw.rating,
    metrics: { ...raw.metrics },
    headline: raw.headline,
    comment: raw.comment,
    highlights: Array.isArray(raw.highlights) ? raw.highlights : [],
    wouldRecommend: raw.wouldRecommend !== false,
    helpfulCount: Math.max(0, Number(raw.helpfulCount) || 0),
    verifiedWorkOrder: true,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    version: raw.version,
    voted: Boolean(raw.voted),
  };
}

function maskPhone(phone: string) {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return 'Verified Client';
  return `+91 ••••• •${digits.slice(-4)}`;
}

function mapRole(input: string): (typeof roles)[number] {
  const found = roles.find((r) => r.toLowerCase() === input.trim().toLowerCase());
  return found ?? 'Homeowner';
}

function mapHighlights(
  input: string[]
): Array<(typeof WORK_HIGHLIGHT_OPTIONS)[number]> {
  const valid = new Set<string>(WORK_HIGHLIGHT_OPTIONS);
  return Array.from(new Set(input.filter((h) => valid.has(h)))).slice(
    0,
    8
  ) as Array<(typeof WORK_HIGHLIGHT_OPTIONS)[number]>;
}

/**
 * Verifies booking eligibility strictly through Sohan-Pipelines-X POST /api/reviews { action: 'eligible' }.
 * Zero direct browser queries to booking tables.
 */
export async function searchBookingsForReview(params: {
  bookingQuery?: string;
  phoneQuery?: string;
}): Promise<{
  bookings: VerifiableBookingRecord[];
  error: string | null;
}> {
  const bookingId = reference(params.bookingQuery || '');
  const phone = canonicalPhone(params.phoneQuery || '');
  if (!bookingId || !phone) {
    return { bookings: [], error: null };
  }

  try {
    const { ok, status, result } = await requestJson('/api/reviews', {
      action: 'eligible',
      bookingId,
      phone,
    });

    if (!ok || !isRecord(result)) {
      if (status === 403) {
        return {
          bookings: [],
          error: 'No completed booking matched those credentials.',
        };
      }
      if (status === 429) {
        return {
          bookings: [],
          error: 'Too many verification attempts. Please wait a minute and try again.',
        };
      }
      return {
        bookings: [],
        error: 'Verified review checks are temporarily unavailable. Please try again shortly.',
      };
    }

    const version =
      typeof result.version === 'number' && Number.isInteger(result.version)
        ? result.version
        : 0;
    verifiedVersionByRef.set(bookingId, version);

    const record: VerifiableBookingRecord = {
      bookingId,
      bookingUuid: null,
      customerName:
        typeof result.customerName === 'string'
          ? result.customerName
          : 'Verified Client',
      phoneMasked: maskPhone(phone),
      verifiedPhone: phone,
      serviceName:
        typeof result.serviceName === 'string'
          ? result.serviceName
          : 'Plumbing Service',
      urgency: 'routine',
      status: 'completed',
      preferredDate:
        typeof result.workDate === 'string'
          ? result.workDate
          : new Date().toISOString().slice(0, 10),
      preferredTimeSlot: 'Completed Visit',
      locality: 'Midnapore',
      createdAt:
        typeof result.workDate === 'string'
          ? result.workDate
          : new Date().toISOString(),
      source: 'dispatch',
      reviewVersion: version,
    };

    return { bookings: [record], error: null };
  } catch {
    return {
      bookings: [],
      error: 'Unable to verify booking right now. Please try again.',
    };
  }
}

/**
 * Fetches public verified reviews strictly from Sohan-Pipelines-X POST /api/reviews { action: 'list' }
 * (falls back to GET /api/reviews?limit=30 if needed).
 */
export async function fetchVerifiedReviews(options?: {
  limit?: number;
  sort?: ReviewSort;
}): Promise<{
  reviews: VerifiedWorkReview[];
  error: string | null;
}> {
  const limit = Math.min(30, Math.max(1, options?.limit ?? 30));
  try {
    const res = await fetch(`/api/reviews?limit=${limit}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      credentials: 'same-origin',
    });

    if (!res.ok) {
      return {
        reviews: [],
        error: 'Unable to load verified reviews right now.',
      };
    }

    const payload: unknown = await res.json();
    const list =
      isRecord(payload) && Array.isArray(payload.reviews)
        ? (payload.reviews as ServerReview[])
        : [];

    return {
      reviews: list.map(mapServerReview),
      error: null,
    };
  } catch {
    return {
      reviews: [],
      error: 'Unable to load verified reviews right now.',
    };
  }
}

export interface SubmitWorkReviewInput {
  booking: VerifiableBookingRecord;
  phone: string;
  customerName: string;
  customerRole: string;
  locality: string;
  serviceName: string;
  rating: number;
  metrics: WorkBasisMetrics;
  headline: string;
  comment: string;
  highlights: string[];
  wouldRecommend: boolean;
}

/**
 * Submits a verified review strictly through Sohan-Pipelines-X POST /api/reviews { action: 'save' }
 * with idempotent requestId and optimistic version control.
 */
export async function submitVerifiedWorkReview(
  input: SubmitWorkReviewInput
): Promise<{
  review: VerifiedWorkReview | null;
  error: string | null;
}> {
  const bookingId = reference(input.booking.bookingId);
  const phone = canonicalPhone(input.phone || input.booking.verifiedPhone || '');
  if (!bookingId || !phone) {
    return {
      review: null,
      error:
        'Both a valid Booking ID and your 10-digit registered phone number are required.',
    };
  }

  const clampStar = (val?: number) =>
    Math.min(5, Math.max(1, Math.round(Number(val) || 5)));

  const version =
    input.booking.reviewVersion ?? verifiedVersionByRef.get(bookingId) ?? 0;

  const baseRating = clampStar(input.rating);
  const workmanship = clampStar(input.metrics.workmanship);

  try {
    const { ok, status, result } = await requestJson('/api/reviews', {
      action: 'save',
      requestId: newId(),
      version,
      bookingId,
      phone,
      customerRole: mapRole(input.customerRole),
      rating: baseRating,
      metrics: {
        workmanship,
        punctuality: clampStar(input.metrics.punctuality),
        pricingTransparency: clampStar(input.metrics.pricingTransparency),
        siteCleanliness: clampStar(input.metrics.siteCleanliness),
        technicianCourtesy: clampStar(
          input.metrics.technicianCourtesy ?? workmanship
        ),
        materialQuality: clampStar(
          input.metrics.materialQuality ?? workmanship
        ),
      },
      headline: input.headline.trim(),
      comment: input.comment.trim(),
      highlights: mapHighlights(input.highlights),
      wouldRecommend: input.wouldRecommend,
    });

    if (!ok || !isRecord(result) || !isRecord(result.review)) {
      if (status === 409) {
        return {
          review: null,
          error:
            'This review was updated elsewhere. Please re-verify your booking and try again.',
        };
      }
      if (status === 403) {
        return {
          review: null,
          error: 'Only completed, verified bookings can submit a review.',
        };
      }
      if (status === 422 || status === 400) {
        return {
          review: null,
          error:
            'Please avoid phone numbers, links, emails, or booking IDs inside your public review text.',
        };
      }
      return {
        review: null,
        error: 'Unable to save your review right now. Please try again later.',
      };
    }

    const saved = mapServerReview(result.review as unknown as ServerReview);
    if (saved.version) verifiedVersionByRef.set(bookingId, saved.version);
    return { review: { ...saved, bookingId }, error: null };
  } catch {
    return {
      review: null,
      error: 'Unable to submit your review right now. Please try again later.',
    };
  }
}

/**
 * Increments helpfulCount strictly via Sohan-Pipelines-X PATCH /api/reviews (HttpOnly cookie + voter UUID).
 */
export async function markReviewHelpful(
  reviewId: string,
  currentCount = 0
): Promise<{
  helpfulCount: number;
  alreadyVoted: boolean;
  error?: string | null;
}> {
  if (votedReviewIds.has(reviewId)) {
    return { helpfulCount: currentCount, alreadyVoted: true };
  }

  try {
    const { ok, status, result } = await requestJson(
      '/api/reviews',
      { id: reviewId },
      'PATCH'
    );

    if (status === 428) {
      return {
        helpfulCount: currentCount,
        alreadyVoted: false,
        error: 'Please allow first-party cookies and reload to vote on reviews.',
      };
    }

    if (!ok || !isRecord(result)) {
      return {
        helpfulCount: currentCount,
        alreadyVoted: false,
        error:
          status === 429
            ? 'Too many requests. Please wait a moment and try again.'
            : 'Unable to record helpful vote right now.',
      };
    }

    votedReviewIds.add(reviewId);
    return {
      helpfulCount:
        typeof result.helpfulCount === 'number'
          ? result.helpfulCount
          : currentCount + 1,
      alreadyVoted: Boolean(result.alreadyVoted),
    };
  } catch {
    return {
      helpfulCount: currentCount,
      alreadyVoted: false,
      error: 'Unable to record helpful vote right now.',
    };
  }
}

export function hasVotedReviewHelpful(reviewId: string): boolean {
  return votedReviewIds.has(reviewId);
}

/**
 * Checks whether the current tab-scoped Supabase Auth session has trusted `app_metadata.role === 'staff'`.
 * User-editable profile metadata is never trusted.
 */
export async function checkIsAdminClient(): Promise<boolean> {
  try {
    const { getSupabase } = await import('./supabase');
    const { data } = await getSupabase().auth.getSession();
    const role = data.session?.user?.app_metadata?.role;
    return role === 'staff';
  } catch {
    return false;
  }
}

/**
 * Deletes a review through Sohan-Pipelines-X DELETE /api/reviews, which requires
 * verified customer credentials + requestId + version (optimistic concurrency).
 */
export async function deleteVerifiedWorkReview(
  _reviewIdOrBookingId: string,
  credentials?: { bookingId: string; phone: string; version: number }
): Promise<{ success: boolean; error: string | null }> {
  void _reviewIdOrBookingId;
  if (!credentials) {
    return {
      success: false,
      error:
        'Verified Booking ID, phone number, and current review version are required to delete a review.',
    };
  }

  const bookingId = reference(credentials.bookingId);
  const phone = canonicalPhone(credentials.phone);
  if (!bookingId || !phone) {
    return { success: false, error: 'Invalid booking credentials.' };
  }

  try {
    const { ok } = await requestJson(
      '/api/reviews',
      {
        bookingId,
        phone,
        requestId: newId(),
        version: credentials.version,
      },
      'DELETE'
    );
    if (!ok) {
      return { success: false, error: 'Unable to remove review right now.' };
    }
    return { success: true, error: null };
  } catch {
    return { success: false, error: 'Unable to remove review right now.' };
  }
}

export function computeReviewAnalytics(
  reviews: VerifiedWorkReview[]
): ReviewAnalyticsSummary {
  const starCounts: Record<1 | 2 | 3 | 4 | 5, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };

  if (!reviews.length) {
    return {
      totalReviews: 0,
      averageRating: 0,
      recommendationRate: 0,
      starCounts,
      pillarAverages: {
        workmanship: 0,
        punctuality: 0,
        pricingTransparency: 0,
        siteCleanliness: 0,
        technicianCourtesy: 0,
        materialQuality: 0,
      },
      topHighlights: [],
    };
  }

  let ratingSum = 0;
  let recommendCount = 0;
  let workmanshipSum = 0;
  let punctualitySum = 0;
  let pricingSum = 0;
  let cleanlinessSum = 0;
  let courtesySum = 0;
  let materialSum = 0;
  const highlightMap = new Map<string, number>();

  for (const r of reviews) {
    const clamped = Math.min(5, Math.max(1, Math.round(r.rating || 5))) as
      | 1
      | 2
      | 3
      | 4
      | 5;
    starCounts[clamped] += 1;
    ratingSum += r.rating || 5;
    if (r.wouldRecommend !== false) recommendCount += 1;

    const w = r.metrics?.workmanship || r.rating || 5;
    const p = r.metrics?.punctuality || r.rating || 5;
    const pr = r.metrics?.pricingTransparency || r.rating || 5;
    const sc = r.metrics?.siteCleanliness || r.rating || 5;
    const tc = r.metrics?.technicianCourtesy || w || r.rating || 5;
    const mq = r.metrics?.materialQuality || w || r.rating || 5;

    workmanshipSum += w;
    punctualitySum += p;
    pricingSum += pr;
    cleanlinessSum += sc;
    courtesySum += tc;
    materialSum += mq;

    if (Array.isArray(r.highlights)) {
      for (const h of r.highlights) {
        if (!h) continue;
        highlightMap.set(h, (highlightMap.get(h) || 0) + 1);
      }
    }
  }

  const total = reviews.length;
  const topHighlights = Array.from(highlightMap.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  return {
    totalReviews: total,
    averageRating: Number((ratingSum / total).toFixed(2)),
    recommendationRate: Math.round((recommendCount / total) * 100),
    starCounts,
    pillarAverages: {
      workmanship: Number((workmanshipSum / total).toFixed(1)),
      punctuality: Number((punctualitySum / total).toFixed(1)),
      pricingTransparency: Number((pricingSum / total).toFixed(1)),
      siteCleanliness: Number((cleanlinessSum / total).toFixed(1)),
      technicianCourtesy: Number((courtesySum / total).toFixed(1)),
      materialQuality: Number((materialSum / total).toFixed(1)),
    },
    topHighlights,
  };
}
