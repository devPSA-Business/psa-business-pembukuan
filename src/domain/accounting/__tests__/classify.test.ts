import { describe, expect, it } from 'vitest';
import {
  isLegacyCashAdjustment,
  isRetailCategory,
  isReturnTransaction,
  isServiceCategory,
  isStockIncreaseTransaction,
  isStockPurchaseCategory,
} from '../classify';

describe('klasifikasi kategori terstruktur', () => {
  it('mengenali retail, jasa, dan belanja stok dari definisi kategori', () => {
    expect(isRetailCategory('Penjualan Retail Perhiasan')).toBe(true);
    expect(isServiceCategory('Jasa Perawatan & Peremajaan')).toBe(true);
    expect(isStockPurchaseCategory('Belanja Stok Barang')).toBe(true);
    expect(isStockPurchaseCategory('Bahan Perawatan & Kemasan')).toBe(true);
  });

  it('mempertahankan nama kategori stok lama secara eksplisit', () => {
    expect(isStockPurchaseCategory('Beli Barang Dagangan (Stok)')).toBe(true);
    expect(isStockPurchaseCategory('Bahan Perawatan & Sepuh')).toBe(true);
    expect(isStockPurchaseCategory('Kemasan, Kotak & Display')).toBe(true);
  });

  it('tidak menafsirkan kategori hanya karena teksnya mengandung kata jasa atau penjualan', () => {
    expect(isRetailCategory('Catatan penjualan jasa bebas')).toBe(false);
    expect(isServiceCategory('Catatan penjualan jasa bebas')).toBe(false);
    expect(isStockPurchaseCategory('Bukan belanja stok')).toBe(false);
  });

  it('mempertahankan penanda retur dan penyesuaian kas yang berlaku di skema 6', () => {
    expect(isReturnTransaction({
      kind: 'keluar',
      category: 'Retur & Refund Pelanggan',
      isReturn: false,
    })).toBe(true);
    expect(isStockIncreaseTransaction({
      kind: 'keluar',
      category: 'Belanja Stok Barang',
      isReturn: false,
    })).toBe(true);
    expect(isLegacyCashAdjustment({
      reference: 'REKONSILIASI',
      counterparty: 'Penyesuaian Cek Saldo',
      note: 'Koreksi saldo nyata: hitung fisik',
    })).toBe(true);
  });
});
