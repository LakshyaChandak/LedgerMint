import React from 'react';
import { ArrowRight, Plus, TrendingDown, TrendingUp } from 'lucide-react';
import {
  CATEGORY_META,
  CategorySummary,
  CurrencyCode,
  InvestmentCategory,
  PortfolioSummary,
  RoiDisplayMode,
} from '../types/investment';
import { formatCurrency, formatDuration, formatPercent } from '../utils/format';
import { AllocationBar } from './Charts';

interface PortfolioViewProps {
  portfolio: PortfolioSummary;
  categories: CategorySummary[];
  currency: CurrencyCode;
  roiMode: RoiDisplayMode;
  onChangeRoiMode: (mode: RoiDisplayMode) => void;
  onNavigateHoldings: (cat: InvestmentCategory | 'all') => void;
  onNavigateReturns: () => void;
  onAdd: () => void;
}

export const PortfolioView: React.FC<PortfolioViewProps> = ({
  portfolio,
  categories,
  currency,
  roiMode,
  onChangeRoiMode,
  onNavigateHoldings,
  onNavigateReturns,
  onAdd,
}) => {
  const isGain = portfolio.gain >= 0;

  const horizons = [portfolio.roi1y, portfolio.roi3y, portfolio.roi5y];

  return (
    <div className="space-y-6">
      {/* Primary Valuation & Whole Portfolio ROI Hero Strip */}
      <section className="rounded-2xl border border-[#E2E6EC] bg-white p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 lg:gap-6">
          <div>
            <p className="text-sm font-medium text-[#526072]">Total Portfolio Value</p>
            <div className="mt-1 font-mono text-3xl sm:text-4xl font-semibold tracking-tight text-[#0F172A] tabular-nums">
              {formatCurrency(portfolio.currentValue, currency)}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm">
              <span
                className={`inline-flex items-center gap-1 font-mono font-medium tabular-nums ${
                  isGain ? 'text-[#0F6B4E]' : 'text-[#B91C1C]'
                }`}
              >
                {isGain ? (
                  <TrendingUp className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <TrendingDown className="w-4 h-4" aria-hidden="true" />
                )}
                {formatCurrency(portfolio.gain, currency, { signed: true })} ({formatPercent(portfolio.absoluteReturnPct)})
              </span>
              <span className="hidden sm:inline text-[#CBD2DC]" aria-hidden="true">
                ·
              </span>
              <span className="text-[#526072]">
                Invested{' '}
                <span className="font-mono text-[#0F172A] tabular-nums">
                  {formatCurrency(portfolio.invested, currency)}
                </span>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 sm:gap-6 pt-3.5 lg:pt-0 border-t lg:border-t-0 border-[#E2E6EC] lg:border-l lg:pl-8">
            <div>
              <div className="text-xs text-[#687689]">Portfolio XIRR</div>
              <div
                className={`mt-0.5 font-mono text-lg sm:text-xl font-semibold tabular-nums ${
                  portfolio.xirrPct >= 0 ? 'text-[#0F6B4E]' : 'text-[#B91C1C]'
                }`}
              >
                {formatPercent(portfolio.xirrPct)}
              </div>
              <div className="text-[11px] text-[#687689]">annualized</div>
            </div>
            <div>
              <div className="text-xs text-[#687689]">Holdings</div>
              <div className="mt-0.5 font-mono text-lg sm:text-xl font-semibold text-[#0F172A] tabular-nums">
                {portfolio.count}
              </div>
              <div className="text-[11px] text-[#687689]">across 4 types</div>
            </div>
            <div>
              <div className="text-xs text-[#687689]">Avg Age</div>
              <div className="mt-0.5 font-mono text-lg sm:text-xl font-semibold text-[#0F172A] tabular-nums">
                {portfolio.count > 0 ? formatDuration(portfolio.avgHoldingYears) : '—'}
              </div>
              <div className="text-[11px] text-[#687689]">cost-weighted</div>
            </div>
          </div>
        </div>

        {/* Whole Portfolio 1yr / 3yr / 5yr Strip */}
        <div className="mt-5 pt-4 border-t border-[#E2E6EC]">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <h2 className="text-sm font-semibold text-[#0F172A]">Whole Portfolio Yearly ROI</h2>
            <div className="inline-flex rounded-lg bg-[#F0F2F5] p-0.5" role="group" aria-label="ROI calculation mode">
              <button
                type="button"
                onClick={() => onChangeRoiMode('annualized')}
                className={`min-h-[34px] px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  roiMode === 'annualized'
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#526072] hover:text-[#0F172A]'
                }`}
              >
                Annualized (% p.a.)
              </button>
              <button
                type="button"
                onClick={() => onChangeRoiMode('cumulative')}
                className={`min-h-[34px] px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  roiMode === 'cumulative'
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#526072] hover:text-[#0F172A]'
                }`}
              >
                Cumulative (%)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            {horizons.map((h) => {
              const val = roiMode === 'annualized' ? h.annualizedPct : h.cumulativePct;
              const positive = val >= 0;
              return (
                <div
                  key={h.years}
                  className="rounded-xl bg-[#F6F7F9] px-3.5 py-2.5 sm:px-4 sm:py-3"
                >
                  <div className="flex items-center justify-between gap-1 text-xs text-[#526072]">
                    <span className="font-medium">{h.years}-Year ROI</span>
                    {!h.hasHistory && portfolio.count > 0 && (
                      <span className="text-[11px] text-[#687689]">Est.</span>
                    )}
                  </div>
                  <div
                    className={`mt-0.5 font-mono text-lg sm:text-2xl font-semibold tabular-nums ${
                      portfolio.count === 0
                        ? 'text-[#687689]'
                        : positive
                          ? 'text-[#0F6B4E]'
                          : 'text-[#B91C1C]'
                    }`}
                  >
                    {portfolio.count === 0 ? '—' : formatPercent(val)}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#687689] truncate">
                    {portfolio.count === 0
                      ? 'No data'
                      : roiMode === 'annualized'
                        ? `Proj. ${formatCurrency(h.projectedValue, currency, { compact: true })}`
                        : `over ${h.years} ${h.years === 1 ? 'year' : 'years'}`}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Split Grid: Allocation + Category 1yr/3yr/5yr ROI Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <section className="lg:col-span-5 rounded-2xl border border-[#E2E6EC] bg-white p-4 sm:p-5 flex flex-col">
          <div className="flex items-center justify-between gap-3 mb-3">
            <h2 className="text-base font-semibold text-[#0F172A]">Asset Allocation</h2>
            <button
              type="button"
              onClick={() => onNavigateHoldings('all')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F6B4E] hover:underline whitespace-nowrap"
            >
              <span>Manage</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <AllocationBar
            categories={categories}
            currency={currency}
            onSelectCategory={(cat) => onNavigateHoldings(cat)}
          />
        </section>

        <section className="lg:col-span-7 rounded-2xl border border-[#E2E6EC] bg-white p-4 sm:p-5 flex flex-col">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">Category Returns</h2>
              <p className="text-xs text-[#687689] mt-0.5">
                {roiMode === 'annualized' ? 'Annualized % p.a.' : 'Compounded cumulative %'} by category
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateReturns}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F6B4E] hover:underline whitespace-nowrap"
            >
              <span>Full Report</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="overflow-x-auto -mx-2 px-2 flex-1">
            <table className="w-full text-left border-collapse min-w-[380px]">
              <thead>
                <tr className="border-b border-[#E2E6EC] text-xs font-medium text-[#526072]">
                  <th className="py-2.5 pr-3">Category</th>
                  <th className="py-2.5 px-2 text-right whitespace-nowrap">1Y ROI</th>
                  <th className="py-2.5 px-2 text-right whitespace-nowrap">3Y ROI</th>
                  <th className="py-2.5 pl-2 text-right whitespace-nowrap">5Y ROI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC]">
                {categories.map((cat) => {
                  const meta = CATEGORY_META[cat.category];
                  const r1 = roiMode === 'annualized' ? cat.roi1y.annualizedPct : cat.roi1y.cumulativePct;
                  const r3 = roiMode === 'annualized' ? cat.roi3y.annualizedPct : cat.roi3y.cumulativePct;
                  const r5 = roiMode === 'annualized' ? cat.roi5y.annualizedPct : cat.roi5y.cumulativePct;
                  return (
                    <tr
                      key={cat.category}
                      onClick={() => onNavigateHoldings(cat.category)}
                      className="cursor-pointer hover:bg-[#F6F7F9] transition-colors"
                    >
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                            style={{ backgroundColor: meta.color }}
                            aria-hidden="true"
                          />
                          <div>
                            <div className="text-sm font-medium text-[#0F172A]">{meta.label}</div>
                            <div className="font-mono text-xs text-[#687689] tabular-nums">
                              {formatCurrency(cat.currentValue, currency)}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td
                        className={`py-3 px-2 text-right font-mono text-sm tabular-nums whitespace-nowrap ${
                          cat.count === 0 ? 'text-[#687689]' : r1 >= 0 ? 'text-[#0F6B4E]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {cat.count === 0 ? '—' : formatPercent(r1)}
                      </td>
                      <td
                        className={`py-3 px-2 text-right font-mono text-sm tabular-nums whitespace-nowrap ${
                          cat.count === 0 ? 'text-[#687689]' : r3 >= 0 ? 'text-[#0F6B4E]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {cat.count === 0 ? '—' : formatPercent(r3)}
                        {cat.count > 0 && !cat.roi3y.hasHistory && (
                          <span className="ml-1 text-[10px] text-[#687689]">*</span>
                        )}
                      </td>
                      <td
                        className={`py-3 pl-2 text-right font-mono text-sm tabular-nums whitespace-nowrap ${
                          cat.count === 0 ? 'text-[#687689]' : r5 >= 0 ? 'text-[#0F6B4E]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {cat.count === 0 ? '—' : formatPercent(r5)}
                        {cat.count > 0 && !cat.roi5y.hasHistory && (
                          <span className="ml-1 text-[10px] text-[#687689]">*</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {/* Whole Portfolio Total Row */}
                <tr className="bg-[#FAFBFD] font-semibold">
                  <td className="py-3 pr-3 text-sm text-[#0F172A]">Whole Portfolio</td>
                  <td
                    className={`py-3 px-2 text-right font-mono text-sm tabular-nums whitespace-nowrap ${
                      portfolio.count === 0
                        ? 'text-[#687689]'
                        : (roiMode === 'annualized' ? portfolio.roi1y.annualizedPct : portfolio.roi1y.cumulativePct) >= 0
                          ? 'text-[#0F6B4E]'
                          : 'text-[#B91C1C]'
                    }`}
                  >
                    {portfolio.count === 0
                      ? '—'
                      : formatPercent(
                          roiMode === 'annualized'
                            ? portfolio.roi1y.annualizedPct
                            : portfolio.roi1y.cumulativePct,
                        )}
                  </td>
                  <td
                    className={`py-3 px-2 text-right font-mono text-sm tabular-nums whitespace-nowrap ${
                      portfolio.count === 0
                        ? 'text-[#687689]'
                        : (roiMode === 'annualized' ? portfolio.roi3y.annualizedPct : portfolio.roi3y.cumulativePct) >= 0
                          ? 'text-[#0F6B4E]'
                          : 'text-[#B91C1C]'
                    }`}
                  >
                    {portfolio.count === 0
                      ? '—'
                      : formatPercent(
                          roiMode === 'annualized'
                            ? portfolio.roi3y.annualizedPct
                            : portfolio.roi3y.cumulativePct,
                        )}
                  </td>
                  <td
                    className={`py-3 pl-2 text-right font-mono text-sm tabular-nums whitespace-nowrap ${
                      portfolio.count === 0
                        ? 'text-[#687689]'
                        : (roiMode === 'annualized' ? portfolio.roi5y.annualizedPct : portfolio.roi5y.cumulativePct) >= 0
                          ? 'text-[#0F6B4E]'
                          : 'text-[#B91C1C]'
                    }`}
                  >
                    {portfolio.count === 0
                      ? '—'
                      : formatPercent(
                          roiMode === 'annualized'
                            ? portfolio.roi5y.annualizedPct
                            : portfolio.roi5y.cumulativePct,
                        )}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <p className="mt-3 text-xs text-[#687689]">
            * Projected from current holding pace when no position in that category spans the full horizon.
          </p>
        </section>
      </div>

      {portfolio.count === 0 && (
        <div className="rounded-2xl border border-[#E2E6EC] bg-white p-8 text-center">
          <h3 className="text-base font-semibold text-[#0F172A]">Start building your portfolio</h3>
          <p className="mt-1.5 text-sm text-[#526072]">
            Track mutual funds, ETFs, stocks, and gold &amp; silver in one unified ledger.
          </p>
          <button
            type="button"
            onClick={onAdd}
            className="mt-4 inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-[#0F6B4E] text-white text-sm font-medium hover:bg-[#0B553E] transition-colors"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add First Investment</span>
          </button>
        </div>
      )}
    </div>
  );
};
