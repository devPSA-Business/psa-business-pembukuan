import { useEffect, useState } from 'react';
import { Coins, MoreHorizontal, ShoppingBag, Sparkles } from 'lucide-react';
import { QuickEntryPreset } from '../../types/bookkeeping';
import { GoldView } from '../GoldView';
import { CartPanel } from './CartPanel';
import { formatRp } from '../../utils/format';
import { CartLine, cartTotal, RETAIL_CATEGORY, SERVICE_CATEGORY } from './cart';
import { ProductPicker } from './ProductPicker';
import { ServicePicker } from './ServicePicker';

export type CashierTab = 'jual' | 'jasa' | 'emas' | 'lain';

const TABS = [
  { id: 'jual', label: 'Jual', icon: ShoppingBag },
  { id: 'jasa', label: 'Jasa', icon: Sparkles },
  { id: 'emas', label: 'Beli Emas', icon: Coins },
  { id: 'lain', label: 'Lainnya', icon: MoreHorizontal },
] as const;

/** Tombol catat cepat membuka tab kasir yang cocok; selebihnya (termasuk salin transaksi) ke formulir biasa. */
export function cashierTabFor(preset: QuickEntryPreset | null | undefined): CashierTab {
  if (!preset) return 'jual';
  if (preset.editTransaction || preset.kind !== 'masuk') return 'lain';
  if (preset.category === RETAIL_CATEGORY) return 'jual';
  if (preset.category === SERVICE_CATEGORY) return 'jasa';
  return 'lain';
}

interface CashierViewProps {
  tab: CashierTab;
  onTabChange: (tab: CashierTab) => void;
  lines: CartLine[];
  onLinesChange: (update: (lines: CartLine[]) => CartLine[]) => void;
  /** Formulir pencatatan biasa untuk tab "Lainnya". */
  other: React.ReactNode;
}

export function CashierView({ tab, onTabChange, lines, onLinesChange, other }: CashierViewProps) {
  const [added, setAdded] = useState('');
  const add = (line: CartLine) => {
    onLinesChange((current) => {
      const same = line.inventoryItemId && current.find((l) => l.inventoryItemId === line.inventoryItemId);
      return same
        ? current.map((l) => (l.key === same.key ? { ...l, qty: l.qty + 1 } : l))
        : [...current, line];
    });
    setAdded(`${line.label} masuk keranjang.`);
  };
  const selling = tab === 'jual' || tab === 'jasa';
  // Tombol melayang disembunyikan saat keranjang sudah terlihat, agar tidak menutupi isinya.
  const [cartVisible, setCartVisible] = useState(false);
  useEffect(() => {
    const cart = document.getElementById('keranjang');
    if (!cart || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setCartVisible(entry.isIntersecting), {
      rootMargin: '0px 0px -160px 0px',
    });
    observer.observe(cart);
    return () => observer.disconnect();
  }, [selling]);

  return (
    <div className="space-y-4" data-component-id="cashier">
      <div role="tablist" aria-label="Jenis catatan" className="grid grid-cols-4 gap-1 rounded-xl bg-surface-muted p-1">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => onTabChange(id)}
            className={`flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-xs font-semibold ${
              tab === id ? 'bg-surface text-accent shadow-sm' : 'text-ink-muted'
            }`}
          >
            <Icon className="h-4 w-4" />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>

      <p role="status" className="sr-only">{added}</p>

      {tab === 'emas' && <GoldView />}
      {tab === 'lain' && other}
      {/* Keranjang tetap terpasang saat pindah tab agar isian pembayaran tidak hilang. */}
      <div className={selling ? 'grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start' : 'hidden'}>
        <div className="min-w-0 lg:col-span-7">
          {tab === 'jual' && <ProductPicker lines={lines} onAdd={add} />}
          {tab === 'jasa' && <ServicePicker onAdd={add} />}
        </div>
        <div className="min-w-0 lg:col-span-5">
          <CartPanel lines={lines} onLinesChange={onLinesChange} />
        </div>
      </div>

      {selling && lines.length > 0 && !cartVisible && (
        <button
          type="button"
          onClick={() => document.getElementById('keranjang')?.scrollIntoView({ behavior: 'smooth' })}
          className="sticky bottom-24 z-20 w-full rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-white shadow-lg lg:hidden"
        >
          Lihat keranjang ({lines.length}) · {formatRp(cartTotal(lines))}
        </button>
      )}
    </div>
  );
}
