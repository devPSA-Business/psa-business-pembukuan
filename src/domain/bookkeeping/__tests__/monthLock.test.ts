import { describe, expect, it } from 'vitest';
import { createEmptyState } from '../../../data/seedData';
import { BookkeepingState } from '../../../types/bookkeeping';
import { toDateInputValue } from '../../../utils/format';
import { applyBookkeepingAction, BookkeepingAction } from '../reducer';

const run = (state: BookkeepingState, action: BookkeepingAction) => {
  const res = applyBookkeepingAction(state, action);
  expect(res.feedback).toMatchObject({ ok: true });
  return res.state;
};
const reject = (state: BookkeepingState, action: BookkeepingAction) => {
  const res = applyBookkeepingAction(state, action);
  expect(res.feedback.ok).toBe(false);
  expect(res.state).toBe(state);
};
const add = (createdDate: string): BookkeepingAction => ({
  type: 'debt/add',
  input: { direction: 'hutang', counterparty: 'Grosir', title: 'Nota', totalAmount: 100_000, createdDate, dueDate: '2026-12-31' },
});

describe('kunci bulan', () => {
  const withDebt = run(createEmptyState(), add('2026-11-10'));
  const locked = run(withDebt, { type: 'month/toggleClosure', monthKey: '2026-11' });

  it('menolak utang tanpa DP, arsip, dan hapus di bulan terkunci', () => {
    reject(locked, add('2026-11-15'));
    reject(locked, { type: 'debt/cancel', id: locked.debts[0].id });
    reject(locked, { type: 'debt/delete', id: locked.debts[0].id });
  });

  it('menolak perubahan saldo awal, tetapi ganti nama tetap boleh', () => {
    const { id, openingBalance } = locked.accounts[0];
    reject(locked, { type: 'account/update', id, patch: { openingBalance: openingBalance + 1000 } });
    reject(locked, { type: 'account/add', account: { name: 'Baru', type: 'bank', openingBalance: 5000 } });
    run(locked, { type: 'account/update', id, patch: { name: 'Laci', openingBalance } });
  });
});

describe('kunci bulan: stok (A7)', () => {
  const item = { name: 'Cincin', group: 'barang_dagangan' as const, stock: 5, unit: 'pcs', minStock: 0, costPrice: 1000, lastMovedDate: '2026-11-01' };
  const stocked = run(createEmptyState(), { type: 'inventory/add', item });
  const id = stocked.inventory[0].id;
  // Kunci bulan berjalan, karena perubahan stok dari menu Stok selalu bertanggal hari ini.
  const locked = run(stocked, { type: 'month/toggleClosure', monthKey: toDateInputValue().slice(0, 7) });

  it('menolak perubahan jumlah stok di bulan terkunci', () => {
    reject(locked, { type: 'inventory/adjustStock', id, delta: -1 });
    reject(locked, { type: 'inventory/adjustStock', id, delta: 1, reason: 'opname' });
    reject(locked, { type: 'inventory/update', id, patch: { stock: 9 } });
    reject(locked, { type: 'inventory/add', item: { ...item, name: 'Baru' } });
  });

  it('tetap mengizinkan ubah nama dan harga, serta barang baru tanpa stok', () => {
    run(locked, { type: 'inventory/update', id, patch: { name: 'Cincin A', sellPrice: 5000, stock: 5 } });
    run(locked, { type: 'inventory/add', item: { ...item, name: 'Kosong', stock: 0 } });
  });
});
