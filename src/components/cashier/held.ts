import { generateId } from '../../utils/format';
import { storageKey } from '../../utils/namespace';
import { CartLine } from './cart';

/** Nota yang ditunda. Bukan catatan pembukuan: tidak mengubah kas/stok dan tidak ikut cadangan. */
export interface HeldCart {
  id: string;
  heldAt: string;
  customer: string;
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
    return raw.filter(
      (h): h is HeldCart =>
        !!h && typeof h.id === 'string' && typeof h.customer === 'string' && Array.isArray(h.lines) && h.lines.length > 0 && h.lines.every(isLine)
    );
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

export function holdCart(lines: CartLine[], customer: string): boolean {
  const carts = readHeldCarts();
  if (lines.length === 0 || carts.length >= HELD_LIMIT) return false;
  return write([...carts, { id: generateId('held'), heldAt: new Date().toISOString(), customer: customer.trim(), lines }]);
}

export const removeHeldCart = (id: string): boolean => write(readHeldCarts().filter((h) => h.id !== id));
