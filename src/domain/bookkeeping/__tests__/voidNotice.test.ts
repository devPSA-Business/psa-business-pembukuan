import { describe, expect, it } from 'vitest';
import { voidNotice } from '../voidNotice';

describe('peringatan saat membatalkan', () => {
  it('mengingatkan bahwa peralatan tidak ikut terhapus', () => {
    expect(voidNotice({ kind: 'keluar', subcategory: 'Beli Peralatan' })).toContain('tidak menghapus peralatan');
  });
  it('diam untuk pengeluaran lain', () => {
    expect(voidNotice({ kind: 'keluar', subcategory: 'Listrik' })).toBeNull();
    expect(voidNotice({ kind: 'masuk', subcategory: 'Beli Peralatan' })).toBeNull();
  });
});
