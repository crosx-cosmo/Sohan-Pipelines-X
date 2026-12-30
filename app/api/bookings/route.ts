import { readBody, apiResponse, ApiFailure } from '@/lib/server/http';
import { database } from '@/lib/server/database';
import { issueBooking, readBooking, reconcile } from '@/lib/server/bookings';

export async function POST(request: Request) {
  return apiResponse(
    'bookings',
    async () => {
      const body = await readBody(request, 8192);
      const rpc = database(request);
      switch (body.action) {
        case 'submit':
          return issueBooking(body, rpc);
        case 'lookup':
          return readBooking(body, rpc);
        case 'recover':
          return reconcile(body, rpc);
        default:
          throw new ApiFailure(400, 'invalid');
      }
    },
    200,
    request
  );
}
