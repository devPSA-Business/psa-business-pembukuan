/**
 * Buyback emas: beli dari konsumen, jual ke pengepul.
 *
 * Catatan emas adalah satu-satunya sumber kebenaran. Uang buyback TIDAK disalin ke
 * `transactions`, sehingga tidak bisa terhitung dua kali, tidak terhitung sebagai biaya,
 * dan tidak bisa diubah terpisah dari datanya.
 */
import { BookkeepingState, GoldItem, GoldSale } from '../../types/bookkeeping';
import { monthKeyOf } from '../../utils/format';

type GoldState = Pick<BookkeepingState, 'goldItems' | 'goldSales'>;

export interface GoldResolution {
  /** Penjualan sah (tidak batal dan tidak bentrok). */
  validSales: GoldSale[];
  /** Penjualan yang memuat barang batal atau sudah terjual: tidak dihitung, perlu diperiksa. */
  conflictSales: GoldSale[];
  /** itemId -> id penjualan sah. */
  soldBy: Map<string, string>;
  /** Barang yang masih disimpan. */
  held: GoldItem[];
}

export function resolveGold(state: GoldState): GoldResolution {
  const available = new Set(state.goldItems.filter((i) => !i.voided).map((i) => i.id));
  const soldBy = new Map<string, string>();
  const validSales: GoldSale[] = [];
  const conflictSales: GoldSale[] = [];

  // Urutan tetap (waktu catat, lalu id) agar dua HP menghasilkan angka yang sama.
  const ordered = state.goldSales
    .filter((s) => !s.voided)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));

  for (const sale of ordered) {
    if (!sale.itemIds.every((id) => available.has(id))) {
      conflictSales.push(sale);
      continue;
    }
    for (const id of sale.itemIds) {
      available.delete(id);
      soldBy.set(id, sale.id);
    }
    validSales.push(sale);
  }

  return { validSales, conflictSales, soldBy, held: state.goldItems.filter((i) => available.has(i.id)) };
}

/** Pengaruh buyback terhadap saldo tiap akun. */
export function getGoldCashDeltas(state: GoldState): Map<string, number> {
  const deltas = new Map<string, number>();
  const add = (id: string, value: number) => deltas.set(id, (deltas.get(id) ?? 0) + value);
  for (const item of state.goldItems) if (!item.voided) add(item.accountId, -item.cost);
  for (const sale of resolveGold(state).validSales) add(sale.accountId, sale.amount);
  return deltas;
}

export function getHeldGoldValue(state: GoldState): number {
  return resolveGold(state).held.reduce((sum, i) => sum + i.cost, 0);
}

/** Laba/rugi buyback diakui pada bulan penjualan. */
export function getGoldMonthlyResult(state: GoldState, monthKey: string) {
  const costById = new Map(state.goldItems.map((i) => [i.id, i.cost]));
  let sales = 0;
  let cost = 0;
  for (const sale of resolveGold(state).validSales) {
    if (monthKeyOf(sale.date) !== monthKey) continue;
    sales += sale.amount;
    cost += sale.itemIds.reduce((sum, id) => sum + (costById.get(id) ?? 0), 0);
  }
  return { goldSales: sales, goldCost: cost, goldProfit: sales - cost };
}

export interface GoldLedgerRow {
  id: string;
  date: string;
  label: 'Beli Emas' | 'Jual Emas';
  detail: string;
  /** Positif = uang masuk, negatif = uang keluar. */
  amount: number;
  accountId: string;
  status: 'Aktif' | 'Batal' | 'Bentrok (tidak dihitung)';
  createdAt: string;
}

/** Pergerakan uang buyback untuk Riwayat dan CSV. */
export function getGoldLedger(state: GoldState): GoldLedgerRow[] {
  const names = new Map(state.goldItems.map((i) => [i.id, i.description]));
  const conflicts = new Set(resolveGold(state).conflictSales.map((s) => s.id));
  return [
    ...state.goldItems.map((i): GoldLedgerRow => ({
      id: i.id, date: i.date, label: 'Beli Emas', detail: i.description,
      amount: -i.cost, accountId: i.accountId, status: i.voided ? 'Batal' : 'Aktif', createdAt: i.createdAt,
    })),
    ...state.goldSales.map((s): GoldLedgerRow => ({
      id: s.id, date: s.date, label: 'Jual Emas',
      detail: s.itemIds.map((id) => names.get(id) ?? '?').join(', '),
      amount: s.amount, accountId: s.accountId,
      status: s.voided ? 'Batal' : conflicts.has(s.id) ? 'Bentrok (tidak dihitung)' : 'Aktif',
      createdAt: s.createdAt,
    })),
  ].sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      b.createdAt.localeCompare(a.createdAt) ||
      b.id.localeCompare(a.id)
  );
}

export interface GoldFilter {
  query: string;
  accountId: string;
  kind: string;
  showVoided: boolean;
  matchesDate: (date: string) => boolean;
  accountName: (id: string) => string;
}

/** Filter Riwayat yang sama untuk uang emas: periode, jenis, akun, batal, dan pencarian. */
export function filterGoldLedger(rows: GoldLedgerRow[], f: GoldFilter): GoldLedgerRow[] {
  const q = f.query.trim().toLowerCase();
  return rows.filter((r) => {
    if (!f.showVoided && r.status === 'Batal') return false;
    if (f.kind !== 'semua' && f.kind !== (r.amount < 0 ? 'keluar' : 'masuk')) return false;
    if (f.accountId !== 'semua' && r.accountId !== f.accountId) return false;
    if (!f.matchesDate(r.date)) return false;
    return !q || `${r.label} ${r.detail} ${f.accountName(r.accountId)}`.toLowerCase().includes(q);
  });
}
