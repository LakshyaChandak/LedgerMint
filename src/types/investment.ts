export type InvestmentCategory = 'mutual_funds' | 'etf' | 'stocks' | 'gold_silver';

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';

export type SortMode = 'manual' | 'purchaseDate' | 'total' | 'roi' | 'name' | 'gain';

export type SortDirection = 'asc' | 'desc';

export type RoiDisplayMode = 'annualized' | 'cumulative';

export type NavTab = 'portfolio' | 'holdings' | 'returns' | 'account';

export interface Investment {
  id: string;
  ownerId: string;
  name: string;
  category: InvestmentCategory;
  purchaseDate: string; // YYYY-MM-DD
  purchasePrice: number;
  currentPrice: number;
  quantity: number;
  sortOrder: number;
  notes?: string;
}

export interface InvestmentDraft {
  name: string;
  category: InvestmentCategory;
  purchaseDate: string;
  purchasePrice: string;
  currentPrice: string;
  quantity: string;
  notes: string;
}

export interface InvestmentValidationErrors {
  name?: string;
  category?: string;
  purchaseDate?: string;
  purchasePrice?: string;
  currentPrice?: string;
  quantity?: string;
  notes?: string;
}

export interface CategoryMeta {
  id: InvestmentCategory;
  label: string;
  shortLabel: string;
  color: string;
  tintBg: string;
  description: string;
}

export const DEFAULT_CATEGORY_ORDER: InvestmentCategory[] = [
  'mutual_funds',
  'etf',
  'stocks',
  'gold_silver',
];

export const CATEGORY_META: Record<InvestmentCategory, CategoryMeta> = {
  mutual_funds: {
    id: 'mutual_funds',
    label: 'Mutual Funds',
    shortLabel: 'Mutual Funds',
    color: '#0F6B4E',
    tintBg: '#E7F3EE',
    description: 'Equity, flexi-cap, index, and debt funds',
  },
  etf: {
    id: 'etf',
    label: 'ETFs',
    shortLabel: 'ETFs',
    color: '#2563EB',
    tintBg: '#EBF2FE',
    description: 'Exchange-traded index and sector funds',
  },
  stocks: {
    id: 'stocks',
    label: 'Stocks',
    shortLabel: 'Stocks',
    color: '#334155',
    tintBg: '#EEF1F5',
    description: 'Direct equity shares and blue-chip holdings',
  },
  gold_silver: {
    id: 'gold_silver',
    label: 'Gold & Silver',
    shortLabel: 'Gold & Silver',
    color: '#B45309',
    tintBg: '#FDF3E7',
    description: 'Sovereign gold bonds, bullion ETFs, and physical metals',
  },
};

export interface HoldingMetrics {
  cost: number;
  value: number;
  gain: number;
  absoluteReturnPct: number;
  elapsedDays: number;
  elapsedYears: number;
  cagrPct: number; // Annualized % p.a. (equals absolute return if held < 1 year)
  isAnnualized: boolean;
}

export interface HorizonRoi {
  years: 1 | 3 | 5;
  annualizedPct: number; // Annualized rate % p.a.
  cumulativePct: number; // Compounded total % over horizon
  hasHistory: boolean; // True if at least one holding spans >= horizon (or >= 0.85 * horizon for 1y/3y/5y)
  cohortCount: number; // Number of holdings purchased within or covering this horizon
  projectedValue: number; // Value after compounding at this rate for `years`
}

export interface PortfolioSummary {
  count: number;
  invested: number;
  currentValue: number;
  gain: number;
  absoluteReturnPct: number;
  xirrPct: number; // Money-weighted annualized return across all holdings
  avgHoldingYears: number;
  maxHoldingYears: number;
  roi1y: HorizonRoi;
  roi3y: HorizonRoi;
  roi5y: HorizonRoi;
}

export interface CategorySummary extends PortfolioSummary {
  category: InvestmentCategory;
  allocationPct: number;
}

// Validation constants synchronized with firebase-blueprint.json & firestore.rules
export const VALIDATION_LIMITS = {
  NAME_MAX: 80,
  NOTES_MAX: 200,
  PRICE_MAX: 1_000_000_000,
  QTY_MAX: 1_000_000_000,
  SORT_ORDER_MAX: 100_000,
  ISO_DATE_REGEX: /^\d{4}-\d{2}-\d{2}$/,
  ID_REGEX: /^[a-zA-Z0-9_-]+$/,
} as const;
