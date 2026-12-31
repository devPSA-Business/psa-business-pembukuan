// @vitest-environment jsdom
// Koreksi penjualan: stok yang sudah terpotong oleh catatan itu ikut dihitung tersedia.
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { createEmptyState } from '../../../data/seedData';
import { applyBookkeepingAction } from '../../../domain/bookkeeping/reducer';
import { BookkeepingState } from '../../../types/bookkeeping';
import { getAllAccountBalances } from '../../../utils/analytics';
import { toDateInputValue } from '../../../utils/format';
import { TransactionEntryForm } from '../TransactionEntryForm';

let book: BookkeepingState = createEmptyState();
vi.mock('../../../context/BookkeepingContext', () => ({
  useBookkeeping: () => ({
    state: book,
    derived: { accountBalances: getAllAccountBalances(book) },
    isMonthClosed: () => false,
    notify: vi.fn(),
  }),
}));

describe('form Koreksi: pesan stok tidak cukup', () => {
  it('tidak muncul saat jumlah dikurangi, muncul saat melebihi stok yang tersedia', () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    Element.prototype.scrollIntoView = () => {};
    book = applyBookkeepingAction(book, {
      type: 'inventory/add',
      item: { name: 'Cincin Uji', category: 'Cincin', stock: 10, unit: 'pcs', costPrice: 1_000, sellPrice: 2_000, minStock: 0 },
    } as never).state;
    expect(book.inventory).toHaveLength(1);
    book = applyBookkeepingAction(book, {
      type: 'transaction/add',
      input: {
        date: toDateInputValue(), kind: 'masuk', amount: 20_000, accountId: 'acc_tunai',
        category: 'Penjualan Retail Perhiasan', subcategory: 'Cincin',
        inventoryItemId: book.inventory[0].id, quantity: 10,
      },
    }).state;
    expect(book.inventory[0].stock).toBe(0);

    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    act(() => root.render(<TransactionEntryForm editTx={book.transactions[0]} idPrefix="uji" />));
    const qty = host.querySelector<HTMLInputElement>('input[id$="-qty"]')!;
    const type = (value: string) =>
      act(() => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(qty, value);
        qty.dispatchEvent(new Event('input', { bubbles: true }));
      });

    type('8');
    expect(host.textContent).not.toContain('Stok tidak cukup');
    type('11');
    expect(host.textContent).toContain('Stok tidak cukup: tersedia 10');

    act(() => root.unmount());
  });
});
