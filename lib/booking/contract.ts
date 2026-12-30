import { asciiDigits } from '../digits';
import { URGENCY_LEVELS, type UrgencyLevel } from '@/lib/booking-status';
import { visitIssue, type BusinessClock } from './calendar';

export const UUID_V4 = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const invalidText = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

export function textField(value: unknown, min: number, max: number): value is string {
  return (
    typeof value === 'string' &&
    value.trim().length >= min &&
    value.length <= max &&
    !invalidText.test(value)
  );
}

export function validName(name: unknown): name is string {
  return textField(name, 2, 80) && /^[\p{L}][\p{L}\p{M} .’'-]+$/u.test(name.trim());
}

export function canonicalPhone(value: unknown) {
  if (!textField(value, 10, 30)) return null;
  const digits = asciiDigits(value.trim()).replace(/[ ()-]/g, '');
  return /^(?:\+?91|0)?([6-9]\d{9})$/.exec(digits)?.[1] ?? null;
}

export function reference(value: unknown) {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9-]{3,63}$/.test(value.trim())) return null;
  return value.trim().toUpperCase();
}

export interface CreateBookingInput {
  requestId: string;
  name: string;
  phone: string;
  serviceId: string;
  urgency: UrgencyLevel;
  preferredDate: string | null;
  preferredTimeSlot: string | null;
  notes: string | null;
  address: string;
  area: string | null;
  pincode: string | null;
}

export function bookingRequest(val: unknown, clock?: BusinessClock): CreateBookingInput | null {
  if (!isRecord(val)) return null;
  const { requestId, name, serviceId, address, area, notes, preferredDate, preferredTimeSlot } = val;
  const pincode = typeof val.pincode === 'string' ? asciiDigits(val.pincode) : val.pincode;
  const phone = canonicalPhone(val.phone);
  const urgency = URGENCY_LEVELS.find((u) => u.id === val.urgency)?.id;
  if (
    !phone ||
    !urgency ||
    !validName(name) ||
    !textField(address, 5, 350) ||
    !textField(requestId, 36, 36) ||
    !UUID_V4.test(requestId) ||
    !textField(serviceId, 1, 120) ||
    !/^[\p{L}\p{M}\d_-]+$/u.test(serviceId) ||
    !(area === null || textField(area, 1, 100)) ||
    !(notes === null || textField(notes, 1, 600)) ||
    !(pincode === null || (typeof pincode === 'string' && /^[1-9]\d{5}$/.test(pincode))) ||
    !(preferredDate === null || textField(preferredDate, 10, 10)) ||
    !(preferredTimeSlot === null || textField(preferredTimeSlot, 1, 60)) ||
    visitIssue(urgency, preferredDate, preferredTimeSlot, clock)
  )
    return null;
  return {
    requestId,
    name: name.trim(),
    phone,
    serviceId,
    urgency,
    address: address.trim(),
    area: area?.trim() ?? null,
    pincode,
    notes: notes?.trim() ?? null,
    preferredDate,
    preferredTimeSlot,
  };
}

export interface CreatedBooking {
  bookingId: string;
  status: string;
  createdAt: string;
}

export function isReceipt(value: unknown): value is CreatedBooking {
  return (
    isRecord(value) &&
    !!reference(value.bookingId) &&
    textField(value.status, 1, 48) &&
    typeof value.createdAt === 'string' &&
    /^\d{4}-\d\d-\d\dT/.test(value.createdAt) &&
    Number.isFinite(Date.parse(value.createdAt))
  );
}
