import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { BookkeepingState } from '../../../types/bookkeeping';
import { createEmptyState } from '../../../data/seedData';
import { getAccountBalance } from '../../../utils/analytics';
import { BookkeepingAction, applyBookkeepingAction } from '../reducer';
import { mergeBackups } from '../merge';

let clock = Date.parse('2026-12-11T00:00:00.000Z');
beforeAll(() => void vi.useFakeTimers());
afterAll(() => void vi.useRealTimers());

function apply(state: BookkeepingState, action: BookkeepingAction) {
  vi.setSystemTime((clock += 1000));
  const res = applyBookkeepingAction(state, action);
  if (!res.feedback.ok) throw new Error(res.feedback.message);
  return res.state;
}

const base = () => {
  const state = createEmptyState();
  state.accounts[0].openingBalance = 100_000;
  return state;
};
const reconcile = (state: BookkeepingState, actualBalance: number, createAdjustmentTx = true) =>
  apply(state, {
    type: 'reconciliation/record',
    input: { accountId: state.accounts[0].id, actualBalance, date: '2026-12-10', reason: 'hitung laci', createAdjustmentTx },
  });
const codes = (a: BookkeepingState, b: BookkeepingState) => mergeBackups(a, b).warnings.map((w) => w.code);

describe('gabung: cocok kas di dua HP', () => {
  it('memperingatkan bila kedua HP menyesuaikan akun yang sama', () => {
    const start = base();
    const res = mergeBackups(reconcile(start, 90_000), reconcile(start, 90_000));
    // Koreksi -10.000 terhitung dua kali: saldo 80.000, padahal uang fisik 90.000.
    expect(getAccountBalance(res.mergedState, start.accounts[0].id)).toBe(80_000);
    expect(res.warnings.map((w) => w.code)).toContain('double_adjustment');
  });

  it('diam bila hanya satu HP menyesuaikan, tanpa penyesuaian, atau digabung ulang', () => {
    const start = base();
    const a = reconcile(start, 90_000);
    expect(codes(a, start)).not.toContain('double_adjustment');
    expect(codes(a, reconcile(start, 90_000, false))).not.toContain('double_adjustment');
    const merged = mergeBackups(a, reconcile(start, 90_000)).mergedState;
    expect(codes(merged, merged)).not.toContain('double_adjustment');
  });

  it('diam bila salah satu penyesuaian sudah dibatalkan', () => {
    const start = base();
    const a = reconcile(start, 90_000);
    const b = reconcile(start, 90_000);
    const voided = apply(b, { type: 'transaction/void', id: b.transactions[0].id, reason: 'dobel' });
    expect(codes(a, voided)).not.toContain('double_adjustment');
  });
});
