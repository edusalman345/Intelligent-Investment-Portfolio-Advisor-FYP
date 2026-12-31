import { useEffect, useState } from 'react';
import type { FreeMarket } from '@ifms/contracts';

// Cached responses can arrive near expiry. Never start a fresh minute at render.
export function useDelayedWindow(data: FreeMarket | null | undefined, refresh: () => void, until = Infinity) {
  const [now,tick] = useState(Date.now);
  const expires = Math.min(until,...(data?.rows.flatMap(row=>[
    Date.parse(row.collectedAt)+60000,
    ...(row.history.length && row.historyCollectedAt ? [Date.parse(row.historyCollectedAt)+60000] : []),
  ]) ?? []));
  useEffect(()=>{
    if (Date.now() >= until) return;
    const timer = window.setInterval(refresh,50000);
    return ()=>window.clearInterval(timer);
  },[refresh,until]);
  useEffect(()=>{
    if (!Number.isFinite(expires) || expires <= now) return;
    const timer = window.setTimeout(()=>tick(Date.now()),Math.max(1,expires-Date.now()));
    return ()=>window.clearTimeout(timer);
  },[expires,now]);
  return Date.now() < expires;
}
