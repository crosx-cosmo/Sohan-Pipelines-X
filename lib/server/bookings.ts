import {
  bookingRequest,
  canonicalPhone,
  isReceipt,
  isRecord,
  reference,
  textField,
  UUID_V4,
} from '@/lib/booking/contract';
import { mapUrgencyToDatabase } from '@/lib/booking-status';
import { isCalendarDay } from '@/lib/booking/calendar';
import type { CallRpc } from './database';
import { ApiFailure } from './http';

function parseReceipt(value: unknown) {
  if (!isRecord(value)) throw new ApiFailure(503, 'unavailable');
  const receipt = {
    bookingId: reference(value.booking_id),
    status: value.status,
    createdAt: value.created_at,
  };
  if (!isReceipt(receipt)) throw new ApiFailure(503, 'unavailable');
  return receipt;
}

export async function issueBooking(body: Record<string, unknown>, rpc: CallRpc) {
  const input = bookingRequest(body);
  if (!input) throw new ApiFailure(400, 'invalid');
  const raw = await rpc('receive_booking', {
    request_key: input.requestId,
    payload: {
      name: input.name,
      phone: input.phone,
      service: input.serviceId,
      urgency: mapUrgencyToDatabase(input.urgency),
      visit: input.preferredDate,
      slot: input.preferredTimeSlot,
      address: input.address,
      area: input.area,
      pincode: input.pincode,
      notes: input.notes,
    },
  });
  return { receipt: parseReceipt(raw) };
}

export async function reconcile(body: Record<string, unknown>, rpc: CallRpc) {
  const phone = canonicalPhone(body.phone);
  if (!phone || typeof body.requestId !== 'string' || !UUID_V4.test(body.requestId))
    throw new ApiFailure(400, 'invalid');
  const raw = await rpc('recover_booking', { request_key: body.requestId, p_phone: phone });
  return { receipt: raw === null ? null : parseReceipt(raw) };
}

export async function readBooking(body: Record<string, unknown>, rpc: CallRpc) {
  const phone = canonicalPhone(body.phone);
  const id = reference(body.bookingId);
  if (!phone || !id) throw new ApiFailure(400, 'invalid');
  const raw = await rpc('lookup_booking', { p_booking_id: id, p_phone: phone });
  if (raw === null) return { booking: null };
  const receipt = parseReceipt(raw);
  if (
    !isRecord(raw) ||
    receipt.bookingId !== id ||
    !textField(raw.customer_name, 1, 100) ||
    !textField(raw.service_name, 1, 160)
  )
    throw new ApiFailure(503, 'unavailable');
  const nullable = (value: unknown) => (typeof value === 'string' ? value : null);
  const history = Array.isArray(raw.status_history) ? raw.status_history : [];
  return {
    booking: {
      ...receipt,
      customerName: raw.customer_name,
      serviceName: raw.service_name,
      urgency: nullable(raw.urgency),
      preferredDate: isCalendarDay(raw.preferred_date) ? raw.preferred_date : null,
      preferredTimeSlot: nullable(raw.preferred_time),
      address: nullable(raw.address),
      area: nullable(raw.area),
      statusHistory: history.flatMap((h: unknown) =>
        isRecord(h) && textField(h.status, 1, 48) && typeof h.created_at === 'string'
          ? [{ status: h.status, createdAt: h.created_at }]
          : []
      ),
    },
  };
}
