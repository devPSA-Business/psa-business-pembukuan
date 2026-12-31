import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyBookkeepingAction, BookkeepingAction } from '../reducer';
import { createEmptyState, createSampleState } from '../../../data/seedData';
import { getMonthlySummary } from '../../../utils/analytics';
import { isDisposableBook } from '../disposable';
import { BookkeepingState } from '../../../types/bookkeeping';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-28T03:00:00Z'));
});
afterEach(() => vi.useRealTimers());

const run = (s: BookkeepingState, a: BookkeepingAction) => {
  vi.advanceTimersByTime(1000);
  const r = applyBookkeepingAction(s, a);
  if (!r.feedback.ok) throw new Error(r.feedback.message);
  return r.state;
};

describe('A1: retur pada bulan yang sama', () => {
  it('mengurangi omzet dan modal walau retur dicatat paling akhir', () => {
    let s = run(createEmptyState(), {
      type: 'inventory/add',
      item: { name: 'Cincin', group: 'barang_dagangan', stock: 5, unit: 'pcs', minStock: 1, costPrice: 60000, lastMovedDate: '2026-12-01' },
    });
    const common = { date: '2026-12-28', amount: 100000, accountId: s.accounts[0].id, inventoryItemId: s.inventory[0].id, quantity: 1 };
    s = run(s, { type: 'transaction/add', input: { ...common, kind: 'masuk', category: 'Penjualan Barang', unitCost: 60000 } });
    s = run(s, { type: 'transaction/add', input: { ...common, kind: 'keluar', category: 'Retur & Refund Pelanggan', unitCost: 60000, isReturn: true } });
    expect(getMonthlySummary(s, '2026-12')).toMatchObject({ linkedSalesIncome: 0, cogsTotal: 0, returnTotal: 100000 });
  });
});

describe('A6: pembayaran tagihan', () => {
  it('menolak perubahan kategori atau jenis, tetapi catatan tetap bisa diubah', () => {
    let s = run(createEmptyState(), {
      type: 'debt/add',
      input: { direction: 'piutang', counterparty: 'Ani', title: 'Sepuh', totalAmount: 200000, createdDate: '2026-12-28', dueDate: '2027-01-10' },
    });
    s = run(s, { type: 'debt/recordPayment', input: { debtId: s.debts[0].id, amount: 50000, date: '2026-12-28', accountId: s.accounts[0].id } });
    const id = s.transactions[0].id;
    for (const patch of [{ category: 'Jasa Perawatan' }, { kind: 'modal' as const }]) {
      expect(applyBookkeepingAction(s, { type: 'transaction/update', id, patch }).feedback.ok).toBe(false);
    }
    expect(run(s, { type: 'transaction/update', id, patch: { note: 'ok' } }).transactions[0].note).toBe('ok');
  });
});

describe('A3: buku yang aman diganti tanpa salinan baru', () => {
  it('buku kosong dan data contoh boleh; buku berisi catatan sendiri tidak', () => {
    expect(isDisposableBook(createEmptyState())).toBe(true);
    expect(isDisposableBook(createSampleState())).toBe(true);
    const own = createEmptyState();
    own.accounts[0].openingBalance = 1000;
    expect(isDisposableBook(own)).toBe(false);
    const mixed = createSampleState();
    mixed.transactions.push({ ...mixed.transactions[0], id: 'tx_sendiri' });
    expect(isDisposableBook(mixed)).toBe(false);
  });
});
