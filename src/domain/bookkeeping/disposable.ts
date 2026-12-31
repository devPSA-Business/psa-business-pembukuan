import { createSampleState } from '../../data/seedData';
import { BookkeepingState } from '../../types/bookkeeping';

const records = (s: BookkeepingState): { id: string }[] =>
  [s.transactions, s.debts, s.inventory, s.fixedAssets, s.reconciliations, s.contacts, s.goldItems, s.goldSales].flatMap(
    (list) => (list ?? []) as { id: string }[]
  );

/**
 * Buku tanpa catatan milik pengguna (kosong atau hanya data contoh).
 * Saat buku seperti ini diganti, salinan Urungkan yang lama jangan ditimpa.
 */
export function isDisposableBook(state: BookkeepingState): boolean {
  const own = records(state);
  if (own.length === 0) {
    return state.accounts.every((a) => a.openingBalance === 0) && !state.closedMonths?.length;
  }
  const sample = new Set(records(createSampleState()).map((r) => r.id));
  return own.every((r) => sample.has(r.id));
}
