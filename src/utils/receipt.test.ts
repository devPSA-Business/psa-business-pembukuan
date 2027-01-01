import { describe, expect, it } from 'vitest';
import { CATEGORIES_BY_KIND } from '../data/categories';
import { Transaction } from '../types/bookkeeping';
import { buildReceiptText, canShareReceipt, buildReceiptFor } from './receipt';

const retail = CATEGORIES_BY_KIND.masuk.find((c) => c.isRetail)!.name;
const tx: Transaction = {
  id: 't1', date: '2027-01-01', kind: 'masuk', category: retail, amount: 150000,
  accountId: 'a1', quantity: 2, note: 'rahasia', createdAt: '2027-01-01T00:00:00Z',
};

describe('bukti bayar', () => {
  it('hanya untuk penjualan atau jasa yang tidak dibatalkan', () => {
    expect(canShareReceipt(tx)).toBe(true);
    expect(canShareReceipt({ ...tx, category: 'DP & Pelunasan' })).toBe(true);
    expect(canShareReceipt({ ...tx, voided: true })).toBe(false);
    expect(canShareReceipt({ ...tx, kind: 'keluar' })).toBe(false);
  });

  it('memuat barang dan total tanpa catatan internal', () => {
    const text = buildReceiptText(tx, 'PSA Jewellery', 'Gelang');
    expect(text).toContain('Gelang x2');
    expect(text).toContain('150.000');
    expect(text).not.toContain('rahasia');
  });
});

const notaLine = (id: string, patch: Partial<Transaction> = {}): Transaction => ({
  id,
  date: '2027-01-01',
  kind: 'masuk',
  category: 'Jasa Perawatan & Peremajaan',
  subcategory: id,
  amount: 10_000,
  accountId: 'acc_tunai',
  reference: 'KSR-270101-ABC123',
  createdAt: '2027-01-01T00:00:00.000Z',
  ...patch,
});
const noItem = () => undefined;

describe('buildReceiptFor', () => {
  it('struk satu baris nota kasir memuat seluruh nota', () => {
    const a = notaLine('Poles');
    const b = notaLine('Patri', { amount: 15_000 });
    const text = buildReceiptFor(a, [a, b, notaLine('Batal', { voided: true })], 'Toko', noItem);
    expect(text).toContain('Poles');
    expect(text).toContain('Patri');
    expect(text).not.toContain('Batal');
    expect(text).toContain('Total dibayar: Rp\u00a025.000');
  });

  it('nomor nota ketikan sendiri tidak digabung', () => {
    const a = notaLine('Poles', { reference: '001' });
    const b = notaLine('Patri', { reference: '001' });
    expect(buildReceiptFor(a, [a, b], 'Toko', noItem)).not.toContain('Patri');
  });
});
