import { InventoryItem, StockMovement, Transaction } from '../../types/bookkeeping';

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
 * Riwayat mutasi satu barang, terbaru di atas, dengan sisa stok sesudah tiap mutasi.
 * Urutan memakai waktu pencatatan (`createdAt`), bukan tanggal transaksi,
 * supaya catatan bertanggal mundur tidak membuat sisa tampak minus.
 */
export function buildStockHistory(item: InventoryItem, stockMovements: StockMovement[] = []) {
  const own = stockMovements
    .filter((mv) => mv.itemId === item.id)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const opening = item.openingStock ?? item.stock - own.reduce((sum, mv) => sum + mv.delta, 0);
  let after = opening;
  const rows = own.map((movement) => ({ movement, after: (after += movement.delta) })).reverse();
  return { opening, rows };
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

function hashText(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}

/**
 * Setelah dua ledger digabung, pembatalan/perubahan yang sama bisa tercatat dua kali.
 * Fungsi ini membuat koreksi agar dampak stok tiap transaksi sama dengan versi pemenangnya.
 *
 * `effectOf` = dampak stok transaksi yang berlaku (0 bila batal).
 * ID koreksi deterministik, sehingga dua HP yang menggabungkan data sama menghasilkan catatan sama.
 */
export function buildStockCorrections(
  movements: StockMovement[],
  txById: Map<string, Transaction>,
  effectOf: (tx: Transaction, itemId: string) => number
): StockMovement[] {
  const groups = new Map<string, StockMovement[]>();
  for (const mv of movements) {
    if (!mv.txId) continue;
    const key = JSON.stringify([mv.txId, mv.itemId]);
    const group = groups.get(key);
    if (group) group.push(mv);
    else groups.set(key, [mv]);
  }

  const isReversal = (mv: StockMovement) =>
    mv.reason === 'edit_reversal' || mv.reason === 'void_reversal';
  const fixes: StockMovement[] = [];

  for (const group of groups.values()) {
    const { txId, itemId } = group[0];
    const tx = txById.get(txId!);
    if (!tx) continue;

    // Transaksi pra-v4 tidak punya catatan awal: dampaknya sudah ada di `openingStock`,
    // dan terlihat dari pembalikan pertamanya.
    const createdInLedger = group.some(
      (mv) =>
        mv.createdAt === tx.createdAt &&
        (mv.reason === 'sale' || mv.reason === 'purchase' || mv.reason === 'return')
    );
    let baked = 0;
    if (!createdInLedger) {
      const first = group.reduce((a, b) => (b.createdAt < a.createdAt ? b : a)).createdAt;
      const reversal = group.find((mv) => mv.createdAt === first && isReversal(mv));
      if (reversal) baked = -reversal.delta;
    }

    const recorded = group.reduce((sum, mv) => sum + mv.delta, 0);
    const delta = effectOf(tx, itemId) - baked - recorded;
    if (delta === 0) continue;

    const ids = group.map((mv) => mv.id).sort();
    fixes.push({
      id: `mv_fix_${hashText(JSON.stringify([txId, itemId, ids]))}`,
      itemId,
      date: tx.date,
      delta,
      reason: 'merge_fix',
      txId,
      note: 'Koreksi otomatis saat gabung data',
      createdAt: group.reduce((max, mv) => (mv.createdAt > max ? mv.createdAt : max), tx.createdAt),
    });
  }

  return fixes;
}
