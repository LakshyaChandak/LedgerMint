import React, { useState } from 'react';
import {
  CATEGORY_META,
  CategorySummary,
  CurrencyCode,
  InvestmentCategory,
  PortfolioSummary,
  RoiDisplayMode,
} from '../types/investment';
import { formatCurrency, formatPercent } from '../utils/format';

interface AllocationBarProps {
  categories: CategorySummary[];
  currency: CurrencyCode;
  onSelectCategory: (cat: InvestmentCategory) => void;
}

export const AllocationBar: React.FC<AllocationBarProps> = ({
  categories,
  currency,
  onSelectCategory,
}) => {
  const active = categories.filter((c) => c.currentValue > 0);
  if (active.length === 0) {
    return (
      <div className="py-6 text-sm text-[#526072]">
        Add investments to see your asset allocation across categories.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div
        className="w-full h-3.5 rounded-full overflow-hidden flex bg-[#F0F2F5]"
        role="img"
        aria-label="Portfolio allocation bar across categories"
      >
        {active.map((cat) => (
          <div
            key={cat.category}
            style={{
              width: `${Math.max(cat.allocationPct, 1)}%`,
              backgroundColor: CATEGORY_META[cat.category].color,
            }}
            title={`${CATEGORY_META[cat.category].label}: ${cat.allocationPct.toFixed(1)}%`}
            className="h-full border-r border-white last:border-r-0 transition-all duration-200"
          />
        ))}
      </div>

      <div className="divide-y divide-[#E2E6EC]">
        {categories.map((cat) => {
          const meta = CATEGORY_META[cat.category];
          return (
            <button
              key={cat.category}
              type="button"
              onClick={() => onSelectCategory(cat.category)}
              className="w-full flex items-center justify-between gap-3 py-3 text-left hover:bg-[#F6F7F9] -mx-2 px-2 rounded-lg transition-colors min-h-[44px]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: meta.color }}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#0F172A] truncate">{meta.label}</div>
                  <div className="text-xs text-[#687689]">
                    {cat.count} {cat.count === 1 ? 'holding' : 'holdings'}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-mono text-sm font-medium text-[#0F172A] tabular-nums">
                  {formatCurrency(cat.currentValue, currency)}
                </div>
                <div className="font-mono text-xs text-[#526072] tabular-nums">
                  {cat.allocationPct.toFixed(1)}%
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

interface YearlyRoiChartProps {
  portfolio: PortfolioSummary;
  categories: CategorySummary[];
  mode: RoiDisplayMode;
}

export const YearlyRoiChart: React.FC<YearlyRoiChartProps> = ({
  portfolio,
  categories,
  mode,
}) => {
  const [hovered, setHovered] = useState<{ label: string; horizon: string; val: number; isEst: boolean } | null>(null);

  const series = [
    {
      id: 'portfolio',
      label: 'Whole Portfolio',
      shortLabel: 'Portfolio',
      r1: mode === 'annualized' ? portfolio.roi1y.annualizedPct : portfolio.roi1y.cumulativePct,
      r3: mode === 'annualized' ? portfolio.roi3y.annualizedPct : portfolio.roi3y.cumulativePct,
      r5: mode === 'annualized' ? portfolio.roi5y.annualizedPct : portfolio.roi5y.cumulativePct,
      h1: portfolio.roi1y.hasHistory,
      h3: portfolio.roi3y.hasHistory,
      h5: portfolio.roi5y.hasHistory,
    },
    ...categories
      .filter((c) => c.count > 0)
      .map((c) => ({
        id: c.category,
        label: CATEGORY_META[c.category].label,
        shortLabel:
          c.category === 'mutual_funds'
            ? 'MFs'
            : c.category === 'gold_silver'
              ? 'Gold/Slv'
              : CATEGORY_META[c.category].shortLabel,
        r1: mode === 'annualized' ? c.roi1y.annualizedPct : c.roi1y.cumulativePct,
        r3: mode === 'annualized' ? c.roi3y.annualizedPct : c.roi3y.cumulativePct,
        r5: mode === 'annualized' ? c.roi5y.annualizedPct : c.roi5y.cumulativePct,
        h1: c.roi1y.hasHistory,
        h3: c.roi3y.hasHistory,
        h5: c.roi5y.hasHistory,
      })),
  ];

  const allVals = series.flatMap((s) => [s.r1, s.r3, s.r5, 0]);
  const rawMax = Math.max(...allVals, 10);
  const rawMin = Math.min(...allVals, 0);
  const approxRange = Math.max(rawMax - rawMin, 15);
  const rawStep = approxRange / 3;
  const step = rawStep <= 5 ? 5 : rawStep <= 10 ? 10 : rawStep <= 20 ? 20 : rawStep <= 25 ? 25 : Math.ceil(rawStep / 25) * 25;
  const yMax = Math.ceil(rawMax / step) * step;
  const yMin = rawMin < 0 ? Math.floor(rawMin / step) * step : 0;

  const width = 640;
  const height = 250;
  const padLeft = 48;
  const padRight = 18;
  const padTop = 20;
  const padBottom = 40;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const toY = (val: number) => padTop + ((yMax - val) / (yMax - yMin)) * plotH;
  const zeroY = toY(0);

  const yTicks: number[] = [];
  for (let v = yMin; v <= yMax + 0.001; v += step) {
    yTicks.push(v);
  }

  const groupW = plotW / Math.max(series.length, 1);
  const barW = Math.min(20, (groupW * 0.68) / 3);
  const barGap = 4;
  const colors = ['#74A892', '#0F6B4E', '#0F172A'];
  const horizonLabels = ['1Y', '3Y', '5Y'];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#526072]">
        <div className="flex items-center gap-4">
          {horizonLabels.map((lbl, idx) => (
            <span key={lbl} className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-sm inline-block"
                style={{ backgroundColor: colors[idx] }}
                aria-hidden="true"
              />
              {lbl} {mode === 'annualized' ? 'p.a.' : 'total'}
            </span>
          ))}
        </div>
        <div className="min-h-[18px] font-mono text-xs text-[#0F172A] tabular-nums">
          {hovered ? (
            <span>
              {hovered.label} · {hovered.horizon}: {formatPercent(hovered.val)}
              {hovered.isEst ? ' (est.)' : ''}
            </span>
          ) : (
            <span className="text-[#687689]">Hover or tap any bar for exact return</span>
          )}
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto min-w-[320px] max-h-[280px]"
          role="img"
          aria-label="Grouped bar chart comparing 1yr, 3yr, and 5yr ROI for portfolio and categories"
        >
          {yTicks.map((t, i) => {
            const y = toY(t);
            return (
              <g key={i}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke={Math.abs(t) < 0.01 ? '#94A3B8' : '#E2E6EC'}
                  strokeWidth={Math.abs(t) < 0.01 ? 1.2 : 1}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-[#687689] text-[10px] font-mono"
                >
                  {Math.round(t)}%
                </text>
              </g>
            );
          })}

          {series.map((s, gi) => {
            const groupCenter = padLeft + gi * groupW + groupW / 2;
            const totalBarsW = barW * 3 + barGap * 2;
            const startX = groupCenter - totalBarsW / 2;
            const vals = [s.r1, s.r3, s.r5];
            const flags = [s.h1, s.h3, s.h5];

            return (
              <g key={s.id}>
                {vals.map((val, bi) => {
                  const x = startX + bi * (barW + barGap);
                  const yVal = toY(val);
                  const barTop = Math.min(yVal, zeroY);
                  const barH = Math.max(Math.abs(zeroY - yVal), 2);
                  const fill = val < 0 ? '#B91C1C' : colors[bi];
                  return (
                    <rect
                      key={bi}
                      x={x}
                      y={barTop}
                      width={barW}
                      height={barH}
                      rx={3}
                      fill={fill}
                      fillOpacity={flags[bi] ? 1 : 0.65}
                      className="cursor-pointer transition-opacity hover:opacity-85"
                      onMouseEnter={() =>
                        setHovered({
                          label: s.label,
                          horizon: horizonLabels[bi],
                          val,
                          isEst: !flags[bi],
                        })
                      }
                      onMouseLeave={() => setHovered(null)}
                      onClick={() =>
                        setHovered({
                          label: s.label,
                          horizon: horizonLabels[bi],
                          val,
                          isEst: !flags[bi],
                        })
                      }
                    />
                  );
                })}
                <text
                  x={groupCenter}
                  y={height - 14}
                  textAnchor="middle"
                  className="fill-[#0F172A] text-[11px] font-medium"
                >
                  {s.shortLabel}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
