import { InventoryItem, StockMovement } from '../../types/bookkeeping';

/**
 * Menghitung stok terkini dari baseline era v3/pembukaan (`openingStock`)
 * ditambah seluruh event `stockMovements` era v4+.
 *
 * Jika `item.openingStock === undefined` (fixture legacy yang belum dimigrasi),
 * kembalikan `item.stock` apa adanya agar tidak memicu reset ke 0.
 */
export function computeItemStock(item: InventoryItem, stockMovements: StockMovement[] = []): number {
  const deltaSum = stockMovements.reduce(
    (sum, mv) => (mv.itemId === item.id ? sum + mv.delta : sum),
    0
  );
  if (item.openingStock === undefined) {
    return item.stock + deltaSum;
  }
  return item.openingStock + deltaSum;
}

/**
 * Menyegarkan cache `item.stock` seluruh item berdasarkan `openingStock + sum(stockMovements)`.
 */
export function recomputeInventoryStocks(
  inventory: InventoryItem[],
  stockMovements: StockMovement[] = []
): InventoryItem[] {
  const deltaByItem = new Map<string, number>();
  for (const mv of stockMovements) {
    deltaByItem.set(mv.itemId, (deltaByItem.get(mv.itemId) ?? 0) + mv.delta);
  }
  return inventory.map((item) => {
    const delta = deltaByItem.get(item.id) ?? 0;
    const nextStock =
      item.openingStock === undefined ? item.stock + delta : item.openingStock + delta;
    return nextStock === item.stock ? item : { ...item, stock: nextStock };
  });
}
