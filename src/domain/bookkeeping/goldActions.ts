import { BookkeepingState, GoldItem, GoldSale } from '../../types/bookkeeping';
import { formatRp, generateId, isMonthClosedEntry, monthKeyOf } from '../../utils/format';
import { resolveGold } from './gold';
import { isValidCalendarDate } from './migrations';
import { entryDateRangeError } from './validators';
import type { ActionFeedback } from './reducer';
import { MAX_TRANSACTION_AMOUNT } from './constants';

export interface GoldBuyInput {
  date: string;
  accountId: string;
  sellerName?: string;
  sellerPhone?: string;
  items: { description: string; cost: number; weightGram?: number; karat?: string; note?: string }[];
}

export interface GoldSellInput {
  date: string;
  accountId: string;
  itemIds: string[];
  amount: number;
  note?: string;
}

export type GoldAction =
  | { type: 'gold/buy'; input: GoldBuyInput }
  | { type: 'gold/sell'; input: GoldSellInput }
  /** Beli lalu langsung jual semua barangnya; berhasil keduanya atau tidak sama sekali. */
  | { type: 'gold/buyAndSell'; input: GoldBuyInput; sale: { accountId: string; amount: number; note?: string } }
  | { type: 'gold/voidItem'; id: string }
  | { type: 'gold/voidSale'; id: string };

type Result = { state: BookkeepingState; feedback: ActionFeedback };

const fail = (state: BookkeepingState, message: string): Result => ({
  state,
  feedback: { ok: false, tone: 'error', message },
});

const done = (state: BookkeepingState, message: string, createdId?: string): Result => ({
  state,
  feedback: { ok: true, tone: 'success', message, createdId },
});

const isRupiah = (n: number) => Number.isSafeInteger(n) && n > 0;

function checkDate(state: BookkeepingState, date: string): string | null {
  if (!isValidCalendarDate(date)) return 'Tanggal tidak valid.';
  const range = entryDateRangeError(date);
  if (range) return range;
  const monthKey = monthKeyOf(date);
  if (state.closedMonths.some((m) => m.monthKey === monthKey && isMonthClosedEntry(m))) {
    return `Bulan ${monthKey} sudah ditutup. Buka kembali dulu di Laporan.`;
  }
  return null;
}

const hasAccount = (state: BookkeepingState, id: string) => state.accounts.some((a) => a.id === id);

function buy(state: BookkeepingState, input: GoldBuyInput, nowIso: string, deviceId: string) {
  const dateError = checkDate(state, input.date);
  if (dateError) return { error: dateError };
  if (!hasAccount(state, input.accountId)) return { error: 'Pilih kas yang dipakai membayar.' };
  if (input.items.length === 0) return { error: 'Isi minimal satu barang.' };
  for (const item of input.items) {
    if (!item.description.trim()) return { error: 'Keterangan barang wajib diisi.' };
    if (!isRupiah(item.cost)) return { error: 'Harga beli harus rupiah bulat lebih dari 0.' };
    if (item.weightGram !== undefined && !(Number.isFinite(item.weightGram) && item.weightGram > 0)) {
      return { error: 'Berat harus lebih dari 0, atau kosongkan.' };
    }
  }
  const totalCost = input.items.reduce((sum, item) => sum + item.cost, 0);
  if (!Number.isSafeInteger(totalCost) || totalCost > MAX_TRANSACTION_AMOUNT) {
    return { error: `Total pembelian emas maksimal Rp ${MAX_TRANSACTION_AMOUNT.toLocaleString('id-ID')} dalam satu transaksi.` };
  }
  const created: GoldItem[] = input.items.map((item) => ({
    id: generateId('gold'),
    date: input.date,
    accountId: input.accountId,
    description: item.description.trim(),
    cost: item.cost,
    weightGram: item.weightGram,
    karat: item.karat?.trim() || undefined,
    note: item.note?.trim() || undefined,
    sellerName: input.sellerName?.trim() || undefined,
    sellerPhone: input.sellerPhone?.trim() || undefined,
    createdAt: nowIso,
    deviceId,
  }));
  return { state: { ...state, goldItems: [...created, ...state.goldItems] }, created };
}

function sell(state: BookkeepingState, input: GoldSellInput, nowIso: string, deviceId: string) {
  const dateError = checkDate(state, input.date);
  if (dateError) return { error: dateError };
  if (!hasAccount(state, input.accountId)) return { error: 'Pilih kas penerima uang.' };
  if (!isRupiah(input.amount)) return { error: 'Uang diterima harus rupiah bulat lebih dari 0.' };
  if (input.amount > MAX_TRANSACTION_AMOUNT) {
    return { error: `Nominal penjualan emas maksimal Rp ${MAX_TRANSACTION_AMOUNT.toLocaleString('id-ID')} dalam satu transaksi.` };
  }
  if (input.itemIds.length === 0 || new Set(input.itemIds).size !== input.itemIds.length) {
    return { error: 'Pilih barang yang dijual.' };
  }
  const held = new Map(resolveGold(state).held.map((i) => [i.id, i]));
  for (const id of input.itemIds) {
    const item = held.get(id);
    if (!item) return { error: 'Ada barang yang sudah terjual atau dibatalkan.' };
    if (input.date < item.date) return { error: `Tanggal jual mendahului tanggal beli "${item.description}".` };
  }
  const sale: GoldSale = {
    id: generateId('gsale'),
    date: input.date,
    accountId: input.accountId,
    itemIds: [...input.itemIds],
    amount: input.amount,
    note: input.note?.trim() || undefined,
    createdAt: nowIso,
    deviceId,
  };
  return { state: { ...state, goldSales: [sale, ...state.goldSales] }, sale };
}

export function applyGoldAction(
  state: BookkeepingState,
  action: GoldAction,
  nowIso: string,
  deviceId: string
): Result {
  switch (action.type) {
    case 'gold/buy': {
      const res = buy(state, action.input, nowIso, deviceId);
      if (!res.state) return fail(state, res.error);
      const total = res.created.reduce((sum, i) => sum + i.cost, 0);
      return done(res.state, `${res.created.length} barang emas dibeli (${formatRp(total)}).`, res.created[0].id);
    }
    case 'gold/sell': {
      const res = sell(state, action.input, nowIso, deviceId);
      if (!res.state) return fail(state, res.error);
      return done(res.state, `Penjualan emas ${formatRp(res.sale.amount)} dicatat.`, res.sale.id);
    }
    case 'gold/buyAndSell': {
      const bought = buy(state, action.input, nowIso, deviceId);
      if (!bought.state) return fail(state, bought.error);
      const sold = sell(
        bought.state,
        { ...action.sale, date: action.input.date, itemIds: bought.created.map((i) => i.id) },
        nowIso,
        deviceId
      );
      if (!sold.state) return fail(state, sold.error);
      return done(sold.state, `Emas dibeli dan langsung dijual ${formatRp(sold.sale.amount)}.`, sold.sale.id);
    }
    case 'gold/voidItem': {
      const item = state.goldItems.find((i) => i.id === action.id);
      if (!item || item.voided) return fail(state, 'Barang tidak ditemukan atau sudah dibatalkan.');
      if (resolveGold(state).soldBy.has(item.id)) {
        return fail(state, 'Barang sudah terjual. Batalkan penjualannya dulu.');
      }
      const dateError = checkDate(state, item.date);
      if (dateError) return fail(state, dateError);
      const goldItems = state.goldItems.map((i) =>
        i.id === item.id ? { ...i, voided: true, voidedAt: nowIso, updatedAt: nowIso, deviceId } : i
      );
      return done({ ...state, goldItems }, 'Pembelian emas dibatalkan.');
    }
    case 'gold/voidSale': {
      const sale = state.goldSales.find((s) => s.id === action.id);
      if (!sale || sale.voided) return fail(state, 'Penjualan tidak ditemukan atau sudah dibatalkan.');
      const dateError = checkDate(state, sale.date);
      if (dateError) return fail(state, dateError);
      const goldSales = state.goldSales.map((s) =>
        s.id === sale.id ? { ...s, voided: true, voidedAt: nowIso, updatedAt: nowIso, deviceId } : s
      );
      return done({ ...state, goldSales }, 'Penjualan emas dibatalkan.');
    }
  }
}
