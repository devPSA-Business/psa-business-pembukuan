import {
  Account,
  BookkeepingState,
  Contact,
  DebtItem,
  FixedAsset,
  InventoryItem,
  ReconciliationLog,
  Transaction,
} from '../../types/bookkeeping';
import { formatRp, generateId, getDebtPaidAmount, toDateInputValue } from '../../utils/format';
import { getAccountBalance } from '../../utils/analytics';
import {
  AddDebtInput,
  ReconcileAccountInput,
  RecordDebtPaymentInput,
  hasLinkedTransactionsForDebt,
  validateAccount,
  validateContact,
  validateDebtInput,
  validateDebtPayment,
  validateFixedAsset,
  validateInventoryItem,
  validateReconciliation,
  validateTransactionInput,
  validateVoidTransaction,
} from './validators';

function isStockIncreaseCategory(tx: Pick<Transaction, 'kind' | 'category' | 'isReturn'>): boolean {
  if (tx.kind !== 'keluar') return false;
  if (tx.isReturn || tx.category === 'Retur & Refund Pelanggan') return true;
  return (
    tx.category === 'Belanja Stok Barang' ||
    tx.category === 'Bahan Perawatan & Kemasan' ||
    tx.category === 'Beli Barang Dagangan (Stok)' ||
    tx.category === 'Bahan Perawatan & Sepuh' ||
    tx.category === 'Kemasan, Kotak & Display'
  );
}

export function getStockDeltaForTransaction(
  tx: Pick<Transaction, 'kind' | 'category' | 'isReturn' | 'inventoryItemId' | 'quantity'>
): number {
  if (!tx.inventoryItemId || !tx.quantity || tx.quantity <= 0) return 0;
  if (tx.kind === 'masuk') return -tx.quantity;
  if (isStockIncreaseCategory(tx)) return tx.quantity;
  return 0;
}

/**
 * Menerapkan perubahan stok secara bersih (neto per barang). Ditolak bila stok akan menjadi minus,
 * karena stok yang dipangkas ke 0 akan "bertambah sendiri" saat transaksinya dibatalkan.
 */
function applyStockChanges(
  inventory: InventoryItem[],
  changes: [itemId: string | undefined, delta: number][],
  date: string
): { ok: true; inventory: InventoryItem[] } | { ok: false; error: string } {
  const net = new Map<string, number>();
  for (const [itemId, delta] of changes) {
    if (itemId && delta !== 0) net.set(itemId, (net.get(itemId) ?? 0) + delta);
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
  return {
    ok: true,
    inventory: inventory.map((item) =>
      net.has(item.id)
        ? { ...item, stock: item.stock + (net.get(item.id) ?? 0), lastMovedDate: date }
        : item
    ),
  };
}

export type BookkeepingAction =
  | { type: 'state/replace'; state: BookkeepingState }
  | { type: 'business/rename'; name: string }
  | { type: 'transaction/add'; input: Omit<Transaction, 'id' | 'createdAt'> }
  | { type: 'transaction/update'; id: string; patch: Partial<Omit<Transaction, 'id' | 'createdAt'>> }
  | { type: 'transaction/void'; id: string; reason: string }
  | { type: 'debt/add'; input: AddDebtInput }
  | { type: 'debt/recordPayment'; input: RecordDebtPaymentInput }
  | { type: 'debt/cancel'; id: string; reason?: string }
  | { type: 'debt/delete'; id: string }
  | { type: 'inventory/add'; item: Omit<InventoryItem, 'id'> }
  | { type: 'inventory/update'; id: string; patch: Partial<Omit<InventoryItem, 'id'>> }
  | { type: 'inventory/adjustStock'; id: string; delta: number; date?: string }
  | { type: 'inventory/delete'; id: string }
  | { type: 'asset/add'; asset: Omit<FixedAsset, 'id'> }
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
  ok: boolean;
  tone: 'success' | 'warning' | 'error';
  message?: string;
  createdId?: string;
}

export interface StoreState {
  data: BookkeepingState;
  lastFeedback: ActionFeedback | null;
}

export function applyBookkeepingAction(
  state: BookkeepingState,
  action: BookkeepingAction
): { state: BookkeepingState; feedback: ActionFeedback } {
  const nowIso = new Date().toISOString();

  switch (action.type) {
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
      };
      const delta = getStockDeltaForTransaction(newTx);
      const stock = applyStockChanges(state.inventory, [[newTx.inventoryItemId, delta]], newTx.date);
      if (!stock.ok) {
        return { state, feedback: { ok: false, tone: 'error', message: stock.error } };
      }
      return {
        state: { ...state, transactions: [newTx, ...state.transactions], inventory: stock.inventory },
        feedback: { ok: true, tone: 'success', createdId: newTx.id },
      };
    }

    case 'transaction/update': {
      const existing = state.transactions.find((t) => t.id === action.id);
      if (!existing) {
        return { state, feedback: { ok: false, tone: 'error', message: 'Transaksi tidak ditemukan.' } };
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

      const updatedTx: Transaction = {
        ...existing,
        ...merged,
        category: merged.category.trim(),
        subcategory: merged.subcategory?.trim() || undefined,
        counterparty: merged.counterparty?.trim() || undefined,
        reference: merged.reference?.trim() || undefined,
        note: merged.note?.trim() || undefined,
        inventoryItemId: linkedItem ? linkedItem.id : undefined,
        quantity: linkedItem && merged.quantity ? merged.quantity : undefined,
        unitCost: linkedItem ? merged.unitCost ?? linkedItem.costPrice : undefined,
      };

      // Revert old stock impact and apply updated stock impact cleanly
      const oldDelta = getStockDeltaForTransaction(existing);
      const newDelta = getStockDeltaForTransaction(updatedTx);
      const stock = applyStockChanges(
        state.inventory,
        [
          [existing.inventoryItemId, -oldDelta],
          [updatedTx.inventoryItemId, newDelta],
        ],
        updatedTx.date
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
                  payments: d.payments.map((p) =>
                    p.transactionId === existing.id
                      ? {
                          ...p,
                          amount: updatedTx.amount,
                          date: updatedTx.date,
                          accountId: updatedTx.accountId,
                        }
                      : p
                  ),
                }
              : d
          )
        : state.debts;

      return {
        state: {
          ...state,
          transactions: state.transactions.map((t) => (t.id === existing.id ? updatedTx : t)),
          inventory: stock.inventory,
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
                  payments: d.payments.map((p) =>
                    p.transactionId === existing.id
                      ? { ...p, voided: true, voidedAt: nowIso }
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
        [[existing.inventoryItemId, -delta]],
        existing.date
      );
      if (!stock.ok) {
        return { state, feedback: { ok: false, tone: 'error', message: stock.error } };
      }

      return {
        state: {
          ...state,
          transactions: state.transactions.map((t) =>
            t.id === action.id
              ? { ...t, voided: true, voidReason: reason, voidedAt: nowIso }
              : t
          ),
          inventory: stock.inventory,
          debts: nextDebts,
        },
        feedback: {
          ok: true,
          tone: 'success',
          message: syncedDebt
            ? 'Transaksi dibatalkan dan sisa hutang/piutang terkait otomatis diperbarui.'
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
        };
        payments.push({
          id: generateId('pay'),
          date: input.createdDate,
          amount: input.initialPayment,
          accountId: input.initialAccountId,
          transactionId: txId,
          note: 'Pembayaran awal / DP',
          voided: false,
        });
      }

      const newDebt: DebtItem = {
        id: debtId,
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
      };

      return {
        state: {
          ...state,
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
      };

      return {
        state: {
          ...state,
          transactions: [newTx, ...state.transactions],
          debts: state.debts.map((d) =>
            d.id === debt.id
              ? {
                  ...d,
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

    case 'debt/cancel': {
      const debt = state.debts.find((d) => d.id === action.id);
      if (!debt) {
        return { state, feedback: { ok: false, tone: 'error', message: 'Catatan hutang/piutang tidak ditemukan.' } };
      }
      return {
        state: {
          ...state,
          debts: state.debts.map((d) =>
            d.id === action.id
              ? {
                  ...d,
                  status: 'dibatalkan',
                  cancelledAt: nowIso,
                  cancelReason: action.reason?.trim() || 'Dibatalkan / diarsipkan oleh pemilik',
                }
              : d
          ),
        },
        feedback: {
          ok: true,
          tone: 'success',
          message: 'Catatan hutang/piutang diarsipkan. Riwayat transaksi terkait tetap aman.',
        },
      };
    }

    case 'debt/delete': {
      const debt = state.debts.find((d) => d.id === action.id);
      if (!debt) {
        return { state, feedback: { ok: false, tone: 'error', message: 'Catatan hutang/piutang tidak ditemukan.' } };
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
        state: {
          ...state,
          debts: state.debts.filter((d) => d.id !== action.id),
        },
        feedback: { ok: true, tone: 'success', message: 'Catatan hutang/piutang telah dihapus.' },
      };
    }

    case 'inventory/add': {
      const check = validateInventoryItem(action.item, true);
      if (!check.ok) {
        return { state, feedback: { ok: false, tone: 'error', message: check.error } };
      }
      const newItem: InventoryItem = { ...action.item, id: generateId('inv'), name: action.item.name.trim() };
      return {
        state: { ...state, inventory: [newItem, ...state.inventory] },
        feedback: { ok: true, tone: 'success', createdId: newItem.id, message: `"${newItem.name}" ditambahkan ke daftar stok.` },
      };
    }

    case 'inventory/update': {
      const check = validateInventoryItem(action.patch, false);
      if (!check.ok) {
        return { state, feedback: { ok: false, tone: 'error', message: check.error } };
      }
      return {
        state: {
          ...state,
          inventory: state.inventory.map((item) =>
            item.id === action.id ? { ...item, ...action.patch } : item
          ),
        },
        feedback: { ok: true, tone: 'success', message: 'Data stok berhasil diperbarui.' },
      };
    }

    case 'inventory/adjustStock': {
      if (!Number.isFinite(action.delta)) {
        return { state, feedback: { ok: false, tone: 'error', message: 'Perubahan stok tidak valid.' } };
      }
      const date = action.date || toDateInputValue();
      return {
        state: {
          ...state,
          inventory: state.inventory.map((item) =>
            item.id === action.id
              ? { ...item, stock: Math.max(0, item.stock + action.delta), lastMovedDate: date }
              : item
          ),
        },
        feedback: { ok: true, tone: 'success' },
      };
    }

    case 'inventory/delete':
      return {
        state: {
          ...state,
          inventory: state.inventory.filter((i) => i.id !== action.id),
        },
        feedback: { ok: true, tone: 'success', message: 'Item stok telah dihapus.' },
      };

    case 'asset/add': {
      const check = validateFixedAsset(action.asset, true);
      if (!check.ok) {
        return { state, feedback: { ok: false, tone: 'error', message: check.error } };
      }
      const newAsset: FixedAsset = { ...action.asset, id: generateId('ast'), name: action.asset.name.trim() };
      return {
        state: { ...state, fixedAssets: [newAsset, ...state.fixedAssets] },
        feedback: { ok: true, tone: 'success', createdId: newAsset.id, message: `Peralatan "${newAsset.name}" berhasil dicatat.` },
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
            a.id === action.id ? { ...a, ...action.patch } : a
          ),
        },
        feedback: { ok: true, tone: 'success', message: 'Data peralatan diperbarui.' },
      };
    }

    case 'asset/delete':
      return {
        state: {
          ...state,
          fixedAssets: state.fixedAssets.filter((a) => a.id !== action.id),
        },
        feedback: { ok: true, tone: 'success', message: 'Peralatan dihapus dari daftar.' },
      };

    case 'account/add': {
      const check = validateAccount(action.account, true);
      if (!check.ok) {
        return { state, feedback: { ok: false, tone: 'error', message: check.error } };
      }
      const newAccount: Account = { ...action.account, id: generateId('acc'), name: action.account.name.trim() };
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
      return {
        state: {
          ...state,
          accounts: state.accounts.map((a) =>
            a.id === action.id ? { ...a, ...action.patch } : a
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
          note: `Koreksi saldo nyata: ${reason.trim() || 'Penyesuaian fisik'}`,
          createdAt: nowIso,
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
      const exists = state.closedMonths.some((m) => m.monthKey === action.monthKey);
      return {
        state: {
          ...state,
          closedMonths: exists
            ? state.closedMonths.filter((m) => m.monthKey !== action.monthKey)
            : [
                {
                  monthKey: action.monthKey,
                  closedAt: action.closedAt || toDateInputValue(),
                  note: action.note?.trim() || 'Sudah diverifikasi',
                },
                ...state.closedMonths,
              ],
        },
        feedback: {
          ok: true,
          tone: 'success',
          message: exists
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
          contacts: state.contacts.filter((c) => c.id !== action.id),
        },
        feedback: { ok: true, tone: 'success', message: 'Kontak dihapus dari daftar.' },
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
