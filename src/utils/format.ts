import { CurrencyCode } from '../types/investment';

const CURRENCY_CONFIG: Record<CurrencyCode, { locale: string; symbol: string }> = {
  INR: { locale: 'en-IN', symbol: '₹' },
  USD: { locale: 'en-US', symbol: '$' },
  EUR: { locale: 'de-DE', symbol: '€' },
  GBP: { locale: 'en-GB', symbol: '£' },
};

export function formatCurrency(
  amount: number,
  currency: CurrencyCode = 'INR',
  options?: { compact?: boolean; decimals?: number; signed?: boolean },
): string {
  const cfg = CURRENCY_CONFIG[currency];
  const sign = options?.signed ? (amount > 0 ? '+' : amount < 0 ? '−' : '') : amount < 0 ? '−' : '';
  const absVal = Math.abs(Number.isFinite(amount) ? amount : 0);

  if (options?.compact) {
    if (currency === 'INR') {
      if (absVal >= 1e7) return `${sign}${cfg.symbol}${(absVal / 1e7).toFixed(2)}Cr`;
      if (absVal >= 1e5) return `${sign}${cfg.symbol}${(absVal / 1e5).toFixed(2)}L`;
      if (absVal >= 1e3) return `${sign}${cfg.symbol}${(absVal / 1e3).toFixed(1)}k`;
    } else {
      if (absVal >= 1e9) return `${sign}${cfg.symbol}${(absVal / 1e9).toFixed(2)}B`;
      if (absVal >= 1e6) return `${sign}${cfg.symbol}${(absVal / 1e6).toFixed(2)}M`;
      if (absVal >= 1e3) return `${sign}${cfg.symbol}${(absVal / 1e3).toFixed(1)}k`;
    }
  }

  const maxDec = options?.decimals ?? (absVal >= 1000 ? 0 : 2);
  const minDec = options?.decimals ?? (absVal >= 1000 ? 0 : 2);

  const formatted = new Intl.NumberFormat(cfg.locale, {
    minimumFractionDigits: minDec,
    maximumFractionDigits: maxDec,
  }).format(absVal);

  return `${sign}${cfg.symbol}${formatted}`;
}

export function formatUnitPrice(amount: number, currency: CurrencyCode = 'INR'): string {
  return formatCurrency(amount, currency, { decimals: 2 });
}

export function formatQuantity(qty: number): string {
  if (!Number.isFinite(qty)) return '0';
  return Number.isInteger(qty)
    ? qty.toLocaleString('en-IN')
    : qty.toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 4 });
}

export function formatPercent(value: number, signed = true): string {
  if (!Number.isFinite(value)) return '0.0%';
  const prefix = signed ? (value > 0 ? '+' : value < 0 ? '−' : '') : value < 0 ? '−' : '';
  return `${prefix}${Math.abs(value).toFixed(1)}%`;
}

export function formatDisplayDate(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatDuration(years: number): string {
  if (years < 1 / 12) {
    const days = Math.max(1, Math.round(years * 365.25));
    return `${days}d`;
  }
  if (years < 1) {
    const months = Math.max(1, Math.round(years * 12));
    return `${months}mo`;
  }
  return `${years.toFixed(1)}yr`;
}
