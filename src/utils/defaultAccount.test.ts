import { describe, expect, it } from 'vitest';
import { defaultAccountFor } from './defaultAccount';

const state = {
  accounts: [{ id: 'tunai' }, { id: 'qris' }],
  transactions: [
    { kind: 'masuk', category: 'Jual', accountId: 'tunai', createdAt: '2026-01-01' },
    { kind: 'masuk', category: 'Ongkir', accountId: 'qris', createdAt: '2026-01-02' },
    { kind: 'masuk', category: 'Jual', accountId: 'qris', createdAt: '2026-01-03', voided: true },
  ],
} as unknown as Parameters<typeof defaultAccountFor>[0];

describe('defaultAccountFor', () => {
  it('mengingat akun per jenis dan kategori, mengabaikan yang dibatalkan', () => {
    expect(defaultAccountFor(state, 'masuk', 'Jual')).toBe('tunai');
    expect(defaultAccountFor(state, 'masuk', 'Ongkir')).toBe('qris');
  });
  it('tanpa riwayat memakai akun pertama', () => {
    expect(defaultAccountFor(state, 'keluar', 'Listrik')).toBe('tunai');
  });
});
