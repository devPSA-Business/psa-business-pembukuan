import type { BookkeepingState, TransactionKind } from '../types/bookkeeping';

/** Akun awal Catat: yang terakhir dipakai untuk jenis + kategori yang sama, bukan transaksi terakhir apa pun. */
export function defaultAccountFor(
  state: Pick<BookkeepingState, 'accounts' | 'transactions'>,
  kind: TransactionKind,
  category: string
): string {
  let accountId = '';
  let latest = '';
  for (const t of state.transactions) {
    if (t.voided || t.kind !== kind || t.category !== category || t.createdAt <= latest) continue;
    if (!state.accounts.some((a) => a.id === t.accountId)) continue;
    latest = t.createdAt;
    accountId = t.accountId;
  }
  return accountId || state.accounts[0]?.id || '';
}
