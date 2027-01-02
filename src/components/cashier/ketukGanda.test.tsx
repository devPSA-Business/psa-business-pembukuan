// @vitest-environment jsdom
import React, { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { createEmptyState } from '../../data/seedData';
import { CartLine, CheckoutDraft, EMPTY_DRAFT } from './cart';
import { CartPanel } from './CartPanel';

const notify = vi.fn();
vi.mock('../../context/BookkeepingContext', () => ({
  useBookkeeping: () => ({ state: createEmptyState(), dispatch: () => ({ ok: true, reference: 'K-1' }), saveFailed: false, afterSaved: (fn: () => void) => fn() }),
}));
vi.mock('../../context/ToastContext', () => ({ useToast: () => ({ notify }) }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const line: CartLine = { key: 'a', label: 'Poles', category: 'Jasa Perawatan & Peremajaan', subcategory: 'Poles', price: 5000, qty: 1 };

function Host() {
  const [lines, setLines] = useState<CartLine[]>([line]);
  const [draft, setDraft] = useState<CheckoutDraft>(EMPTY_DRAFT);
  return <CartPanel lines={lines} onLinesChange={setLines} draft={draft} onDraftChange={setDraft} />;
}

it('ketukan kedua pada Simpan tidak ikut membuka Bagikan struk', async () => {
  Element.prototype.scrollIntoView = () => {};
  vi.useFakeTimers();
  const el = document.body.appendChild(document.createElement('div'));
  const root = createRoot(el);
  act(() => root.render(<Host />));
  const click = (text: string) =>
    act(async () => [...el.querySelectorAll('button')].find((b) => b.textContent!.trim().startsWith(text))!.click());

  await click('Simpan');
  await click('Bagikan struk');
  expect(notify).not.toHaveBeenCalled();

  vi.advanceTimersByTime(700);
  await click('Bagikan struk');
  expect(notify).toHaveBeenCalled();

  act(() => root.unmount());
  el.remove();
  vi.useRealTimers();
});
