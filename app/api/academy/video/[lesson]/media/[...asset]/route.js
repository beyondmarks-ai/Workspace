import { serveAcademyMedia } from '../../../../../../../lib/academy-video.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  const { lesson, asset } = await params;
  return serveAcademyMedia(request, lesson, asset);
}

export const HEAD = GET;
