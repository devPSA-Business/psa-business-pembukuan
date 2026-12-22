import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { BookkeepingState } from '../../../types/bookkeeping';
import { createEmptyState, createSampleState } from '../../../data/seedData';
import { BookkeepingAction, applyBookkeepingAction, getStockDeltaForTransaction } from '../reducer';
import { createBackupEnvelope, parseAndMigrateBookkeepingData } from '../migrations';
import { mergeBackups } from '../merge';
import { readBackupText } from '../backupPreview';

// Aksi manusia tidak terjadi dalam milidetik yang sama.
let clock = Date.parse('2026-12-01T00:00:00.000Z');
beforeAll(() => void vi.useFakeTimers());
afterAll(() => void vi.useRealTimers());
const tick = () => vi.setSystemTime((clock += 1000));

function apply(state: BookkeepingState, action: BookkeepingAction) {
  tick();
  const res = applyBookkeepingAction(state, action);
  if (!res.feedback.ok) throw new Error(res.feedback.message);
  return { state: res.state, id: res.feedback.createdId ?? '' };
}

const addItem = (state: BookkeepingState, name: string, stock: number) =>
  apply(state, {
    type: 'inventory/add',
    item: { name, group: 'barang_dagangan', stock, unit: 'pcs', minStock: 1, costPrice: 1000, lastMovedDate: '2026-12-01' },
  });

const sell = (state: BookkeepingState, itemId: string, quantity: number) =>
  apply(state, {
    type: 'transaction/add',
    input: { date: '2026-12-10', kind: 'masuk', category: 'Penjualan', amount: 5000, accountId: state.accounts[0].id, inventoryItemId: itemId, quantity },
  });

function oneSale(legacy = false) {
  const item = addItem(createEmptyState(), 'Cincin', 10);
  const sale = sell(item.state, item.id, 1);
  let state = sale.state;
  // Meniru data hasil migrasi v3: dampak penjualan sudah menyatu di stok awal.
  if (legacy) {
    state = { ...state, stockMovements: [], inventory: state.inventory.map((i) => ({ ...i, openingStock: i.stock })) };
  }
  return { state, itemId: item.id, txId: sale.id };
}

const stockOf = (state: BookkeepingState, id: string) => state.inventory.find((i) => i.id === id)!.stock;

describe('gabung dua HP: transaksi yang sama diubah di keduanya', () => {
  for (const legacy of [false, true]) {
    const label = legacy ? 'data lama (v3)' : 'data v4';

    it(`dibatalkan di dua HP: stok kembali sekali saja (${label})`, () => {
      const base = oneSale(legacy);
      const voidSale: BookkeepingAction = { type: 'transaction/void', id: base.txId, reason: 'salah' };
      const res = mergeBackups(apply(base.state, voidSale).state, apply(base.state, voidSale).state);
      expect(stockOf(res.mergedState, base.itemId)).toBe(10);
    });

    it(`diedit di dua HP: stok mengikuti versi pemenang (${label})`, () => {
      const base = oneSale(legacy);
      const edit = (quantity: number) =>
        apply(base.state, { type: 'transaction/update', id: base.txId, patch: { quantity } }).state;
      const res = mergeBackups(edit(2), edit(3));
      const qty = res.mergedState.transactions[0].quantity!;
      expect(stockOf(res.mergedState, base.itemId)).toBe(10 - qty);
    });
  }

  it('acak: stok selalu cocok dengan transaksi akhir, aman digabung ulang, dan bisa dimuat', () => {
    let seed = 7;
    const rand = (n: number) => (seed = (seed * 48271) % 2147483647) % n;

    for (let round = 0; round < 300; round++) {
      const a = addItem(createEmptyState(), 'A', 1000);
      const b = addItem(a.state, 'B', 1000);
      const items = [a.id, b.id];
      let shared = b.state;
      for (let i = 0; i < 3; i++) shared = sell(shared, items[rand(2)], 1 + rand(5)).state;

      // Separuh ronde: transaksi bersama berasal dari data lama (v3) tanpa catatan stok.
      if (round % 2 === 1) {
        shared = { ...shared, stockMovements: [], inventory: shared.inventory.map((i) => ({ ...i, openingStock: i.stock })) };
      }

      const work = (start: BookkeepingState) => {
        let s = start;
        for (let i = 0; i < 5; i++) {
          const tx = s.transactions[rand(s.transactions.length)];
          const kind = rand(3);
          const action: BookkeepingAction =
            kind === 0
              ? { type: 'transaction/void', id: tx.id, reason: 'x' }
              : { type: 'transaction/update', id: tx.id, patch: { quantity: 1 + rand(5), inventoryItemId: items[rand(2)] } };
          tick();
          s = kind === 2 ? sell(s, items[rand(2)], 1).state : applyBookkeepingAction(s, action).state;
        }
        return s;
      };

      const left = work(shared);
      const right = work(shared);
      tick();
      const first = mergeBackups(left, right).mergedState;
      // Ronde kedua: HP kanan belum menggabung, terus mencatat, lalu digabung lagi.
      const second = mergeBackups(work(first), work(right)).mergedState;

      for (const state of [first, second]) {
        for (const itemId of items) {
          const expected = state.transactions
            .filter((t) => !t.voided && t.inventoryItemId === itemId)
            .reduce((sum, t) => sum + getStockDeltaForTransaction(t), 1000);
          expect(stockOf(state, itemId), `ronde ${round}`).toBe(expected);
        }
        expect(parseAndMigrateBookkeepingData(createBackupEnvelope(state)).ok).toBe(true);
      }
      expect(mergeBackups(first, right).mergedState.inventory).toEqual(first.inventory);
    }
  });
});

describe('gabung dua HP: HP yang baru disiapkan', () => {
  it('mengambil saldo awal dan nama usaha dari file', () => {
    const old = oneSale().state;
    const filled = {
      ...old,
      businessName: 'Toko Lama',
      accounts: old.accounts.map((a) => ({ ...a, openingBalance: 1_000_000 })),
    };
    const res = mergeBackups(createEmptyState(), filled);
    expect(res.mergedState.businessName).toBe('Toko Lama');
    expect(res.mergedState.accounts.map((a) => a.openingBalance)).toEqual(filled.accounts.map(() => 1_000_000));
    expect(res.warnings.some((w) => w.code === 'opening_balance_diff')).toBe(false);
  });

  it('file dari HP kosong tidak menimpa saldo awal HP yang sudah dipakai', () => {
    const old = oneSale().state;
    const filled = { ...old, accounts: old.accounts.map((a) => ({ ...a, openingBalance: 1_000_000 })) };
    const res = mergeBackups(filled, createEmptyState());
    expect(res.mergedState.accounts.every((a) => a.openingBalance === 1_000_000)).toBe(true);
  });
});

describe('gabung dua HP: data contoh', () => {
  const real = () => oneSale().state;

  it('ditolak bila HP ini masih memakai data contoh', () => {
    const res = mergeBackups(createSampleState(), real());
    expect(res.hasErrors).toBe(true);
    expect(res.warnings.some((w) => w.code === 'sample_data')).toBe(true);
  });

  it('ditolak bila file berisi data contoh, termasuk setelah dibaca dari JSON', () => {
    const read = readBackupText(JSON.stringify(createBackupEnvelope(createSampleState())));
    if (!read.ok) throw new Error(read.error);
    expect(read.isSample).toBe(true);
    expect(mergeBackups(real(), { ...read.state, usingSampleData: read.isSample }).hasErrors).toBe(true);
  });
});
