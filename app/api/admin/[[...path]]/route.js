import { forwardGodmode } from '../../../../lib/godmode-proxy.mjs';

export const dynamic = 'force-dynamic';

async function handle(request, { params }) {
  return forwardGodmode(request, (await params).path);
}

export { handle as GET, handle as POST };
