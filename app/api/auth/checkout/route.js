import { forwardAuth } from '../../../../lib/auth-proxy.mjs';

export const dynamic = 'force-dynamic';
export const POST = request => forwardAuth(request, '/checkout');
