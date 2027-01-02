import { useEffect, useState } from 'react';
import { BookOpen, Coins, MoreHorizontal, Receipt, ShoppingBag, Sparkles } from 'lucide-react';
import { QuickEntryPreset } from '../../types/bookkeeping';
import { GoldView } from '../GoldView';
import { CartPanel } from './CartPanel';
import { formatRp, toDateInputValue } from '../../utils/format';
import { useBookkeeping } from '../../context/BookkeepingContext';
import { getDayCash } from '../../utils/analytics';
import { TodayCashLine } from '../TodayCashLine';
import { CartLine, cartTotal, CheckoutDraft, RETAIL_CATEGORY, SERVICE_CATEGORY } from './cart';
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
  draft: CheckoutDraft;
  onDraftChange: (update: (draft: CheckoutDraft) => CheckoutDraft) => void;
  /** Formulir pencatatan biasa untuk tab "Lainnya". */
  other: React.ReactNode;
  onExpense: () => void;
  onHistory: () => void;
}

export function CashierView({ tab, onTabChange, lines, onLinesChange, draft, onDraftChange, other, onExpense, onHistory }: CashierViewProps) {
  const { state } = useBookkeeping();
  const [added, setAdded] = useState('');
  // Baris yang baru masuk atau bertambah disorot sebentar; hanya tampilan.
  const [flash, setFlash] = useState<{ key: string; n: number } | null>(null);
  const add = (line: CartLine) => {
    const existing = line.inventoryItemId && lines.find((l) => l.inventoryItemId === line.inventoryItemId);
    setFlash((f) => ({ key: existing ? existing.key : line.key, n: (f?.n ?? 0) + 1 }));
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
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface p-3">
        <TodayCashLine today={getDayCash(state, toDateInputValue())} className="min-w-0" />
        <div className="flex gap-2">
          <button type="button" onClick={onExpense} className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 py-2 text-xs font-semibold text-ink">
            <Receipt className="h-4 w-4" /> Kas Keluar
          </button>
          <button type="button" onClick={onHistory} className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 py-2 text-xs font-semibold text-ink">
            <BookOpen className="h-4 w-4" /> Riwayat
          </button>
        </div>
      </div>

      <div role="tablist" aria-label="Jenis catatan" className="grid grid-cols-4 gap-1 rounded-xl bg-surface-muted p-1">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => onTabChange(id)}
            className={`flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-xs font-semibold transition-colors ${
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
          <CartPanel flash={flash} onFlashEnd={() => setFlash(null)} lines={lines} onLinesChange={onLinesChange} draft={draft} onDraftChange={onDraftChange} />
        </div>
      </div>

      {selling && lines.length > 0 && !cartVisible && (
        <button
          type="button"
          onClick={() => document.getElementById('keranjang')?.scrollIntoView({ behavior: 'smooth' })}
          className="sticky bottom-24 z-20 w-full rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-white shadow-lg lg:hidden"
        >
          <span key={flash?.n ?? 0} className={flash ? 'denyut inline-block' : 'inline-block'}>
            Lihat keranjang ({lines.length}) · {formatRp(cartTotal(lines))}
          </span>
        </button>
      )}
    </div>
  );
}
