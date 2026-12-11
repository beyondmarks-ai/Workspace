import { startAcademyPlayback } from '../../../../../lib/academy-video.mjs';

export const runtime = 'nodejs';

export async function POST(request, { params }) {
  return startAcademyPlayback(request, (await params).lesson);
}
