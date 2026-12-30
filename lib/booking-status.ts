/**
 * Booking status values, kept in sync with the `bookings.status` column in
 * Supabase. Do not add/remove values here without also updating the
 * database (e.g. a check constraint or enum type), if one exists.
 */
export const BOOKING_STATUSES = [
  'pending',
  'confirmed',
  'assigned',
  'in_progress',
  'completed',
  'cancelled',
  'rescheduled',
] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const bookingStatusLabels: Record<BookingStatus, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  assigned: 'Technician Assigned',
  in_progress: 'In Progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
  rescheduled: 'Rescheduled',
};

export const bookingStatusDescriptions: Record<BookingStatus, string> = {
  pending: 'We have received your request and will confirm shortly.',
  confirmed: 'Your booking is confirmed.',
  assigned: 'A technician has been assigned to your job.',
  in_progress: 'Work is currently underway.',
  completed: 'This job has been completed.',
  cancelled: 'This booking was cancelled.',
  rescheduled: 'This booking has been rescheduled.',
};

export const bengaliStatusDescriptions: Record<BookingStatus, string> = {
  pending: 'আপনার অনুরোধ পেয়েছি। এখনও সময় নিশ্চিত করা হয়নি।',
  confirmed: 'আপনার ভিজিট নিশ্চিত করা হয়েছে।',
  assigned: 'আপনার কাজের জন্য টেকনিশিয়ান নিযুক্ত হয়েছেন।',
  in_progress: 'কাজ চলছে।',
  completed: 'কাজ শেষ হয়েছে।',
  cancelled: 'বুকিং বাতিল হয়েছে।',
  rescheduled: 'ভিজিটের সময় পরিবর্তন হয়েছে।',
};

/** Tailwind classes for status badges/timeline dots, keyed by status. */
export const bookingStatusStyles: Record<BookingStatus, string> = {
  pending: 'bg-amber-500/10 text-amber-900 dark:text-amber-400 border-amber-500/20',
  confirmed: 'bg-blue-500/10 text-blue-800 dark:text-blue-400 border-blue-500/20',
  assigned: 'bg-violet-500/10 text-violet-800 dark:text-violet-400 border-violet-500/20',
  in_progress: 'bg-primary/10 text-primary border-primary/20',
  completed: 'bg-success/10 text-success border-success/20',
  cancelled: 'bg-destructive/10 text-destructive border-destructive/20',
  rescheduled: 'bg-orange-500/10 text-orange-900 dark:text-orange-400 border-orange-500/20',
};

export function isBookingStatus(value: string): value is BookingStatus {
  return (BOOKING_STATUSES as readonly string[]).includes(value);
}

const bengaliStatus: Record<BookingStatus, string> = {
  pending: 'নিশ্চিতকরণের অপেক্ষায়',
  confirmed: 'ভিজিট নিশ্চিত',
  assigned: 'টেকনিশিয়ান নিযুক্ত',
  in_progress: 'কাজ চলছে',
  completed: 'কাজ শেষ',
  cancelled: 'বাতিল',
  rescheduled: 'সময় পরিবর্তিত',
};
export function bookingStatusLabel(status: string, bn = false): string {
  return isBookingStatus(status) ? (bn ? bengaliStatus : bookingStatusLabels)[status] : status;
}

export function bookingStatusStyle(status: string): string {
  return isBookingStatus(status)
    ? bookingStatusStyles[status]
    : 'bg-muted text-muted-foreground border-border';
}

/** Urgency levels captured during booking and stored on `bookings.urgency`. */
export const URGENCY_LEVELS = [
  {
    id: 'emergency',
    label: 'Emergency',
    description: 'Active leak, flooding, or no water — need help ASAP.',
  },
  {
    id: 'urgent',
    label: 'Urgent',
    description: 'Needs attention within the next 24 hours.',
  },
  {
    id: 'routine',
    label: 'Routine',
    description: 'Flexible timing, not time-critical.',
  },
] as const;

export type UrgencyLevel = (typeof URGENCY_LEVELS)[number]['id'];

const databaseUrgency = { emergency: 'emergency', urgent: 'today', routine: 'flexible' } as const;
export function mapUrgencyToDatabase(value: UrgencyLevel) {
  return databaseUrgency[value];
}

export function urgencyLabel(id: string, bn = false): string {
  const level = URGENCY_LEVELS.find((u) => u.id === id || databaseUrgency[u.id] === id);
  if (!level) return id;
  return bn ? { emergency: 'জরুরি', urgent: 'দ্রুত', routine: 'সাধারণ' }[level.id] : level.label;
}
