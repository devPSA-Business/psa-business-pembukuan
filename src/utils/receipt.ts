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

/** Satu struk untuk semua baris satu nota kasir. Baris yang dibatalkan tidak ikut. */
export function buildSaleReceiptText(
  txs: Transaction[],
  businessName: string,
  itemName: (id: string) => string | undefined
): string {
  const active = txs.filter((t) => !t.voided);
  const first = active[0];
  if (!first) return '';
  return [
    businessName,
    'Bukti Pembayaran',
    `Tanggal: ${formatDateID(first.date)}`,
    first.reference ? `Nota: ${first.reference}` : '',
    first.counterparty ? `Pelanggan: ${first.counterparty}` : '',
    ...active.map((t) => {
      const name = (t.inventoryItemId && itemName(t.inventoryItemId)) || t.subcategory || t.category;
      return `${name}${t.quantity ? ` x${t.quantity}` : ''}: ${formatRp(t.amount)}`;
    }),
    `Total dibayar: ${formatRp(active.reduce((sum, t) => sum + t.amount, 0))}`,
    'Terima kasih.',
  ]
    .filter(Boolean)
    .join('\n');
}

/** Nomor nota buatan Kasir. Nota ketikan sendiri bisa sama antar transaksi, jadi tidak digabung. */
const CASHIER_REFERENCE = /^KSR-\d{6}-/;

/** Struk dari Riwayat: baris nota Kasir menghasilkan struk seluruh nota. */
export function buildReceiptFor(
  tx: Transaction,
  all: Transaction[],
  businessName: string,
  itemName: (id: string) => string | undefined
): string {
  if (tx.reference && CASHIER_REFERENCE.test(tx.reference)) {
    const lines = all.filter((t) => t.reference === tx.reference && canShareReceipt(t));
    return buildSaleReceiptText(lines, businessName, itemName);
  }
  return buildReceiptText(tx, businessName, tx.inventoryItemId ? itemName(tx.inventoryItemId) : undefined);
}

/** Bagikan lewat lembar bagikan HP; bila tidak ada, salin. Mengembalikan 'batal' bila pengguna menutupnya. */
export async function shareText(text: string): Promise<'dibagikan' | 'disalin' | 'batal' | 'gagal'> {
  try {
    if (typeof navigator.share === 'function') {
      await navigator.share({ text });
      return 'dibagikan';
    }
    await navigator.clipboard.writeText(text);
    return 'disalin';
  } catch (error) {
    return (error as Error)?.name === 'AbortError' ? 'batal' : 'gagal';
  }
}
