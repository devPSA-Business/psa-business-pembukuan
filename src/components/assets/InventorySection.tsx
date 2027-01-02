import React, { useEffect, useState } from 'react';
import { History, Minus, Package, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useInventory } from '../../context/BookkeepingContext';
import { INVENTORY_GROUP_LABELS } from '../../data/categories';
import { InventoryGroup, InventoryItem } from '../../types/bookkeeping';
import {
  daysFromToday,
  formatInputDigits,
  formatRp,
  isActiveRecord,
  parseNumericInput,
  toDateInputValue,
} from '../../utils/format';
import { ConfirmDialog } from '../ConfirmDialog';
import { EmptyState } from '../EmptyState';
import { StockHistoryDialog } from './StockHistoryDialog';
import { useModalA11y } from '../../hooks/useModalA11y';

interface InventorySectionProps {
  addTrigger: number;
}

export function InventorySection({ addTrigger }: InventorySectionProps) {
  const {
    inventory,
    stockMovements,
    addInventoryItem,
    updateInventoryItem,
    adjustInventoryStock,
    deleteInventoryItem,
  } = useInventory();
  const [historyId, setHistoryId] = useState<string | null>(null);

  const [groupFilter, setGroupFilter] = useState<'semua' | InventoryGroup>('semua');
  const [showModal, setShowModal] = useState(false);
  const [editItem, setEditItem] = useState<InventoryItem | null>(null);
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [group, setGroup] = useState<InventoryGroup>('barang_dagangan');
  const [stock, setStock] = useState('0');
  const [unit, setUnit] = useState('pcs');
  const [minStock, setMinStock] = useState('3');
  const [cost, setCost] = useState('');
  const [sell, setSell] = useState('');
  const [note, setNote] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<InventoryItem | null>(null);
  // Satu draft per barang agar koreksi barang lain tidak tertimpa.
  type Draft = { itemId: string; delta: number; reason: 'opname' | 'adjust'; note: string };
  const [adjustDrafts, setAdjustDrafts] = useState<Record<string, Draft>>({});

  const putDraft = (draft: Draft) =>
    setAdjustDrafts((prev) => ({ ...prev, [draft.itemId]: draft }));
  const dropDraft = (itemId: string) =>
    setAdjustDrafts(({ [itemId]: _removed, ...rest }) => rest);

  const stageAdjust = (item: InventoryItem, step: number) => {
    setAdjustDrafts((prev) => {
      const current = prev[item.id];
      const minAllowedDelta = item.stock >= 0 ? -item.stock : 0;
      const delta = Math.max(minAllowedDelta, (current?.delta ?? 0) + step);
      const { [item.id]: _removed, ...rest } = prev;
      if (delta === 0) return rest;
      return {
        ...rest,
        [item.id]: {
          itemId: item.id,
          delta,
          reason: current?.reason ?? 'opname',
          note: current?.note ?? '',
        },
      };
    });
  };

  const commitAdjust = (item: InventoryItem) => {
    const draft = adjustDrafts[item.id];
    if (!draft || draft.delta === 0) return;
    const ok = adjustInventoryStock(item.id, draft.delta, {
      reason: draft.reason,
      note: draft.note.trim() || undefined,
    });
    if (ok) dropDraft(item.id);
  };

  const openAdd = () => {
    setEditItem(null);
    setName('');
    setSku('');
    setGroup(groupFilter === 'semua' ? 'barang_dagangan' : groupFilter);
    setStock('1');
    setUnit('pcs');
    setMinStock('3');
    setCost('');
    setSell('');
    setNote('');
    setShowModal(true);
  };

  useEffect(() => {
    if (addTrigger > 0) openAdd();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addTrigger]);

  const openEdit = (item: InventoryItem) => {
    setEditItem(item);
    setName(item.name);
    setSku(item.sku || '');
    setGroup(item.group);
    setStock(String(item.stock));
    setUnit(item.unit);
    setMinStock(String(item.minStock));
    setCost(formatInputDigits(String(item.costPrice)));
    setSell(item.sellPrice ? formatInputDigits(String(item.sellPrice)) : '');
    setNote(item.note || '');
    setShowModal(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const parsedStock = Number(stock);
    const stockValue = Number.isFinite(parsedStock) ? parsedStock : 0;
    const basePayload = {
      name: name.trim(),
      sku: sku.trim() || undefined,
      group,
      unit: unit.trim() || 'pcs',
      minStock: Math.max(0, Number(minStock) || 0),
      costPrice: parseNumericInput(cost),
      sellPrice: parseNumericInput(sell) || undefined,
      note: note.trim() || undefined,
    };
    const ok = editItem
      ? updateInventoryItem(
          editItem.id,
          stock.trim() === String(editItem.stock)
            ? basePayload
            : { ...basePayload, stock: stockValue }
        )
      : addInventoryItem({ ...basePayload, stock: Math.max(0, stockValue), lastMovedDate: toDateInputValue() });
    if (ok) setShowModal(false);
  };

  const [search, setSearch] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const visibleInventory = inventory
    .filter(isActiveRecord)
    .filter((item) => !lowOnly || item.stock <= item.minStock)
    .filter((item) => (groupFilter === 'semua' ? true : item.group === groupFilter))
    .filter((item) => `${item.name} ${item.sku ?? ''}`.toLowerCase().includes(search.trim().toLowerCase()));
  const modalRef = useModalA11y(showModal, () => setShowModal(false));


  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 gap-1.5 sm:flex" role="group" aria-label="Filter kelompok barang">
        {(
          [
            ['semua', 'Semua'],
            ['barang_dagangan', 'Dagangan'],
            ['bahan_perawatan', 'Bahan'],
            ['kemasan', 'Kemasan'],
          ] as ['semua' | InventoryGroup, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setGroupFilter(key)}
            aria-pressed={groupFilter === key}
            className={`min-w-0! whitespace-nowrap rounded-lg px-1 py-1.5 sm:px-3 text-xs font-medium transition-colors ${
              groupFilter === key
                ? 'bg-ink text-white'
                : 'border border-line-strong bg-white text-ink-muted hover:text-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={() => setLowOnly((v) => !v)}
        aria-pressed={lowOnly}
        className={`rounded-lg border px-3 py-2 text-xs font-medium ${
          lowOnly ? 'border-warning-line bg-warning-soft text-warning-ink' : 'border-line-strong bg-surface text-ink-muted'
        }`}
      >
        Hanya yang menipis
      </button>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama atau kode barang"
          aria-label="Cari barang"
          className="w-full rounded-lg border border-line-strong bg-surface py-2.5 pl-9 pr-12 text-base"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            aria-label="Hapus pencarian"
            className="absolute right-1 top-1/2 -translate-y-1/2 rounded p-2 text-ink-muted"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-white">
        {visibleInventory.length === 0 ? (
          <EmptyState
            icon={Package}
            title={search.trim() ? 'Barang tidak ditemukan' : lowOnly ? 'Tidak ada barang menipis' : 'Belum ada data stok di kelompok ini'}
            hint="Tambahkan barang paling penting dulu secara bertahap."
            action={search.trim() || lowOnly ? undefined : { label: 'Tambah Stok', onClick: openAdd }}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="kartu-hp kartu-stok w-full min-w-[700px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-[#FAF9F6] text-xs font-medium text-ink-muted">
                  <th className="px-5 py-3">Barang / Bahan</th>
                  <th className="px-4 py-3 text-center">Stok</th>
                  <th className="px-4 py-3 text-right">Harga Modal</th>
                  <th className="px-4 py-3 text-right">Total Nilai Modal</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {visibleInventory.map((item) => {
                  const isLow = item.stock <= item.minStock;
                  const isSlow =
                    item.group === 'barang_dagangan' &&
                    item.stock > 0 &&
                    daysFromToday(item.lastMovedDate) <= -60;
                  const estMargin =
                    item.sellPrice && item.sellPrice > item.costPrice
                      ? Math.round(((item.sellPrice - item.costPrice) / item.sellPrice) * 100)
                      : null;

                  return (
                    <tr key={item.id} className="hover:bg-[#FAF9F6]">
                      <td className="px-5 py-3.5 align-top">
                        <p className="text-sm font-medium text-ink">{item.name}</p>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          {INVENTORY_GROUP_LABELS[item.group]}
                          {isLow && <span className="font-semibold text-warning"> · Menipis</span>}
                          {isSlow && <span className="font-semibold text-negative"> · Lambat</span>}
                        </p>
                        {item.sellPrice && (
                          <p className="mt-0.5 text-xs text-[#5F6772]">
                            Jual: <span className="num-tabular">{formatRp(item.sellPrice)}</span>
                            {estMargin !== null ? ` · Margin ~${estMargin}%` : ''}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        {(() => {
                          const draft = adjustDrafts[item.id] ?? null;
                          const previewStock = item.stock + (draft?.delta ?? 0);
                          return (
                            <div className="flex flex-col items-center gap-1.5">
                              <div className="flex items-center justify-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => stageAdjust(item, -1)}
                                  disabled={previewStock <= 0}
                                  aria-label={`Kurangi stok ${item.name}`}
                                  className="flex h-8 w-8 items-center justify-center rounded-md border border-line-strong text-ink hover:bg-surface-muted disabled:opacity-35"
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </button>
                                <span className="num-tabular min-w-[60px] text-center text-sm font-semibold text-ink">
                                  {previewStock}{' '}
                                  <span className="font-sans text-xs font-normal text-ink-muted">
                                    {item.unit}
                                  </span>
                                  {draft && (
                                    <span
                                      className={`block text-xs font-semibold ${
                                        draft.delta > 0 ? 'text-positive' : 'text-negative'
                                      }`}
                                    >
                                      {draft.delta > 0 ? `+${draft.delta}` : draft.delta}
                                    </span>
                                  )}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => stageAdjust(item, 1)}
                                  aria-label={`Tambah stok ${item.name}`}
                                  className="flex h-8 w-8 items-center justify-center rounded-md border border-line-strong text-ink hover:bg-surface-muted"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              </div>
                              {draft && (
                                <div className="w-48 space-y-1.5 rounded-lg border border-[#D9E6E2] bg-[#FAF9F6] p-2 text-left">
                                  <select
                                    aria-label="Jenis perubahan stok"
                                    value={draft.reason}
                                    onChange={(e) =>
                                      putDraft({
                                        ...draft,
                                        reason: e.target.value as 'opname' | 'adjust',
                                      })
                                    }
                                    className="w-full rounded border border-line-strong bg-white px-2 py-1 text-xs text-ink"
                                  >
                                    <option value="opname">Koreksi hitung / opname</option>
                                    <option value="adjust">Susut / rusak / keluar lain</option>
                                  </select>
                                  <input
                                    type="text"
                                    placeholder="Alasan koreksi stok (opsional)"
                                    value={draft.note}
                                    onChange={(e) =>
                                      putDraft({ ...draft, note: e.target.value })
                                    }
                                    className="w-full rounded border border-line-strong bg-white px-2 py-1 text-xs text-ink"
                                  />
                                  <div className="flex justify-end gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => dropDraft(item.id)}
                                      className="rounded border border-line-strong bg-white px-2 py-1 text-xs font-medium text-ink-muted"
                                    >
                                      Batal
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => commitAdjust(item)}
                                      className="rounded bg-accent px-2.5 py-1 text-xs font-semibold text-white hover:bg-accent-hover"
                                    >
                                      Simpan
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                      <td className="num-tabular whitespace-nowrap px-4 py-3.5 text-right align-top text-sm text-ink-muted">
                        {formatRp(item.costPrice)}
                      </td>
                      <td className="num-tabular whitespace-nowrap px-4 py-3.5 text-right align-top text-sm font-semibold text-ink">
                        {formatRp(item.stock * item.costPrice)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right align-top">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setHistoryId(item.id)}
                            aria-label={`Riwayat stok ${item.name}`}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-ink-muted hover:bg-surface-muted"
                          >
                            <History className="h-3.5 w-3.5" /> Riwayat
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            aria-label={`Edit ${item.name}`}
                            className="rounded-md p-1.5 text-ink-muted hover:bg-surface-muted"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            aria-label={`Hapus ${item.name}`}
                            className="rounded-md p-1.5 text-ink-muted hover:bg-[#FEF2F2] hover:text-negative"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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
          className="lapisan-dialog fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="inv-form-title"
        >
          <div ref={modalRef} tabIndex={-1} className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-line bg-white shadow-2xl outline-none sm:rounded-xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-6 py-4">
              <h3 id="inv-form-title" className="text-base font-semibold text-ink">
                {editItem ? 'Edit Barang / Bahan' : 'Tambah Stok'}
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
                <label htmlFor="inv-form-1" className="block text-sm font-medium text-ink">Nama Barang / Bahan</label>
                <input id="inv-form-1"
                  type="text"
                  required
                  placeholder="Mis. Cincin Perak 925 / Cairan Rhodium"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-line-strong px-3 py-2 text-sm"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="inv-form-2" className="block text-sm font-medium text-ink">Kelompok</label>
                  <select id="inv-form-2"
                    value={group}
                    onChange={(e) => setGroup(e.target.value as InventoryGroup)}
                    className="mt-1.5 w-full rounded-lg border border-line-strong bg-white px-3 py-2 text-sm"
                  >
                    <option value="barang_dagangan">Barang Dagangan</option>
                    <option value="bahan_perawatan">Bahan Perawatan</option>
                    <option value="kemasan">Kemasan &amp; Display</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="inv-form-3" className="block text-sm font-medium text-ink">Kode / SKU (opsional)</label>
                  <input id="inv-form-3"
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-line-strong px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="inv-form-4" className="block text-sm font-medium text-ink">Stok</label>
                  <input id="inv-form-4"
                    type="number"
                    min={editItem && editItem.stock < 0 ? editItem.stock : 0}
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    className="num-tabular mt-1.5 w-full rounded-lg border border-line-strong px-3 py-2 text-sm"
                  />
                  {editItem && stock.trim() !== String(editItem.stock) && (
                    <p className="mt-1 text-xs text-warning">
                      Dicatat sebagai ubah manual. Untuk hasil hitung fisik atau susut, pakai tombol +/− di daftar.
                    </p>
                  )}
                  {editItem && editItem.stock < 0 && stock.trim() === String(editItem.stock) && (
                    <p className="mt-1 text-xs text-warning">
                      Stok minus akibat gabung data; koreksi ke jumlah fisik saat opname.
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="inv-form-5" className="block text-sm font-medium text-ink">Satuan</label>
                  <input id="inv-form-5"
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-line-strong px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="inv-form-6" className="block text-sm font-medium text-ink">Batas Min.</label>
                  <input id="inv-form-6"
                    type="number"
                    min="0"
                    value={minStock}
                    onChange={(e) => setMinStock(e.target.value)}
                    className="num-tabular mt-1.5 w-full rounded-lg border border-line-strong px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="inv-form-7" className="block text-sm font-medium text-ink">Harga Modal (Rp)</label>
                  <input id="inv-form-7"
                    type="text"
                    inputMode="numeric"
                    required
                    value={cost}
                    onChange={(e) => setCost(formatInputDigits(e.target.value))}
                    className="num-tabular mt-1.5 w-full rounded-lg border border-line-strong px-3 py-2 text-sm font-semibold"
                  />
                </div>
                <div>
                  <label htmlFor="inv-form-8" className="block text-sm font-medium text-ink">Harga Jual (opsional)</label>
                  <input id="inv-form-8"
                    type="text"
                    inputMode="numeric"
                    value={sell}
                    onChange={(e) => setSell(formatInputDigits(e.target.value))}
                    className="num-tabular mt-1.5 w-full rounded-lg border border-line-strong px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <label className="block text-sm font-medium text-ink">
                Catatan barang (opsional)
                <span className="mt-0.5 block text-xs font-normal text-ink-muted">
                  Keterangan umum tentang barang, bukan alasan perubahan jumlah stok.
                </span>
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
                  Simpan Stok
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <StockHistoryDialog
        item={inventory.find((i) => i.id === historyId) ?? null}
        stockMovements={stockMovements}
        onClose={() => setHistoryId(null)}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title="Hapus Item Stok?"
        description={`"${deleteTarget?.name}" akan dihapus dari daftar stok barang & bahan.`}
        confirmLabel="Hapus"
        destructive
        onConfirm={() => {
          if (deleteTarget) deleteInventoryItem(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
