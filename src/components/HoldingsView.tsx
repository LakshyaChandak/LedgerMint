import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ChevronRight,
  GripVertical,
  Pencil,
  Plus,
  Search,
} from 'lucide-react';
import {
  CATEGORY_META,
  CategorySummary,
  CurrencyCode,
  Investment,
  InvestmentCategory,
  SortDirection,
  SortMode,
} from '../types/investment';
import {
  formatCurrency,
  formatDisplayDate,
  formatPercent,
  formatQuantity,
  formatUnitPrice,
} from '../utils/format';
import { calculateHoldingMetrics, sortInvestments } from '../utils/portfolioMath';

interface HoldingsViewProps {
  investments: Investment[];
  categoryOrder: InvestmentCategory[];
  categorySummaries: CategorySummary[];
  currency: CurrencyCode;
  selectedCategory: InvestmentCategory | 'all';
  onSelectCategory: (cat: InvestmentCategory | 'all') => void;
  onAdd: (category?: InvestmentCategory) => void;
  onEdit: (inv: Investment) => void;
  onQuickPriceUpdate: (id: string, nextPrice: number) => void;
  onReorderInvestments: (movingId: string, targetId: string, scope: InvestmentCategory | 'all') => void;
  onReorderCategory: (moving: InvestmentCategory, target: InvestmentCategory) => void;
}

export const HoldingsView: React.FC<HoldingsViewProps> = ({
  investments,
  categoryOrder,
  categorySummaries,
  currency,
  selectedCategory,
  onSelectCategory,
  onAdd,
  onEdit,
  onQuickPriceUpdate,
  onReorderInvestments,
  onReorderCategory,
}) => {
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'grouped' | 'flat'>('grouped');
  const [sortMode, setSortMode] = useState<SortMode>('manual');
  const [sortDir, setSortDir] = useState<SortDirection>('asc');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [dragInvId, setDragInvId] = useState<string | null>(null);
  const [dragCat, setDragCat] = useState<InvestmentCategory | null>(null);
  const [inlinePriceId, setInlinePriceId] = useState<string | null>(null);
  const [inlinePriceValue, setInlinePriceValue] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return investments.filter((inv) => {
      if (selectedCategory !== 'all' && inv.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        inv.name.toLowerCase().includes(q) ||
        CATEGORY_META[inv.category].label.toLowerCase().includes(q) ||
        (inv.notes?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [investments, selectedCategory, search]);

  const sortedFlat = useMemo(
    () => sortInvestments(filtered, sortMode, sortDir),
    [filtered, sortMode, sortDir],
  );

  const visibleCategories =
    selectedCategory === 'all' ? categoryOrder : [selectedCategory];

  const isManual = sortMode === 'manual';

  const commitInlinePrice = (inv: Investment) => {
    const parsed = Number(inlinePriceValue);
    if (Number.isFinite(parsed) && parsed >= 0 && parsed !== inv.currentPrice) {
      onQuickPriceUpdate(inv.id, parsed);
    }
    setInlinePriceId(null);
  };

  const renderMoveButtons = (list: Investment[], idx: number, scope: InvestmentCategory | 'all') => {
    if (!isManual || list.length <= 1) return null;
    const item = list[idx];
    return (
      <div className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          disabled={idx === 0}
          onClick={() => idx > 0 && onReorderInvestments(item.id, list[idx - 1].id, scope)}
          aria-label={`Move ${item.name} up`}
          className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-md text-[#526072] hover:bg-[#F0F2F5] disabled:opacity-30"
        >
          <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          disabled={idx === list.length - 1}
          onClick={() =>
            idx < list.length - 1 && onReorderInvestments(item.id, list[idx + 1].id, scope)
          }
          aria-label={`Move ${item.name} down`}
          className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-md text-[#526072] hover:bg-[#F0F2F5] disabled:opacity-30"
        >
          <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    );
  };

  const renderTable = (list: Investment[], scope: InvestmentCategory | 'all') => (
    <div className="overflow-x-auto hidden md:block">
      <table className="w-full table-fixed text-left border-collapse min-w-[900px]">
        <colgroup>
          {isManual && <col className="w-[104px]" />}
          <col className="w-auto" />
          <col className="w-[126px]" />
          <col className="w-[126px]" />
          <col className="w-[120px]" />
          <col className="w-[90px]" />
          <col className="w-[130px]" />
          <col className="w-[96px]" />
          <col className="w-[56px]" />
        </colgroup>
        <thead>
          <tr className="border-b border-[#E2E6EC] text-xs font-medium text-[#526072]">
            {isManual && <th className="py-2.5 pl-4 pr-2">Order</th>}
            <th className={`py-2.5 pr-4 ${!isManual ? 'pl-4' : ''}`}>Investment</th>
            <th className="py-2.5 px-3 whitespace-nowrap">Date of Purchase</th>
            <th className="py-2.5 px-3 text-right whitespace-nowrap">Purchase Price</th>
            <th className="py-2.5 px-3 text-right whitespace-nowrap">Current Price</th>
            <th className="py-2.5 px-3 text-right whitespace-nowrap">Quantity</th>
            <th className="py-2.5 px-3 text-right whitespace-nowrap">Total</th>
            <th className="py-2.5 px-3 text-right whitespace-nowrap">ROI</th>
            <th className="py-2.5 pl-2 pr-4 text-right">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E2E6EC]">
          {list.map((inv, idx) => {
            const m = calculateHoldingMetrics(inv);
            const isGain = m.gain >= 0;
            return (
              <tr
                key={inv.id}
                draggable={isManual}
                onDragStart={() => isManual && setDragInvId(inv.id)}
                onDragOver={(e) => {
                  if (isManual && dragInvId && dragInvId !== inv.id) e.preventDefault();
                }}
                onDrop={() => {
                  if (isManual && dragInvId && dragInvId !== inv.id) {
                    onReorderInvestments(dragInvId, inv.id, scope);
                  }
                  setDragInvId(null);
                }}
                onDragEnd={() => setDragInvId(null)}
                className={`group hover:bg-[#F6F7F9] transition-colors ${
                  dragInvId === inv.id ? 'opacity-50' : ''
                }`}
              >
                {isManual && (
                  <td className="py-2.5 pl-3 pr-2">
                    <div className="flex items-center gap-0.5">
                      <span
                        className="p-1 text-[#687689] cursor-grab active:cursor-grabbing"
                        aria-hidden="true"
                        title="Drag to reorder"
                      >
                        <GripVertical className="w-4 h-4" />
                      </span>
                      {renderMoveButtons(list, idx, scope)}
                    </div>
                  </td>
                )}
                <td className={`py-2.5 pr-4 min-w-[200px] ${!isManual ? 'pl-4' : ''}`}>
                  <div className="text-sm font-medium text-[#0F172A]">{inv.name}</div>
                  <div className="text-xs text-[#687689] flex items-center gap-1.5">
                    <span>{CATEGORY_META[inv.category].label}</span>
                    {inv.notes && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate max-w-[220px]">{inv.notes}</span>
                      </>
                    )}
                  </div>
                </td>
                <td className="py-2.5 px-3 font-mono text-xs text-[#526072] whitespace-nowrap tabular-nums">
                  {formatDisplayDate(inv.purchaseDate)}
                </td>
                <td className="py-2.5 px-3 text-right font-mono text-sm text-[#0F172A] whitespace-nowrap tabular-nums">
                  {formatUnitPrice(inv.purchasePrice, currency)}
                </td>
                <td className="py-2.5 px-3 text-right whitespace-nowrap">
                  {inlinePriceId === inv.id ? (
                    <input
                      type="number"
                      step="any"
                      min="0"
                      autoFocus
                      aria-label={`New current price for ${inv.name}`}
                      value={inlinePriceValue}
                      onChange={(e) => setInlinePriceValue(e.target.value)}
                      onBlur={() => commitInlinePrice(inv)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitInlinePrice(inv);
                        if (e.key === 'Escape') setInlinePriceId(null);
                      }}
                      className="w-24 px-2 py-1 text-right font-mono text-sm border border-[#0F6B4E] rounded-md bg-white tabular-nums"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setInlinePriceId(inv.id);
                        setInlinePriceValue(String(inv.currentPrice));
                      }}
                      title="Click to update current price"
                      className="font-mono text-sm text-[#0F172A] hover:text-[#0F6B4E] hover:underline tabular-nums"
                    >
                      {formatUnitPrice(inv.currentPrice, currency)}
                    </button>
                  )}
                </td>
                <td className="py-2.5 px-3 text-right font-mono text-sm text-[#0F172A] whitespace-nowrap tabular-nums">
                  {formatQuantity(inv.quantity)}
                </td>
                <td className="py-2.5 px-3 text-right whitespace-nowrap">
                  <div className="font-mono text-sm font-medium text-[#0F172A] tabular-nums">
                    {formatCurrency(m.value, currency)}
                  </div>
                  <div
                    className={`font-mono text-xs tabular-nums ${
                      isGain ? 'text-[#0F6B4E]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {formatCurrency(m.gain, currency, { signed: true })}
                  </div>
                </td>
                <td className="py-2.5 px-3 text-right whitespace-nowrap">
                  <div
                    className={`font-mono text-sm font-medium tabular-nums ${
                      isGain ? 'text-[#0F6B4E]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {formatPercent(m.cagrPct)}
                  </div>
                  <div className="text-[11px] text-[#687689]">
                    {m.isAnnualized ? 'p.a.' : 'since buy'}
                  </div>
                </td>
                <td className="py-2.5 pl-2 pr-4 text-right">
                  <button
                    type="button"
                    onClick={() => onEdit(inv)}
                    aria-label={`Edit ${inv.name}`}
                    className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-[#526072] hover:bg-[#E2E6EC]/60 hover:text-[#0F172A]"
                  >
                    <Pencil className="w-4 h-4" aria-hidden="true" />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  const renderMobileCards = (list: Investment[], scope: InvestmentCategory | 'all') => (
    <div className="divide-y divide-[#E2E6EC] md:hidden">
      {list.map((inv, idx) => {
        const m = calculateHoldingMetrics(inv);
        const isGain = m.gain >= 0;
        return (
          <div key={inv.id} className="p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#0F172A] leading-snug">{inv.name}</div>
                <div className="mt-0.5 text-xs text-[#687689]">
                  {CATEGORY_META[inv.category].label}
                  <span aria-hidden="true"> · </span>
                  {formatDisplayDate(inv.purchaseDate)}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-mono text-sm font-semibold text-[#0F172A] tabular-nums">
                  {formatCurrency(m.value, currency)}
                </div>
                <div
                  className={`font-mono text-xs font-medium tabular-nums ${
                    isGain ? 'text-[#0F6B4E]' : 'text-[#B91C1C]'
                  }`}
                >
                  {formatPercent(m.cagrPct)} {m.isAnnualized ? 'p.a.' : ''}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#F0F2F5] text-xs">
              <div>
                <div className="text-[#687689]">Buy Price</div>
                <div className="font-mono text-[#0F172A] tabular-nums mt-0.5">
                  {formatUnitPrice(inv.purchasePrice, currency)}
                </div>
              </div>
              <div>
                <div className="text-[#687689]">Current</div>
                <div className="font-mono text-[#0F172A] tabular-nums mt-0.5">
                  {formatUnitPrice(inv.currentPrice, currency)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[#687689]">Quantity</div>
                <div className="font-mono text-[#0F172A] tabular-nums mt-0.5">
                  {formatQuantity(inv.quantity)}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <div
                className={`font-mono text-xs tabular-nums ${
                  isGain ? 'text-[#0F6B4E]' : 'text-[#B91C1C]'
                }`}
              >
                P&amp;L {formatCurrency(m.gain, currency, { signed: true })} ({formatPercent(m.absoluteReturnPct)})
              </div>
              <div className="flex items-center gap-1">
                {renderMoveButtons(list, idx, scope)}
                <button
                  type="button"
                  onClick={() => onEdit(inv)}
                  aria-label={`Edit ${inv.name}`}
                  className="min-h-[36px] px-3 rounded-lg border border-[#E2E6EC] text-xs font-medium text-[#0F172A] hover:bg-[#F0F2F5] inline-flex items-center gap-1"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Edit</span>
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Toolbar: Category Filter Tabs + Search + Sort */}
      <div className="space-y-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1" role="tablist" aria-label="Filter holdings by category">
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategory === 'all'}
            onClick={() => onSelectCategory('all')}
            className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              selectedCategory === 'all'
                ? 'bg-[#0F172A] text-white'
                : 'bg-white border border-[#E2E6EC] text-[#526072] hover:text-[#0F172A]'
            }`}
          >
            All ({investments.length})
          </button>
          {categoryOrder.map((cat) => {
            const count = investments.filter((i) => i.category === cat).length;
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectCategory(cat)}
                className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#0F172A] text-white'
                    : 'bg-white border border-[#E2E6EC] text-[#526072] hover:text-[#0F172A]'
                }`}
              >
                {CATEGORY_META[cat].label} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#687689] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search investments or notes"
              aria-label="Search investments"
              className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-lg border border-[#E2E6EC] bg-white text-sm text-[#0F172A] placeholder:text-[#687689]"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            <div className="inline-flex rounded-lg border border-[#E2E6EC] bg-white p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode('grouped')}
                className={`min-h-[38px] px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  viewMode === 'grouped' ? 'bg-[#F0F2F5] text-[#0F172A]' : 'text-[#526072]'
                }`}
              >
                Grouped
              </button>
              <button
                type="button"
                onClick={() => setViewMode('flat')}
                className={`min-h-[38px] px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  viewMode === 'flat' ? 'bg-[#F0F2F5] text-[#0F172A]' : 'text-[#526072]'
                }`}
              >
                Flat List
              </button>
            </div>

            <div className="flex items-center gap-1.5 flex-1 sm:flex-none">
              <label htmlFor="sort-mode-select" className="sr-only">
                Sort investments by
              </label>
              <select
                id="sort-mode-select"
                value={sortMode}
                onChange={(e) => {
                  const next = e.target.value as SortMode;
                  setSortMode(next);
                  setSortDir(next === 'manual' || next === 'name' ? 'asc' : 'desc');
                }}
                className="flex-1 sm:w-44 min-h-[44px] px-3 py-2 rounded-lg border border-[#E2E6EC] bg-white text-xs font-medium text-[#0F172A]"
              >
                <option value="manual">Manual Order</option>
                <option value="purchaseDate">Date of Purchase</option>
                <option value="total">Total Value</option>
                <option value="gain">Gain / Loss</option>
                <option value="roi">ROI %</option>
                <option value="name">Name (A–Z)</option>
              </select>

              <button
                type="button"
                onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                aria-label={`Sort direction: ${sortDir === 'asc' ? 'ascending' : 'descending'}. Click to reverse`}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg border border-[#E2E6EC] bg-white text-[#0F172A] hover:bg-[#F0F2F5] shrink-0"
              >
                <ArrowUpDown className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E6EC] bg-white p-10 text-center">
          <h3 className="text-base font-semibold text-[#0F172A]">
            {investments.length === 0 ? 'No investments yet' : 'No matching holdings'}
          </h3>
          <p className="mt-1.5 text-sm text-[#526072]">
            {investments.length === 0
              ? 'Add your mutual funds, ETFs, stocks, or gold & silver holdings to track 1yr, 3yr, and 5yr returns.'
              : 'Try clearing your search or choosing another category.'}
          </p>
          <button
            type="button"
            onClick={() => onAdd(selectedCategory === 'all' ? undefined : selectedCategory)}
            className="mt-5 inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg bg-[#0F6B4E] text-white text-sm font-medium hover:bg-[#0B553E] transition-colors"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add First Investment</span>
          </button>
        </div>
      ) : viewMode === 'flat' ? (
        <div className="rounded-2xl border border-[#E2E6EC] bg-white overflow-hidden">
          {renderTable(sortedFlat, selectedCategory)}
          {renderMobileCards(sortedFlat, selectedCategory)}
        </div>
      ) : (
        <div className="space-y-4">
          {visibleCategories.map((cat, catIdx) => {
            const items = sortInvestments(
              filtered.filter((i) => i.category === cat),
              sortMode,
              sortDir,
            );
            if (items.length === 0 && search.trim()) return null;
            const summary = categorySummaries.find((s) => s.category === cat);
            const meta = CATEGORY_META[cat];
            const isCollapsed = Boolean(collapsed[cat]);

            return (
              <section
                key={cat}
                draggable={isManual && selectedCategory === 'all'}
                onDragStart={() => isManual && selectedCategory === 'all' && setDragCat(cat)}
                onDragOver={(e) => {
                  if (isManual && dragCat && dragCat !== cat) e.preventDefault();
                }}
                onDrop={() => {
                  if (isManual && dragCat && dragCat !== cat) {
                    onReorderCategory(dragCat, cat);
                  }
                  setDragCat(null);
                }}
                onDragEnd={() => setDragCat(null)}
                className="rounded-2xl border border-[#E2E6EC] bg-white overflow-hidden"
              >
                <div className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E6EC] bg-[#FAFBFD]">
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => setCollapsed((p) => ({ ...p, [cat]: !p[cat] }))}
                      aria-expanded={!isCollapsed}
                      aria-label={`${isCollapsed ? 'Expand' : 'Collapse'} ${meta.label}`}
                      className="min-w-[36px] min-h-[36px] -ml-1 flex items-center justify-center rounded-md text-[#526072] hover:bg-[#E2E6EC]/60"
                    >
                      {isCollapsed ? (
                        <ChevronRight className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: meta.color }}
                      aria-hidden="true"
                    />
                    <h3 className="text-sm font-semibold text-[#0F172A]">{meta.label}</h3>
                    <span className="text-xs text-[#687689]">· {items.length}</span>
                  </div>

                  <div className="flex items-center gap-4 ml-auto">
                    {summary && summary.count > 0 && (
                      <div className="text-right">
                        <div className="font-mono text-sm font-semibold text-[#0F172A] tabular-nums">
                          {formatCurrency(summary.currentValue, currency)}
                        </div>
                        <div className="font-mono text-[11px] text-[#526072] tabular-nums">
                          1Y {formatPercent(summary.roi1y.annualizedPct)}
                          <span aria-hidden="true"> · </span>
                          3Y {formatPercent(summary.roi3y.annualizedPct)}
                          <span aria-hidden="true"> · </span>
                          5Y {formatPercent(summary.roi5y.annualizedPct)}
                        </div>
                      </div>
                    )}

                    {isManual && selectedCategory === 'all' && (
                      <div className="hidden sm:flex items-center gap-0.5">
                        <button
                          type="button"
                          disabled={catIdx === 0}
                          onClick={() => catIdx > 0 && onReorderCategory(cat, visibleCategories[catIdx - 1])}
                          aria-label={`Move ${meta.label} category up`}
                          className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-md text-[#526072] hover:bg-[#E2E6EC]/60 disabled:opacity-30"
                        >
                          <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={catIdx === visibleCategories.length - 1}
                          onClick={() =>
                            catIdx < visibleCategories.length - 1 &&
                            onReorderCategory(cat, visibleCategories[catIdx + 1])
                          }
                          aria-label={`Move ${meta.label} category down`}
                          className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-md text-[#526072] hover:bg-[#E2E6EC]/60 disabled:opacity-30"
                        >
                          <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {!isCollapsed && (
                  items.length === 0 ? (
                    <div className="px-4 py-6 flex items-center justify-between gap-3 text-sm text-[#687689]">
                      <span>No {meta.label.toLowerCase()} added yet.</span>
                      <button
                        type="button"
                        onClick={() => onAdd(cat)}
                        className="text-xs font-medium text-[#0F6B4E] hover:underline whitespace-nowrap"
                      >
                        Add {meta.shortLabel}
                      </button>
                    </div>
                  ) : (
                    <>
                      {renderTable(items, cat)}
                      {renderMobileCards(items, cat)}
                    </>
                  )
                )}
              </section>
            );
          })}
        </div>
      )}

      {isManual && filtered.length > 1 && (
        <p className="text-xs text-[#687689]">
          Tip: Use the up and down arrows (or drag rows on desktop) to save your custom manual order.
        </p>
      )}
    </div>
  );
};
