import React from 'react';
import { X } from 'lucide-react';
import { buildStockHistory } from '../../domain/bookkeeping/stock';
import { useModalA11y } from '../../hooks/useModalA11y';
import { InventoryItem, StockMovement, StockMovementReason } from '../../types/bookkeeping';
import { formatDateID, formatDateTimeID, toDateInputValue } from '../../utils/format';

const REASON_LABELS: Record<StockMovementReason, string> = {
  sale: 'Penjualan',
  purchase: 'Pembelian',
  return: 'Retur',
  adjust: 'Susut / rusak / keluar lain',
  opname: 'Koreksi hitung (opname)',
  void_reversal: 'Transaksi dibatalkan',
  edit_reversal: 'Transaksi diubah',
  manual_edit: 'Ubah lewat Edit',
  merge_fix: 'Koreksi gabung data',
};

interface StockHistoryDialogProps {
  item: InventoryItem | null;
  stockMovements: StockMovement[] | undefined;
  onClose: () => void;
}

/** Tampilan baca-saja: dari stok awal sampai stok sekarang. */
export function StockHistoryDialog({ item, stockMovements, onClose }: StockHistoryDialogProps) {
  const modalRef = useModalA11y(!!item, onClose);
  if (!item) return null;
  const { opening, rows } = buildStockHistory(item, stockMovements);

  return (
    <div
      className="lapisan-dialog fixed inset-0 z-50 flex items-end justify-center bg-ink/40 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stock-history-title"
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-line bg-surface shadow-2xl outline-none sm:rounded-xl"
      >
        <div className="sticky top-0 flex items-start justify-between gap-3 border-b border-line bg-surface px-5 py-4">
          <div className="min-w-0">
            <h3 id="stock-history-title" className="break-words text-base font-semibold text-ink">
              Riwayat stok: {item.name}
            </h3>
            <p className="num-tabular text-sm text-ink-muted">
              Stok sekarang {item.stock} {item.unit}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <ul className="divide-y divide-line px-5">
          {rows.map(({ movement, after }) => {
            const recorded = toDateInputValue(new Date(movement.createdAt));
            return (
              <li key={movement.id} className="flex items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink">{REASON_LABELS[movement.reason]}</p>
                  <p className="text-xs text-ink-muted">
                    {recorded === movement.date
                      ? formatDateTimeID(movement.createdAt)
                      : `${formatDateID(movement.date)}, dicatat ${formatDateID(recorded)}`}
                  </p>
                  {movement.note && <p className="break-words text-xs text-ink-muted">{movement.note}</p>}
                </div>
                <div className="num-tabular shrink-0 text-right">
                  <p className={`text-sm font-semibold ${movement.delta > 0 ? 'text-positive' : 'text-negative'}`}>
                    {movement.delta > 0 ? `+${movement.delta}` : movement.delta}
                  </p>
                  <p className="text-xs text-ink-muted">sisa {after}</p>
                </div>
              </li>
            );
          })}
          <li className="flex items-center justify-between gap-3 py-3 text-sm">
            <span className="text-ink-muted">Stok awal</span>
            <span className="num-tabular font-semibold text-ink">{opening}</span>
          </li>
        </ul>
        {rows.length === 0 && <p className="px-5 pb-4 text-sm text-ink-muted">Belum ada perubahan stok tercatat.</p>}
      </div>
    </div>
  );
}
