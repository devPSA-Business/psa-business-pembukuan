import { describe, expect, it } from 'vitest';
import { suggestAmount } from './suggestAmount';

describe('suggestAmount', () => {
  it('mengikuti jumlah selama nominal masih otomatis', () => {
    expect(suggestAmount(25000, 25000, 1, 5)).toBe(125000);
    expect(suggestAmount(0, 25000, 1, 3)).toBe(75000);
  });
  it('tidak menimpa nominal yang diketik sendiri', () => {
    expect(suggestAmount(20000, 25000, 1, 5)).toBeNull();
  });
  it('mengabaikan jumlah yang belum sah', () => {
    expect(suggestAmount(25000, 25000, 1, 0)).toBeNull();
    expect(suggestAmount(25000, 25000, 1, 1.5)).toBeNull();
  });
});
