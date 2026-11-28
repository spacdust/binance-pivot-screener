import { useState, useEffect, useRef, useCallback } from 'react';
import { CoinData, ScreenerStats } from '../types';
import { classifyPriceZone } from '../utils/pivotConfluence';

export function useScreenerSocket() {
  const [coinsMap, setCoinsMap] = useState<Map<string, CoinData>>(new Map());
  const [stats, setStats] = useState<ScreenerStats | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [lastMessageTime, setLastMessageTime] = useState<number>(0);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<number | null>(null);
  const pendingUpdatesRef = useRef<any[]>([]);
  const flushTimerRef = useRef<number | null>(null);
  const lastDataReceivedRef = useRef<number>(0);
  const lastWsMessageRef = useRef<number>(0);
  const wsStreamingRef = useRef(false);

  // Fetch REST snapshot as fallback / fast start / active 1.2s live stream
  const fetchInitialData = useCallback(async () => {
    const customApi = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '');
    const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    const urls: string[] = [];

    if (customApi) {
      urls.push(`${customApi}/api/screener`);
    }
    if (isLocal) {
      urls.push('http://127.0.0.1:5000/api/screener');
    }
    urls.push('/api/screener');

    for (const url of urls) {
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(3500) });
        if (res.ok) {
          const json = await res.json();
          if (json.data && Array.isArray(json.data) && json.data.length > 0) {
            setCoinsMap((prev) => {
              const newMap = new Map(prev);
              json.data.forEach((coin: CoinData) => {
                newMap.set(coin.symbol, coin);
              });
              return newMap;
            });
            if (json.stats) setStats(json.stats);
            const now = Date.now();
            lastDataReceivedRef.current = now;
            setLastMessageTime(now);
            setIsConnected(true);
            setIsLoading(false);
            return;
          }
        }
      } catch (err) {
        // Try next fallback URL
      }
    }

    // Static bundled snapshot fallback if all network APIs are unreachable
    try {
      const fallbackMod = await import('../data/screener-cache.json');
      const fallbackData = (fallbackMod as any).default || fallbackMod;
      if (Array.isArray(fallbackData) && fallbackData.length > 0) {
        setCoinsMap((prev) => {
          if (prev.size > 0) return prev;
          const newMap = new Map(prev);
          fallbackData.forEach((coin: any) => {
            newMap.set(coin.symbol, coin);
          });
          return newMap;
        });
        const now = Date.now();
        lastDataReceivedRef.current = now;
        setLastMessageTime(now);
        setIsLoading(false);
      }
    } catch (e) {
      // Ignored
    }
  }, []);

  // Continuous live stream polling loop (1.2s when WS is unavailable, 6s when WS is streaming)
  useEffect(() => {
    let isMounted = true;
    let pollTimer: number | null = null;

    const runPollLoop = async () => {
      if (!isMounted) return;
      const now = Date.now();
      const isWsStreaming = wsStreamingRef.current && (now - lastWsMessageRef.current < 3500);

      if (!isWsStreaming) {
        await fetchInitialData();
      }

      if (isMounted) {
        const nextDelay = isWsStreaming ? 6000 : 1200;
        pollTimer = window.setTimeout(runPollLoop, nextDelay);
      }
    };

    runPollLoop();

    return () => {
      isMounted = false;
      if (pollTimer) clearTimeout(pollTimer);
    };
  }, [fetchInitialData]);

  // Heartbeat monitor: marks connected if fresh data arrived within last 5s
  useEffect(() => {
    const heartbeatTimer = setInterval(() => {
      const now = Date.now();
      const isAlive = (now - lastDataReceivedRef.current) < 5000;
      setIsConnected(isAlive);
    }, 1000);

    return () => clearInterval(heartbeatTimer);
  }, []);

  // Connect WebSocket (with graceful fallback if ISP blocks direct Binance sockets)
  useEffect(() => {
    let isMounted = true;
    let mirrorIndex = 0;
    let consecutiveFailures = 0;
    const MAX_CONSECUTIVE_FAILURES = 2;

    const directMirrors = [
      'wss://fstream.binance.com/market/ws/!miniTicker@arr',
      'wss://fstream.binance.com/stream?streams=!miniTicker@arr',
    ];

    function getWsUrl(): string {
      const customWs = import.meta.env.VITE_WS_URL as string | undefined;
      if (customWs) return customWs;

      const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
      if (isLocal) {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        return `${protocol}//127.0.0.1:5000/ws`;
      }

      const url = directMirrors[mirrorIndex % directMirrors.length];
      mirrorIndex++;
      return url;
    }

    function connect() {
      if (!isMounted) return;
      if (consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
        console.log('[WS Hook] Direct Binance WebSocket unavailable on this network/ISP. Running seamlessly via Fast Live REST stream (1.2s).');
        return;
      }

      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) return;

      const wsUrl = getWsUrl();

      try {
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          if (!isMounted) return;
          consecutiveFailures = 0;
          console.log('[WS Hook] Connected successfully to:', wsUrl);
        };

        ws.onmessage = (event) => {
          if (!isMounted) return;
          try {
            const message = JSON.parse(event.data);
            const now = Date.now();
            lastWsMessageRef.current = now;
            lastDataReceivedRef.current = now;
            wsStreamingRef.current = true;
            setIsConnected(true);
            setLastMessageTime(now);

            // Case A: Full snapshot from custom server
            if (message.type === 'FULL_SNAPSHOT') {
              if (message.data && Array.isArray(message.data) && message.data.length > 0) {
                setCoinsMap((prev) => {
                  const newMap = new Map(prev);
                  message.data.forEach((coin: CoinData) => {
                    newMap.set(coin.symbol, coin);
                  });
                  return newMap;
                });
                setIsLoading(false);
              }
            }
            // Case B: Ticker update from custom server
            else if (message.type === 'TICKER_UPDATE') {
              pendingUpdatesRef.current.push(...message.data);
            }
            // Case C: Direct Binance !miniTicker@arr stream
            else {
              let rawTickers: any[] | null = null;
              if (Array.isArray(message) && message.length > 0 && message[0].s && message[0].c) {
                rawTickers = message;
              } else if (message?.data && Array.isArray(message.data) && message.data.length > 0 && message.data[0].s && message.data[0].c) {
                rawTickers = message.data;
              }

              if (rawTickers) {
                for (const ticker of rawTickers) {
                  pendingUpdatesRef.current.push({
                    symbol: ticker.s,
                    price: parseFloat(ticker.c),
                    volume24h: parseFloat(ticker.q),
                    isDirectBinance: true
                  });
                }
              }
            }

            // Buffer updates to batch re-renders smoothly (every 150ms)
            if (!flushTimerRef.current && pendingUpdatesRef.current.length > 0) {
              flushTimerRef.current = window.setTimeout(() => {
                if (!isMounted) return;
                const batch = pendingUpdatesRef.current;
                pendingUpdatesRef.current = [];
                flushTimerRef.current = null;

                if (batch.length === 0) return;

                setCoinsMap((prev) => {
                  const updated = new Map(prev);
                  for (const item of batch) {
                    const existing = updated.get(item.symbol);
                    if (!existing) continue;

                    if (item.isDirectBinance) {
                      const currentPrice = item.price;
                      const b = existing.baselines || ({} as any);
                      const c = existing.changes || ({} as any);

                      const calcChange = (openVal: number | null | undefined, oldVal = 0) => {
                        if (!openVal || openVal === 0) return oldVal;
                        return ((currentPrice - openVal) / openVal) * 100;
                      };

                      const newChanges: any = {
                        m1: Number(calcChange(b.open1m, c.m1).toFixed(2)),
                        m2: Number(calcChange(b.open2m, c.m2).toFixed(2)),
                        m3: Number(calcChange(b.open3m, c.m3).toFixed(2)),
                        m4: Number(calcChange(b.open4m, c.m4).toFixed(2)),
                        m5: Number(calcChange(b.open5m, c.m5).toFixed(2)),
                        m6: Number(calcChange(b.open6m, c.m6).toFixed(2)),
                        m7: Number(calcChange(b.open7m, c.m7).toFixed(2)),
                        m8: Number(calcChange(b.open8m, c.m8).toFixed(2)),
                        m9: Number(calcChange(b.open9m, c.m9).toFixed(2)),
                        m10: Number(calcChange(b.open10m, c.m10).toFixed(2)),
                        m11: Number(calcChange(b.open11m, c.m11).toFixed(2)),
                        m12: Number(calcChange(b.open12m, c.m12).toFixed(2)),
                        m13: Number(calcChange(b.open13m, c.m13).toFixed(2)),
                        m14: Number(calcChange(b.open14m, c.m14).toFixed(2)),
                        m15: Number(calcChange(b.open15m, c.m15).toFixed(2)),
                        m20: Number(calcChange(b.open20m, c.m20).toFixed(2)),
                        m25: Number(calcChange(b.open25m, c.m25).toFixed(2)),
                        m30: Number(calcChange(b.open30m, c.m30).toFixed(2)),
                        m35: Number(calcChange(b.open35m, c.m35).toFixed(2)),
                        m40: Number(calcChange(b.open40m, c.m40).toFixed(2)),
                        m45: Number(calcChange(b.open45m, c.m45).toFixed(2)),
                        m50: Number(calcChange(b.open50m, c.m50).toFixed(2)),
                        m55: Number(calcChange(b.open55m, c.m55).toFixed(2)),
                      };

                      for (let k = 1; k <= 24; k++) {
                        newChanges[`h${k}`] = Number(calcChange(b[`open${k}h`], (c as any)[`h${k}`]).toFixed(2));
                      }

                      const pCond = classifyPriceZone(currentPrice, existing.pivots);
                      const pCond1h = existing.pivots1h ? classifyPriceZone(currentPrice, existing.pivots1h) : null;
                      const pCond5m = existing.pivots5m ? classifyPriceZone(currentPrice, existing.pivots5m) : null;

                      updated.set(item.symbol, {
                        ...existing,
                        price: currentPrice,
                        volume24h: item.volume24h,
                        changes: newChanges,
                        pivotStatus: pCond && existing.pivotStatus ? { ...existing.pivotStatus, condition: pCond } : existing.pivotStatus,
                        pivotStatus1h: pCond1h && existing.pivotStatus1h ? { ...existing.pivotStatus1h, condition: pCond1h } : existing.pivotStatus1h,
                        pivotStatus5m: pCond5m && existing.pivotStatus5m ? { ...existing.pivotStatus5m, condition: pCond5m } : existing.pivotStatus5m,
                        lastUpdated: Date.now()
                      });
                    } else {
                      updated.set(item.symbol, {
                        ...existing,
                        price: item.price,
                        volume24h: item.volume24h,
                        changes: item.changes,
                        pivotStatus: item.pivotStatus,
                        pivotStatus1h: item.pivotStatus1h ?? existing.pivotStatus1h,
                        pivotStatus5m: item.pivotStatus5m ?? existing.pivotStatus5m,
                        lastUpdated: Date.now()
                      });
                    }
                  }
                  return updated;
                });
              }, 150);
            }
          } catch (err) {
            console.error('[WS Hook] Message parse error:', err);
          }
        };

        ws.onclose = () => {
          if (!isMounted) return;
          wsStreamingRef.current = false;
          consecutiveFailures++;
          if (consecutiveFailures < MAX_CONSECUTIVE_FAILURES) {
            reconnectTimeoutRef.current = window.setTimeout(connect, 3000);
          } else {
            console.log('[WS Hook] Stopped WebSocket retry loop; using Fast Live REST stream.');
          }
        };

        ws.onerror = () => {
          ws.close();
        };
      } catch (e) {
        consecutiveFailures++;
        if (consecutiveFailures < MAX_CONSECUTIVE_FAILURES) {
          reconnectTimeoutRef.current = window.setTimeout(connect, 3000);
        }
      }
    }

    connect();

    return () => {
      isMounted = false;
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      if (flushTimerRef.current) clearTimeout(flushTimerRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, []);

  const coinsList = Array.from(coinsMap.values());

  return {
    coins: coinsList,
    coinsMap,
    stats,
    isConnected,
    isLoading,
    lastMessageTime,
    refreshData: fetchInitialData
  };
}
