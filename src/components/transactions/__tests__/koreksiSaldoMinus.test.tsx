// @vitest-environment jsdom
// jsdom dipakai agar form Koreksi bisa diuji sebagaimana dirender, bukan hanya mesin peringatannya.
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { createEmptyState } from '../../../data/seedData';
import { applyBookkeepingAction, BookkeepingAction } from '../../../domain/bookkeeping/reducer';
import { BookkeepingState } from '../../../types/bookkeeping';
import { getAllAccountBalances } from '../../../utils/analytics';
import { toDateInputValue } from '../../../utils/format';
import { TransactionEntryForm } from '../TransactionEntryForm';

let book: BookkeepingState = createEmptyState();
vi.mock('../../../context/BookkeepingContext', () => ({
  useBookkeeping: () => ({
    state: book,
    derived: { accountBalances: getAllAccountBalances(book) },
    addTransaction: vi.fn(),
    updateTransaction: vi.fn(),
    voidTransaction: vi.fn(),
    isMonthClosed: () => false,
    notify: vi.fn(),
  }),
}));

const add = (kind: 'masuk' | 'keluar', amount: number) => {
  const action: BookkeepingAction = {
    type: 'transaction/add',
    input: { date: toDateInputValue(), kind, amount, accountId: 'acc_tunai', category: 'Lain-lain' },
  };
  book = applyBookkeepingAction(book, action).state;
};

const type = (input: HTMLInputElement, value: string) =>
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });

describe('form Koreksi: peringatan saldo minus', () => {
  it('tampil saat uang masuk dikecilkan, juga bila masih ada galat lama', () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    Element.prototype.scrollIntoView = () => {};
    add('masuk', 100_000);
    const editTx = book.transactions[0];
    add('keluar', 80_000);

    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    act(() => root.render(<TransactionEntryForm editTx={editTx} idPrefix="uji" />));
    const amount = host.querySelector<HTMLInputElement>('input[id$="-amount"]')!;
    expect(host.textContent).not.toContain('Saldo akan minus');

    type(amount, '10000');
    expect(host.textContent).toContain('Saldo akan minus');

    type(amount, '100000');
    expect(host.textContent).not.toContain('Saldo akan minus');

    const click = (label: string) => {
      const button = [...host.querySelectorAll('button')].find((b) => b.textContent?.includes(label))!;
      act(() => button.click());
    };
    // Galat Sub-kategori tetap tersimpan saat akun diganti; peringatan tidak boleh tertutup.
    click('Penjualan Retail Perhiasan');
    act(() => host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(host.querySelector('[role="alert"]')).not.toBeNull();
    click('BCA');
    expect(host.querySelector('[role="alert"]')).not.toBeNull();
    expect(host.textContent).toContain('Saldo akan minus');

    act(() => root.unmount());
  });
});
