import React, { useMemo } from 'react';
import {
  FilterState,
  PivotConditionType,
  SelectedTimeframe,
  TopMoverCategory,
  TwoTfCounts,
  BreakoutCounts
} from '../types';
import {
  Search,
  X,
  Clock,
  Target,
  LayoutGrid,
  TrendingUp,
  TrendingDown,
  Zap,
  BarChart3,
  ChevronsUp,
  ChevronsDown,
  Rocket,
  ArrowDownRight,
  ArrowUpRight,
  ShieldAlert,
  Sparkles,
  AlertTriangle,
  Flame,
  AlertOctagon,
  SlidersHorizontal,
  ChevronLeft,
  RotateCcw,
  Volume2,
  VolumeX,
  Settings,
  Crosshair,
  Bell
} from 'lucide-react';
import { getPivotCode } from '../utils/pivotConfluence';

interface FilterSidebarProps {
  isOpen: boolean;
  onToggle: () => void;
  filters: FilterState;
  onFilterChange: (updates: Partial<FilterState>) => void;
  onReset: () => void;
  resultCount: number;
  conditionCounts?: Record<string, number>;
  confluenceCount?: number;
  twoTfCounts?: TwoTfCounts;
  breakoutCounts?: BreakoutCounts;
  pivotMode?: 'tradingview' | 'micro';
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  onOpenSettings?: () => void;
}

const TOP_MOVER_CATEGORIES: {
  key: TopMoverCategory;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  desc: string;
}[] = [
  { key: 'ALL', label: 'Semua Koin', icon: LayoutGrid, iconColor: 'text-[#848e9c]', desc: 'Seluruh koin USDT aktif' },
  { key: 'TOP_GAINERS', label: 'Top Gainers', icon: TrendingUp, iconColor: 'text-[#0ecb81]', desc: 'Kenaikan persentase tertinggi' },
  { key: 'TOP_LOSERS', label: 'Top Losers', icon: TrendingDown, iconColor: 'text-[#f6465d]', desc: 'Penurunan terdalam' },
  { key: 'FLASH_MOVERS', label: 'Flash Spike', icon: Zap, iconColor: 'text-[#f0b90b]', desc: 'Volatilitas kilat di 1m / 5m' },
  { key: 'TOP_VOLUME', label: 'Top Volume', icon: BarChart3, iconColor: 'text-[#eaecef]', desc: 'Turnover USDT 24 jam terbesar' },
];

const HOURLY_TIMEFRAMES: { key: SelectedTimeframe; label: string }[] = Array.from(
  { length: 24 },
  (_, i) => {
    const h = i + 1;
    return { key: `h${h}` as SelectedTimeframe, label: `${h} Jam (${h}j)` };
  }
);

const MINUTE_TIMEFRAMES: { key: SelectedTimeframe; label: string }[] = [
  { key: 'm1', label: '1 Menit (1m)' },
  { key: 'm2', label: '2 Menit (2m)' },
  { key: 'm3', label: '3 Menit (3m)' },
  { key: 'm4', label: '4 Menit (4m)' },
  { key: 'm5', label: '5 Menit (5m)' },
  { key: 'm10', label: '10 Menit (10m)' },
  { key: 'm15', label: '15 Menit (15m)' },
  { key: 'm20', label: '20 Menit (20m)' },
  { key: 'm30', label: '30 Menit (30m)' },
  { key: 'm45', label: '45 Menit (45m)' },
  { key: 'm55', label: '55 Menit (55m)' },
];

const TIMEFRAMES: { key: SelectedTimeframe; label: string }[] = [
  ...HOURLY_TIMEFRAMES,
  ...MINUTE_TIMEFRAMES,
];

const QUICK_PERCENT_PRESETS = [1, 2, 3, 5, 10];

const BULLISH_GROUP: {
  value: PivotConditionType;
  code: string;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  selectedClass: string;
}[] = [
  { value: 'AREA_R1', code: 'Area R1', label: 'Area R1', desc: 'Konsolidasi', icon: Target, iconColor: 'text-[#0ecb81]', selectedClass: 'bg-[#0ecb81] text-[#181a20] font-bold border-[#0ecb81]' },
  { value: 'AREA_R2', code: 'Area R2', label: 'Area R2', desc: 'Konsolidasi', icon: Target, iconColor: 'text-[#0ecb81]', selectedClass: 'bg-[#0ecb81] text-[#181a20] font-bold border-[#0ecb81]' },
  { value: 'R1_TO_R2', code: 'R1 ➔ R2', label: 'Tembus R1 ➔ R2', desc: 'Breakout', icon: ChevronsUp, iconColor: 'text-[#0ecb81]', selectedClass: 'bg-[#0ecb81] text-[#181a20] font-bold border-[#0ecb81]' },
  { value: 'R2_TO_R3', code: 'R2 ➔ R3', label: 'Tembus R2 ➔ R3', desc: 'Super Bullish', icon: Rocket, iconColor: 'text-[#0ecb81]', selectedClass: 'bg-[#0ecb81] text-[#181a20] font-bold border-[#0ecb81]' },
  { value: 'R3_TO_R4', code: 'R3 ➔ R4', label: 'Tembus R3 ➔ R4', desc: 'Hyper Pump', icon: Flame, iconColor: 'text-[#0ecb81]', selectedClass: 'bg-[#0ecb81] text-[#181a20] font-bold border-[#0ecb81]' },
  { value: 'ABOVE_R4', code: '> R4', label: 'Di atas R4', desc: 'Mega Pump', icon: Sparkles, iconColor: 'text-[#0ecb81]', selectedClass: 'bg-[#0ecb81] text-[#181a20] font-bold border-[#0ecb81]' },
];

const CENTER_GROUP: {
  value: PivotConditionType;
  code: string;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  selectedClass: string;
}[] = [
  { value: 'AREA_P', code: 'Area P', label: 'Area P', desc: 'Konsolidasi', icon: Target, iconColor: 'text-[#f0b90b]', selectedClass: 'bg-[#f0b90b] text-[#181a20] font-bold border-[#f0b90b]' },
  { value: 'S1_TO_P', code: 'S1 ➔ P', label: 'Pantul S1 ➔ P', desc: 'Reversal', icon: ArrowUpRight, iconColor: 'text-[#0ecb81]', selectedClass: 'bg-[#0ecb81] text-[#181a20] font-bold border-[#0ecb81]' },
  { value: 'R1_TO_P', code: 'R1 ➔ P', label: 'Tolak R1 ➔ P', desc: 'Pullback', icon: ArrowDownRight, iconColor: 'text-[#f0b90b]', selectedClass: 'bg-[#f0b90b] text-[#181a20] font-bold border-[#f0b90b]' },
];

const BEARISH_GROUP: {
  value: PivotConditionType;
  code: string;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  selectedClass: string;
}[] = [
  { value: 'AREA_S1', code: 'Area S1', label: 'Area S1', desc: 'Konsolidasi', icon: Target, iconColor: 'text-[#f6465d]', selectedClass: 'bg-[#f6465d] text-white font-bold border-[#f6465d]' },
  { value: 'AREA_S2', code: 'Area S2', label: 'Area S2', desc: 'Konsolidasi', icon: Target, iconColor: 'text-[#f6465d]', selectedClass: 'bg-[#f6465d] text-white font-bold border-[#f6465d]' },
  { value: 'S1_TO_S2', code: 'S1 ➔ S2', label: 'Tembus S1 ➔ S2', desc: 'Breakdown', icon: ChevronsDown, iconColor: 'text-[#f6465d]', selectedClass: 'bg-[#f6465d] text-white font-bold border-[#f6465d]' },
  { value: 'S2_TO_S3', code: 'S2 ➔ S3', label: 'Tembus S2 ➔ S3', desc: 'Diskon Ekstrem', icon: ShieldAlert, iconColor: 'text-[#f6465d]', selectedClass: 'bg-[#f6465d] text-white font-bold border-[#f6465d]' },
  { value: 'S3_TO_S4', code: 'S3 ➔ S4', label: 'Tembus S3 ➔ S4', desc: 'Kapitulasi Berat', icon: AlertTriangle, iconColor: 'text-[#f6465d]', selectedClass: 'bg-[#f6465d] text-white font-bold border-[#f6465d]' },
  { value: 'BELOW_S4', code: '< S4', label: 'Di bawah S4', desc: 'Oversold Maksimal', icon: AlertOctagon, iconColor: 'text-[#f6465d]', selectedClass: 'bg-[#f6465d] text-white font-bold border-[#f6465d]' },
];

export const FilterSidebar: React.FC<FilterSidebarProps> = ({
  isOpen,
  onToggle,
  filters,
  onFilterChange,
  onReset,
  resultCount,
  conditionCounts,
  confluenceCount,
  twoTfCounts,
  breakoutCounts,
  pivotMode = 'tradingview',
  soundEnabled = false,
  onToggleSound,
  onOpenSettings,
}) => {
  const activeCount = useMemo(() => {
    let count = 0;
    if (filters.searchQuery) count++;
    if (filters.topMoverCategory !== 'ALL') count++;
    if (filters.enablePercentFilter) count++;
    if (filters.pivotCondition !== 'ALL') count++;
    if (filters.onlyConfluence) count++;
    if (filters.twoTfZoneFilter && filters.twoTfZoneFilter !== 'OFF') count++;
    if (filters.breakoutFilter && filters.breakoutFilter !== 'OFF') count++;
    return count;
  }, [filters]);

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isOpen && (
        <div
          onClick={onToggle}
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-30 lg:hidden transition-opacity"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed lg:static top-[48px] bottom-0 left-0 z-40 bg-[#181a20] border-r border-[#2b313a] flex flex-col transition-all duration-200 ease-in-out shadow-lg lg:shadow-none ${
          isOpen
            ? 'w-76 translate-x-0'
            : '-translate-x-full lg:translate-x-0 lg:w-0 lg:border-r-0 overflow-hidden'
        }`}
      >
        {/* Sidebar Header */}
        <div className="p-3 border-b border-[#2b313a] flex items-center justify-between shrink-0 bg-[#181a20]">
          <div className="flex items-center gap-2">
            <span className="p-1 rounded-xs bg-[#f0b90b]/10 border border-[#f0b90b]/30 text-[#f0b90b]">
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </span>
            <span className="text-xs font-bold text-[#eaecef]">FILTER SCREENER</span>
            {activeCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold bg-[#f0b90b] text-[#181a20]">
                {activeCount}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {activeCount > 0 && (
              <button
                onClick={onReset}
                title="Reset Semua Filter"
                className="flex items-center gap-1 px-2 py-0.5 text-[11px] text-[#848e9c] hover:text-[#eaecef] bg-[#22262e] hover:bg-[#2b313a] rounded-xs border border-[#2b313a] transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
            <button
              onClick={onToggle}
              title="Minimize Sidebar"
              className="p-1 text-[#848e9c] hover:text-[#eaecef] rounded-xs hover:bg-[#22262e] transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Filter Controls Body */}
        <div className="flex-1 overflow-y-auto p-3 space-y-3 custom-scrollbar text-xs">
          {/* Section 1: Search */}
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-[#848e9c] uppercase tracking-wider flex items-center justify-between">
              <span>Cari Koin</span>
              <span className="font-mono text-[#f0b90b] font-bold normal-case">
                {resultCount} koin
              </span>
            </label>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#848e9c]" />
              <input
                type="text"
                value={filters.searchQuery}
                onChange={(e) => onFilterChange({ searchQuery: e.target.value })}
                placeholder="BTC, ETH, SOL, PEPE..."
                className="w-full bg-[#12151a] border border-[#2b313a] rounded-xs pl-8 pr-7 py-1.5 text-xs text-[#eaecef] placeholder-[#848e9c] focus:outline-none focus:border-[#f0b90b] transition-colors font-sans"
              />
              {filters.searchQuery && (
                <button
                  onClick={() => onFilterChange({ searchQuery: '' })}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#848e9c] hover:text-[#eaecef]"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          <div className="h-px bg-[#2b313a]" />

          {/* Section 2: 3TF Confluence Highlight Banner */}
          <button
            onClick={() => onFilterChange({ onlyConfluence: !filters.onlyConfluence })}
            className={`w-full p-2.5 rounded-xs border text-left transition-colors flex items-center justify-between group ${
              filters.onlyConfluence
                ? 'bg-[#f0b90b]/10 border-[#f0b90b] text-[#f0b90b]'
                : 'bg-[#12151a] border-[#2b313a] hover:border-[#f0b90b]/40 text-[#eaecef]'
            }`}
          >
            <div className="flex items-center gap-2">
              <span className={`p-1 rounded-xs ${filters.onlyConfluence ? 'bg-[#f0b90b] text-[#181a20]' : 'bg-[#f0b90b]/10 text-[#f0b90b]'}`}>
                <Zap className="w-3.5 h-3.5 fill-current" />
              </span>
              <div>
                <div className="font-bold text-[#eaecef] text-[11px] leading-tight flex items-center gap-1.5">
                  <span>3TF Confluence</span>
                  {filters.onlyConfluence && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#f0b90b] animate-pulse" />
                  )}
                </div>
                <div className="text-[10px] text-[#848e9c] leading-tight">Area Daily, 1H & 5M Selaras</div>
              </div>
            </div>
            {typeof confluenceCount === 'number' && (
              <span
                className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-xs tabular-nums ${
                  filters.onlyConfluence
                    ? 'bg-[#f0b90b] text-[#181a20]'
                    : 'bg-[#22262e] text-[#f0b90b] border border-[#2b313a]'
                }`}
              >
                {confluenceCount}
              </span>
            )}
          </button>

          {/* Section 2B: 2TF Confluence (M5 + H1 di R atau S) */}
          <div className="bg-[#12151a] border border-[#2b313a] rounded-xs p-2.5 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="p-1 rounded-xs bg-[#0ecb81]/15 text-[#0ecb81]">
                  <Flame className="w-3.5 h-3.5 fill-current" />
                </span>
                <div>
                  <div className="font-bold text-[#eaecef] text-[11px] leading-tight flex items-center gap-1">
                    <span>2TF Confluence</span>
                    <span className="text-[10px] font-mono text-[#848e9c]">(M5 + H1)</span>
                  </div>
                  <div className="text-[10px] text-[#848e9c] leading-tight">Harga di area R / S serentak</div>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {/* Quick Audio Alert Toggle Button */}
                {onToggleSound && (
                  <button
                    type="button"
                    onClick={onToggleSound}
                    title={soundEnabled ? 'Suara Alert 2TF: AKTIF (Klik untuk mematikan)' : 'Suara Alert 2TF: MATI (Klik untuk mengaktifkan)'}
                    className={`p-1 rounded-xs border transition-colors cursor-pointer ${
                      soundEnabled
                        ? 'bg-[#0ecb81]/15 text-[#0ecb81] border-[#0ecb81]/40 hover:bg-[#0ecb81]/30'
                        : 'bg-[#181a20] text-[#848e9c] border-[#2b313a] hover:text-[#eaecef]'
                    }`}
                  >
                    {soundEnabled ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
                  </button>
                )}

                {/* Quick Settings Cog */}
                {onOpenSettings && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    title="Buka Pengaturan Suara & Alert"
                    className="p-1 rounded-xs bg-[#181a20] text-[#848e9c] hover:text-[#f0b90b] border border-[#2b313a] hover:bg-[#22262e] transition-colors cursor-pointer"
                  >
                    <Settings className="w-3 h-3" />
                  </button>
                )}

                {twoTfCounts && (
                  <span className="text-[11px] font-mono font-bold px-1.5 py-0.5 rounded-xs bg-[#22262e] text-[#0ecb81] border border-[#2b313a] tabular-nums">
                    {twoTfCounts.all}
                  </span>
                )}
              </div>
            </div>

            {/* Quick Macro Groups: Semua (R & S), Semua Bullish R, Semua Bearish S */}
            <div className="grid grid-cols-3 gap-1 pt-0.5">
              <button
                onClick={() =>
                  onFilterChange({
                    twoTfZoneFilter: filters.twoTfZoneFilter === 'ALL' ? 'OFF' : 'ALL',
                  })
                }
                className={`px-1 py-1 rounded-xs text-[10px] font-bold border transition-colors flex flex-col items-center justify-center cursor-pointer ${
                  filters.twoTfZoneFilter === 'ALL'
                    ? 'bg-[#0ecb81] text-[#181a20] border-[#0ecb81]'
                    : 'bg-[#181a20] text-[#eaecef] border-[#2b313a] hover:bg-[#22262e]'
                }`}
                title="Filter koin di mana M5 & H1 sama-sama di zona R atau S"
              >
                <span>Semua (R&S)</span>
                <span className="text-[9px] font-mono font-normal opacity-80">{twoTfCounts?.all ?? 0}</span>
              </button>
              <button
                onClick={() =>
                  onFilterChange({
                    twoTfZoneFilter: filters.twoTfZoneFilter === 'ALL_R' ? 'OFF' : 'ALL_R',
                  })
                }
                className={`px-1 py-1 rounded-xs text-[10px] font-bold border transition-colors flex flex-col items-center justify-center cursor-pointer ${
                  filters.twoTfZoneFilter === 'ALL_R'
                    ? 'bg-[#0ecb81] text-[#181a20] border-[#0ecb81]'
                    : 'bg-[#181a20] text-[#0ecb81] border-[#2b313a] hover:bg-[#0ecb81]/10'
                }`}
                title="Filter semua koin bullish (R1-R2, R2-R3, R3-R4 serentak di M5 & H1)"
              >
                <span>Semua R (Bull)</span>
                <span className="text-[9px] font-mono font-normal opacity-80">{twoTfCounts?.allR ?? 0}</span>
              </button>
              <button
                onClick={() =>
                  onFilterChange({
                    twoTfZoneFilter: filters.twoTfZoneFilter === 'ALL_S' ? 'OFF' : 'ALL_S',
                  })
                }
                className={`px-1 py-1 rounded-xs text-[10px] font-bold border transition-colors flex flex-col items-center justify-center cursor-pointer ${
                  filters.twoTfZoneFilter === 'ALL_S'
                    ? 'bg-[#f6465d] text-[#181a20] border-[#f6465d]'
                    : 'bg-[#181a20] text-[#f6465d] border-[#2b313a] hover:bg-[#f6465d]/10'
                }`}
                title="Filter semua koin bearish (S1-S2, S2-S3, S3-S4 serentak di M5 & H1)"
              >
                <span>Semua S (Bear)</span>
                <span className="text-[9px] font-mono font-normal opacity-80">{twoTfCounts?.allS ?? 0}</span>
              </button>
            </div>

            {/* Bullish Specific Zones: R1-R2, R2-R3, R3-R4 */}
            <div className="space-y-1 pt-1">
              <span className="text-[9px] uppercase tracking-wider font-semibold text-[#0ecb81] flex items-center justify-between">
                <span>Zona Bullish (Resistance)</span>
                <span className="font-mono text-[9px] opacity-80">{twoTfCounts?.allR ?? 0} koin</span>
              </span>
              <div className="grid grid-cols-3 gap-1">
                <button
                  onClick={() =>
                    onFilterChange({
                      twoTfZoneFilter: filters.twoTfZoneFilter === 'R1_R2' ? 'OFF' : 'R1_R2',
                    })
                  }
                  className={`px-1 py-1 rounded-xs text-[10px] font-bold border transition-colors flex flex-col items-center justify-center cursor-pointer ${
                    filters.twoTfZoneFilter === 'R1_R2'
                      ? 'bg-[#0ecb81] text-[#181a20] border-[#0ecb81]'
                      : 'bg-[#181a20] text-[#0ecb81] border-[#2b313a] hover:bg-[#0ecb81]/10'
                  }`}
                  title="Filter M5 & H1 serentak di antara R1 dan R2 (Breakout awal)"
                >
                  <span>R1 ➔ R2</span>
                  <span className="text-[9px] font-mono font-normal opacity-80">{twoTfCounts?.r1r2 ?? 0}</span>
                </button>
                <button
                  onClick={() =>
                    onFilterChange({
                      twoTfZoneFilter: filters.twoTfZoneFilter === 'R2_R3' ? 'OFF' : 'R2_R3',
                    })
                  }
                  className={`px-1 py-1 rounded-xs text-[10px] font-bold border transition-colors flex flex-col items-center justify-center cursor-pointer ${
                    filters.twoTfZoneFilter === 'R2_R3'
                      ? 'bg-[#0ecb81] text-[#181a20] border-[#0ecb81]'
                      : 'bg-[#181a20] text-[#0ecb81] border-[#2b313a] hover:bg-[#0ecb81]/10'
                  }`}
                  title="Filter M5 & H1 serentak di antara R2 dan R3 (Super Bullish)"
                >
                  <span>R2 ➔ R3</span>
                  <span className="text-[9px] font-mono font-normal opacity-80">{twoTfCounts?.r2r3 ?? 0}</span>
                </button>
                <button
                  onClick={() =>
                    onFilterChange({
                      twoTfZoneFilter: filters.twoTfZoneFilter === 'R3_R4' ? 'OFF' : 'R3_R4',
                    })
                  }
                  className={`px-1 py-1 rounded-xs text-[10px] font-bold border transition-colors flex flex-col items-center justify-center cursor-pointer ${
                    filters.twoTfZoneFilter === 'R3_R4'
                      ? 'bg-[#0ecb81] text-[#181a20] border-[#0ecb81]'
                      : 'bg-[#181a20] text-[#0ecb81] border-[#2b313a] hover:bg-[#0ecb81]/10'
                  }`}
                  title="Filter M5 & H1 serentak di antara R3 dan R4 (Hyper Pump)"
                >
                  <span>R3 ➔ R4</span>
                  <span className="text-[9px] font-mono font-normal opacity-80">{twoTfCounts?.r3r4 ?? 0}</span>
                </button>
              </div>
            </div>

            {/* Bearish Specific Zones: S1-S2, S2-S3, S3-S4 */}
            <div className="space-y-1 pt-0.5">
              <span className="text-[9px] uppercase tracking-wider font-semibold text-[#f6465d] flex items-center justify-between">
                <span>Zona Bearish (Support)</span>
                <span className="font-mono text-[9px] opacity-80">{twoTfCounts?.allS ?? 0} koin</span>
              </span>
              <div className="grid grid-cols-3 gap-1">
                <button
                  onClick={() =>
                    onFilterChange({
                      twoTfZoneFilter: filters.twoTfZoneFilter === 'S1_S2' ? 'OFF' : 'S1_S2',
                    })
                  }
                  className={`px-1 py-1 rounded-xs text-[10px] font-bold border transition-colors flex flex-col items-center justify-center cursor-pointer ${
                    filters.twoTfZoneFilter === 'S1_S2'
                      ? 'bg-[#f6465d] text-[#181a20] border-[#f6465d]'
                      : 'bg-[#181a20] text-[#f6465d] border-[#2b313a] hover:bg-[#f6465d]/10'
                  }`}
                  title="Filter M5 & H1 serentak di antara S1 dan S2 (Breakdown awal)"
                >
                  <span>S1 ➔ S2</span>
                  <span className="text-[9px] font-mono font-normal opacity-80">{twoTfCounts?.s1s2 ?? 0}</span>
                </button>
                <button
                  onClick={() =>
                    onFilterChange({
                      twoTfZoneFilter: filters.twoTfZoneFilter === 'S2_S3' ? 'OFF' : 'S2_S3',
                    })
                  }
                  className={`px-1 py-1 rounded-xs text-[10px] font-bold border transition-colors flex flex-col items-center justify-center cursor-pointer ${
                    filters.twoTfZoneFilter === 'S2_S3'
                      ? 'bg-[#f6465d] text-[#181a20] border-[#f6465d]'
                      : 'bg-[#181a20] text-[#f6465d] border-[#2b313a] hover:bg-[#f6465d]/10'
                  }`}
                  title="Filter M5 & H1 serentak di antara S2 dan S3 (Diskon Ekstrem)"
                >
                  <span>S2 ➔ S3</span>
                  <span className="text-[9px] font-mono font-normal opacity-80">{twoTfCounts?.s2s3 ?? 0}</span>
                </button>
                <button
                  onClick={() =>
                    onFilterChange({
                      twoTfZoneFilter: filters.twoTfZoneFilter === 'S3_S4' ? 'OFF' : 'S3_S4',
                    })
                  }
                  className={`px-1 py-1 rounded-xs text-[10px] font-bold border transition-colors flex flex-col items-center justify-center cursor-pointer ${
                    filters.twoTfZoneFilter === 'S3_S4'
                      ? 'bg-[#f6465d] text-[#181a20] border-[#f6465d]'
                      : 'bg-[#181a20] text-[#f6465d] border-[#2b313a] hover:bg-[#f6465d]/10'
                  }`}
                  title="Filter M5 & H1 serentak di antara S3 dan S4 (Kapitulasi Berat)"
                >
                  <span>S3 ➔ S4</span>
                  <span className="text-[9px] font-mono font-normal opacity-80">{twoTfCounts?.s3s4 ?? 0}</span>
                </button>
              </div>
            </div>
          </div>

          <div className="h-px bg-[#2b313a]" />

          {/* Section 2.5: Cross-TF Breakout Confluence (M5 > R1 & 1H > P or reverse) */}
          <div className="bg-[#12151a] border border-[#2b313a] rounded-xs p-2.5 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="p-1 rounded-xs bg-[#0ecb81]/10 border border-[#0ecb81]/30 text-[#0ecb81]">
                  <Crosshair className="w-3.5 h-3.5" />
                </span>
                <div>
                  <div className="font-bold text-[#eaecef] text-[11px] leading-tight flex items-center gap-1">
                    <span>Breakout Confluence</span>
                    <span className="text-[10px] font-mono text-[#848e9c]">(M5 & 1H)</span>
                  </div>
                  <div className="text-[10px] text-[#848e9c] leading-tight">M5 &gt; R1 &amp; 1H &gt; P (Breakout)</div>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {breakoutCounts && (
                  <span className="text-[11px] font-mono font-bold px-1.5 py-0.5 rounded-xs bg-[#22262e] text-[#0ecb81] border border-[#2b313a] tabular-nums">
                    {breakoutCounts.all}
                  </span>
                )}
              </div>
            </div>

            {/* Quick Macro Groups: Semua, Bullish (M5>R1 & 1H>P), Bearish (M5<S1 & 1H<P) */}
            <div className="grid grid-cols-3 gap-1 pt-0.5">
              <button
                onClick={() =>
                  onFilterChange({
                    breakoutFilter: filters.breakoutFilter === 'ALL' ? 'OFF' : 'ALL',
                  })
                }
                className={`px-1 py-1 rounded-xs text-[10px] font-bold border transition-colors flex flex-col items-center justify-center cursor-pointer ${
                  filters.breakoutFilter === 'ALL'
                    ? 'bg-[#0ecb81] text-[#181a20] border-[#0ecb81]'
                    : 'bg-[#181a20] text-[#eaecef] border-[#2b313a] hover:bg-[#22262e]'
                }`}
                title="Filter semua koin Breakout & Breakdown Confluence"
              >
                <span>Semua</span>
                <span className="text-[9px] font-mono font-normal opacity-80">{breakoutCounts?.all ?? 0}</span>
              </button>
              <button
                onClick={() =>
                  onFilterChange({
                    breakoutFilter: filters.breakoutFilter === 'BULLISH' ? 'OFF' : 'BULLISH',
                  })
                }
                className={`px-1 py-1 rounded-xs text-[10px] font-bold border transition-colors flex flex-col items-center justify-center cursor-pointer ${
                  filters.breakoutFilter === 'BULLISH'
                    ? 'bg-[#0ecb81] text-[#181a20] border-[#0ecb81]'
                    : 'bg-[#181a20] text-[#0ecb81] border-[#2b313a] hover:bg-[#0ecb81]/10'
                }`}
                title="Filter Bullish Breakout: M5 > R1 DAN 1H > P (dari S)"
              >
                <span className="truncate w-full text-center">Bull (M5&gt;R1)</span>
                <span className="text-[9px] font-mono font-normal opacity-80">{breakoutCounts?.bullish ?? 0}</span>
              </button>
              <button
                onClick={() =>
                  onFilterChange({
                    breakoutFilter: filters.breakoutFilter === 'BEARISH' ? 'OFF' : 'BEARISH',
                  })
                }
                className={`px-1 py-1 rounded-xs text-[10px] font-bold border transition-colors flex flex-col items-center justify-center cursor-pointer ${
                  filters.breakoutFilter === 'BEARISH'
                    ? 'bg-[#f6465d] text-[#181a20] border-[#f6465d]'
                    : 'bg-[#181a20] text-[#f6465d] border-[#2b313a] hover:bg-[#f6465d]/10'
                }`}
                title="Filter Bearish Breakdown: M5 < S1 DAN 1H < P (dari R)"
              >
                <span className="truncate w-full text-center">Bear (M5&lt;S1)</span>
                <span className="text-[9px] font-mono font-normal opacity-80">{breakoutCounts?.bearish ?? 0}</span>
              </button>
            </div>
          </div>

          <div className="h-px bg-[#2b313a]" />

          {/* Section 3: Kategori Top Movers */}
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-[#848e9c] uppercase tracking-wider flex items-center justify-between">
              <span>Kategori Top Movers</span>
            </label>
            <div className="grid grid-cols-1 gap-1">
              {TOP_MOVER_CATEGORIES.map((cat) => {
                const isActive = filters.topMoverCategory === cat.key;
                const Icon = cat.icon;
                return (
                  <button
                    key={cat.key}
                    onClick={() => onFilterChange({ topMoverCategory: cat.key })}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-xs text-xs font-medium border transition-colors ${
                      isActive
                        ? 'bg-[#22262e] text-[#eaecef] border-[#f0b90b] font-bold'
                        : 'bg-[#12151a] text-[#848e9c] border-[#2b313a] hover:bg-[#1e2329] hover:text-[#eaecef]'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#f0b90b]' : cat.iconColor}`} />
                      <span>{cat.label}</span>
                    </div>
                    <span className={`text-[10px] font-mono ${isActive ? 'text-[#f0b90b]' : 'text-[#848e9c]'}`}>
                      {cat.key === 'ALL' ? 'Semua' : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="h-px bg-[#2b313a]" />

          {/* Section 4: Filter Persentase / Sideways */}
          <div className="bg-[#12151a] border border-[#2b313a] rounded-xs p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-1 flex-wrap">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="sidebarEnablePercent"
                  checked={filters.enablePercentFilter}
                  onChange={(e) => onFilterChange({ enablePercentFilter: e.target.checked })}
                  className="w-3.5 h-3.5 rounded-xs border-[#2b313a] bg-[#181a20] text-[#f0b90b] cursor-pointer accent-[#f0b90b]"
                />
                <label htmlFor="sidebarEnablePercent" className="font-semibold text-[#eaecef] cursor-pointer text-xs flex items-center gap-1">
                  <span>Filter Sideways</span>
                  <span className="font-mono text-[#f0b90b] font-bold">&le; {filters.maxPercent}%</span>
                </label>
              </div>

              {/* Compact Timeframe Dropdown */}
              <div className="flex items-center gap-1">
                <Clock className="w-3 h-3 text-[#848e9c]" />
                <select
                  value={filters.selectedTimeframe}
                  onChange={(e) => onFilterChange({ selectedTimeframe: e.target.value as SelectedTimeframe })}
                  className="bg-[#181a20] border border-[#2b313a] text-[#eaecef] text-[11px] font-mono rounded-xs px-2 py-0.5 focus:outline-none focus:border-[#f0b90b] cursor-pointer"
                  title="Pilih timeframe acuan untuk filter persentase"
                >
                  <optgroup label="── VERSI JAM (1j - 24j) ──">
                    {HOURLY_TIMEFRAMES.map((tf) => (
                      <option key={tf.key} value={tf.key}>
                        {tf.label}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="── VERSI MENIT ──">
                    {MINUTE_TIMEFRAMES.map((tf) => (
                      <option key={tf.key} value={tf.key}>
                        {tf.label}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>
            </div>

            {/* Quick 1j..24j Filter Buttons */}
            <div className="space-y-1 bg-[#181a20] p-1.5 rounded-xs border border-[#2b313a]">
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-[#848e9c]">Filter Cepat Jam (1j - 24j):</span>
                <span className="font-mono text-[#f0b90b] font-bold">
                  {filters.selectedTimeframe.startsWith('h') ? `${filters.selectedTimeframe.slice(1)} Jam` : filters.selectedTimeframe}
                </span>
              </div>
              <div className="grid grid-cols-6 gap-1">
                {Array.from({ length: 24 }, (_, i) => i + 1).map((h) => {
                  const key = `h${h}` as SelectedTimeframe;
                  const isSelected = filters.selectedTimeframe === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => onFilterChange({ selectedTimeframe: key, enablePercentFilter: true })}
                      className={`py-0.5 rounded-xs text-[10px] font-mono font-semibold transition-colors text-center border cursor-pointer ${
                        isSelected
                          ? 'bg-[#f0b90b] text-[#181a20] border-[#f0b90b] font-bold'
                          : 'bg-[#12151a] text-[#848e9c] border-[#2b313a] hover:text-[#eaecef] hover:bg-[#22262e]'
                      }`}
                      title={`Filter persentase acuan jam ke-${h} (${h}j)`}
                    >
                      {h}j
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mode switch */}
            <div className="grid grid-cols-2 gap-1 bg-[#181a20] p-0.5 rounded-xs border border-[#2b313a]">
              <button
                onClick={() => onFilterChange({ filterMode: 'absolute_below' })}
                className={`py-1 px-1.5 rounded-xs text-[10px] font-mono transition-colors text-center ${
                  filters.filterMode === 'absolute_below'
                    ? 'bg-[#2b313a] text-[#f0b90b] font-bold'
                    : 'text-[#848e9c] hover:text-[#eaecef]'
                }`}
              >
                |&plusmn;{filters.maxPercent}%| Sideways
              </button>
              <button
                onClick={() => onFilterChange({ filterMode: 'below' })}
                className={`py-1 px-1.5 rounded-xs text-[10px] font-mono transition-colors text-center ${
                  filters.filterMode === 'below'
                    ? 'bg-[#2b313a] text-[#f0b90b] font-bold'
                    : 'text-[#848e9c] hover:text-[#eaecef]'
                }`}
              >
                &lt; {filters.maxPercent}%
              </button>
            </div>

            {/* Presets and custom slider */}
            <div className="flex items-center gap-1 flex-wrap pt-0.5">
              <span className="text-[10px] text-[#848e9c] mr-0.5">Preset:</span>
              {QUICK_PERCENT_PRESETS.map((pct) => {
                const isSelected = filters.enablePercentFilter && filters.maxPercent === pct;
                return (
                  <button
                    key={pct}
                    onClick={() =>
                      onFilterChange({
                        enablePercentFilter: true,
                        maxPercent: pct,
                      })
                    }
                    className={`px-1.5 py-0.5 rounded-xs text-[10px] font-mono tabular-nums border ${
                      isSelected
                        ? 'bg-[#f0b90b] text-[#181a20] font-bold border-[#f0b90b]'
                        : 'bg-[#181a20] border-[#2b313a] text-[#848e9c] hover:border-[#474d57]'
                    }`}
                  >
                    &lt;{pct}%
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 pt-0.5">
              <input
                type="range"
                min="0.5"
                max="25"
                step="0.5"
                value={filters.maxPercent}
                onChange={(e) =>
                  onFilterChange({
                    enablePercentFilter: true,
                    maxPercent: parseFloat(e.target.value),
                  })
                }
                className="w-full accent-[#f0b90b] h-1 bg-[#2b313a] rounded-xs appearance-none cursor-pointer"
              />
              <span className="text-[11px] font-mono tabular-nums text-[#848e9c] w-8 text-right">
                {filters.maxPercent}%
              </span>
            </div>
          </div>

          <div className="h-px bg-[#2b313a]" />

          {/* Section 5: Filter Kondisi Pivot Point */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-medium text-[#848e9c] uppercase tracking-wider flex items-center gap-1.5">
                <Target className="w-3 h-3 text-[#f0b90b]" />
                <span>
                  Kondisi Pivot{' '}
                  <strong className="text-[#f0b90b]">
                    ({(filters.pivotConditionTimeframe || '5m') === '5m' ? '5M' : (filters.pivotConditionTimeframe || '5m') === '1h' ? '1H' : 'Daily'})
                  </strong>
                </span>
              </label>

              <div className="flex items-center gap-1">
                {/* Quick Audio Alert Toggle Button */}
                {onToggleSound && (
                  <button
                    type="button"
                    onClick={onToggleSound}
                    title={soundEnabled ? 'Suara Alert Pivot: AKTIF (Klik untuk mematikan)' : 'Suara Alert Pivot: MATI (Klik untuk mengaktifkan)'}
                    className={`p-1 rounded-xs border transition-colors cursor-pointer ${
                      soundEnabled
                        ? 'bg-[#f0b90b]/15 text-[#f0b90b] border-[#f0b90b]/40 hover:bg-[#f0b90b]/30'
                        : 'bg-[#181a20] text-[#848e9c] border-[#2b313a] hover:text-[#eaecef]'
                    }`}
                  >
                    {soundEnabled ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
                  </button>
                )}

                {onOpenSettings && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    title="Buka Pengaturan Suara & Alert"
                    className="p-1 rounded-xs bg-[#181a20] text-[#848e9c] hover:text-[#f0b90b] border border-[#2b313a] hover:bg-[#22262e] transition-colors cursor-pointer"
                  >
                    <Settings className="w-3 h-3" />
                  </button>
                )}

                {/* Reset to ALL condition */}
                <button
                  onClick={() => onFilterChange({ pivotCondition: 'ALL' })}
                  className={`px-2 py-0.5 rounded-xs text-[10px] font-mono font-bold border transition-colors cursor-pointer ${
                    filters.pivotCondition === 'ALL'
                      ? 'bg-[#22262e] text-[#f0b90b] border-[#f0b90b]'
                      : 'bg-[#12151a] text-[#848e9c] border-[#2b313a] hover:text-[#eaecef]'
                  }`}
                >
                  Semua ({conditionCounts?.ALL ?? resultCount})
                </button>
              </div>
            </div>

            {/* Timeframe Selector Segmented Bar: 5M | 1H | Daily */}
            <div className="grid grid-cols-3 gap-1 bg-[#12151a] p-0.5 rounded-xs border border-[#2b313a]">
              {(
                [
                  { key: '5m', label: 'Pivot 5M', sub: pivotMode === 'tradingview' ? '1D' : '5M' },
                  { key: '1h', label: 'Pivot 1H', sub: pivotMode === 'tradingview' ? '1W' : '1H' },
                  { key: 'daily', label: 'Daily (1D)', sub: pivotMode === 'tradingview' ? '1M' : '1D' },
                ] as const
              ).map((item) => {
                const isSelected = (filters.pivotConditionTimeframe || '5m') === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => onFilterChange({ pivotConditionTimeframe: item.key })}
                    className={`py-1 px-1 rounded-xs text-[11px] font-mono font-bold transition-all text-center flex items-center justify-center cursor-pointer ${
                      isSelected
                        ? 'bg-[#2b313a] text-[#f0b90b] border border-[#f0b90b] shadow-xs'
                        : 'text-[#848e9c] hover:text-[#eaecef] border border-transparent hover:bg-[#181a20]'
                    }`}
                    title={`Pilih acuan pivot ${item.label} (${item.sub})`}
                  >
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Active Alert Indicator Status */}
            {filters.pivotCondition !== 'ALL' && (
              <div className="flex items-center justify-between px-2 py-1 bg-[#f0b90b]/10 border border-[#f0b90b]/30 rounded-xs text-[10px]">
                <div className="flex items-center gap-1.5 text-[#f0b90b] font-medium truncate">
                  <Bell className="w-3 h-3 shrink-0 animate-pulse text-[#f0b90b]" />
                  <span className="truncate">
                    Alert Aktif:{' '}
                    <strong className="text-[#eaecef]">
                      {(filters.pivotConditionTimeframe || '5m').toUpperCase()} {getPivotCode(filters.pivotCondition)}
                    </strong>
                  </span>
                </div>
                <span className="text-[9px] font-mono text-[#848e9c] shrink-0">
                  {soundEnabled ? '🔔 Sound ON' : '🔕 Mute'}
                </span>
              </div>
            )}

            {/* Sub-card 1: Zona Bullish */}
            <div className="bg-[#12151a] border border-[#2b313a] rounded-xs p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-[#0ecb81] pb-1 border-b border-[#2b313a]">
                <div className="flex items-center gap-1.5">
                  <TrendingUp className="w-3 h-3 text-[#0ecb81]" />
                  <span>Zona Bullish (Breakout)</span>
                </div>
                <span className="text-[9px] font-mono px-1 py-0.2 rounded-xs bg-[#0ecb81]/10 text-[#0ecb81]">
                  R1 ➔ R4+
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1">
                {BULLISH_GROUP.map((cond) => {
                  const isSelected = filters.pivotCondition === cond.value;
                  const count = conditionCounts?.[cond.value] ?? 0;
                  const Icon = cond.icon;
                  return (
                    <button
                      key={cond.value}
                      onClick={() =>
                        onFilterChange({
                          pivotCondition: isSelected ? 'ALL' : cond.value,
                        })
                      }
                      className={`flex items-center justify-between p-1.5 rounded-xs text-left border transition-colors ${
                        isSelected
                          ? cond.selectedClass
                          : 'bg-[#181a20] border-[#2b313a] text-[#eaecef] hover:border-[#0ecb81]/50'
                      }`}
                    >
                      <div className="flex items-center gap-1 truncate">
                        <Icon className={`w-3 h-3 shrink-0 ${isSelected ? 'text-[#181a20]' : cond.iconColor}`} />
                        <span className="font-mono text-[10px] font-bold truncate">{cond.code}</span>
                      </div>
                      <span
                        className={`text-[9px] font-mono px-1 rounded-xs tabular-nums ${
                          isSelected
                            ? 'bg-[#181a20]/20 text-[#181a20] font-bold'
                            : count > 0
                            ? 'bg-[#0ecb81]/15 text-[#0ecb81] font-semibold'
                            : 'text-[#474d57]'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sub-card 2: Center Pivot & Reversal */}
            <div className="bg-[#12151a] border border-[#2b313a] rounded-xs p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-[#f0b90b] pb-1 border-b border-[#2b313a]">
                <div className="flex items-center gap-1.5">
                  <Target className="w-3 h-3 text-[#f0b90b]" />
                  <span>Center & Reversal</span>
                </div>
                <span className="text-[9px] font-mono px-1 py-0.2 rounded-xs bg-[#f0b90b]/10 text-[#f0b90b]">
                  Area P & Retest
                </span>
              </div>
              <div className="flex flex-col gap-1">
                {CENTER_GROUP.map((cond) => {
                  const isSelected = filters.pivotCondition === cond.value;
                  const count = conditionCounts?.[cond.value] ?? 0;
                  const Icon = cond.icon;
                  return (
                    <button
                      key={cond.value}
                      onClick={() =>
                        onFilterChange({
                          pivotCondition: isSelected ? 'ALL' : cond.value,
                        })
                      }
                      className={`flex items-center justify-between p-1.5 rounded-xs text-left border transition-colors ${
                        isSelected
                          ? cond.selectedClass
                          : 'bg-[#181a20] border-[#2b313a] text-[#eaecef] hover:border-[#f0b90b]/50'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 truncate">
                        <Icon className={`w-3 h-3 shrink-0 ${isSelected ? 'text-[#181a20]' : cond.iconColor}`} />
                        <span className="font-mono text-[10px] font-bold truncate">{cond.code}</span>
                        <span className={`text-[9px] truncate ${isSelected ? 'text-[#181a20]' : 'text-[#848e9c]'}`}>{cond.desc}</span>
                      </div>
                      <span
                        className={`text-[9px] font-mono px-1 rounded-xs tabular-nums ${
                          isSelected
                            ? 'bg-[#181a20]/20 text-[#181a20] font-bold'
                            : count > 0
                            ? 'bg-[#f0b90b]/15 text-[#f0b90b] font-semibold'
                            : 'text-[#474d57]'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sub-card 3: Zona Bearish */}
            <div className="bg-[#12151a] border border-[#2b313a] rounded-xs p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-[#f6465d] pb-1 border-b border-[#2b313a]">
                <div className="flex items-center gap-1.5">
                  <TrendingDown className="w-3 h-3 text-[#f6465d]" />
                  <span>Zona Bearish (Breakdown)</span>
                </div>
                <span className="text-[9px] font-mono px-1 py-0.2 rounded-xs bg-[#f6465d]/10 text-[#f6465d]">
                  S1 ➔ S4-
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1">
                {BEARISH_GROUP.map((cond) => {
                  const isSelected = filters.pivotCondition === cond.value;
                  const count = conditionCounts?.[cond.value] ?? 0;
                  const Icon = cond.icon;
                  return (
                    <button
                      key={cond.value}
                      onClick={() =>
                        onFilterChange({
                          pivotCondition: isSelected ? 'ALL' : cond.value,
                        })
                      }
                      className={`flex items-center justify-between p-1.5 rounded-xs text-left border transition-colors ${
                        isSelected
                          ? cond.selectedClass
                          : 'bg-[#181a20] border-[#2b313a] text-[#eaecef] hover:border-[#f6465d]/50'
                      }`}
                    >
                      <div className="flex items-center gap-1 truncate">
                        <Icon className={`w-3 h-3 shrink-0 ${isSelected ? 'text-white' : cond.iconColor}`} />
                        <span className="font-mono text-[10px] font-bold truncate">{cond.code}</span>
                      </div>
                      <span
                        className={`text-[9px] font-mono px-1 rounded-xs tabular-nums ${
                          isSelected
                            ? 'bg-black/30 text-white font-bold'
                            : count > 0
                            ? 'bg-[#f6465d]/15 text-[#f6465d] font-semibold'
                            : 'text-[#474d57]'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};
