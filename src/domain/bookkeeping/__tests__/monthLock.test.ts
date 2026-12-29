import { describe, expect, it } from 'vitest';
import { createEmptyState } from '../../../data/seedData';
import { BookkeepingState } from '../../../types/bookkeeping';
import { applyBookkeepingAction, BookkeepingAction } from '../reducer';

const run = (state: BookkeepingState, action: BookkeepingAction) => {
  const res = applyBookkeepingAction(state, action);
  expect(res.feedback).toMatchObject({ ok: true });
  return res.state;
};
const reject = (state: BookkeepingState, action: BookkeepingAction) => {
  const res = applyBookkeepingAction(state, action);
  expect(res.feedback.ok).toBe(false);
  expect(res.state).toBe(state);
};
const add = (createdDate: string): BookkeepingAction => ({
  type: 'debt/add',
  input: { direction: 'hutang', counterparty: 'Grosir', title: 'Nota', totalAmount: 100_000, createdDate, dueDate: '2026-12-31' },
});

describe('kunci bulan', () => {
  const withDebt = run(createEmptyState(), add('2026-11-10'));
  const locked = run(withDebt, { type: 'month/toggleClosure', monthKey: '2026-11' });

  it('menolak utang tanpa DP, arsip, dan hapus di bulan terkunci', () => {
    reject(locked, add('2026-11-15'));
    reject(locked, { type: 'debt/cancel', id: locked.debts[0].id });
    reject(locked, { type: 'debt/delete', id: locked.debts[0].id });
  });

  it('menolak perubahan saldo awal, tetapi ganti nama tetap boleh', () => {
    const { id, openingBalance } = locked.accounts[0];
    reject(locked, { type: 'account/update', id, patch: { openingBalance: openingBalance + 1000 } });
    reject(locked, { type: 'account/add', account: { name: 'Baru', type: 'bank', openingBalance: 5000 } });
    run(locked, { type: 'account/update', id, patch: { name: 'Laci', openingBalance } });
  });
});
