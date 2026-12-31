import { useEffect } from 'react';
import { ReactNode, useState } from 'react';
import { AlertCircle, ChevronDown, ChevronUp, Search, X } from 'lucide-react';
import { KIND_DESCRIPTIONS, KIND_LABELS } from '../../data/categories';
import { QuickEntryPreset, Transaction, TransactionKind } from '../../types/bookkeeping';
import { formatDateID, formatInputDigits,
  parseNumericInput, formatRp, toDateInputValue } from '../../utils/format';
import { useTransactionEntryForm } from './useTransactionEntryForm';

/** Dua jenis yang dipakai hampir setiap transaksi. Jenis lain disembunyikan di "Jenis lain". */
const MAIN_KINDS: TransactionKind[] = ['masuk', 'keluar'];
const OTHER_KINDS: TransactionKind[] = ['transfer', 'modal', 'prive'];

interface TransactionEntryFormProps {
  idPrefix: string;
  preset?: QuickEntryPreset | null;
  editTx?: Transaction | null;
  active?: boolean;
  compact?: boolean;
  keyboardOpen?: boolean;
  keepDraft?: boolean;
  onClearPreset?: () => void;
  onCancel?: () => void;
  onOpenStock?: () => void;
  onSuccess?: () => void;
  /** Isi tambahan tepat di bawah pilihan Jenis. */
  afterKind?: ReactNode;
}

export function TransactionEntryForm({
  idPrefix,
  preset,
  editTx,
  active = true,
  compact = false,
  keyboardOpen = false,
  keepDraft = false,
  onClearPreset,
  onCancel,
  onOpenStock,
  onSuccess,
  afterKind,
}: TransactionEntryFormProps) {
  const form = useTransactionEntryForm({
    keepDraft,
    preset,
    editTx,
    active,
    onClearPreset,
    onSuccess: () => onSuccess?.(),
  });

  const [showOtherKinds, setShowOtherKinds] = useState(false);
  // Di HP keyboard menutup pilihan jenis/kategori, jadi fokus otomatis hanya di PC
  // atau saat jenis & kategori sudah dipilih lewat tombol catat cepat.
  const [focusAmount] = useState(
    () => !editTx && !compact && (Boolean(preset) || window.matchMedia('(min-width: 1024px)').matches)
  );
  const otherKindActive = OTHER_KINDS.includes(form.kind);
  const otherKindsOpen = showOtherKinds || otherKindActive;
  const accountChips = form.accounts.length <= 4;
  const fieldCls =
    'w-full rounded-lg border border-line-strong bg-white px-3 py-2.5 text-sm text-ink';
  const quantityValue = Number(form.quantityInput);
  const amountValue = parseNumericInput(form.amountInput);
  const stockShortfall =
    form.kind === 'masuk' &&
    Boolean(form.linkedInventoryItem) &&
    Number.isFinite(quantityValue) &&
    quantityValue > 0 &&
    quantityValue > (form.linkedInventoryItem?.stock ?? 0);

  const accountPicker = (
    value: string,
    onChange: (id: string) => void,
    id: string,
    label: string,
    exclude?: string
  ) => {
    const list = form.accounts.filter((a) => a.id !== exclude);
    return (
      <div>
        <p id={`${id}-label`} className="text-xs font-medium text-ink-muted">
          {label}
        </p>
        {accountChips ? (
          <div className="mt-1.5 flex flex-wrap gap-2" role="radiogroup" aria-labelledby={`${id}-label`}>
            {list.map((acc) => {
              const on = value === acc.id;
              return (
                <button
                  key={acc.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => onChange(acc.id)}
                  className={`whitespace-nowrap rounded-lg border px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    on
                      ? 'border-accent bg-[#EDF5F3] text-accent'
                      : 'border-line-strong bg-white text-ink hover:border-accent'
                  }`}
                >
                  {acc.name}
                </button>
              );
            })}
          </div>
        ) : (
          <select
            id={id}
            aria-labelledby={`${id}-label`}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className={`${fieldCls} mt-1.5`}
          >
            {list.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name}
              </option>
            ))}
          </select>
        )}
      </div>
    );
  };

  const accountName = (id: string) => form.accounts.find((a) => a.id === id)?.name ?? '';
  const typedAmount = parseNumericInput(form.amountInput);
  const saveLabel =
    typedAmount <= 0
      ? 'Simpan'
      : form.kind === 'transfer'
        ? `Simpan ${formatRp(typedAmount)}: ${accountName(form.accountId)} → ${accountName(form.toAccountId)}`
        : `Simpan ${formatRp(typedAmount)} ${form.kind === 'masuk' || form.kind === 'modal' ? 'ke' : 'dari'} ${accountName(form.accountId)}`;

  // Saat gagal simpan, bawa layar ke isian yang kurang.
  useEffect(() => {
    if (!form.error) return;
    const target = /sub-kategori/i.test(form.error) ? 'sub' : /nominal/i.test(form.error) ? 'amount' : '';
    if (target) document.getElementById(`${idPrefix}-${target}`)?.scrollIntoView({ block: target === 'sub' ? 'start' : 'center' });
  }, [form.error, idPrefix]);

  return (
    <form onSubmit={form.handleSubmit} className={compact ? 'space-y-5' : 'space-y-6'}>
      {form.isDebtLinked && (
        <p className="rounded-lg bg-[#EDF5F3] px-3.5 py-2.5 text-xs font-medium text-[#1E3B35]">
          Transaksi ini terhubung utang/piutang. Perubahan nominal otomatis disinkronkan.
        </p>
      )}

      {/* 1. Jenis: dua tombol besar, jenis lain tersembunyi */}
      <div>
        <p className="text-xs font-semibold text-ink">Jenis</p>
        <div className="mt-1.5 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Jenis transaksi">
          {MAIN_KINDS.map((k) => {
            const on = form.kind === k;
            const disabled = form.isDebtLinked && k !== form.kind;
            return (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={disabled}
                onClick={() => form.handleKindChange(k)}
                className={`rounded-xl border-2 px-4 py-3 text-base font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                  on
                    ? k === 'masuk'
                      ? 'border-positive bg-[#EAF6EF] text-positive'
                      : 'border-ink bg-surface-muted text-ink'
                    : 'border-line bg-white text-ink-muted hover:border-line-strong'
                }`}
              >
                {KIND_LABELS[k]}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => !otherKindActive && setShowOtherKinds((v) => !v)}
          aria-expanded={otherKindsOpen}
          aria-disabled={otherKindActive}
          className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-accent aria-disabled:text-ink-muted"
        >
          {otherKindActive
            ? 'Jenis lain sedang dipakai. Pilih Uang Masuk / Uang Keluar untuk menutup.'
            : 'Jenis lain'}
          {!otherKindActive &&
            (otherKindsOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />)}
        </button>
        {otherKindsOpen && (
          <div className="mt-2 grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Jenis transaksi lainnya">
            {OTHER_KINDS.map((k) => {
              const on = form.kind === k;
              const disabled = form.isDebtLinked && k !== form.kind;
              return (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  disabled={disabled}
                  onClick={() => form.handleKindChange(k)}
                  className={`rounded-lg border px-2 py-2.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                    on
                      ? 'border-accent bg-[#EDF5F3] text-accent'
                      : 'border-line-strong bg-white text-ink hover:border-accent'
                  }`}
                >
                  {KIND_LABELS[k]}
                </button>
              );
            })}
          </div>
        )}
        <p className="mt-2 text-xs text-ink-muted">{KIND_DESCRIPTIONS[form.kind]}</p>
      </div>

      {afterKind}

      {/* 2. Nominal: satu-satunya isian wajib, ditaruh di atas */}
      <div>
        <div className="flex items-center justify-between gap-3">
          <label htmlFor={`${idPrefix}-amount`} className="text-xs font-semibold text-ink">
            Nominal
          </label>
          {keepDraft && form.hasDraft && (
            <button
              type="button"
              onClick={form.clearForm}
              className="text-xs font-semibold text-accent underline underline-offset-2"
            >
              Kosongkan isian
            </button>
          )}
        </div>
        <div className="mt-1.5 flex items-center rounded-xl border-2 border-line-strong bg-white px-4 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15">
          <span className="num-tabular text-lg font-medium text-ink-muted">Rp</span>
          <input
            id={`${idPrefix}-amount`}
            type="text"
            inputMode="numeric"
            placeholder="0"
            autoFocus={focusAmount}
            value={form.amountInput}
            onChange={(e) => {
              form.setAmountInput(formatInputDigits(e.target.value));
              form.clearPresetNotice();
              form.setError('');
            }}
            className={`num-tabular w-full border-0 bg-transparent px-3 font-bold text-ink outline-none placeholder:text-[#6B7280] ${
              compact ? 'py-2.5 text-2xl' : 'py-3.5 text-3xl'
            }`}
          />
        </div>
        {form.presetNotice && (
          <p className="mt-1.5 rounded-lg bg-[#EDF5F3] px-3 py-2 text-xs font-medium text-[#1E3B35]">
            {form.presetNotice}
          </p>
        )}
      </div>

      {/* 3. Sering dipakai (dari catatan sendiri) */}
      {!form.isDebtLinked && form.favorites.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-ink">Sering dipakai</p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {form.favorites.map((fav) => {
              const on = form.category === fav.category && form.subcategory === fav.subcategory;
              return (
                <button
                  key={`${fav.category}|${fav.subcategory}`}
                  type="button"
                  onClick={() => form.applyFavorite(fav)}
                  aria-pressed={on}
                  className={`whitespace-nowrap rounded-full border px-3.5 py-2 text-sm font-medium transition-colors ${
                    on
                      ? 'border-accent bg-accent text-white'
                      : 'border-line-strong bg-white text-ink hover:border-accent hover:text-accent'
                  }`}
                >
                  {fav.subcategory}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. Kategori & sub-kategori: pilihan ringkas */}
      <div>
        <p className="text-xs font-semibold text-ink">Kategori</p>
        {form.isDebtLinked && (
          <p className="mt-1.5 rounded-lg border border-line bg-surface-muted px-3 py-2 text-sm font-medium text-ink">
            {form.category}
            <span className="block text-xs font-normal text-ink-muted">
              Pembayaran tagihan: kategori tidak bisa diubah.
            </span>
          </p>
        )}
        <div className="mt-1.5 flex flex-wrap gap-2">
          {!form.isDebtLinked && form.categories.map((cat) => {
            const activeCat = form.activeCategoryObj.name === cat.name;
            return (
              <button
                key={cat.name}
                type="button"
                onClick={() => form.handleCategoryPick(cat.name)}
                aria-pressed={activeCat}
                className={`rounded-lg border px-3 py-2 text-left text-sm font-medium leading-snug transition-colors ${
                  activeCat
                    ? 'border-accent bg-[#EDF5F3] text-accent'
                    : 'border-line bg-white text-ink hover:border-line-strong hover:bg-[#FAF9F6]'
                }`}
              >
                {cat.name}
              </button>
            );
          })}
        </div>

        <p id={`${idPrefix}-sub`} className="mt-3 scroll-mt-24 text-xs font-semibold text-ink">
          Sub-kategori
          {!form.subcategory && !editTx && (
            <span className="font-medium text-warning-ink"> (pilih salah satu)</span>
          )}
        </p>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {form.activeCategoryObj.subcategories.map((sub) => {
            const activeSub = form.subcategory === sub;
            return (
              <button
                key={sub}
                type="button"
                onClick={() => {
                  form.setSubcategory(sub);
                  form.setError('');
                }}
                aria-pressed={activeSub}
                className={`whitespace-nowrap rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                  activeSub
                    ? 'border-accent bg-accent text-white'
                    : 'border-line-strong bg-white text-ink hover:border-accent hover:text-accent'
                }`}
              >
                {sub}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs leading-relaxed text-ink-muted">
          {form.activeCategoryObj.hint}
          {form.activeCategoryObj.isStockPurchase && (
            <span className="font-medium text-ink">
              {' '}Pilih barang di bawah agar stok bertambah otomatis (jangan ditambah lagi di menu Stok).
              Tanpa dihubungkan, perbarui jumlahnya manual.
            </span>
          )}
          {form.activeCategoryObj.isStockPurchase && !form.inventoryItemId && onOpenStock && (
              <button
                type="button"
                onClick={onOpenStock}
                className="btn-inline ml-1 font-semibold text-accent underline underline-offset-2"
              >
                Buka menu Stok
              </button>
          )}
        </p>
      </div>

      {/* 4. Cari kategori */}
      <div className={form.isDebtLinked ? 'hidden' : 'relative'}>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5F6772]" />
          <input
            type="text"
            aria-label="Cari kategori"
            placeholder="Cari: rhodium, kotak, listrik…"
            value={form.finderQuery}
            onChange={(e) => form.setFinderQuery(e.target.value)}
            className="w-full rounded-lg border border-line-strong bg-[#FAF9F6] py-2.5 pl-9 pr-12 text-sm text-ink placeholder:text-[#6B7280] focus:bg-white"
          />
          {form.finderQuery && (
            <button
              type="button"
              onClick={() => form.setFinderQuery('')}
              aria-label="Hapus pencarian"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#5F6772] hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {form.finderHits.length > 0 && (
          <ul className="mt-1.5 divide-y divide-surface-muted overflow-hidden rounded-lg border border-line bg-white shadow-sm">
            {form.finderHits.map((hit) => (
              <li key={`${hit.kind}-${hit.category}-${hit.subcategory}`}>
                <button
                  type="button"
                  onClick={() => form.handleQuickJump(hit)}
                  className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left text-sm transition-colors hover:bg-[#EDF5F3]"
                >
                  <span className="font-semibold text-ink">{hit.subcategory}</span>
                  <span className="shrink-0 text-xs text-ink-muted">
                    {KIND_LABELS[hit.kind]} · {hit.category}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Barang: sebelum akun agar terlihat tanpa menggulir jauh. */}
          {form.canLinkStock && form.inventoryItems.length > 0 && (
            <div className="rounded-lg border border-[#D9E6E2] bg-[#FAF9F6] p-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor={`${idPrefix}-inv`}
                    className="block text-xs font-medium text-ink"
                  >
                    Pilih Barang (opsional · stok &amp; modal otomatis)
                  </label>
                  <select
                    id={`${idPrefix}-inv`}
                    value={form.inventoryItemId}
                    onChange={(e) => form.handleInventoryPick(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-line-strong bg-white px-3 py-2 text-xs text-ink"
                  >
                    <option value="">Tidak dihubungkan</option>
                    {form.inventoryItems.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} (stok {item.stock} {item.unit}{item.stock === 0 ? ' — habis' : ''})
                      </option>
                    ))}
                  </select>
                </div>
                {form.inventoryItemId && (
                  <div>
                    <label
                      htmlFor={`${idPrefix}-qty`}
                      className="block text-xs font-medium text-ink"
                    >
                      Jumlah ({form.linkedInventoryItem?.unit || 'unit'})
                    </label>
                    <input
                      id={`${idPrefix}-qty`}
                      type="number"
                      inputMode="numeric"
                      min="1"
                      step="1"
                      value={form.quantityInput}
                      onChange={(e) => form.setQuantityInput(e.target.value)}
                      className="num-tabular mt-1 w-full rounded-lg border border-line-strong bg-white px-3 py-2 text-xs font-semibold text-ink"
                    />
                  </div>
                )}
              </div>
              {form.linkedInventoryItem && quantityValue > 0 && amountValue > 0 && (
                <p className="num-tabular mt-2 text-sm font-semibold text-ink">
                  {form.linkedUnitPrice > 0 && amountValue === form.linkedUnitPrice * quantityValue
                    ? `${quantityValue} × ${formatRp(form.linkedUnitPrice)} = ${formatRp(amountValue)}`
                    : `${formatRp(amountValue)} untuk ${quantityValue} = ${formatRp(Math.round(amountValue / quantityValue))} per ${form.linkedInventoryItem.unit}`}
                  {form.kind === 'keluar' && !form.activeCategoryObj.isReturn && (
                    <span className="block text-xs font-medium text-warning-ink">
                      Cocokkan dengan nota belanja: angka ini mengubah harga modal.
                    </span>
                  )}
                </p>
              )}
              {form.kind === 'masuk' && form.linkedInventoryItem && quantityValue > 0 && (
                <p className="num-tabular mt-2 text-xs font-semibold text-ink">
                  Estimasi HPP: {formatRp(quantityValue * form.linkedUnitCost)}
                </p>
              )}
              {stockShortfall && (
                <div
                  className="mt-2 rounded-md border border-negative-line bg-[#FEF2F2] px-2.5 py-2 text-xs font-medium text-[#991B1B]"
                  role="alert"
                >
                  <p>
                    Stok tidak cukup: tersisa {form.linkedInventoryItem!.stock}{' '}
                    {form.linkedInventoryItem!.unit}, diminta {quantityValue} {form.linkedInventoryItem!.unit}.
                    Transaksi tidak dapat disimpan sebelum jumlah stok mencukupi.
                  </p>
                  {onOpenStock && (
                    <button
                      type="button"
                      onClick={onOpenStock}
                      className="btn-inline mt-1.5 font-semibold underline underline-offset-2"
                    >
                      Periksa stok barang
                    </button>
                  )}
                </div>
              )}
              {form.linkedInventoryItem && (
                <p className="mt-2 text-xs text-ink-muted">
                  Harga modal tercatat:{' '}
                  <span className="num-tabular font-medium text-ink">
                    {formatRp(form.linkedInventoryItem.costPrice)}
                  </span>
                  /{form.linkedInventoryItem.unit} ·{' '}
                  {form.kind === 'masuk'
                    ? 'Stok akan dikurangi otomatis saat disimpan.'
                    : 'Stok akan ditambah otomatis saat disimpan.'}
                </p>
              )}
            </div>
          )}

      {/* 6. Akun & tanggal */}
      <div className="space-y-4 border-t border-line pt-4">
        {accountPicker(
          form.accountId,
          form.setAccountId,
          `${idPrefix}-account`,
          form.kind === 'transfer'
            ? 'Dari kas / rekening'
            : form.kind === 'masuk' || form.kind === 'modal'
              ? 'Masuk ke'
              : 'Diambil dari'
        )}
        <p className="-mt-2 text-xs text-ink-muted">
          Saldo tercatat: <span className="num-tabular">{formatRp(form.effectiveBalance)}</span>
        </p>

        {form.kind === 'transfer' &&
          accountPicker(form.toAccountId, form.setToAccountId, `${idPrefix}-to-account`, 'Ke kas / rekening tujuan', form.accountId)}

        <div>
          <label htmlFor={`${idPrefix}-date`} className="block text-xs font-medium text-ink-muted">
            Tanggal
          </label>
          <input
            id={`${idPrefix}-date`}
            type="date"
            value={form.date}
            onChange={(e) => {
              form.setDate(e.target.value);
              form.setError('');
            }}
            className={`${fieldCls} mt-1.5 sm:max-w-xs`}
          />
          {form.date !== toDateInputValue() && (
            <p className="mt-1.5 text-xs font-semibold text-warning-ink">
              Tanggal yang dipilih: {formatDateID(form.date)} (bukan hari ini).
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => form.setEntryMode(form.entryMode === 'lengkap' ? 'cepat' : 'lengkap')}
          aria-expanded={form.entryMode === 'lengkap'}
          className="inline-flex items-center gap-1 text-sm font-semibold text-accent"
        >
          {form.entryMode === 'lengkap' ? 'Sembunyikan detail tambahan' : 'Tambah detail: nota, pelanggan'}
          {form.entryMode === 'lengkap' ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
      </div>

      {/* Mode Lengkap optional fields */}
      {form.entryMode === 'lengkap' && (
        <div className="space-y-3 border-t border-line pt-4">
          <p className="text-xs font-semibold text-ink">Detail tambahan (opsional)</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor={`${idPrefix}-party`} className="block text-xs font-medium text-ink-muted">
                Pelanggan / Pemasok
              </label>
              <input
                id={`${idPrefix}-party`}
                type="text"
                list={`${idPrefix}-contact-list`}
                placeholder={form.kind === 'masuk' ? 'Mis. Ibu Ratna' : 'Mis. Grosir Perak'}
                value={form.counterparty}
                onChange={(e) => form.setCounterparty(e.target.value)}
                className="mt-1 w-full rounded-lg border border-line-strong bg-white px-3 py-2 text-sm text-ink"
              />
              {form.contactSuggestions.length > 0 && (
                <datalist id={`${idPrefix}-contact-list`}>
                  {form.contactSuggestions.map((n) => (
                    <option key={n} value={n} />
                  ))}
                </datalist>
              )}
            </div>
            <div>
              <label htmlFor={`${idPrefix}-ref`} className="block text-xs font-medium text-ink-muted">
                Nomor Nota
              </label>
              <input
                id={`${idPrefix}-ref`}
                type="text"
                placeholder="Mis. NT-215"
                value={form.reference}
                onChange={(e) => form.setReference(e.target.value)}
                className="mt-1 w-full rounded-lg border border-line-strong bg-white px-3 py-2 text-sm text-ink"
              />
            </div>
          </div>
          <div>
            <label htmlFor={`${idPrefix}-note`} className="block text-xs font-medium text-ink-muted">
              Catatan Singkat
            </label>
            <input
              id={`${idPrefix}-note`}
              type="text"
              placeholder="Mis. Ukuran jari 14, selesai besok"
              value={form.note}
              onChange={(e) => form.setNote(e.target.value)}
              className="mt-1 w-full rounded-lg border border-line-strong bg-white px-3 py-2 text-sm text-ink"
            />
          </div>

        </div>
      )}

      {/* Warnings */}
      {form.willGoNegative && (
        <div className="flex items-start gap-2.5 rounded-lg border border-warning-line bg-warning-soft px-3.5 py-2.5 text-xs text-warning-ink">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Nominal melebihi saldo tercatat ({formatRp(form.effectiveBalance)}). Periksa kembali
            apakah sumber akun sudah benar sebelum menyimpan.
          </span>
        </div>
      )}

      {form.monthLocked && (
        <div className="flex items-start gap-2.5 rounded-lg border border-negative-line bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Bulan pada tanggal ini sudah dikunci. Buka kembali bulan itu di menu Laporan jika perlu koreksi.
          </span>
        </div>
      )}

      {/* Bilah simpan menempel di bawah layar agar tombol Simpan selalu terlihat */}
      <div
        className={`sticky z-20 -mx-5 border-t border-line bg-white/95 px-5 py-3 backdrop-blur-sm sm:-mx-6 sm:px-6 ${
          compact || keyboardOpen ? 'bottom-0' : 'bottom-[5.25rem] lg:bottom-0'
        }`}
      >
        {form.error && (
          <p
            className="mb-2 rounded-lg border border-negative-line bg-[#FEF2F2] px-3 py-2 text-xs font-medium leading-relaxed text-[#991B1B]"
            role="alert"
          >
            {form.error}
          </p>
        )}
        {form.correctionWarning && !form.monthLocked && (
          <p className="mb-2 rounded-lg border border-warning-line bg-warning-soft px-3 py-2 text-xs font-medium leading-relaxed text-warning-ink">
            {form.correctionWarning} Tetap bisa disimpan bila sesuai kas sebenarnya.
          </p>
        )}
        <p className={`mb-2 line-clamp-2 text-xs text-ink-muted ${form.error ? 'hidden' : ''}`}>
          Tersimpan di:{' '}
          <strong className="font-semibold text-ink">
            {KIND_LABELS[form.kind]} → {form.activeCategoryObj.name}
            {form.subcategory ? ` → ${form.subcategory}` : ''}
          </strong>
        </p>
        {!editTx && amountValue > 0 && (
          <p className="mb-2 flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold text-ink" aria-live="polite">
            {form.kind === 'transfer' ? (
              <span>
                Pindah {formatRp(amountValue)} dari {form.accounts.find((a) => a.id === form.accountId)?.name || 'akun asal'}
                {' '}ke {form.accounts.find((a) => a.id === form.toAccountId)?.name || 'akun tujuan'}
              </span>
            ) : (
              <span>
                Kas {form.kind === 'masuk' || form.kind === 'modal' ? '+' : '−'}{formatRp(amountValue)}
                {' '}{form.kind === 'masuk' || form.kind === 'modal' ? 'ke' : 'dari'}{' '}
                {form.accounts.find((a) => a.id === form.accountId)?.name || 'akun terpilih'}
              </span>
            )}
            {form.canLinkStock && form.linkedInventoryItem && quantityValue > 0 && (
              <span>
                Stok {form.kind === 'masuk' ? '−' : '+'}{quantityValue} {form.linkedInventoryItem.unit}
              </span>
            )}
          </p>
        )}
        <div className="flex items-center gap-2.5">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="whitespace-nowrap rounded-xl border border-line-strong bg-white px-4 py-3 text-sm font-medium text-ink hover:bg-canvas"
            >
              Batal
            </button>
          )}
          <button
            type="submit"
            disabled={form.monthLocked}
            className="w-full rounded-xl bg-accent px-3 py-3 text-base font-semibold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {editTx ? 'Simpan Koreksi' : saveLabel}
          </button>
        </div>
      </div>
    </form>
  );
}
