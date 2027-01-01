import {
  Account,
  DebtItem, BookkeepingState,
  Contact,
  DebtDirection,
  FixedAsset,
  InventoryItem,
  Transaction,
} from '../../types/bookkeeping';
import { getDebtPaidAmount, isActiveRecord, isDebtActive, isMonthClosedEntry, monthKeyOf } from '../../utils/format';
import { isValidCalendarDate } from './migrations';
import { formatDateID, toDateInputValue } from '../../utils/format';
import { MAX_TRANSACTION_AMOUNT } from './constants';

export type ValidationResult = { ok: true } | { ok: false; error: string };

const isSafeRupiah = (value: number): boolean => Number.isSafeInteger(value);

const EARLIEST_ENTRY_DATE = '2000-01-01';

/** Tanggal kejadian yang sudah terjadi: tolak salah ketik tahun. Jatuh tempo tidak memakai ini. */
export function entryDateRangeError(date: string): string | null {
  if (date > toDateInputValue()) return 'Tanggal tidak boleh di masa depan. Periksa tanggal isian dan jam HP.';
  if (date < EARLIEST_ENTRY_DATE) return 'Tanggal terlalu lampau. Periksa tahunnya.';
  return null;
}

export function isMonthLocked(state: BookkeepingState, dateStr: string): boolean {
  const mk = monthKeyOf(dateStr);
  return state.closedMonths.some((m) => m.monthKey === mk && isMonthClosedEntry(m));
}

export function paymentBeforeDebtError(date: string, debt: Pick<DebtItem, 'createdDate'>): string | null {
  if (date >= debt.createdDate) return null;
  return `Tanggal pembayaran tidak boleh sebelum tagihan dibuat (${formatDateID(debt.createdDate)}). Pakai tanggal itu atau sesudahnya. Bila tagihannya memang lebih lama dan belum pernah dibayar, hapus lalu catat ulang dengan Tanggal Tagihan yang benar.`;
}

export function validateTransactionInput(
  input: Omit<Transaction, 'id' | 'createdAt'>,
  state: BookkeepingState,
  options?: { editingId?: string }
): ValidationResult {
  if (!isValidCalendarDate(input.date)) {
    return { ok: false, error: 'Tanggal transaksi tidak valid.' };
  }
  const dateRange = entryDateRangeError(input.date);
  if (dateRange) return { ok: false, error: dateRange };
  if (!input.category || !input.category.trim()) {
    return { ok: false, error: 'Kategori transaksi wajib dipilih.' };
  }
  if (!isSafeRupiah(input.amount) || input.amount <= 0) {
    return { ok: false, error: 'Masukkan nominal transaksi berupa rupiah bulat lebih dari Rp 0.' };
  }
  // Batas hanya untuk catatan baru atau nominal yang diubah, agar catatan lama tetap bisa dikoreksi.
  const keepsAmount = state.transactions.some((t) => t.id === options?.editingId && t.amount === input.amount);
  if (input.amount > MAX_TRANSACTION_AMOUNT && !keepsAmount) {
    return { ok: false, error: `Nominal satu transaksi maksimal Rp ${MAX_TRANSACTION_AMOUNT.toLocaleString('id-ID')}.` };
  }
  if (!state.accounts.some((a) => a.id === input.accountId)) {
    return { ok: false, error: 'Akun kas atau rekening tidak ditemukan.' };
  }
  if (input.kind === 'transfer') {
    if (!input.toAccountId) {
      return { ok: false, error: 'Pilih akun tujuan untuk pindah saldo.' };
    }
    if (input.toAccountId === input.accountId) {
      return { ok: false, error: 'Akun tujuan harus berbeda dengan akun asal.' };
    }
    if (!state.accounts.some((a) => a.id === input.toAccountId)) {
      return { ok: false, error: 'Akun tujuan tidak ditemukan.' };
    }
  }
  if (input.inventoryItemId) {
    const existingEditingTx = options?.editingId
      ? state.transactions.find((t) => t.id === options.editingId)
      : undefined;
    if (existingEditingTx?.debtId && state.debts.some((d) => d.id === existingEditingTx.debtId && d.inventoryItemId)) {
      return { ok: false, error: 'Stok barang bon ini sudah dipotong saat piutang dicatat. Jangan hubungkan lagi.' };
    }
    const inv = state.inventory.find((i) => i.id === input.inventoryItemId);
    const keepingSameDeletedRef =
      Boolean(existingEditingTx && existingEditingTx.inventoryItemId === input.inventoryItemId);
    if (!inv ? !keepingSameDeletedRef : !isActiveRecord(inv) && !keepingSameDeletedRef) {
      return { ok: false, error: 'Item stok yang dipilih tidak ditemukan atau sudah dihapus.' };
    }
    if (!input.quantity || !Number.isFinite(input.quantity) || input.quantity <= 0) {
      return { ok: false, error: 'Jumlah unit harus lebih dari 0 saat terhubung ke stok.' };
    }
    if (input.unitCost !== undefined && (!isSafeRupiah(input.unitCost) || input.unitCost < 0)) {
      return { ok: false, error: 'Harga modal satuan harus rupiah bulat dan tidak boleh negatif.' };
    }
  }
  if (isMonthLocked(state, input.date)) {
    return {
      ok: false,
      error: 'Bulan pada tanggal ini sudah dikunci. Buka kunci di menu Laporan jika perlu koreksi.',
    };
  }

  if (options?.editingId) {
    const existing = state.transactions.find((t) => t.id === options.editingId);
    if (!existing) {
      return { ok: false, error: 'Transaksi tidak ditemukan.' };
    }
    if (existing.voided) {
      return { ok: false, error: 'Transaksi yang sudah dibatalkan tidak dapat diubah.' };
    }
    if (isMonthLocked(state, existing.date)) {
      return {
        ok: false,
        error: 'Bulan transaksi asli sudah dikunci/terverifikasi. Buka kunci di menu Laporan terlebih dahulu.',
      };
    }
    if (existing.debtId) {
      if (input.kind !== existing.kind) {
        return {
          ok: false,
          error: 'Jenis transaksi yang terhubung dengan utang/piutang tidak dapat diubah.',
        };
      }
      const debt = state.debts.find((d) => d.id === existing.debtId);
      if (debt) {
        // Hanya saat tanggal diubah, agar catatan lama yang terlanjur lebih awal tetap bisa dikoreksi.
        const early = input.date !== existing.date ? paymentBeforeDebtError(input.date, debt) : null;
        if (early) return { ok: false, error: early };
        const otherPaid = debt.payments.reduce(
          (sum, p) => (p.voided || p.transactionId === existing.id ? sum : sum + p.amount),
          0
        );
        if (otherPaid + input.amount > debt.totalAmount) {
          return {
            ok: false,
            error: `Nominal melebihi sisa tagihan utang/piutang terkait (maks. Rp\u00A0${(debt.totalAmount - otherPaid).toLocaleString('id-ID')}).`,
          };
        }
      }
    }
  }

  return { ok: true };
}

export function validateVoidTransaction(txId: string, state: BookkeepingState): ValidationResult {
  const existing = state.transactions.find((t) => t.id === txId);
  if (!existing) {
    return { ok: false, error: 'Transaksi tidak ditemukan.' };
  }
  if (existing.voided) {
    return { ok: false, error: 'Transaksi ini sudah dibatalkan sebelumnya.' };
  }
  if (isMonthLocked(state, existing.date)) {
    return {
      ok: false,
      error: 'Bulan ini sudah terverifikasi. Buka kunci di menu Laporan terlebih dahulu.',
    };
  }
  return { ok: true };
}

export interface AddDebtInput {
  direction: DebtDirection;
  counterparty: string;
  title: string;
  totalAmount: number;
  dueDate: string;
  createdDate: string;
  reference?: string;
  note?: string;
  initialPayment?: number;
  initialAccountId?: string;
  /** Hanya piutang: barang yang dibawa pelanggan. */
  inventoryItemId?: string;
  quantity?: number;
}

export function validateDebtInput(input: AddDebtInput, state: BookkeepingState): ValidationResult {
  if (!input.counterparty.trim()) {
    return { ok: false, error: 'Nama pelanggan/supplier wajib diisi.' };
  }
  if (!input.title.trim()) {
    return { ok: false, error: 'Keterangan barang atau jasa wajib diisi.' };
  }
  if (!isSafeRupiah(input.totalAmount) || input.totalAmount <= 0) {
    return { ok: false, error: 'Total tagihan harus berupa rupiah bulat lebih dari Rp 0.' };
  }
  if (!isValidCalendarDate(input.createdDate) || !isValidCalendarDate(input.dueDate)) {
    return { ok: false, error: 'Tanggal pencatatan atau jatuh tempo tidak valid.' };
  }
  const createdRange = entryDateRangeError(input.createdDate);
  if (createdRange) return { ok: false, error: createdRange };
  if (input.inventoryItemId) {
    const item = state.inventory.find((i) => i.id === input.inventoryItemId);
    if (input.direction !== 'piutang' || !item || !isActiveRecord(item)) {
      return { ok: false, error: 'Barang yang dipilih tidak tersedia untuk tagihan ini.' };
    }
    if (!input.quantity || !Number.isInteger(input.quantity) || input.quantity <= 0) {
      return { ok: false, error: 'Jumlah barang harus bilangan bulat lebih dari 0.' };
    }
    if (isMonthLocked(state, input.createdDate)) {
      return { ok: false, error: 'Bulan tanggal ini sudah dikunci. Buka kunci di menu Laporan terlebih dahulu.' };
    }
  }
  if (isMonthLocked(state, input.createdDate)) {
    return { ok: false, error: 'Bulan tanggal ini sudah dikunci. Buka kunci di menu Laporan terlebih dahulu.' };
  }
  if (input.initialPayment !== undefined) {
    if (!isSafeRupiah(input.initialPayment) || input.initialPayment < 0 || input.initialPayment > input.totalAmount) {
      return { ok: false, error: 'DP awal harus rupiah bulat, tidak negatif, dan tidak melebihi total tagihan.' };
    }
    if (input.initialPayment > MAX_TRANSACTION_AMOUNT) {
      return { ok: false, error: `DP awal maksimal Rp ${MAX_TRANSACTION_AMOUNT.toLocaleString('id-ID')} dalam satu transaksi.` };
    }
    if (input.initialPayment > 0) {
      if (!input.initialAccountId || !state.accounts.some((a) => a.id === input.initialAccountId)) {
        return { ok: false, error: 'Pilih akun yang valid untuk DP awal.' };
      }
      if (isMonthLocked(state, input.createdDate)) {
        return {
          ok: false,
          error: 'Bulan tanggal DP awal sudah dikunci. Buka kunci di menu Laporan terlebih dahulu.',
        };
      }
    }
  }
  return { ok: true };
}

export type DebtCorrection = Pick<DebtItem, 'counterparty' | 'title' | 'totalAmount' | 'dueDate' | 'reference' | 'note'>;

export function validateDebtCorrection(id: string, input: DebtCorrection, state: BookkeepingState): ValidationResult {
  const debt = state.debts.find((d) => d.id === id);
  if (!debt || debt.deletedAt) return { ok: false, error: 'Catatan utang/piutang tidak ditemukan.' };
  if (!isDebtActive(debt)) return { ok: false, error: 'Tagihan yang diarsipkan tidak bisa dikoreksi.' };
  if (isMonthLocked(state, debt.createdDate)) {
    return { ok: false, error: 'Tagihan ini dari bulan yang sudah dikunci. Buka kunci di menu Laporan terlebih dahulu.' };
  }
  if (!input.counterparty.trim()) return { ok: false, error: 'Nama pelanggan/supplier wajib diisi.' };
  if (!input.title.trim()) return { ok: false, error: 'Keterangan barang atau jasa wajib diisi.' };
  if (!isSafeRupiah(input.totalAmount) || input.totalAmount <= 0) {
    return { ok: false, error: 'Total tagihan harus berupa rupiah bulat lebih dari Rp 0.' };
  }
  const paid = getDebtPaidAmount(debt.payments);
  if (input.totalAmount < paid) {
    return { ok: false, error: `Total tidak boleh di bawah yang sudah dibayar (Rp ${paid.toLocaleString('id-ID')}).` };
  }
  // Modal piutang barang diakui sebanding pembayaran / total, jadi mengubah total ikut mengubah HPP bulan pembayarannya.
  if (
    input.totalAmount !== debt.totalAmount &&
    debt.inventoryItemId &&
    state.transactions.some((t) => t.debtId === id && !t.voided && isMonthLocked(state, t.date))
  ) {
    return { ok: false, error: 'Ada pembayaran di bulan yang sudah dikunci, jadi total tidak bisa diubah. Buka kunci di menu Laporan terlebih dahulu.' };
  }
  if (!isValidCalendarDate(input.dueDate)) return { ok: false, error: 'Tanggal jatuh tempo tidak valid.' };
  return { ok: true };
}

export interface RecordDebtPaymentInput {
  debtId: string;
  amount: number;
  date: string;
  accountId: string;
  note?: string;
}

export function validateDebtPayment(
  input: RecordDebtPaymentInput,
  state: BookkeepingState
): ValidationResult {
  const debt = state.debts.find((d) => d.id === input.debtId);
  if (!debt) {
    return { ok: false, error: 'Catatan utang/piutang tidak ditemukan.' };
  }
  if (!isDebtActive(debt)) {
    return { ok: false, error: 'Catatan utang/piutang ini sudah dibatalkan/diarsipkan.' };
  }
  if (!isValidCalendarDate(input.date)) {
    return { ok: false, error: 'Tanggal pembayaran tidak valid.' };
  }
  const payRange = entryDateRangeError(input.date);
  if (payRange) return { ok: false, error: payRange };
  const early = paymentBeforeDebtError(input.date, debt);
  if (early) return { ok: false, error: early };
  if (isMonthLocked(state, input.date)) {
    return {
      ok: false,
      error: 'Bulan pada tanggal pembayaran sudah dikunci. Buka kunci di menu Laporan terlebih dahulu.',
    };
  }
  if (!state.accounts.some((a) => a.id === input.accountId)) {
    return { ok: false, error: 'Akun kas atau rekening tidak ditemukan.' };
  }
  const paid = getDebtPaidAmount(debt.payments);
  const remaining = Math.max(0, debt.totalAmount - paid);
  if (!isSafeRupiah(input.amount) || input.amount <= 0) {
    return { ok: false, error: 'Masukkan pembayaran berupa rupiah bulat lebih dari Rp 0.' };
  }
  if (input.amount > MAX_TRANSACTION_AMOUNT) {
    return { ok: false, error: `Nominal satu pembayaran maksimal Rp ${MAX_TRANSACTION_AMOUNT.toLocaleString('id-ID')}.` };
  }
  if (input.amount > remaining) {
    return { ok: false, error: 'Nominal pembayaran melebihi sisa tagihan.' };
  }
  return { ok: true };
}

export function validateInventoryItem(
  input: Partial<Omit<InventoryItem, 'id'>>,
  isCreate: boolean
): ValidationResult {
  if (isCreate && (!input.name || !input.name.trim())) {
    return { ok: false, error: 'Nama barang atau bahan wajib diisi.' };
  }
  if (input.name !== undefined && !input.name.trim()) {
    return { ok: false, error: 'Nama barang atau bahan tidak boleh kosong.' };
  }
  if (input.stock !== undefined && (!Number.isFinite(input.stock) || input.stock < 0)) {
    return { ok: false, error: 'Jumlah stok tidak boleh negatif.' };
  }
  if (input.minStock !== undefined && (!Number.isFinite(input.minStock) || input.minStock < 0)) {
    return { ok: false, error: 'Batas minimum stok tidak boleh negatif.' };
  }
  if (input.costPrice !== undefined && (!isSafeRupiah(input.costPrice) || input.costPrice < 0)) {
    return { ok: false, error: 'Harga modal harus rupiah bulat dan tidak boleh negatif.' };
  }
  if (input.sellPrice !== undefined && (!isSafeRupiah(input.sellPrice) || input.sellPrice < 0)) {
    return { ok: false, error: 'Harga jual harus rupiah bulat dan tidak boleh negatif.' };
  }
  return { ok: true };
}

export function validateFixedAsset(
  input: Partial<Omit<FixedAsset, 'id'>>,
  isCreate: boolean
): ValidationResult {
  if (isCreate && (!input.name || !input.name.trim())) {
    return { ok: false, error: 'Nama peralatan wajib diisi.' };
  }
  if (input.name !== undefined && !input.name.trim()) {
    return { ok: false, error: 'Nama peralatan tidak boleh kosong.' };
  }
  if (input.purchaseDate !== undefined && !isValidCalendarDate(input.purchaseDate)) {
    return { ok: false, error: 'Tanggal beli peralatan tidak valid.' };
  }
  if (input.purchaseDate !== undefined) {
    const dateRange = entryDateRangeError(input.purchaseDate);
    if (dateRange) return { ok: false, error: dateRange };
  }
  if (input.purchasePrice !== undefined && (!isSafeRupiah(input.purchasePrice) || input.purchasePrice < 0)) {
    return { ok: false, error: 'Nilai perolehan harus rupiah bulat dan tidak boleh negatif.' };
  }
  return { ok: true };
}

export function validateAccount(
  input: Partial<Omit<Account, 'id'>>,
  isCreate: boolean
): ValidationResult {
  if (isCreate && (!input.name || !input.name.trim())) {
    return { ok: false, error: 'Nama akun wajib diisi.' };
  }
  if (input.name !== undefined && !input.name.trim()) {
    return { ok: false, error: 'Nama akun tidak boleh kosong.' };
  }
  if (
    input.openingBalance !== undefined &&
    (!isSafeRupiah(input.openingBalance) || input.openingBalance < 0)
  ) {
    return { ok: false, error: 'Saldo awal harus rupiah bulat dan tidak boleh negatif.' };
  }
  return { ok: true };
}

export interface ReconcileAccountInput {
  accountId: string;
  actualBalance: number;
  date: string;
  reason: string;
  createAdjustmentTx: boolean;
}

export function validateReconciliation(
  input: ReconcileAccountInput,
  state: BookkeepingState,
  recordedBalance: number
): ValidationResult {
  if (!state.accounts.some((a) => a.id === input.accountId)) {
    return { ok: false, error: 'Akun yang dipilih tidak ditemukan.' };
  }
  if (!isValidCalendarDate(input.date)) {
    return { ok: false, error: 'Tanggal verifikasi tidak valid.' };
  }
  const checkRange = entryDateRangeError(input.date);
  if (checkRange) return { ok: false, error: checkRange };
  if (!isSafeRupiah(input.actualBalance) || input.actualBalance < 0) {
    return { ok: false, error: 'Saldo nyata harus berupa rupiah bulat yang tidak negatif.' };
  }
  if (!isSafeRupiah(recordedBalance)) {
    return { ok: false, error: 'Saldo tercatat bukan rupiah bulat yang aman.' };
  }
  const diff = input.actualBalance - recordedBalance;
  if (!isSafeRupiah(diff)) {
    return { ok: false, error: 'Selisih saldo terlalu besar untuk dihitung dengan aman.' };
  }
  if (diff !== 0 && input.createAdjustmentTx && Math.abs(diff) > MAX_TRANSACTION_AMOUNT) {
    return { ok: false, error: `Penyesuaian saldo maksimal Rp ${MAX_TRANSACTION_AMOUNT.toLocaleString('id-ID')} dalam satu transaksi.` };
  }
  if (diff !== 0 && input.createAdjustmentTx && isMonthLocked(state, input.date)) {
    return {
      ok: false,
      error: 'Bulan pada tanggal ini sudah dikunci sehingga penyesuaian otomatis tidak dapat dibuat.',
    };
  }
  return { ok: true };
}

export function validateContact(
  input: Partial<Omit<Contact, 'id'>>,
  isCreate: boolean
): ValidationResult {
  if (isCreate && (!input.name || !input.name.trim())) {
    return { ok: false, error: 'Nama pelanggan atau supplier wajib diisi.' };
  }
  if (input.name !== undefined && !input.name.trim()) {
    return { ok: false, error: 'Nama kontak tidak boleh kosong.' };
  }
  if (input.type !== undefined && input.type !== 'pelanggan' && input.type !== 'supplier') {
    return { ok: false, error: 'Jenis kontak tidak valid.' };
  }
  return { ok: true };
}

export function hasLinkedTransactionsForDebt(debtId: string, state: BookkeepingState): boolean {
  const debt = state.debts.find((d) => d.id === debtId);
  if (debt && debt.payments.length > 0) return true;
  return state.transactions.some((t) => t.debtId === debtId);
}

export function hasActiveTransactionsForInventory(itemId: string, state: BookkeepingState): boolean {
  return (
    state.transactions.some((t) => !t.voided && t.inventoryItemId === itemId) ||
    // Bon barang: selama piutangnya berlaku atau sudah dibayar, stoknya bisa berubah lagi.
    state.debts.some(
      (d) =>
        d.inventoryItemId === itemId &&
        !d.deletedAt &&
        (d.status !== 'dibatalkan' || d.payments.some((p) => !p.voided))
    )
  );
}
