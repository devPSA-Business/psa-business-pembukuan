import { describe, expect, it } from 'vitest';
import { createEmptyState } from '../../../data/seedData';
import { BookkeepingState, Transaction } from '../../../types/bookkeeping';
import { mergeBackups } from '../merge';

const at = '2026-12-01T00:00:00.000Z';
const record: Transaction = {
  id: 't1', date: '2026-12-01', kind: 'masuk', category: 'Penjualan Retail Perhiasan',
  amount: 100_000, accountId: 'acc_tunai', createdAt: at, updatedAt: at,
};
const book = (tx: Transaction): BookkeepingState => ({ ...createEmptyState(), transactions: [tx] });
// Cadangan yang dipulihkan menyimpan field dalam urutan berbeda dari catatan asli.
const reordered = Object.fromEntries(Object.entries(record).reverse()) as unknown as Transaction;

describe('gabung: waktu ubah identik', () => {
  it('diam bila isinya sama walau urutan field berbeda', () => {
    const codes = mergeBackups(book(record), book(reordered)).warnings.map((w) => w.code);
    expect(codes).not.toContain('tie_conflict');
  });

  it('tetap memperingatkan bila isinya memang berbeda', () => {
    const codes = mergeBackups(book(record), book({ ...reordered, amount: 90_000 })).warnings.map((w) => w.code);
    expect(codes).toContain('tie_conflict');
  });
});
