import { describe, expect, it } from 'vitest';
import { whatsappLink } from './contacts';

describe('whatsappLink', () => {
  it('mengubah awalan 0, 8, dan +62 menjadi 62', () => {
    expect(whatsappLink('0812-3456-7890')).toBe('https://wa.me/6281234567890');
    expect(whatsappLink('812 3456 7890')).toBe('https://wa.me/6281234567890');
    expect(whatsappLink('+62 812 3456 7890')).toBe('https://wa.me/6281234567890');
  });

  it('menolak nomor yang tidak terbaca', () => {
    expect(whatsappLink('-')).toBeNull();
    expect(whatsappLink('12345')).toBeNull();
  });
});


describe('getContactSuggestions', () => {
  it('includes counterparties from debts and seller names from gold purchases', async () => {
    const { getContactSuggestions } = await import('./contacts');
    const names = getContactSuggestions({
      contacts: [],
      transactions: [],
      debts: [
        {
          id: 'd1', direction: 'hutang', counterparty: 'Pemasok A', title: 'Stok',
          totalAmount: 100_000, dueDate: '2026-12-31', createdDate: '2026-12-01', payments: [],
        },
      ],
      goldItems: [
        {
          id: 'g1', date: '2026-12-01', description: 'Cincin', cost: 500_000,
          accountId: 'a1', sellerName: 'Penjual Emas B', createdAt: '2026-12-01T00:00:00.000Z',
        },
      ],
    });

    expect(names).toEqual(['Pemasok A', 'Penjual Emas B']);
  });
});
