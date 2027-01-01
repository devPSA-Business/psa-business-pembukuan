import { describe, expect, it } from 'vitest';
import { createEmptyState } from '../../../data/seedData';
import { BookkeepingState } from '../../../types/bookkeeping';
import { getMonthlySummary, isCashAdjustment, needsBackupReminder } from '../../../utils/analytics';
import { toDateInputValue } from '../../../utils/format';
import { summarize } from '../backupPreview';
import { mergeBackups } from '../merge';
import { parseAndMigrateBookkeepingData } from '../migrations';
import { applyOrderAction } from '../orders';
import { applyBookkeepingAction } from '../reducer';

const today = toDateInputValue();
const order = (customerName = '') =>
  applyOrderAction(createEmptyState(), { type: 'order/add', order: { customerName, type: 'sepuh', item: 'Gelang' } }, '2027-01-01T01:00:00.000Z', 'hp1');
const reload = (state: unknown, schemaVersion = 7) => {
  const r = parseAndMigrateBookkeepingData(JSON.parse(JSON.stringify({ schemaVersion, savedAt: '2027-01-01T00:00:00.000Z', state })));
  if (!r.ok) throw new Error(r.error);
  return r.data.state;
};

describe('pesanan jasa', () => {
  it('nama pelanggan tidak wajib dan tetap terbaca dari cadangan', () => {
    const res = order();
    expect(res.feedback.ok).toBe(true);
    expect(reload(res.state).serviceOrders).toHaveLength(1);
  });

  it('pembatalan menang atas perubahan status yang lebih baru di HP lain', () => {
    const base = order('Ani').state;
    const id = base.serviceOrders![0].id;
    const cancelled = applyOrderAction(base, { type: 'order/cancel', id }, '2027-01-01T02:00:00.000Z', 'hp1').state;
    const moved = applyOrderAction(base, { type: 'order/status', id, status: 'selesai' }, '2027-01-01T03:00:00.000Z', 'hp2').state;
    expect(mergeBackups(cancelled, moved).mergedState.serviceOrders![0].cancelledAt).toBeDefined();
    expect(mergeBackups(moved, cancelled).mergedState.serviceOrders![0].cancelledAt).toBeDefined();
  });

  it('dihitung pada pengingat cadangan dan ringkasan pulihkan', () => {
    const state = order().state;
    expect(needsBackupReminder(state, null)).toBe(true);
    expect(summarize(state).orders).toBe(1);
  });
});

describe('A4: jenis tagihan', () => {
  const debt = (saleType?: 'jasa' | 'barang') =>
    applyBookkeepingAction(createEmptyState(), {
      type: 'debt/add',
      input: {
        direction: 'piutang', counterparty: 'Ani', title: 'Sepuh', totalAmount: 100_000, createdDate: today, dueDate: today,
        initialPayment: 40_000, initialAccountId: 'acc_tunai', saleType,
      },
    }).state;

  it('DP dan pelunasan masuk ke jasa atau retail sesuai jenis', () => {
    const month = today.slice(0, 7);
    expect(getMonthlySummary(debt('jasa'), month)).toMatchObject({ serviceIncome: 40_000, otherIncome: 0 });
    expect(getMonthlySummary(debt('barang'), month)).toMatchObject({ retailIncome: 40_000, otherIncome: 0, unlinkedRetailCount: 1 });
    expect(getMonthlySummary(debt(), month)).toMatchObject({ otherIncome: 40_000 });
    expect(reload(debt('jasa')).debts[0].saleType).toBe('jasa');
  });
});

describe('A2: penanda cek saldo', () => {
  const adjusted = (): BookkeepingState =>
    applyBookkeepingAction(createEmptyState(), {
      type: 'reconciliation/record',
      input: { accountId: 'acc_tunai', actualBalance: 5_000, date: today, reason: 'selisih', createAdjustmentTx: true },
    }).state;

  it('catatan baru diberi source dan tetap dikenali walau catatannya dikoreksi', () => {
    const tx = adjusted().transactions[0];
    expect(tx.source).toBe('cek_saldo');
    expect(isCashAdjustment({ ...tx, reference: 'lain', note: 'diubah' } as typeof tx)).toBe(true);
  });

  it('catatan v6 ditandai saat migrasi, termasuk lewat riwayat cek saldo', () => {
    const old = adjusted();
    delete old.transactions[0].source;
    old.transactions[0].note = 'sudah diubah';
    old.transactions[0].counterparty = undefined;
    expect(reload(old, 6).transactions[0].source).toBe('cek_saldo');
  });
});
