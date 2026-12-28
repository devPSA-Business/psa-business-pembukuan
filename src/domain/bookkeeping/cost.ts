/**
 * Harga modal rata-rata tertimbang.
 *
 * Sama seperti stok (`openingStock` + mutasi), modal dihitung ulang dari `baseCost` + belanja bertanda
 * `affectsCost`, sehingga batal, koreksi, dan gabung 2 HP menghasilkan angka yang sama.
 * Barang tanpa `baseCost` (belum pernah dibelanja sejak v6) tidak disentuh.
 */
import { InventoryItem, StockMovement, Transaction } from '../../types/bookkeeping';

export function isCostPurchase(tx: Pick<Transaction, 'kind' | 'isReturn' | 'quantity' | 'category'>): boolean {
  return tx.kind === 'keluar' && !tx.isReturn && tx.category !== 'Retur & Refund Pelanggan' && !!tx.quantity;
}

export function recomputeInventoryCosts(
  inventory: InventoryItem[],
  movements: StockMovement[],
  transactions: Transaction[]
): InventoryItem[] {
  if (!inventory.some((i) => i.baseCost !== undefined)) return inventory;
  const txById = new Map(transactions.map((t) => [t.id, t]));
  return inventory.map((item) => {
    if (item.baseCost === undefined) return item;
    // Satu peristiwa per transaksi: koreksi dan pembatalan dilebur ke waktu pencatatan pertamanya.
    const events = new Map<string, { at: string; delta: number; txId?: string }>();
    for (const mv of movements) {
      if (mv.itemId !== item.id) continue;
      const key = mv.txId ?? mv.id;
      const event = events.get(key);
      if (!event) events.set(key, { at: mv.createdAt, delta: mv.delta, txId: mv.txId });
      else {
        event.delta += mv.delta;
        if (mv.createdAt < event.at) event.at = mv.createdAt;
      }
    }
    let qty = item.openingStock ?? 0;
    let cost = item.baseCost;
    const ordered = Array.from(events.entries()).sort(
      (a, b) => a[1].at.localeCompare(b[1].at) || a[0].localeCompare(b[0])
    );
    for (const [, event] of ordered) {
      const tx = event.txId ? txById.get(event.txId) : undefined;
      if (
        tx?.affectsCost && !tx.voided && tx.inventoryItemId === item.id &&
        isCostPurchase(tx) && event.at > (item.costSetAt ?? '')
      ) {
        const onHand = Math.max(0, qty);
        cost = (onHand * cost + tx.amount) / (onHand + tx.quantity!);
      }
      qty += event.delta;
    }
    const rounded = Math.round(cost);
    return rounded === item.costPrice ? item : { ...item, costPrice: rounded };
  });
}
