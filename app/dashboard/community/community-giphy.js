'use client';

import { createContext, useEffect, useState } from 'react';

export const GiphyContext = createContext({ settings: null, attachments: null });

export async function requestGiphy(path, key, params, signal) {
  const query = new URLSearchParams({ api_key: key, ...params });
  const response = await fetch(`https://api.giphy.com/v1/gifs${path}?${query}`, {
    cache: 'no-store', signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
  });
  if (response.status === 429) throw new Error('GIPHY has reached its request limit. Try again later.');
  if (!response.ok) throw new Error('GIPHY is unavailable. Try again.');
  return response.json();
}

export function giphyResult(item) {
  const images = item.images || {};
  return {
    id: item.id, title: item.title || 'GIPHY reaction',
    url: images.fixed_width?.url || images.original?.url,
    preview: images.fixed_width_small?.url || images.fixed_width?.url || images.original?.url,
    still: images.fixed_width_small_still?.url || images.fixed_width_still?.url || images.original_still?.url,
  };
}

export function useGiphyAttachments(key, attachments) {
  const ids = [...new Set(attachments.filter(item => item?.catalog && item.provider === 'giphy').map(item => item.id))].sort().join(',');
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!key || !ids) return;
    const controller = new AbortController();
    const group = ids.split(',');
    const requests = [];
    for (let offset = 0; offset < group.length; offset += 50) {
      requests.push(requestGiphy('', key, { ids: group.slice(offset, offset + 50).join(',') }, controller.signal));
    }
    Promise.allSettled(requests).then(responses => {
      if (controller.signal.aborted) return;
      const results = responses.flatMap(response => response.status === 'fulfilled' && Array.isArray(response.value.data) ? response.value.data : []);
      const allowed = results.filter(item => item.rating === 'g' || item.rating === 'pg');
      setResult({ ids, byId: new Map(allowed.map(item => [item.id, giphyResult(item)])) });
    });
    return () => controller.abort();
  }, [ids, key]);
  return key && ids && result?.ids === ids ? result.byId : null;
}
