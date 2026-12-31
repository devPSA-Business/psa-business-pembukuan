import { isCashAdjustment, isRetailCategory, isServiceCategory } from '../domain/accounting/classify';
import { Transaction } from '../types/bookkeeping';
import { formatDateID, formatRp } from './format';

/** Bukti bayar hanya untuk penjualan dan jasa yang masih berlaku. */
export function canShareReceipt(tx: Transaction): boolean {
  return (
    tx.kind === 'masuk' &&
    !tx.voided &&
    !isCashAdjustment(tx) &&
    (isRetailCategory(tx.category) || isServiceCategory(tx.category) || tx.category === 'DP & Pelunasan')
  );
}

/** Teks bukti bayar. Catatan internal, modal, dan nama rekening sengaja tidak ikut. */
export function buildReceiptText(tx: Transaction, businessName: string, itemName?: string): string {
  const what = itemName || tx.subcategory || tx.category;
  return [
    businessName,
    'Bukti Pembayaran',
    `Tanggal: ${formatDateID(tx.date)}`,
    tx.reference ? `Nota: ${tx.reference}` : '',
    tx.counterparty ? `Pelanggan: ${tx.counterparty}` : '',
    `${what}${itemName && tx.quantity ? ` x${tx.quantity}` : ''}`,
    `Total dibayar: ${formatRp(tx.amount)}`,
    'Terima kasih.',
  ]
    .filter(Boolean)
    .join('\n');
}
