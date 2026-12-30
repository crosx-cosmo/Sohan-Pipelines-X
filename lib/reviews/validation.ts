import { z } from 'zod';
import { canonicalPhone, reference, textField, UUID_V4 } from '@/lib/booking/contract';
import { isCalendarDay } from '@/lib/booking/calendar';
import {
  roles,
  sorts,
  WORK_HIGHLIGHT_OPTIONS,
  publicReviewText,
  type SubmitWorkReviewInput,
  type ReviewFilter,
} from './model';

const id = z.string().regex(UUID_V4);
const count = z.int().nonnegative();
const star = z.int().min(1).max(5);
const text = (min: number, max: number) =>
  z
    .string()
    .trim()
    .refine((value) => textField(value, min, max));
const visit = z.string().refine(isCalendarDay).nullable();
const instant = z.iso.datetime({ offset: true });
const publicText = (min: number, max: number) =>
  text(min, max).refine((value) => publicReviewText(value));
const metrics = z.strictObject({
  workmanship: star,
  punctuality: star,
  pricingTransparency: star,
  siteCleanliness: star,
  technicianCourtesy: star,
  materialQuality: star,
});
const content = z.object({
  customerRole: z.enum(roles),
  rating: star,
  metrics,
  headline: publicText(1, 140),
  comment: publicText(10, 1200),
  highlights: z
    .array(z.enum(WORK_HIGHLIGHT_OPTIONS))
    .max(8)
    .refine((a) => new Set(a).size === a.length),
  wouldRecommend: z.boolean(),
});
export const credentials = z.object({
  phone: z.string().transform(canonicalPhone).pipe(z.string()),
  bookingId: z.string().transform(reference).pipe(z.string()),
});
export const command = credentials.extend({ requestId: id, version: count });
const save = command
  .extend(content.shape)
  .refine((val) => publicReviewText(val.headline + ' ' + val.comment, val.bookingId));
const cursor = z.object({ rank: z.int(), id, date: instant, revision: count });
const filter = z.object({
  limit: z.int().min(1).max(30).optional(),
  q: text(1, 100).optional(),
  sort: z.enum(sorts).optional(),
  service: text(1, 160).optional(),
  highlight: z.enum(WORK_HIGHLIGHT_OPTIONS).optional(),
  rating: star.optional(),
  cursor: cursor.optional(),
});
export function reviewFilter(input: unknown): ReviewFilter | null {
  return filter.safeParse(input).data ?? null;
}
export function parseReview(input: unknown): SubmitWorkReviewInput | null {
  return save.safeParse(input).data ?? null;
}

export const vote = z.object({ id });
const initial = text(1, 6);
const review = content.extend({
  id,
  customerName: initial,
  serviceName: text(1, 160),
  workDate: visit,
  verifiedWorkOrder: z.literal(true),
  version: z.int().positive(),
  helpfulCount: count,
  createdAt: instant,
  updatedAt: instant,
  voted: z.boolean(),
});
const average = z.number().min(1).max(5).nullable();
export const accessResult = z.object({
  serviceName: text(1, 160),
  customerName: initial,
  workDate: visit,
  version: count,
  review: review.nullable(),
});
export const saveResult = z.object({ review });
export const voteResult = z.object({ id, alreadyVoted: z.boolean(), helpfulCount: count });
export const deleteResult = z.object({ deleted: z.literal(true) });
export const pageResult = z.object({
  reviews: z.array(review).max(30),
  services: z.array(text(1, 160)),
  matched: count,
  next: cursor.nullable(),
  summary: z.object({
    totalReviews: count,
    averageRating: average,
    recommendationRate: z.number().min(0).max(100).nullable(),
    starCounts: z.object({ '1': count, '2': count, '3': count, '4': count, '5': count }),
    pillarAverages: z.object({
      workmanship: average,
      punctuality: average,
      pricingTransparency: average,
      siteCleanliness: average,
      technicianCourtesy: average,
      materialQuality: average,
    }),
    topHighlights: z.array(z.object({ label: text(1, 80), count })).max(8),
  }),
});
