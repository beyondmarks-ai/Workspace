import { answerMarksRequest } from '../../../lib/marks-rag.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request) {
  return answerMarksRequest(request);
}
