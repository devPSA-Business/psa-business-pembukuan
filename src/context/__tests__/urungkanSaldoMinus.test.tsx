// @vitest-environment jsdom
// Tombol "Urungkan" di notifikasi simpan harus memperingatkan bila saldo menjadi minus.
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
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

const add = (kind: 'masuk' | 'keluar', amount: number) => {
  let id = '';
  act(() => {
    const res = api.addTransaction({
      date: toDateInputValue(), kind, amount, accountId: 'acc_tunai', category: 'Lain-lain',
    });
    expect(res.ok).toBe(true);
    id = res.txId!;
  });
  return id;
};

describe('Urungkan setelah simpan', () => {
  it('memperingatkan bila uang masuk yang diurungkan sudah terpakai', () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const root = createRoot(document.body.appendChild(document.createElement('div')));
    act(() => root.render(<ToastProvider><BookkeepingProvider><Probe /></BookkeepingProvider></ToastProvider>));

    const awal = api.derived.accountBalances.acc_tunai;
    const masuk = add('masuk', 100_000);
    // Tombol dipegang sejak sebelum pengeluaran berikutnya, seperti notifikasi yang masih tampil.
    const urungkan = api.undoSavedTransaction;
    add('keluar', awal + 100_000);
    act(() => urungkan(masuk));

    expect(api.derived.accountBalances.acc_tunai).toBe(-100_000);
    expect(toasts.some((t) => t.tone === 'warning' && t.text.includes('minus'))).toBe(true);

    act(() => root.unmount());
  });
});
