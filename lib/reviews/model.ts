export const metricKeys = [
  'workmanship',
  'punctuality',
  'pricingTransparency',
  'siteCleanliness',
  'technicianCourtesy',
  'materialQuality',
] as const;
export const roles = [
  'Homeowner',
  'Commercial Business Owner',
  'Apartment / Facility Manager',
  'Industrial Site Engineer',
  'Residential Tenant',
] as const;
export const WORK_HIGHLIGHT_OPTIONS = [
  'Leak-Free Precision',
  'On-Time Arrival',
  'Transparent Pricing',
  'Clean Worksite Post-Job',
  'Genuine Spare Parts Used',
  'Fast Emergency Response',
  'Polite & Licensed Technician',
  'Durable Pipe Fitting',
] as const;
export const sorts = ['newest', 'highest', 'lowest', 'helpful'] as const;
export type ReviewSort = (typeof sorts)[number];
export type Metric = (typeof metricKeys)[number];
export type WorkBasisMetrics = Record<Metric, number>;
export type ReviewContent = {
  customerRole: string;
  rating: number;
  metrics: WorkBasisMetrics;
  headline: string;
  comment: string;
  highlights: string[];
  wouldRecommend: boolean;
};
export type VerifiedWorkReview = ReviewContent & {
  id: string;
  version: number;
  customerName: string;
  serviceName: string;
  workDate: string | null;
  helpfulCount: number;
  verifiedWorkOrder: true;
  createdAt: string;
  updatedAt: string;
  voted: boolean;
};
export interface ReviewAnalyticsSummary {
  totalReviews: number;
  averageRating: number | null;
  recommendationRate: number | null;
  starCounts: Record<number, number>;
  pillarAverages: Record<Metric, number | null>;
  topHighlights: { label: string; count: number }[];
}
export interface ReviewCursor {
  rank: number;
  date: string;
  id: string;
  revision: number;
}
export interface ReviewFilter {
  limit?: number;
  sort?: ReviewSort;
  q?: string;
  rating?: number;
  service?: string;
  highlight?: string;
  cursor?: ReviewCursor;
}
export interface ReviewPage {
  reviews: VerifiedWorkReview[];
  summary: ReviewAnalyticsSummary;
  services: string[];
  matched: number;
  next: ReviewCursor | null;
}
export interface Credentials {
  bookingId: string;
  phone: string;
}
export interface ReviewAccess {
  serviceName: string;
  customerName: string;
  workDate: string | null;
  version: number;
  review: VerifiedWorkReview | null;
}
export type Command = Credentials & { requestId: string; version: number };
export type SubmitWorkReviewInput = Command & ReviewContent;
export const startingScores: WorkBasisMetrics = {
  workmanship: 0,
  punctuality: 0,
  pricingTransparency: 0,
  siteCleanliness: 0,
  technicianCourtesy: 0,
  materialQuality: 0,
};

export function publicReviewText(input: string, reference = '') {
  const folded = input.normalize('NFKC').toLowerCase();
  return (
    !/(?:\p{N}[\s.()+-]*){9}|@|https?:\/\/|www\.|\b(?:sp|sop)-[\da-z-]+|[<>]/iu.test(folded) &&
    (!reference || !folded.includes(reference.toLowerCase()))
  );
}
