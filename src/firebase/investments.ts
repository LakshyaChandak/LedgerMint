import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  CurrencyCode,
  DEFAULT_CATEGORY_ORDER,
  Investment,
  InvestmentCategory,
  VALIDATION_LIMITS,
} from '../types/investment';
import { db, handleFirestoreError, OperationType } from './config';

function investmentsPath(uid: string): string {
  return `users/${uid}/investments`;
}

function preferencesPath(uid: string): string {
  return `users/${uid}/settings/preferences`;
}

export interface UserPreferencesDoc {
  currency: CurrencyCode;
  categoryOrder: InvestmentCategory[];
}

export function subscribeToUserInvestments(
  uid: string,
  onData: (items: Investment[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = investmentsPath(uid);
  const q = query(
    collection(db, path),
    where('ownerId', '==', uid),
    limit(200),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: Investment[] = snapshot.docs.map((d) => {
        const raw = d.data();
        return {
          id: d.id,
          ownerId: String(raw.ownerId ?? uid),
          name: String(raw.name ?? ''),
          category: (raw.category as InvestmentCategory) ?? 'stocks',
          purchaseDate: String(raw.purchaseDate ?? ''),
          purchasePrice: Number(raw.purchasePrice ?? 0),
          currentPrice: Number(raw.currentPrice ?? 0),
          quantity: Number(raw.quantity ?? 0),
          sortOrder: Number(raw.sortOrder ?? 0),
          notes: typeof raw.notes === 'string' ? raw.notes : undefined,
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function createUserInvestment(
  uid: string,
  item: Omit<Investment, 'ownerId'>,
): Promise<void> {
  const path = investmentsPath(uid);
  const payload: Record<string, unknown> = {
    ownerId: uid,
    name: item.name.trim().slice(0, VALIDATION_LIMITS.NAME_MAX),
    category: item.category,
    purchaseDate: item.purchaseDate,
    purchasePrice: Number(item.purchasePrice),
    currentPrice: Number(item.currentPrice),
    quantity: Number(item.quantity),
    sortOrder: Math.min(VALIDATION_LIMITS.SORT_ORDER_MAX, Math.max(0, Math.round(item.sortOrder))),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (item.notes && item.notes.trim().length > 0) {
    payload.notes = item.notes.trim().slice(0, VALIDATION_LIMITS.NOTES_MAX);
  }

  try {
    await setDoc(doc(db, path, item.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${path}/${item.id}`);
  }
}

export async function updateUserInvestment(
  uid: string,
  id: string,
  updates: Partial<Omit<Investment, 'id' | 'ownerId'>>,
): Promise<void> {
  const path = `${investmentsPath(uid)}/${id}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.name !== undefined) payload.name = updates.name.trim().slice(0, VALIDATION_LIMITS.NAME_MAX);
  if (updates.category !== undefined) payload.category = updates.category;
  if (updates.purchaseDate !== undefined) payload.purchaseDate = updates.purchaseDate;
  if (updates.purchasePrice !== undefined) payload.purchasePrice = Number(updates.purchasePrice);
  if (updates.currentPrice !== undefined) payload.currentPrice = Number(updates.currentPrice);
  if (updates.quantity !== undefined) payload.quantity = Number(updates.quantity);
  if (updates.sortOrder !== undefined) {
    payload.sortOrder = Math.min(VALIDATION_LIMITS.SORT_ORDER_MAX, Math.max(0, Math.round(updates.sortOrder)));
  }
  if (updates.notes !== undefined) {
    payload.notes = updates.notes.trim().slice(0, VALIDATION_LIMITS.NOTES_MAX);
  }

  try {
    await updateDoc(doc(db, investmentsPath(uid), id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserInvestment(uid: string, id: string): Promise<void> {
  const path = `${investmentsPath(uid)}/${id}`;
  try {
    await deleteDoc(doc(db, investmentsPath(uid), id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function persistManualSortOrders(
  uid: string,
  changedItems: { id: string; sortOrder: number }[],
): Promise<void> {
  if (changedItems.length === 0) return;
  const path = investmentsPath(uid);
  const batch = writeBatch(db);
  for (const item of changedItems) {
    batch.update(doc(db, path, item.id), {
      sortOrder: Math.min(VALIDATION_LIMITS.SORT_ORDER_MAX, Math.max(0, Math.round(item.sortOrder))),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function seedSamplePortfolioToFirestore(
  uid: string,
  items: Omit<Investment, 'ownerId'>[],
): Promise<void> {
  const path = investmentsPath(uid);
  const batch = writeBatch(db);
  for (const item of items.slice(0, 10)) {
    const safeId = item.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 64);
    const payload: Record<string, unknown> = {
      ownerId: uid,
      name: item.name.trim().slice(0, VALIDATION_LIMITS.NAME_MAX),
      category: item.category,
      purchaseDate: item.purchaseDate,
      purchasePrice: Number(item.purchasePrice),
      currentPrice: Number(item.currentPrice),
      quantity: Number(item.quantity),
      sortOrder: Math.round(item.sortOrder),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (item.notes) {
      payload.notes = item.notes.trim().slice(0, VALIDATION_LIMITS.NOTES_MAX);
    }
    batch.set(doc(db, path, safeId), payload);
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadUserPreferences(uid: string): Promise<UserPreferencesDoc | null> {
  const path = preferencesPath(uid);
  try {
    const snap = await getDoc(doc(db, `users/${uid}/settings`, 'preferences'));
    if (!snap.exists()) return null;
    const raw = snap.data();
    const currency = ['INR', 'USD', 'EUR', 'GBP'].includes(raw.currency) ? (raw.currency as CurrencyCode) : 'INR';
    const order = Array.isArray(raw.categoryOrder)
      ? (raw.categoryOrder.filter((c): c is InvestmentCategory =>
          ['mutual_funds', 'etf', 'stocks', 'gold_silver'].includes(String(c)),
        ) as InvestmentCategory[])
      : DEFAULT_CATEGORY_ORDER;
    const deduped = Array.from(new Set([...order, ...DEFAULT_CATEGORY_ORDER])).slice(0, 4);
    return { currency, categoryOrder: deduped };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserPreferences(uid: string, prefs: UserPreferencesDoc): Promise<void> {
  const path = preferencesPath(uid);
  try {
    await setDoc(doc(db, `users/${uid}/settings`, 'preferences'), {
      ownerId: uid,
      currency: prefs.currency,
      categoryOrder: Array.from(new Set([...prefs.categoryOrder, ...DEFAULT_CATEGORY_ORDER])).slice(0, 4),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
