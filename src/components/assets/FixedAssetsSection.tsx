import React, { useEffect, useState } from 'react';
import { Pencil, Trash2, Wrench, X } from 'lucide-react';
import { useBookkeeping, useBookkeepingDerived } from '../../context/BookkeepingContext';
import { FIXED_ASSET_CATEGORIES } from '../../data/categories';
import { FixedAsset } from '../../types/bookkeeping';
import {
  formatDateID,
  formatInputDigits,
  formatRp,
  isActiveRecord,
  parseNumericInput,
  toDateInputValue,
} from '../../utils/format';
import { ConfirmDialog } from '../ConfirmDialog';
import { EmptyState } from '../EmptyState';
import { useModalA11y } from '../../hooks/useModalA11y';

interface FixedAssetsSectionProps {
  addTrigger: number;
}

export function FixedAssetsSection({ addTrigger }: FixedAssetsSectionProps) {
  const { state, addFixedAsset, updateFixedAsset, deleteFixedAsset } = useBookkeeping();
  const { accountBalances } = useBookkeepingDerived();

  const [showModal, setShowModal] = useState(false);
  const [editAsset, setEditAsset] = useState<FixedAsset | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState(FIXED_ASSET_CATEGORIES[0]);
  const [date, setDate] = useState(toDateInputValue());
  const [price, setPrice] = useState('');
  const [condition, setCondition] = useState<FixedAsset['condition']>('Baik');
  const [note, setNote] = useState('');
  const [source, setSource] = useState<'' | 'dimiliki' | 'dibeli'>('');
  const [accountId, setAccountId] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<FixedAsset | null>(null);
  const [conditionFilter, setConditionFilter] = useState<'Semua' | FixedAsset['condition']>('Semua');

  const openAdd = () => {
    setEditAsset(null);
    setName('');
    setCategory(FIXED_ASSET_CATEGORIES[0]);
    setDate(toDateInputValue());
    setPrice('');
    setCondition('Baik');
    setNote('');
    setSource('');
    setAccountId(state.accounts[0]?.id ?? '');
    setShowModal(true);
  };

  useEffect(() => {
    if (addTrigger > 0) openAdd();
  }, [addTrigger]);

  const openEdit = (asset: FixedAsset) => {
    setEditAsset(asset);
    setName(asset.name);
    setCategory(asset.category);
    setDate(asset.purchaseDate);
    setPrice(formatInputDigits(String(asset.purchasePrice)));
    setCondition(asset.condition);
    setNote(asset.note || '');
    setShowModal(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const payload = {
      name: name.trim(),
      category,
      purchaseDate: date,
      purchasePrice: parseNumericInput(price),
      condition,
      note: note.trim() || undefined,
    };
    const ok = editAsset
      ? updateFixedAsset(editAsset.id, payload)
      : addFixedAsset(payload, source === 'dibeli' ? accountId : undefined);
    if (ok) setShowModal(false);
  };
  const modalRef = useModalA11y(showModal, () => setShowModal(false));


  const visibleAssets = state.fixedAssets
    .filter(isActiveRecord)
    .filter((a) => conditionFilter === 'Semua' || a.condition === conditionFilter);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 gap-1.5 sm:flex" role="group" aria-label="Filter kondisi">
        {(['Semua', 'Baik', 'Perlu Servis', 'Tidak Aktif'] as const).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={conditionFilter === key}
            onClick={() => setConditionFilter(key)}
            className={`min-w-0! whitespace-nowrap rounded-lg px-1 py-1.5 text-xs font-medium sm:px-3 ${
              conditionFilter === key ? 'bg-ink text-white' : 'border border-line-strong bg-surface text-ink-muted'
            }`}
          >
            {key === 'Perlu Servis' ? 'Servis' : key === 'Tidak Aktif' ? 'Nonaktif' : key}
          </button>
        ))}
      </div>
      <div className="overflow-hidden rounded-xl border border-line bg-white">
        {visibleAssets.length === 0 ? (
          <EmptyState
            icon={Wrench}
            title={conditionFilter === 'Semua' ? 'Belum ada peralatan usaha' : `Tidak ada peralatan berkondisi ${conditionFilter}`}
            hint="Catat etalase, mesin ultrasonic, unit sepuh, atau timbangan untuk memantau harta usaha."
            action={conditionFilter === 'Semua' ? { label: 'Tambah Peralatan', onClick: openAdd } : undefined}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="kartu-hp kartu-aset w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-[#FAF9F6] text-xs font-medium text-ink-muted">
                  <th className="px-5 py-3">Nama Peralatan</th>
                  <th className="px-4 py-3">Tanggal Beli</th>
                  <th className="px-4 py-3">Kondisi</th>
                  <th className="px-4 py-3 text-right">Nilai Perolehan</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {visibleAssets.map((asset) => (
                  <tr key={asset.id} className="hover:bg-[#FAF9F6]">
                    <td className="px-5 py-3.5">
                      <p className="text-sm font-medium text-ink">{asset.name}</p>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {asset.category}
                        {asset.note ? ` · ${asset.note}` : ''}
                      </p>
                    </td>
                    <td className="num-tabular whitespace-nowrap px-4 py-3.5 text-xs text-ink-muted">
                      {formatDateID(asset.purchaseDate)}
                    </td>
                    <td
                      className={`whitespace-nowrap px-4 py-3.5 text-xs font-medium ${
                        asset.condition === 'Baik'
                          ? 'text-positive'
                          : asset.condition === 'Perlu Servis'
                            ? 'text-warning'
                            : 'text-[#5F6772]'
                      }`}
                    >
                      {asset.condition}
                    </td>
                    <td className="num-tabular whitespace-nowrap px-4 py-3.5 text-right text-sm font-semibold text-ink">
                      {formatRp(asset.purchasePrice)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(asset)}
                          aria-label={`Edit ${asset.name}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-muted"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                            Edit
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="text-xs text-[#5F6772]">
        Catatan: Nilai peralatan ditampilkan berdasarkan <strong>nilai perolehan (harga beli)</strong>, belum menghitung penyusutan nilai buku.
      </p>

      {showModal && (
        <div
          className="lapisan-dialog fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="asset-form-title"
        >
          <div ref={modalRef} tabIndex={-1} className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-xl border border-line bg-surface shadow-2xl outline-none">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-6 py-4">
              <h3 id="asset-form-title" className="text-base font-semibold text-ink">
                {editAsset ? 'Edit Peralatan' : 'Tambah Peralatan'}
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
                <label htmlFor="asset-form-1" className="block text-sm font-medium text-ink">Nama Peralatan</label>
                <input id="asset-form-1"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-line-strong px-3 py-2 text-sm"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="asset-form-2" className="block text-sm font-medium text-ink">Kategori</label>
                  <select id="asset-form-2"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-line-strong bg-white px-3 py-2 text-sm"
                  >
                    {FIXED_ASSET_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="asset-form-3" className="block text-sm font-medium text-ink">Kondisi</label>
                  <select id="asset-form-3"
                    value={condition}
                    onChange={(e) => setCondition(e.target.value as FixedAsset['condition'])}
                    className="mt-1.5 w-full rounded-lg border border-line-strong bg-white px-3 py-2 text-sm"
                  >
                    <option value="Baik">Baik</option>
                    <option value="Perlu Servis">Perlu Servis</option>
                    <option value="Tidak Aktif">Tidak Aktif</option>
                  </select>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="asset-form-4" className="block text-sm font-medium text-ink">Tanggal Beli</label>
                  <input id="asset-form-4"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-line-strong px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="asset-form-5" className="block text-sm font-medium text-ink">Nilai Perolehan (Rp)</label>
                  <input id="asset-form-5"
                    type="text"
                    inputMode="numeric"
                    required
                    value={price}
                    onChange={(e) => setPrice(formatInputDigits(e.target.value))}
                    className="num-tabular mt-1.5 w-full rounded-lg border border-line-strong px-3 py-2 text-sm font-semibold"
                  />
                </div>
              </div>
              {!editAsset && (
                <fieldset>
                  <legend className="text-sm font-medium text-ink">Asal peralatan</legend>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    {(
                      [
                        ['dimiliki', 'Sudah dimiliki'],
                        ['dibeli', 'Baru dibeli'],
                      ] as const
                    ).map(([value, label]) => (
                      <label
                        key={value}
                        className="flex min-h-11 items-center gap-2 rounded-lg border border-line-strong px-3 text-sm"
                      >
                        <input
                          type="radio"
                          name="asset-source"
                          required
                          checked={source === value}
                          onChange={() => setSource(value)}
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                  {source === 'dibeli' && (
                    <label className="mt-2 block text-sm font-medium text-ink">
                      Dibayar dari
                      <select
                        value={accountId}
                        onChange={(e) => setAccountId(e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-line-strong bg-white px-3 py-2 text-sm font-normal"
                      >
                        {state.accounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                      <span className="mt-1 block text-xs font-normal text-ink-muted">
                        Uang keluar dicatat otomatis. Menghapus peralatan tidak membatalkannya; batalkan di Riwayat.
                      </span>
                      {parseNumericInput(price) > (accountBalances[accountId] ?? 0) && (
                        <span className="mt-2 block rounded-lg border border-warning-line bg-warning-soft px-3 py-2 text-xs font-medium text-warning-ink">
                          Perhatian: pembelian ini akan membuat saldo akun minus sekitar {formatRp(parseNumericInput(price) - (accountBalances[accountId] ?? 0))}. Anda tetap dapat melanjutkan bila sesuai kondisi kas sebenarnya.
                        </span>
                      )}
                    </label>
                  )}
                </fieldset>
              )}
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
                {editAsset && (
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(editAsset)}
                    className="mr-auto inline-flex items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-negative hover:bg-canvas"
                  >
                    <Trash2 className="h-4 w-4" />
                    Hapus
                  </button>
                )}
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
        open={!!deleteTarget}
        title="Hapus Peralatan?"
        description={`"${deleteTarget?.name}" akan dihapus dari daftar peralatan tetap.`}
        confirmLabel="Hapus"
        destructive
        onConfirm={() => {
          if (deleteTarget) deleteFixedAsset(deleteTarget.id);
          setDeleteTarget(null);
          setShowModal(false);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
