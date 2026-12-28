import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyBookkeepingAction, BookkeepingAction } from '../reducer';
import { mergeBackups } from '../merge';
import { createBackupEnvelope, parseAndMigrateBookkeepingData } from '../migrations';
import { createEmptyState } from '../../../data/seedData';
import { getMonthlySummary } from '../../../utils/analytics';
import { BookkeepingState } from '../../../types/bookkeeping';

// Tiap tindakan berjarak satu detik, seperti pemakaian nyata.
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
const base = () =>
  run(createEmptyState(), {
    type: 'inventory/add',
    item: { name: 'Cincin', group: 'barang_dagangan', stock: 10, unit: 'pcs', minStock: 2, costPrice: 10000, sellPrice: 25000, lastMovedDate: '2026-12-01' },
  });
const buy = (s: BookkeepingState, quantity = 10, amount = 200000) =>
  run(s, {
    type: 'transaction/add',
    input: { date: '2026-12-28', kind: 'keluar', category: 'Belanja Stok Barang', amount, accountId: s.accounts[0].id, inventoryItemId: s.inventory[0].id, quantity },
  });
const bon = (s: BookkeepingState) =>
  run(s, {
    type: 'debt/add',
    input: { direction: 'piutang', counterparty: 'Ani', title: '5 cincin', totalAmount: 125000, createdDate: '2026-12-28', dueDate: '2027-01-10', inventoryItemId: s.inventory[0].id, quantity: 5 },
  });
const item = (s: BookkeepingState) => s.inventory[0];
const merge = (a: BookkeepingState, b: BookkeepingState) => mergeBackups(a, b).mergedState;

describe('modal rata-rata', () => {
  it('belanja merata-rata modal, batal mengembalikan', () => {
    const bought = buy(base());
    expect(item(bought)).toMatchObject({ stock: 20, costPrice: 15000 });
    const undone = run(bought, { type: 'transaction/void', id: bought.transactions[0].id, reason: 'salah' });
    expect(item(undone)).toMatchObject({ stock: 10, costPrice: 10000 });
  });
  it('koreksi nominal belanja ikut mengubah modal', () => {
    const bought = buy(base());
    const fixed = run(bought, { type: 'transaction/update', id: bought.transactions[0].id, patch: { amount: 300000 } });
    expect(item(fixed).costPrice).toBe(20000);
  });
  it('modal yang diketik manual menjadi dasar baru', () => {
    const bought = buy(base());
    const set = run(bought, { type: 'inventory/update', id: item(bought).id, patch: { costPrice: 12000 } });
    expect(item(set).costPrice).toBe(12000);
    expect(item(buy(set, 20, 320000)).costPrice).toBe(14000);
  });
  it('belanja di dua HP digabung, hasil sama dari kedua arah', () => {
    const shared = base();
    const a = buy(shared, 10, 200000);
    const b = buy(shared, 10, 300000);
    const ab = merge(a, b);
    const ba = merge(b, a);
    expect(item(ab).stock).toBe(30);
    expect(item(ab).costPrice).toBe(item(ba).costPrice);
    expect(item(ab).costPrice).toBe(20000);
    expect(item(merge(ab, b))).toMatchObject({ stock: 30, costPrice: 20000 });
  });
});

describe('penjualan bon', () => {
  it('mengurangi stok dan dihitung sebagai penjualan dengan HPP saat dibayar', () => {
    let s = bon(base());
    expect(item(s).stock).toBe(5);
    s = run(s, { type: 'debt/recordPayment', input: { debtId: s.debts[0].id, amount: 50000, date: '2026-12-28', accountId: s.accounts[0].id } });
    expect(getMonthlySummary(s, '2026-12')).toMatchObject({ retailIncome: 50000, otherIncome: 0, cogsTotal: 20000 });
  });
  it('batal tanpa pembayaran mengembalikan stok, sekali saja di dua HP', () => {
    const s = bon(base());
    const cancel: BookkeepingAction = { type: 'debt/cancel', id: s.debts[0].id };
    const a = run(s, cancel);
    const b = run(s, cancel);
    expect(item(a).stock).toBe(10);
    expect(item(merge(a, b)).stock).toBe(10);
    expect(applyBookkeepingAction(a, cancel).feedback.ok).toBe(false);
  });
  it('batal di satu HP, dibayar di HP lain: barang tetap dianggap keluar', () => {
    const s = bon(base());
    const a = run(s, { type: 'debt/cancel', id: s.debts[0].id });
    const b = run(s, { type: 'debt/recordPayment', input: { debtId: s.debts[0].id, amount: 50000, date: '2026-12-28', accountId: s.accounts[0].id } });
    expect(item(merge(a, b)).stock).toBe(5);
    expect(item(merge(b, a)).stock).toBe(5);
    expect(item(merge(merge(a, b), a)).stock).toBe(5);
  });
  it('ditolak bila stok kurang', () => {
    const s = base();
    const r = applyBookkeepingAction(s, {
      type: 'debt/add',
      input: { direction: 'piutang', counterparty: 'Ani', title: 'x', totalAmount: 1, createdDate: '2026-12-28', dueDate: '2026-12-28', inventoryItemId: item(s).id, quantity: 11 },
    });
    expect(r.feedback.ok).toBe(false);
    expect(r.state).toBe(s);
  });
});

describe('v5 ke v6', () => {
  it('angka lama tidak diubah dan kolom baru bertahan lewat cadangan', () => {
    const old = parseAndMigrateBookkeepingData({ schemaVersion: 5, savedAt: '2026-12-01', state: base() });
    expect(old.ok && old.data.state.inventory[0]).toMatchObject({ stock: 10, costPrice: 10000 });
    const s = bon(buy(base()));
    const again = parseAndMigrateBookkeepingData(JSON.parse(JSON.stringify(createBackupEnvelope(s))));
    expect(again.ok && again.data.state).toMatchObject(JSON.parse(JSON.stringify(s)));
  });
});

describe('hapus barang berbon', () => {
  it('ditolak selama piutang berlaku, boleh setelah batal tanpa pembayaran', () => {
    const s = bon(base());
    const remove: BookkeepingAction = { type: 'inventory/delete', id: item(s).id };
    expect(applyBookkeepingAction(s, remove).feedback.ok).toBe(false);
    const cancelled = run(s, { type: 'debt/cancel', id: s.debts[0].id });
    expect(applyBookkeepingAction(cancelled, remove).feedback.ok).toBe(true);
  });
});

describe('koreksi menjadi belanja', () => {
  it('retur terhubung yang dikoreksi menjadi belanja ikut dirata-rata', () => {
    const b = base();
    const returned = run(b, {
      type: 'transaction/add',
      input: { date: '2026-12-28', kind: 'keluar', category: 'Retur & Refund Pelanggan', amount: 25000, accountId: b.accounts[0].id, inventoryItemId: item(b).id, quantity: 10 },
    });
    expect(item(returned).costPrice).toBe(10000);
    const fixed = run(returned, {
      type: 'transaction/update',
      id: returned.transactions[0].id,
      patch: { category: 'Belanja Stok Barang', amount: 200000, isReturn: false },
    });
    expect(item(fixed)).toMatchObject({ stock: 20, costPrice: 15000 });
  });
});

describe('pembayaran bon barang', () => {
  it('tidak bisa dihubungkan ke stok lagi', () => {
    let s = bon(base());
    s = run(s, { type: 'debt/recordPayment', input: { debtId: s.debts[0].id, amount: 50000, date: '2026-12-28', accountId: s.accounts[0].id } });
    const result = applyBookkeepingAction(s, {
      type: 'transaction/update',
      id: s.transactions[0].id,
      patch: { category: 'Penjualan Retail Perhiasan', inventoryItemId: item(s).id, quantity: 5 },
    });
    expect(result.feedback.ok).toBe(false);
    expect(item(result.state).stock).toBe(5);
  });
});

describe('beli peralatan', () => {
  const asset = { name: 'Etalase', category: 'Etalase & Furnitur', purchaseDate: '2026-12-28', purchasePrice: 500000, condition: 'Baik' as const };
  it('baru dibeli mencatat uang keluar, sudah dimiliki tidak', () => {
    const s = createEmptyState();
    expect(run(s, { type: 'asset/add', asset }).transactions).toHaveLength(0);
    const paid = run(s, { type: 'asset/add', asset, paidFromAccountId: s.accounts[0].id });
    expect(paid.transactions[0]).toMatchObject({ kind: 'keluar', amount: 500000, subcategory: 'Beli Peralatan' });
  });
  it('tanggal masa depan menolak keduanya', () => {
    const s = createEmptyState();
    const result = applyBookkeepingAction(s, { type: 'asset/add', asset: { ...asset, purchaseDate: '2062-01-01' }, paidFromAccountId: s.accounts[0].id });
    expect(result.feedback.ok).toBe(false);
    expect(result.state.fixedAssets).toHaveLength(0);
  });
});
