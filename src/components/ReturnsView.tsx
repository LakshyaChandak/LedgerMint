import React from 'react';
import {
  CATEGORY_META,
  CategorySummary,
  CurrencyCode,
  PortfolioSummary,
  RoiDisplayMode,
} from '../types/investment';
import { formatCurrency, formatPercent } from '../utils/format';
import { YearlyRoiChart } from './Charts';

interface ReturnsViewProps {
  portfolio: PortfolioSummary;
  categories: CategorySummary[];
  currency: CurrencyCode;
  roiMode: RoiDisplayMode;
  onChangeRoiMode: (mode: RoiDisplayMode) => void;
}

export const ReturnsView: React.FC<ReturnsViewProps> = ({
  portfolio,
  categories,
  currency,
  roiMode,
  onChangeRoiMode,
}) => {
  const horizons = [
    { key: '1y' as const, label: '1-Year ROI', data: portfolio.roi1y },
    { key: '3y' as const, label: '3-Year ROI', data: portfolio.roi3y },
    { key: '5y' as const, label: '5-Year ROI', data: portfolio.roi5y },
  ];

  return (
    <div className="space-y-6">
      {/* Mode Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#0F172A]">Yearly Return Analysis</h2>
          <p className="text-sm text-[#526072]">
            Compare 1-year, 3-year, and 5-year performance across every category and your full portfolio.
          </p>
        </div>
        <div className="inline-flex rounded-lg bg-[#E9EDF2] p-0.5" role="group" aria-label="ROI display mode">
          <button
            type="button"
            onClick={() => onChangeRoiMode('annualized')}
            className={`min-h-[38px] px-3.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              roiMode === 'annualized' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#526072]'
            }`}
          >
            Annualized (% p.a.)
          </button>
          <button
            type="button"
            onClick={() => onChangeRoiMode('cumulative')}
            className={`min-h-[38px] px-3.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              roiMode === 'cumulative' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#526072]'
            }`}
          >
            Cumulative (%)
          </button>
        </div>
      </div>

      {/* Portfolio 1Y / 3Y / 5Y Headline Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {horizons.map(({ key, label, data }) => {
          const primaryPct = roiMode === 'annualized' ? data.annualizedPct : data.cumulativePct;
          const secondaryPct = roiMode === 'annualized' ? data.cumulativePct : data.annualizedPct;
          const positive = primaryPct >= 0;
          return (
            <section key={key} className="rounded-2xl border border-[#E2E6EC] bg-white p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-[#526072]">{label}</span>
                <span className="text-xs text-[#687689]">
                  {data.hasHistory ? `${data.cohortCount} mature` : 'Pace est.'}
                </span>
              </div>
              <div
                className={`mt-2 font-mono text-3xl font-semibold tabular-nums ${
                  portfolio.count === 0
                    ? 'text-[#687689]'
                    : positive
                      ? 'text-[#0F6B4E]'
                      : 'text-[#B91C1C]'
                }`}
              >
                {portfolio.count === 0 ? '—' : formatPercent(primaryPct)}
              </div>
              <div className="mt-2 pt-2.5 border-t border-[#F0F2F5] flex items-center justify-between text-xs text-[#526072]">
                <span>
                  {roiMode === 'annualized' ? 'Cumulative' : 'Annualized'}:{' '}
                  <span className="font-mono text-[#0F172A] tabular-nums">
                    {portfolio.count === 0 ? '—' : formatPercent(secondaryPct)}
                  </span>
                </span>
                <span className="font-mono tabular-nums text-[#0F172A]">
                  {portfolio.count === 0 ? '' : formatCurrency(data.projectedValue, currency, { compact: true })}
                </span>
              </div>
            </section>
          );
        })}
      </div>

      {/* Grouped Bar Chart */}
      <section className="rounded-2xl border border-[#E2E6EC] bg-white p-5 sm:p-6">
        <h3 className="text-base font-semibold text-[#0F172A] mb-4">
          Portfolio vs Category ROI ({roiMode === 'annualized' ? 'Annualized % p.a.' : 'Cumulative %'})
        </h3>
        {portfolio.count === 0 ? (
          <p className="py-10 text-center text-sm text-[#526072]">
            Add investments to visualize 1yr, 3yr, and 5yr return comparisons.
          </p>
        ) : (
          <YearlyRoiChart portfolio={portfolio} categories={categories} mode={roiMode} />
        )}
      </section>

      {/* Detailed Comparison Matrix */}
      <section className="rounded-2xl border border-[#E2E6EC] bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E6EC]">
          <h3 className="text-base font-semibold text-[#0F172A]">Category &amp; Portfolio Breakdown</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[660px]">
            <thead>
              <tr className="border-b border-[#E2E6EC] text-xs font-medium text-[#526072] bg-[#FAFBFD]">
                <th className="py-3 pl-5 pr-3">Category</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Invested</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Current Value</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Total P&amp;L</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">1Y ROI</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">3Y ROI</th>
                <th className="py-3 pl-3 pr-5 text-right whitespace-nowrap">5Y ROI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E6EC]">
              {categories.map((cat) => {
                const meta = CATEGORY_META[cat.category];
                const r1 = roiMode === 'annualized' ? cat.roi1y.annualizedPct : cat.roi1y.cumulativePct;
                const r3 = roiMode === 'annualized' ? cat.roi3y.annualizedPct : cat.roi3y.cumulativePct;
                const r5 = roiMode === 'annualized' ? cat.roi5y.annualizedPct : cat.roi5y.cumulativePct;
                const isGain = cat.gain >= 0;
                return (
                  <tr key={cat.category} className="hover:bg-[#F6F7F9]">
                    <td className="py-3.5 pl-5 pr-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: meta.color }}
                          aria-hidden="true"
                        />
                        <div>
                          <div className="text-sm font-medium text-[#0F172A]">{meta.label}</div>
                          <div className="text-xs text-[#687689]">
                            {cat.count} {cat.count === 1 ? 'holding' : 'holdings'} · {cat.allocationPct.toFixed(1)}%
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-sm text-[#526072] tabular-nums whitespace-nowrap">
                      {formatCurrency(cat.invested, currency)}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-sm font-medium text-[#0F172A] tabular-nums whitespace-nowrap">
                      {formatCurrency(cat.currentValue, currency)}
                    </td>
                    <td
                      className={`py-3.5 px-3 text-right font-mono text-sm tabular-nums whitespace-nowrap ${
                        cat.count === 0 ? 'text-[#687689]' : isGain ? 'text-[#0F6B4E]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {cat.count === 0 ? '—' : formatCurrency(cat.gain, currency, { signed: true })}
                    </td>
                    {[
                      { val: r1, hist: cat.roi1y.hasHistory },
                      { val: r3, hist: cat.roi3y.hasHistory },
                      { val: r5, hist: cat.roi5y.hasHistory },
                    ].map((cell, i) => (
                      <td
                        key={i}
                        className={`py-3.5 ${i === 2 ? 'pl-3 pr-5' : 'px-3'} text-right font-mono text-sm tabular-nums whitespace-nowrap ${
                          cat.count === 0
                            ? 'text-[#687689]'
                            : cell.val >= 0
                              ? 'text-[#0F6B4E]'
                              : 'text-[#B91C1C]'
                        }`}
                      >
                        {cat.count === 0 ? (
                          '—'
                        ) : (
                          <span>
                            {formatPercent(cell.val)}
                            {!cell.hist && <span className="ml-0.5 text-[10px] text-[#687689]">*</span>}
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>
                );
              })}

              <tr className="bg-[#FAFBFD] font-semibold">
                <td className="py-3.5 pl-5 pr-3 text-sm text-[#0F172A]">Whole Portfolio</td>
                <td className="py-3.5 px-3 text-right font-mono text-sm text-[#0F172A] tabular-nums whitespace-nowrap">
                  {formatCurrency(portfolio.invested, currency)}
                </td>
                <td className="py-3.5 px-3 text-right font-mono text-sm text-[#0F172A] tabular-nums whitespace-nowrap">
                  {formatCurrency(portfolio.currentValue, currency)}
                </td>
                <td
                  className={`py-3.5 px-3 text-right font-mono text-sm tabular-nums whitespace-nowrap ${
                    portfolio.count === 0
                      ? 'text-[#687689]'
                      : portfolio.gain >= 0
                        ? 'text-[#0F6B4E]'
                        : 'text-[#B91C1C]'
                  }`}
                >
                  {portfolio.count === 0
                    ? '—'
                    : formatCurrency(portfolio.gain, currency, { signed: true })}
                </td>
                {[portfolio.roi1y, portfolio.roi3y, portfolio.roi5y].map((h, i) => {
                  const val = roiMode === 'annualized' ? h.annualizedPct : h.cumulativePct;
                  return (
                    <td
                      key={i}
                      className={`py-3.5 ${i === 2 ? 'pl-3 pr-5' : 'px-3'} text-right font-mono text-sm tabular-nums whitespace-nowrap ${
                        portfolio.count === 0
                          ? 'text-[#687689]'
                          : val >= 0
                            ? 'text-[#0F6B4E]'
                            : 'text-[#B91C1C]'
                      }`}
                    >
                      {portfolio.count === 0 ? '—' : formatPercent(val)}
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <p className="text-xs text-[#687689] leading-relaxed">
        Methodology: Annualized returns use exact cash-flow XIRR based on each holding&apos;s purchase date,
        invested cost, and current value. When a category does not yet contain holdings spanning a full
        3-year or 5-year period, values marked with * reflect its annualized holding pace projected across
        that horizon.
      </p>
    </div>
  );
};
