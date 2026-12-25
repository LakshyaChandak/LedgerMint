import React, { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import {
  CATEGORY_META,
  CurrencyCode,
  DEFAULT_CATEGORY_ORDER,
  Investment,
  InvestmentCategory,
  InvestmentDraft,
  InvestmentValidationErrors,
} from '../types/investment';
import { formatCurrency, formatPercent } from '../utils/format';
import { getTodayIsoDate, validateInvestmentDraft } from '../utils/portfolioMath';

interface InvestmentModalProps {
  open: boolean;
  editing: Investment | null;
  defaultCategory?: InvestmentCategory;
  currency: CurrencyCode;
  onClose: () => void;
  onSave: (draft: InvestmentDraft, existingId?: string) => Promise<void> | void;
  onDelete?: (id: string) => Promise<void> | void;
}

export const InvestmentModal: React.FC<InvestmentModalProps> = ({
  open,
  editing,
  defaultCategory = 'mutual_funds',
  currency,
  onClose,
  onSave,
  onDelete,
}) => {
  const [draft, setDraft] = useState<InvestmentDraft>({
    name: '',
    category: defaultCategory,
    purchaseDate: getTodayIsoDate(),
    purchasePrice: '',
    currentPrice: '',
    quantity: '',
    notes: '',
  });
  const [errors, setErrors] = useState<InvestmentValidationErrors>({});
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setConfirmDelete(false);
    if (editing) {
      setDraft({
        name: editing.name,
        category: editing.category,
        purchaseDate: editing.purchaseDate,
        purchasePrice: String(editing.purchasePrice),
        currentPrice: String(editing.currentPrice),
        quantity: String(editing.quantity),
        notes: editing.notes ?? '',
      });
    } else {
      setDraft({
        name: '',
        category: defaultCategory,
        purchaseDate: getTodayIsoDate(),
        purchasePrice: '',
        currentPrice: '',
        quantity: '',
        notes: '',
      });
    }
  }, [open, editing, defaultCategory]);

  if (!open) return null;

  const buyP = Number(draft.purchasePrice);
  const curP = Number(draft.currentPrice);
  const qty = Number(draft.quantity);
  const previewValid =
    Number.isFinite(buyP) && buyP > 0 && Number.isFinite(curP) && curP >= 0 && Number.isFinite(qty) && qty > 0;
  const previewCost = previewValid ? buyP * qty : 0;
  const previewTotal = previewValid ? curP * qty : 0;
  const previewGain = previewTotal - previewCost;
  const previewPct = previewCost > 0 ? (previewGain / previewCost) * 100 : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = validateInvestmentDraft(draft);
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }
    setSaving(true);
    try {
      await onSave(draft, editing?.id);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editing || !onDelete) return;
    setSaving(true);
    try {
      await onDelete(editing.id);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const updateField = <K extends keyof InvestmentDraft>(key: K, value: InvestmentDraft[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40"
      role="dialog"
      aria-modal="true"
      aria-labelledby="investment-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white border border-[#E2E6EC] p-5 sm:p-6 pb-safe">
        <div className="w-10 h-1 rounded-full bg-[#CBD2DC] mx-auto mb-3 sm:hidden" aria-hidden="true" />
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E2E6EC]">
          <h2 id="investment-modal-title" className="text-lg font-semibold text-[#0F172A]">
            {editing ? 'Edit Investment' : 'Add Investment'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close form"
            className="min-w-[44px] min-h-[44px] -m-2 flex items-center justify-center rounded-lg text-[#526072] hover:bg-[#F0F2F5]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
          <div>
            <label htmlFor="inv-name" className="block text-sm font-medium text-[#0F172A] mb-1.5">
              Investment Name
            </label>
            <input
              id="inv-name"
              type="text"
              maxLength={80}
              value={draft.name}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="e.g., Nifty 50 Index Fund, TCS, Sovereign Gold Bond"
              className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#CBD2DC] bg-white text-sm text-[#0F172A] placeholder:text-[#687689]"
            />
            {errors.name && <p className="mt-1 text-xs text-[#B91C1C]">{errors.name}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="inv-category" className="block text-sm font-medium text-[#0F172A] mb-1.5">
                Category
              </label>
              <select
                id="inv-category"
                value={draft.category}
                onChange={(e) => updateField('category', e.target.value as InvestmentCategory)}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#CBD2DC] bg-white text-sm text-[#0F172A]"
              >
                {DEFAULT_CATEGORY_ORDER.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_META[cat].label}
                  </option>
                ))}
              </select>
              {errors.category && <p className="mt-1 text-xs text-[#B91C1C]">{errors.category}</p>}
            </div>

            <div>
              <label htmlFor="inv-date" className="block text-sm font-medium text-[#0F172A] mb-1.5">
                Date of Purchase
              </label>
              <input
                id="inv-date"
                type="date"
                max={getTodayIsoDate()}
                value={draft.purchaseDate}
                onChange={(e) => updateField('purchaseDate', e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#CBD2DC] bg-white text-sm font-mono text-[#0F172A]"
              />
              {errors.purchaseDate && <p className="mt-1 text-xs text-[#B91C1C]">{errors.purchaseDate}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="inv-buy" className="block text-sm font-medium text-[#0F172A] mb-1.5">
                Price of Purchase
              </label>
              <input
                id="inv-buy"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={draft.purchasePrice}
                onChange={(e) => updateField('purchasePrice', e.target.value)}
                placeholder="0.00"
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#CBD2DC] bg-white text-sm font-mono tabular-nums text-[#0F172A]"
              />
              {errors.purchasePrice && <p className="mt-1 text-xs text-[#B91C1C]">{errors.purchasePrice}</p>}
            </div>

            <div>
              <label htmlFor="inv-current" className="block text-sm font-medium text-[#0F172A] mb-1.5">
                Current Price
              </label>
              <input
                id="inv-current"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={draft.currentPrice}
                onChange={(e) => updateField('currentPrice', e.target.value)}
                placeholder="0.00"
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#CBD2DC] bg-white text-sm font-mono tabular-nums text-[#0F172A]"
              />
              {errors.currentPrice && <p className="mt-1 text-xs text-[#B91C1C]">{errors.currentPrice}</p>}
            </div>

            <div>
              <label htmlFor="inv-qty" className="block text-sm font-medium text-[#0F172A] mb-1.5">
                Quantity
              </label>
              <input
                id="inv-qty"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={draft.quantity}
                onChange={(e) => updateField('quantity', e.target.value)}
                placeholder="1"
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#CBD2DC] bg-white text-sm font-mono tabular-nums text-[#0F172A]"
              />
              {errors.quantity && <p className="mt-1 text-xs text-[#B91C1C]">{errors.quantity}</p>}
            </div>
          </div>

          <div>
            <label htmlFor="inv-notes" className="block text-sm font-medium text-[#0F172A] mb-1.5">
              Notes (optional)
            </label>
            <input
              id="inv-notes"
              type="text"
              maxLength={200}
              value={draft.notes}
              onChange={(e) => updateField('notes', e.target.value)}
              placeholder="Broker, folio, or goal"
              className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#CBD2DC] bg-white text-sm text-[#0F172A] placeholder:text-[#687689]"
            />
            {errors.notes && <p className="mt-1 text-xs text-[#B91C1C]">{errors.notes}</p>}
          </div>

          {previewValid && (
            <div className="rounded-xl bg-[#F6F7F9] border border-[#E2E6EC] p-3.5 grid grid-cols-3 gap-2 text-xs">
              <div>
                <div className="text-[#687689]">Invested</div>
                <div className="mt-0.5 font-mono font-medium text-[#0F172A] tabular-nums">
                  {formatCurrency(previewCost, currency)}
                </div>
              </div>
              <div>
                <div className="text-[#687689]">Total Value</div>
                <div className="mt-0.5 font-mono font-medium text-[#0F172A] tabular-nums">
                  {formatCurrency(previewTotal, currency)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[#687689]">Gain / Loss</div>
                <div
                  className={`mt-0.5 font-mono font-medium tabular-nums ${
                    previewGain >= 0 ? 'text-[#0F6B4E]' : 'text-[#B91C1C]'
                  }`}
                >
                  {formatPercent(previewPct)}
                </div>
              </div>
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            {editing && onDelete ? (
              confirmDelete ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleDelete}
                    className="min-h-[44px] px-3.5 py-2 rounded-lg bg-[#B91C1C] text-white text-sm font-medium hover:bg-[#991B1B] transition-colors whitespace-nowrap"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setConfirmDelete(false)}
                    className="min-h-[44px] px-3 py-2 rounded-lg border border-[#CBD2DC] text-sm font-medium text-[#0F172A] hover:bg-[#F0F2F5] whitespace-nowrap"
                  >
                    Keep
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-lg text-sm font-medium text-[#B91C1C] hover:bg-[#FEECEC] transition-colors whitespace-nowrap"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  <span>Delete</span>
                </button>
              )
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2.5 ml-auto">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-[#CBD2DC] bg-white text-sm font-medium text-[#0F172A] hover:bg-[#F0F2F5] transition-colors whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] px-5 py-2 rounded-lg bg-[#0F6B4E] text-white text-sm font-medium hover:bg-[#0B553E] disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Investment'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
