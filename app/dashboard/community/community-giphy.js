'use client';

import { createContext, useEffect, useState } from 'react';

export const GiphyContext = createContext({ settings: null, attachments: null });

export async function requestGiphy(path, key, params, signal) {
  const query = new URLSearchParams({ api_key: key, ...params });
  const response = await fetch(`https://api.giphy.com/v1/gifs${path}?${query}`, {
    cache: 'no-store', signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
  });
  if (!response.ok) {
    const error = new Error(response.status === 429 ? 'GIPHY has reached its request limit. Try again later.' : 'GIPHY is unavailable. Try again.');
    error.status = response.status;
    throw error;
  }
  return response.json();
}

const gifId = /^[A-Za-z0-9]{1,64}$/;
const firstUrl = (...values) => values.find(value => typeof value === 'string' && value.length > 0);

export function giphyResult(item) {
  if (typeof item?.id !== 'string' || !gifId.test(item.id)) return null;
  const images = item.images || {};
  const url = firstUrl(images.fixed_width?.url, images.original?.url, images.fixed_width_small?.url);
  if (!url) return null;
  return {
    id: item.id, title: typeof item.title === 'string' && item.title ? item.title : 'GIPHY reaction',
    url, preview: firstUrl(images.fixed_width_small?.url, url),
    still: firstUrl(images.fixed_width_small_still?.url, images.fixed_width_still?.url, images.original_still?.url),
  };
}

export function useGiphyAttachments(key, attachments) {
  const ids = [...new Set(attachments.filter(item => item?.catalog && item.provider === 'giphy').map(item => item.id))].sort().join(',');
  const [result, setResult] = useState(null);
  const [revision, refresh] = useState(0);
  useEffect(() => {
    if (!key || !ids) return;
    const controller = new AbortController();
    const group = ids.split(',');
    const batches = [];
    const byId = new Map();
    const failed = new Set();
    let timer;
    for (let offset = 0; offset < group.length; offset += 50) {
      batches.push(group.slice(offset, offset + 50));
    }

    async function load(batchList, allowRetry) {
      const responses = await Promise.allSettled(batchList.map(batch => requestGiphy('', key, { ids: batch.join(',') }, controller.signal)));
      if (controller.signal.aborted) return;
      const transient = [];
      for (const [index, response] of responses.entries()) {
        const batch = batchList[index];
        for (const id of batch) failed.delete(id);
        const data = response.status === 'fulfilled' ? response.value?.data : null;
        let invalid = !Array.isArray(data);
        if (Array.isArray(data)) {
          for (const item of data) {
            const gif = giphyResult(item);
            if (!gif || typeof item.rating !== 'string') { invalid = true; continue; }
            if ((item.rating === 'g' || item.rating === 'pg') && batch.includes(gif.id)) byId.set(gif.id, gif);
          }
        } else if (response.status === 'rejected' && (!response.reason?.status || response.reason.status >= 500)) {
          transient.push(batch);
        }
        if (invalid) for (const id of batch) if (!byId.has(id)) failed.add(id);
      }
      setResult({ key, ids, revision, byId: new Map(byId), failed: new Set(failed) });
      if (allowRetry && transient.length) timer = window.setTimeout(() => void load(transient, false), 1_000);
    }

    void load(batches, true);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [ids, key, revision]);

  const current = key && ids && result?.key === key && result.ids === ids ? result : null;
  return {
    byId: current?.byId || null,
    failed: current?.revision === revision ? current.failed : null,
    retry: () => refresh(value => value + 1),
  };
}
