import { applyOrderAction, NewOrder } from './orders';
import type { OrderStatus } from '../../types/bookkeeping';
import { isMonthLocked } from './validators';
import { isRetailCategory, isServiceCategory, isStockIncreaseTransaction } from '../accounting/classify';
import {
  Account,
  BookkeepingState,
  Contact,
  DebtItem,
  FixedAsset,
  InventoryItem,
  ReconciliationLog,
  StockMovement,
  StockMovementReason,
  Transaction,
} from '../../types/bookkeeping';
import {
  formatRp,
  generateId,
  getDebtPaidAmount,
  isMonthClosedEntry,
  toDateInputValue,
} from '../../utils/format';
import { getLocalDeviceId } from '../../utils/deviceId';
import { getAccountBalance } from '../../utils/analytics';
import { recomputeInventoryStocks } from './stock';
import { isCostPurchase, recomputeInventoryCosts } from './cost';
import { settleDebtStock } from './debtStock';
import { GoldAction, applyGoldAction } from './goldActions';
import {
  AddDebtInput,
  ReconcileAccountInput,
  RecordDebtPaymentInput,
  hasActiveTransactionsForInventory,
  hasLinkedTransactionsForDebt,
  validateAccount,
  validateContact,
  validateDebtInput,
  validateDebtCorrection,
  DebtCorrection,
  validateDebtPayment,
  validateFixedAsset,
  validateInventoryItem,
  validateReconciliation,
  validateTransactionInput,
  validateVoidTransaction,
} from './validators';

const LOCKED_DEBT = 'Tagihan ini dari bulan yang sudah dikunci. Buka kunci di menu Laporan terlebih dahulu.';
const LOCKED_OPENING = 'Saldo awal tidak bisa diubah karena ada bulan terkunci. Buka kunci di menu Laporan terlebih dahulu.';

export function getStockDeltaForTransaction(
  tx: Pick<Transaction, 'kind' | 'category' | 'isReturn' | 'inventoryItemId' | 'quantity'>
): number {
  if (!tx.inventoryItemId || !tx.quantity || tx.quantity <= 0) return 0;
  if (tx.kind === 'masuk') return -tx.quantity;
  if (isStockIncreaseTransaction(tx)) return tx.quantity;
  return 0;
}

interface StockChangeEntry {
  itemId: string | undefined;
  delta: number;
  reason: StockMovementReason;
  txId?: string;
  note?: string;
  /** Jika true (mis. opname), tanggal pergerakan jual/beli tidak direset. */
  skipLastMovedUpdate?: boolean;
}

function getTxStockReason(
  tx: Pick<Transaction, 'kind' | 'category' | 'isReturn'>
): StockMovementReason {
  if (tx.kind === 'masuk') return 'sale';
  if (tx.isReturn || tx.category === 'Retur & Refund Pelanggan') return 'return';
  return 'purchase';
}

/**
 * Menerapkan perubahan stok secara bersih (neto per barang) melalui append-only `stockMovements`
 * lalu menghitung ulang `item.stock` dari `openingStock + sum(stockMovements)`.
 * Ditolak bila stok akan menjadi minus, karena stok yang dipangkas ke 0 akan "bertambah sendiri"
 * saat transaksinya dibatalkan.
 */
function applyStockChanges(
  inventory: InventoryItem[],
  existingMovements: StockMovement[] | undefined,
  changes: StockChangeEntry[],
  date: string,
  nowIso: string,
  deviceId: string
):
  | { ok: true; inventory: InventoryItem[]; stockMovements: StockMovement[]; skippedMissingIds: string[] }
  | { ok: false; error: string } {
  const inventoryIds = new Set(inventory.map((i) => i.id));
  const net = new Map<string, number>();
  const moveLastMoved = new Set<string>();
  const newMovements: StockMovement[] = [];
  const skippedMissingIds: string[] = [];

  for (const ch of changes) {
    if (!ch.itemId || ch.delta === 0) continue;
    // Jangan catat mutasi stok untuk master barang yang sudah tidak ada (mis. dihapus permanen di v3),
    // supaya validateReferentialIntegrity() tidak mengunci buku di RecoveryScreen saat reload.
    if (!inventoryIds.has(ch.itemId)) {
      if (!skippedMissingIds.includes(ch.itemId)) skippedMissingIds.push(ch.itemId);
      continue;
    }
    net.set(ch.itemId, (net.get(ch.itemId) ?? 0) + ch.delta);
    if (!ch.skipLastMovedUpdate) moveLastMoved.add(ch.itemId);
    newMovements.push({
      id: generateId('mv'),
      itemId: ch.itemId,
      date,
      delta: ch.delta,
      reason: ch.reason,
      txId: ch.txId,
      note: ch.note?.trim() || undefined,
      deviceId,
      createdAt: nowIso,
    });
  }

  for (const item of inventory) {
    const delta = net.get(item.id) ?? 0;
    if (delta < 0 && item.stock + delta < 0) {
      return {
        ok: false,
        error: `Stok "${item.name}" tinggal ${item.stock} ${item.unit}, perlu ${-delta}. Jika jumlah fisiknya lebih banyak, koreksi dulu lewat menu Stok.`,
      };
    }
  }

  const baseMovements = Array.isArray(existingMovements) ? existingMovements : [];
  const nextMovements = newMovements.length > 0 ? [...baseMovements, ...newMovements] : baseMovements;

  // Pastikan `openingStock` terinisialisasi deterministik pada item legacy sebelum recompute.
  const preparedInventory = inventory.map((item) => {
    if (!net.has(item.id)) return item;
    return {
      ...item,
      openingStock: item.openingStock ?? item.stock,
      lastMovedDate: moveLastMoved.has(item.id) ? date : item.lastMovedDate,
      updatedAt: nowIso,
      deviceId,
    };
  });

  return {
    ok: true,
    inventory: recomputeInventoryStocks(preparedInventory, nextMovements),
    stockMovements: nextMovements,
    skippedMissingIds,
  };
}

/** Jumlah stok ikut kunci bulan (K6). Nama dan harga tetap bisa diubah. */
const STOCK_LOCKED_MESSAGE =
  'Bulan ini sudah dikunci, jadi jumlah stok tidak bisa diubah. Buka kunci di menu Laporan terlebih dahulu.';

export interface CheckoutLine {
  category: string;
  subcategory: string;
  amount: number;
  inventoryItemId?: string;
  quantity?: number;
  note?: string;
}

export interface CheckoutInput {
  date: string;
  accountId: string;
  counterparty?: string;
  lines: CheckoutLine[];
}

export type BookkeepingAction =
  | { type: 'sale/checkout'; input: CheckoutInput }
  | { type: 'order/add'; order: NewOrder }
  | { type: 'order/status'; id: string; status: OrderStatus }
  | { type: 'order/cancel'; id: string }
  | GoldAction
  | { type: 'state/replace'; state: BookkeepingState }
  | { type: 'business/rename'; name: string }
  | { type: 'transaction/add'; input: Omit<Transaction, 'id' | 'createdAt'> }
  | { type: 'transaction/update'; id: string; patch: Partial<Omit<Transaction, 'id' | 'createdAt'>> }
  | { type: 'transaction/void'; id: string; reason: string }
  | { type: 'debt/add'; input: AddDebtInput }
  | { type: 'debt/recordPayment'; input: RecordDebtPaymentInput }
  | { type: 'debt/correct'; id: string; input: DebtCorrection }
  | { type: 'debt/cancel'; id: string; reason?: string }
  | { type: 'debt/delete'; id: string }
  | { type: 'inventory/add'; item: Omit<InventoryItem, 'id'> }
  | { type: 'inventory/update'; id: string; patch: Partial<Omit<InventoryItem, 'id'>> }
  | {
      type: 'inventory/adjustStock';
      id: string;
      delta: number;
      date?: string;
      reason?: 'adjust' | 'opname';
      note?: string;
    }
  | { type: 'inventory/delete'; id: string }
  /** `paidFromAccountId` diisi bila peralatan baru dibeli: sekaligus mencatat uang keluar. */
  | { type: 'asset/add'; asset: Omit<FixedAsset, 'id'>; paidFromAccountId?: string }
  | { type: 'asset/update'; id: string; patch: Partial<Omit<FixedAsset, 'id'>> }
  | { type: 'asset/delete'; id: string }
  | { type: 'account/add'; account: Omit<Account, 'id'> }
  | { type: 'account/update'; id: string; patch: Partial<Omit<Account, 'id'>> }
  | { type: 'reconciliation/record'; input: ReconcileAccountInput }
  | { type: 'month/toggleClosure'; monthKey: string; note?: string; closedAt?: string }
  | { type: 'contact/add'; contact: Omit<Contact, 'id'> }
  | { type: 'contact/update'; id: string; patch: Partial<Omit<Contact, 'id'>> }
  | { type: 'contact/delete'; id: string };

export interface ActionFeedback {
  /** Nomor nota kasir. */
  reference?: string;
  ok: boolean;
  tone: 'success' | 'warning' | 'error';
  message?: string;
  createdId?: string;
}

export interface StoreState {
  data: BookkeepingState;
  lastFeedback: ActionFeedback | null;
}

/** Simpan modal saat ini sebagai dasar sebelum belanja pertama yang dirata-rata. */
function withCostBaseline(inventory: InventoryItem[], tx: Transaction): InventoryItem[] {
  if (!tx.affectsCost) return inventory;
  return inventory.map((i) =>
    i.id === tx.inventoryItemId && i.baseCost === undefined ? { ...i, baseCost: i.costPrice } : i
  );
}

/** Terapkan koreksi stok penjualan bon setelah status piutang berubah. */
function withDebtStock(state: BookkeepingState): BookkeepingState {
  const fixes = settleDebtStock(state.debts, state.stockMovements || []);
  if (fixes.length === 0) return state;
  const stockMovements = [...(state.stockMovements || []), ...fixes];
  const inventory = recomputeInventoryStocks(state.inventory, stockMovements);
  return { ...state, stockMovements, inventory: recomputeInventoryCosts(inventory, stockMovements, state.transactions) };
}

export function applyBookkeepingAction(
  state: BookkeepingState,
  action: BookkeepingAction
): { state: BookkeepingState; feedback: ActionFeedback } {
  const nowIso = new Date().toISOString();
  const deviceId = getLocalDeviceId();

  switch (action.type) {
    case 'order/add':
    case 'order/status':
    case 'order/cancel':
      return applyOrderAction(state, action, nowIso, deviceId);

    case 'gold/buy':
    case 'gold/sell':
    case 'gold/buyAndSell':
    case 'gold/voidItem':
    case 'gold/voidSale':
      return applyGoldAction(state, action, nowIso, deviceId);

    case 'state/replace':
      return {
        state: action.state,
        feedback: { ok: true, tone: 'success' },
      };

    case 'business/rename':
      return {
        state: { ...state, businessName: action.name.trim() || 'PSA-Business' },
        feedback: { ok: true, tone: 'success', message: 'Nama usaha berhasil diperbarui.' },
      };

    case 'sale/checkout': {
      const { lines, ...header } = action.input;
      const fail = (message: string) => ({ state, feedback: { ok: false, tone: 'error' as const, message } });
      if (lines.length === 0) return fail('Keranjang masih kosong.');
      if (lines.some((l) => !isRetailCategory(l.category) && !isServiceCategory(l.category))) {
        return fail('Kasir hanya untuk penjualan dan jasa.');
      }
      if (lines.some((l) => !l.subcategory)) return fail('Pilih jenis barang atau jasa pada setiap baris.');
      const reference = `KSR-${action.input.date.replace(/-/g, '').slice(2)}-${generateId('n').slice(-6).toUpperCase()}`;
      // Semua baris berhasil atau tidak sama sekali: state asli dipakai bila ada yang ditolak.
      let next = state;
      let createdId: string | undefined;
      for (const line of lines) {
        const result = applyBookkeepingAction(next, {
          type: 'transaction/add',
          input: { ...header, ...line, kind: 'masuk', reference },
        });
        if (!result.feedback.ok) return { state, feedback: result.feedback };
        next = result.state;
        createdId ??= result.feedback.createdId;
      }
      return { state: next, feedback: { ok: true, tone: 'success', createdId, reference } };
    }

    case 'transaction/add': {
      const check = validateTransactionInput(action.input, state);
      if (!check.ok) {
        return { state, feedback: { ok: false, tone: 'error', message: check.error } };
      }
      const linkedItem = action.input.inventoryItemId
        ? state.inventory.find((i) => i.id === action.input.inventoryItemId)
        : undefined;
      const newTx: Transaction = {
        ...action.input,
        id: generateId('tx'),
        category: action.input.category.trim(),
        subcategory: action.input.subcategory?.trim() || undefined,
        counterparty: action.input.counterparty?.trim() || undefined,
        reference: action.input.reference?.trim() || undefined,
        note: action.input.note?.trim() || undefined,
        toAccountId: action.input.kind === 'transfer' ? action.input.toAccountId : undefined,
        inventoryItemId: linkedItem ? linkedItem.id : undefined,
        quantity: linkedItem && action.input.quantity ? action.input.quantity : undefined,
        unitCost: linkedItem
          ? action.input.unitCost ?? linkedItem.costPrice
          : undefined,
        isReturn: action.input.isReturn || action.input.category === 'Retur & Refund Pelanggan' || undefined,
        createdAt: nowIso,
        updatedAt: nowIso,
        deviceId,
      };
      const delta = getStockDeltaForTransaction(newTx);
      if (delta > 0 && isCostPurchase(newTx)) newTx.affectsCost = true;
      const stock = applyStockChanges(
        state.inventory,
        state.stockMovements,
        [{ itemId: newTx.inventoryItemId, delta, reason: getTxStockReason(newTx), txId: newTx.id }],
        newTx.date,
        nowIso,
        deviceId
      );
      if (!stock.ok) {
        return { state, feedback: { ok: false, tone: 'error', message: stock.error } };
      }
      const transactions = [newTx, ...state.transactions];
      return {
        state: {
          ...state,
          transactions,
          inventory: recomputeInventoryCosts(withCostBaseline(stock.inventory, newTx), stock.stockMovements, transactions),
          stockMovements: stock.stockMovements,
        },
        feedback: { ok: true, tone: 'success', createdId: newTx.id },
      };
    }

    case 'transaction/update': {
      const existing = state.transactions.find((t) => t.id === action.id);
      if (!existing) {
        return { state, feedback: { ok: false, tone: 'error', message: 'Transaksi tidak ditemukan.' } };
      }
      if (
        existing.debtId &&
        ((action.patch.category !== undefined && action.patch.category !== existing.category) ||
          (action.patch.kind !== undefined && action.patch.kind !== existing.kind))
      ) {
        return {
          state,
          feedback: {
            ok: false,
            tone: 'error',
            message: 'Jenis dan kategori pembayaran tagihan tidak bisa diubah. Kembalikan ke semula lalu simpan.',
          },
        };
      }
      const merged: Omit<Transaction, 'id' | 'createdAt'> = {
        date: action.patch.date ?? existing.date,
        kind: action.patch.kind ?? existing.kind,
        category: action.patch.category ?? existing.category,
        subcategory: action.patch.subcategory !== undefined ? action.patch.subcategory : existing.subcategory,
        amount: action.patch.amount ?? existing.amount,
        accountId: action.patch.accountId ?? existing.accountId,
        toAccountId:
          (action.patch.kind ?? existing.kind) === 'transfer'
            ? action.patch.toAccountId ?? existing.toAccountId
            : undefined,
        counterparty: action.patch.counterparty !== undefined ? action.patch.counterparty : existing.counterparty,
        reference: action.patch.reference !== undefined ? action.patch.reference : existing.reference,
        note: action.patch.note !== undefined ? action.patch.note : existing.note,
        debtId: existing.debtId,
        inventoryItemId:
          action.patch.inventoryItemId !== undefined
            ? action.patch.inventoryItemId
            : existing.inventoryItemId,
        quantity:
          action.patch.quantity !== undefined ? action.patch.quantity : existing.quantity,
        unitCost:
          action.patch.unitCost !== undefined ? action.patch.unitCost : existing.unitCost,
        isReturn:
          action.patch.isReturn !== undefined
            ? action.patch.isReturn
            : (action.patch.category ?? existing.category) === 'Retur & Refund Pelanggan' || undefined,
        voided: existing.voided,
        voidReason: existing.voidReason,
        voidedAt: existing.voidedAt,
      };

      const check = validateTransactionInput(merged, state, { editingId: existing.id });
      if (!check.ok) {
        return { state, feedback: { ok: false, tone: 'warning', message: check.error } };
      }

      const linkedItem = merged.inventoryItemId
        ? state.inventory.find((i) => i.id === merged.inventoryItemId)
        : undefined;
      const keepingOrphanLegacyRef = Boolean(
        !linkedItem &&
          merged.inventoryItemId &&
          existing.inventoryItemId === merged.inventoryItemId
      );

      const updatedTx: Transaction = {
        ...existing,
        ...merged,
        category: merged.category.trim(),
        subcategory: merged.subcategory?.trim() || undefined,
        counterparty: merged.counterparty?.trim() || undefined,
        reference: merged.reference?.trim() || undefined,
        note: merged.note?.trim() || undefined,
        inventoryItemId: linkedItem
          ? linkedItem.id
          : keepingOrphanLegacyRef
            ? existing.inventoryItemId
            : undefined,
        quantity: linkedItem
          ? merged.quantity || undefined
          : keepingOrphanLegacyRef
            ? existing.quantity
            : undefined,
        unitCost: linkedItem
          ? merged.unitCost ?? linkedItem.costPrice
          : keepingOrphanLegacyRef
            ? existing.unitCost
            : undefined,
        updatedAt: nowIso,
        deviceId,
      };

      // Koreksi yang menjadikannya belanja baru (atau memindahkan barang) ikut dirata-rata.
      // Belanja lama pra-v6 yang hanya dikoreksi nominalnya tetap tidak dihitung ulang.
      const wasPurchase = getStockDeltaForTransaction(existing) > 0 && isCostPurchase(existing);
      const movedItem = existing.inventoryItemId !== updatedTx.inventoryItemId;
      if ((!wasPurchase || movedItem) && getStockDeltaForTransaction(updatedTx) > 0 && isCostPurchase(updatedTx)) {
        updatedTx.affectsCost = true;
      }

      // Revert old stock impact and apply updated stock impact cleanly
      const oldDelta = getStockDeltaForTransaction(existing);
      const newDelta = getStockDeltaForTransaction(updatedTx);
      const stock = applyStockChanges(
        state.inventory,
        state.stockMovements,
        [
          {
            itemId: existing.inventoryItemId,
            delta: -oldDelta,
            reason: 'edit_reversal',
            txId: existing.id,
          },
          {
            itemId: updatedTx.inventoryItemId,
            delta: newDelta,
            reason: getTxStockReason(updatedTx),
            txId: updatedTx.id,
          },
        ],
        updatedTx.date,
        nowIso,
        deviceId
      );
      if (!stock.ok) {
        return { state, feedback: { ok: false, tone: 'error', message: stock.error } };
      }

      // Sync linked debt payment amount/date/accountId if transaction belongs to a debt
      const nextDebts = existing.debtId
        ? state.debts.map((d) =>
            d.id === existing.debtId
              ? {
                  ...d,
                  updatedAt: nowIso,
                  deviceId,
                  payments: d.payments.map((p) =>
                    p.transactionId === existing.id
                      ? {
                          ...p,
                          amount: updatedTx.amount,
                          date: updatedTx.date,
                          accountId: updatedTx.accountId,
                          updatedAt: nowIso,
                          deviceId,
                        }
                      : p
                  ),
                }
              : d
          )
        : state.debts;

      const nextTransactions = state.transactions.map((t) => (t.id === existing.id ? updatedTx : t));
      return {
        state: {
          ...state,
          transactions: nextTransactions,
          inventory: recomputeInventoryCosts(withCostBaseline(stock.inventory, updatedTx), stock.stockMovements, nextTransactions),
          stockMovements: stock.stockMovements,
          debts: nextDebts,
        },
        feedback: { ok: true, tone: 'success', message: 'Catatan transaksi berhasil diperbarui.' },
      };
    }

    case 'transaction/void': {
      const check = validateVoidTransaction(action.id, state);
      if (!check.ok) {
        return { state, feedback: { ok: false, tone: 'warning', message: check.error } };
      }
      const existing = state.transactions.find((t) => t.id === action.id)!;
      const reason = action.reason.trim() || 'Dibatalkan oleh pemilik';

      // Sync linked debt payment as voided so remaining debt stays accurate!
      const nextDebts = existing.debtId
        ? state.debts.map((d) =>
            d.id === existing.debtId
              ? {
                  ...d,
                  updatedAt: nowIso,
                  deviceId,
                  payments: d.payments.map((p) =>
                    p.transactionId === existing.id
                      ? { ...p, voided: true, voidedAt: nowIso, updatedAt: nowIso, deviceId }
                      : p
                  ),
                }
              : d
          )
        : state.debts;

      const syncedDebt = Boolean(
        existing.debtId &&
          state.debts.some(
            (d) =>
              d.id === existing.debtId &&
              d.payments.some((p) => p.transactionId === existing.id)
          )
      );

      const delta = getStockDeltaForTransaction(existing);
      const stock = applyStockChanges(
        state.inventory,
        state.stockMovements,
        [
          {
            itemId: existing.inventoryItemId,
            delta: -delta,
            reason: 'void_reversal',
            txId: existing.id,
            note: reason,
          },
        ],
        existing.date,
        nowIso,
        deviceId
      );
      if (!stock.ok) {
        return { state, feedback: { ok: false, tone: 'error', message: stock.error } };
      }

      const voidedState: BookkeepingState = {
          ...state,
          transactions: state.transactions.map((t) =>
            t.id === action.id
              ? {
                  ...t,
                  voided: true,
                  voidReason: reason,
                  voidedAt: nowIso,
                  updatedAt: nowIso,
                  deviceId,
                }
              : t
          ),
          inventory: stock.inventory,
          stockMovements: stock.stockMovements,
          debts: nextDebts,
      };
      voidedState.inventory = recomputeInventoryCosts(voidedState.inventory, stock.stockMovements, voidedState.transactions);

      return {
        state: withDebtStock(voidedState),
        feedback: {
          ok: true,
          tone: 'success',
          message: syncedDebt
            ? stock.skippedMissingIds.length > 0
              ? 'Transaksi dibatalkan dan sisa utang/piutang diperbarui. Stok tidak disesuaikan karena master barang lama sudah tidak ada.'
              : 'Transaksi dibatalkan dan sisa utang/piutang terkait otomatis diperbarui.'
            : stock.skippedMissingIds.length > 0
              ? 'Transaksi ditandai batal. Stok tidak disesuaikan karena master barang lama sudah tidak ada.'
              : delta !== 0
                ? 'Transaksi dibatalkan dan jumlah stok terkait otomatis dikembalikan.'
                : 'Transaksi ditandai batal dan tetap tersimpan sebagai arsip koreksi.',
        },
      };
    }

    case 'debt/add': {
      const check = validateDebtInput(action.input, state);
      if (!check.ok) {
        return { state, feedback: { ok: false, tone: 'error', message: check.error } };
      }
      const input = action.input;
      const debtId = generateId('debt');
      const payments: DebtItem['payments'] = [];
      let extraTx: Transaction | null = null;

      if (input.initialPayment && input.initialPayment > 0 && input.initialAccountId) {
        const txId = generateId('tx');
        extraTx = {
          id: txId,
          date: input.createdDate,
          kind: input.direction === 'piutang' ? 'masuk' : 'keluar',
          category:
            input.direction === 'piutang' ? 'DP & Pelunasan' : 'Hutang & Pengeluaran Lain',
          subcategory:
            input.direction === 'piutang' ? 'DP / Uang Muka Pesanan' : 'Bayar Hutang Supplier',
          amount: input.initialPayment,
          accountId: input.initialAccountId,
          counterparty: input.counterparty.trim(),
          reference: input.reference?.trim() || undefined,
          note: `Pembayaran awal: ${input.title.trim()}`,
          debtId,
          createdAt: nowIso,
          updatedAt: nowIso,
          deviceId,
        };
        payments.push({
          id: generateId('pay'),
          date: input.createdDate,
          amount: input.initialPayment,
          accountId: input.initialAccountId,
          transactionId: txId,
          note: 'Pembayaran awal / DP',
          voided: false,
          updatedAt: nowIso,
          deviceId,
        });
      }

      let stockPatch: Pick<BookkeepingState, 'inventory' | 'stockMovements'> | null = null;
      const soldItem = input.inventoryItemId ? state.inventory.find((i) => i.id === input.inventoryItemId) : undefined;
      if (soldItem) {
        const stock = applyStockChanges(
          state.inventory,
          state.stockMovements,
          [
            {
              itemId: soldItem.id,
              delta: -input.quantity!,
              reason: 'sale',
              txId: debtId,
              // Tagihan bertanggal mundur tidak boleh memundurkan tanggal gerak barang.
              skipLastMovedUpdate: input.createdDate < soldItem.lastMovedDate,
            },
          ],
          input.createdDate,
          nowIso,
          deviceId
        );
        if (!stock.ok) {
          return { state, feedback: { ok: false, tone: 'error', message: stock.error } };
        }
        stockPatch = { inventory: stock.inventory, stockMovements: stock.stockMovements };
      }

      const newDebt: DebtItem = {
        ...(soldItem ? { inventoryItemId: soldItem.id, quantity: input.quantity, unitCost: soldItem.costPrice } : {}),
        id: debtId,
        saleType: input.direction === 'piutang' && !soldItem ? input.saleType : undefined,
        direction: input.direction,
        counterparty: input.counterparty.trim(),
        title: input.title.trim(),
        totalAmount: input.totalAmount,
        createdDate: input.createdDate,
        dueDate: input.dueDate,
        reference: input.reference?.trim() || undefined,
        note: input.note?.trim() || undefined,
        payments,
        status: 'aktif',
        updatedAt: nowIso,
        deviceId,
      };

      return {
        state: {
          ...state,
          ...stockPatch,
          debts: [newDebt, ...state.debts],
          transactions: extraTx ? [extraTx, ...state.transactions] : state.transactions,
        },
        feedback: {
          ok: true,
          tone: 'success',
          createdId: debtId,
          message:
            input.direction === 'piutang'
              ? `Piutang ${newDebt.counterparty} berhasil dicatat${extraTx ? ' beserta DP awal' : ''}.`
              : `Tagihan usaha ke ${newDebt.counterparty} berhasil dicatat${extraTx ? ' beserta DP awal' : ''}.`,
        },
      };
    }

    case 'debt/recordPayment': {
      const check = validateDebtPayment(action.input, state);
      if (!check.ok) {
        return { state, feedback: { ok: false, tone: 'error', message: check.error } };
      }
      const input = action.input;
      const debt = state.debts.find((d) => d.id === input.debtId)!;
      const paid = getDebtPaidAmount(debt.payments);
      const remaining = Math.max(0, debt.totalAmount - paid);
      const isFull = input.amount === remaining;
      const txId = generateId('tx');

      const newTx: Transaction = {
        id: txId,
        date: input.date,
        kind: debt.direction === 'piutang' ? 'masuk' : 'keluar',
        category:
          debt.direction === 'piutang' ? 'DP & Pelunasan' : 'Hutang & Pengeluaran Lain',
        subcategory:
          debt.direction === 'piutang' ? 'Pelunasan Piutang Pelanggan' : 'Bayar Hutang Supplier',
        amount: input.amount,
        accountId: input.accountId,
        counterparty: debt.counterparty,
        reference: debt.reference,
        note: `${isFull ? 'Pelunasan' : 'Cicilan'}: ${debt.title}${input.note?.trim() ? ` (${input.note.trim()})` : ''}`,
        debtId: debt.id,
        createdAt: nowIso,
        updatedAt: nowIso,
        deviceId,
      };

      return {
        state: {
          ...state,
          transactions: [newTx, ...state.transactions],
          debts: state.debts.map((d) =>
            d.id === debt.id
              ? {
                  ...d,
                  updatedAt: nowIso,
                  deviceId,
                  payments: [
                    ...d.payments,
                    {
                      id: generateId('pay'),
                      date: input.date,
                      amount: input.amount,
                      accountId: input.accountId,
                      transactionId: txId,
                      note: input.note?.trim() || (isFull ? 'Pelunasan' : 'Cicilan'),
                      voided: false,
                      updatedAt: nowIso,
                      deviceId,
                    },
                  ],
                }
              : d
          ),
        },
        feedback: {
          ok: true,
          tone: 'success',
          createdId: txId,
          message: isFull
            ? `${debt.title} telah lunas dan otomatis tercatat di Riwayat.`
            : `Cicilan ${formatRp(input.amount)} berhasil dicatat dan saldo kas otomatis diperbarui.`,
        },
      };
    }

    case 'debt/correct': {
      const check = validateDebtCorrection(action.id, action.input, state);
      if (!check.ok) {
        return { state, feedback: { ok: false, tone: 'error', message: check.error } };
      }
      const { counterparty, title, totalAmount, dueDate, reference, note } = action.input;
      const patch = {
        counterparty: counterparty.trim(),
        title: title.trim(),
        totalAmount,
        dueDate,
        reference: reference?.trim() || undefined,
        note: note?.trim() || undefined,
        correctedAt: nowIso,
        updatedAt: nowIso,
        deviceId,
      };
      return {
        state: { ...state, debts: state.debts.map((d) => (d.id === action.id ? { ...d, ...patch } : d)) },
        feedback: { ok: true, tone: 'success', message: `Tagihan ${patch.counterparty} berhasil dikoreksi.` },
      };
    }

    case 'debt/cancel': {
      const debt = state.debts.find((d) => d.id === action.id);
      if (!debt) {
        return { state, feedback: { ok: false, tone: 'error', message: 'Catatan utang/piutang tidak ditemukan.' } };
      }
      if (debt.status === 'dibatalkan') {
        return { state, feedback: { ok: false, tone: 'warning', message: 'Tagihan ini sudah dibatalkan.' } };
      }
      if (isMonthLocked(state, debt.createdDate)) {
        return { state, feedback: { ok: false, tone: 'error', message: LOCKED_DEBT } };
      }
      const goodsStayOut = Boolean(debt.inventoryItemId) && debt.payments.some((p) => !p.voided);
      return {
        state: withDebtStock({
          ...state,
          debts: state.debts.map((d) =>
            d.id === action.id
              ? {
                  ...d,
                  status: 'dibatalkan',
                  cancelledAt: nowIso,
                  cancelReason: action.reason?.trim() || 'Dibatalkan / diarsipkan oleh pemilik',
                  updatedAt: nowIso,
                  deviceId,
                }
              : d
          ),
        }),
        feedback: {
          ok: true,
          tone: 'success',
          message: goodsStayOut
            ? 'Piutang diarsipkan. Stok tidak dikembalikan karena sudah ada pembayaran; bila barang kembali, batalkan pembayarannya di Riwayat atau koreksi di menu Stok.'
            : 'Catatan utang/piutang diarsipkan. Riwayat transaksi terkait tetap aman.',
        },
      };
    }

    case 'debt/delete': {
      const debt = state.debts.find((d) => d.id === action.id);
      if (!debt || debt.deletedAt) {
        return { state, feedback: { ok: false, tone: 'error', message: 'Catatan utang/piutang tidak ditemukan.' } };
      }
      if (isMonthLocked(state, debt.createdDate)) {
        return { state, feedback: { ok: false, tone: 'error', message: LOCKED_DEBT } };
      }
      if (hasLinkedTransactionsForDebt(action.id, state)) {
        return {
          state,
          feedback: {
            ok: false,
            tone: 'warning',
            message: 'Tidak dapat dihapus permanen karena sudah memiliki riwayat pembayaran. Gunakan Batalkan / Arsipkan agar jejak transaksi tetap utuh.',
          },
        };
      }
      return {
        state: withDebtStock({
          ...state,
          debts: state.debts.map((d) =>
            d.id === action.id ? { ...d, deletedAt: nowIso, updatedAt: nowIso, deviceId } : d
          ),
        }),
        feedback: { ok: true, tone: 'success', message: 'Catatan utang/piutang telah dihapus.' },
      };
    }

    case 'inventory/add': {
      const check = validateInventoryItem(action.item, true);
      if (!check.ok) {
        return { state, feedback: { ok: false, tone: 'error', message: check.error } };
      }
      if (action.item.stock > 0 && isMonthLocked(state, toDateInputValue())) {
        return { state, feedback: { ok: false, tone: 'error', message: STOCK_LOCKED_MESSAGE } };
      }
      const newItem: InventoryItem = {
        ...action.item,
        id: generateId('inv'),
        name: action.item.name.trim(),
        openingStock: action.item.stock,
        updatedAt: nowIso,
        deviceId,
      };
      return {
        state: { ...state, inventory: [newItem, ...state.inventory] },
        feedback: { ok: true, tone: 'success', createdId: newItem.id, message: `"${newItem.name}" ditambahkan ke daftar stok.` },
      };
    }

    case 'inventory/update': {
      const existing = state.inventory.find((i) => i.id === action.id);
      if (!existing || existing.deletedAt) {
        return { state, feedback: { ok: false, tone: 'error', message: 'Item stok tidak ditemukan.' } };
      }
      const check = validateInventoryItem(action.patch, false);
      if (!check.ok) {
        return { state, feedback: { ok: false, tone: 'error', message: check.error } };
      }
      const { stock: patchedStock, openingStock: _ignoredOpening, ...restPatch } = action.patch;
      let nextMovements = Array.isArray(state.stockMovements) ? state.stockMovements : [];
      const preparedItem: InventoryItem = {
        ...existing,
        ...restPatch,
        openingStock: existing.openingStock ?? existing.stock,
        updatedAt: nowIso,
        deviceId,
      };
      // Modal diketik ulang pemilik: jadi dasar baru; belanja sebelumnya tidak dirata-rata lagi.
      if (action.patch.costPrice !== undefined && action.patch.costPrice !== existing.costPrice) {
        preparedItem.baseCost = action.patch.costPrice;
        preparedItem.costSetAt = nowIso;
      }

      if (patchedStock !== undefined && patchedStock !== existing.stock) {
        if (isMonthLocked(state, toDateInputValue())) {
          return { state, feedback: { ok: false, tone: 'error', message: STOCK_LOCKED_MESSAGE } };
        }
        const delta = patchedStock - existing.stock;
        const applied = applyStockChanges(
          state.inventory.map((i) => (i.id === action.id ? preparedItem : i)),
          nextMovements,
          [
            {
              itemId: action.id,
              delta,
              reason: 'manual_edit',
              note: 'Perubahan jumlah dari form edit stok',
              skipLastMovedUpdate: true,
            },
          ],
          toDateInputValue(),
          nowIso,
          deviceId
        );
        if (!applied.ok) {
          return { state, feedback: { ok: false, tone: 'error', message: applied.error } };
        }
        return {
          state: {
            ...state,
            inventory: applied.inventory,
            stockMovements: applied.stockMovements,
          },
          feedback: { ok: true, tone: 'success', message: 'Data stok berhasil diperbarui.' },
        };
      }

      return {
        state: {
          ...state,
          inventory: state.inventory.map((item) => (item.id === action.id ? preparedItem : item)),
        },
        feedback: { ok: true, tone: 'success', message: 'Data stok berhasil diperbarui.' },
      };
    }

    case 'inventory/adjustStock': {
      const existing = state.inventory.find((i) => i.id === action.id);
      if (!existing || existing.deletedAt) {
        return { state, feedback: { ok: false, tone: 'error', message: 'Item stok tidak ditemukan.' } };
      }
      if (!Number.isFinite(action.delta) || action.delta === 0) {
        return { state, feedback: { ok: false, tone: 'error', message: 'Perubahan stok tidak valid.' } };
      }
      const date = action.date || toDateInputValue();
      const reason = action.reason || 'adjust';
      if (isMonthLocked(state, date)) {
        return { state, feedback: { ok: false, tone: 'error', message: STOCK_LOCKED_MESSAGE } };
      }
      const stock = applyStockChanges(
        state.inventory,
        state.stockMovements,
        [
          {
            itemId: action.id,
            delta: action.delta,
            reason,
            note: action.note,
            skipLastMovedUpdate: reason === 'opname',
          },
        ],
        date,
        nowIso,
        deviceId
      );
      if (!stock.ok) {
        return { state, feedback: { ok: false, tone: 'error', message: stock.error } };
      }
      return {
        state: {
          ...state,
          inventory: stock.inventory,
          stockMovements: stock.stockMovements,
        },
        feedback: {
          ok: true,
          tone: 'success',
          message:
            reason === 'opname'
              ? 'Hasil hitung fisik (opname) tersimpan.'
              : 'Penyesuaian stok tersimpan.',
        },
      };
    }

    case 'inventory/delete': {
      const existing = state.inventory.find((i) => i.id === action.id);
      if (!existing || existing.deletedAt) {
        return { state, feedback: { ok: false, tone: 'error', message: 'Item stok tidak ditemukan.' } };
      }
      if (hasActiveTransactionsForInventory(action.id, state)) {
        return {
          state,
          feedback: {
            ok: false,
            tone: 'warning',
            message:
              'Tidak dapat dihapus karena masih dipakai transaksi atau piutang berbarang. Batalkan yang terkait terlebih dahulu jika benar-benar ingin menghapus item ini.',
          },
        };
      }
      return {
        state: {
          ...state,
          inventory: state.inventory.map((i) =>
            i.id === action.id ? { ...i, deletedAt: nowIso, updatedAt: nowIso, deviceId } : i
          ),
        },
        feedback: { ok: true, tone: 'success', message: 'Item stok telah dihapus dari daftar aktif.' },
      };
    }

    case 'asset/add': {
      const check = validateFixedAsset(action.asset, true);
      if (!check.ok) {
        return { state, feedback: { ok: false, tone: 'error', message: check.error } };
      }
      const newAsset: FixedAsset = {
        ...action.asset,
        id: generateId('ast'),
        name: action.asset.name.trim(),
        updatedAt: nowIso,
        deviceId,
      };
      let transactions = state.transactions;
      if (action.paidFromAccountId) {
        const payment: Omit<Transaction, 'id' | 'createdAt'> = {
          date: newAsset.purchaseDate,
          kind: 'keluar',
          category: 'Operasional Toko',
          subcategory: 'Beli Peralatan',
          amount: newAsset.purchasePrice,
          accountId: action.paidFromAccountId,
          reference: 'PERALATAN',
          note: `Beli peralatan: ${newAsset.name}`,
        };
        const paid = validateTransactionInput(payment, state);
        if (!paid.ok) {
          return { state, feedback: { ok: false, tone: 'error', message: paid.error } };
        }
        transactions = [
          { ...payment, id: generateId('tx'), createdAt: nowIso, updatedAt: nowIso, deviceId },
          ...transactions,
        ];
      }
      return {
        state: { ...state, transactions, fixedAssets: [newAsset, ...state.fixedAssets] },
        feedback: {
          ok: true,
          tone: 'success',
          createdId: newAsset.id,
          message: action.paidFromAccountId
            ? `Peralatan "${newAsset.name}" dicatat, uang keluar ${formatRp(newAsset.purchasePrice)}.`
            : `Peralatan "${newAsset.name}" berhasil dicatat.`,
        },
      };
    }

    case 'asset/update': {
      const check = validateFixedAsset(action.patch, false);
      if (!check.ok) {
        return { state, feedback: { ok: false, tone: 'error', message: check.error } };
      }
      return {
        state: {
          ...state,
          fixedAssets: state.fixedAssets.map((a) =>
            a.id === action.id ? { ...a, ...action.patch, updatedAt: nowIso, deviceId } : a
          ),
        },
        feedback: { ok: true, tone: 'success', message: 'Data peralatan diperbarui.' },
      };
    }

    case 'asset/delete':
      return {
        state: {
          ...state,
          fixedAssets: state.fixedAssets.map((a) =>
            a.id === action.id ? { ...a, deletedAt: nowIso, updatedAt: nowIso, deviceId } : a
          ),
        },
        feedback: { ok: true, tone: 'success', message: 'Peralatan dihapus dari daftar aktif.' },
      };

    case 'account/add': {
      const check = validateAccount(action.account, true);
      if (!check.ok) {
        return { state, feedback: { ok: false, tone: 'error', message: check.error } };
      }
      if (
        (action.account.openingBalance ?? 0) !== 0 &&
        state.closedMonths.some(isMonthClosedEntry)
      ) {
        return { state, feedback: { ok: false, tone: 'error', message: LOCKED_OPENING } };
      }
      const newAccount: Account = {
        ...action.account,
        id: generateId('acc'),
        name: action.account.name.trim(),
        updatedAt: nowIso,
        deviceId,
      };
      return {
        state: { ...state, accounts: [...state.accounts, newAccount] },
        feedback: { ok: true, tone: 'success', createdId: newAccount.id, message: `Akun "${newAccount.name}" berhasil ditambahkan.` },
      };
    }

    case 'account/update': {
      const check = validateAccount(action.patch, false);
      if (!check.ok) {
        return { state, feedback: { ok: false, tone: 'error', message: check.error } };
      }
      if (
        action.patch.openingBalance !== undefined &&
        action.patch.openingBalance !== state.accounts.find((a) => a.id === action.id)?.openingBalance &&
        state.closedMonths.some(isMonthClosedEntry)
      ) {
        return { state, feedback: { ok: false, tone: 'error', message: LOCKED_OPENING } };
      }
      return {
        state: {
          ...state,
          accounts: state.accounts.map((a) =>
            a.id === action.id ? { ...a, ...action.patch, updatedAt: nowIso, deviceId } : a
          ),
        },
        feedback: { ok: true, tone: 'success', message: 'Informasi akun berhasil diperbarui.' },
      };
    }

    case 'reconciliation/record': {
      const recordedBalance = getAccountBalance(state, action.input.accountId);
      const check = validateReconciliation(action.input, state, recordedBalance);
      if (!check.ok) {
        return { state, feedback: { ok: false, tone: 'warning', message: check.error } };
      }
      const { accountId, actualBalance, date, reason, createAdjustmentTx } = action.input;
      const difference = actualBalance - recordedBalance;
      let adjustmentTx: Transaction | null = null;

      if (difference !== 0 && createAdjustmentTx) {
        adjustmentTx = {
          id: generateId('tx'),
          date,
          kind: difference > 0 ? 'masuk' : 'keluar',
          category: difference > 0 ? 'Pendapatan Usaha Lain' : 'Hutang & Pengeluaran Lain',
          subcategory: 'Lainnya',
          amount: Math.abs(difference),
          accountId,
          counterparty: 'Penyesuaian Cek Saldo',
          reference: 'REKONSILIASI',
          source: 'cek_saldo',
          note: `Koreksi saldo nyata: ${reason.trim() || 'Penyesuaian fisik'}`,
          createdAt: nowIso,
          updatedAt: nowIso,
          deviceId,
        };
      }

      const log: ReconciliationLog = {
        id: generateId('rec'),
        date,
        accountId,
        recordedBalance,
        actualBalance,
        difference,
        reason: reason.trim() || (difference === 0 ? 'Saldo sudah cocok' : 'Penyesuaian fisik'),
        adjustmentTxId: adjustmentTx?.id,
        deviceId,
        createdAt: nowIso,
      };

      return {
        state: {
          ...state,
          reconciliations: [log, ...state.reconciliations],
          transactions: adjustmentTx ? [adjustmentTx, ...state.transactions] : state.transactions,
        },
        feedback: {
          ok: true,
          tone: 'success',
          message:
            difference === 0
              ? 'Saldo cocok! Pemeriksaan tersimpan di riwayat verifikasi.'
              : adjustmentTx
                ? `Selisih ${formatRp(Math.abs(difference))} sudah disesuaikan dengan catatan.`
                : 'Pemeriksaan saldo dan selisih berhasil dicatat.',
        },
      };
    }

    case 'month/toggleClosure': {
      const existing = state.closedMonths.find((m) => m.monthKey === action.monthKey);
      const isCurrentlyClosed = Boolean(existing && isMonthClosedEntry(existing));
      const nextStatus: 'closed' | 'open' = isCurrentlyClosed ? 'open' : 'closed';
      return {
        state: {
          ...state,
          closedMonths: existing
            ? state.closedMonths.map((m) =>
                m.monthKey === action.monthKey
                  ? {
                      ...m,
                      closedAt: nextStatus === 'closed' ? action.closedAt || toDateInputValue() : m.closedAt,
                      note:
                        action.note?.trim() ||
                        (nextStatus === 'closed' ? 'Sudah diverifikasi' : m.note),
                      status: nextStatus,
                      updatedAt: nowIso,
                      deviceId,
                    }
                  : m
              )
            : [
                {
                  monthKey: action.monthKey,
                  closedAt: action.closedAt || toDateInputValue(),
                  note: action.note?.trim() || 'Sudah diverifikasi',
                  status: 'closed',
                  updatedAt: nowIso,
                  deviceId,
                },
                ...state.closedMonths,
              ],
        },
        feedback: {
          ok: true,
          tone: 'success',
          message: isCurrentlyClosed
            ? `Kunci bulan ${action.monthKey} dibuka kembali untuk koreksi.`
            : `Bulan ${action.monthKey} berhasil dikunci & ditandai Terverifikasi.`,
        },
      };
    }
    case 'contact/add': {
      const check = validateContact(action.contact, true);
      if (!check.ok) {
        return { state, feedback: { ok: false, tone: 'error', message: check.error } };
      }
      const newContact: Contact = {
        ...action.contact,
        id: generateId('cnt'),
        name: action.contact.name.trim(),
        phone: action.contact.phone?.trim() || undefined,
        note: action.contact.note?.trim() || undefined,
        updatedAt: nowIso,
        deviceId,
      };
      return {
        state: { ...state, contacts: [newContact, ...state.contacts] },
        feedback: {
          ok: true,
          tone: 'success',
          createdId: newContact.id,
          message: `Kontak "${newContact.name}" ditambahkan.`,
        },
      };
    }

    case 'contact/update': {
      const check = validateContact(action.patch, false);
      if (!check.ok) {
        return { state, feedback: { ok: false, tone: 'error', message: check.error } };
      }
      return {
        state: {
          ...state,
          contacts: state.contacts.map((c) =>
            c.id === action.id
              ? {
                  ...c,
                  ...action.patch,
                  name: action.patch.name !== undefined ? action.patch.name.trim() : c.name,
                  phone:
                    action.patch.phone !== undefined
                      ? action.patch.phone.trim() || undefined
                      : c.phone,
                  note:
                    action.patch.note !== undefined
                      ? action.patch.note.trim() || undefined
                      : c.note,
                  updatedAt: nowIso,
                  deviceId,
                }
              : c
          ),
        },
        feedback: { ok: true, tone: 'success', message: 'Data kontak diperbarui.' },
      };
    }

    case 'contact/delete':
      return {
        state: {
          ...state,
          contacts: state.contacts.map((c) =>
            c.id === action.id ? { ...c, deletedAt: nowIso, updatedAt: nowIso, deviceId } : c
          ),
        },
        feedback: { ok: true, tone: 'success', message: 'Kontak dihapus dari daftar aktif.' },
      };
  }
}

export function bookkeepingStoreReducer(state: StoreState, action: BookkeepingAction): StoreState {
  const result = applyBookkeepingAction(state.data, action);
  return {
    data: result.state,
    lastFeedback: result.feedback,
  };
}
