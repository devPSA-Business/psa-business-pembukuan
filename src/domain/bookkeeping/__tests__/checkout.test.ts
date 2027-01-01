import { describe, expect, it } from 'vitest';
import { createEmptyState } from '../../../data/seedData';
import { BookkeepingState } from '../../../types/bookkeeping';
import { toDateInputValue } from '../../../utils/format';
import { applyBookkeepingAction } from '../reducer';

const today = toDateInputValue();
const retail = { category: 'Penjualan Retail Perhiasan', subcategory: 'Cincin' };
const jasa = { category: 'Jasa Perawatan & Peremajaan', subcategory: 'Poles Kilap' };

function bookWithStock(stock: number): BookkeepingState {
  return applyBookkeepingAction(createEmptyState(), {
    type: 'inventory/add',
    item: { name: 'Cincin Uji', group: 'barang_dagangan', stock, unit: 'pcs', minStock: 0, costPrice: 1_000, sellPrice: 5_000, lastMovedDate: today },
  }).state;
}

describe('sale/checkout', () => {
  it('menyimpan semua baris dengan satu nomor nota dan memotong stok', () => {
    const book = bookWithStock(3);
    const res = applyBookkeepingAction(book, {
      type: 'sale/checkout',
      input: {
        date: today, accountId: 'acc_tunai', counterparty: 'Ani',
        lines: [
          { ...retail, amount: 10_000, inventoryItemId: book.inventory[0].id, quantity: 2 },
          { ...jasa, amount: 15_000, note: 'gelang' },
        ],
      },
    });
    expect(res.feedback.ok).toBe(true);
    const txs = res.state.transactions;
    expect(txs).toHaveLength(2);
    expect(new Set(txs.map((t) => t.reference)).size).toBe(1);
    expect(txs[0].reference).toMatch(/^KSR-/);
    expect(txs.every((t) => t.kind === 'masuk' && t.counterparty === 'Ani')).toBe(true);
    expect(res.state.inventory[0].stock).toBe(1);
    expect(res.feedback.createdId).toBeDefined();
  });

  it('tidak menyimpan apa pun bila satu baris ditolak', () => {
    const book = bookWithStock(1);
    const res = applyBookkeepingAction(book, {
      type: 'sale/checkout',
      input: {
        date: today, accountId: 'acc_tunai',
        lines: [
          { ...jasa, amount: 15_000 },
          { ...retail, amount: 10_000, inventoryItemId: book.inventory[0].id, quantity: 2 },
        ],
      },
    });
    expect(res.feedback.ok).toBe(false);
    expect(res.feedback.message).toContain('Stok');
    expect(res.state).toBe(book);
  });

  it('menolak nota kosong dan kategori selain penjualan atau jasa', () => {
    const base = { date: today, accountId: 'acc_tunai' };
    const book = createEmptyState();
    expect(applyBookkeepingAction(book, { type: 'sale/checkout', input: { ...base, lines: [] } }).feedback.ok).toBe(false);
    expect(
      applyBookkeepingAction(book, {
        type: 'sale/checkout',
        input: { ...base, lines: [{ category: 'DP & Pelunasan', subcategory: 'x', amount: 1_000 }] },
      }).feedback.ok
    ).toBe(false);
  });
});
