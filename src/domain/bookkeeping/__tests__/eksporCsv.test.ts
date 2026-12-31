import { describe, expect, it } from 'vitest';
import { createEmptyState } from '../../../data/seedData';
import { getMonthlySummary } from '../../../utils/analytics';
import { buildTransactionsCsv } from '../../../utils/transactionsCsv';
import { BookkeepingState, Transaction } from '../../../types/bookkeeping';

let n = 0;
const tx = (p: Partial<Transaction>) =>
  ({ id: `t${++n}`, date: '2026-12-01', kind: 'masuk', category: 'Penjualan Barang', amount: 0, accountId: 'a', createdAt: '', ...p }) as Transaction;

describe('A8: CSV sama dengan angka layar', () => {
  const state: BookkeepingState = {
    ...createEmptyState(),
    debts: [{ id: 'd', direction: 'piutang', counterparty: 'Ani', title: 'x', totalAmount: 200000, dueDate: '2026-12-31', createdDate: '2026-12-01', payments: [], inventoryItemId: 'i', quantity: 2, unitCost: 60000 }],
    goldItems: [{ id: 'g', date: '2026-12-01', description: 'emas', cost: 500000, accountId: 'a', sellerName: 'Rina', createdAt: '' }],
    transactions: [
      tx({ amount: 100000, inventoryItemId: 'i', quantity: 1, unitCost: 60000 }),
      tx({ amount: 100000, debtId: 'd' }),
      tx({ kind: 'keluar', category: 'Retur & Refund Pelanggan', amount: 100000, inventoryItemId: 'i', quantity: 1, unitCost: 60000, isReturn: true }),
      tx({ reference: 'REKONSILIASI', counterparty: 'Penyesuaian Cek Saldo', amount: 7000 }),
      tx({ kind: 'modal', amount: 9000 }),
    ],
  };
  // Tidak ada koma di dalam teks uji, jadi pemisahan sederhana cukup.
  const [header, ...lines] = buildTransactionsCsv(state).split('\n');
  const rows = lines.map((line) => Object.fromEntries(line.split(',').map((v, i) => [header.split(',')[i], v])));
  const sum = (filter: (r: Record<string, string>) => boolean, col = 'Nominal') =>
    rows.filter(filter).reduce((s, r) => s + Number(r[col]), 0);

  it('jumlah per kelompok dan modal cocok dengan ringkasan bulan', () => {
    const m = getMonthlySummary(state, '2026-12');
    expect(sum((r) => r.Kelompok === 'usaha' && r.Jenis === 'masuk')).toBe(m.incomeTotal);
    expect(sum((r) => r.Kelompok === 'usaha' && r.Jenis === 'keluar')).toBe(m.expenseTotal);
    expect(sum((r) => r.Kelompok === 'penyesuaian')).toBe(m.cashAdjustment);
    expect(sum((r) => r.Kelompok === 'modal')).toBe(m.capitalAdded);
    expect(sum((r) => r.Kelompok === 'usaha', 'HPP Total')).toBe(m.cogsTotal);
    expect(sum((r) => r.Kelompok === 'emas')).toBe(500000);
    expect(rows.find((r) => r.Kelompok === 'emas')?.['Pelanggan/Pemasok']).toBe('"Rina"');
  });
});
