import { CATEGORIES_BY_KIND } from '../../data/categories';
import { Transaction, TransactionKind } from '../../types/bookkeeping';

const LEGACY_STOCK_PURCHASE_CATEGORIES = new Set([
  'Beli Barang Dagangan (Stok)',
  'Bahan Perawatan & Sepuh',
  'Kemasan, Kotak & Display',
]);

function hasCategoryFlag(
  kind: TransactionKind,
  category: string,
  flag: 'isRetail' | 'isService' | 'isStockPurchase' | 'isReturn'
): boolean {
  return Boolean(CATEGORIES_BY_KIND[kind].find((item) => item.name === category)?.[flag]);
}

export function isRetailCategory(category: string): boolean {
  return hasCategoryFlag('masuk', category, 'isRetail');
}

export function isServiceCategory(category: string): boolean {
  return hasCategoryFlag('masuk', category, 'isService');
}

export function isStockPurchaseCategory(category: string): boolean {
  return (
    hasCategoryFlag('keluar', category, 'isStockPurchase') ||
    LEGACY_STOCK_PURCHASE_CATEGORIES.has(category)
  );
}

export function isReturnTransaction(
  tx: Pick<Transaction, 'kind' | 'isReturn' | 'category'>
): boolean {
  return (
    tx.kind === 'keluar' &&
    (Boolean(tx.isReturn) || hasCategoryFlag('keluar', tx.category, 'isReturn'))
  );
}

/** Kategori keluar yang menambah stok: belanja stok atau retur pelanggan. */
export function isStockIncreaseTransaction(
  tx: Pick<Transaction, 'kind' | 'category' | 'isReturn'>
): boolean {
  return tx.kind === 'keluar' && (isReturnTransaction(tx) || isStockPurchaseCategory(tx.category));
}

/** Penyesuaian dari Cocokkan Kas; dikenali dari penanda sistem, bukan teks isian. */
export function isCashAdjustment(tx: Pick<Transaction, 'source'>): boolean {
  return tx.source === 'cek_saldo';
}

/** Aturan skema 6 berbasis teks. Hanya untuk migrasi v7; jangan dipakai menghitung laporan. */
export function isLegacyCashAdjustment(tx: Pick<Transaction, 'reference' | 'counterparty' | 'note'>): boolean {
  return (
    tx.reference === 'REKONSILIASI' &&
    (tx.counterparty === 'Penyesuaian Cek Saldo' || Boolean(tx.note?.startsWith('Koreksi saldo nyata:')))
  );
}
