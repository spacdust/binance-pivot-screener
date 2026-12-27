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
  const width = 76;
  const height = compact ? 24 : 28;
  const padX = 2.5;
  const padY = 3;

  if (!data || data.length < 2) {
    return (
      <div
        className="mx-auto flex items-center justify-center rounded-xs bg-[#12151a]/60 border border-[#2b313a]/50"
        style={{ width: `${width}px`, height: `${height}px` }}
        title={`Memuat pola ${tfLabel}...`}
      >
        <div className="w-10 h-[2px] rounded-full bg-[#2b313a] animate-pulse" />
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

  const points = data.map((val, idx) => {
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
  const startY = points[0].y;

  return (
    <div
      className="mx-auto flex items-center justify-center rounded-xs bg-[#12151a]/70 border border-[#2b313a]/60 hover:border-[#474d57] transition-colors"
      style={{ width: `${width}px`, height: `${height}px` }}
      title={`Pola ${tfLabel} (${data.length} candle): ${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`}
    >
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="overflow-visible block"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.28" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Subtle baseline from start price */}
        <line
          x1={padX}
          y1={startY}
          x2={width - padX}
          y2={startY}
          stroke="#474d57"
          strokeWidth="0.75"
          strokeDasharray="2 2"
          opacity="0.55"
        />

        {/* Soft area fill for high-visibility pattern recognition */}
        <path d={areaPath} fill={`url(#${gradId})`} />

        {/* Bold high-contrast trend line */}
        <polyline
          fill="none"
          stroke={strokeColor}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={linePoints}
        />

        {/* Highlighted current candle endpoint */}
        <circle cx={lastPt.x} cy={lastPt.y} r="2.2" fill={strokeColor} />
      </svg>
    </div>
  );
};
