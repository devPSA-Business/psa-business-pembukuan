// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { createEmptyState } from '../data/seedData';
import { ServiceOrders } from './ServiceOrders';

const order = (id: string, phone: string) => ({
  id, phone, customerName: '', type: 'sepuh', item: id, status: 'selesai', createdDate: '2027-01-01',
});
vi.mock('../context/BookkeepingContext', () => ({
  useBookkeeping: () => ({
    state: { ...createEmptyState(), serviceOrders: [order('a', '812 3456 7890'), order('b', '12345')] },
  }),
}));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('tautan WA pesanan', () => {
  it('menambah 62 pada nomor tanpa 0 dan menyembunyikan tautan untuk nomor tidak lengkap', () => {
    const el = document.createElement('div');
    const root = createRoot(el);
    act(() => root.render(<ServiceOrders />));
    const links = [...el.querySelectorAll('a')].map((a) => a.getAttribute('href')!);
    expect(links).toHaveLength(1);
    expect(links[0]).toMatch(/^https:\/\/wa\.me\/6281234567890\?text=/);
    act(() => root.unmount());
  });
});
