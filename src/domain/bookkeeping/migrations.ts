import { isLegacyCashAdjustment } from '../accounting/classify';
import { z } from 'zod';
import {
  BookkeepingState,
  CURRENT_SCHEMA_VERSION,
  PersistedBookkeepingData,
} from '../../types/bookkeeping';

export function isValidCalendarDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function isValidMonthKey(monthKey: string): boolean {
  if (!/^\d{4}-\d{2}$/.test(monthKey)) return false;
  const [, m] = monthKey.split('-').map(Number);
  return m >= 1 && m <= 12;
}

const dateSchema = z.string().refine(isValidCalendarDate, {
  message: 'Format tanggal tidak valid (harus YYYY-MM-DD dan tanggal kalender benar).',
});

const monthKeySchema = z.string().refine(isValidMonthKey, {
  message: 'Format bulan tidak valid (harus YYYY-MM).',
});

const finiteNonNegative = z.number().finite().min(0);
const finitePositive = z.number().finite().positive();
const safeRupiahNonNegative = z.number().int().nonnegative().refine(Number.isSafeInteger);
const safeRupiahPositive = z.number().int().positive().refine(Number.isSafeInteger);
const safeRupiahInteger = z.number().int().refine(Number.isSafeInteger);

const optionalIso = z.string().min(1).optional();

export const accountSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  type: z.enum(['tunai', 'bank', 'ewallet']),
  openingBalance: safeRupiahNonNegative,
  note: z.string().optional(),
  updatedAt: optionalIso,
  deviceId: optionalIso,
});

export const transactionSchema = z
  .object({
    id: z.string().min(1),
    date: dateSchema,
    kind: z.enum(['masuk', 'keluar', 'transfer', 'modal', 'prive']),
    category: z.string().min(1),
    subcategory: z.string().optional(),
    amount: safeRupiahPositive,
    accountId: z.string().min(1),
    toAccountId: z.string().optional(),
    counterparty: z.string().optional(),
    reference: z.string().optional(),
    note: z.string().optional(),
    debtId: z.string().optional(),
    inventoryItemId: z.string().optional(),
    quantity: finitePositive.optional(),
    unitCost: safeRupiahNonNegative.optional(),
    isReturn: z.boolean().optional(),
  affectsCost: z.boolean().optional(),
    voided: z.boolean().optional(),
    voidReason: z.string().optional(),
    voidedAt: z.string().optional(),
    createdAt: z.string().min(1),
    updatedAt: optionalIso,
    deviceId: optionalIso,
    source: z.literal('cek_saldo').optional(),
  })
  .superRefine((tx, ctx) => {
    if (tx.kind === 'transfer') {
      if (!tx.toAccountId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Transaksi pindah akun "${tx.id}" tidak memiliki akun tujuan.`,
          path: ['toAccountId'],
        });
      } else if (tx.toAccountId === tx.accountId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Transaksi pindah akun "${tx.id}" memiliki akun asal dan tujuan yang sama.`,
          path: ['toAccountId'],
        });
      }
    }
  });

export const debtPaymentSchema = z.object({
  id: z.string().min(1),
  date: dateSchema,
  amount: safeRupiahPositive,
  accountId: z.string().min(1),
  transactionId: z.string().optional(),
  note: z.string().optional(),
  voided: z.boolean().optional(),
  voidedAt: z.string().optional(),
  updatedAt: optionalIso,
  deviceId: optionalIso,
});

export const debtItemSchema = z.object({
  id: z.string().min(1),
  direction: z.enum(['piutang', 'hutang']),
  counterparty: z.string().min(1),
  title: z.string().min(1),
  totalAmount: safeRupiahPositive,
  dueDate: dateSchema,
  createdDate: dateSchema,
  reference: z.string().optional(),
  note: z.string().optional(),
  payments: z.array(debtPaymentSchema),
  inventoryItemId: z.string().optional(),
  quantity: finitePositive.optional(),
  unitCost: safeRupiahNonNegative.optional(),
  status: z.enum(['aktif', 'dibatalkan', 'diarsipkan']).optional(),
  cancelledAt: z.string().optional(),
  correctedAt: optionalIso,
  cancelReason: z.string().optional(),
  updatedAt: optionalIso,
  deletedAt: optionalIso,
  deviceId: optionalIso,
  saleType: z.enum(['jasa', 'barang']).optional(),
});

export const inventoryItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  sku: z.string().optional(),
  group: z.enum(['barang_dagangan', 'bahan_perawatan', 'kemasan']),
  stock: z.number().finite(),
  openingStock: finiteNonNegative.optional(),
  unit: z.string().min(1),
  minStock: finiteNonNegative,
  costPrice: safeRupiahNonNegative,
  baseCost: safeRupiahNonNegative.optional(),
  costSetAt: optionalIso,
  sellPrice: safeRupiahNonNegative.optional(),
  lastMovedDate: dateSchema,
  note: z.string().optional(),
  updatedAt: optionalIso,
  deletedAt: optionalIso,
  deviceId: optionalIso,
});

export const stockMovementSchema = z.object({
  id: z.string().min(1),
  itemId: z.string().min(1),
  date: dateSchema,
  delta: z.number().finite().refine((v) => v !== 0, {
    message: 'Perubahan stok (delta) tidak boleh nol.',
  }),
  reason: z.enum([
    'sale',
    'purchase',
    'return',
    'adjust',
    'opname',
    'void_reversal',
    'edit_reversal',
    'manual_edit',
    'merge_fix',
  ]),
  txId: z.string().optional(),
  note: z.string().optional(),
  deviceId: optionalIso,
  createdAt: z.string().min(1),
});

export const fixedAssetSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  category: z.string().min(1),
  purchaseDate: dateSchema,
  purchasePrice: safeRupiahNonNegative,
  condition: z.enum(['Baik', 'Perlu Servis', 'Tidak Aktif']),
  note: z.string().optional(),
  updatedAt: optionalIso,
  deletedAt: optionalIso,
  deviceId: optionalIso,
});

export const reconciliationLogSchema = z.object({
  id: z.string().min(1),
  date: dateSchema,
  accountId: z.string().min(1),
  recordedBalance: safeRupiahInteger,
  actualBalance: safeRupiahNonNegative,
  difference: safeRupiahInteger,
  reason: z.string(),
  adjustmentTxId: z.string().optional(),
  deviceId: optionalIso,
  createdAt: optionalIso,
});

export const monthClosureSchema = z.object({
  monthKey: monthKeySchema,
  closedAt: dateSchema,
  note: z.string().optional(),
  status: z.enum(['closed', 'open']).optional(),
  updatedAt: optionalIso,
  deviceId: optionalIso,
});

export const contactSchema = z.object({
  id: z.string().min(1),
  type: z.enum(['pelanggan', 'supplier']),
  name: z.string().min(1),
  phone: z.string().optional(),
  note: z.string().optional(),
  updatedAt: optionalIso,
  deletedAt: optionalIso,
  deviceId: optionalIso,
});

const rupiah = safeRupiahPositive;

export const serviceOrderSchema = z.object({
  id: z.string().min(1),
  customerName: z.string(),
  phone: z.string().optional(),
  type: z.enum(['sepuh', 'patri', 'reparasi', 'custom']),
  item: z.string().min(1),
  dueDate: dateSchema.optional(),
  estimatedCost: safeRupiahNonNegative.optional(),
  status: z.enum(['diterima', 'dikerjakan', 'selesai', 'diambil']),
  createdDate: dateSchema,
  cancelledAt: optionalIso,
  updatedAt: optionalIso,
  deviceId: optionalIso,
});

export const goldItemSchema = z.object({
  id: z.string().min(1),
  date: dateSchema,
  description: z.string().min(1),
  cost: rupiah,
  accountId: z.string().min(1),
  weightGram: finitePositive.optional(),
  karat: z.string().optional(),
  sellerName: z.string().optional(),
  sellerPhone: z.string().optional(),
  note: z.string().optional(),
  voided: z.boolean().optional(),
  voidedAt: z.string().optional(),
  createdAt: z.string().min(1),
  updatedAt: optionalIso,
  deviceId: optionalIso,
});

export const goldSaleSchema = z.object({
  id: z.string().min(1),
  date: dateSchema,
  itemIds: z.array(z.string().min(1)).min(1),
  amount: rupiah,
  accountId: z.string().min(1),
  note: z.string().optional(),
  voided: z.boolean().optional(),
  voidedAt: z.string().optional(),
  createdAt: z.string().min(1),
  updatedAt: optionalIso,
  deviceId: optionalIso,
});

export const bookkeepingStateSchema = z.object({
  goldItems: z.array(goldItemSchema).default([]),
  goldSales: z.array(goldSaleSchema).default([]),
  serviceOrders: z.array(serviceOrderSchema).default([]),
  businessName: z.string().min(1).default('PSA-Business'),
  accounts: z.array(accountSchema),
  transactions: z.array(transactionSchema),
  debts: z.array(debtItemSchema).default([]),
  inventory: z.array(inventoryItemSchema).default([]),
  stockMovements: z.array(stockMovementSchema).default([]),
  fixedAssets: z.array(fixedAssetSchema).default([]),
  reconciliations: z.array(reconciliationLogSchema).default([]),
  closedMonths: z.array(monthClosureSchema).default([]),
  contacts: z.array(contactSchema).default([]),
  usingSampleData: z.boolean().default(false),
});

function hasDuplicates(ids: string[]): string | null {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) return id;
    seen.add(id);
  }
  return null;
}

function validateReferentialIntegrity(state: BookkeepingState): string | null {
  const dupAcc = hasDuplicates(state.accounts.map((a) => a.id));
  if (dupAcc) return `Ditemukan duplikasi ID akun: "${dupAcc}".`;

  const dupTx = hasDuplicates(state.transactions.map((t) => t.id));
  if (dupTx) return `Ditemukan duplikasi ID transaksi: "${dupTx}".`;

  const dupDebt = hasDuplicates(state.debts.map((d) => d.id));
  if (dupDebt) return `Ditemukan duplikasi ID utang/piutang: "${dupDebt}".`;

  const dupInv = hasDuplicates(state.inventory.map((i) => i.id));
  if (dupInv) return `Ditemukan duplikasi ID stok: "${dupInv}".`;

  const dupMv = hasDuplicates((state.stockMovements || []).map((m) => m.id));
  if (dupMv) return `Ditemukan duplikasi ID mutasi stok: "${dupMv}".`;

  const dupAst = hasDuplicates(state.fixedAssets.map((a) => a.id));
  if (dupAst) return `Ditemukan duplikasi ID peralatan: "${dupAst}".`;

  const dupRec = hasDuplicates(state.reconciliations.map((r) => r.id));
  if (dupRec) return `Ditemukan duplikasi ID rekonsiliasi: "${dupRec}".`;

  const dupCnt = hasDuplicates((state.contacts || []).map((c) => c.id));
  if (dupCnt) return `Ditemukan duplikasi ID kontak: "${dupCnt}".`;

  const dupOrder = hasDuplicates((state.serviceOrders || []).map((o) => o.id));
  if (dupOrder) return `Ditemukan duplikasi ID pesanan: "${dupOrder}".`;

  const dupMonth = hasDuplicates(state.closedMonths.map((m) => m.monthKey));
  if (dupMonth) return `Ditemukan duplikasi kunci bulan tutup buku: "${dupMonth}".`;

  const accountIds = new Set(state.accounts.map((a) => a.id));
  const debtMap = new Map(state.debts.map((d) => [d.id, d]));
  const txMap = new Map(state.transactions.map((t) => [t.id, t]));
  const inventoryIds = new Set(state.inventory.map((i) => i.id));

  for (const tx of state.transactions) {
    if (!accountIds.has(tx.accountId)) {
      return `Transaksi "${tx.id}" merujuk ke akun yang tidak ditemukan ("${tx.accountId}").`;
    }
    if (tx.kind === 'transfer' && tx.toAccountId && !accountIds.has(tx.toAccountId)) {
      return `Transaksi pindah akun "${tx.id}" merujuk ke akun tujuan yang tidak ditemukan ("${tx.toAccountId}").`;
    }
    if (tx.debtId && !debtMap.has(tx.debtId)) {
      return `Transaksi "${tx.id}" merujuk ke utang/piutang yang tidak ditemukan ("${tx.debtId}").`;
    }
  }

  const dupGold = hasDuplicates(state.goldItems.map((i) => i.id));
  if (dupGold) return `Ditemukan duplikasi ID barang emas: "${dupGold}".`;
  const dupSale = hasDuplicates(state.goldSales.map((s) => s.id));
  if (dupSale) return `Ditemukan duplikasi ID penjualan emas: "${dupSale}".`;
  const goldIds = new Set(state.goldItems.map((i) => i.id));
  for (const item of state.goldItems) {
    if (!accountIds.has(item.accountId)) {
      return `Barang emas "${item.description}" merujuk ke akun yang tidak ditemukan.`;
    }
  }
  for (const sale of state.goldSales) {
    if (!accountIds.has(sale.accountId)) return `Penjualan emas "${sale.id}" merujuk ke akun yang tidak ditemukan.`;
    if (sale.itemIds.some((id) => !goldIds.has(id)) || hasDuplicates(sale.itemIds)) {
      return `Penjualan emas "${sale.id}" berisi barang yang tidak valid.`;
    }
  }

  for (const debt of state.debts) {
    const dupPay = hasDuplicates(debt.payments.map((p) => p.id));
    if (dupPay) return `Ditemukan duplikasi ID pembayaran pada "${debt.title}": "${dupPay}".`;
    for (const p of debt.payments) {
      if (!accountIds.has(p.accountId)) {
        return `Pembayaran utang/piutang "${debt.title}" merujuk ke akun tidak valid ("${p.accountId}").`;
      }
      if (p.transactionId) {
        const linkedTx = txMap.get(p.transactionId);
        if (!linkedTx) {
          return `Pembayaran "${p.id}" pada "${debt.title}" merujuk ke transaksi yang tidak ditemukan ("${p.transactionId}").`;
        }
        if (linkedTx.debtId && linkedTx.debtId !== debt.id) {
          return `Pembayaran "${p.id}" pada "${debt.title}" tidak cocok dengan tautan transaksi "${linkedTx.id}".`;
        }
      }
    }
  }

  for (const mv of state.stockMovements || []) {
    if (!inventoryIds.has(mv.itemId)) {
      return `Mutasi stok "${mv.id}" merujuk ke item stok yang tidak ditemukan ("${mv.itemId}").`;
    }
  }

  for (const rec of state.reconciliations) {
    if (!accountIds.has(rec.accountId)) {
      return `Riwayat cek saldo "${rec.id}" merujuk ke akun yang tidak ditemukan ("${rec.accountId}").`;
    }
  }

  return null;
}

export function createBackupEnvelope(state: BookkeepingState): PersistedBookkeepingData {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
    state,
  };
}

export type ParseMigrationResult =
  | {
      ok: true;
      data: PersistedBookkeepingData;
      migratedFrom?: number;
      warnings: string[];
    }
  | {
      ok: false;
      error: string;
    };

function migrateV1ToV2(v1: BookkeepingState): { state: BookkeepingState; warnings: string[] } {
  const warnings: string[] = [];
  const nextDebts = v1.debts.map((debt) => ({
    ...debt,
    status: debt.status ?? 'aktif',
    payments: debt.payments.map((p) => ({
      ...p,
      voided: p.voided ?? false,
    })),
  }));

  warnings.push('Data format lama (v1) berhasil diperbarui otomatis ke format terbaru (v2).');
  return {
    state: {
      ...v1,
      debts: nextDebts,
    },
    warnings,
  };
}

function migrateV2ToV3(v2: BookkeepingState): { state: BookkeepingState; warnings: string[] } {
  return {
    state: {
      ...v2,
      contacts: Array.isArray(v2.contacts) ? v2.contacts : [],
    },
    warnings: ['Data diperbarui otomatis ke format v3 (dukungan kontak, HPP stok & retur).'],
  };
}

/**
 * Migrasi deterministik v3 -> v4:
 * - Menangkap `openingStock` langsung dari `item.stock` v3 (TANPA `randomUUID()`),
 *   sehingga dua HP yang sama-sama melakukan upgrade dari snapshot v3 identik lalu
 *   digabung tidak akan pernah mengalami dobel-hitung stok.
 * - Menginisialisasi `stockMovements` kosong (hanya mencatat mutasi era v4+).
 * - Menandai `closedMonths` lama sebagai `status: 'closed'`.
 */
function migrateV3ToV4(v3: BookkeepingState): { state: BookkeepingState; warnings: string[] } {
  return {
    state: {
      ...v3,
      inventory: v3.inventory.map((item) => ({
        ...item,
        openingStock: item.openingStock ?? item.stock,
      })),
      stockMovements: Array.isArray(v3.stockMovements) ? v3.stockMovements : [],
      closedMonths: v3.closedMonths.map((m) => ({
        ...m,
        status: m.status ?? 'closed',
      })),
    },
    warnings: [
      'Data diperbarui otomatis ke format v4 (dukungan Gabungkan Cadangan lintas perangkat & jejak mutasi stok).',
    ],
  };
}

/** v7: tandai penyesuaian cek saldo lama, dari penanda v6 atau riwayat cek saldo. */
function markCashAdjustments(state: BookkeepingState): BookkeepingState {
  const logged = new Set(state.reconciliations.map((r) => r.adjustmentTxId));
  return {
    ...state,
    transactions: state.transactions.map((t) =>
      logged.has(t.id) || isLegacyCashAdjustment(t)
        ? { ...t, source: 'cek_saldo' as const }
        : t
    ),
  };
}

export function parseAndMigrateBookkeepingData(raw: unknown): ParseMigrationResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ok: false,
      error: 'Struktur file cadangan tidak valid (harus berupa objek JSON).',
    };
  }

  const record = raw as Record<string, unknown>;
  const isEnvelope = 'schemaVersion' in record && 'state' in record;

  let detectedVersion = 1;
  let candidateState: unknown = raw;
  let savedAt = new Date().toISOString();

  if (isEnvelope) {
    if (typeof record.schemaVersion !== 'number' || !Number.isInteger(record.schemaVersion)) {
      return {
        ok: false,
        error: 'Versi skema pada file cadangan tidak valid.',
      };
    }
    detectedVersion = record.schemaVersion;
    if (detectedVersion > CURRENT_SCHEMA_VERSION) {
      return {
        ok: false,
        error: `File cadangan dibuat dengan versi lebih baru (v${detectedVersion}). Aplikasi ini mendukung hingga v${CURRENT_SCHEMA_VERSION}.`,
      };
    }
    if (detectedVersion < 1) {
      return {
        ok: false,
        error: `Versi skema v${detectedVersion} tidak dikenali.`,
      };
    }
    candidateState = record.state;
    if (typeof record.savedAt === 'string' && record.savedAt.length > 0) {
      savedAt = record.savedAt;
    }
  } else {
    // Legacy v1 raw state must at least have accounts and transactions arrays
    if (!Array.isArray(record.accounts) || !Array.isArray(record.transactions)) {
      return {
        ok: false,
        error: 'Format file cadangan tidak sesuai (data akun atau transaksi tidak ditemukan).',
      };
    }
  }

  const parsed = bookkeepingStateSchema.safeParse(candidateState);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    const pathLabel = firstIssue?.path?.length ? firstIssue.path.join('.') : 'data';
    return {
      ok: false,
      error: `Data pada bagian "${pathLabel}" tidak valid: ${firstIssue?.message || 'periksa kembali isi file cadangan.'}`,
    };
  }

  let validatedState = parsed.data as BookkeepingState;

  const refError = validateReferentialIntegrity(validatedState);
  if (refError) {
    return {
      ok: false,
      error: refError,
    };
  }

  const warnings: string[] = [];
  let migratedFrom: number | undefined;

  if (detectedVersion < CURRENT_SCHEMA_VERSION) {
    migratedFrom = detectedVersion;
    if (detectedVersion < 2) {
      const m2 = migrateV1ToV2(validatedState);
      validatedState = m2.state;
      warnings.push(...m2.warnings);
    }
    if (detectedVersion < 3) {
      const m3 = migrateV2ToV3(validatedState);
      validatedState = m3.state;
      warnings.push(...m3.warnings);
    }
    if (detectedVersion < 4) {
      const m4 = migrateV3ToV4(validatedState);
      validatedState = m4.state;
      warnings.push(...m4.warnings);
    }
    // v4 -> v5: hanya menambah daftar emas kosong (sudah diisi default skema).
    if (detectedVersion < 5) {
      warnings.push('Data diperbarui otomatis ke format v5 (Buyback Emas).');
    }
    // v5 -> v6: hanya kolom opsional baru; angka lama tidak diubah.
    if (detectedVersion < 6) {
      warnings.push('Data diperbarui otomatis ke format v6 (modal rata-rata & penjualan bon).');
    }
    if (detectedVersion < 7) {
      validatedState = markCashAdjustments(validatedState);
      warnings.push('Data diperbarui otomatis ke format v7 (pesanan jasa, jenis tagihan, penanda cek saldo).');
    }
  }

  return {
    ok: true,
    data: {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      savedAt,
      state: validatedState,
    },
    migratedFrom,
    warnings,
  };
}
