import { FormEvent, useState } from 'react';
import { CATEGORIES_BY_KIND } from '../../data/categories';
import { formatInputDigits, generateId, parseNumericInput } from '../../utils/format';
import { CartLine, SERVICE_CATEGORY } from './cart';

const SERVICE_TYPES = CATEGORIES_BY_KIND.masuk.find((c) => c.name === SERVICE_CATEGORY)!.subcategories;

export function ServicePicker({ onAdd }: { onAdd: (line: CartLine) => void }) {
  const [type, setType] = useState('');
  const [price, setPrice] = useState('');
  const [note, setNote] = useState('');
  const ready = Boolean(type) && parseNumericInput(price) > 0;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    onAdd({
      key: generateId('cart'),
      label: type,
      category: SERVICE_CATEGORY,
      subcategory: type,
      price: parseNumericInput(price),
      qty: 1,
      note: note.trim() || undefined,
    });
    setType('');
    setPrice('');
    setNote('');
  };

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-line bg-surface p-4">
      <h2 className="text-xs font-semibold text-ink">Jenis jasa</h2>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Jenis jasa">
        {SERVICE_TYPES.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={type === t}
            onClick={() => setType(t)}
            className={`min-w-0 rounded-lg border px-2 py-2.5 text-sm font-medium ${
              type === t ? 'border-accent bg-accent text-white' : 'border-line-strong bg-surface text-ink'
            }`}
          >
            {t}
          </button>
        ))}
      </div>
      <label className="block text-xs font-medium text-ink-muted">
        Biaya jasa (Rp)
        <input
          inputMode="numeric"
          value={price}
          onChange={(e) => setPrice(formatInputDigits(e.target.value))}
          className="num-tabular mt-1 w-full rounded-lg border border-line-strong bg-surface px-3 py-2.5 text-base text-ink"
        />
      </label>
      <label className="block text-xs font-medium text-ink-muted">
        Keterangan barang (boleh kosong)
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="mis. gelang putus"
          className="mt-1 w-full rounded-lg border border-line-strong bg-surface px-3 py-2.5 text-base text-ink"
        />
      </label>
      <button type="submit" disabled={!ready} className="w-full rounded-lg bg-accent py-3 text-sm font-semibold text-white disabled:opacity-50">
        Tambah ke keranjang
      </button>
      <p className="text-xs text-ink-muted">Untuk jasa yang belum lunas atau pakai DP, catat di menu Tagihan.</p>
    </form>
  );
}
