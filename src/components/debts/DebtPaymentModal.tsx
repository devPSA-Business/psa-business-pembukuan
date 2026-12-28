import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Account, DebtItem } from '../../types/bookkeeping';
import {
  formatInputDigits,
  formatRp,
  getDebtPaidAmount,
  parseNumericInput,
  toDateInputValue,
} from '../../utils/format';
import { RecordDebtPaymentInput } from '../../domain/bookkeeping/validators';
import { useModalA11y } from '../../hooks/useModalA11y';

interface DebtPaymentModalProps {
  target: DebtItem | null;
  accounts: Account[];
  balances: Record<string, number>;
  onClose: () => void;
  onSubmit: (input: RecordDebtPaymentInput) => { ok: boolean; error?: string };
}

export function DebtPaymentModal({ target, accounts, balances, onClose, onSubmit }: DebtPaymentModalProps) {
  const [payInput, setPayInput] = useState('');
  const [payAccountId, setPayAccountId] = useState(accounts[0]?.id || '');
  const [payDate, setPayDate] = useState(toDateInputValue());
  const [payNote, setPayNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!target) return;
    const remaining = Math.max(0, target.totalAmount - getDebtPaidAmount(target.payments));
    setPayInput(formatInputDigits(String(remaining)));
    setPayAccountId(accounts[0]?.id || '');
    setPayDate(toDateInputValue());
    setPayNote('');
    setError('');
  }, [target, accounts]);
  const modalRef = useModalA11y(Boolean(target), onClose);


  if (!target) return null;

  const remaining = Math.max(0, target.totalAmount - getDebtPaidAmount(target.payments));

  const amount = parseNumericInput(payInput);
  const balance = balances[payAccountId] ?? 0;
  const goesNegative = target.direction === 'hutang' && amount > balance;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onSubmit({
      debtId: target.id,
      amount,
      date: payDate,
      accountId: payAccountId,
      note: payNote,
    });
    if (res.ok) onClose();
    else setError(res.error || 'Nominal atau tanggal pembayaran tidak valid.');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#14171A]/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="debt-pay-title"
    >
      <div ref={modalRef} tabIndex={-1} className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-xl border border-line bg-surface p-6 shadow-xl outline-none">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id="debt-pay-title" className="text-base font-semibold text-[#14171A]">
              {target.direction === 'piutang'
                ? 'Terima Pembayaran Piutang'
                : 'Bayar / Cicil Tagihan'}
            </h3>
            <p className="mt-0.5 text-xs text-[#5A6169]">
              {target.counterparty} · Sisa{' '}
              <strong className="num-tabular text-[#14171A]">{formatRp(remaining)}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="rounded-md p-1 text-[#5A6169] hover:bg-[#F0EFE9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label htmlFor="pay-amount" className="block text-sm font-medium text-[#14171A]">Nominal Dibayar (Rp)</label>
            <input
                id="pay-amount"
              type="text"
              inputMode="numeric"
              autoFocus
              value={payInput}
              onChange={(e) => {
                setPayInput(formatInputDigits(e.target.value));
                setError('');
              }}
              className="num-tabular mt-1.5 w-full rounded-lg border border-[#D3D0C5] px-3 py-2.5 text-lg font-semibold text-[#14171A]"
            />
            <div className="mt-2 flex flex-wrap gap-2">
              {([['Lunasi semua', remaining], ['Setengah', Math.floor(remaining / 2)]] as const).map(([label, value]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    setPayInput(formatInputDigits(String(value)));
                    setError('');
                  }}
                  className="rounded-lg border border-line-strong px-3 py-1.5 text-xs font-semibold text-ink"
                >
                  {label}
                </button>
              ))}
            </div>
            {amount > 0 && (
              <p className={`num-tabular mt-2 text-xs font-semibold ${amount > remaining ? 'text-negative' : 'text-ink'}`}>
                {amount > remaining
                  ? `Melebihi sisa tagihan ${formatRp(remaining)}.`
                  : `Sisa setelah bayar: ${formatRp(remaining - amount)}`}
              </p>
            )}
            {goesNegative && (
              <p className="num-tabular mt-2 rounded-lg border border-warning-line bg-warning-soft px-3 py-2 text-xs font-medium text-warning-ink">
                Saldo akun ini {formatRp(balance)}. Setelah dibayar menjadi {formatRp(balance - amount)}. Periksa sumber dana.
              </p>
            )}
            <p className="mt-1 text-xs text-[#5A6169]">
              Otomatis tercatat ke Riwayat &amp; memperbarui saldo akun tanpa perlu input dua kali.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="pay-account" className="block text-sm font-medium text-[#14171A]">Kas / Rekening</label>
              <select
                id="pay-account"
                value={payAccountId}
                onChange={(e) => setPayAccountId(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#D3D0C5] bg-white px-3 py-2 text-sm"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="pay-date" className="block text-sm font-medium text-[#14171A]">Tanggal</label>
              <input
                id="pay-date"
                type="date"
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#D3D0C5] px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label htmlFor="pay-note" className="block text-sm font-medium text-[#14171A]">
              Catatan <span className="font-normal text-[#5F6772]">(opsional)</span>
            </label>
            <input
                id="pay-note"
              type="text"
              placeholder="Mis. Transfer BCA / cicilan ke-2"
              value={payNote}
              onChange={(e) => setPayNote(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[#D3D0C5] px-3 py-2 text-sm"
            />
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
              Simpan Pembayaran
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
