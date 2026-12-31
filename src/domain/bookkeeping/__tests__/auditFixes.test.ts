import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyBookkeepingAction, BookkeepingAction } from '../reducer';
import { createEmptyState } from '../../../data/seedData';
import { getMonthlySummary } from '../../../utils/analytics';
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
