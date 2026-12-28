import React, { useEffect, useState } from 'react';
import { Pencil, Trash2, X } from 'lucide-react';
import { useBookkeeping } from '../../context/BookkeepingContext';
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
import { useModalA11y } from '../../hooks/useModalA11y';

interface FixedAssetsSectionProps {
  addTrigger: number;
}

export function FixedAssetsSection({ addTrigger }: FixedAssetsSectionProps) {
  const { state, addFixedAsset, updateFixedAsset, deleteFixedAsset } = useBookkeeping();

  const [showModal, setShowModal] = useState(false);
  const [editAsset, setEditAsset] = useState<FixedAsset | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState(FIXED_ASSET_CATEGORIES[0]);
  const [date, setDate] = useState(toDateInputValue());
  const [price, setPrice] = useState('');
  const [condition, setCondition] = useState<FixedAsset['condition']>('Baik');
  const [note, setNote] = useState('');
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
    const ok = editAsset ? updateFixedAsset(editAsset.id, payload) : addFixedAsset(payload);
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
      <div className="overflow-hidden rounded-xl border border-[#E4E2DA] bg-white">
        {visibleAssets.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-[#14171A]">{conditionFilter === 'Semua' ? 'Belum ada peralatan usaha' : `Tidak ada peralatan berkondisi ${conditionFilter}`}</p>
            <p className="mt-1 text-xs text-[#5A6169]">
              Catat etalase, mesin ultrasonic, unit sepuh, atau timbangan untuk memantau harta usaha.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="kartu-hp kartu-aset w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E4E2DA] bg-[#FAF9F6] text-xs font-medium text-[#5A6169]">
                  <th className="px-5 py-3">Nama Peralatan</th>
                  <th className="px-4 py-3">Tanggal Beli</th>
                  <th className="px-4 py-3">Kondisi</th>
                  <th className="px-4 py-3 text-right">Nilai Perolehan</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E2DA]">
                {visibleAssets.map((asset) => (
                  <tr key={asset.id} className="hover:bg-[#FAF9F6]">
                    <td className="px-5 py-3.5">
                      <p className="text-sm font-medium text-[#14171A]">{asset.name}</p>
                      <p className="mt-0.5 text-xs text-[#5A6169]">
                        {asset.category}
                        {asset.note ? ` · ${asset.note}` : ''}
                      </p>
                    </td>
                    <td className="num-tabular whitespace-nowrap px-4 py-3.5 text-xs text-[#5A6169]">
                      {formatDateID(asset.purchaseDate)}
                    </td>
                    <td
                      className={`whitespace-nowrap px-4 py-3.5 text-xs font-medium ${
                        asset.condition === 'Baik'
                          ? 'text-[#157347]'
                          : asset.condition === 'Perlu Servis'
                            ? 'text-[#B45309]'
                            : 'text-[#5F6772]'
                      }`}
                    >
                      {asset.condition}
                    </td>
                    <td className="num-tabular whitespace-nowrap px-4 py-3.5 text-right text-sm font-semibold text-[#14171A]">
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14171A]/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="asset-form-title"
        >
          <div ref={modalRef} tabIndex={-1} className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-xl border border-line bg-surface shadow-2xl outline-none">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-6 py-4">
              <h3 id="asset-form-title" className="text-base font-semibold text-[#14171A]">
                {editAsset ? 'Edit Peralatan' : 'Tambah Peralatan'}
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
                <label htmlFor="asset-form-1" className="block text-sm font-medium text-[#14171A]">Nama Peralatan</label>
                <input id="asset-form-1"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#D3D0C5] px-3 py-2 text-sm"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="asset-form-2" className="block text-sm font-medium text-[#14171A]">Kategori</label>
                  <select id="asset-form-2"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[#D3D0C5] bg-white px-3 py-2 text-sm"
                  >
                    {FIXED_ASSET_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="asset-form-3" className="block text-sm font-medium text-[#14171A]">Kondisi</label>
                  <select id="asset-form-3"
                    value={condition}
                    onChange={(e) => setCondition(e.target.value as FixedAsset['condition'])}
                    className="mt-1.5 w-full rounded-lg border border-[#D3D0C5] bg-white px-3 py-2 text-sm"
                  >
                    <option value="Baik">Baik</option>
                    <option value="Perlu Servis">Perlu Servis</option>
                    <option value="Tidak Aktif">Tidak Aktif</option>
                  </select>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="asset-form-4" className="block text-sm font-medium text-[#14171A]">Tanggal Beli</label>
                  <input id="asset-form-4"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[#D3D0C5] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="asset-form-5" className="block text-sm font-medium text-[#14171A]">Nilai Perolehan (Rp)</label>
                  <input id="asset-form-5"
                    type="text"
                    inputMode="numeric"
                    required
                    value={price}
                    onChange={(e) => setPrice(formatInputDigits(e.target.value))}
                    className="num-tabular mt-1.5 w-full rounded-lg border border-[#D3D0C5] px-3 py-2 text-sm font-semibold"
                  />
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
