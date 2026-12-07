import { getCertificate } from '../../../lib/academy-certificates.mjs';

const headers = { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' };

export async function GET(request) {
  const id = (new URL(request.url).searchParams.get('id') ?? '').trim().toUpperCase();
  const certificate = getCertificate(id);
  if (certificate.status !== 'valid') {
    return new Response('Certificate download unavailable.', {
      status: certificate.status === 'unavailable' ? 503 : 404, headers,
    });
  }

  try {
    const pdf = await fetch(certificate.pdfUrl, {
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(15000),
    });
    const type = pdf.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase();
    if (pdf.ok && pdf.body && type === 'application/pdf') {
      return new Response(pdf.body, {
        headers: {
          ...headers,
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="Beyond-Marks-${id}.pdf"`,
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }
  } catch {
    // Keep private storage details out of the response.
  }
  return new Response('The certificate PDF is temporarily unavailable.', { status: 502, headers });
}
