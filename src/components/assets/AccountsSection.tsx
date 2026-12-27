import React, { useEffect, useState } from 'react';
import { Pencil, X } from 'lucide-react';
import { useAccounts } from '../../context/BookkeepingContext';
import { ACCOUNT_TYPE_LABELS } from '../../data/categories';
import { Account, AccountType } from '../../types/bookkeeping';
import { formatInputDigits, formatRp, parseNumericInput } from '../../utils/format';
import { useModalA11y } from '../../hooks/useModalA11y';

interface AccountsSectionProps {
  addTrigger: number;
}

export function AccountsSection({ addTrigger }: AccountsSectionProps) {
  const { accounts, accountBalances, addAccount, updateAccount } = useAccounts();

  const [showModal, setShowModal] = useState(false);
  const [editAcc, setEditAcc] = useState<Account | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('bank');
  const [openBal, setOpenBal] = useState('');
  const [note, setNote] = useState('');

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

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const payload = {
      name: name.trim(),
      type,
      openingBalance: parseNumericInput(openBal),
      note: note.trim() || undefined,
    };
    const ok = editAcc ? updateAccount(editAcc.id, payload) : addAccount(payload);
    if (ok) setShowModal(false);
  };
  const modalRef = useModalA11y(showModal, () => setShowModal(false));


  return (
    <>
      <div className="divide-y divide-[#E4E2DA] overflow-hidden rounded-xl border border-[#E4E2DA] bg-white">
        {accounts.map((acc) => {
          const bal = accountBalances[acc.id] ?? 0;
          return (
            <div key={acc.id} className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div>
                <p className="text-sm font-semibold text-[#14171A]">{acc.name}</p>
                <p className="mt-0.5 text-xs text-[#5A6169]">
                  {ACCOUNT_TYPE_LABELS[acc.type]} · Saldo awal{' '}
                  <span className="num-tabular">{formatRp(acc.openingBalance)}</span>
                </p>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <p className="text-xs text-[#5A6169]">Saldo Saat Ini</p>
                  <p
                    className={`num-tabular text-base font-semibold ${
                      bal < 0 ? 'text-[#B42318]' : 'text-[#14171A]'
                    }`}
                  >
                    {formatRp(bal)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openEdit(acc)}
                  aria-label={`Edit akun ${acc.name}`}
                  className="rounded-lg border border-[#D3D0C5] p-2 text-[#5A6169] hover:bg-[#F6F6F3]"
                >
                  <Pencil className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14171A]/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <div ref={modalRef} tabIndex={-1} className="w-full max-w-md rounded-xl border border-[#E4E2DA] bg-white shadow-2xl outline-none">
            <div className="flex items-center justify-between border-b border-[#E4E2DA] px-6 py-4">
              <h3 className="text-base font-semibold text-[#14171A]">
                {editAcc ? 'Edit Akun' : 'Tambah Akun'}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Tutup"
                className="rounded-lg p-1.5 text-[#5A6169] hover:bg-[#F0EFE9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4 px-6 py-5">
              <div>
                <label className="block text-sm font-medium text-[#14171A]">Nama Akun</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#D3D0C5] px-3 py-2 text-sm"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-[#14171A]">Jenis</label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as AccountType)}
                    className="mt-1.5 w-full rounded-lg border border-[#D3D0C5] bg-white px-3 py-2 text-sm"
                  >
                    <option value="tunai">Tunai Laci</option>
                    <option value="bank">Rekening Bank</option>
                    <option value="ewallet">QRIS / E-Wallet</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#14171A]">Saldo Awal (Rp)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={openBal}
                    onChange={(e) => setOpenBal(formatInputDigits(e.target.value))}
                    className="num-tabular mt-1.5 w-full rounded-lg border border-[#D3D0C5] px-3 py-2 text-sm font-semibold"
                  />
                  {editAcc && parseNumericInput(openBal) !== editAcc.openingBalance && (
                    <p role="alert" className="mt-1.5 text-xs text-[#92400E]">
                      Mengubah saldo awal ikut menggeser saldo saat ini dan riwayat cocok saldo.
                    </p>
                  )}
                </div>
              </div>
              <label className="block text-sm font-medium text-[#14171A]">
                Catatan (opsional)
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#D3D0C5] px-3 py-2 text-sm font-normal"
                />
              </label>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-lg border border-[#D3D0C5] px-4 py-2 text-sm font-medium"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0F5C4D] px-5 py-2 text-sm font-medium text-white hover:bg-[#0B473B]"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
