import React, { useId } from 'react';
import { OhlcCandle } from '../hooks/useSparklines';

interface MiniSparklineProps {
  candles?: OhlcCandle[];
  fallbackCloses?: number[];
  tfLabel: string;
  compact?: boolean;
}

export const MiniSparkline: React.FC<MiniSparklineProps> = ({
  candles,
  fallbackCloses,
  tfLabel,
  compact = false,
}) => {
  const gradId = useId();
  const width = 108;
  const height = compact ? 30 : 35;
  const padX = 2.5;
  const padY = 3.5;

  const hasRealOhlc = Boolean(candles && candles.length > 1);
  const hasFallback = Boolean(!hasRealOhlc && fallbackCloses && fallbackCloses.length > 1);

  if (!hasRealOhlc && !hasFallback) {
    return (
      <div
        className="mx-auto flex items-center justify-center rounded-xs bg-[#12151a]/70 border border-[#2b313a]/60"
        style={{ width: `${width}px`, height: `${height}px` }}
        title={`Memuat chart mini ${tfLabel}...`}
      >
        <div className="w-14 h-[2px] rounded-full bg-[#2b313a] animate-pulse" />
      </div>
    );
  }

  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  // Fallback smooth Area/Line chart when only close prices exist (e.g., Futures-only contracts on US-hosted serverless)
  if (!hasRealOhlc && fallbackCloses) {
    const min = Math.min(...fallbackCloses);
    const max = Math.max(...fallbackCloses);
    const range = max - min || 1;
    const first = fallbackCloses[0];
    const last = fallbackCloses[fallbackCloses.length - 1];
    const isUp = last >= first;
    const pct = first !== 0 ? ((last - first) / first) * 100 : 0;
    const color = isUp ? '#0ecb81' : '#f6465d';

    const pts = fallbackCloses.map((v, idx) => ({
      x: padX + (idx / (fallbackCloses.length - 1)) * innerW,
      y: padY + (1 - (v - min) / range) * innerH,
    }));
    const linePts = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const areaPath = [
      `M ${pts[0].x.toFixed(1)} ${height - 1}`,
      ...pts.map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`),
      `L ${pts[pts.length - 1].x.toFixed(1)} ${height - 1}`,
      'Z',
    ].join(' ');
    const lastPt = pts[pts.length - 1];

    return (
      <div
        className="relative mx-auto flex items-center justify-center rounded-xs bg-[#12151a]/90 border border-[#2b313a]/80 hover:border-[#474d57] transition-colors overflow-hidden"
        style={{ width: `${width}px`, height: `${height}px` }}
        title={`Tren ${tfLabel} (${fallbackCloses.length} titik): ${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`}
      >
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.28" />
              <stop offset="100%" stopColor={color} stopOpacity="0.02" />
            </linearGradient>
          </defs>
          <line x1={0} y1={height * 0.33} x2={width} y2={height * 0.33} stroke="#2b313a" strokeWidth="0.5" opacity="0.4" />
          <line x1={0} y1={height * 0.66} x2={width} y2={height * 0.66} stroke="#2b313a" strokeWidth="0.5" opacity="0.4" />
          <line
            x1={padX}
            y1={lastPt.y}
            x2={width - padX}
            y2={lastPt.y}
            stroke={color}
            strokeWidth="0.7"
            strokeDasharray="2 2"
            opacity="0.55"
          />
          <path d={areaPath} fill={`url(#${gradId})`} />
          <polyline fill="none" stroke={color} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" points={linePts} />
          <circle cx={lastPt.x} cy={lastPt.y} r="1.8" fill={color} />
        </svg>
      </div>
    );
  }

  const resolvedCandles = candles!;
  let min = Infinity;
  let max = -Infinity;
  for (const [, h, l] of resolvedCandles) {
    if (l < min) min = l;
    if (h > max) max = h;
  }
  const range = max - min || 1;

  const firstOpen = resolvedCandles[0][0];
  const lastClose = resolvedCandles[resolvedCandles.length - 1][3];
  const isOverallUp = lastClose >= firstOpen;
  const pct = firstOpen !== 0 ? ((lastClose - firstOpen) / firstOpen) * 100 : 0;

  const step = innerW / resolvedCandles.length;
  const bodyW = Math.max(1.4, Math.min(3.2, step * 0.68));

  const toY = (price: number) => padY + (1 - (price - min) / range) * innerH;
  const lastY = toY(lastClose);
  const lastColor = lastClose >= resolvedCandles[resolvedCandles.length - 1][0] ? '#0ecb81' : '#f6465d';

  return (
    <div
      className="relative mx-auto flex items-center justify-center rounded-xs bg-[#12151a]/90 border border-[#2b313a]/80 hover:border-[#474d57] transition-colors overflow-hidden"
      style={{ width: `${width}px`, height: `${height}px` }}
      title={`Mini Candlestick ${tfLabel} (${resolvedCandles.length} candle): ${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`}
    >
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="block"
      >
        {/* Subtle TradingView-like horizontal grid lines */}
        <line x1={0} y1={height * 0.33} x2={width} y2={height * 0.33} stroke="#2b313a" strokeWidth="0.5" opacity="0.4" />
        <line x1={0} y1={height * 0.66} x2={width} y2={height * 0.66} stroke="#2b313a" strokeWidth="0.5" opacity="0.4" />

        {/* Current price horizontal dashed line (like TradingView) */}
        <line
          x1={padX}
          y1={lastY}
          x2={width - padX}
          y2={lastY}
          stroke={isOverallUp ? '#0ecb81' : '#f6465d'}
          strokeWidth="0.7"
          strokeDasharray="2 2"
          opacity="0.55"
        />

        {/* Real OHLC Candlesticks */}
        {resolvedCandles.map(([o, h, l, c], idx) => {
          const isUp = c >= o;
          const color = isUp ? '#0ecb81' : '#f6465d';
          const cx = padX + step * (idx + 0.5);
          const yHigh = toY(h);
          const yLow = toY(l);
          const yOpen = toY(o);
          const yClose = toY(c);
          const bodyTop = Math.min(yOpen, yClose);
          const bodyHeight = Math.max(1.2, Math.abs(yClose - yOpen));

          return (
            <g key={idx}>
              <line x1={cx} y1={yHigh} x2={cx} y2={yLow} stroke={color} strokeWidth="0.9" />
              <rect x={cx - bodyW / 2} y={bodyTop} width={bodyW} height={bodyHeight} fill={color} rx="0.3" />
            </g>
          );
        })}

        {/* Latest price dot on right edge */}
        <circle cx={width - padX} cy={lastY} r="1.5" fill={lastColor} />
      </svg>
    </div>
  );
};
