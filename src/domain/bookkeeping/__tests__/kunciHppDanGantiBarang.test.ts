import { describe, expect, it } from 'vitest';
import { createEmptyState } from '../../../data/seedData';
import { BookkeepingState } from '../../../types/bookkeeping';
import { getMonthlySummary } from '../../../utils/analytics';
import { applyBookkeepingAction, BookkeepingAction } from '../reducer';

const run = (s: BookkeepingState, a: BookkeepingAction) => {
  const res = applyBookkeepingAction(s, a);
  expect(res.feedback).toMatchObject({ ok: true });
  return res.state;
};
const addItem = (s: BookkeepingState, name: string, costPrice: number) =>
  run(s, {
    type: 'inventory/add',
    item: {
      name, group: 'barang_dagangan', stock: 10, unit: 'pcs', minStock: 1,
      costPrice, sellPrice: costPrice * 2, lastMovedDate: '2026-10-01',
    },
  });

describe('koreksi total piutang barang vs bulan terkunci', () => {
  const stocked = addItem(createEmptyState(), 'Kalung', 50_000);
  const accountId = stocked.accounts[0].id;
  let s = run(stocked, {
    type: 'debt/add',
    input: {
      direction: 'piutang', counterparty: 'Sari', title: 'Kalung', totalAmount: 100_000,
      createdDate: '2026-11-01', dueDate: '2026-12-31', inventoryItemId: stocked.inventory[0].id, quantity: 1,
    },
  });
  const debtId = s.debts[0].id;
  s = run(s, { type: 'debt/recordPayment', input: { debtId, amount: 50_000, date: '2026-11-02', accountId } });
  // Tagihan dibuat di bulan terbuka, pembayarannya di bulan yang kemudian dikunci.
  s = { ...s, debts: s.debts.map((d) => ({ ...d, createdDate: '2026-10-31' })) };
  const locked = run(s, { type: 'month/toggleClosure', monthKey: '2026-11' });
  const correct = (totalAmount: number, title = 'Kalung'): BookkeepingAction => ({
    type: 'debt/correct', id: debtId, input: { counterparty: 'Sari', title, totalAmount, dueDate: '2026-12-31' },
  });

  it('menolak ubah total', () => {
    const res = applyBookkeepingAction(locked, correct(200_000));
    expect(res.feedback.ok).toBe(false);
    expect(getMonthlySummary(res.state, '2026-11').cogsTotal).toBe(25_000);
  });

  it('tetap membolehkan ubah keterangan, dan ubah total setelah kunci dibuka', () => {
    run(locked, correct(100_000, 'Kalung emas'));
    run(s, correct(200_000));
  });
});

describe('ganti barang lewat transaction/update', () => {
  it('memakai modal barang baru', () => {
    let s = addItem(addItem(createEmptyState(), 'A', 10_000), 'B', 90_000);
    const a = s.inventory.find((i) => i.name === 'A')!;
    const b = s.inventory.find((i) => i.name === 'B')!;
    s = run(s, {
      type: 'transaction/add',
      input: {
        date: '2026-12-01', kind: 'masuk', category: 'Penjualan', amount: 100_000,
        accountId: s.accounts[0].id, inventoryItemId: a.id, quantity: 1,
      },
    });
    const id = s.transactions[0].id;
    s = run(s, { type: 'transaction/update', id, patch: { inventoryItemId: b.id } });
    expect(s.transactions.find((t) => t.id === id)!.unitCost).toBe(90_000);
  });
});
