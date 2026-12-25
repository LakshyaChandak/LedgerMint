import React from 'react';
import type { User } from 'firebase/auth';
import { ArrowDown, ArrowUp, Download, LogIn, LogOut, Database, RotateCcw } from 'lucide-react';
import {
  CATEGORY_META,
  CurrencyCode,
  Investment,
  InvestmentCategory,
} from '../types/investment';
import { PWAInstallButton } from './PWAInstallButton';

interface AccountViewProps {
  user: User | null;
  authError: string | null;
  investments: Investment[];
  currency: CurrencyCode;
  categoryOrder: InvestmentCategory[];
  localUnsyncedCount: number;
  busyAction: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onChangeCurrency: (currency: CurrencyCode) => void;
  onReorderCategory: (moving: InvestmentCategory, target: InvestmentCategory) => void;
  onExportCsv: () => void;
  onLoadSamplePortfolio: () => void;
  onImportLocalToCloud: () => void;
  onResetLocalDemo: () => void;
}

const CURRENCIES: { code: CurrencyCode; label: string }[] = [
  { code: 'INR', label: 'INR (₹)' },
  { code: 'USD', label: 'USD ($)' },
  { code: 'EUR', label: 'EUR (€)' },
  { code: 'GBP', label: 'GBP (£)' },
];

export const AccountView: React.FC<AccountViewProps> = ({
  user,
  authError,
  investments,
  currency,
  categoryOrder,
  localUnsyncedCount,
  busyAction,
  onSignIn,
  onSignOut,
  onChangeCurrency,
  onReorderCategory,
  onExportCsv,
  onLoadSamplePortfolio,
  onImportLocalToCloud,
  onResetLocalDemo,
}) => {
  return (
    <div className="space-y-6 max-w-3xl">
      {/* Cloud Sync & Sign-In */}
      <section className="rounded-2xl border border-[#E2E6EC] bg-white p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[#0F172A]">Account &amp; Cloud Sync</h2>
          <p className="mt-1 text-sm text-[#526072]">
            {user
              ? 'Your investments are saved securely to your private cloud ledger.'
              : 'You are currently viewing local preview data on this device. Sign in with Google to sync across Android and desktop.'}
          </p>
        </div>

        {authError && (
          <div role="alert" className="rounded-lg bg-[#FEECEC] px-3.5 py-2.5 text-sm text-[#B91C1C]">
            {authError}
          </div>
        )}

        {user ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-[#E2E6EC]">
            <div>
              <div className="text-sm font-semibold text-[#0F172A]">
                {user.displayName || 'Google Account'}
              </div>
              <div className="text-xs text-[#687689]">{user.email}</div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-lg border border-[#CBD2DC] bg-white text-sm font-medium text-[#0F172A] hover:bg-[#F0F2F5] transition-colors whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        ) : (
          <div className="pt-2">
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-[#0F6B4E] text-white text-sm font-medium hover:bg-[#0B553E] transition-colors whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>Sign in with Google</span>
            </button>
          </div>
        )}

        {user && localUnsyncedCount > 0 && (
          <div className="pt-3 border-t border-[#E2E6EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-[#526072]">
              Found {localUnsyncedCount} local preview {localUnsyncedCount === 1 ? 'entry' : 'entries'} on this device.
            </p>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={onImportLocalToCloud}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 rounded-lg bg-[#0F172A] text-white text-xs font-medium hover:bg-[#1E293B] disabled:opacity-60 whitespace-nowrap"
            >
              <Database className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{busyAction === 'import' ? 'Importing...' : 'Import to Cloud'}</span>
            </button>
          </div>
        )}
      </section>

      {/* Currency & Manual Category Order */}
      <section className="rounded-2xl border border-[#E2E6EC] bg-white p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-[#0F172A]">Display Preferences</h2>
          <p className="mt-1 text-sm text-[#526072]">Choose your currency and default category order.</p>
        </div>

        <div>
          <label className="block text-sm font-medium text-[#0F172A] mb-2">Currency</label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {CURRENCIES.map((c) => (
              <button
                key={c.code}
                type="button"
                onClick={() => onChangeCurrency(c.code)}
                className={`min-h-[44px] px-3 py-2 rounded-lg border text-sm font-medium transition-colors whitespace-nowrap ${
                  currency === c.code
                    ? 'border-[#0F6B4E] bg-[#E7F3EE] text-[#0F6B4E]'
                    : 'border-[#E2E6EC] bg-white text-[#0F172A] hover:bg-[#F6F7F9]'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-2 border-t border-[#E2E6EC]">
          <div className="text-sm font-medium text-[#0F172A] mb-2">Manual Category Order</div>
          <div className="divide-y divide-[#E2E6EC] rounded-xl border border-[#E2E6EC]">
            {categoryOrder.map((cat, idx) => (
              <div key={cat} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: CATEGORY_META[cat].color }}
                    aria-hidden="true"
                  />
                  <span className="text-sm font-medium text-[#0F172A]">{CATEGORY_META[cat].label}</span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => idx > 0 && onReorderCategory(cat, categoryOrder[idx - 1])}
                    aria-label={`Move ${CATEGORY_META[cat].label} up`}
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-md text-[#526072] hover:bg-[#F0F2F5] disabled:opacity-30"
                  >
                    <ArrowUp className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === categoryOrder.length - 1}
                    onClick={() =>
                      idx < categoryOrder.length - 1 &&
                      onReorderCategory(cat, categoryOrder[idx + 1])
                    }
                    aria-label={`Move ${CATEGORY_META[cat].label} down`}
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-md text-[#526072] hover:bg-[#F0F2F5] disabled:opacity-30"
                  >
                    <ArrowDown className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Install & Data Tools */}
      <section className="rounded-2xl border border-[#E2E6EC] bg-white p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-semibold text-[#0F172A]">Android App &amp; Data</h2>
        <div className="flex flex-wrap gap-3">
          <PWAInstallButton variant="full" />
          <button
            type="button"
            disabled={investments.length === 0}
            onClick={onExportCsv}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg border border-[#CBD2DC] bg-white text-sm font-medium text-[#0F172A] hover:bg-[#F0F2F5] disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Export CSV</span>
          </button>

          {user ? (
            investments.length === 0 && (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={onLoadSamplePortfolio}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg border border-[#CBD2DC] bg-white text-sm font-medium text-[#0F172A] hover:bg-[#F0F2F5] disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <Database className="w-4 h-4" aria-hidden="true" />
                <span>{busyAction === 'seed' ? 'Loading...' : 'Load Sample Portfolio'}</span>
              </button>
            )
          ) : (
            <button
              type="button"
              onClick={onResetLocalDemo}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg border border-[#CBD2DC] bg-white text-sm font-medium text-[#0F172A] hover:bg-[#F0F2F5] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Reset Sample Data</span>
            </button>
          )}
        </div>
      </section>
    </div>
  );
};
