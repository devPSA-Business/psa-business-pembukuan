import { describe, expect, it } from 'vitest';
import { createEmptyState } from '../../../data/seedData';
import { BookkeepingState } from '../../../types/bookkeeping';
import { mergeBackups } from '../merge';
import { debtItemSchema } from '../migrations';
import { applyBookkeepingAction, BookkeepingAction } from '../reducer';

const run = (s: BookkeepingState, a: BookkeepingAction) => {
  const res = applyBookkeepingAction(s, a);
  expect(res.feedback).toMatchObject({ ok: true });
  return res.state;
};
const base = run(createEmptyState(), {
  type: 'debt/add',
  input: { direction: 'piutang', counterparty: 'Sari', title: 'Kalung', totalAmount: 100_000, createdDate: '2026-12-01', dueDate: '2026-12-31' },
});
const id = base.debts[0].id;
const correct = (totalAmount: number): BookkeepingAction => ({
  type: 'debt/correct', id, input: { counterparty: 'Sari B', title: 'Kalung', totalAmount, dueDate: '2027-01-05' },
});
const pay = (amount: number): BookkeepingAction => ({
  type: 'debt/recordPayment', input: { debtId: id, amount, date: '2026-12-02', accountId: base.accounts[0].id },
});
const rejected = (s: BookkeepingState, a: BookkeepingAction) => expect(applyBookkeepingAction(s, a).state).toBe(s);

describe('koreksi utang/piutang', () => {
  it('mengubah isian tanpa menyentuh pembayaran dan Riwayat', () => {
    const paid = run(base, pay(40_000));
    const next = run(paid, correct(80_000));
    expect(next.debts[0]).toMatchObject({ counterparty: 'Sari B', totalAmount: 80_000 });
    expect(next.debts[0].payments).toEqual(paid.debts[0].payments);
    expect(next.transactions).toBe(paid.transactions);
    expect(debtItemSchema.parse(next.debts[0]).correctedAt).toBeDefined();
  });

  it('menolak total di bawah yang dibayar, tagihan arsip, dan bulan terkunci', () => {
    rejected(run(base, pay(40_000)), correct(30_000));
    rejected(run(base, { type: 'debt/cancel', id }), correct(90_000));
    rejected(run(base, { type: 'month/toggleClosure', monthKey: '2026-12' }), correct(90_000));
  });

  it('koreksi bertahan walau HP lain mencicil sesudahnya, dari arah mana pun', async () => {
    const a = run(base, correct(80_000));
    await new Promise((r) => setTimeout(r, 5));
    const b = run(base, pay(10_000));
    for (const [x, y] of [[a, b], [b, a]]) {
      const debt = mergeBackups(x, y).mergedState.debts[0];
      expect(debt).toMatchObject({ counterparty: 'Sari B', totalAmount: 80_000 });
      expect(debt.payments).toHaveLength(1);
    }
  });
});
