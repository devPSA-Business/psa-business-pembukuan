import { QuickEntryPreset } from '../types/bookkeeping';

/** Catat cepat yang dipakai Beranda dan Area Kerja, agar kategorinya tidak berbeda. */
export const QUICK_PRESETS = {
  penjualan: { kind: 'masuk', category: 'Penjualan Retail Perhiasan' },
  jasa: { kind: 'masuk', category: 'Jasa Perawatan & Peremajaan', subcategory: 'Cuci & Ultrasonic' },
  belanjaStok: { kind: 'keluar', category: 'Belanja Stok Barang', subcategory: 'Stok Cincin & Gelang' },
  pengeluaran: { kind: 'keluar' },
} satisfies Record<string, QuickEntryPreset>;
