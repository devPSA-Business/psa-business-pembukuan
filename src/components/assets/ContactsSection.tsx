import React, { useEffect, useMemo, useState } from 'react';
import { Pencil, Search, Trash2, X } from 'lucide-react';
import { useContacts } from '../../context/BookkeepingContext';
import { Contact, ContactType } from '../../types/bookkeeping';
import { formatRp, getDebtPaidAmount, isActiveRecord, isDebtActive } from '../../utils/format';
import { whatsappLink } from '../../utils/contacts';
import { ConfirmDialog } from '../ConfirmDialog';
import { useModalA11y } from '../../hooks/useModalA11y';

interface ContactsSectionProps {
  addTrigger: number;
  onOpenDebts: () => void;
}

export function ContactsSection({ addTrigger, onOpenDebts }: ContactsSectionProps) {
  const { contacts, transactions, debts, addContact, updateContact, deleteContact } = useContacts();

  const [typeFilter, setTypeFilter] = useState<'semua' | ContactType>('semua');
  const [query, setQuery] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editItem, setEditItem] = useState<Contact | null>(null);
  const [type, setType] = useState<ContactType>('pelanggan');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Contact | null>(null);

  const modalRef = useModalA11y(showModal, () => setShowModal(false));

  const openAdd = () => {
    setEditItem(null);
    setType(typeFilter === 'supplier' ? 'supplier' : 'pelanggan');
    setName('');
    setPhone('');
    setNote('');
    setShowModal(true);
  };

  useEffect(() => {
    if (addTrigger > 0) openAdd();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addTrigger]);

  const openEdit = (contact: Contact) => {
    setEditItem(contact);
    setType(contact.type);
    setName(contact.name);
    setPhone(contact.phone || '');
    setNote(contact.note || '');
    setShowModal(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const payload = {
      type,
      name: name.trim(),
      phone: phone.trim() || undefined,
      note: note.trim() || undefined,
    };
    const ok = editItem ? updateContact(editItem.id, payload) : addContact(payload);
    if (ok) setShowModal(false);
  };

  // Single-pass stats map keyed by lowercase contact name
  const statsByName = useMemo(() => {
    const map = new Map<string, { txCount: number; txTotal: number; debtRemaining: number }>();
    const ensure = (raw: string) => {
      const k = raw.trim().toLowerCase();
      let entry = map.get(k);
      if (!entry) {
        entry = { txCount: 0, txTotal: 0, debtRemaining: 0 };
        map.set(k, entry);
      }
      return entry;
    };

    for (const tx of transactions) {
      if (tx.voided || !tx.counterparty) continue;
      if (tx.kind !== 'masuk' && tx.kind !== 'keluar') continue;
      const entry = ensure(tx.counterparty);
      entry.txCount += 1;
      entry.txTotal += tx.amount;
    }

    for (const d of debts) {
      if (!isDebtActive(d)) continue;
      const rem = Math.max(0, d.totalAmount - getDebtPaidAmount(d.payments));
      if (rem <= 0) continue;
      const entry = ensure(d.counterparty);
      entry.debtRemaining += rem;
    }

    return map;
  }, [transactions, debts]);

  const visibleContacts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return contacts
      .filter(isActiveRecord)
      .filter((c) => (typeFilter === 'semua' ? true : c.type === typeFilter))
      .filter((c) =>
        q
          ? c.name.toLowerCase().includes(q) ||
            (c.phone || '').toLowerCase().includes(q) ||
            (c.note || '').toLowerCase().includes(q)
          : true
      )
      .sort((a, b) => a.name.localeCompare(b.name, 'id'));
  }, [contacts, typeFilter, query]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ['semua', 'Semua'],
              ['pelanggan', 'Pelanggan'],
              ['supplier', 'Pemasok'],
            ] as ['semua' | ContactType, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTypeFilter(key)}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                typeFilter === key
                  ? 'bg-[#14171A] text-white'
                  : 'border border-[#D3D0C5] bg-white text-[#5A6169] hover:text-[#14171A]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5F6772]" />
          <input
            type="text"
            placeholder="Cari nama, telepon, catatan..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full rounded-lg border border-[#D3D0C5] bg-white py-1.5 pl-8 pr-3 text-xs text-[#14171A] placeholder:text-[#6B7280]"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#E4E2DA] bg-white">
        {visibleContacts.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-[#14171A]">Belum ada kontak di kategori ini</p>
            <p className="mt-1 text-xs text-[#5A6169]">
              Simpan data pelanggan tetap atau pemasok agar pencatatan lebih cepat dan terhubung.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="kartu-hp kartu-kontak w-full min-w-[660px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E4E2DA] bg-[#FAF9F6] text-xs font-medium text-[#5A6169]">
                  <th className="px-5 py-3">Nama &amp; Catatan</th>
                  <th className="px-4 py-3">Peran</th>
                  <th className="px-4 py-3 text-right">Riwayat Transaksi</th>
                  <th className="px-4 py-3 text-right">Sisa Tagihan</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E2DA]">
                {visibleContacts.map((contact) => {
                  const st = statsByName.get(contact.name.trim().toLowerCase());
                  return (
                    <tr key={contact.id} className="hover:bg-[#FAF9F6]">
                      <td className="px-5 py-3.5 align-top">
                        <p className="text-sm font-medium text-[#14171A]">{contact.name}</p>
                        {contact.phone && (
                          <p className="num-tabular mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-ink-muted">
                            <a href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`} className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
                              {contact.phone}
                            </a>
                            {whatsappLink(contact.phone) && (
                              <a href={whatsappLink(contact.phone)!} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
                                WhatsApp
                              </a>
                            )}
                          </p>
                        )}
                        {contact.note && (
                          <p className="mt-0.5 text-xs text-[#5F6772]">{contact.note}</p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 align-top text-xs text-[#5A6169]">
                        {contact.type === 'pelanggan' ? 'Pelanggan' : 'Pemasok'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right align-top text-xs">
                        {st && st.txCount > 0 ? (
                          <div>
                            <p className="num-tabular font-semibold text-[#14171A]">
                              {formatRp(st.txTotal)}
                            </p>
                            <p className="text-[#5F6772]">{st.txCount} transaksi</p>
                          </div>
                        ) : (
                          <span className="text-[#5A6169]">Belum ada</span>
                        )}
                      </td>
                      <td className="num-tabular whitespace-nowrap px-4 py-3.5 text-right align-top text-xs font-semibold">
                        {st && st.debtRemaining > 0 ? (
                          <button type="button" onClick={onOpenDebts} aria-label={`Lihat tagihan ${contact.name}`} className={`font-semibold underline underline-offset-2 ${contact.type === 'pelanggan' ? 'text-positive' : 'text-negative'}`}>
                            {formatRp(st.debtRemaining)}
                          </button>
                        ) : (
                          <span className="font-normal text-[#5A6169]">—</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right align-top">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(contact)}
                            aria-label={`Edit ${contact.name}`}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-muted"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#14171A]/40 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="contact-form-title"
        >
          <div
            ref={modalRef}
            tabIndex={-1}
            className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-[#E4E2DA] bg-white shadow-2xl outline-none sm:rounded-xl"
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-6 py-4">
              <h3 id="contact-form-title" className="text-base font-semibold text-[#14171A]">
                {editItem ? 'Edit Kontak' : 'Tambah Kontak Usaha'}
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
                <p id="contact-role-label" className="block text-sm font-medium text-ink">Peran</p>
                <div role="group" aria-labelledby="contact-role-label" className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg bg-surface-muted p-1">
                  {(['pelanggan', 'supplier'] as ContactType[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setType(t)}
                      aria-pressed={type === t}
                      className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                        type === t
                          ? 'bg-white text-[#14171A] shadow-sm'
                          : 'text-[#5A6169] hover:text-[#14171A]'
                      }`}
                    >
                      {t === 'pelanggan' ? 'Pelanggan' : 'Pemasok'}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label htmlFor="contact-form-1" className="block text-sm font-medium text-ink">Nama Lengkap / Toko</label>
                <input id="contact-form-1"
                  type="text"
                  required
                  placeholder={type === 'pelanggan' ? 'Mis. Ibu Ratna Wijaya' : 'Mis. Grosir Perak Jaya'}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#D3D0C5] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="contact-form-2" className="block text-sm font-medium text-[#14171A]">
                  No. HP / WhatsApp (opsional)
                </label>
                <input id="contact-form-2"
                  type="tel"
                  placeholder="Mis. 0812-3456-7890"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="num-tabular mt-1.5 w-full rounded-lg border border-[#D3D0C5] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="contact-form-3" className="block text-sm font-medium text-[#14171A]">Catatan (opsional)</label>
                <input id="contact-form-3"
                  type="text"
                  placeholder={
                    type === 'pelanggan'
                      ? 'Mis. Ukuran jari 13, suka lapis rhodium'
                      : 'Mis. Tempo 14 hari, kirim via kurir'
                  }
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#D3D0C5] px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                {editItem && (
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(editItem)}
                    className="mr-auto inline-flex items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-negative hover:bg-canvas"
                  >
                    <Trash2 className="h-4 w-4" />
                    Hapus
                  </button>
                )}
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
                  Simpan Kontak
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="Hapus Kontak?"
        description={`"${deleteTarget?.name}" akan dihapus dari buku kontak. Riwayat transaksi & utang tetap aman.`}
        confirmLabel="Hapus"
        destructive
        onConfirm={() => {
          if (deleteTarget) deleteContact(deleteTarget.id);
          setDeleteTarget(null);
          setShowModal(false);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
