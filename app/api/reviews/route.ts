import type { NextRequest } from 'next/server';
import { UUID_V4 } from '@/lib/booking/contract';
import {
  accessResult,
  command,
  credentials,
  deleteResult,
  pageResult,
  parseReview,
  reviewFilter,
  saveResult,
  vote,
  voteResult,
} from '@/lib/reviews/validation';
import { apiResponse, ApiFailure, readBody } from '@/lib/server/http';
import { database } from '@/lib/server/database';

const cookieName = 'sohan_review_vote';
function voter(req: NextRequest) {
  const value = req.cookies.get(cookieName)?.value;
  return value && UUID_V4.test(value) ? value : null;
}
async function list(req: NextRequest, input: unknown) {
  const previous = voter(req);
  const device = previous ?? crypto.randomUUID();
  const response = await apiResponse(
    'reviews.list',
    async () => {
      const options = reviewFilter(input);
      if (!options) throw new ApiFailure(400, 'invalid');
      const page = await database(req)('review_page', { options: { ...options, voter: device } });
      return pageResult.parse(page);
    },
    200,
    req
  );
  // Functional, same-site cookie only. No identity fields or booking references.
  if (!previous && response.ok)
    response.headers.append(
      'Set-Cookie',
      cookieName +
        '=' +
        device +
        '; HttpOnly; Path=/api/reviews; Max-Age=15552000; SameSite=Strict' +
        (req.nextUrl.protocol === 'https:' ? '; Secure' : '')
    );
  return response;
}

export async function GET(req: NextRequest) {
  const limit = Number(req.nextUrl.searchParams.get('limit') ?? 10);
  return list(req, { limit });
}

export async function POST(req: NextRequest) {
  let input: Record<string, unknown>;
  try {
    input = await readBody(req);
  } catch (error) {
    return apiResponse(
      'reviews.read',
      async () => {
        throw error;
      },
      200,
      req
    );
  }
  if (input.action === 'list') return list(req, input.options);
  return apiResponse(
    'reviews.write',
    async () => {
      const rpc = database(req);
      if (input.action === 'eligible') {
        const values = credentials.safeParse(input);
        if (!values.success) throw new ApiFailure(400, 'invalid');
        return accessResult.parse(
          await rpc('review_action', { payload: { action: 'eligible', ...values.data } })
        );
      }
      if (input.action !== 'save') throw new ApiFailure(400, 'invalid');
      const values = parseReview(input);
      if (!values) throw new ApiFailure(422, 'invalid');
      return saveResult.parse(await rpc('review_action', { payload: { action: 'save', ...values } }));
    },
    200,
    req
  );
}

export async function PATCH(req: NextRequest) {
  return apiResponse(
    'reviews.helpful',
    async () => {
      const values = vote.safeParse(await readBody(req, 1024));
      if (!values.success) throw new ApiFailure(400, 'invalid');
      const device = voter(req);
      if (!device) throw new ApiFailure(428, 'cookiesRequired');
      return voteResult.parse(
        await database(req)('review_action', {
          payload: { action: 'vote', id: values.data.id, voter: device },
        })
      );
    },
    200,
    req
  );
}

export async function DELETE(req: NextRequest) {
  return apiResponse(
    'reviews.delete',
    async () => {
      const values = command.safeParse(await readBody(req, 2048));
      if (!values.success) throw new ApiFailure(400, 'invalid');
      return deleteResult.parse(
        await database(req)('review_action', { payload: { action: 'delete', ...values.data } })
      );
    },
    200,
    req
  );
}
