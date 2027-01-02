// @vitest-environment jsdom
// Gagal simpan di Kasir: nota belum boleh disebut tersimpan dan salinan tahannya tidak boleh hilang.
import React, { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { BookkeepingProvider, useBookkeeping } from '../../context/BookkeepingContext';
import { ToastProvider, useToast } from '../../context/ToastContext';
import { STORAGE_KEY } from '../../domain/bookkeeping/storage';
import { CartLine, CheckoutDraft, EMPTY_DRAFT } from './cart';
import { CartPanel } from './CartPanel';
import { holdCart, readHeldCarts } from './held';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const line: CartLine = { key: 'a', label: 'Poles', category: 'Jasa Perawatan & Peremajaan', subcategory: 'Poles', price: 5000, qty: 1 };
let api: ReturnType<typeof useBookkeeping>;
let toasts: ReturnType<typeof useToast>['toasts'] = [];

function Host() {
  api = useBookkeeping();
  toasts = useToast().toasts;
  const [lines, setLines] = useState<CartLine[]>([]);
  const [draft, setDraft] = useState<CheckoutDraft>(EMPTY_DRAFT);
  return <CartPanel lines={lines} onLinesChange={setLines} draft={draft} onDraftChange={setDraft} />;
}

it('salinan tahan bertahan sampai nota benar-benar tersimpan', async () => {
  Element.prototype.scrollIntoView = () => {};
  holdCart([line], 'Ibu Uji');
  const el = document.body.appendChild(document.createElement('div'));
  const root = createRoot(el);
  act(() => root.render(<ToastProvider><BookkeepingProvider><Host /></BookkeepingProvider></ToastProvider>));
  await act(async () => api.dismissOnboarding());
  const button = (text: string) => [...el.querySelectorAll('button')].find((b) => b.textContent!.trim().startsWith(text));
  const click = (text: string) => act(async () => button(text)!.click());

  await click('Lanjutkan');
  const original = Storage.prototype.setItem;
  const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) {
    if (k === STORAGE_KEY) throw new DOMException('penuh', 'QuotaExceededError');
    original.call(this, k, v);
  });
  await click('Simpan');

  expect(readHeldCarts()).toHaveLength(1);
  expect(el.textContent).toContain('BELUM tersimpan');
  expect(button('Bagikan struk')).toBeUndefined();
  expect(button('Lanjutkan')?.disabled).toBe(true);
  expect(button('Hapus')?.disabled).toBe(true);

  full.mockRestore();
  await act(async () => toasts.find((t) => t.action)!.action!.onClick());

  expect(readHeldCarts()).toHaveLength(0);
  expect(el.textContent).not.toContain('BELUM tersimpan');
  expect(button('Bagikan struk')).toBeDefined();
  act(() => root.unmount());
});
