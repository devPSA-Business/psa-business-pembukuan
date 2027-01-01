import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Account, DebtDirection, SaleType, InventoryItem } from '../../types/bookkeeping';
import { addDays, formatInputDigits, formatRp, parseNumericInput, toDateInputValue } from '../../utils/format';
import { AddDebtInput } from '../../domain/bookkeeping/validators';
import { suggestAmount } from '../../utils/suggestAmount';
import { useModalA11y } from '../../hooks/useModalA11y';

interface DebtFormModalProps {
  open: boolean;
  initialDirection: DebtDirection;
  accounts: Account[];
  balances: Record<string, number>;
  items: InventoryItem[];
  contactSuggestions: string[];
  onClose: () => void;
  onSubmit: (input: AddDebtInput) => { ok: boolean; error?: string };
}

export function DebtFormModal({
  open,
  initialDirection,
  accounts,
  balances,
  items,
  contactSuggestions,
  onClose,
  onSubmit,
}: DebtFormModalProps) {
  const [direction, setDirection] = useState<DebtDirection>(initialDirection);
  const [counterparty, setCounterparty] = useState('');
  const [title, setTitle] = useState('');
  const [totalInput, setTotalInput] = useState('');
  const [dpInput, setDpInput] = useState('');
  const [dpAccountId, setDpAccountId] = useState(accounts[0]?.id || '');
  const [createdDate, setCreatedDate] = useState(toDateInputValue());
  const [dueDate, setDueDate] = useState(addDays(7));
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [itemId, setItemId] = useState('');
  const [saleType, setSaleType] = useState<SaleType | ''>('');
  const [qtyInput, setQtyInput] = useState('1');
  // Dasar saran terakhir; tetap berlaku saat kolom jumlah kosong sesaat.
  const lastQtyRef = useRef(1);
  const totalTypedRef = useRef(false);
  const lastPickRef = useRef<InventoryItem | undefined>(undefined);

  useEffect(() => {
    if (!open) return;
    setDirection(initialDirection);
    setCounterparty('');
    setTitle('');
    setTotalInput('');
    setDpInput('');
    setDpAccountId(accounts[0]?.id || '');
    setCreatedDate(toDateInputValue());
    setDueDate(addDays(7));
    setReference('');
    setNote('');
    setError('');
    setItemId('');
    setQtyInput('1');
    lastQtyRef.current = 1;
    totalTypedRef.current = false;
    lastPickRef.current = undefined;
  }, [open, initialDirection, accounts]);
  const modalRef = useModalA11y(open, onClose);


  if (!open) return null;

  // Total dan keterangan diisi otomatis hanya selama belum diketik sendiri.
  const autoFill = (nextId: string, nextQty: string) => {
    const prev = lastPickRef.current;
    const next = items.find((i) => i.id === nextId);
    const qty = Number(nextQty);
    if (next && Number.isInteger(qty) && qty > 0) {
      if (!title || (prev && title === `${lastQtyRef.current} × ${prev.name}`)) setTitle(`${qty} × ${next.name}`);
      const total = suggestAmount(
        parseNumericInput(totalInput),
        prev?.sellPrice ?? 0,
        lastQtyRef.current,
        next.sellPrice ?? 0,
        qty
      );
      if (total !== null && !totalTypedRef.current) setTotalInput(total > 0 ? formatInputDigits(String(total)) : '');
      lastQtyRef.current = qty;
      lastPickRef.current = next;
    }
    setItemId(nextId);
    setQtyInput(nextQty);
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const total = parseNumericInput(totalInput);
    const dp = parseNumericInput(dpInput);
    const res = onSubmit({
      direction,
      counterparty,
      title,
      totalAmount: total,
      createdDate,
      dueDate,
      reference,
      note,
      inventoryItemId: direction === 'piutang' && itemId ? itemId : undefined,
      quantity: direction === 'piutang' && itemId ? Number(qtyInput) : undefined,
      saleType: direction === 'piutang' && !itemId && saleType ? saleType : undefined,
      initialPayment: dp > 0 ? dp : undefined,
      initialAccountId: dp > 0 ? dpAccountId : undefined,
    });
    if (res.ok) onClose();
    else setError(res.error || 'Periksa kembali isian catatan.');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#14171A]/40 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="debt-form-title"
    >
      <div ref={modalRef} tabIndex={-1} className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-[#E4E2DA] bg-white shadow-2xl outline-none sm:rounded-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-6 py-4">
          <h3 id="debt-form-title" className="text-base font-semibold text-[#14171A]">Catat Piutang / Utang</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="rounded-lg p-1.5 text-[#5A6169] hover:bg-[#F0EFE9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          <div className="flex gap-1 rounded-lg bg-surface-muted p-1" role="radiogroup" aria-label="Arah tagihan">
            <button
              type="button"
              role="radio"
              aria-checked={direction === 'piutang'}
              onClick={() => setDirection('piutang')}
              className={`flex-1 rounded-md py-2 text-xs font-medium transition-colors ${
                direction === 'piutang'
                  ? 'bg-white text-[#14171A] shadow-sm'
                  : 'text-[#5A6169] hover:text-[#14171A]'
              }`}
            >
              Pelanggan Berutang kepada Saya
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={direction === 'hutang'}
              onClick={() => setDirection('hutang')}
              className={`flex-1 rounded-md py-2 text-xs font-medium transition-colors ${
                direction === 'hutang'
                  ? 'bg-white text-[#14171A] shadow-sm'
                  : 'text-[#5A6169] hover:text-[#14171A]'
              }`}
            >
              Saya Berutang kepada Pemasok
            </button>
          </div>

          <div>
            <label htmlFor="debt-party" className="block text-sm font-medium text-[#14171A]">
              {direction === 'piutang' ? 'Nama Pelanggan' : 'Nama Pemasok / Pihak'}
            </label>
            <input
                id="debt-party"
              type="text"
              list="debt-party-list"
              required
              placeholder={direction === 'piutang' ? 'Mis. Sari Wulandari' : 'Mis. Kimia Mas Bandung'}
              value={counterparty}
              onChange={(e) => setCounterparty(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[#D3D0C5] px-3 py-2 text-sm"
            />
          </div>

          <datalist id="debt-party-list">
            {contactSuggestions.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>

          {direction === 'piutang' && items.length > 0 && (
            <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-3">
              <div>
                <label htmlFor="debt-item" className="block text-sm font-medium text-ink">
                  Barang Dibawa <span className="font-normal text-ink-muted">(opsional)</span>
                </label>
                <select
                  id="debt-item"
                  value={itemId}
                  onChange={(e) => autoFill(e.target.value, qtyInput)}
                  className="mt-1.5 w-full rounded-lg border border-line-strong bg-white px-3 py-2 text-sm"
                >
                  <option value="">Bukan barang stok</option>
                  {items.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} (stok {i.stock} {i.unit})
                    </option>
                  ))}
                </select>
              </div>
              {itemId && (
                <div>
                  <label htmlFor="debt-qty" className="block text-sm font-medium text-ink">Jumlah</label>
                  <input
                    id="debt-qty"
                    type="number"
                    inputMode="numeric"
                    min="1"
                    step="1"
                    value={qtyInput}
                    onChange={(e) => autoFill(itemId, e.target.value)}
                    className="num-tabular mt-1.5 w-full rounded-lg border border-line-strong bg-white px-3 py-2 text-sm"
                  />
                </div>
              )}
            </div>
          )}

          {direction === 'piutang' && !itemId && (
            <div>
              <label htmlFor="debt-type" className="block text-sm font-medium text-ink">
                Jenis Tagihan <span className="font-normal text-ink-muted">(untuk laporan)</span>
              </label>
              <select
                id="debt-type"
                value={saleType}
                onChange={(e) => setSaleType(e.target.value as SaleType | '')}
                className="mt-1.5 w-full rounded-lg border border-line-strong bg-white px-3 py-2 text-sm"
              >
                <option value="">Belum ditentukan</option>
                <option value="jasa">Jasa atau pesanan</option>
                <option value="barang">Barang</option>
              </select>
            </div>
          )}

          <div>
            <label htmlFor="debt-title" className="block text-sm font-medium text-[#14171A]">Keterangan Barang / Jasa</label>
            <input
                id="debt-title"
              type="text"
              required
              placeholder={
                direction === 'piutang'
                  ? 'Mis. Sepuh ulang & resize 2 cincin'
                  : 'Mis. Tempo larutan rhodium 1 liter'
              }
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[#D3D0C5] px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="debt-total" className="block text-sm font-medium text-[#14171A]">Total Nominal (Rp)</label>
              <input
                id="debt-total"
                type="text"
                inputMode="numeric"
                required
                placeholder="0"
                value={totalInput}
                onChange={(e) => {
                  totalTypedRef.current = e.target.value !== '';
                  setTotalInput(formatInputDigits(e.target.value));
                  setError('');
                }}
                className="num-tabular mt-1.5 w-full rounded-lg border border-[#D3D0C5] px-3 py-2 text-sm font-semibold"
              />
            </div>
            <div>
              <label htmlFor="debt-created" className="block text-sm font-medium text-ink">Tanggal Tagihan</label>
              <input
                id="debt-created"
                type="date"
                required
                max={toDateInputValue()}
                value={createdDate}
                onChange={(e) => {
                  setCreatedDate(e.target.value);
                  setError('');
                }}
                className="mt-1.5 w-full rounded-lg border border-line-strong px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="debt-due" className="block text-sm font-medium text-[#14171A]">Tanggal Jatuh Tempo</label>
              <input
                id="debt-due"
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#D3D0C5] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-4 border-t border-[#E4E2DA] pt-4 sm:grid-cols-2">
            <div>
              <label htmlFor="debt-dp" className="block text-sm font-medium text-[#14171A]">
                DP / Bayar Awal <span className="font-normal text-[#5F6772]">(opsional)</span>
              </label>
              <input
                id="debt-dp"
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={dpInput}
                onChange={(e) => {
                  setDpInput(formatInputDigits(e.target.value));
                  setError('');
                }}
                className="num-tabular mt-1.5 w-full rounded-lg border border-[#D3D0C5] px-3 py-2 text-sm"
              />
            </div>
            {parseNumericInput(dpInput) > 0 && (
            <div>
              <label htmlFor="debt-dp-account" className="block text-sm font-medium text-[#14171A]">Kas / Rekening untuk Uang Muka</label>
              <select
                id="debt-dp-account"
                value={dpAccountId}
                onChange={(e) => setDpAccountId(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#D3D0C5] bg-white px-3 py-2 text-sm"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
              {direction === 'hutang' && parseNumericInput(dpInput) > (balances[dpAccountId] ?? 0) && (
                <p className="mt-2 rounded-lg border border-warning-line bg-warning-soft px-3 py-2 text-xs font-medium text-warning-ink">
                  Perhatian: uang muka ini akan membuat saldo kas/rekening menjadi minus sekitar {formatRp(parseNumericInput(dpInput) - (balances[dpAccountId] ?? 0))}. Anda tetap dapat melanjutkan bila sesuai kondisi kas sebenarnya.
                </p>
              )}
            </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="debt-ref" className="block text-sm font-medium text-[#14171A]">
                Nomor Nota <span className="font-normal text-[#5F6772]">(opsional)</span>
              </label>
              <input
                id="debt-ref"
                type="text"
                placeholder="Mis. NT-218"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#D3D0C5] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="debt-note" className="block text-sm font-medium text-[#14171A]">
                Catatan <span className="font-normal text-[#5F6772]">(opsional)</span>
              </label>
              <input
                id="debt-note"
                type="text"
                placeholder="Janji bayar / kontak"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#D3D0C5] px-3 py-2 text-sm"
              />
            </div>
          </div>

          {error && <p className="text-xs font-medium text-[#B42318]">{error}</p>}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#D3D0C5] px-4 py-2 text-sm font-medium text-[#14171A]"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0F5C4D] px-5 py-2 text-sm font-medium text-white hover:bg-[#0B473B]"
            >
              Simpan Catatan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
