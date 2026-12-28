import { describe, expect, it } from 'vitest';
import { suggestAmount } from './suggestAmount';

describe('suggestAmount', () => {
  it('mengikuti jumlah selama nominal masih saran', () => {
    expect(suggestAmount(25000, 25000, 1, 25000, 5)).toBe(125000);
  });
  it('mengikuti harga saat barang diganti', () => {
    expect(suggestAmount(25000, 25000, 1, 40000, 1)).toBe(40000);
  });
  it('tidak menimpa harga yang diketik sendiri', () => {
    expect(suggestAmount(20000, 25000, 1, 40000, 2)).toBeNull();
  });
  it('mengosongkan saran lama bila barang baru tanpa harga', () => {
    expect(suggestAmount(25000, 25000, 1, 0, 1)).toBe(0);
  });
  it('mengabaikan jumlah yang tidak sah', () => {
    expect(suggestAmount(25000, 25000, 1, 25000, 0)).toBeNull();
  });
});
