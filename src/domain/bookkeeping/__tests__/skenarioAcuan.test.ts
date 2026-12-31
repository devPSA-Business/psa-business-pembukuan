import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createEmptyState } from '../../../data/seedData';
import { BookkeepingState } from '../../../types/bookkeeping';
import { getAccountBalance, getMonthlySummary } from '../../../utils/analytics';
import { monthCsvPeriod } from '../../../utils/csv';
import { buildTransactionsCsv } from '../../../utils/transactionsCsv';
import { mergeBackups } from '../merge';
import { parseAndMigrateBookkeepingData } from '../migrations';
import { BookkeepingAction, applyBookkeepingAction } from '../reducer';

// Skenario acuan: angka di bawah dihitung tangan, bukan disalin dari keluaran aplikasi.
let clock = Date.parse('2026-12-20T03:00:00.000Z');
beforeAll(() => void vi.useFakeTimers());
afterAll(() => void vi.useRealTimers());

function apply(state: BookkeepingState, action: BookkeepingAction) {
  vi.setSystemTime((clock += 1000));
  const res = applyBookkeepingAction(state, action);
  if (!res.feedback.ok) throw new Error(res.feedback.message);
  return res.state;
}

function scenario() {
  let s = createEmptyState();
  const [kas, bank] = s.accounts;
  kas.openingBalance = 1_000_000;
  s = apply(s, {
    type: 'inventory/add',
    item: { name: 'Cincin Uji', group: 'barang_dagangan', stock: 10, unit: 'pcs', minStock: 0, costPrice: 10_000, sellPrice: 25_000, lastMovedDate: '2026-11-01' },
  });
  const cincin = s.inventory[0].id;
  const sale = { category: 'Penjualan Retail Perhiasan', accountId: kas.id, inventoryItemId: cincin, unitCost: 10_000 };

  // November: jual tunai 2 cincin, lalu bon 4 cincin dengan DP.
  s = apply(s, { type: 'transaction/add', input: { ...sale, date: '2026-11-05', kind: 'masuk', amount: 50_000, quantity: 2 } });
  s = apply(s, {
    type: 'debt/add',
    input: { direction: 'piutang', counterparty: 'Ani', title: '4 cincin', totalAmount: 100_000, createdDate: '2026-11-10', dueDate: '2026-12-31', inventoryItemId: cincin, quantity: 4, initialPayment: 25_000, initialAccountId: kas.id },
  });

  // Desember: cicilan, retur 1 cincin dari penjualan November, transfer, emas, cocok kas, batal.
  s = apply(s, { type: 'debt/recordPayment', input: { debtId: s.debts[0].id, amount: 50_000, date: '2026-12-02', accountId: kas.id } });
  s = apply(s, {
    type: 'transaction/add',
    input: { date: '2026-12-03', kind: 'keluar', category: 'Retur & Refund Pelanggan', amount: 25_000, accountId: kas.id, inventoryItemId: cincin, quantity: 1, unitCost: 10_000, isReturn: true },
  });
  s = apply(s, { type: 'transaction/add', input: { date: '2026-12-04', kind: 'transfer', category: 'Pindah Kas', amount: 200_000, accountId: kas.id, toAccountId: bank.id } });
  s = apply(s, { type: 'gold/buy', input: { date: '2026-12-05', accountId: kas.id, sellerName: 'Rina', items: [{ description: 'cincin emas', cost: 500_000 }] } });
  s = apply(s, { type: 'gold/sell', input: { date: '2026-12-06', accountId: bank.id, itemIds: [s.goldItems[0].id], amount: 560_000 } });
  s = apply(s, { type: 'transaction/add', input: { date: '2026-12-07', kind: 'keluar', category: 'Operasional Toko', amount: 30_000, accountId: kas.id } });
  s = apply(s, { type: 'transaction/void', id: s.transactions[0].id, reason: 'salah catat' });
  // Kas tercatat 400.000; uang fisik 390.000.
  s = apply(s, { type: 'reconciliation/record', input: { accountId: kas.id, actualBalance: 390_000, date: '2026-12-08', reason: 'hitung laci', createAdjustmentTx: true } });
  return { s, kas: kas.id, bank: bank.id, kasName: kas.name, bankName: bank.name };
}

/** Pembaca CSV kecil: sel berkutip boleh berisi koma dan kutip ganda. */
function readCsv(text: string) {
  const [header, ...rows] = text.split('\n').map((line) =>
    [...line.matchAll(/(?:^|,)("(?:[^"]|"")*"|[^,]*)/g)].map((m) => m[1].replace(/^"|"$/g, '').replace(/""/g, '"'))
  );
  return rows.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i]])));
}

const sum = (rows: Record<string, string>[], filter: (r: Record<string, string>) => boolean, col = 'Nominal') =>
  rows.filter((r) => r.Status === 'Aktif' && filter(r)).reduce((total, r) => total + Number(r[col]), 0);

describe('skenario acuan: layar, CSV, saldo, stok', () => {
  const { s, kas, bank, kasName, bankName } = scenario();

  it('angka layar per bulan', () => {
    expect(getMonthlySummary(s, '2026-11')).toMatchObject({ incomeTotal: 75_000, expenseTotal: 0, cogsTotal: 30_000, grossProfitLinked: 45_000 });
    expect(getMonthlySummary(s, '2026-12')).toMatchObject({
      incomeTotal: 50_000, expenseTotal: 25_000, cashSurplus: 25_000, cashAdjustment: -10_000,
      cogsTotal: 10_000, grossProfitLinked: 15_000, goldSales: 560_000, goldCost: 500_000, goldProfit: 60_000,
    });
    expect([getAccountBalance(s, kas), getAccountBalance(s, bank)]).toEqual([390_000, 760_000]);
    expect(s.inventory[0].stock).toBe(5); // 10 - 2 - 4 + 1
  });

  it.each(['2026-11', '2026-12'])('CSV %s sama dengan layar', (month) => {
    const rows = readCsv(buildTransactionsCsv(s, monthCsvPeriod(month)));
    const m = getMonthlySummary(s, month);
    expect(sum(rows, (r) => r.Kelompok === 'usaha' && r.Jenis === 'masuk')).toBe(m.incomeTotal);
    expect(sum(rows, (r) => r.Kelompok === 'usaha' && r.Jenis === 'keluar')).toBe(m.expenseTotal);
    expect(sum(rows, (r) => r.Kelompok === 'usaha', 'HPP Total')).toBe(m.cogsTotal);
    const adjustment = sum(rows, (r) => r.Kelompok === 'penyesuaian' && r.Jenis === 'masuk') - sum(rows, (r) => r.Kelompok === 'penyesuaian' && r.Jenis === 'keluar');
    expect(adjustment).toBe(m.cashAdjustment);
  });

  it('saldo yang dihitung ulang dari CSV penuh sama dengan saldo layar', () => {
    const rows = readCsv(buildTransactionsCsv(s));
    const fromCsv = (name: string, opening: number) =>
      opening +
      sum(rows, (r) => r.Akun === name && (r.Jenis === 'masuk' || r.Jenis === 'modal')) -
      sum(rows, (r) => r.Akun === name && ['keluar', 'prive', 'transfer'].includes(r.Jenis)) +
      sum(rows, (r) => r['Akun Tujuan'] === name);
    expect(fromCsv(kasName, 1_000_000)).toBe(getAccountBalance(s, kas));
    expect(fromCsv(bankName, 0)).toBe(getAccountBalance(s, bank));
  });

  it('pulih dari cadangan lalu digabung dua kali tidak mengubah angka', () => {
    const restored = parseAndMigrateBookkeepingData(JSON.parse(JSON.stringify(s)));
    if (!restored.ok) throw new Error(restored.error);
    const once = mergeBackups(createEmptyState(), restored.data.state).mergedState;
    const twice = mergeBackups(mergeBackups(s, restored.data.state).mergedState, restored.data.state).mergedState;
    for (const book of [restored.data.state, twice]) {
      expect(buildTransactionsCsv(book)).toBe(buildTransactionsCsv(s));
      expect([getAccountBalance(book, kas), getAccountBalance(book, bank), book.inventory[0].stock]).toEqual([390_000, 760_000, 5]);
    }
    // Buku kosong punya saldo awal 0, jadi hanya angka laporan yang dibandingkan.
    expect(getMonthlySummary(once, '2026-12').cashSurplus).toBe(25_000);
  });
});
