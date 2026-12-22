import { describe, expect, it } from 'vitest';
import { BookkeepingState } from '../../../types/bookkeeping';
import { applyBookkeepingAction, BookkeepingAction } from '../reducer';
import { createEmptyState } from '../../../data/seedData';

function base(stock: number): BookkeepingState {
  return {
    ...createEmptyState(),
    inventory: [
      { id: 'i1', name: 'Cincin A', group: 'barang_dagangan', stock, unit: 'pcs', minStock: 1, costPrice: 10_000, lastMovedDate: '2026-12-01' },
    ],
  };
}

function run(state: BookkeepingState, action: BookkeepingAction) {
  const result = applyBookkeepingAction(state, action);
  return { ...result, stock: result.state.inventory[0].stock };
}

const entry = (state: BookkeepingState, kind: 'masuk' | 'keluar', quantity: number): BookkeepingAction => ({
  type: 'transaction/add',
  input: {
    date: '2026-12-22',
    kind,
    category: kind === 'masuk' ? 'Penjualan Retail Perhiasan' : 'Belanja Stok Barang',
    amount: 50_000,
    accountId: state.accounts[0].id,
    inventoryItemId: 'i1',
    quantity,
  },
});

describe('stok tidak boleh bertambah sendiri', () => {
  it('menolak penjualan melebihi stok tanpa mengubah data', () => {
    const state = base(2);
    const res = run(state, entry(state, 'masuk', 5));
    expect(res.feedback.ok).toBe(false);
    expect(res.state).toBe(state);
  });

  it('jual lalu batal kembali ke angka semula', () => {
    const state = base(2);
    const sold = run(state, entry(state, 'masuk', 2));
    expect(sold.stock).toBe(0);
    const undone = run(sold.state, { type: 'transaction/void', id: sold.feedback.createdId!, reason: 'uji' });
    expect(undone.stock).toBe(2);
  });

  it('menolak batal belanja bila barangnya sudah terjual', () => {
    const state = base(0);
    const bought = run(state, entry(state, 'keluar', 5));
    const sold = run(bought.state, entry(bought.state, 'masuk', 5));
    const res = run(sold.state, { type: 'transaction/void', id: bought.feedback.createdId!, reason: 'uji' });
    expect(res.feedback.ok).toBe(false);
    expect(res.stock).toBe(0);
  });

  it('mengubah jumlah belanja dihitung neto', () => {
    const state = base(0);
    const bought = run(state, entry(state, 'keluar', 5));
    const sold = run(bought.state, entry(bought.state, 'masuk', 5));
    const res = run(sold.state, { type: 'transaction/update', id: bought.feedback.createdId!, patch: { quantity: 6 } });
    expect(res.feedback.ok).toBe(true);
    expect(res.stock).toBe(1);
  });
});
