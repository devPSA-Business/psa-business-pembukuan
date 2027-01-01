import { CheckoutLine } from '../../domain/bookkeeping/reducer';
import { Transaction } from '../../types/bookkeeping';

export const RETAIL_CATEGORY = 'Penjualan Retail Perhiasan';
export const SERVICE_CATEGORY = 'Jasa Perawatan & Peremajaan';

export interface CartLine {
  key: string;
  label: string;
  category: string;
  subcategory: string;
  /** Harga satuan; 0 = belum diisi. */
  price: number;
  qty: number;
  inventoryItemId?: string;
  note?: string;
}

/** Isian pembayaran. Disimpan di App bersama keranjang agar tidak hilang saat pindah halaman. */
export interface CheckoutDraft {
  accountId: string;
  customer: string;
  /** Kosong = hari ini. */
  date: string;
  received: string;
  /** Nota ditahan yang sedang dibuka; salinannya baru dihapus setelah pembayaran tersimpan. */
  heldId?: string;
}

export const EMPTY_DRAFT: CheckoutDraft = { accountId: '', customer: '', date: '', received: '' };

export const cartTotal = (lines: CartLine[]) => lines.reduce((sum, l) => sum + l.price * l.qty, 0);

export const toCheckoutLines = (lines: CartLine[]): CheckoutLine[] =>
  lines.map((l) => ({
    category: l.category,
    subcategory: l.subcategory,
    amount: l.price * l.qty,
    inventoryItemId: l.inventoryItemId,
    quantity: l.inventoryItemId ? l.qty : undefined,
    note: l.note || undefined,
  }));

/** Jenis yang terakhir dipakai untuk barang ini; diambil dari catatan, bukan ditebak dari nama. */
export function lastSubcategoryFor(transactions: Transaction[], itemId: string): string {
  const latest = transactions
    .filter((t) => !t.voided && t.kind === 'masuk' && t.inventoryItemId === itemId && t.subcategory)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  return latest?.subcategory ?? '';
}

/** Pilihan cepat "uang diterima": uang pas, lalu dibulatkan ke pecahan yang umum. */
export function quickCashOptions(total: number): number[] {
  if (total <= 0) return [];
  const rounded = [20_000, 50_000, 100_000].map((note) => Math.ceil(total / note) * note);
  return [...new Set([total, ...rounded])];
}
