import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
  expect(res.feedback.message).toContain('sebelum tagihan dibuat');
  expect(res.state).toBe(state);
};

describe('A5: tanggal pembayaran tagihan', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-20T05:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  const withDebt = () =>
    run(createEmptyState(), {
      type: 'debt/add',
      input: { direction: 'piutang', counterparty: 'Sari', title: 'Sepuh', totalAmount: 200_000, createdDate: '2026-12-10', dueDate: '2026-12-31' },
    });
  const pay = (s: BookkeepingState, date: string): BookkeepingAction => ({
    type: 'debt/recordPayment',
    input: { debtId: s.debts[0].id, amount: 50_000, date, accountId: s.accounts[0].id },
  });

  it('menolak pembayaran sebelum tanggal tagihan', () => {
    const s = withDebt();
    reject(s, pay(s, '2026-12-09'));
    run(s, pay(s, '2026-12-10'));
  });

  it('menolak koreksi tanggal pembayaran ke sebelum tanggal tagihan', () => {
    const s = withDebt();
    const paid = run(s, pay(s, '2026-12-15'));
    const id = paid.transactions[0].id;
    reject(paid, { type: 'transaction/update', id, patch: { date: '2026-12-01' } });
    run(paid, { type: 'transaction/update', id, patch: { date: '2026-12-11' } });
  });

  it('catatan lama yang tanggalnya sudah terlanjur lebih awal tetap bisa dikoreksi', () => {
    const s = withDebt();
    const paid = run(s, pay(s, '2026-12-15'));
    const old = { ...paid, transactions: paid.transactions.map((t) => ({ ...t, date: '2026-12-05' })) };
    run(old, { type: 'transaction/update', id: old.transactions[0].id, patch: { note: 'diperbaiki' } });
  });
});
