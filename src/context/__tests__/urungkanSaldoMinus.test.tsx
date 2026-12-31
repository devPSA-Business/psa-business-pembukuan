// @vitest-environment jsdom
// Tombol "Urungkan" di notifikasi simpan harus memperingatkan bila saldo menjadi minus.
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { TransactionEntryForm } from '../../components/transactions/TransactionEntryForm';
import { toDateInputValue } from '../../utils/format';
import { BookkeepingProvider, useBookkeeping } from '../BookkeepingContext';
import { ToastProvider, useToast } from '../ToastContext';

let api: ReturnType<typeof useBookkeeping>;
let toasts: ReturnType<typeof useToast>['toasts'] = [];
function Probe() {
  api = useBookkeeping();
  toasts = useToast().toasts;
  return null;
}

describe('Urungkan setelah simpan', () => {
  it('memperingatkan bila uang masuk yang diurungkan sudah terpakai', () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    Element.prototype.scrollIntoView = () => {};
    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    act(() => root.render(
      <ToastProvider><BookkeepingProvider><Probe /><TransactionEntryForm idPrefix="uji" /></BookkeepingProvider></ToastProvider>
    ));

    const amount = host.querySelector<HTMLInputElement>('input[id$="-amount"]')!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(amount, '100000');
      amount.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const sub = [...host.querySelectorAll('button')].find((b) => b.textContent?.includes('Penjualan Retail Perhiasan'))!;
    act(() => sub.click());
    const jenis = [...host.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Cincin')!;
    act(() => jenis.click());
    act(() => host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));

    const saved = toasts.find((t) => t.action?.label === 'Urungkan')!;
    const diag = JSON.stringify({
      alert: host.querySelector('[role="alert"]')?.textContent ?? null,
      toasts: toasts.map((t) => [t.text, t.action?.label]),
    });
    expect(saved, diag).toBeDefined();
    const accountId = api.state.transactions.find((t) => t.amount === 100_000)!.accountId;
    const balance = api.derived.accountBalances[accountId];

    // Uangnya terpakai selagi notifikasi masih tampil.
    act(() => {
      const res = api.addTransaction({
        date: toDateInputValue(), kind: 'keluar', amount: balance, accountId, category: 'Lain-lain',
      });
      expect(res.ok).toBe(true);
    });
    act(() => saved.action!.onClick());

    expect(api.derived.accountBalances[accountId]).toBe(-100_000);
    expect(toasts.some((t) => t.tone === 'warning' && t.text.includes('minus'))).toBe(true);

    act(() => root.unmount());
  });
});
