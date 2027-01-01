import { useState } from 'react';
import { useBookkeeping } from '../../context/BookkeepingContext';
import { CATEGORIES_BY_KIND } from '../../data/categories';
import { formatInputDigits, formatRp, generateId, isActiveRecord, parseNumericInput } from '../../utils/format';
import { CartLine, lastSubcategoryFor, RETAIL_CATEGORY } from './cart';

const LIMIT = 12;
const RETAIL_TYPES = CATEGORIES_BY_KIND.masuk.find((c) => c.name === RETAIL_CATEGORY)!.subcategories;

export function ProductPicker({ lines, onAdd }: { lines: CartLine[]; onAdd: (line: CartLine) => void }) {
  const { state } = useBookkeeping();
  const [query, setQuery] = useState('');
  const [type, setType] = useState('');
  const [price, setPrice] = useState('');
  const keyword = query.trim().toLowerCase();
  const items = state.inventory.filter(
    (i) =>
      isActiveRecord(i) &&
      i.group === 'barang_dagangan' &&
      `${i.name} ${i.sku ?? ''}`.toLowerCase().includes(keyword)
  );

  const addManual = () => {
    const value = parseNumericInput(price);
    if (!type || value <= 0) return;
    onAdd({ key: generateId('cart'), label: type, category: RETAIL_CATEGORY, subcategory: type, price: value, qty: 1 });
    setType('');
    setPrice('');
  };

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-line bg-surface p-4">
        <label htmlFor="kasir-cari" className="block text-xs font-semibold text-ink">Cari barang di stok</label>
        <input
          id="kasir-cari"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Nama atau kode"
          className="mt-1.5 w-full rounded-lg border border-line-strong bg-surface px-3 py-2.5 text-base text-ink"
        />
        {items.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted">Barang tidak ada di stok. Pakai "Barang tanpa stok" di bawah.</p>
        ) : (
          <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {items.slice(0, LIMIT).map((item) => {
              const inCart = lines.find((l) => l.inventoryItemId === item.id)?.qty ?? 0;
              const left = item.stock - inCart;
              return (
                <li key={item.id} className="min-w-0">
                  <button
                    type="button"
                    disabled={left <= 0}
                    onClick={() =>
                      onAdd({
                        key: generateId('cart'),
                        label: item.name,
                        category: RETAIL_CATEGORY,
                        subcategory: lastSubcategoryFor(state.transactions, item.id),
                        price: item.sellPrice ?? 0,
                        qty: 1,
                        inventoryItemId: item.id,
                      })
                    }
                    className="flex h-full w-full flex-col justify-between gap-1 rounded-xl border border-line bg-surface p-3 text-left hover:border-accent disabled:opacity-50"
                  >
                    <span className="break-words text-sm font-medium text-ink">{item.name}</span>
                    <span className="num-tabular text-sm font-semibold text-accent">
                      {item.sellPrice ? formatRp(item.sellPrice) : 'Isi harga'}
                    </span>
                    <span className="text-xs text-ink-muted">{left > 0 ? `Sisa ${left} ${item.unit}` : 'Habis'}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {items.length > LIMIT && (
          <p className="mt-2 text-xs text-ink-muted">{items.length - LIMIT} barang lain. Ketik untuk mencari.</p>
        )}
      </section>

      <section className="rounded-xl border border-line bg-surface p-4">
        <h2 className="text-xs font-semibold text-ink">Barang tanpa stok</h2>
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Jenis barang">
          {RETAIL_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={type === t}
              onClick={() => setType(t)}
              className={`rounded-lg border px-3 py-2 text-sm font-medium ${
                type === t ? 'border-accent bg-accent text-white' : 'border-line-strong bg-surface text-ink'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addManual();
          }}
          className="mt-3 flex gap-2"
        >
          <input
            aria-label="Harga barang tanpa stok"
            inputMode="numeric"
            placeholder="Harga (Rp)"
            value={price}
            onChange={(e) => setPrice(formatInputDigits(e.target.value))}
            className="num-tabular min-w-0 flex-1 rounded-lg border border-line-strong bg-surface px-3 py-2.5 text-base text-ink"
          />
          <button
            type="submit"
            disabled={!type || parseNumericInput(price) <= 0}
            className="rounded-lg bg-accent px-4 text-sm font-semibold text-white disabled:opacity-50"
          >
            Tambah
          </button>
        </form>
      </section>
    </div>
  );
}
