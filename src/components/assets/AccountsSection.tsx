import React, { useEffect, useState } from 'react';
import { Pencil, X } from 'lucide-react';
import { useAccounts } from '../../context/BookkeepingContext';
import { ACCOUNT_TYPE_LABELS } from '../../data/categories';
import { Account, AccountType } from '../../types/bookkeeping';
import { formatInputDigits, formatRp, parseNumericInput } from '../../utils/format';
import { useModalA11y } from '../../hooks/useModalA11y';
import { ConfirmDialog } from '../ConfirmDialog';

interface AccountsSectionProps {
  addTrigger: number;
  onReconcile: () => void;
}

export function AccountsSection({ addTrigger, onReconcile }: AccountsSectionProps) {
  const { accounts, accountBalances, addAccount, updateAccount } = useAccounts();

  const [showModal, setShowModal] = useState(false);
  const [editAcc, setEditAcc] = useState<Account | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('bank');
  const [openBal, setOpenBal] = useState('');
  const [note, setNote] = useState('');
  const [confirmOpeningBalance, setConfirmOpeningBalance] = useState(false);

  const openAdd = () => {
    setEditAcc(null);
    setName('');
    setType('bank');
    setOpenBal('');
    setNote('');
    setShowModal(true);
  };

  useEffect(() => {
    if (addTrigger > 0) openAdd();
  }, [addTrigger]);

  const openEdit = (acc: Account) => {
    setEditAcc(acc);
    setName(acc.name);
    setType(acc.type);
    setOpenBal(formatInputDigits(String(acc.openingBalance)));
    setNote(acc.note || '');
    setShowModal(true);
  };

  const saveAccount = () => {
    if (!name.trim()) return;
    const payload = {
      name: name.trim(),
      type,
      openingBalance: parseNumericInput(openBal),
      note: note.trim() || undefined,
    };
    const ok = editAcc ? updateAccount(editAcc.id, payload) : addAccount(payload);
    if (ok) {
      setConfirmOpeningBalance(false);
      setShowModal(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (editAcc && parseNumericInput(openBal) !== editAcc.openingBalance) {
      setConfirmOpeningBalance(true);
      return;
    }
    saveAccount();
  };
  const modalRef = useModalA11y(showModal, () => setShowModal(false));


  return (
    <>
      <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
        {accounts.map((acc) => {
          const bal = accountBalances[acc.id] ?? 0;
          return (
            <div key={acc.id} className="flex items-center gap-3 p-4 sm:p-5">
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-semibold text-ink">{acc.name}</p>
                <p className="mt-0.5 text-xs text-ink-muted">{ACCOUNT_TYPE_LABELS[acc.type]}</p>
                <p className="text-xs text-ink-muted">
                  Awal <span className="num-tabular">{formatRp(acc.openingBalance)}</span>
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <p
                  className={`num-tabular whitespace-nowrap text-right text-base font-semibold ${
                    bal < 0 ? 'text-negative' : 'text-ink'
                  }`}
                >
                  <span className="sr-only">Saldo saat ini </span>
                  {formatRp(bal)}
                </p>
                <button
                  type="button"
                  onClick={() => openEdit(acc)}
                  aria-label={`Edit kas atau rekening ${acc.name}`}
                  className="rounded-lg border border-line-strong p-2 text-ink-muted hover:bg-canvas"
                >
                  <Pencil className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-ink-muted">Kas dan rekening tidak bisa dihapus agar riwayat transaksi tetap utuh.</p>
        <button type="button" onClick={onReconcile} className="min-h-11 rounded-lg border border-line-strong bg-surface px-4 text-sm font-semibold text-accent">
          Cocokkan Kas
        </button>
      </div>

      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="account-form-title"
        >
          <div ref={modalRef} tabIndex={-1} className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-xl border border-line bg-surface shadow-2xl outline-none">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-6 py-4">
              <h3 id="account-form-title" className="text-base font-semibold text-ink">
                {editAcc ? 'Edit Kas / Rekening' : 'Tambah Kas / Rekening'}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Tutup"
                className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4 px-6 py-5">
              <div>
                <label htmlFor="account-form-1" className="block text-sm font-medium text-ink">Nama Kas / Rekening</label>
                <input id="account-form-1"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-line-strong px-3 py-2 text-sm"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="account-form-2" className="block text-sm font-medium text-ink">Jenis</label>
                  <select id="account-form-2"
                    value={type}
                    onChange={(e) => setType(e.target.value as AccountType)}
                    className="mt-1.5 w-full rounded-lg border border-line-strong bg-white px-3 py-2 text-sm"
                  >
                    <option value="tunai">Tunai Laci</option>
                    <option value="bank">Rekening Bank</option>
                    <option value="ewallet">QRIS / E-Wallet</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="account-form-3" className="block text-sm font-medium text-ink">Saldo Awal (Rp)</label>
                  <input id="account-form-3"
                    type="text"
                    inputMode="numeric"
                    value={openBal}
                    onChange={(e) => setOpenBal(formatInputDigits(e.target.value))}
                    className="num-tabular mt-1.5 w-full rounded-lg border border-line-strong px-3 py-2 text-sm font-semibold"
                  />
                  {editAcc && parseNumericInput(openBal) !== editAcc.openingBalance && (
                    <p role="alert" className="mt-1.5 text-xs text-warning-ink">
                      Mengubah saldo awal ikut menggeser saldo saat ini dan riwayat cocok saldo.
                    </p>
                  )}
                </div>
              </div>
              <label className="block text-sm font-medium text-ink">
                Catatan (opsional)
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-line-strong px-3 py-2 text-sm font-normal"
                />
              </label>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-lg border border-line-strong px-4 py-2 text-sm font-medium"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-accent px-5 py-2 text-sm font-medium text-white hover:bg-accent-hover"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={confirmOpeningBalance}
        title="Ubah saldo awal kas / rekening?"
        description={
          editAcc
            ? `Saldo awal kas/rekening akan berubah dari ${formatRp(editAcc.openingBalance)} menjadi ${formatRp(parseNumericInput(openBal))}. Perubahan ini ikut menggeser saldo saat ini dan dapat membuat riwayat pencocokan kas sebelumnya tampak berbeda. Lanjutkan hanya jika angka saldo awal memang perlu dikoreksi.`
            : ''
        }
        confirmLabel="Ya, Ubah Saldo Awal"
        onConfirm={saveAccount}
        onCancel={() => setConfirmOpeningBalance(false)}
      />
    </>
  );
}
