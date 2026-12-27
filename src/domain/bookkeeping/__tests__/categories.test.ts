import { describe, expect, it } from 'vitest';
import { defaultSubcategory, requiresSubcategoryChoice } from '../../../data/categories';

describe('pilihan sub-kategori awal', () => {
  it('penjualan retail tidak terisi otomatis', () => {
    expect(requiresSubcategoryChoice('masuk', 'Penjualan Retail Perhiasan')).toBe(true);
    expect(defaultSubcategory('masuk', 'Penjualan Retail Perhiasan')).toBe('');
  });

  it('kategori lain tetap terisi pilihan pertama', () => {
    expect(defaultSubcategory('masuk', 'Jasa Perawatan & Peremajaan')).toBe('Cuci & Ultrasonic');
    expect(defaultSubcategory('keluar', 'Operasional Toko')).toBe('Sewa Tempat');
  });
});
