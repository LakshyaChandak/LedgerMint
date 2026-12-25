import {
  CategorySummary,
  HoldingMetrics,
  HorizonRoi,
  Investment,
  InvestmentCategory,
  InvestmentDraft,
  InvestmentValidationErrors,
  PortfolioSummary,
  SortDirection,
  SortMode,
  VALIDATION_LIMITS,
} from '../types/investment';

const MS_PER_DAY = 1000 * 60 * 60 * 24;
const DAYS_PER_YEAR = 365.25;

export function parseIsoDateUtc(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
}

export function getTodayIsoDate(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function calculateHoldingMetrics(
  investment: Pick<Investment, 'purchaseDate' | 'purchasePrice' | 'currentPrice' | 'quantity'>,
  referenceDate: string = getTodayIsoDate(),
): HoldingMetrics {
  const cost = investment.purchasePrice * investment.quantity;
  const value = investment.currentPrice * investment.quantity;
  const gain = value - cost;
  const absoluteReturnPct = cost > 0 ? (gain / cost) * 100 : 0;

  const purchaseMs = parseIsoDateUtc(investment.purchaseDate);
  const refMs = parseIsoDateUtc(referenceDate);
  const elapsedDays = Math.max(0, Math.round((refMs - purchaseMs) / MS_PER_DAY));
  const elapsedYears = elapsedDays / DAYS_PER_YEAR;

  if (cost <= 0 || value <= 0) {
    return {
      cost,
      value,
      gain,
      absoluteReturnPct,
      elapsedDays,
      elapsedYears,
      cagrPct: value <= 0 && cost > 0 ? -100 : 0,
      isAnnualized: elapsedYears >= 1,
    };
  }

  // Avoid extreme annualized blow-up for holdings held less than 1 year
  if (elapsedYears < 1) {
    return {
      cost,
      value,
      gain,
      absoluteReturnPct,
      elapsedDays,
      elapsedYears,
      cagrPct: absoluteReturnPct,
      isAnnualized: false,
    };
  }

  const cagrPct = (Math.pow(value / cost, 1 / elapsedYears) - 1) * 100;
  return {
    cost,
    value,
    gain,
    absoluteReturnPct,
    elapsedDays,
    elapsedYears,
    cagrPct,
    isAnnualized: true,
  };
}

/**
 * Exact money-weighted annualized rate of return (XIRR) using Newton-Raphson with bisection fallback.
 * Cash flows: -cost on each purchaseDate, +totalCurrentValue on referenceDate.
 */
export function calculatePortfolioXirrPct(
  investments: Investment[],
  referenceDate: string = getTodayIsoDate(),
): number {
  if (investments.length === 0) return 0;

  const refMs = parseIsoDateUtc(referenceDate);
  let totalCost = 0;
  let totalValue = 0;

  const cashFlows: { amount: number; yearsFromStart: number }[] = [];
  let minPurchaseMs = refMs;

  for (const inv of investments) {
    const cost = inv.purchasePrice * inv.quantity;
    const value = inv.currentPrice * inv.quantity;
    totalCost += cost;
    totalValue += value;
    const ms = parseIsoDateUtc(inv.purchaseDate);
    if (ms < minPurchaseMs) minPurchaseMs = ms;
  }

  if (totalCost <= 0) return 0;
  if (totalValue <= 0) return -100;

  const maxElapsedYears = (refMs - minPurchaseMs) / (MS_PER_DAY * DAYS_PER_YEAR);
  // If every holding is newer than 1 year, return simple holding-period return to avoid annualized spikes
  if (maxElapsedYears < 1) {
    return ((totalValue - totalCost) / totalCost) * 100;
  }

  for (const inv of investments) {
    const cost = inv.purchasePrice * inv.quantity;
    if (cost <= 0) continue;
    const ms = parseIsoDateUtc(inv.purchaseDate);
    const t = Math.max(0, (ms - minPurchaseMs) / (MS_PER_DAY * DAYS_PER_YEAR));
    cashFlows.push({ amount: -cost, yearsFromStart: t });
  }
  cashFlows.push({
    amount: totalValue,
    yearsFromStart: (refMs - minPurchaseMs) / (MS_PER_DAY * DAYS_PER_YEAR),
  });

  const npv = (rate: number): number => {
    let sum = 0;
    for (const cf of cashFlows) {
      sum += cf.amount / Math.pow(1 + rate, cf.yearsFromStart);
    }
    return sum;
  };

  const dNpv = (rate: number): number => {
    let sum = 0;
    for (const cf of cashFlows) {
      if (cf.yearsFromStart === 0) continue;
      sum += (-cf.yearsFromStart * cf.amount) / Math.pow(1 + rate, cf.yearsFromStart + 1);
    }
    return sum;
  };

  // Newton-Raphson pass
  let rate = 0.12;
  for (let i = 0; i < 60; i++) {
    const f = npv(rate);
    const df = dNpv(rate);
    if (Math.abs(f) < 1e-7) break;
    if (Math.abs(df) < 1e-10) break;
    const next = rate - f / df;
    if (!Number.isFinite(next) || next <= -0.99 || next > 20) break;
    if (Math.abs(next - rate) < 1e-8) {
      rate = next;
      break;
    }
    rate = next;
  }

  // Fallback bisection if Newton-Raphson did not converge cleanly
  if (!Number.isFinite(rate) || Math.abs(npv(rate)) > 1e-3) {
    let low = -0.95;
    let high = 5.0;
    let fLow = npv(low);
    const fHigh = npv(high);
    if (fLow * fHigh > 0) {
      // Fallback to cost-weighted average holding period CAGR
      const avgYears = Math.max(1, getWeightedAvgYears(investments, referenceDate));
      return (Math.pow(totalValue / totalCost, 1 / avgYears) - 1) * 100;
    }
    for (let i = 0; i < 100; i++) {
      const mid = (low + high) / 2;
      const fMid = npv(mid);
      if (Math.abs(fMid) < 1e-6) {
        rate = mid;
        break;
      }
      if (fLow * fMid <= 0) {
        high = mid;
      } else {
        low = mid;
        fLow = fMid;
      }
      rate = mid;
    }
  }

  return rate * 100;
}

function getWeightedAvgYears(investments: Investment[], referenceDate: string): number {
  let weighted = 0;
  let totalCost = 0;
  const refMs = parseIsoDateUtc(referenceDate);
  for (const inv of investments) {
    const cost = inv.purchasePrice * inv.quantity;
    const years = Math.max(0, (refMs - parseIsoDateUtc(inv.purchaseDate)) / (MS_PER_DAY * DAYS_PER_YEAR));
    weighted += cost * years;
    totalCost += cost;
  }
  return totalCost > 0 ? weighted / totalCost : 0;
}

function buildHorizonRoi(
  investments: Investment[],
  currentValue: number,
  overallXirrPct: number,
  years: 1 | 3 | 5,
  referenceDate: string,
): HorizonRoi {
  if (investments.length === 0) {
    return {
      years,
      annualizedPct: 0,
      cumulativePct: 0,
      hasHistory: false,
      cohortCount: 0,
      projectedValue: 0,
    };
  }

  const refMs = parseIsoDateUtc(referenceDate);
  // Look for holdings whose age reaches at least the horizon window (with ~10% tolerance for 1Y/3Y/5Y reporting)
  const matureThreshold = years === 1 ? 0.85 : years === 3 ? 2.5 : 4.25;
  const matureHoldings = investments.filter((inv) => {
    const ageYears = Math.max(0, (refMs - parseIsoDateUtc(inv.purchaseDate)) / (MS_PER_DAY * DAYS_PER_YEAR));
    return ageYears >= matureThreshold;
  });

  // For 1Y window also count holdings held <= 1Y in cohortCount display
  const cohortForRate = matureHoldings.length > 0 ? matureHoldings : investments;
  const hasHistory = matureHoldings.length > 0;

  const annualizedPct =
    matureHoldings.length > 0
      ? calculatePortfolioXirrPct(cohortForRate, referenceDate)
      : overallXirrPct;

  const clampedRate = Math.max(-0.99, annualizedPct / 100);
  const cumulativePct = (Math.pow(1 + clampedRate, years) - 1) * 100;
  const projectedValue = currentValue * Math.pow(1 + clampedRate, years);

  return {
    years,
    annualizedPct,
    cumulativePct,
    hasHistory,
    cohortCount: matureHoldings.length,
    projectedValue,
  };
}

export function calculatePortfolioSummary(
  investments: Investment[],
  referenceDate: string = getTodayIsoDate(),
): PortfolioSummary {
  let invested = 0;
  let currentValue = 0;
  let maxHoldingYears = 0;
  const refMs = parseIsoDateUtc(referenceDate);

  for (const inv of investments) {
    invested += inv.purchasePrice * inv.quantity;
    currentValue += inv.currentPrice * inv.quantity;
    const years = Math.max(0, (refMs - parseIsoDateUtc(inv.purchaseDate)) / (MS_PER_DAY * DAYS_PER_YEAR));
    if (years > maxHoldingYears) maxHoldingYears = years;
  }

  const gain = currentValue - invested;
  const absoluteReturnPct = invested > 0 ? (gain / invested) * 100 : 0;
  const xirrPct = calculatePortfolioXirrPct(investments, referenceDate);
  const avgHoldingYears = getWeightedAvgYears(investments, referenceDate);

  return {
    count: investments.length,
    invested,
    currentValue,
    gain,
    absoluteReturnPct,
    xirrPct,
    avgHoldingYears,
    maxHoldingYears,
    roi1y: buildHorizonRoi(investments, currentValue, xirrPct, 1, referenceDate),
    roi3y: buildHorizonRoi(investments, currentValue, xirrPct, 3, referenceDate),
    roi5y: buildHorizonRoi(investments, currentValue, xirrPct, 5, referenceDate),
  };
}

export function calculateCategorySummaries(
  investments: Investment[],
  categoryOrder: InvestmentCategory[],
  referenceDate: string = getTodayIsoDate(),
): CategorySummary[] {
  const totalValue = investments.reduce((sum, inv) => sum + inv.currentPrice * inv.quantity, 0);

  return categoryOrder.map((category) => {
    const items = investments.filter((inv) => inv.category === category);
    const summary = calculatePortfolioSummary(items, referenceDate);
    return {
      ...summary,
      category,
      allocationPct: totalValue > 0 ? (summary.currentValue / totalValue) * 100 : 0,
    };
  });
}

export function sortInvestments(
  investments: Investment[],
  mode: SortMode,
  direction: SortDirection,
  referenceDate: string = getTodayIsoDate(),
): Investment[] {
  const factor = direction === 'asc' ? 1 : -1;
  return [...investments].sort((a, b) => {
    if (mode === 'manual') {
      return (a.sortOrder - b.sortOrder) * factor;
    }
    if (mode === 'name') {
      return a.name.localeCompare(b.name) * factor;
    }
    if (mode === 'purchaseDate') {
      return a.purchaseDate.localeCompare(b.purchaseDate) * factor;
    }
    if (mode === 'total') {
      const totalA = a.currentPrice * a.quantity;
      const totalB = b.currentPrice * b.quantity;
      return (totalA - totalB) * factor;
    }
    if (mode === 'gain') {
      const gainA = (a.currentPrice - a.purchasePrice) * a.quantity;
      const gainB = (b.currentPrice - b.purchasePrice) * b.quantity;
      return (gainA - gainB) * factor;
    }
    // roi
    const roiA = calculateHoldingMetrics(a, referenceDate).cagrPct;
    const roiB = calculateHoldingMetrics(b, referenceDate).cagrPct;
    return (roiA - roiB) * factor;
  });
}

/**
 * Reorders an investment within its visible list and normalizes sortOrder sequentially (0, 10, 20...)
 * while preserving the relative order of items not in the visible subset.
 */
export function reorderInvestmentsList(
  allInvestments: Investment[],
  movingId: string,
  targetId: string,
  scopedCategory?: InvestmentCategory | 'all',
): Investment[] {
  if (movingId === targetId) return allInvestments;

  const sortedAll = [...allInvestments].sort((a, b) => a.sortOrder - b.sortOrder);
  const scope =
    scopedCategory && scopedCategory !== 'all'
      ? sortedAll.filter((item) => item.category === scopedCategory)
      : sortedAll;

  const fromIdx = scope.findIndex((i) => i.id === movingId);
  const toIdx = scope.findIndex((i) => i.id === targetId);
  if (fromIdx === -1 || toIdx === -1) return allInvestments;

  const nextScope = [...scope];
  const [moved] = nextScope.splice(fromIdx, 1);
  nextScope.splice(toIdx, 0, moved);

  // Merge back into full list order by replacing the positions occupied by the scope items
  const scopeIds = new Set(scope.map((i) => i.id));
  let scopeCursor = 0;
  const merged = sortedAll.map((item) => {
    if (scopeIds.has(item.id)) {
      return nextScope[scopeCursor++];
    }
    return item;
  });

  return merged.map((item, idx) => ({
    ...item,
    sortOrder: idx * 10,
  }));
}

export function reorderCategoryList(
  order: InvestmentCategory[],
  moving: InvestmentCategory,
  target: InvestmentCategory,
): InvestmentCategory[] {
  if (moving === target) return order;
  const fromIdx = order.indexOf(moving);
  const toIdx = order.indexOf(target);
  if (fromIdx === -1 || toIdx === -1) return order;
  const next = [...order];
  const [item] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, item);
  return next;
}

export function validateInvestmentDraft(
  draft: InvestmentDraft,
  todayIso: string = getTodayIsoDate(),
): { valid: boolean; errors: InvestmentValidationErrors } {
  const errors: InvestmentValidationErrors = {};

  const trimmedName = draft.name.trim();
  if (!trimmedName) {
    errors.name = 'Enter an investment name.';
  } else if (trimmedName.length > VALIDATION_LIMITS.NAME_MAX) {
    errors.name = `Keep name under ${VALIDATION_LIMITS.NAME_MAX} characters.`;
  }

  if (!['mutual_funds', 'etf', 'stocks', 'gold_silver'].includes(draft.category)) {
    errors.category = 'Choose a valid category.';
  }

  if (!draft.purchaseDate || !VALIDATION_LIMITS.ISO_DATE_REGEX.test(draft.purchaseDate)) {
    errors.purchaseDate = 'Enter a valid purchase date (YYYY-MM-DD).';
  } else {
    const parsed = new Date(draft.purchaseDate + 'T00:00:00Z');
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== draft.purchaseDate) {
      errors.purchaseDate = 'Enter a real calendar date.';
    } else if (draft.purchaseDate > todayIso) {
      errors.purchaseDate = 'Purchase date cannot be in the future.';
    }
  }

  const buyPrice = Number(draft.purchasePrice);
  if (!draft.purchasePrice.trim() || !Number.isFinite(buyPrice) || buyPrice <= 0) {
    errors.purchasePrice = 'Purchase price must be greater than 0.';
  } else if (buyPrice > VALIDATION_LIMITS.PRICE_MAX) {
    errors.purchasePrice = 'Purchase price exceeds allowed limit.';
  }

  const curPrice = Number(draft.currentPrice);
  if (!draft.currentPrice.trim() || !Number.isFinite(curPrice) || curPrice < 0) {
    errors.currentPrice = 'Current price must be 0 or higher.';
  } else if (curPrice > VALIDATION_LIMITS.PRICE_MAX) {
    errors.currentPrice = 'Current price exceeds allowed limit.';
  }

  const qty = Number(draft.quantity);
  if (!draft.quantity.trim() || !Number.isFinite(qty) || qty <= 0) {
    errors.quantity = 'Quantity must be greater than 0.';
  } else if (qty > VALIDATION_LIMITS.QTY_MAX) {
    errors.quantity = 'Quantity exceeds allowed limit.';
  }

  if (draft.notes.length > VALIDATION_LIMITS.NOTES_MAX) {
    errors.notes = `Notes must be ${VALIDATION_LIMITS.NOTES_MAX} characters or fewer.`;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
