import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

function signature(fingerprint, expires) {
  return createHmac('sha256', process.env.SIGNUP_EMAIL_CONNECTION)
    .update(`workspace-registration-v1:${expires}:${fingerprint}`).digest('hex');
}

export function approveRegistration(body) {
  delete body.workspaceApproval;
  const fingerprint = createHash('sha256').update(JSON.stringify(body)).digest('hex');
  const expires = Date.now() + 120000;
  return { ...body, workspaceApproval: { expires, mac: signature(fingerprint, expires) } };
}

export function validApproval(fingerprint, approval) {
  const now = Date.now();
  return typeof fingerprint === 'string' && /^[a-f0-9]{64}$/.test(fingerprint) &&
    Number.isSafeInteger(approval?.expires) && approval.expires > now && approval.expires <= now + 150000 &&
    typeof approval.mac === 'string' && /^[a-f0-9]{64}$/.test(approval.mac) &&
    timingSafeEqual(Buffer.from(approval.mac,'hex'), Buffer.from(signature(fingerprint, approval.expires),'hex'));
}
