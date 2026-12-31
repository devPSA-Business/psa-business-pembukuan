import { describe, expect, it } from 'vitest';
import { createEmptyState } from '../../../data/seedData';
import { BookkeepingState } from '../../../types/bookkeeping';
import { toDateInputValue } from '../../../utils/format';
import { negativeBalanceWarning } from '../negativeBalance';
import { applyBookkeepingAction, BookkeepingAction } from '../reducer';

const run = (state: BookkeepingState, action: BookkeepingAction) => {
  const res = applyBookkeepingAction(state, action);
  expect(res.feedback).toMatchObject({ ok: true });
  return res.state;
};
const date = toDateInputValue();
const tx = (kind: 'masuk' | 'keluar', amount: number): BookkeepingAction => ({
  type: 'transaction/add',
  input: { date, kind, amount, accountId: 'acc_tunai', category: 'Lain-lain' },
});

describe('peringatan saldo minus saat membatalkan', () => {
  const income = run(createEmptyState(), tx('masuk', 100_000));
  const spent = run(income, tx('keluar', 80_000));
  const incomeId = income.transactions[0].id;
  const voidIncome: BookkeepingAction = { type: 'transaction/void', id: incomeId, reason: 'salah' };

  it('memperingatkan bila batal uang masuk membuat akun minus', () => {
    const warning = negativeBalanceWarning(spent, voidIncome);
    expect(warning).toContain(spent.accounts.find((a) => a.id === 'acc_tunai')!.name);
    expect(warning).toContain('80.000');
  });

  it('diam bila saldo tetap cukup, dan tidak mengubah buku', () => {
    expect(negativeBalanceWarning(income, voidIncome)).toBeNull();
    expect(income.transactions[0].voided).toBeFalsy();
  });

  it('memperingatkan batal penjualan emas', () => {
    let book = run(createEmptyState(), {
      type: 'gold/buyAndSell',
      input: { date, accountId: 'acc_tunai', sellerName: 'A', items: [{ description: 'Cincin', cost: 500_000 }] },
      sale: { accountId: 'acc_bank', amount: 600_000 },
    });
    book = run(book, { type: 'transaction/add', input: { date, kind: 'keluar', amount: 600_000, accountId: 'acc_bank', category: 'Lain-lain' } });
    expect(negativeBalanceWarning(book, { type: 'gold/voidSale', id: book.goldSales[0].id })).toContain('600.000');
  });

  it('memperingatkan koreksi uang masuk yang dikecilkan atau dipindah akun', () => {
    const kecil: BookkeepingAction = { type: 'transaction/update', id: incomeId, patch: { amount: 10_000 } };
    expect(negativeBalanceWarning(spent, kecil)).toContain('70.000');
    const pindah: BookkeepingAction = { type: 'transaction/update', id: incomeId, patch: { accountId: 'acc_bank' } };
    expect(negativeBalanceWarning(spent, pindah)).toContain('80.000');
    expect(spent.transactions.find((t) => t.id === incomeId)!.amount).toBe(100_000);
  });
});
