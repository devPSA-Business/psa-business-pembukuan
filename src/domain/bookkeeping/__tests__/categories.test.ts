import { describe, expect, it } from 'vitest';
import { CATEGORIES_BY_KIND, defaultSubcategory, requiresSubcategoryChoice } from '../../../data/categories';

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

describe('jenis barang retail', () => {
  it('memuat jenis yang dijual toko tanpa menghapus nama lama', () => {
    const subs = CATEGORIES_BY_KIND.masuk[0].subcategories;
    for (const name of ['Gelang', 'Liontin / Set', 'Gelang Kaki', 'Bros', 'Full Set', 'Couple']) {
      expect(subs).toContain(name);
    }
  });
});
