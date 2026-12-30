import { answer } from '@/lib/assistant/answer';
import { sources } from '@/lib/assistant/catalog';
import { parseAssistant } from '@/lib/assistant/schema';
import { ApiFailure, apiResponse, readBody } from '@/lib/server/http';
import { database } from '@/lib/server/database';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  return apiResponse(
    'assistant.answer',
    async () => {
      const input = parseAssistant(await readBody(req, 8192));
      if (!input) throw new ApiFailure(400, 'invalid');
      await database(req)('assistant_quota', {});
      return answer(input, sources, req.signal);
    },
    200,
    req
  );
}
