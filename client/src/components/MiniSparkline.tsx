import React, { useId } from 'react';

interface MiniSparklineProps {
  data?: number[];
  tfLabel: string;
  compact?: boolean;
}

export const MiniSparkline: React.FC<MiniSparklineProps> = ({
  data,
  tfLabel,
  compact = false,
}) => {
  const gradId = useId();
  const width = 104;
  const height = compact ? 30 : 34;
  const padX = 3;
  const padY = 4;

  if (!data || data.length < 2) {
    return (
      <div
        className="mx-auto flex items-center justify-center rounded-xs bg-[#12151a]/60 border border-[#2b313a]/50"
        style={{ width: `${width}px`, height: `${height}px` }}
        title={`Memuat pola ${tfLabel}...`}
      >
        <div className="w-14 h-[2px] rounded-full bg-[#2b313a] animate-pulse" />
      </div>
    );
  }

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const first = data[0];
  const last = data[data.length - 1];
  const isUp = last >= first;
  const pct = first !== 0 ? ((last - first) / first) * 100 : 0;

  const strokeColor = isUp ? '#0ecb81' : '#f6465d';
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  let maxIdx = 0;
  let minIdx = 0;
  const points = data.map((val, idx) => {
    if (val > data[maxIdx]) maxIdx = idx;
    if (val < data[minIdx]) minIdx = idx;
    const x = padX + (idx / (data.length - 1)) * innerW;
    const y = padY + (1 - (val - min) / range) * innerH;
    return { x, y };
  });

  const linePoints = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPath = [
    `M ${points[0].x.toFixed(1)} ${height - 1}`,
    ...points.map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`),
    `L ${points[points.length - 1].x.toFixed(1)} ${height - 1}`,
    'Z',
  ].join(' ');

  const lastPt = points[points.length - 1];
  const highPt = points[maxIdx];
  const lowPt = points[minIdx];
  const startY = points[0].y;

  return (
    <div
      className="relative mx-auto flex items-center justify-center rounded-xs bg-[#12151a]/80 border border-[#2b313a]/70 hover:border-[#474d57] transition-colors overflow-hidden"
      style={{ width: `${width}px`, height: `${height}px` }}
      title={`Pola ${tfLabel} (${data.length} candle): ${pct >= 0 ? '+' : ''}${pct.toFixed(2)}% | High/Low swing terlihat`}
    >
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="overflow-visible block"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.30" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Subtle horizontal mid-grid + start baseline */}
        <line
          x1={padX}
          y1={height / 2}
          x2={width - padX}
          y2={height / 2}
          stroke="#2b313a"
          strokeWidth="0.6"
          opacity="0.45"
        />
        <line
          x1={padX}
          y1={startY}
          x2={width - padX}
          y2={startY}
          stroke="#474d57"
          strokeWidth="0.8"
          strokeDasharray="2 2"
          opacity="0.65"
        />

        {/* Area fill */}
        <path d={areaPath} fill={`url(#${gradId})`} />

        {/* Detailed crisp trend line */}
        <polyline
          fill="none"
          stroke={strokeColor}
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={linePoints}
        />

        {/* Swing High & Swing Low micro markers for pattern clarity */}
        <circle cx={highPt.x} cy={highPt.y} r="1.5" fill="#0ecb81" opacity="0.85" />
        <circle cx={lowPt.x} cy={lowPt.y} r="1.5" fill="#f6465d" opacity="0.85" />

        {/* Highlighted current candle endpoint */}
        <circle cx={lastPt.x} cy={lastPt.y} r="2.3" fill={strokeColor} stroke="#12151a" strokeWidth="0.7" />
      </svg>
    </div>
  );
};
