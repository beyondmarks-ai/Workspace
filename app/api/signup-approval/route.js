import { validApproval } from '../../../lib/signup-approval.mjs';

export async function POST(request) {
  const reader = request.body?.getReader();
  if (!reader) return new Response(null,{status:400});
  const chunks = [];
  let size = 0;
  for (;;) {
    const {done,value} = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 1024) { await reader.cancel(); return new Response(null,{status:413}); }
    chunks.push(value);
  }
  let message;
  try { message = JSON.parse(Buffer.concat(chunks).toString()); }
  catch { return new Response(null,{status:400}); }
  return new Response(null,{status:validApproval(message?.fingerprint,message?.approval) ? 204 : 403,
    headers:{'Cache-Control':'no-store'}});
}
