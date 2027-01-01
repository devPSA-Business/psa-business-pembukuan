import { Transaction } from '../../types/bookkeeping';

/**
 * Efek yang TIDAK ikut dibatalkan. Peralatan belum tertaut ke transaksi belinya (butuh field baru),
 * jadi pemilik diingatkan. Hanya peringatan; tidak mengubah angka.
 */
export function voidNotice(tx: Pick<Transaction, 'kind' | 'subcategory'>): string | null {
  if (tx.kind === 'keluar' && tx.subcategory === 'Beli Peralatan') {
    return 'Membatalkan catatan ini tidak menghapus peralatan. Bila pembeliannya batal, hapus juga di menu Peralatan.';
  }
  return null;
}
