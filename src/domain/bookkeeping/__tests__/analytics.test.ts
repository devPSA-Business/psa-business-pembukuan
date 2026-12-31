import { describe, expect, it } from 'vitest';
import { BookkeepingState } from '../../../types/bookkeeping';
import {
  getAccountBalance,
  getAllAccountBalances,
  getMonthlySummary,
  getNetWorth,
  getRecentCashflowSeries,
  getTotalCash,
  getTotalPayables,
  getTotalReceivables,
  needsBackupReminder,
} from '../../../utils/analytics';

function makeBaseState(): BookkeepingState {
  return {
    businessName: 'Test Jewelry',
    usingSampleData: false,
    goldItems: [],
    goldSales: [],
    accounts: [
      { id: 'acc_cash', name: 'Laci Tunai', type: 'tunai', openingBalance: 1_000_000 },
      { id: 'acc_bank', name: 'BCA Usaha', type: 'bank', openingBalance: 5_000_000 },
    ],
    transactions: [
      {
        id: 't1',
        date: '2026-12-01',
        kind: 'masuk',
        category: 'Penjualan Retail Perhiasan',
        subcategory: 'Cincin',
        amount: 2_000_000,
        accountId: 'acc_cash',
        createdAt: '2026-12-01T10:00:00.000Z',
      },
      {
        id: 't2',
        date: '2026-12-02',
        kind: 'keluar',
        category: 'Belanja Stok Barang',
        subcategory: 'Stok Cincin & Gelang',
        amount: 1_500_000,
        accountId: 'acc_bank',
        createdAt: '2026-12-02T10:00:00.000Z',
      },
      {
        id: 't3',
        date: '2026-12-03',
        kind: 'keluar',
        category: 'Biaya Operasional Toko',
        subcategory: 'Listrik',
        amount: 300_000,
        accountId: 'acc_cash',
        createdAt: '2026-12-03T10:00:00.000Z',
      },
      {
        id: 't4',
        date: '2026-12-04',
        kind: 'transfer',
        category: 'Pindah Saldo Internal',
        amount: 500_000,
        accountId: 'acc_cash',
        toAccountId: 'acc_bank',
        createdAt: '2026-12-04T10:00:00.000Z',
      },
      {
        id: 't5',
        date: '2026-12-05',
        kind: 'modal',
        category: 'Tambah Modal',
        amount: 1_000_000,
        accountId: 'acc_bank',
        createdAt: '2026-12-05T10:00:00.000Z',
      },
      {
        id: 't6',
        date: '2026-12-06',
        kind: 'prive',
        category: 'Ambil Pribadi',
        amount: 400_000,
        accountId: 'acc_cash',
        createdAt: '2026-12-06T10:00:00.000Z',
      },
      {
        id: 't7_void',
        date: '2026-12-07',
        kind: 'masuk',
        category: 'Jasa Perawatan & Peremajaan',
        amount: 999_000,
        accountId: 'acc_cash',
        voided: true,
        voidReason: 'Salah input',
        createdAt: '2026-12-07T10:00:00.000Z',
      },
    ],
    debts: [
      {
        id: 'd1',
        direction: 'piutang',
        counterparty: 'Ibu Sari',
        title: 'Sepuh Gelang',
        totalAmount: 1_000_000,
        createdDate: '2026-12-01',
        dueDate: '2026-12-25',
        status: 'aktif',
        payments: [
          { id: 'p1', date: '2026-12-02', amount: 300_000, accountId: 'acc_cash', voided: false },
          { id: 'p2', date: '2026-12-03', amount: 200_000, accountId: 'acc_cash', voided: true },
        ],
      },
      {
        id: 'd2',
        direction: 'hutang',
        counterparty: 'Supplier Perak',
        title: 'Stok Kalung',
        totalAmount: 800_000,
        createdDate: '2026-12-01',
        dueDate: '2026-12-28',
        status: 'aktif',
        payments: [],
      },
      {
        id: 'd3_cancelled',
        direction: 'piutang',
        counterparty: 'Batal Test',
        title: 'Dibatalkan',
        totalAmount: 5_000_000,
        createdDate: '2026-12-01',
        dueDate: '2026-12-10',
        status: 'dibatalkan',
        payments: [],
      },
    ],
    inventory: [
      {
        id: 'i1',
        name: 'Cincin Perak 925',
        group: 'barang_dagangan',
        stock: 4,
        unit: 'pcs',
        minStock: 2,
        costPrice: 250_000,
        lastMovedDate: '2026-12-01',
      },
    ],
    fixedAssets: [
      {
        id: 'a1',
        name: 'Mesin Ultrasonic',
        category: 'Peralatan Jasa',
        purchaseDate: '2026-01-10',
        purchasePrice: 2_000_000,
        condition: 'Baik',
      },
      {
        id: 'a2_inactive',
        name: 'Etalase Rusak',
        category: 'Display',
        purchaseDate: '2024-01-10',
        purchasePrice: 1_000_000,
        condition: 'Tidak Aktif',
      },
    ],
    reconciliations: [],
    closedMonths: [],
    contacts: [],
  };
}

describe('analytics core calculations', () => {
  it('computes single and batched account balances consistently excluding voided tx', () => {
    const state = makeBaseState();
    // Cash: 1,000,000 + 2,000,000 (masuk) - 300,000 (keluar) - 500,000 (transfer out) - 400,000 (prive) = 1,800,000
    // Bank: 5,000,000 - 1,500,000 (keluar) + 500,000 (transfer in) + 1,000,000 (modal) = 5,000,000
    const map = getAllAccountBalances(state);
    expect(map.acc_cash).toBe(1_800_000);
    expect(map.acc_bank).toBe(5_000_000);
    expect(getAccountBalance(state, 'acc_cash')).toBe(1_800_000);
    expect(getAccountBalance(state, 'acc_bank')).toBe(5_000_000);
    expect(getTotalCash(state)).toBe(6_800_000);
  });

  it('excludes transfer, modal, prive, and voided tx from monthly operating surplus', () => {
    const state = makeBaseState();
    const summary = getMonthlySummary(state, '2026-12');
    expect(summary.incomeTotal).toBe(2_000_000);
    expect(summary.stockPurchaseExpense).toBe(1_500_000);
    expect(summary.operatingExpense).toBe(300_000);
    expect(summary.expenseTotal).toBe(1_800_000);
    expect(summary.cashSurplus).toBe(200_000);
    expect(summary.operatingCashSurplus).toBe(1_700_000);
    expect(summary.capitalAdded).toBe(1_000_000);
    expect(summary.privateDrawings).toBe(400_000);
    expect(summary.transfersTotal).toBe(500_000);
  });

  it('excludes voided payments and cancelled debts from receivables/payables and net worth', () => {
    const state = makeBaseState();
    // Receivable d1: 1,000,000 - 300,000 (voided 200k ignored) = 700,000. d3_cancelled ignored.
    expect(getTotalReceivables(state)).toBe(700_000);
    expect(getTotalPayables(state)).toBe(800_000);
    // NetWorth = 6,800,000 (cash) + 1,000,000 (inv) + 700,000 (rec) + 2,000,000 (active fixed) - 800,000 (pay) = 9,700,000
    expect(getNetWorth(state)).toBe(9_700_000);
  });

  it('aggregates cashflow series in a single pass matching monthly summaries', () => {
    const state = makeBaseState();
    const series = getRecentCashflowSeries(state, 3, '2026-12');
    expect(series).toHaveLength(3);
    expect(series[0].monthKey).toBe('2026-10');
    expect(series[0].income).toBe(0);
    expect(series[2]).toEqual({
      monthKey: '2026-12',
      income: 2_000_000,
      expense: 1_800_000,
      net: 200_000,
    });
  });

  it('computes honest linked HPP, gross margin, and separates customer returns from operating expenses', () => {
    const state = makeBaseState();
    state.transactions.push(
      {
        id: 't_linked_sale',
        date: '2026-12-10',
        kind: 'masuk',
        category: 'Penjualan Retail Perhiasan',
        amount: 1_000_000,
        accountId: 'acc_cash',
        inventoryItemId: 'i1',
        quantity: 2,
        unitCost: 250_000,
        createdAt: '2026-12-10T10:00:00.000Z',
      },
      {
        id: 't_return',
        date: '2026-12-11',
        kind: 'keluar',
        category: 'Retur & Refund Pelanggan',
        amount: 500_000,
        accountId: 'acc_cash',
        inventoryItemId: 'i1',
        quantity: 1,
        unitCost: 250_000,
        isReturn: true,
        createdAt: '2026-12-11T10:00:00.000Z',
      }
    );

    const summary = getMonthlySummary(state, '2026-12');
    // Linked sales: 1,000,000 - 500,000 return = 500,000
    // Linked COGS: (2 * 250,000) - (1 * 250,000) = 250,000
    // Gross profit: 250,000 (50% margin)
    expect(summary.returnTotal).toBe(500_000);
    expect(summary.operatingExpense).toBe(300_000);
    expect(summary.stockPurchaseExpense).toBe(1_500_000);
    expect(summary.linkedSalesIncome).toBe(500_000);
    expect(summary.cogsTotal).toBe(250_000);
    expect(summary.grossProfitLinked).toBe(250_000);
    expect(summary.grossMarginPct).toBe(50);
    expect(summary.unlinkedRetailCount).toBe(1); // t1 is unlinked
  });
});

describe('backup reminder coverage', () => {
  it('reminds when the book contains inventory even without transactions or gold', () => {
    const state = makeBaseState();
    state.transactions = [];
    state.goldItems = [];
    state.inventory = [{ ...state.inventory[0], stock: 0 }];
    state.fixedAssets = [];
    expect(needsBackupReminder(state, null)).toBe(true);
  });

  it('reminds when the book contains fixed assets even without transactions or gold', () => {
    const state = makeBaseState();
    state.transactions = [];
    state.goldItems = [];
    state.inventory = [];
    state.fixedAssets = [state.fixedAssets[0]];
    expect(needsBackupReminder(state, null)).toBe(true);
  });

  it('does not remind for a genuinely empty book', () => {
    const state = makeBaseState();
    state.transactions = [];
    state.goldItems = [];
    state.inventory = [];
    state.fixedAssets = [];
    expect(needsBackupReminder(state, null)).toBe(false);
  });
});
