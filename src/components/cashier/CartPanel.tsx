import { useEffect, useState } from 'react';
import { CircleCheck, Minus, Plus, Share2, Trash2 } from 'lucide-react';
import { useBookkeeping } from '../../context/BookkeepingContext';
import { useToast } from '../../context/ToastContext';
import { CATEGORIES_BY_KIND } from '../../data/categories';
import { formatDateID, formatInputDigits, formatRp, formatTimeID, parseNumericInput, toDateInputValue } from '../../utils/format';
import { buildSaleReceiptText, shareText } from '../../utils/receipt';
import { CartLine, cartTotal, CheckoutDraft, EMPTY_DRAFT, quickCashOptions, RETAIL_CATEGORY, toCheckoutLines } from './cart';
import { holdCart, readHeldCarts, removeHeldCart, HeldCart } from './held';

const RETAIL_TYPES = CATEGORIES_BY_KIND.masuk.find((c) => c.name === RETAIL_CATEGORY)!.subcategories;
const field = 'w-full rounded-lg border border-line-strong bg-surface px-3 py-2.5 text-base text-ink';

interface CartPanelProps {
  flash?: { key: string; n: number } | null;
  onFlashEnd?: () => void;
  lines: CartLine[];
  onLinesChange: (update: (lines: CartLine[]) => CartLine[]) => void;
  draft: CheckoutDraft;
  onDraftChange: (update: (draft: CheckoutDraft) => CheckoutDraft) => void;
}

interface Done {
  reference: string;
  total: number;
  change: number;
  at: number;
  saved: boolean;
}

export function CartPanel({ flash, onFlashEnd, lines, onLinesChange, draft, onDraftChange }: CartPanelProps) {
  const { state, dispatch, saveFailed, afterSaved } = useBookkeeping();
  const { notify } = useToast();
  const { accountId, customer, date, received } = draft;
  const set = (change: Partial<CheckoutDraft>) => onDraftChange((d) => ({ ...d, ...change }));
  const setAccountId = (value: string) => set({ accountId: value });
  const setCustomer = (value: string) => set({ customer: value });
  const setDate = (value: string) => set({ date: value });
  const setReceived = (value: string) => set({ received: value });
  const [error, setError] = useState('');
  const [done, setDone] = useState<Done | null>(null);
  const [held, setHeld] = useState<HeldCart[]>(readHeldCarts);

  // Setelah Simpan, bawa kembalian dan tombol struk ke layar.
  useEffect(() => {
    if (done?.reference) document.getElementById('keranjang')?.scrollIntoView({ block: 'center' });
  }, [done?.reference]);

  // Salinan tahan bisa terhapus lewat "Coba simpan lagi" setelah layar ini dibuka ulang.
  useEffect(() => {
    setHeld(readHeldCarts());
  }, [saveFailed]);

  const account = state.accounts.find((a) => a.id === accountId) ?? state.accounts[0];
  const total = cartTotal(lines);
  const cash = parseNumericInput(received);
  const isCash = account?.type === 'tunai';
  const short = isCash && received !== '' && cash < total;

  const patch = (key: string, change: Partial<CartLine>) => {
    setError('');
    onLinesChange((current) => current.map((l) => (l.key === key ? { ...l, ...change } : l)));
  };

  const pay = () => {
    const problem = lines.some((l) => !l.subcategory)
      ? 'Pilih jenis barang pada setiap baris.'
      : lines.some((l) => l.price <= 0)
        ? 'Isi harga pada setiap baris.'
        : short
          ? 'Uang diterima kurang dari total.'
          : '';
    if (problem) return setError(problem);
    const result = dispatch(
      {
        type: 'sale/checkout',
        input: {
          date: date || toDateInputValue(),
          accountId: account.id,
          counterparty: customer,
          lines: toCheckoutLines(lines),
        },
      },
      { silentError: true }
    );
    if (!result.ok) return setError(result.error ?? 'Nota tidak tersimpan.');
    const reference = result.reference ?? '';
    const heldId = draft.heldId;
    setDone({ reference, total, change: isCash && cash > total ? cash - total : 0, at: Date.now(), saved: false });
    // Salinan tahan baru dihapus setelah nota benar-benar ada di perangkat.
    afterSaved(() => {
      if (heldId) {
        if (!removeHeldCart(heldId)) {
          notify('Nota tersimpan, tetapi salinan tahannya tidak terhapus. Hapus dari Nota ditahan agar tidak tercatat dua kali.', 'error');
        }
        setHeld(readHeldCarts());
      }
      setDone((d) => (d?.reference === reference ? { ...d, saved: true, at: Date.now() } : d));
    });
    onLinesChange(() => []);
    resetForm();
  };

  // Akun pilihan dipertahankan untuk nota berikutnya.
  const resetForm = () => {
    onDraftChange((d) => ({ ...EMPTY_DRAFT, accountId: d.accountId }));
    setError('');
  };

  const hold = () => {
    const heldDate = date === toDateInputValue() ? '' : date;
    if (!holdCart(lines, customer, heldDate, draft.heldId)) return setError('Nota tidak bisa ditahan. Selesaikan atau hapus nota yang sudah ditahan.');
    setHeld(readHeldCarts());
    setDone(null);
    onLinesChange(() => []);
    resetForm();
  };

  // Salinan tidak dihapus di sini: bila aplikasi ditutup sebelum dibayar, nota masih ada.
  const resume = (cart: HeldCart) => {
    setDone(null);
    setError('');
    set({ customer: cart.customer, date: cart.date ?? '', received: '', heldId: cart.id });
    onLinesChange(() => cart.lines);
  };

  const discard = (cart: HeldCart) => {
    if (!window.confirm(`Hapus nota ditahan senilai ${formatRp(cartTotal(cart.lines))}?`)) return;
    removeHeldCart(cart.id);
    setHeld(readHeldCarts());
  };

  const removeLine = (key: string) => {
    // Keranjang jadi kosong: isian nota ini tidak boleh terbawa ke nota berikutnya.
    if (lines.length === 1) resetForm();
    onLinesChange((current) => current.filter((l) => l.key !== key));
  };

  // Nota yang sedang terbuka di keranjang tidak ditampilkan di daftar.
  const waiting = held.filter((h) => lines.length === 0 || h.id !== draft.heldId);

  const share = async () => {
    // Tombol ini muncul di tempat Simpan: abaikan ketukan kedua dari ketuk ganda.
    if (Date.now() - done!.at < 600) return;
    const txs = state.transactions.filter((t) => t.reference === done!.reference);
    const text = buildSaleReceiptText(txs, state.businessName, (id) => state.inventory.find((i) => i.id === id)?.name);
    if (!text) return notify('Nota ini sudah dibatalkan.', 'error');
    const result = await shareText(text);
    if (result === 'disalin') notify('Bukti bayar disalin. Tempel di WhatsApp.');
    if (result === 'gagal') notify('Bukti bayar tidak bisa dibagikan. Coba buka di Chrome.', 'error');
  };

  return (
    <section id="keranjang" aria-label="Keranjang" className="scroll-mt-20 space-y-3 rounded-xl border border-line bg-surface p-4">
      <h2 className="text-sm font-semibold text-ink">Keranjang</h2>

      {done && lines.length === 0 && (
        <div role="status" className="muncul-notifikasi space-y-2 rounded-lg bg-accent-soft p-3 text-sm text-ink">
          <p className="flex items-start gap-2 font-semibold">
            {done.saved && <CircleCheck className="h-5 w-5 shrink-0 text-positive" aria-hidden="true" />}
            Nota {done.reference} {done.saved ? 'tersimpan' : saveFailed ? 'BELUM tersimpan' : 'sedang disimpan'}: {formatRp(done.total)}
          </p>
          {done.change > 0 && <p className="num-tabular text-2xl font-bold">Kembalian {formatRp(done.change)}</p>}
          {done.saved && (
            <>
              <button type="button" onClick={share} className="inline-flex items-center gap-1.5 rounded-lg border border-accent bg-surface px-3 py-2 text-sm font-semibold text-accent">
                <Share2 className="h-4 w-4" /> Bagikan struk
              </button>
              <p className="text-xs text-ink-muted">Salah catat? Batalkan lewat Riwayat.</p>
            </>
          )}
        </div>
      )}

      {lines.length === 0 ? (
        <p className="py-4 text-center text-sm text-ink-muted">Pilih barang atau jasa untuk memulai nota.</p>
      ) : (
        <>
          <ul className="divide-y divide-line">
            {lines.map((line) => {
              const stock = state.inventory.find((i) => i.id === line.inventoryItemId)?.stock;
              return (
                <li key={line.key} className="relative space-y-2 py-3">
                  {flash?.key === line.key && (
                    <span key={flash.n} aria-hidden="true" onAnimationEnd={onFlashEnd} className="sorot pointer-events-none absolute inset-0 m-0 rounded-lg bg-accent/15 opacity-0" />
                  )}
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 break-words text-sm font-medium text-ink">
                      {line.label}
                      {line.note && <span className="block text-xs font-normal text-ink-muted">{line.note}</span>}
                    </p>
                    <button type="button" aria-label={`Hapus ${line.label}`} onClick={() => removeLine(line.key)} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-negative">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  {line.inventoryItemId && (
                    <select aria-label={`Jenis ${line.label}`} value={line.subcategory} onChange={(e) => patch(line.key, { subcategory: e.target.value })} className={field}>
                      <option value="">Pilih jenis barang</option>
                      {RETAIL_TYPES.map((t) => <option key={t}>{t}</option>)}
                    </select>
                  )}
                  <div className="flex items-center gap-2">
                    <input
                      aria-label={`Harga satuan ${line.label}`}
                      inputMode="numeric"
                      placeholder="Harga"
                      value={line.price ? line.price.toLocaleString('id-ID') : ''}
                      onChange={(e) => patch(line.key, { price: parseNumericInput(formatInputDigits(e.target.value)) })}
                      className={`${field} num-tabular min-w-0 flex-1`}
                    />
                    <button type="button" aria-label={`Kurangi ${line.label}`} disabled={line.qty <= 1} onClick={() => patch(line.key, { qty: line.qty - 1 })} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-line-strong disabled:opacity-40">
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="num-tabular w-6 text-center text-sm font-semibold">{line.qty}</span>
                    <button type="button" aria-label={`Tambah ${line.label}`} disabled={stock !== undefined && line.qty >= stock} onClick={() => patch(line.key, { qty: line.qty + 1 })} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-line-strong disabled:opacity-40">
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="flex items-baseline justify-between border-t border-line pt-3">
            <span className="text-sm font-medium text-ink-muted">Total</span>
            <span className="num-tabular text-2xl font-bold text-ink">{formatRp(total)}</span>
          </div>

          <div role="radiogroup" aria-label="Uang masuk ke" className="flex flex-wrap gap-2">
            {state.accounts.map((a) => (
              <button
                key={a.id}
                type="button"
                role="radio"
                aria-checked={a.id === account.id}
                onClick={() => setAccountId(a.id)}
                className={`rounded-lg border px-3 py-2.5 text-sm font-medium ${
                  a.id === account.id ? 'border-accent bg-accent-soft text-accent' : 'border-line-strong bg-surface text-ink'
                }`}
              >
                {a.name}
              </button>
            ))}
          </div>

          {isCash && total > 0 && (
            <div role="group" aria-label="Pilihan cepat uang diterima" className="flex flex-wrap gap-2">
              {quickCashOptions(total).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={cash === value}
                  onClick={() => { setReceived(formatInputDigits(String(value))); setError(''); }}
                  className="num-tabular rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm font-medium text-ink aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-accent"
                >
                  {value === total ? 'Uang pas' : formatRp(value)}
                </button>
              ))}
            </div>
          )}

          {isCash && (
            <label className="block text-xs font-medium text-ink-muted">
              Uang diterima (boleh kosong)
              <input inputMode="numeric" value={received} onChange={(e) => { setReceived(formatInputDigits(e.target.value)); setError(''); }} className={`${field} num-tabular mt-1`} />
              {received !== '' && (
                <span className={`num-tabular mt-1 block text-sm font-semibold ${short ? 'text-negative' : 'text-ink'}`}>
                  {short ? `Kurang ${formatRp(total - cash)}` : `Kembalian ${formatRp(cash - total)}`}
                </span>
              )}
            </label>
          )}

          <label className="block text-xs font-medium text-ink-muted">
            Pelanggan (boleh kosong)
            <input value={customer} list="kasir-pelanggan" onChange={(e) => setCustomer(e.target.value)} className={`${field} mt-1`} />
            <datalist id="kasir-pelanggan">
              {state.contacts.filter((c) => !c.deletedAt).map((c) => <option key={c.id} value={c.name} />)}
            </datalist>
          </label>
          <label className="block text-xs font-medium text-ink-muted">
            Tanggal
            <input type="date" value={date || toDateInputValue()} max={toDateInputValue()} onChange={(e) => setDate(e.target.value)} className={`${field} mt-1`} />
          </label>

          {error && <p role="alert" className="text-sm font-medium text-negative">{error}</p>}
          <button type="button" onClick={pay} className="w-full rounded-xl bg-accent py-3.5 text-base font-semibold text-white hover:bg-accent-hover">
            Simpan {formatRp(total)} ke {account.name}
          </button>
          <button type="button" onClick={hold} className="w-full rounded-xl border border-line-strong bg-surface py-3 text-sm font-semibold text-ink">
            Tahan nota
          </button>
        </>
      )}

      {waiting.length > 0 && (
        <div className="border-t border-line pt-3">
          <h3 className="text-xs font-semibold text-ink">Nota ditahan ({waiting.length})</h3>
          {saveFailed && <p className="text-xs text-negative">Simpan yang gagal harus diselesaikan dulu sebelum membuka nota ditahan.</p>}
          {lines.length > 0 && <p className="text-xs text-ink-muted">Simpan atau tahan nota ini dulu untuk membuka yang lain.</p>}
          <ul className="divide-y divide-line">
            {waiting.map((cart) => (
              <li key={cart.id} className="flex flex-wrap items-center gap-2 py-2">
                <p className="min-w-0 flex-1 break-words text-sm text-ink">
                  {cart.customer || cart.lines[0].label}
                  <span className="num-tabular block text-xs text-ink-muted">
                    {formatTimeID(cart.heldAt)}{cart.date ? ` · tgl nota ${formatDateID(cart.date)}` : ''} · {cart.lines.length} baris · {formatRp(cartTotal(cart.lines))}
                  </span>
                </p>
                <button type="button" disabled={lines.length > 0 || saveFailed} onClick={() => resume(cart)} className="rounded-lg border border-accent px-3 py-2 text-sm font-semibold text-accent disabled:opacity-40">
                  Lanjutkan
                </button>
                <button type="button" disabled={saveFailed} onClick={() => discard(cart)} className="rounded-lg px-3 py-2 text-sm font-semibold text-negative disabled:opacity-40">
                  Hapus
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
