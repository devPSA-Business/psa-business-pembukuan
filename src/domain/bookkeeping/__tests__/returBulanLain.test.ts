import { describe, expect, it } from 'vitest';
import { createEmptyState } from '../../../data/seedData';
import { BookkeepingState, Transaction } from '../../../types/bookkeeping';
import { getMonthlySummary } from '../../../utils/analytics';
import { buildTransactionsCsv } from '../../../utils/transactionsCsv';

const line = (id: string, date: string, kind: 'masuk' | 'keluar', amount: number, unitCost: number): Transaction => ({
  id,
  date,
  kind,
  category: kind === 'masuk' ? 'Penjualan Barang' : 'Retur & Refund Pelanggan',
  isReturn: kind === 'keluar',
  amount,
  accountId: 'acc_tunai',
  inventoryItemId: 'inv_1',
  quantity: 1,
  unitCost,
  createdAt: `${date}T03:00:00Z`,
});

const book = (...transactions: Transaction[]): BookkeepingState => ({ ...createEmptyState(), transactions });

describe('A1: retur atas penjualan bulan sebelumnya mengurangi bulan retur', () => {
  const s = book(
    line('jual', '2026-11-20', 'masuk', 100_000, 60_000),
    line('retur', '2026-12-05', 'keluar', 100_000, 60_000)
  );

  it('bulan retur bernilai minus dan bulan jual tidak berubah', () => {
    expect(getMonthlySummary(s, '2026-12')).toMatchObject({
      linkedSalesIncome: -100_000,
      cogsTotal: -60_000,
      grossProfitLinked: -40_000,
      grossMarginPct: null,
    });
    expect(getMonthlySummary(s, '2026-11')).toMatchObject({ linkedSalesIncome: 100_000, cogsTotal: 60_000 });
  });

  it('jumlah HPP Total di CSV sama dengan layar', () => {
    const [header, ...rows] = buildTransactionsCsv(s, { from: '2026-12-01', to: '2026-12-31' } as never).split('\n');
    const col = header.split(',').indexOf('HPP Total');
    const total = rows.reduce((sum, r) => sum + Number(r.split(',')[col] || 0), 0);
    expect(total).toBe(getMonthlySummary(s, '2026-12').cogsTotal);
  });

  it('margin disembunyikan bila modal bulan itu minus walau omzet masih positif', () => {
    const campur = book(
      line('a', '2026-12-02', 'masuk', 500_000, 100_000),
      line('b', '2026-12-03', 'keluar', 450_000, 400_000)
    );
    expect(getMonthlySummary(campur, '2026-12')).toMatchObject({ cogsTotal: -300_000, grossMarginPct: null });
  });
});
