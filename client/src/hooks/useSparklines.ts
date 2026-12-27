import { useEffect, useRef, useState } from 'react';

export interface SparklineEntry {
  h1: number[];
  h4: number[];
}

const CACHE_TTL_MS = 90_000;

export function useSparklines(symbols: string[]) {
  const [sparklinesMap, setSparklinesMap] = useState<Map<string, SparklineEntry>>(new Map());
  const cacheTimeRef = useRef<Map<string, number>>(new Map());
  const inFlightRef = useRef<Set<string>>(new Set());

  const symbolsKey = symbols.join(',');

  useEffect(() => {
    if (!symbolsKey) return;
    let isMounted = true;

    const now = Date.now();
    const toFetch = symbols.filter((sym) => {
      if (inFlightRef.current.has(sym)) return false;
      const lastFetched = cacheTimeRef.current.get(sym) || 0;
      return now - lastFetched > CACHE_TTL_MS;
    });

    if (toFetch.length === 0) return;

    toFetch.forEach((s) => inFlightRef.current.add(s));

    const customApi = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '');
    const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    const baseUrl = customApi
      ? `${customApi}/api/sparklines`
      : isLocal
      ? 'http://127.0.0.1:5000/api/sparklines'
      : '/api/sparklines';

    // Chunk into batches of 15 symbols for fast parallel serverless responses
    const chunks: string[][] = [];
    for (let i = 0; i < toFetch.length; i += 15) {
      chunks.push(toFetch.slice(i, i + 15));
    }

    (async () => {
      await Promise.all(
        chunks.map(async (chunk) => {
          try {
            const res = await fetch(`${baseUrl}?symbols=${encodeURIComponent(chunk.join(','))}`, {
              signal: AbortSignal.timeout(8000),
            });
            if (!res.ok) return;
            const json = await res.json();
            const data = json?.data;
            if (!data || !isMounted) return;

            const fetchedAt = Date.now();
            setSparklinesMap((prev) => {
              const next = new Map(prev);
              for (const [sym, entry] of Object.entries(data) as [string, SparklineEntry][]) {
                if (entry && (entry.h1?.length > 1 || entry.h4?.length > 1)) {
                  next.set(sym, entry);
                  cacheTimeRef.current.set(sym, fetchedAt);
                }
              }
              return next;
            });
          } catch (e) {
            // Silently ignore network hiccup; next cycle will retry
          } finally {
            chunk.forEach((s) => inFlightRef.current.delete(s));
          }
        })
      );
    })();

    return () => {
      isMounted = false;
    };
  }, [symbolsKey]);

  return sparklinesMap;
}
