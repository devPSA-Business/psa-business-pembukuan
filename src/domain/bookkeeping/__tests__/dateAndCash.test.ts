import { describe, expect, it } from 'vitest';
import { applyBookkeepingAction } from '../reducer';
import { createEmptyState } from '../../../data/seedData';
import { getDayCash, getMonthlySummary } from '../../../utils/analytics';
import { monthKeyOf, toDateInputValue } from '../../../utils/format';

const today = toDateInputValue();

describe('tanggal dan penyesuaian kas', () => {
  it.each(['2062-01-01', '0202-01-01'])('menolak tanggal %s', (date) => {
    const s = createEmptyState();
    const r = applyBookkeepingAction(s, {
      type: 'transaction/add',
      input: { date, kind: 'masuk', category: 'Penjualan Retail Perhiasan', amount: 1000, accountId: s.accounts[0].id },
    });
    expect(r.feedback.ok).toBe(false);
    expect(r.state).toBe(s);
  });

  it('selisih cek saldo mengubah saldo, bukan masuk/keluar usaha', () => {
    const s = createEmptyState();
    const r = applyBookkeepingAction(s, {
      type: 'reconciliation/record',
      input: { accountId: s.accounts[0].id, actualBalance: 50000, date: today, reason: 'lebih', createAdjustmentTx: true },
    });
    expect(r.state.transactions).toHaveLength(1);
    expect(getMonthlySummary(r.state, monthKeyOf(today))).toMatchObject({ incomeTotal: 0, otherIncome: 0, cashSurplus: 0, cashAdjustment: 50000 });
    expect(getDayCash(r.state, today)).toMatchObject({ masuk: 0, penyesuaian: 50000 });
  });
});
