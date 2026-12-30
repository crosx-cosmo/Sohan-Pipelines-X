import { asciiDigits } from '../digits';
type BookingLink = { service?: string | null; area?: string | null; pincode?: string | null };
type Params = Pick<URLSearchParams, 'get'>;
const normalized = (value: string) => value.normalize('NFC').trim().toLowerCase();

export function bookingLink({ service, area, pincode }: BookingLink = {}) {
  const params = new URLSearchParams();
  if (service?.trim()) params.set('service', service.trim());
  if (area?.trim()) params.set('area', area.trim());
  if (pincode?.trim()) params.set('pincode', asciiDigits(pincode.trim()));
  return params.size ? '/book?' + params.toString() : '/book';
}

export function trackingLink(id: string) {
  return '/find-booking?' + new URLSearchParams({ id: id.trim() }).toString();
}

export function reviewLink(id: string) {
  return '/reviews?' + new URLSearchParams({ bookingId: id.trim() }).toString() + '#write-review';
}

export function parseBookingLink(params: Params) {
  return {
    area: params.get('area')?.trim() || params.get('locality')?.trim() || '',
    pincode: asciiDigits(params.get('pincode')?.trim() || ''),
    service: params.get('service')?.trim() || '',
  };
}

export function lookupId(params: Params) {
  return params.get('id')?.trim() || params.get('bookingId')?.trim() || '';
}

function only<T>(matches: T[]): T | null {
  return matches.length === 1 ? matches[0] : null;
}

export function resolveArea<T extends { locality: string; pincode?: string | null; active?: boolean }>(
  areas: T[],
  area: string,
  pincode: string
) {
  const name = normalized(area);
  if (!name && !pincode) return null;
  return only(
    areas.filter(
      (a) =>
        a.active !== false &&
        (!name || normalized(a.locality) === name) &&
        (!pincode || a.pincode === pincode)
    )
  );
}

export function resolveService<T extends { id: string; slug: string; name: string; active?: boolean }>(
  services: T[],
  value: string
) {
  const key = normalized(value);
  if (!key) return null;
  const eligible = services.filter((s) => s.active !== false);
  const direct = eligible.filter((s) => normalized(s.id) === key || normalized(s.slug) === key);
  return only(direct.length ? direct : eligible.filter((s) => normalized(s.name) === key));
}
