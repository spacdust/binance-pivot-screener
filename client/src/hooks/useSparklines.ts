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
  const [retryTick, setRetryTick] = useState(0);
  const cacheTimeRef = useRef<Map<string, number>>(new Map());
  const inFlightRef = useRef<Set<string>>(new Set());
  const retryCountRef = useRef<Map<string, number>>(new Map());

  const symbolsKey = symbols.join(',');
  const uniqueTfs = Array.from(new Set(tfs));
  const tfsKey = uniqueTfs.join(',');

  useEffect(() => {
    if (!symbolsKey || !tfsKey) return;
    let isMounted = true;
    let retryTimer: number | null = null;

    const now = Date.now();
    const activeTfs = tfsKey.split(',') as SparklineTf[];

    const toFetch = symbols.filter((sym) =>
      activeTfs.some((tf) => {
        const key = `${sym}:${tf}:${limit}`;
        if (inFlightRef.current.has(key)) return false;
        const lastFetched = cacheTimeRef.current.get(key) || 0;
        const retries = retryCountRef.current.get(key) || 0;
        return now - lastFetched > CACHE_TTL_MS && retries < 4;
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

    // Keep each Edge request small (3 symbols when 7 TFs active -> max 21 Binance klines/request)
    const chunkSize = activeTfs.length > 3 ? 3 : 10;
    const chunks: string[][] = [];
    for (let i = 0; i < toFetch.length; i += chunkSize) {
      chunks.push(toFetch.slice(i, i + chunkSize));
    }

    (async () => {
      let anyMissing = false;

      // Process chunks in controlled waves of 3 concurrent requests to avoid Binance rate-limit drops
      for (let i = 0; i < chunks.length; i += 3) {
        if (!isMounted) break;
        const wave = chunks.slice(i, i + 3);

        await Promise.all(
          wave.map(async (chunk) => {
            try {
              const url = `${baseUrl}?symbols=${encodeURIComponent(chunk.join(','))}&tfs=${encodeURIComponent(tfsKey)}&limit=${limit}`;
              const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
              if (!res.ok) {
                anyMissing = true;
                return;
              }
              const json = await res.json();
              const data = json?.data;
              if (!data || !isMounted) {
                anyMissing = true;
                return;
              }

              const fetchedAt = Date.now();
              setCandlesMap((prev) => {
                const next = new Map(prev);
                for (const sym of chunk) {
                  const tfObj = data[sym] as Record<string, OhlcCandle[]> | undefined;
                  for (const tf of activeTfs) {
                    const key = `${sym}:${tf}:${limit}`;
                    const candles = tfObj?.[tf];
                    if (Array.isArray(candles) && candles.length > 1) {
                      next.set(key, candles);
                      cacheTimeRef.current.set(key, fetchedAt);
                      retryCountRef.current.set(key, 0);
                    } else {
                      const prevRetries = retryCountRef.current.get(key) || 0;
                      retryCountRef.current.set(key, prevRetries + 1);
                      if (prevRetries + 1 < 4) anyMissing = true;
                    }
                  }
                }
                return next;
              });
            } catch (e) {
              anyMissing = true;
              for (const sym of chunk) {
                for (const tf of activeTfs) {
                  const key = `${sym}:${tf}:${limit}`;
                  retryCountRef.current.set(key, (retryCountRef.current.get(key) || 0) + 1);
                }
              }
            } finally {
              chunk.forEach((sym) => {
                activeTfs.forEach((tf) => inFlightRef.current.delete(`${sym}:${tf}:${limit}`));
              });
            }
          })
        );
      }

      if (anyMissing && isMounted) {
        retryTimer = window.setTimeout(() => {
          if (isMounted) setRetryTick((t) => t + 1);
        }, 1400);
      }
    })();

    return () => {
      isMounted = false;
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [symbolsKey, tfsKey, limit, retryTick]);

  const getCandles = useCallback(
    (symbol: string, tf: SparklineTf): OhlcCandle[] | undefined => {
      return candlesMap.get(`${symbol}:${tf}:${limit}`);
    },
    [candlesMap, limit]
  );

  return getCandles;
}
