// @vitest-environment jsdom
import React, { act, useState } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyState } from '../../data/seedData';
import { CartLine, CheckoutDraft, EMPTY_DRAFT } from './cart';
import { CartPanel } from './CartPanel';
import { holdCart, readHeldCarts } from './held';

const dispatch = vi.fn();
vi.mock('../../context/BookkeepingContext', () => ({
  useBookkeeping: () => ({ state: createEmptyState(), dispatch, saveFailed: false, afterSaved: (fn: () => void) => fn() }),
}));
vi.mock('../../context/ToastContext', () => ({ useToast: () => ({ notify: vi.fn() }) }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const line: CartLine = { key: 'a', label: 'Poles', category: 'Jasa Perawatan & Peremajaan', subcategory: 'Poles', price: 5000, qty: 1 };
const DATE = '2020-03-04';

/** Meniru App: keranjang dan isian hidup lebih lama daripada panel Kasir. */
function Host({ show }: { show: boolean }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [draft, setDraft] = useState<CheckoutDraft>(EMPTY_DRAFT);
  return show ? <CartPanel lines={lines} onLinesChange={setLines} draft={draft} onDraftChange={setDraft} /> : null;
}

let root: Root;
let el: HTMLDivElement;
const render = (show = true) => act(() => root.render(<Host show={show} />));
const click = (text: string) =>
  act(() => [...el.querySelectorAll('button')].find((b) => b.textContent!.startsWith(text))!.click());
const dateInput = () => el.querySelector<HTMLInputElement>('input[type=date]')!;

beforeEach(() => {
  Element.prototype.scrollIntoView = () => {}; // tidak ada di jsdom
  localStorage.clear();
  dispatch.mockReset();
  el = document.body.appendChild(document.createElement('div'));
  root = createRoot(el);
});
afterEach(() => {
  act(() => root.unmount());
  el.remove();
});

describe('tahan nota di layar Kasir', () => {
  beforeEach(() => {
    holdCart([line], 'Ani', DATE);
    render();
    click('Lanjutkan');
  });

  it('nota tetap tersimpan sampai pembayaran berhasil (aplikasi tertutup tidak menghilangkannya)', () => {
    expect(readHeldCarts()).toHaveLength(1);
    act(() => root.unmount()); // aplikasi ditutup
    root = createRoot(el);
    render();
    expect(el.textContent).toContain('Nota ditahan (1)');
  });

  it('nota dihapus setelah tersimpan, dan tetap ada bila gagal', () => {
    dispatch.mockReturnValueOnce({ ok: false, error: 'Bulan dikunci.' });
    click('Simpan');
    expect(readHeldCarts()).toHaveLength(1);
    dispatch.mockReturnValueOnce({ ok: true, reference: 'KSR-1' });
    click('Simpan');
    expect(readHeldCarts()).toEqual([]);
    expect(dispatch.mock.calls[1][0].input).toMatchObject({ date: DATE, counterparty: 'Ani' });
  });

  it('ditahan lagi memperbarui nota yang sama, bukan menggandakan', () => {
    const [before] = readHeldCarts();
    click('Tahan nota');
    const after = readHeldCarts();
    expect(after).toHaveLength(1);
    expect(after[0]).toMatchObject({ id: before.id, customer: 'Ani', date: DATE });
  });

  it('mengosongkan keranjang tidak membawa tanggal ke nota berikutnya, nota ditahan tetap ada', () => {
    act(() => el.querySelector<HTMLButtonElement>('button[aria-label="Hapus Poles"]')!.click());
    expect(el.textContent).toContain('Nota ditahan (1)');
    click('Lanjutkan');
    expect(dateInput().value).toBe(DATE);
  });

  it('tanggal dan pelanggan bertahan saat pindah halaman', () => {
    render(false);
    render(true);
    expect(dateInput().value).toBe(DATE);
    click('Tahan nota');
    expect(readHeldCarts()[0]).toMatchObject({ customer: 'Ani', date: DATE });
  });
});
