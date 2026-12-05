import regions from '../../../../labs-service/regions.json';
import { quotaSlots } from '../../../../lib/lab-capacity.mjs';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const region = new URL(request.url).searchParams.get('region');
  if (!Object.hasOwn(regions, region)) return Response.json({error:'Unknown region'}, {status:400});
  try {
    const response = await fetch('https://codex-apim-617db5.azure-api.net/workspace-labs-quota/regions/' + region, {
      cache:'no-store', signal:AbortSignal.timeout(15000)
    });
    if (!response.ok) throw new Error('Quota service unavailable');
    const usage = await response.json();
    const slots = Object.fromEntries(regions[region].plans.map(plan => [plan, quotaSlots(usage, plan)]));
    return Response.json({region, slots, checkedAt:Date.now()}, {
      headers:{'Cache-Control':'public, max-age=0, s-maxage=15'}
    });
  } catch {
    return Response.json({error:'Availability unknown'}, {status:503, headers:{'Cache-Control':'no-store'}});
  }
}
