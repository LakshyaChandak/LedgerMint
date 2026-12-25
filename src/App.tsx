import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Layers,
  LayoutGrid,
  Plus,
  UserCircle,
} from 'lucide-react';
import {
  CATEGORY_META,
  CurrencyCode,
  DEFAULT_CATEGORY_ORDER,
  Investment,
  InvestmentCategory,
  InvestmentDraft,
  NavTab,
  RoiDisplayMode,
} from './types/investment';
import { SAMPLE_INVESTMENTS } from './data/sampleInvestments';
import {
  calculateCategorySummaries,
  calculateHoldingMetrics,
  calculatePortfolioSummary,
  reorderCategoryList,
  reorderInvestmentsList,
} from './utils/portfolioMath';
import {
  createUserInvestment,
  deleteUserInvestment,
  loadUserPreferences,
  persistManualSortOrders,
  saveUserPreferences,
  seedSamplePortfolioToFirestore,
  subscribeToUserInvestments,
  updateUserInvestment,
} from './firebase/investments';
import { ErrorBoundary, useFirebaseAuth } from './components/AuthAndBoundary';
import { PortfolioView } from './components/PortfolioView';
import { HoldingsView } from './components/HoldingsView';
import { ReturnsView } from './components/ReturnsView';
import { AccountView } from './components/AccountView';
import { InvestmentModal } from './components/InvestmentModal';
import { OfflineBanner, PWAInstallButton } from './components/PWAInstallButton';

const LOCAL_STORAGE_KEY = 'ledgermint_local_investments_v1';
const LOCAL_PREFS_KEY = 'ledgermint_local_prefs_v1';

function loadLocalInvestments(): Investment[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return SAMPLE_INVESTMENTS.map((i) => ({ ...i, ownerId: 'local' }));
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return SAMPLE_INVESTMENTS.map((i) => ({ ...i, ownerId: 'local' }));
    return parsed as Investment[];
  } catch {
    return SAMPLE_INVESTMENTS.map((i) => ({ ...i, ownerId: 'local' }));
  }
}

function loadLocalPrefs(): { currency: CurrencyCode; categoryOrder: InvestmentCategory[] } {
  try {
    const raw = localStorage.getItem(LOCAL_PREFS_KEY);
    if (!raw) return { currency: 'INR', categoryOrder: DEFAULT_CATEGORY_ORDER };
    const parsed = JSON.parse(raw);
    const currency: CurrencyCode = ['INR', 'USD', 'EUR', 'GBP'].includes(parsed.currency)
      ? parsed.currency
      : 'INR';
    const orderRaw = Array.isArray(parsed.categoryOrder) ? parsed.categoryOrder : DEFAULT_CATEGORY_ORDER;
    const validOrder = orderRaw.filter((c: unknown): c is InvestmentCategory =>
      ['mutual_funds', 'etf', 'stocks', 'gold_silver'].includes(String(c)),
    );
    const categoryOrder = Array.from(new Set([...validOrder, ...DEFAULT_CATEGORY_ORDER])).slice(0, 4);
    return { currency, categoryOrder };
  } catch {
    return { currency: 'INR', categoryOrder: DEFAULT_CATEGORY_ORDER };
  }
}

function generateId(): string {
  return `inv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'portfolio', label: 'Portfolio', icon: LayoutGrid },
  { id: 'holdings', label: 'Holdings', icon: Layers },
  { id: 'returns', label: 'Returns', icon: BarChart3 },
  { id: 'account', label: 'Account', icon: UserCircle },
];

function LedgerMintApp() {
  const { user, authReady, authError, signInWithGoogle, logout } = useFirebaseAuth();

  const [tab, setTab] = useState<NavTab>('portfolio');
  const [selectedCategory, setSelectedCategory] = useState<InvestmentCategory | 'all'>('all');
  const [roiMode, setRoiMode] = useState<RoiDisplayMode>('annualized');

  const [localInvestments, setLocalInvestments] = useState<Investment[]>(() => loadLocalInvestments());
  const [cloudInvestments, setCloudInvestments] = useState<Investment[]>([]);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const initialPrefs = useMemo(() => loadLocalPrefs(), []);
  const [currency, setCurrency] = useState<CurrencyCode>(initialPrefs.currency);
  const [categoryOrder, setCategoryOrder] = useState<InvestmentCategory[]>(initialPrefs.categoryOrder);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Investment | null>(null);
  const [defaultModalCategory, setDefaultModalCategory] = useState<InvestmentCategory>('mutual_funds');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  // Persist local preview data & preferences
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(localInvestments));
    } catch {
      // Ignore storage quota errors
    }
  }, [localInvestments]);

  useEffect(() => {
    if (!user) {
      try {
        localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify({ currency, categoryOrder }));
      } catch {
        // Ignore storage errors
      }
    }
  }, [currency, categoryOrder, user]);

  // Subscribe to Cloud Firestore when authenticated
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) {
      setCloudInvestments([]);
      setCloudLoading(false);
      setSyncError(null);
      return;
    }

    setCloudLoading(true);
    setSyncError(null);

    const unsubscribe = subscribeToUserInvestments(
      uid,
      (items) => {
        setCloudInvestments(items);
        setCloudLoading(false);
      },
      () => {
        setSyncError('Unable to sync your cloud portfolio right now. Please verify permissions.');
        setCloudLoading(false);
      },
    );

    void loadUserPreferences(uid)
      .then((prefs) => {
        if (prefs) {
          setCurrency(prefs.currency);
          setCategoryOrder(prefs.categoryOrder);
        }
      })
      .catch(() => {
        // Fallback silently to local prefs if doc does not exist yet
      });

    return unsubscribe;
  }, [authReady, uid]);

  const activeInvestments = user ? cloudInvestments : localInvestments;

  const portfolioSummary = useMemo(
    () => calculatePortfolioSummary(activeInvestments),
    [activeInvestments],
  );

  const categorySummaries = useMemo(
    () => calculateCategorySummaries(activeInvestments, categoryOrder),
    [activeInvestments, categoryOrder],
  );

  const openAddModal = (category?: InvestmentCategory) => {
    setEditing(null);
    setDefaultModalCategory(category ?? (selectedCategory === 'all' ? 'mutual_funds' : selectedCategory));
    setModalOpen(true);
  };

  const openEditModal = (inv: Investment) => {
    setEditing(inv);
    setModalOpen(true);
  };

  const handleSaveInvestment = async (draft: InvestmentDraft, existingId?: string) => {
    const cleanData = {
      name: draft.name.trim(),
      category: draft.category,
      purchaseDate: draft.purchaseDate,
      purchasePrice: Number(draft.purchasePrice),
      currentPrice: Number(draft.currentPrice),
      quantity: Number(draft.quantity),
      notes: draft.notes.trim() || undefined,
    };

    if (user) {
      try {
        if (existingId) {
          await updateUserInvestment(user.uid, existingId, cleanData);
          showToast('Investment updated');
        } else {
          const maxOrder = activeInvestments.reduce((m, i) => Math.max(m, i.sortOrder), -10);
          await createUserInvestment(user.uid, {
            id: generateId(),
            ...cleanData,
            sortOrder: maxOrder + 10,
          });
          showToast('Investment added');
        }
      } catch {
        setSyncError('Could not save investment to cloud. Please try again.');
      }
      return;
    }

    if (existingId) {
      setLocalInvestments((prev) =>
        prev.map((item) => (item.id === existingId ? { ...item, ...cleanData } : item)),
      );
      showToast('Investment updated');
    } else {
      const maxOrder = localInvestments.reduce((m, i) => Math.max(m, i.sortOrder), -10);
      setLocalInvestments((prev) => [
        ...prev,
        {
          id: generateId(),
          ownerId: 'local',
          ...cleanData,
          sortOrder: maxOrder + 10,
        },
      ]);
      showToast('Investment added');
    }
  };

  const handleDeleteInvestment = async (id: string) => {
    if (user) {
      try {
        await deleteUserInvestment(user.uid, id);
        showToast('Investment deleted');
      } catch {
        setSyncError('Could not delete investment. Please try again.');
      }
      return;
    }
    setLocalInvestments((prev) => prev.filter((item) => item.id !== id));
    showToast('Investment deleted');
  };

  const handleQuickPriceUpdate = async (id: string, nextPrice: number) => {
    if (user) {
      try {
        await updateUserInvestment(user.uid, id, { currentPrice: nextPrice });
        showToast('Current price updated');
      } catch {
        setSyncError('Could not update price.');
      }
      return;
    }
    setLocalInvestments((prev) =>
      prev.map((item) => (item.id === id ? { ...item, currentPrice: nextPrice } : item)),
    );
    showToast('Current price updated');
  };

  const handleReorderInvestments = (
    movingId: string,
    targetId: string,
    scope: InvestmentCategory | 'all',
  ) => {
    const nextList = reorderInvestmentsList(activeInvestments, movingId, targetId, scope);
    if (user) {
      const changed = nextList
        .filter((nextItem) => {
          const prev = activeInvestments.find((p) => p.id === nextItem.id);
          return prev && prev.sortOrder !== nextItem.sortOrder;
        })
        .map((i) => ({ id: i.id, sortOrder: i.sortOrder }));

      setCloudInvestments(nextList);
      void persistManualSortOrders(user.uid, changed).catch(() => {
        setSyncError('Could not save manual order.');
      });
    } else {
      setLocalInvestments(nextList);
    }
  };

  const handleReorderCategory = (moving: InvestmentCategory, target: InvestmentCategory) => {
    const nextOrder = reorderCategoryList(categoryOrder, moving, target);
    setCategoryOrder(nextOrder);
    if (user) {
      void saveUserPreferences(user.uid, { currency, categoryOrder: nextOrder }).catch(() => {
        setSyncError('Could not save category order.');
      });
    }
  };

  const handleChangeCurrency = (nextCurrency: CurrencyCode) => {
    setCurrency(nextCurrency);
    if (user) {
      void saveUserPreferences(user.uid, { currency: nextCurrency, categoryOrder }).catch(() => {
        setSyncError('Could not save currency preference.');
      });
    }
  };

  const handleLoadSamplePortfolio = async () => {
    if (!user) return;
    setBusyAction('seed');
    try {
      await seedSamplePortfolioToFirestore(user.uid, SAMPLE_INVESTMENTS);
      showToast('Sample portfolio loaded');
    } catch {
      setSyncError('Could not load sample portfolio.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleImportLocalToCloud = async () => {
    if (!user) return;
    setBusyAction('import');
    try {
      const batchItems = localInvestments.slice(0, 10).map((i, idx) => ({
        id: `imp-${Date.now().toString(36)}-${idx}`,
        name: i.name,
        category: i.category,
        purchaseDate: i.purchaseDate,
        purchasePrice: i.purchasePrice,
        currentPrice: i.currentPrice,
        quantity: i.quantity,
        sortOrder: idx * 10,
        notes: i.notes,
      }));
      await seedSamplePortfolioToFirestore(user.uid, batchItems);
      showToast('Imported local holdings to cloud');
    } catch {
      setSyncError('Could not import local holdings.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Name',
      'Category',
      'Date of Purchase',
      'Purchase Price',
      'Current Price',
      'Quantity',
      'Invested Cost',
      'Total Value',
      'Gain / Loss',
      'ROI (%)',
      'Notes',
    ];
    const rows = activeInvestments.map((inv) => {
      const m = calculateHoldingMetrics(inv);
      const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;
      return [
        escape(inv.name),
        escape(CATEGORY_META[inv.category].label),
        inv.purchaseDate,
        inv.purchasePrice.toFixed(2),
        inv.currentPrice.toFixed(2),
        String(inv.quantity),
        m.cost.toFixed(2),
        m.value.toFixed(2),
        m.gain.toFixed(2),
        m.cagrPct.toFixed(2),
        escape(inv.notes ?? ''),
      ].join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ledgermint-portfolio-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast('CSV exported');
  };

  const pageTitle =
    tab === 'portfolio'
      ? 'Portfolio Overview'
      : tab === 'holdings'
        ? 'Holdings Ledger'
        : tab === 'returns'
          ? 'Yearly Returns'
          : 'Account & Settings';

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#0F172A] flex">
      {/* Desktop Sidebar Navigation */}
      <aside className="hidden md:flex flex-col w-60 shrink-0 bg-white border-r border-[#E2E6EC] sticky top-0 h-screen">
        <div className="h-16 px-5 flex items-center border-b border-[#E2E6EC]">
          <span className="text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap">
            LedgerMint
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center gap-3 min-h-[44px] px-3.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#E7F3EE] text-[#0F6B4E]'
                    : 'text-[#526072] hover:bg-[#F6F7F9] hover:text-[#0F172A]'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E2E6EC]">
          <div className="text-xs font-medium text-[#0F172A]">
            {user ? user.displayName || 'Cloud Sync Active' : 'Local preview mode'}
          </div>
          <p className="mt-0.5 text-xs text-[#687689]">
            {user ? user.email : 'Sign in to sync across devices'}
          </p>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top App Bar (compact 52px on mobile to respect 15% sticky cap) */}
        <header className="sticky top-0 z-30 h-[52px] md:h-16 bg-white/95 backdrop-blur-md border-b border-[#E2E6EC] px-4 md:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="md:hidden text-base font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0">
              LedgerMint
            </span>
            <h1 className="hidden md:block text-lg font-semibold text-[#0F172A] truncate">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden sm:block">
              <PWAInstallButton variant="compact" />
            </div>
            <button
              type="button"
              onClick={() => openAddModal()}
              className="inline-flex items-center gap-1.5 min-h-[38px] md:min-h-[40px] px-3.5 md:px-4 rounded-lg bg-[#0F6B4E] text-white text-xs md:text-sm font-medium hover:bg-[#0B553E] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add</span>
              <span className="hidden sm:inline">Investment</span>
            </button>
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 px-4 md:px-8 py-4 md:py-5 pb-24 md:pb-8 max-w-7xl w-full mx-auto">
          {!user && (
            <div className="mb-5 rounded-xl border border-[#E2E6EC] bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
              <span className="text-[#526072]">
                Showing sample portfolio locally. Sign in with Google to save and sync your own investments.
              </span>
              <button
                type="button"
                onClick={signInWithGoogle}
                className="text-xs font-semibold text-[#0F6B4E] hover:underline whitespace-nowrap"
              >
                Sign in with Google
              </button>
            </div>
          )}

          {syncError && (
            <div role="alert" className="mb-5 rounded-xl bg-[#FEECEC] px-4 py-3 text-sm text-[#B91C1C]">
              {syncError}
            </div>
          )}

          {cloudLoading ? (
            <div className="space-y-4" aria-busy="true" aria-label="Loading portfolio">
              <div className="h-44 rounded-2xl bg-white border border-[#E2E6EC] animate-pulse" />
              <div className="h-64 rounded-2xl bg-white border border-[#E2E6EC] animate-pulse" />
            </div>
          ) : tab === 'portfolio' ? (
            <PortfolioView
              portfolio={portfolioSummary}
              categories={categorySummaries}
              currency={currency}
              roiMode={roiMode}
              onChangeRoiMode={setRoiMode}
              onNavigateHoldings={(cat) => {
                setSelectedCategory(cat);
                setTab('holdings');
              }}
              onNavigateReturns={() => setTab('returns')}
              onAdd={() => openAddModal()}
            />
          ) : tab === 'holdings' ? (
            <HoldingsView
              investments={activeInvestments}
              categoryOrder={categoryOrder}
              categorySummaries={categorySummaries}
              currency={currency}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              onAdd={openAddModal}
              onEdit={openEditModal}
              onQuickPriceUpdate={handleQuickPriceUpdate}
              onReorderInvestments={handleReorderInvestments}
              onReorderCategory={handleReorderCategory}
            />
          ) : tab === 'returns' ? (
            <ReturnsView
              portfolio={portfolioSummary}
              categories={categorySummaries}
              currency={currency}
              roiMode={roiMode}
              onChangeRoiMode={setRoiMode}
            />
          ) : (
            <AccountView
              user={user}
              authError={authError}
              investments={activeInvestments}
              currency={currency}
              categoryOrder={categoryOrder}
              localUnsyncedCount={localInvestments.length}
              busyAction={busyAction}
              onSignIn={signInWithGoogle}
              onSignOut={logout}
              onChangeCurrency={handleChangeCurrency}
              onReorderCategory={handleReorderCategory}
              onExportCsv={handleExportCsv}
              onLoadSamplePortfolio={handleLoadSamplePortfolio}
              onImportLocalToCloud={handleImportLocalToCloud}
              onResetLocalDemo={() => {
                setLocalInvestments(SAMPLE_INVESTMENTS.map((i) => ({ ...i, ownerId: 'local' })));
                showToast('Sample portfolio restored');
              }}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation (64px height; combined sticky chrome 116px / 844px = 13.7% <= 15%) */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe bg-white/95 backdrop-blur-md border-t border-[#E2E6EC] grid grid-cols-4 items-center"
        aria-label="Mobile navigation"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
                active ? 'text-[#0F6B4E]' : 'text-[#687689]'
              }`}
            >
              <Icon className="w-[21px] h-[21px]" aria-hidden="true" />
              <span className={`text-[10px] tracking-tight ${active ? 'font-semibold' : 'font-medium'}`}>
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Add / Edit Investment Bottom Sheet & Modal */}
      <InvestmentModal
        open={modalOpen}
        editing={editing}
        defaultCategory={defaultModalCategory}
        currency={currency}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveInvestment}
        onDelete={handleDeleteInvestment}
      />

      {/* Quiet Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 right-4 z-50 rounded-xl bg-[#0F172A] px-4 py-2.5 text-xs font-medium text-white shadow-sm"
        >
          {toast}
        </div>
      )}

      <OfflineBanner />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LedgerMintApp />
    </ErrorBoundary>
  );
}
