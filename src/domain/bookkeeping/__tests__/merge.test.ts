import { describe, expect, it } from 'vitest';
import { BookkeepingState } from '../../../types/bookkeeping';
import { getAccountBalance, getTotalReceivables } from '../../../utils/analytics';
import { parseAndMigrateBookkeepingData } from '../migrations';
import { applyBookkeepingAction } from '../reducer';
import { mergeBackups } from '../merge';
import { formatDateTimeID, formatMonthID } from '../../../utils/format';
import { readBackupText } from '../backupPreview';

function baseState(): BookkeepingState {
  return {
    businessName: 'PSA-Business',
    usingSampleData: false,
    goldItems: [],
    goldSales: [],
    accounts: [
      {
        id: 'acc_cash',
        name: 'Laci Tunai',
        type: 'tunai',
        openingBalance: 1_000_000,
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
      {
        id: 'acc_bank',
        name: 'BCA Usaha',
        type: 'bank',
        openingBalance: 2_000_000,
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
    ],
    transactions: [],
    debts: [],
    inventory: [
      {
        id: 'inv_1',
        name: 'Cincin Perak 925',
        group: 'barang_dagangan',
        stock: 10,
        openingStock: 10,
        unit: 'pcs',
        minStock: 2,
        costPrice: 200_000,
        sellPrice: 400_000,
        lastMovedDate: '2026-12-01',
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
    ],
    stockMovements: [],
    fixedAssets: [],
    reconciliations: [],
    closedMonths: [],
    contacts: [],
  };
}

describe('Smart Merge (offline-first sync tanpa server)', () => {
  it('1. idempotent: merge(A, A) === A dan merge(merge(A, B), B) === merge(A, B)', () => {
    const a = baseState();
    const b = baseState();
    a.transactions.push({
      id: 'tx_a1',
      date: '2026-12-02',
      kind: 'masuk',
      category: 'Penjualan Retail Perhiasan',
      amount: 300_000,
      accountId: 'acc_cash',
      createdAt: '2026-12-02T08:00:00.000Z',
      updatedAt: '2026-12-02T08:00:00.000Z',
      deviceId: 'dev_A',
    });
    b.transactions.push({
      id: 'tx_b1',
      date: '2026-12-02',
      kind: 'keluar',
      category: 'Operasional Toko',
      amount: 50_000,
      accountId: 'acc_cash',
      createdAt: '2026-12-02T09:00:00.000Z',
      updatedAt: '2026-12-02T09:00:00.000Z',
      deviceId: 'dev_B',
    });

    const aa = mergeBackups(a, a, { nowIso: '2026-12-05T00:00:00.000Z' });
    expect(aa.mergedState).toEqual(a);

    const ab = mergeBackups(a, b, { nowIso: '2026-12-05T00:00:00.000Z' });
    const abb = mergeBackups(ab.mergedState, b, { nowIso: '2026-12-05T00:00:00.000Z' });
    expect(abb.mergedState).toEqual(ab.mergedState);

    // Komutatif pada angka akuntansi
    const ba = mergeBackups(b, a, { nowIso: '2026-12-05T00:00:00.000Z' });
    expect(getAccountBalance(ab.mergedState, 'acc_cash')).toBe(
      getAccountBalance(ba.mergedState, 'acc_cash')
    );
  });

  it('2. transaksi & pembayaran paralel dari A dan B tidak saling menghilangkan', () => {
    const a = baseState();
    const b = baseState();
    const sharedDebt = {
      id: 'd1',
      direction: 'piutang' as const,
      counterparty: 'Ibu Sari',
      title: 'Sepuh Gelang',
      totalAmount: 1_000_000,
      createdDate: '2026-12-01',
      dueDate: '2026-12-20',
      status: 'aktif' as const,
      payments: [],
      updatedAt: '2026-12-01T00:00:00.000Z',
    };
    a.debts = [{ ...sharedDebt, payments: [{ id: 'p_a', date: '2026-12-02', amount: 200_000, accountId: 'acc_cash', transactionId: 'tx_pa' }] }];
    a.transactions = [{ id: 'tx_pa', date: '2026-12-02', kind: 'masuk', category: 'DP & Pelunasan', amount: 200_000, accountId: 'acc_cash', debtId: 'd1', createdAt: '2026-12-02T08:00:00.000Z' }];

    b.debts = [{ ...sharedDebt, payments: [{ id: 'p_b', date: '2026-12-03', amount: 300_000, accountId: 'acc_bank', transactionId: 'tx_pb' }] }];
    b.transactions = [{ id: 'tx_pb', date: '2026-12-03', kind: 'masuk', category: 'DP & Pelunasan', amount: 300_000, accountId: 'acc_bank', debtId: 'd1', createdAt: '2026-12-03T08:00:00.000Z' }];

    const res = mergeBackups(a, b, { nowIso: '2026-12-05T00:00:00.000Z' });
    expect(res.mergedState.transactions).toHaveLength(2);
    expect(res.mergedState.debts[0].payments).toHaveLength(2);
    expect(getAccountBalance(res.mergedState, 'acc_cash')).toBe(1_200_000);
    expect(getAccountBalance(res.mergedState, 'acc_bank')).toBe(2_300_000);
    expect(getTotalReceivables(res.mergedState)).toBe(500_000);
  });

  it('3. stok paralel: A jual 3 dan B jual 2 dari stok awal 10 -> wajib 5 (bukan 7 atau 8)', () => {
    const a = baseState();
    const b = baseState();

    const saleA = applyBookkeepingAction(a, {
      type: 'transaction/add',
      input: {
        date: '2026-12-02',
        kind: 'masuk',
        category: 'Penjualan Retail Perhiasan',
        amount: 1_200_000,
        accountId: 'acc_cash',
        inventoryItemId: 'inv_1',
        quantity: 3,
      },
    }).state;
    saleA.stockMovements = saleA.stockMovements!.map((m) => ({ ...m, deviceId: 'dev_A' }));

    const saleB = applyBookkeepingAction(b, {
      type: 'transaction/add',
      input: {
        date: '2026-12-02',
        kind: 'masuk',
        category: 'Penjualan Retail Perhiasan',
        amount: 800_000,
        accountId: 'acc_bank',
        inventoryItemId: 'inv_1',
        quantity: 2,
      },
    }).state;
    saleB.stockMovements = saleB.stockMovements!.map((m) => ({ ...m, deviceId: 'dev_B' }));

    const res = mergeBackups(saleA, saleB, { nowIso: '2026-12-05T00:00:00.000Z' });
    expect(res.mergedState.inventory[0].stock).toBe(5);
    expect(res.warnings.some((w) => w.code === 'multi_device_stock')).toBe(true);
  });

  it('4. dominasi voided: item di-void di A lalu digabung versi aktif lama dari B tetap voided', () => {
    const a = baseState();
    const b = baseState();
    a.transactions = [
      {
        id: 'tx_1',
        date: '2026-12-02',
        kind: 'masuk',
        category: 'Penjualan Retail Perhiasan',
        amount: 400_000,
        accountId: 'acc_cash',
        voided: true,
        voidReason: 'Salah ketik',
        voidedAt: '2026-12-02T10:00:00.000Z',
        createdAt: '2026-12-02T08:00:00.000Z',
        updatedAt: '2026-12-02T10:00:00.000Z',
      },
    ];
    b.transactions = [
      {
        id: 'tx_1',
        date: '2026-12-02',
        kind: 'masuk',
        category: 'Penjualan Retail Perhiasan',
        amount: 400_000,
        accountId: 'acc_cash',
        createdAt: '2026-12-02T08:00:00.000Z',
        updatedAt: '2026-12-03T12:00:00.000Z', // lebih baru tapi masih aktif
      },
    ];

    const res = mergeBackups(a, b, { nowIso: '2026-12-05T00:00:00.000Z' });
    expect(res.mergedState.transactions[0].voided).toBe(true);
    expect(getAccountBalance(res.mergedState, 'acc_cash')).toBe(1_000_000);
  });

  it('5. tombstone master: kontak dihapus di A tidak hidup kembali dari B', () => {
    const a = baseState();
    const b = baseState();
    a.contacts = [
      {
        id: 'cnt_1',
        type: 'pelanggan',
        name: 'Ibu Ratna',
        deletedAt: '2026-12-03T10:00:00.000Z',
        updatedAt: '2026-12-03T10:00:00.000Z',
      },
    ];
    b.contacts = [
      {
        id: 'cnt_1',
        type: 'pelanggan',
        name: 'Ibu Ratna',
        updatedAt: '2026-12-01T10:00:00.000Z',
      },
    ];

    const res = mergeBackups(a, b, { nowIso: '2026-12-05T00:00:00.000Z' });
    expect(res.mergedState.contacts[0].deletedAt).toBe('2026-12-03T10:00:00.000Z');
  });

  it('6. migrasi v3 tanpa updatedAt berhasil digabung dengan v4', () => {
    const v3Envelope = {
      schemaVersion: 3,
      savedAt: '2026-12-01T00:00:00.000Z',
      state: {
        businessName: 'Toko v3',
        accounts: [{ id: 'acc_cash', name: 'Laci Tunai', type: 'tunai', openingBalance: 1_000_000 }],
        transactions: [],
        debts: [],
        inventory: [
          {
            id: 'inv_1',
            name: 'Cincin Perak 925',
            group: 'barang_dagangan',
            stock: 10,
            unit: 'pcs',
            minStock: 2,
            costPrice: 200_000,
            lastMovedDate: '2026-12-01',
          },
        ],
        fixedAssets: [],
        reconciliations: [],
        closedMonths: [{ monthKey: '2026-11', closedAt: '2026-12-01' }],
        contacts: [{ id: 'cnt_1', type: 'pelanggan', name: 'Nama Lama' }],
        usingSampleData: false,
      },
    };
    const migrated = parseAndMigrateBookkeepingData(v3Envelope);
    expect(migrated.ok).toBe(true);
    if (!migrated.ok) return;

    const v4 = baseState();
    v4.contacts = [
      { id: 'cnt_1', type: 'pelanggan', name: 'Nama Baru v4', updatedAt: '2026-12-02T00:00:00.000Z' },
    ];
    const res = mergeBackups(migrated.data.state, v4, { nowIso: '2026-12-05T00:00:00.000Z' });
    expect(res.mergedState.contacts[0].name).toBe('Nama Baru v4');
    expect(res.mergedState.closedMonths[0].status).toBe('closed');
    expect(res.mergedState.inventory[0].stock).toBe(10);
  });

  it('7. deteksi anomali: duplikat semantik, clock skew, stok minus, dan dangling ID', () => {
    const a = baseState();
    a.transactions = [
      {
        id: 'tx_dup_1',
        date: '2026-12-02',
        kind: 'masuk',
        category: 'Penjualan Retail Perhiasan',
        amount: 250_000,
        accountId: 'acc_cash',
        counterparty: 'Ibu Ani',
        note: 'Gelang',
        createdAt: '2026-12-02T09:00:00.000Z',
      },
    ];
    const b = baseState();
    b.transactions = [
      {
        id: 'tx_dup_2',
        date: '2026-12-02',
        kind: 'masuk',
        category: 'Penjualan Retail Perhiasan',
        amount: 250_000,
        accountId: 'acc_cash',
        counterparty: 'ibu ani',
        note: 'gelang',
        createdAt: '2026-12-02T09:05:00.000Z',
        updatedAt: '2026-12-10T00:00:00.000Z', // clock skew di masa depan
      },
      {
        id: 'tx_dangling',
        date: '2026-12-02',
        kind: 'masuk',
        category: 'Jasa Perawatan & Peremajaan',
        amount: 50_000,
        accountId: 'acc_hilang',
        createdAt: '2026-12-02T10:00:00.000Z',
      },
    ];
    b.stockMovements = [
      {
        id: 'mv_neg',
        itemId: 'inv_1',
        date: '2026-12-02',
        delta: -12,
        reason: 'sale',
        createdAt: '2026-12-02T10:00:00.000Z',
      },
    ];

    const res = mergeBackups(a, b, { nowIso: '2026-12-05T00:00:00.000Z' });
    expect(res.hasClockSkew).toBe(true);
    const clockWarning = res.warnings.find((w) => w.code === 'clock_skew');
    expect(clockWarning?.detail).toContain(formatDateTimeID('2026-12-10T00:00:00.000Z'));
    expect(clockWarning?.detail).not.toContain('2026-12-10T');
    expect(res.warnings.some((w) => w.code === 'semantic_duplicate')).toBe(true);
    expect(res.warnings.some((w) => w.code === 'negative_stock')).toBe(true);
    expect(res.warnings.some((w) => w.code === 'dangling_ref')).toBe(true);
    expect(res.hasErrors).toBe(true);
  });

  it('8. menolak file rusak dan membedakan file terenkripsi dari JSON korup', () => {
    expect(readBackupText('{rusak').ok).toBe(false);
    const enc = readBackupText(JSON.stringify({ encrypted: true, cipher: 'AES-GCM', payload: 'xxx' }));
    expect(enc.ok).toBe(false);
    if (!enc.ok) {
      expect(enc.encrypted).toBe(true);
      expect(enc.error.toLowerCase()).toContain('terenkripsi');
    }
  });

  it('9. overpayment tagihan terdeteksi saat 2 HP melunasi offline secara paralel', () => {
    const a = baseState();
    const b = baseState();
    const header = {
      id: 'd_over',
      direction: 'piutang' as const,
      counterparty: 'Budi',
      title: 'Cincin Kawin',
      totalAmount: 500_000,
      createdDate: '2026-12-01',
      dueDate: '2026-12-10',
      status: 'aktif' as const,
    };
    a.debts = [{ ...header, payments: [{ id: 'p_1', date: '2026-12-02', amount: 500_000, accountId: 'acc_cash', transactionId: 'tx_1' }] }];
    a.transactions = [{ id: 'tx_1', date: '2026-12-02', kind: 'masuk', category: 'DP & Pelunasan', amount: 500_000, accountId: 'acc_cash', debtId: 'd_over', createdAt: '2026-12-02T08:00:00.000Z' }];

    b.debts = [{ ...header, payments: [{ id: 'p_2', date: '2026-12-02', amount: 500_000, accountId: 'acc_bank', transactionId: 'tx_2' }] }];
    b.transactions = [{ id: 'tx_2', date: '2026-12-02', kind: 'masuk', category: 'DP & Pelunasan', amount: 500_000, accountId: 'acc_bank', debtId: 'd_over', createdAt: '2026-12-02T09:00:00.000Z' }];

    const res = mergeBackups(a, b, { nowIso: '2026-12-05T00:00:00.000Z' });
    expect(res.warnings.some((w) => w.code === 'debt_overpayment')).toBe(true);
  });

  it('10. sinkronisasi silang tx.voided <-> debt.payments[].voided', () => {
    const a = baseState();
    const b = baseState();
    a.transactions = [
      {
        id: 'tx_pay',
        date: '2026-12-02',
        kind: 'masuk',
        category: 'DP & Pelunasan',
        amount: 200_000,
        accountId: 'acc_cash',
        debtId: 'd1',
        voided: true,
        voidedAt: '2026-12-03T10:00:00.000Z',
        createdAt: '2026-12-02T08:00:00.000Z',
      },
    ];
    a.debts = [
      {
        id: 'd1',
        direction: 'piutang',
        counterparty: 'Ani',
        title: 'Cuci',
        totalAmount: 500_000,
        createdDate: '2026-12-01',
        dueDate: '2026-12-20',
        payments: [{ id: 'p1', date: '2026-12-02', amount: 200_000, accountId: 'acc_cash', transactionId: 'tx_pay', voided: false }],
      },
    ];
    b.transactions = [
      {
        id: 'tx_pay',
        date: '2026-12-02',
        kind: 'masuk',
        category: 'DP & Pelunasan',
        amount: 200_000,
        accountId: 'acc_cash',
        debtId: 'd1',
        voided: false,
        createdAt: '2026-12-02T08:00:00.000Z',
      },
    ];
    b.debts = [
      {
        id: 'd1',
        direction: 'piutang',
        counterparty: 'Ani',
        title: 'Cuci',
        totalAmount: 500_000,
        createdDate: '2026-12-01',
        dueDate: '2026-12-20',
        payments: [{ id: 'p1', date: '2026-12-02', amount: 200_000, accountId: 'acc_cash', transactionId: 'tx_pay', voided: false }],
      },
    ];

    const res = mergeBackups(a, b, { nowIso: '2026-12-05T00:00:00.000Z' });
    expect(res.mergedState.transactions[0].voided).toBe(true);
    expect(res.mergedState.debts[0].payments[0].voided).toBe(true);
    expect(res.summary.syncedVoids).toBe(1);
    expect(getTotalReceivables(res.mergedState)).toBe(500_000);
  });

  it('11. migrasi v3 -> v4 ganda pada 2 HP dari snapshot identik menghasilkan stok 10 (bukan 20)', () => {
    const v3Snapshot = {
      schemaVersion: 3,
      savedAt: '2026-12-01T00:00:00.000Z',
      state: {
        businessName: 'PSA-Business',
        accounts: [{ id: 'acc_cash', name: 'Laci', type: 'tunai', openingBalance: 0 }],
        transactions: [],
        debts: [],
        inventory: [
          {
            id: 'inv_x',
            name: 'Kalung Perak',
            group: 'barang_dagangan',
            stock: 10,
            unit: 'pcs',
            minStock: 2,
            costPrice: 100_000,
            lastMovedDate: '2026-12-01',
          },
        ],
        fixedAssets: [],
        reconciliations: [],
        closedMonths: [],
        contacts: [],
        usingSampleData: false,
      },
    };
    const hpA = parseAndMigrateBookkeepingData(structuredClone(v3Snapshot));
    const hpB = parseAndMigrateBookkeepingData(structuredClone(v3Snapshot));
    expect(hpA.ok && hpB.ok).toBe(true);
    if (!hpA.ok || !hpB.ok) return;

    const merged = mergeBackups(hpA.data.state, hpB.data.state, {
      nowIso: '2026-12-05T00:00:00.000Z',
    });
    expect(merged.mergedState.inventory[0].openingStock).toBe(10);
    expect(merged.mergedState.inventory[0].stock).toBe(10);
    expect(merged.mergedState.stockMovements).toEqual([]);
  });

  it('12. debt/delete vs pembayaran offline: bukti pembayaran mengalahkan deletedAt', () => {
    const a = baseState();
    const b = baseState();
    a.debts = [
      {
        id: 'd_race',
        direction: 'piutang',
        counterparty: 'Sinta',
        title: 'Poles Anting',
        totalAmount: 400_000,
        createdDate: '2026-12-01',
        dueDate: '2026-12-15',
        payments: [],
        deletedAt: '2026-12-03T10:00:00.000Z',
        updatedAt: '2026-12-03T10:00:00.000Z',
      },
    ];
    b.debts = [
      {
        id: 'd_race',
        direction: 'piutang',
        counterparty: 'Sinta',
        title: 'Poles Anting',
        totalAmount: 400_000,
        createdDate: '2026-12-01',
        dueDate: '2026-12-15',
        payments: [
          {
            id: 'p_race',
            date: '2026-12-02',
            amount: 150_000,
            accountId: 'acc_cash',
            transactionId: 'tx_race',
          },
        ],
        updatedAt: '2026-12-02T10:00:00.000Z',
      },
    ];
    b.transactions = [
      {
        id: 'tx_race',
        date: '2026-12-02',
        kind: 'masuk',
        category: 'DP & Pelunasan',
        amount: 150_000,
        accountId: 'acc_cash',
        debtId: 'd_race',
        createdAt: '2026-12-02T10:00:00.000Z',
      },
    ];

    const res = mergeBackups(a, b, { nowIso: '2026-12-05T00:00:00.000Z' });
    expect(res.mergedState.debts[0].deletedAt).toBeUndefined();
    expect(res.mergedState.debts[0].payments).toHaveLength(1);
    expect(res.warnings.some((w) => w.code === 'debt_resurrected')).toBe(true);
    expect(getTotalReceivables(res.mergedState)).toBe(250_000);
  });

  it('13. transaksi offline masuk ke bulan yang sudah ditutup tetap diterima + muncul peringatan', () => {
    const a = baseState();
    a.closedMonths = [
      { monthKey: '2026-11', closedAt: '2026-12-01', status: 'closed', updatedAt: '2026-12-01T10:00:00.000Z' },
    ];
    const b = baseState();
    b.transactions = [
      {
        id: 'tx_late_nov',
        date: '2026-11-28',
        kind: 'masuk',
        category: 'Penjualan Retail Perhiasan',
        amount: 500_000,
        accountId: 'acc_cash',
        createdAt: '2026-11-28T15:00:00.000Z',
      },
    ];

    const res = mergeBackups(a, b, { nowIso: '2026-12-05T00:00:00.000Z' });
    expect(res.mergedState.transactions.some((t) => t.id === 'tx_late_nov')).toBe(true);
    const closedMonthWarning = res.warnings.find((w) => w.code === 'closed_month_tx');
    expect(closedMonthWarning?.title).toContain(formatMonthID('2026-11'));
    expect(closedMonthWarning?.title).not.toContain('2026-11');
    expect(getAccountBalance(res.mergedState, 'acc_cash')).toBe(1_500_000);
  });

  it('14. transaksi lama dengan inventoryItemId yang sudah dihapus di v3 hanya memberi warning non-blokir', () => {
    const a = baseState();
    const b = baseState();
    b.transactions = [
      {
        id: 'tx_legacy_inv',
        date: '2026-11-10',
        kind: 'masuk',
        category: 'Penjualan Retail Perhiasan',
        amount: 200_000,
        accountId: 'acc_cash',
        inventoryItemId: 'inv_deleted_in_v3',
        quantity: 1,
        createdAt: '2026-11-10T10:00:00.000Z',
      },
    ];

    const res = mergeBackups(a, b, { nowIso: '2026-12-05T00:00:00.000Z' });
    expect(res.hasErrors).toBe(false);
    expect(res.warnings.some((w) => w.code === 'dangling_ref' && w.severity === 'warning')).toBe(true);
    expect(getAccountBalance(res.mergedState, 'acc_cash')).toBe(1_200_000);
  });

  it('15. konflik paralel edit qty (A) vs void (B) diluruskan dan diberi peringatan', () => {
    const a = baseState();
    const b = baseState();
    const initialSale = {
      id: 'tx_ev',
      date: '2026-12-02',
      kind: 'masuk' as const,
      category: 'Penjualan Retail Perhiasan',
      amount: 400_000,
      accountId: 'acc_cash',
      inventoryItemId: 'inv_1',
      quantity: 1,
      createdAt: '2026-12-02T08:00:00.000Z',
      updatedAt: '2026-12-02T08:00:00.000Z',
    };
    const mvInit = {
      id: 'mv_ev_0',
      itemId: 'inv_1',
      date: '2026-12-02',
      delta: -1,
      reason: 'sale' as const,
      txId: 'tx_ev',
      createdAt: '2026-12-02T08:00:00.000Z',
    };

    // A mengedit qty 1 -> 2
    a.transactions = [{ ...initialSale, amount: 800_000, quantity: 2, updatedAt: '2026-12-02T09:00:00.000Z' }];
    a.stockMovements = [
      mvInit,
      { id: 'mv_ev_a1', itemId: 'inv_1', date: '2026-12-02', delta: 1, reason: 'edit_reversal', txId: 'tx_ev', createdAt: '2026-12-02T09:00:00.000Z' },
      { id: 'mv_ev_a2', itemId: 'inv_1', date: '2026-12-02', delta: -2, reason: 'sale', txId: 'tx_ev', createdAt: '2026-12-02T09:00:00.000Z' },
    ];

    // B mem-void tx_ev (qty 1)
    b.transactions = [{ ...initialSale, voided: true, voidedAt: '2026-12-02T09:05:00.000Z', updatedAt: '2026-12-02T09:05:00.000Z' }];
    b.stockMovements = [
      mvInit,
      { id: 'mv_ev_b1', itemId: 'inv_1', date: '2026-12-02', delta: 1, reason: 'void_reversal', txId: 'tx_ev', createdAt: '2026-12-02T09:05:00.000Z' },
    ];

    const res = mergeBackups(a, b, { nowIso: '2026-12-05T00:00:00.000Z' });
    expect(res.mergedState.transactions[0].voided).toBe(true);
    expect(res.warnings.some((w) => w.code === 'stock_corrected')).toBe(true);
    expect(res.mergedState.inventory[0].stock).toBe(10);
    expect(res.hasErrors).toBe(false);
  });

  it('16. edit qty (1 -> 2) lalu void berurutan (qty 2) tidak memicu warning palsu', () => {
    const a = baseState();
    a.transactions = [
      {
        id: 'tx_seq',
        date: '2026-12-02',
        kind: 'masuk',
        category: 'Penjualan Retail Perhiasan',
        amount: 800_000,
        accountId: 'acc_cash',
        inventoryItemId: 'inv_1',
        quantity: 2,
        voided: true,
        voidedAt: '2026-12-02T10:00:00.000Z',
        createdAt: '2026-12-02T08:00:00.000Z',
        updatedAt: '2026-12-02T10:00:00.000Z',
      },
    ];
    a.stockMovements = [
      { id: 'mv_s0', itemId: 'inv_1', date: '2026-12-02', delta: -1, reason: 'sale', txId: 'tx_seq', createdAt: '2026-12-02T08:00:00.000Z' },
      { id: 'mv_s1', itemId: 'inv_1', date: '2026-12-02', delta: 1, reason: 'edit_reversal', txId: 'tx_seq', createdAt: '2026-12-02T09:00:00.000Z' },
      { id: 'mv_s2', itemId: 'inv_1', date: '2026-12-02', delta: -2, reason: 'sale', txId: 'tx_seq', createdAt: '2026-12-02T09:00:00.000Z' },
      { id: 'mv_s3', itemId: 'inv_1', date: '2026-12-02', delta: 2, reason: 'void_reversal', txId: 'tx_seq', createdAt: '2026-12-02T10:00:00.000Z' },
    ];

    const res = mergeBackups(a, a, { nowIso: '2026-12-05T00:00:00.000Z' });
    expect(res.warnings.some((w) => w.code === 'stock_corrected')).toBe(false);
    expect(res.mergedState.inventory[0].stock).toBe(10);
  });

  it('17. pesan konflik integritas tidak membocorkan ID internal dan memberi langkah aman', () => {
    const a = baseState();
    a.debts = [
      {
        id: 'd_private',
        direction: 'piutang',
        counterparty: 'Ibu Sari',
        title: 'Cincin pesanan',
        totalAmount: 100_000,
        createdDate: '2026-12-01',
        dueDate: '2026-12-20',
        payments: [
          { id: 'p_private', date: '2026-12-02', amount: 50_000, accountId: 'acc_cash', transactionId: 'tx_private' },
        ],
      },
    ];
    const b = baseState();
    b.transactions = [
      {
        id: 'tx_orphan',
        date: '2026-12-03',
        kind: 'masuk',
        category: 'DP & Pelunasan',
        amount: 25_000,
        accountId: 'acc_cash',
        debtId: 'd_missing',
        createdAt: '2026-12-03T08:00:00.000Z',
      },
    ];

    const res = mergeBackups(a, b, { nowIso: '2026-12-05T00:00:00.000Z' });
    const integrityWarnings = res.warnings.filter((w) => w.code === 'integrity_error');

    expect(res.hasErrors).toBe(true);
    expect(integrityWarnings.length).toBeGreaterThanOrEqual(2);
    for (const warning of integrityWarnings) {
      const message = `${warning.title} ${warning.detail}`;
      expect(message).not.toMatch(/d_private|p_private|tx_private|tx_orphan|d_missing/);
      expect(message).toMatch(/penggabungan|cadangan|periksa/i);
    }
  });

});
