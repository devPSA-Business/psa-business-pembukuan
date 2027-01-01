import { describe, expect, it } from 'vitest';
import { quickCashOptions } from './cart';

describe('pilihan cepat uang diterima', () => {
  it('memberi uang pas dan pembulatan tanpa pilihan ganda', () => {
    expect(quickCashOptions(35_000)).toEqual([35_000, 40_000, 50_000, 100_000]);
    expect(quickCashOptions(100_000)).toEqual([100_000]);
    expect(quickCashOptions(0)).toEqual([]);
  });
});
