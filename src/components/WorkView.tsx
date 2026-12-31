import { useState } from 'react';
import { BookOpen, Coins, Package, PackagePlus, Receipt, ShoppingBag, Sparkles } from 'lucide-react';
import { useBookkeeping, useBookkeepingDerived } from '../context/BookkeepingContext';
import { QuickEntryPreset, ViewTab } from '../types/bookkeeping';
import { getDayCash, getRecentActivity } from '../utils/analytics';
import { formatRp, toDateInputValue } from '../utils/format';
import { findCatalogItems } from '../utils/catalog';
import { QUICK_PRESETS } from '../data/quickPresets';
import { HubTile } from './HubTile';
import { ServiceOrders } from './ServiceOrders';
import { RecentActivityList } from './RecentActivityList';
import { TodayCashLine } from './TodayCashLine';

const CATALOG_LIMIT = 8;

interface WorkViewProps {
  onNavigate: (tab: ViewTab) => void;
  onStartRecord: (preset: QuickEntryPreset) => void;
}

export function WorkView({ onNavigate, onStartRecord }: WorkViewProps) {
  const { state } = useBookkeeping();
  const derived = useBookkeepingDerived();
  const [query, setQuery] = useState('');

  const today = getDayCash(state, toDateInputValue());
  const recent = getRecentActivity(state);
  const keyword = query.trim();
  const matches = findCatalogItems(state.inventory, query);

  return (
    <div className="space-y-4 lg:space-y-6">
      <section aria-label="Catat cepat" className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
        <HubTile primary label="Penjualan" icon={ShoppingBag} onClick={() => onStartRecord(QUICK_PRESETS.penjualan)} />
        <HubTile primary label="Jasa" icon={Sparkles} onClick={() => onStartRecord(QUICK_PRESETS.jasa)} />
        <HubTile label="Beli Emas" icon={Coins} onClick={() => onNavigate('emas')} />
        <HubTile label="Belanja Stok" icon={PackagePlus} onClick={() => onStartRecord(QUICK_PRESETS.belanjaStok)} />
        <HubTile label="Pengeluaran" icon={Receipt} onClick={() => onStartRecord(QUICK_PRESETS.pengeluaran)} />
        <HubTile label="Riwayat" icon={BookOpen} onClick={() => onNavigate('riwayat')} />
      </section>

      <section className="rounded-xl border border-line bg-surface p-4">
        <TodayCashLine today={today} />
      </section>

      <ServiceOrders />

      <section aria-labelledby="cek-barang-title" className="rounded-xl border border-line bg-surface p-4 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 id="cek-barang-title" className="text-base font-semibold text-ink">Cek Barang</h2>
          <button
            type="button"
            onClick={() => onNavigate('stok')}
            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-accent hover:underline"
          >
            <Package className="h-4 w-4" />
            Kelola stok{derived.lowStockCount > 0 ? ` (${derived.lowStockCount} menipis)` : ''}
          </button>
        </div>
        <label htmlFor="cek-barang" className="mt-3 block text-xs font-medium text-ink-muted">
          Nama atau kode barang
        </label>
        <input
          id="cek-barang"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="mt-1 w-full rounded-lg border border-line-strong bg-surface px-3 py-2.5 text-base text-ink"
        />
        {keyword && matches.length === 0 && (
          <p role="status" className="mt-3 text-sm text-ink-muted">
            Tidak ada barang yang cocok. Coba kata lain atau tambahkan di Stok.
          </p>
        )}
        {matches.length > 0 && (
          <ul className="mt-2 divide-y divide-line">
            {matches.slice(0, CATALOG_LIMIT).map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="break-words text-sm font-medium text-ink">{item.name}</p>
                  <p className={`text-xs ${item.stock <= item.minStock ? 'font-medium text-warning' : 'text-ink-muted'}`}>
                    Sisa {item.stock} {item.unit}
                  </p>
                </div>
                <p className="num-tabular shrink-0 text-sm font-semibold text-ink">
                  {item.sellPrice ? formatRp(item.sellPrice) : 'Harga belum diisi'}
                </p>
              </li>
            ))}
          </ul>
        )}
        {matches.length > CATALOG_LIMIT && (
          <p className="mt-2 text-xs text-ink-muted">
            {matches.length - CATALOG_LIMIT} barang lain. Ketik lebih lengkap untuk mempersempit.
          </p>
        )}
      </section>

      <section className="rounded-xl border border-line bg-surface p-4 sm:p-6">
        <h2 className="border-b border-line pb-3 text-base font-semibold text-ink">Catatan Terakhir</h2>
        <RecentActivityList entries={recent} onStartRecord={onStartRecord} />
      </section>
    </div>
  );
}
