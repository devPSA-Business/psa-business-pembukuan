import { describe, expect, it } from 'vitest';
import { getContactStats } from '../../../utils/contactStats';
import { DebtItem, GoldItem, Transaction } from '../../../types/bookkeeping';

const tx = (p: Partial<Transaction>) =>
  ({ id: 'x', date: '2026-12-01', kind: 'masuk', category: 'Penjualan Barang', amount: 0, accountId: 'a', counterparty: 'Ani', createdAt: '', ...p }) as Transaction;
const debt = (direction: DebtItem['direction'], totalAmount: number) =>
  ({ id: direction, direction, counterparty: 'ani ', totalAmount, payments: [] }) as unknown as DebtItem;

describe('A9: ringkasan kontak', () => {
  it('memisahkan masuk, keluar, piutang, utang; refund mengurangi masuk', () => {
    const stats = getContactStats(
      [tx({ amount: 100000 }), tx({ kind: 'keluar', amount: 30000, isReturn: true }), tx({ kind: 'keluar', category: 'Belanja Stok Barang', amount: 20000 }), tx({ amount: 9, voided: true })],
      [debt('piutang', 50000), debt('hutang', 70000)],
      []
    );
    expect(stats.get('ani')).toEqual({ txCount: 3, moneyIn: 70000, moneyOut: 20000, receivable: 50000, payable: 70000 });
  });
});

describe('ringkasan kontak: Beli Emas', () => {
  const gold = (p: Partial<GoldItem>) =>
    ({ id: 'g', date: '2026-12-01', description: 'Cincin', cost: 500000, accountId: 'a', sellerName: 'Ani ', createdAt: '', ...p }) as GoldItem;

  it('uang beli emas dari penjual dihitung sebagai keluar; yang batal tidak', () => {
    const stats = getContactStats([], [], [gold({}), gold({ id: 'batal', voided: true }), gold({ id: 'anonim', sellerName: undefined })]);
    expect(stats.get('ani')).toEqual({ txCount: 1, moneyIn: 0, moneyOut: 500000, receivable: 0, payable: 0 });
    expect(stats.size).toBe(1);
  });
});
