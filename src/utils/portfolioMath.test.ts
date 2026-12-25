import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCategorySummaries,
  calculateHoldingMetrics,
  calculatePortfolioSummary,
  calculatePortfolioXirrPct,
  reorderCategoryList,
  reorderInvestmentsList,
  sortInvestments,
  validateInvestmentDraft,
} from './portfolioMath';
import { Investment } from '../types/investment';

const REF_DATE = '2026-12-24';

function makeInv(overrides: Partial<Investment>): Investment {
  return {
    id: 'inv-1',
    ownerId: 'u1',
    name: 'Test Holding',
    category: 'stocks',
    purchaseDate: '2023-12-24',
    purchasePrice: 100,
    currentPrice: 133.1,
    quantity: 10,
    sortOrder: 0,
    ...overrides,
  };
}

test('calculateHoldingMetrics computes cost, value, gain, and exact 3yr CAGR', () => {
  const m = calculateHoldingMetrics(makeInv({}), REF_DATE);
  assert.equal(Math.round(m.cost), 1000);
  assert.equal(Math.round(m.value), 1331);
  assert.equal(Math.round(m.gain), 331);
  assert.equal(m.isAnnualized, true);
  assert.ok(Math.abs(m.cagrPct - 10) < 0.05, `Expected ~10% CAGR, got ${m.cagrPct}`);
});

test('calculateHoldingMetrics avoids annualizing holdings under 1 year', () => {
  const m = calculateHoldingMetrics(
    makeInv({ purchaseDate: '2026-09-24', purchasePrice: 100, currentPrice: 110, quantity: 5 }),
    REF_DATE,
  );
  assert.equal(m.isAnnualized, false);
  assert.ok(Math.abs(m.cagrPct - 10) < 0.01);
  assert.ok(Math.abs(m.absoluteReturnPct - 10) < 0.01);
});

test('calculatePortfolioXirrPct accurately solves multi-date cash flows', () => {
  const holdings: Investment[] = [
    makeInv({ id: 'a', purchaseDate: '2021-12-24', purchasePrice: 100, currentPrice: 161.051, quantity: 10 }), // ~10% over 5yr
    makeInv({ id: 'b', purchaseDate: '2025-12-24', purchasePrice: 100, currentPrice: 110, quantity: 10 }), // ~10% over 1yr
  ];
  const xirr = calculatePortfolioXirrPct(holdings, REF_DATE);
  assert.ok(Math.abs(xirr - 10) < 0.15, `Expected ~10% XIRR, got ${xirr}`);
});

test('calculatePortfolioSummary and category summaries return 1yr, 3yr, 5yr ROI and allocations', () => {
  const holdings: Investment[] = [
    makeInv({ id: 'mf1', category: 'mutual_funds', purchaseDate: '2021-12-24', purchasePrice: 100, currentPrice: 180, quantity: 10 }),
    makeInv({ id: 'etf1', category: 'etf', purchaseDate: '2023-12-24', purchasePrice: 100, currentPrice: 140, quantity: 10 }),
    makeInv({ id: 'st1', category: 'stocks', purchaseDate: '2025-12-24', purchasePrice: 100, currentPrice: 120, quantity: 10 }),
    makeInv({ id: 'gs1', category: 'gold_silver', purchaseDate: '2022-12-24', purchasePrice: 100, currentPrice: 160, quantity: 10 }),
  ];

  const summary = calculatePortfolioSummary(holdings, REF_DATE);
  assert.equal(summary.count, 4);
  assert.equal(summary.invested, 4000);
  assert.equal(summary.currentValue, 6000);
  assert.equal(summary.gain, 2000);
  assert.equal(summary.roi5y.hasHistory, true);
  assert.equal(summary.roi3y.hasHistory, true);
  assert.equal(summary.roi1y.hasHistory, true);

  const cats = calculateCategorySummaries(holdings, ['mutual_funds', 'etf', 'stocks', 'gold_silver'], REF_DATE);
  assert.equal(cats.length, 4);
  const allocSum = cats.reduce((acc, c) => acc + c.allocationPct, 0);
  assert.ok(Math.abs(allocSum - 100) < 0.01);
  assert.equal(cats[0].category, 'mutual_funds');
  assert.equal(cats[0].roi5y.hasHistory, true);
  assert.equal(cats[2].category, 'stocks');
  assert.equal(cats[2].roi5y.hasHistory, false);
});

test('manual reordering preserves un-scoped items and normalizes sortOrder', () => {
  const holdings: Investment[] = [
    makeInv({ id: 's1', category: 'stocks', sortOrder: 0 }),
    makeInv({ id: 'm1', category: 'mutual_funds', sortOrder: 10 }),
    makeInv({ id: 's2', category: 'stocks', sortOrder: 20 }),
    makeInv({ id: 's3', category: 'stocks', sortOrder: 30 }),
  ];

  const reordered = reorderInvestmentsList(holdings, 's3', 's1', 'stocks');
  const sortedStocks = sortInvestments(
    reordered.filter((i) => i.category === 'stocks'),
    'manual',
    'asc',
    REF_DATE,
  );
  assert.deepEqual(sortedStocks.map((i) => i.id), ['s3', 's1', 's2']);
  assert.equal(reordered.find((i) => i.id === 'm1')?.sortOrder, 10);
});

test('reorderCategoryList moves target category cleanly', () => {
  const result = reorderCategoryList(
    ['mutual_funds', 'etf', 'stocks', 'gold_silver'],
    'gold_silver',
    'etf',
  );
  assert.deepEqual(result, ['mutual_funds', 'gold_silver', 'etf', 'stocks']);
});

test('validateInvestmentDraft catches empty, invalid, and future date inputs', () => {
  const invalid = validateInvestmentDraft(
    {
      name: '  ',
      category: 'stocks',
      purchaseDate: '2029-01-01',
      purchasePrice: '-10',
      currentPrice: '',
      quantity: '0',
      notes: '',
    },
    REF_DATE,
  );
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.name);
  assert.ok(invalid.errors.purchaseDate);
  assert.ok(invalid.errors.purchasePrice);
  assert.ok(invalid.errors.currentPrice);
  assert.ok(invalid.errors.quantity);

  const valid = validateInvestmentDraft(
    {
      name: 'Nifty 50 ETF',
      category: 'etf',
      purchaseDate: '2024-05-10',
      purchasePrice: '215.5',
      currentPrice: '262.8',
      quantity: '45',
      notes: 'Long-term core holding',
    },
    REF_DATE,
  );
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});
