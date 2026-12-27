import { useCallback, useEffect, useRef, useState } from 'react';

export type SparklineTf = '1m' | '5m' | '15m' | '30m' | '1h' | '4h' | '1d';
export type OhlcCandle = [number, number, number, number]; // [open, high, low, close]

const CACHE_TTL_MS = 60_000;

export function useSparklines(
  symbols: string[],
  tfs: SparklineTf[],
  limit: number = 40
) {
  const [candlesMap, setCandlesMap] = useState<Map<string, OhlcCandle[]>>(new Map());
  const cacheTimeRef = useRef<Map<string, number>>(new Map());
  const inFlightRef = useRef<Set<string>>(new Set());

  const symbolsKey = symbols.join(',');
  const uniqueTfs = Array.from(new Set(tfs));
  const tfsKey = uniqueTfs.join(',');

  useEffect(() => {
    if (!symbolsKey || !tfsKey) return;
    let isMounted = true;

    const now = Date.now();
    const activeTfs = tfsKey.split(',') as SparklineTf[];

    const toFetch = symbols.filter((sym) =>
      activeTfs.some((tf) => {
        const key = `${sym}:${tf}:${limit}`;
        if (inFlightRef.current.has(key)) return false;
        const lastFetched = cacheTimeRef.current.get(key) || 0;
        return now - lastFetched > CACHE_TTL_MS;
      })
    );

    if (toFetch.length === 0) return;

    toFetch.forEach((sym) => {
      activeTfs.forEach((tf) => inFlightRef.current.add(`${sym}:${tf}:${limit}`));
    });

    const customApi = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '');
    const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    const baseUrl = customApi
      ? `${customApi}/api/sparklines`
      : isLocal
      ? 'http://127.0.0.1:5000/api/sparklines'
      : '/api/sparklines';

    // Smaller chunks when fetching many timeframes at once to stay fast and parallel
    const chunkSize = activeTfs.length > 3 ? 6 : 15;
    const chunks: string[][] = [];
    for (let i = 0; i < toFetch.length; i += chunkSize) {
      chunks.push(toFetch.slice(i, i + chunkSize));
    }

    (async () => {
      await Promise.all(
        chunks.map(async (chunk) => {
          try {
            const url = `${baseUrl}?symbols=${encodeURIComponent(chunk.join(','))}&tfs=${encodeURIComponent(tfsKey)}&limit=${limit}`;
            const res = await fetch(url, { signal: AbortSignal.timeout(9000) });
            if (!res.ok) return;
            const json = await res.json();
            const data = json?.data;
            if (!data || !isMounted) return;

            const fetchedAt = Date.now();
            setCandlesMap((prev) => {
              const next = new Map(prev);
              for (const [sym, tfObj] of Object.entries(data) as [string, Record<string, OhlcCandle[]>][]) {
                if (!tfObj) continue;
                for (const [tf, candles] of Object.entries(tfObj)) {
                  if (Array.isArray(candles) && candles.length > 1) {
                    const key = `${sym}:${tf}:${limit}`;
                    next.set(key, candles);
                    cacheTimeRef.current.set(key, fetchedAt);
                  }
                }
              }
              return next;
            });
          } catch (e) {
            // Silently ignore network hiccup; next cycle will retry
          } finally {
            chunk.forEach((sym) => {
              activeTfs.forEach((tf) => inFlightRef.current.delete(`${sym}:${tf}:${limit}`));
            });
          }
        })
      );
    })();

    return () => {
      isMounted = false;
    };
  }, [symbolsKey, tfsKey, limit]);

  const getCandles = useCallback(
    (symbol: string, tf: SparklineTf): OhlcCandle[] | undefined => {
      return candlesMap.get(`${symbol}:${tf}:${limit}`);
    },
    [candlesMap, limit]
  );

  return getCandles;
}
