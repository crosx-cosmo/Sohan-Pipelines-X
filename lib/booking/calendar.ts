import { bookingTimeSlots } from '@/lib/business-info';
import type { UrgencyLevel } from '@/lib/booking-status';

export const BUSINESS_ZONE = 'Asia/Kolkata';
export const MAX_VISIT_DAYS = 30;
export interface BusinessClock {
  day: string;
  minutes: number;
}

const india = new Intl.DateTimeFormat('en-GB', {
  timeZone: BUSINESS_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hourCycle: 'h23',
  hour: '2-digit',
  minute: '2-digit',
});

export function businessClock(now = new Date()): BusinessClock {
  const parts = Object.fromEntries(india.formatToParts(now).map((p) => [p.type, p.value]));
  return {
    day: [parts.year, parts.month, parts.day].join('-'),
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

// DayPicker returns the calendar square chosen in the browser, not an instant.
export function calendarDate(date: Date): string {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((n) => String(n).padStart(2, '0'))
    .join('-');
}

export function isCalendarDay(day: unknown): day is string {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const date = new Date(day + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === day;
}

// Arithmetic is on UTC calendar components of a validated YYYY-MM-DD, never a local midnight.
export function dateAfter(day: string, days: number) {
  const date = new Date(day + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function pickerDay(day: string) {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date, 12);
}

export function formatVisitDate(day: string, lang: 'en' | 'bn' = 'en'): string {
  if (!isCalendarDay(day)) return '—';
  return new Intl.DateTimeFormat(lang === 'bn' ? 'bn-IN' : 'en-IN', {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    weekday: 'short',
  }).format(new Date(day + 'T00:00:00Z'));
}

export function validVisit(day: string, clock = businessClock()) {
  return (
    isCalendarDay(day) &&
    day >= clock.day &&
    day <= dateAfter(clock.day, MAX_VISIT_DAYS) &&
    new Date(day + 'T00:00:00Z').getUTCDay() !== 0 &&
    (day !== clock.day || clock.minutes < 15 * 60)
  );
}

export function availableSlot(day: string, slot: string, clock = businessClock()) {
  const index = bookingTimeSlots.indexOf(slot);
  return (
    index >= 0 && validVisit(day, clock) && (day !== clock.day || (10 + index) * 60 > clock.minutes)
  );
}

export function visitIssue(
  urgency: UrgencyLevel,
  day: string | null,
  slot: string | null,
  clock = businessClock()
) {
  if (!day) return urgency === 'routine' || slot ? 'dateRequired' : null;
  if (!validVisit(day, clock)) return 'invalidDate';
  if (slot && !availableSlot(day, slot, clock)) return 'invalidSlot';
  return null;
}

// Keep database slot strings stable. Only translate labels for the five listed windows.
export function formatVisitTime(slot: string | null | undefined, bn: boolean): string {
  if (!slot) return '';
  const index = bookingTimeSlots.indexOf(slot);
  if (!bn || index < 0) return slot;
  const label = (hour: number) =>
    (hour < 12 ? 'সকাল ' : 'দুপুর ') + (((hour - 1) % 12) + 1).toLocaleString('bn-IN') + 'টা';
  return label(10 + index) + ' – ' + label(11 + index);
}
