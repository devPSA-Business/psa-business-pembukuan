import { describe, expect, it } from 'vitest';
import { BookkeepingState } from '../../../types/bookkeeping';
import { applyBookkeepingAction, BookkeepingAction } from '../reducer';
import { createEmptyState } from '../../../data/seedData';
import { buildStockHistory } from '../stock';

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

describe('riwayat mutasi stok', () => {
  it('stok awal + seluruh mutasi = stok tampil, terbaru di atas', () => {
    const state = base(5);
    const sold = run(state, entry(state, 'masuk', 2));
    const counted = run(sold.state, { type: 'inventory/adjustStock', id: 'i1', delta: 4, reason: 'opname' });
    const item = counted.state.inventory[0];
    const { opening, rows } = buildStockHistory(item, counted.state.stockMovements);
    expect(opening).toBe(5);
    expect(opening + rows.reduce((s, r) => s + r.movement.delta, 0)).toBe(item.stock);
    expect(rows[0].after).toBe(item.stock);
  });

  it('mengurutkan menurut waktu pencatatan, bukan urutan array', () => {
    const item = { ...base(0).inventory[0], openingStock: 1, stock: 2 };
    const mv = (id: string, delta: number, createdAt: string) =>
      ({ id, itemId: 'i1', date: '2026-12-01', delta, reason: 'adjust' as const, createdAt });
    const { rows } = buildStockHistory(item, [
      mv('b', -2, '2026-12-03T00:00:00Z'),
      mv('a', 3, '2026-12-02T00:00:00Z'),
    ]);
    expect(rows.map((r) => [r.movement.id, r.after])).toEqual([['b', 2], ['a', 4]]);
  });

  it('barang lama tanpa mutasi tidak galat', () => {
    const item = base(7).inventory[0];
    expect(buildStockHistory(item, undefined)).toEqual({ opening: 7, rows: [] });
  });
});
