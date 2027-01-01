import { generateId } from '../../utils/format';
import { storageKey } from '../../utils/namespace';
import { CartLine } from './cart';

/** Nota yang ditunda. Bukan catatan pembukuan: tidak mengubah kas/stok dan tidak ikut cadangan. */
export interface HeldCart {
  id: string;
  heldAt: string;
  customer: string;
  /** Hanya diisi bila tanggal nota bukan hari saat ditahan. */
  date?: string;
  lines: CartLine[];
}

const KEY = storageKey('nota_ditahan');
export const HELD_LIMIT = 10;

const isLine = (l: unknown): l is CartLine => {
  const x = l as Partial<CartLine> | null;
  return (
    !!x &&
    [x.key, x.label, x.category, x.subcategory].every((v) => typeof v === 'string') &&
    Number.isFinite(x.price) &&
    Number.isFinite(x.qty) &&
    x.qty! > 0
  );
};

export function readHeldCarts(): HeldCart[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) || '[]');
    if (!Array.isArray(raw)) return [];
    const carts = raw.filter(
      (h): h is HeldCart =>
        !!h && typeof h.id === 'string' && typeof h.customer === 'string' && Array.isArray(h.lines) && h.lines.length > 0 && h.lines.every(isLine)
    );
    // Tanggal rusak diabaikan; notanya tetap dipakai.
    return carts.map((h) => (h.date === undefined || /^\d{4}-\d{2}-\d{2}$/.test(h.date) ? h : { ...h, date: undefined }));
  } catch {
    return [];
  }
}

/** false bila perangkat menolak menyimpan; pemanggil tidak boleh mengosongkan keranjang. */
function write(carts: HeldCart[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(carts));
    return true;
  } catch {
    return false;
  }
}

/** `id` diisi bila nota yang sudah ditahan dibuka lalu ditahan lagi: diperbarui, bukan digandakan. */
export function holdCart(lines: CartLine[], customer: string, date?: string, id?: string): boolean {
  const carts = readHeldCarts();
  const existing = carts.some((h) => h.id === id);
  if (lines.length === 0 || (!existing && carts.length >= HELD_LIMIT)) return false;
  const cart: HeldCart = {
    id: existing ? id! : generateId('held'),
    heldAt: new Date().toISOString(),
    customer: customer.trim(),
    date: date || undefined,
    lines,
  };
  return write(existing ? carts.map((h) => (h.id === id ? cart : h)) : [...carts, cart]);
}

export const removeHeldCart = (id: string): boolean => write(readHeldCarts().filter((h) => h.id !== id));
