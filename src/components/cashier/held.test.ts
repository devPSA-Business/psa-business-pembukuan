// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { storageKey } from '../../utils/namespace';
import { HELD_LIMIT, holdCart, readHeldCarts, removeHeldCart } from './held';

const line = { key: 'a', label: 'Poles', category: 'Jasa', subcategory: 'Poles', price: 5000, qty: 2 };

describe('nota ditahan', () => {
  beforeEach(() => localStorage.clear());

  it('disimpan, dibaca kembali, dan dihapus', () => {
    expect(holdCart([line], ' Ani ')).toBe(true);
    const [held] = readHeldCarts();
    expect(held.customer).toBe('Ani');
    expect(held.lines).toEqual([line]);
    removeHeldCart(held.id);
    expect(readHeldCarts()).toEqual([]);
  });

  it('menolak keranjang kosong dan melebihi batas', () => {
    expect(holdCart([], '')).toBe(false);
    for (let i = 0; i < HELD_LIMIT; i++) holdCart([line], '');
    expect(holdCart([line], '')).toBe(false);
  });

  it('mengabaikan isi penyimpanan yang rusak', () => {
    localStorage.setItem(storageKey('nota_ditahan'), '{bukan json');
    expect(readHeldCarts()).toEqual([]);
    localStorage.setItem(storageKey('nota_ditahan'), JSON.stringify([{ id: 'x', customer: '', lines: [{}] }]));
    expect(readHeldCarts()).toEqual([]);
  });
});
