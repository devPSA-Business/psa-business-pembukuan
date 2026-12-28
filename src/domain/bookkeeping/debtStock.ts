/**
 * Stok untuk penjualan bon (piutang berbarang).
 * Barang keluar saat piutang dicatat; kembali hanya bila piutang batal/dihapus tanpa pembayaran aktif.
 * ID mutasi koreksi deterministik agar dua HP yang membatalkan hal yang sama tidak mengembalikan dua kali.
 */
import { DebtItem, StockMovement } from '../../types/bookkeeping';

export function settleDebtStock(debts: DebtItem[], movements: StockMovement[]): StockMovement[] {
  const fixes: StockMovement[] = [];
  for (const debt of debts) {
    if (!debt.inventoryItemId || !debt.quantity) continue;
    const own = movements.filter((mv) => mv.txId === debt.id && mv.itemId === debt.inventoryItemId);
    if (own.length === 0) continue;
    const hasPayment = debt.payments.some((p) => !p.voided);
    const returned = Boolean(debt.deletedAt) || (debt.status === 'dibatalkan' && !hasPayment);
    const delta = (returned ? 0 : -debt.quantity) - own.reduce((sum, mv) => sum + mv.delta, 0);
    if (delta === 0) continue;
    const at = debt.cancelledAt ?? debt.deletedAt ?? debt.updatedAt ?? own[0].createdAt;
    fixes.push({
      id: `mv_debtfix_${debt.id}_${returned ? 'kembali' : 'keluar'}_${own.length}`,
      itemId: debt.inventoryItemId,
      date: at.slice(0, 10),
      delta,
      reason: returned ? 'void_reversal' : 'merge_fix',
      txId: debt.id,
      note: returned ? 'Piutang dibatalkan, barang kembali' : 'Koreksi otomatis saat gabung data',
      createdAt: at,
    });
  }
  return fixes;
}
