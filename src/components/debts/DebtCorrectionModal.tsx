import { FormEvent, useState } from 'react';
import { X } from 'lucide-react';
import { DebtItem } from '../../types/bookkeeping';
import { DebtCorrection } from '../../domain/bookkeeping/validators';
import { formatInputDigits, formatRp, getDebtPaidAmount, parseNumericInput } from '../../utils/format';
import { useModalA11y } from '../../hooks/useModalA11y';

interface Props {
  debt: DebtItem;
  onClose: () => void;
  onSubmit: (input: DebtCorrection) => { ok: boolean; error?: string };
}

const field = 'mt-1 w-full rounded-lg border border-line-strong bg-surface px-3 py-2.5 text-base text-ink';

export function DebtCorrectionModal({ debt, onClose, onSubmit }: Props) {
  const [counterparty, setCounterparty] = useState(debt.counterparty);
  const [title, setTitle] = useState(debt.title);
  const [total, setTotal] = useState(formatInputDigits(String(debt.totalAmount)));
  const [dueDate, setDueDate] = useState(debt.dueDate);
  const [reference, setReference] = useState(debt.reference ?? '');
  const [note, setNote] = useState(debt.note ?? '');
  const [error, setError] = useState('');
  const modalRef = useModalA11y(true, onClose);
  const paid = getDebtPaidAmount(debt.payments);
  const totalAmount = parseNumericInput(total);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const res = onSubmit({ counterparty, title, totalAmount, dueDate, reference, note });
    if (res.ok) onClose();
    else setError(res.error ?? 'Koreksi gagal disimpan.');
  };

  const text = (label: string, value: string, set: (v: string) => void, type = 'text') => (
    <label className="block text-xs font-medium text-ink-muted">
      {label}
      <input type={type} value={value} onChange={(e) => { set(e.target.value); setError(''); }} className={field} />
    </label>
  );

  return (
    <div className="lapisan-dialog fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4">
      <div ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="koreksi-judul" className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-surface p-5 sm:rounded-2xl">
        <div className="flex items-center justify-between">
          <h2 id="koreksi-judul" className="font-display text-lg font-semibold text-ink">
            Koreksi {debt.direction === 'piutang' ? 'Piutang' : 'Utang'}
          </h2>
          <button type="button" onClick={onClose} aria-label="Tutup" className="p-2 text-ink-muted">
            <X className="h-5 w-5" />
          </button>
        </div>
        <form onSubmit={submit} noValidate className="mt-3 space-y-3">
          {text(debt.direction === 'piutang' ? 'Nama pelanggan' : 'Nama pemasok', counterparty, setCounterparty)}
          {text('Keterangan', title, setTitle)}
          <label className="block text-xs font-medium text-ink-muted">
            Total tagihan (Rp)
            <input inputMode="numeric" value={total} onChange={(e) => { setTotal(formatInputDigits(e.target.value)); setError(''); }} className={field} />
          </label>
          <p className="num-tabular text-xs text-ink-muted">
            Total semula {formatRp(debt.totalAmount)}, sudah dibayar {formatRp(paid)}, sisa setelah koreksi {formatRp(Math.max(0, totalAmount - paid))}.
          </p>
          {text('Jatuh tempo', dueDate, setDueDate, 'date')}
          {text('Nomor referensi', reference, setReference)}
          {text('Catatan', note, setNote)}
          <p className="text-xs text-ink-muted">Catatan pembayaran lama di Riwayat tidak ikut berubah.</p>
          {error && <p role="alert" className="text-xs font-medium text-negative">{error}</p>}
          <button type="submit" className="w-full rounded-lg bg-accent px-4 py-3 text-sm font-semibold text-white">
            Simpan koreksi
          </button>
        </form>
      </div>
    </div>
  );
}
