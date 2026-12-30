import { requestJson } from './request';
import { checkClientActionCooldown } from './security-shield';
import { newId } from './new-id';
import { clearPending, loadPending, savePending } from './booking/recovery';
import {
  canonicalPhone,
  isReceipt,
  isRecord,
  reference,
  textField,
  type CreatedBooking,
  type CreateBookingInput,
} from './booking/contract';
import type { UrgencyLevel } from './booking-status';

export type { CreatedBooking, CreateBookingInput };
export { calendarDate } from './booking/calendar';

export interface LocalBooking {
  id: string;
  bookingId: string;
  customerId: string;
  customerName: string;
  phone: string;
  serviceName: string;
  urgency: string;
  preferredDate: string | null;
  preferredTimeSlot: string | null;
  address: string;
  area: string | null;
  notes: string | null;
  status: string;
  createdAt: string;
}

/**
 * Customer bookings are never persisted to localStorage (privacy hardening from Sohan-Pipelines-X).
 * Kept for existing frontend import compatibility.
 */
export function getLatestLocalBooking(): LocalBooking | null {
  return null;
}

export function getRecentLocalBookings(): LocalBooking[] {
  return [];
}

type FailureCode =
  | 'invalid'
  | 'serviceUnavailable'
  | 'rejected'
  | 'limited'
  | 'unknown'
  | 'unavailable'
  | 'conflict';

export class BookingError extends Error {
  readonly code: FailureCode;
  constructor(code: FailureCode, message?: string) {
    super(message || code);
    this.code = code;
  }
}

export type Submission =
  | { stage: 'draft' | 'submitting' }
  | { stage: 'failed'; reason: FailureCode }
  | { stage: 'unknown'; requestId: string }
  | {
      stage: 'received' | 'awaiting' | 'confirmed';
      receipt: CreatedBooking;
      source: 'submit' | 'recover';
    };

export function acknowledged(
  receipt: CreatedBooking,
  source: 'submit' | 'recover'
): Submission {
  return {
    stage:
      receipt.status === 'pending'
        ? 'awaiting'
        : receipt.status === 'confirmed'
          ? 'confirmed'
          : 'received',
    receipt,
    source,
  };
}

function userFacingBookingError(code: FailureCode): string {
  switch (code) {
    case 'limited':
      return 'Too many booking attempts. Please wait a minute and try again.';
    case 'invalid':
      return 'Please provide a valid name, 10-digit phone number, service, address, and visit window.';
    case 'serviceUnavailable':
      return 'The selected service is currently unavailable. Please choose another service or contact us on WhatsApp.';
    case 'conflict':
      return 'This booking request was already processed with different details. Please start a fresh booking.';
    default:
      return 'We could not save your online booking right now. Please try again or book instantly on WhatsApp below.';
  }
}

async function bookingAction(
  action: 'submit' | 'recover' | 'lookup',
  payload: object
) {
  const submitting = action === 'submit';
  if (!checkClientActionCooldown('booking-' + action, submitting ? 6 : 10).allowed) {
    throw new BookingError('limited', userFacingBookingError('limited'));
  }

  try {
    const { ok, status, result } = await requestJson('/api/bookings', {
      action,
      ...payload,
    });
    if (status === 429) {
      throw new BookingError('limited', userFacingBookingError('limited'));
    }
    if (!ok && status < 500) {
      const rawCode = isRecord(result) ? result.code : null;
      const code: FailureCode =
        rawCode === 'serviceUnavailable' ||
        rawCode === 'conflict' ||
        rawCode === 'rejected'
          ? rawCode
          : 'invalid';
      throw new BookingError(code, userFacingBookingError(code));
    }
    if (!ok || !isRecord(result)) {
      throw new Error('Missing response');
    }
    return result;
  } catch (error) {
    if (error instanceof BookingError) throw error;
    const code: FailureCode = submitting ? 'unknown' : 'unavailable';
    throw new BookingError(code, userFacingBookingError(code));
  }
}

export interface LegacyCreateBookingInput {
  requestId?: string;
  name?: string;
  customerName?: string;
  phone?: string;
  customerPhone?: string;
  serviceId: string;
  serviceName?: string;
  urgency: UrgencyLevel;
  preferredDate?: string | null;
  preferredTimeSlot?: string | null;
  address: string;
  area?: string | null;
  pincode?: string | null;
  notes?: string | null;
}

/**
 * Submits a verified booking strictly through POST /api/bookings (`receive_booking` RPC).
 * Supports both the Sohan-Pipelines-X contract and the existing booking-section input shape.
 * Never creates fake local booking IDs on failure.
 */
export async function createBooking(
  input: CreateBookingInput | LegacyCreateBookingInput
): Promise<CreatedBooking> {
  const rawName =
    ('name' in input && input.name) ||
    ('customerName' in input && input.customerName) ||
    '';
  const rawPhone =
    ('phone' in input && input.phone) ||
    ('customerPhone' in input && input.customerPhone) ||
    '';
  const phone = canonicalPhone(rawPhone);
  if (!phone) {
    throw new BookingError('invalid', userFacingBookingError('invalid'));
  }

  const requestId =
    input.requestId || loadPending() || newId();
  savePending(requestId);

  const payload: CreateBookingInput = {
    requestId,
    name: rawName.trim(),
    phone,
    serviceId: input.serviceId,
    urgency: input.urgency,
    preferredDate: input.preferredDate ?? null,
    preferredTimeSlot: input.preferredTimeSlot ?? null,
    address: input.address.trim(),
    area: input.area?.trim() || null,
    pincode: input.pincode?.trim() || null,
    notes: input.notes?.trim() || null,
  };

  const { receipt } = await bookingAction('submit', payload);
  if (!isReceipt(receipt)) {
    throw new BookingError('unknown', userFacingBookingError('unknown'));
  }
  clearPending();
  return receipt;
}

export async function recoverBooking(
  requestId: string,
  phoneInput: string
): Promise<CreatedBooking | null> {
  const phone = canonicalPhone(phoneInput);
  if (!phone) {
    throw new BookingError('invalid', userFacingBookingError('invalid'));
  }
  const { receipt } = await bookingAction('recover', { requestId, phone });
  if (receipt === null) return null;
  if (!isReceipt(receipt)) {
    throw new BookingError('unavailable', userFacingBookingError('unavailable'));
  }
  clearPending();
  return receipt;
}

export interface BookingLookupResult {
  bookingId: string;
  customerName: string;
  serviceName: string;
  urgency: string | null;
  status: string;
  preferredDate: string | null;
  preferredTimeSlot: string | null;
  address: string | null;
  area: string | null;
  createdAt: string;
  statusHistory: Array<{ status: string; note?: string | null; createdAt: string }>;
}

/**
 * Looks up booking status strictly through POST /api/bookings (`lookup_booking` RPC).
 * Zero direct browser queries to booking tables.
 */
export async function findBooking(
  bookingIdInput: string,
  phoneInput: string
): Promise<BookingLookupResult | null> {
  const bookingId = reference(bookingIdInput);
  const phone = canonicalPhone(phoneInput);
  if (!bookingId || !phone) {
    throw new BookingError('invalid', 'Please enter a valid Booking ID and 10-digit registered phone number.');
  }

  const { booking } = await bookingAction('lookup', { bookingId, phone });
  if (booking === null) return null;
  if (
    !isRecord(booking) ||
    !isReceipt(booking) ||
    booking.bookingId !== bookingId ||
    !textField(booking.customerName, 1, 100) ||
    !textField(booking.serviceName, 1, 160) ||
    !Array.isArray(booking.statusHistory)
  ) {
    throw new BookingError('unavailable', userFacingBookingError('unavailable'));
  }

  const optional = (s: unknown) => (typeof s === 'string' ? s : null);
  return {
    bookingId,
    customerName: booking.customerName,
    serviceName: booking.serviceName,
    urgency: optional(booking.urgency),
    status: booking.status,
    preferredDate: optional(booking.preferredDate),
    preferredTimeSlot: optional(booking.preferredTimeSlot),
    address: optional(booking.address),
    area: optional(booking.area),
    createdAt: booking.createdAt,
    statusHistory: booking.statusHistory
      .flatMap((entry: unknown) =>
        isRecord(entry) &&
        textField(entry.status, 1, 48) &&
        typeof entry.createdAt === 'string' &&
        Number.isFinite(Date.parse(entry.createdAt))
          ? [{ status: entry.status, note: optional(entry.note), createdAt: entry.createdAt }]
          : []
      )
      .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)),
  };
}
