import {
  Account,
  BookkeepingState,
  Contact,
  DebtItem,
  DebtPayment,
  GoldItem,
  GoldSale,
  FixedAsset,
  InventoryItem,
  MonthClosure,
  ReconciliationLog,
  StockMovement,
  Transaction,
} from '../../types/bookkeeping';
import {
  formatDateID,
  formatDateTimeID,
  formatMonthID,
  formatRp,
  getDebtPaidAmount,
  isActiveRecord,
  isDebtActive,
  isMonthClosedEntry,
  monthKeyOf,
} from '../../utils/format';
import { getStockDeltaForTransaction } from './reducer';
import { resolveGold } from './gold';
import { buildStockCorrections, recomputeInventoryStocks } from './stock';
import { recomputeInventoryCosts } from './cost';
import { settleDebtStock } from './debtStock';

const EPOCH_ISO = '1970-01-01T00:00:00.000Z';
const CLOCK_SKEW_MS = 10 * 60 * 1000;

export type MergeWarningCode =
  | 'clock_skew'
  | 'business_name_diff'
  | 'opening_balance_diff'
  | 'opening_stock_diff'
  | 'multi_device_stock'
  | 'negative_stock'
  | 'debt_resurrected'
  | 'debt_overpayment'
  | 'debt_cancel_conflict'
  | 'closed_month_tx'
  | 'reconciliation_affected'
  | 'double_adjustment'
  | 'semantic_duplicate'
  | 'dangling_ref'
  | 'integrity_error'
  | 'tie_conflict'
  | 'stock_corrected'
  | 'blank_book_adopted'
  | 'sample_data'
  | 'gold_conflict';

export interface MergeWarning {
  code: MergeWarningCode;
  severity: 'error' | 'warning' | 'info';
  title: string;
  detail: string;
}

export interface MergePreviewSummary {
  newTransactions: number;
  updatedTransactions: number;
  newPayments: number;
  syncedVoids: number;
  newStockMovements: number;
  newDebts: number;
  updatedDebts: number;
  newInventory: number;
  updatedInventory: number;
  newAssets: number;
  updatedAssets: number;
  newOrders: number;
  updatedOrders: number;
  newContacts: number;
  updatedContacts: number;
  newAccounts: number;
  updatedAccounts: number;
  newReconciliations: number;
  updatedClosedMonths: number;
  newGoldItems: number;
  newGoldSales: number;
}

export interface MergeResult {
  mergedState: BookkeepingState;
  summary: MergePreviewSummary;
  warnings: MergeWarning[];
  hasErrors: boolean;
  hasClockSkew: boolean;
  maxFutureTimestamp: string | null;
}

export interface MergeOptions {
  nowIso?: string;
}

function getTimestamp(
  obj: { updatedAt?: string; createdAt?: string; deletedAt?: string }
): string {
  return obj.updatedAt || obj.deletedAt || obj.createdAt || EPOCH_ISO;
}

function parseMs(iso: string): number {
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? 0 : ms;
}

function normalizeText(value: string | undefined): string {
  return (value || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Teks pembanding yang tidak terpengaruh urutan field. */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))
      : v
  );
}

function byIdAsc<T extends { id: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.id.localeCompare(b.id));
}

function pickLww<T extends { id: string; updatedAt?: string; createdAt?: string; deletedAt?: string }>(
  local: T,
  incoming: T,
  warnings: MergeWarning[],
  label: string
): { winner: T; changed: boolean } {
  const localTs = parseMs(getTimestamp(local));
  const incomingTs = parseMs(getTimestamp(incoming));

  if (incomingTs > localTs) {
    return { winner: incoming, changed: true };
  }
  if (localTs > incomingTs) {
    return { winner: local, changed: false };
  }

  // Tie-breaker deterministik: utamakan lokal; laporkan bila isi berbeda.
  const same = canonical(local) === canonical(incoming);
  if (!same) {
    warnings.push({
      code: 'tie_conflict',
      severity: 'info',
      title: `Waktu ubah identik pada ${label}`,
      detail: `Perubahan dari kedua perangkat memiliki waktu sama persis; versi perangkat ini dipertahankan sementara.`,
    });
  }
  return { winner: local, changed: false };
}

function detectClockSkew(incoming: BookkeepingState, nowIso: string): string | null {
  const nowMs = parseMs(nowIso);
  let maxFutureMs = nowMs + CLOCK_SKEW_MS;
  let maxFutureIso: string | null = null;

  const inspect = (iso?: string) => {
    if (!iso) return;
    const ms = parseMs(iso);
    if (ms > maxFutureMs) {
      maxFutureMs = ms;
      maxFutureIso = iso;
    }
  };

  for (const a of incoming.accounts) inspect(a.updatedAt);
  for (const t of incoming.transactions) {
    inspect(t.createdAt);
    inspect(t.updatedAt);
    inspect(t.voidedAt);
  }
  for (const d of incoming.debts) {
    inspect(d.updatedAt);
    inspect(d.deletedAt);
    inspect(d.cancelledAt);
    for (const p of d.payments) {
      inspect(p.updatedAt);
      inspect(p.voidedAt);
    }
  }
  for (const i of incoming.inventory) {
    inspect(i.updatedAt);
    inspect(i.deletedAt);
  }
  for (const mv of incoming.stockMovements || []) inspect(mv.createdAt);
  for (const a of incoming.fixedAssets) {
    inspect(a.updatedAt);
    inspect(a.deletedAt);
  }
  for (const c of incoming.contacts) {
    inspect(c.updatedAt);
    inspect(c.deletedAt);
  }
  for (const o of incoming.serviceOrders || []) inspect(o.updatedAt);
  for (const r of incoming.reconciliations) inspect(r.createdAt);
  for (const m of incoming.closedMonths) inspect(m.updatedAt);

  for (const g of [...incoming.goldItems, ...incoming.goldSales]) {
    inspect(g.createdAt);
    inspect(g.updatedAt);
    inspect(g.voidedAt);
  }

  return maxFutureIso;
}

function mergeTransactions(
  localTx: Transaction[],
  incomingTx: Transaction[],
  warnings: MergeWarning[],
  summary: MergePreviewSummary
): { merged: Transaction[]; newlyAddedIds: Set<string> } {
  const map = new Map<string, Transaction>();
  const localIds = new Set(localTx.map((t) => t.id));
  const newlyAddedIds = new Set<string>();

  for (const tx of localTx) map.set(tx.id, { ...tx });

  for (const inc of incomingTx) {
    const cur = map.get(inc.id);
    if (!cur) {
      map.set(inc.id, { ...inc });
      newlyAddedIds.add(inc.id);
      summary.newTransactions++;
      continue;
    }

    // Aturan mutlak: status `voided` selalu menang (un-void dilarang di PSA-Business).
    if (inc.voided && !cur.voided) {
      map.set(inc.id, {
        ...cur,
        ...pickLww(cur, inc, warnings, `transaksi "${cur.category}"`).winner,
        voided: true,
        voidReason: inc.voidReason ?? cur.voidReason,
        voidedAt: inc.voidedAt ?? cur.voidedAt,
      });
      summary.updatedTransactions++;
    } else if (cur.voided && !inc.voided) {
      map.set(inc.id, { ...cur, voided: true });
    } else if (cur.voided && inc.voided) {
      // Keduanya sudah void: pilih metadata terbaru secara deterministik tanpa mengubah status void.
      const res = pickLww(cur, inc, warnings, `transaksi "${cur.category}"`);
      map.set(inc.id, {
        ...res.winner,
        voided: true,
        voidReason: cur.voidReason || inc.voidReason,
        voidedAt: cur.voidedAt || inc.voidedAt,
      });
      if (res.changed) summary.updatedTransactions++;
    } else {
      const res = pickLww(cur, inc, warnings, `transaksi "${cur.category}"`);
      if (res.changed) {
        map.set(inc.id, { ...res.winner });
        summary.updatedTransactions++;
      }
    }
  }

  const merged = byIdAsc(Array.from(map.values())).sort((a, b) =>
    b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id)
  );

  // Deteksi duplikat semantik non-blokir (hanya pada transaksi aktif yang berbeda ID).
  const activeBySig = new Map<string, Transaction[]>();
  for (const tx of merged) {
    if (tx.voided) continue;
    const sig = [
      tx.date,
      tx.kind,
      tx.amount,
      tx.accountId,
      normalizeText(tx.counterparty),
      normalizeText(tx.note),
    ].join('|');
    const arr = activeBySig.get(sig) || [];
    arr.push(tx);
    activeBySig.set(sig, arr);
  }
  let dupGroups = 0;
  for (const arr of activeBySig.values()) {
    if (arr.length > 1 && arr.some((t) => newlyAddedIds.has(t.id) && localIds.size > 0)) {
      dupGroups++;
    }
  }
  if (dupGroups > 0) {
    warnings.push({
      code: 'semantic_duplicate',
      severity: 'warning',
      title: `${dupGroups} kelompok transaksi tampak serupa`,
      detail:
        'Ada transaksi berbeda ID dengan tanggal, nominal, akun, dan keterangan yang identik. Jika memang 2 pembelian terpisah, lanjutkan seperti biasa.',
    });
  }

  return { merged, newlyAddedIds };
}

function mergePayments(
  localPayments: DebtPayment[],
  incomingPayments: DebtPayment[],
  debtTitle: string,
  warnings: MergeWarning[],
  summary: MergePreviewSummary
): DebtPayment[] {
  const map = new Map<string, DebtPayment>();
  for (const p of localPayments) map.set(p.id, { ...p });

  for (const inc of incomingPayments) {
    const cur = map.get(inc.id);
    if (!cur) {
      map.set(inc.id, { ...inc });
      summary.newPayments++;
      continue;
    }
    if (inc.voided && !cur.voided) {
      map.set(inc.id, {
        ...cur,
        voided: true,
        voidedAt: inc.voidedAt ?? cur.voidedAt,
        updatedAt: inc.updatedAt ?? cur.updatedAt,
      });
    } else if (cur.voided && !inc.voided) {
      map.set(inc.id, { ...cur, voided: true });
    } else {
      const res = pickLww(cur, inc, warnings, `pembayaran "${debtTitle}"`);
      map.set(inc.id, { ...res.winner, voided: Boolean(cur.voided || inc.voided) });
    }
  }

  return byIdAsc(Array.from(map.values())).sort(
    (a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)
  );
}

/** Catatan emas tidak bisa diubah, hanya dibatalkan: gabung per id, status batal selalu menang. */
function mergeGoldRecords<T extends GoldItem | GoldSale>(local: T[], incoming: T[], summary: MergePreviewSummary) {
  const map = new Map(local.map((r) => [r.id, r]));
  const added: T[] = [];
  for (const inc of incoming) {
    const cur = map.get(inc.id);
    if (!cur) {
      map.set(inc.id, inc);
      added.push(inc);
    } else if (inc.voided && !cur.voided) {
      map.set(inc.id, { ...cur, voided: true, voidedAt: inc.voidedAt, updatedAt: inc.updatedAt, deviceId: inc.deviceId });
      summary.syncedVoids++;
    }
  }
  return { merged: byIdAsc(Array.from(map.values())), added };
}

function warnDuplicateMasterNames(
  items: { id: string; name: string; deletedAt?: string }[],
  label: string,
  newIds: Set<string>,
  warnings: MergeWarning[]
) {
  if (newIds.size === 0) return;
  const byName = new Map<string, { id: string; name: string }[]>();
  for (const item of items) {
    if (!isActiveRecord(item)) continue;
    const key = normalizeText(item.name);
    if (!key) continue;
    const arr = byName.get(key) || [];
    arr.push(item);
    byName.set(key, arr);
  }
  const dupNames: string[] = [];
  for (const arr of byName.values()) {
    if (arr.length > 1 && arr.some((i) => newIds.has(i.id))) {
      dupNames.push(arr[0].name);
    }
  }
  if (dupNames.length > 0) {
    warnings.push({
      code: 'semantic_duplicate',
      severity: 'warning',
      title: `Potensi duplikat ${label}: ${dupNames.slice(0, 3).join(', ')}${dupNames.length > 3 ? ', dll.' : ''}`,
      detail: `Ada lebih dari satu data ${label} aktif dengan nama sama tetapi ID berbeda. Periksa setelah digabung bila tidak disengaja.`,
    });
  }
}

/** Buku yang belum berisi catatan apa pun (HP baru selesai disiapkan). */
function isBlankBook(state: BookkeepingState): boolean {
  return [
    state.transactions,
    state.debts,
    state.inventory,
    state.stockMovements || [],
    state.fixedAssets,
    state.reconciliations,
    state.closedMonths,
    state.contacts,
    state.goldItems,
    state.goldSales,
    state.serviceOrders || [],
  ].every((list) => list.length === 0);
}

/**
 * Mesin Smart Merge 100% lokal (pure function, tanpa side-effect).
 *
 * Prinsip inti:
 * - Saldo akun, sisa tagihan, dan stok barang TIDAK pernah di-merge dengan LWW;
 *   semuanya diturunkan dari log mutasi append-only + baseline deterministik.
 * - Status `voided` selalu menang (karena PSA-Business melarang un-void).
 * - Keberadaan bukti pembayaran pada `debt` mengalahkan `deletedAt` agar tidak
 *   pernah menghasilkan transaksi kas yatim (orphan).
 * - Transaksi offline sah yang masuk ke bulan sudah ditutup tetap diterima
 *   disertai peringatan tegas.
 */
export function mergeBackups(
  localInput: BookkeepingState,
  incomingInput: BookkeepingState,
  options: MergeOptions = {}
): MergeResult {
  const nowIso = options.nowIso ?? new Date().toISOString();
  const warnings: MergeWarning[] = [];
  const summary: MergePreviewSummary = {
    newTransactions: 0,
    updatedTransactions: 0,
    newPayments: 0,
    syncedVoids: 0,
    newStockMovements: 0,
    newDebts: 0,
    updatedDebts: 0,
    newInventory: 0,
    updatedInventory: 0,
    newAssets: 0,
    updatedAssets: 0,
    newOrders: 0,
    updatedOrders: 0,
    newContacts: 0,
    updatedContacts: 0,
    newAccounts: 0,
    updatedAccounts: 0,
    newReconciliations: 0,
    updatedClosedMonths: 0,
    newGoldItems: 0,
    newGoldSales: 0,
  };

  // 0. Deteksi clock skew (jam perangkat pengirim > 10 menit di masa depan).
  const maxFutureTimestamp = detectClockSkew(incomingInput, nowIso);
  if (maxFutureTimestamp) {
    warnings.push({
      code: 'clock_skew',
      severity: 'warning',
      title: 'Periksa jam perangkat pengirim',
      detail: `File masuk memiliki catatan waktu di masa depan (${formatDateTimeID(maxFutureTimestamp)}). Perbedaan jam HP dapat membuat urutan perubahan tertukar. Periksa tanggal dan jam kedua HP sebelum melanjutkan.`,
    });
  }

  // Data contoh tidak boleh bercampur dengan pembukuan asli.
  if (localInput.usingSampleData || incomingInput.usingSampleData) {
    warnings.push({
      code: 'sample_data',
      severity: 'error',
      title: localInput.usingSampleData ? 'HP ini masih berisi data contoh' : 'File ini berisi data contoh',
      detail: localInput.usingSampleData
        ? 'Buka Pengaturan, tekan "Mulai Buku Kosong", lalu gabungkan lagi.'
        : 'Pilih file cadangan dari pembukuan asli.',
    });
  }

  // HP baru: saldo awal dan nama usaha mengikuti file, bukan angka kosong perangkat ini.
  const adoptIncoming = isBlankBook(localInput) && !isBlankBook(incomingInput);
  if (adoptIncoming) {
    const incomingIds = new Set(incomingInput.accounts.map((a) => a.id));
    localInput = {
      ...localInput,
      businessName: incomingInput.businessName,
      accounts: [
        ...incomingInput.accounts,
        // Akun yang hanya ada di HP ini tetap dipertahankan.
        ...localInput.accounts.filter((a) => !incomingIds.has(a.id)),
      ],
    };
    warnings.push({
      code: 'blank_book_adopted',
      severity: 'info',
      title: 'HP ini belum berisi catatan',
      detail: 'Nama usaha dan saldo awal mengikuti file cadangan.',
    });
  }

  // 1. Nama usaha: utamakan lokal, beri peringatan ringan jika berbeda.
  if (
    normalizeText(localInput.businessName) &&
    normalizeText(incomingInput.businessName) &&
    localInput.businessName.trim() !== incomingInput.businessName.trim()
  ) {
    warnings.push({
      code: 'business_name_diff',
      severity: 'info',
      title: 'Nama usaha berbeda',
      detail: `Lokal: "${localInput.businessName}" · Cadangan: "${incomingInput.businessName}". Nama perangkat ini dipertahankan.`,
    });
  }

  // 2. Accounts (union by id, LWW metadata, warn openingBalance diff)
  const accountMap = new Map<string, Account>();
  for (const a of localInput.accounts) accountMap.set(a.id, { ...a });
  for (const inc of incomingInput.accounts) {
    const cur = accountMap.get(inc.id);
    if (!cur) {
      accountMap.set(inc.id, { ...inc });
      summary.newAccounts++;
      continue;
    }
    if (cur.openingBalance !== inc.openingBalance) {
      warnings.push({
        code: 'opening_balance_diff',
        severity: 'warning',
        title: `Saldo awal akun "${cur.name}" berbeda`,
        detail: `Lokal: ${formatRp(cur.openingBalance)} · Cadangan: ${formatRp(inc.openingBalance)}. Periksa mana yang benar setelah penggabungan.`,
      });
    }
    const res = pickLww(cur, inc, warnings, `akun "${cur.name}"`);
    if (res.changed) {
      accountMap.set(inc.id, { ...res.winner });
      summary.updatedAccounts++;
    }
  }
  const mergedAccounts = Array.from(accountMap.values());

  // 3. Contacts (union by id, LWW metadata + tombstone)
  const contactMap = new Map<string, Contact>();
  const newContactIds = new Set<string>();
  for (const c of localInput.contacts) contactMap.set(c.id, { ...c });
  for (const inc of incomingInput.contacts) {
    const cur = contactMap.get(inc.id);
    if (!cur) {
      contactMap.set(inc.id, { ...inc });
      newContactIds.add(inc.id);
      summary.newContacts++;
      continue;
    }
    const res = pickLww(cur, inc, warnings, `kontak "${cur.name}"`);
    if (res.changed) {
      contactMap.set(inc.id, { ...res.winner });
      summary.updatedContacts++;
    }
  }
  const mergedContacts = byIdAsc(Array.from(contactMap.values()));
  warnDuplicateMasterNames(mergedContacts, 'kontak', newContactIds, warnings);

  // Pesanan jasa (union by id, LWW)
  const orderMap = new Map((localInput.serviceOrders || []).map((o) => [o.id, { ...o }]));
  for (const inc of incomingInput.serviceOrders || []) {
    const cur = orderMap.get(inc.id);
    if (!cur) {
      orderMap.set(inc.id, { ...inc });
      summary.newOrders++;
      continue;
    }
    const res = pickLww(cur, inc, warnings, `pesanan "${cur.customerName || cur.item}"`);
    // Pembatalan selalu menang, agar pesanan batal tidak hidup lagi dari HP yang belum tahu.
    const cancelledAt = cur.cancelledAt ?? inc.cancelledAt;
    const winner = { ...res.winner, ...(cancelledAt ? { cancelledAt } : {}) };
    if (res.changed || winner.cancelledAt !== cur.cancelledAt) {
      orderMap.set(inc.id, winner);
      summary.updatedOrders++;
    }
  }
  const mergedOrders = byIdAsc(Array.from(orderMap.values()));

  // 4. Fixed Assets (union by id, LWW metadata + tombstone)
  const assetMap = new Map<string, FixedAsset>();
  const newAssetIds = new Set<string>();
  for (const a of localInput.fixedAssets) assetMap.set(a.id, { ...a });
  for (const inc of incomingInput.fixedAssets) {
    const cur = assetMap.get(inc.id);
    if (!cur) {
      assetMap.set(inc.id, { ...inc });
      newAssetIds.add(inc.id);
      summary.newAssets++;
      continue;
    }
    const res = pickLww(cur, inc, warnings, `peralatan "${cur.name}"`);
    if (res.changed) {
      assetMap.set(inc.id, { ...res.winner });
      summary.updatedAssets++;
    }
  }
  const mergedFixedAssets = byIdAsc(Array.from(assetMap.values()));
  warnDuplicateMasterNames(mergedFixedAssets, 'peralatan', newAssetIds, warnings);

  // 5. Inventory metadata (union by id, LWW metadata + tombstone, NEVER LWW stock/openingStock)
  const invMap = new Map<string, InventoryItem>();
  const newInvIds = new Set<string>();
  for (const item of localInput.inventory) {
    invMap.set(item.id, {
      ...item,
      openingStock: item.openingStock ?? item.stock,
    });
  }
  for (const inc of incomingInput.inventory) {
    const cur = invMap.get(inc.id);
    const incOpening = inc.openingStock ?? inc.stock;
    if (!cur) {
      invMap.set(inc.id, { ...inc, openingStock: incOpening });
      newInvIds.add(inc.id);
      summary.newInventory++;
      continue;
    }
    const curOpening = cur.openingStock ?? cur.stock;
    if (curOpening !== incOpening) {
      warnings.push({
        code: 'opening_stock_diff',
        severity: 'warning',
        title: `Stok awal (baseline) "${cur.name}" berbeda`,
        detail: `Lokal: ${curOpening} ${cur.unit} · Cadangan: ${incOpening} ${cur.unit}. Nilai perangkat ini (${curOpening}) dipertahankan — verifikasi fisik di menu Stok.`,
      });
    }
    const res = pickLww(cur, inc, warnings, `stok "${cur.name}"`);
    const latestMoved =
      cur.lastMovedDate >= inc.lastMovedDate ? cur.lastMovedDate : inc.lastMovedDate;
    // Modal dasar: ambil dari perubahan manual terbaru, lalu dari sisi yang sudah punya dasar.
    const curAt = cur.costSetAt ?? '';
    const incAt = inc.costSetAt ?? '';
    const costSource =
      curAt !== incAt ? (curAt > incAt ? cur : inc)
      : res.winner.baseCost !== undefined ? res.winner
      : cur.baseCost !== undefined ? cur : inc;
    invMap.set(inc.id, {
      ...res.winner,
      ...(costSource.baseCost !== undefined
        ? { baseCost: costSource.baseCost, costSetAt: costSource.costSetAt, costPrice: costSource.costPrice }
        : {}),
      openingStock: curOpening,
      lastMovedDate: latestMoved,
    });
    if (res.changed) summary.updatedInventory++;
  }

  // 6. Stock movements (pure append-only ledger union by id) + recompute stock
  const mvMap = new Map<string, StockMovement>();
  const localMovements = localInput.stockMovements || [];
  const incomingMovements = incomingInput.stockMovements || [];
  const localMvIds = new Set(localMovements.map((m) => m.id));
  const incomingOnlyItemIds = new Set<string>();
  const localOnlyItemIds = new Set<string>();

  for (const mv of localMovements) mvMap.set(mv.id, { ...mv });
  for (const mv of incomingMovements) {
    if (!mvMap.has(mv.id)) {
      mvMap.set(mv.id, { ...mv });
      summary.newStockMovements++;
      incomingOnlyItemIds.add(mv.itemId);
    }
  }
  const incomingMvIds = new Set(incomingMovements.map((m) => m.id));
  for (const mv of localMovements) {
    if (!incomingMvIds.has(mv.id)) localOnlyItemIds.add(mv.itemId);
  }

  const unionStockMovements = Array.from(mvMap.values());

  // 7. Transactions (append-only union, voided always wins)
  const { merged: mergedTransactions, newlyAddedIds: newTxIds } = mergeTransactions(
    localInput.transactions,
    incomingInput.transactions,
    warnings,
    summary
  );

  // 8. Debts (header LWW + payments union; RULE B: payment beats deletedAt!)
  const debtMap = new Map<string, DebtItem>();
  for (const d of localInput.debts) debtMap.set(d.id, { ...d, payments: d.payments.map((p) => ({ ...p })) });

  for (const inc of incomingInput.debts) {
    const cur = debtMap.get(inc.id);
    if (!cur) {
      debtMap.set(inc.id, { ...inc, payments: inc.payments.map((p) => ({ ...p })) });
      summary.newDebts++;
      summary.newPayments += inc.payments.length;
      continue;
    }
    const headerRes = pickLww(
      { ...cur, payments: [] },
      { ...inc, payments: [] },
      warnings,
      `tagihan "${cur.title}"`
    );
    const mergedPayments = mergePayments(cur.payments, inc.payments, cur.title, warnings, summary);
    const mergedDebt: DebtItem = {
      ...headerRes.winner,
      payments: mergedPayments,
    };
    // Cicilan juga memperbarui updatedAt, jadi isian hasil koreksi ditentukan oleh correctedAt.
    const corrected = parseMs(inc.correctedAt ?? '') > parseMs(cur.correctedAt ?? '') ? inc : cur;
    if (corrected.correctedAt) {
      const { counterparty, title, totalAmount, dueDate, reference, note, correctedAt } = corrected;
      Object.assign(mergedDebt, { counterparty, title, totalAmount, dueDate, reference, note, correctedAt });
    }
    // Pembatalan selalu menang (sama seperti void): cicilan di HP lain tidak boleh mengaktifkannya lagi.
    const curCancelled = cur.status === 'dibatalkan';
    const incCancelled = inc.status === 'dibatalkan';
    if (curCancelled || incCancelled) {
      const source = curCancelled ? cur : inc;
      mergedDebt.status = 'dibatalkan';
      mergedDebt.cancelledAt = source.cancelledAt;
      mergedDebt.cancelReason = source.cancelReason;
      const known = new Set(source.payments.map((p) => p.id));
      const other = curCancelled ? inc : cur;
      if (curCancelled !== incCancelled && other.payments.some((p) => !p.voided && !known.has(p.id))) {
        warnings.push({
          code: 'debt_cancel_conflict',
          severity: 'warning',
          title: `Tagihan batal "${mergedDebt.title}" punya pembayaran dari HP lain`,
          detail:
            'Tagihan tetap batal dan uangnya tetap tercatat di Riwayat. Bila pembayaran itu tidak benar-benar terjadi, batalkan transaksinya.',
        });
      }
    }
    debtMap.set(inc.id, mergedDebt);
    if (headerRes.changed || mergedDebt.correctedAt !== cur.correctedAt) summary.updatedDebts++;
  }

  // 9. Cross-normalization: tx.voided <-> debt.payments[].voided, RULE B resurrection, orphan & overpayment checks
  const txById = new Map(mergedTransactions.map((t) => [t.id, t]));
  const debtById = new Map(debtMap.entries());
  const txIdsReferencingDebt = new Set<string>();
  for (const tx of mergedTransactions) {
    if (tx.debtId) txIdsReferencingDebt.add(tx.debtId);
  }

  const mergedDebts: DebtItem[] = byIdAsc(Array.from(debtMap.values())).map((debt) => {
    let nextDebt = debt;
    // RULE B: bukti pembayaran / transaksi tertaut mengalahkan tombstone `deletedAt`.
    if (nextDebt.deletedAt && (nextDebt.payments.length > 0 || txIdsReferencingDebt.has(nextDebt.id))) {
      nextDebt = { ...nextDebt, deletedAt: undefined };
      warnings.push({
        code: 'debt_resurrected',
        severity: 'warning',
        title: `Tagihan "${nextDebt.title}" dipertahankan karena ada pembayaran`,
        detail:
          'Satu perangkat sempat menghapus tagihan kosong ini, tetapi perangkat lain mencatat pembayaran secara paralel. Tagihan dihidupkan kembali agar transaksi kas tidak menjadi yatim.',
      });
    }

    const nextPayments = nextDebt.payments.map((p) => {
      if (!p.transactionId) return p;
      const linkedTx = txById.get(p.transactionId);
      if (!linkedTx) {
        warnings.push({
          code: 'integrity_error',
          severity: 'error',
          title: `Pembayaran pada tagihan "${nextDebt.title}" tidak memiliki catatan transaksi terkait`,
          detail: "File cadangan memiliki pembayaran yang tidak cocok dengan catatan transaksi kas. Penggabungan diblokir agar saldo tidak berubah keliru. Periksa kedua file cadangan sebelum mencoba lagi.",
        });
        return p;
      }
      if (linkedTx.debtId && linkedTx.debtId !== nextDebt.id) {
        warnings.push({
          code: 'integrity_error',
          severity: 'error',
          title: `Catatan pembayaran pada tagihan "${nextDebt.title}" tidak cocok`,
          detail: "Catatan transaksi kas terhubung ke tagihan yang berbeda. Penggabungan diblokir agar riwayat dan saldo tidak berubah keliru. Periksa kedua file cadangan sebelum mencoba lagi.",
        });
      }
      if (linkedTx.voided && !p.voided) {
        summary.syncedVoids++;
        return { ...p, voided: true, voidedAt: linkedTx.voidedAt ?? nowIso };
      }
      if (p.voided && !linkedTx.voided) {
        txById.set(linkedTx.id, {
          ...linkedTx,
          voided: true,
          voidedAt: p.voidedAt ?? nowIso,
          voidReason: linkedTx.voidReason || 'Dibatalkan (sinkronisasi status pembayaran)',
        });
        summary.syncedVoids++;
      }
      return p;
    });

    const finalized = { ...nextDebt, payments: nextPayments };

    // Cek overpayment pada tagihan aktif (2 HP melunasi offline secara bersamaan).
    if (isDebtActive(finalized)) {
      const paid = getDebtPaidAmount(finalized.payments);
      if (paid > finalized.totalAmount) {
        warnings.push({
          code: 'debt_overpayment',
          severity: 'warning',
          title: `Kelebihan bayar pada tagihan "${finalized.title}"`,
          detail: `Total bayar ${formatRp(paid)} melebihi nilai tagihan ${formatRp(finalized.totalAmount)} (lebih ${formatRp(paid - finalized.totalAmount)}). Periksa kemungkinan dua pelunasan tercatat paralel.`,
        });
      }
    }

    return finalized;
  });

  // Cek transaksi yang merujuk `debtId` hilang.
  for (const tx of txById.values()) {
    if (tx.debtId && !debtById.has(tx.debtId)) {
      warnings.push({
        code: 'integrity_error',
        severity: 'error',
        title: `Transaksi "${tx.category}" tidak menemukan tagihan terkait`,
        detail: "Catatan transaksi terhubung ke tagihan yang tidak ditemukan. Penggabungan diblokir agar riwayat pembayaran dan saldo tidak berubah keliru. Periksa kedua file cadangan sebelum mencoba lagi.",
      });
    }
  }

  const normalizedTransactions = byIdAsc(Array.from(txById.values())).sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id)
  );

  // 9b. Luruskan stok: dampak tiap transaksi harus sama dengan versi akhirnya.
  const corrections = buildStockCorrections(unionStockMovements, txById, (tx, itemId) =>
    !tx.voided && tx.inventoryItemId === itemId ? getStockDeltaForTransaction(tx) : 0
  );
  const debtFixes = settleDebtStock(mergedDebts, unionStockMovements);
  const mergedStockMovements = byIdAsc([...unionStockMovements, ...corrections, ...debtFixes]).sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id)
  );

  // Recompute exact stock = openingStock + sum(stockMovements v4+)
  const mergedInventory = recomputeInventoryCosts(
    recomputeInventoryStocks(byIdAsc(Array.from(invMap.values())), mergedStockMovements),
    mergedStockMovements,
    normalizedTransactions
  );
  warnDuplicateMasterNames(mergedInventory, 'item stok', newInvIds, warnings);

  if (corrections.length > 0) {
    const names = Array.from(new Set(corrections.map((m) => invMap.get(m.itemId)?.name || m.itemId)));
    warnings.push({
      code: 'stock_corrected',
      severity: 'warning',
      title: `Stok ${names.length} item diluruskan otomatis`,
      detail: `Transaksi yang sama diubah atau dibatalkan di dua perangkat: ${names.slice(0, 4).join(', ')}${names.length > 4 ? ', dll.' : ''}. Cocokkan dengan jumlah fisik.`,
    });
  }

  // Detect multi-device stock mutations & negative stock warnings
  const devicesByItem = new Map<string, Set<string>>();
  for (const mv of mergedStockMovements) {
    if (!mv.deviceId) continue;
    const set = devicesByItem.get(mv.itemId) || new Set<string>();
    set.add(mv.deviceId);
    devicesByItem.set(mv.itemId, set);
  }

  const multiDeviceItems: string[] = [];
  const negativeItems: string[] = [];
  for (const item of mergedInventory) {
    const devCount = devicesByItem.get(item.id)?.size ?? 0;
    const mutatedBothSides = localOnlyItemIds.has(item.id) && incomingOnlyItemIds.has(item.id);
    if (mutatedBothSides || (devCount >= 2 && incomingOnlyItemIds.has(item.id))) {
      multiDeviceItems.push(item.name);
    }
    if (isActiveRecord(item) && item.stock < 0) {
      negativeItems.push(`${item.name} (${item.stock} ${item.unit})`);
    }
  }
  if (multiDeviceItems.length > 0 && localMvIds.size > 0) {
    warnings.push({
      code: 'multi_device_stock',
      severity: 'warning',
      title: `${multiDeviceItems.length} item stok berubah dari dua perangkat`,
      detail: `Periksa jumlah fisik untuk: ${multiDeviceItems.slice(0, 4).join(', ')}${multiDeviceItems.length > 4 ? ', dll.' : ''}.`,
    });
  }
  if (negativeItems.length > 0) {
    warnings.push({
      code: 'negative_stock',
      severity: 'warning',
      title: `Stok menjadi minus pada ${negativeItems.length} item`,
      detail: `${negativeItems.slice(0, 4).join(', ')}${negativeItems.length > 4 ? ', dll.' : ''}. Kemungkinan barang terakhir terjual di dua perangkat saat offline; segera lakukan opname fisik.`,
    });
  }

  // 10. Reconciliations (append-only union by id)
  const recMap = new Map<string, ReconciliationLog>();
  for (const r of localInput.reconciliations) recMap.set(r.id, { ...r });
  for (const inc of incomingInput.reconciliations) {
    if (!recMap.has(inc.id)) {
      recMap.set(inc.id, { ...inc });
      summary.newReconciliations++;
    }
  }
  const mergedReconciliations = byIdAsc(Array.from(recMap.values())).sort(
    (a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id)
  );

  // Dua HP menyesuaikan akun yang sama tanpa saling tahu: koreksinya bisa terhitung dua kali.
  const adjustedOnlyIn = (own: ReconciliationLog[], other: ReconciliationLog[]) => {
    const otherIds = new Set(other.map((r) => r.id));
    return new Set(
      own
        .filter((r) => {
          const tx = txById.get(r.adjustmentTxId ?? '');
          return !otherIds.has(r.id) && tx !== undefined && !tx.voided;
        })
        .map((r) => r.accountId)
    );
  };
  const localAdjusted = adjustedOnlyIn(localInput.reconciliations, incomingInput.reconciliations);
  for (const accId of adjustedOnlyIn(incomingInput.reconciliations, localInput.reconciliations)) {
    if (!localAdjusted.has(accId)) continue;
    warnings.push({
      code: 'double_adjustment',
      severity: 'warning',
      title: `Penyesuaian kas "${accountMap.get(accId)?.name || 'akun'}" mungkin terhitung dua kali`,
      detail:
        'Kedua HP sama-sama melakukan Cocokkan Kas sebelum digabung. Setelah digabung, hitung uang fisik; bila saldo tidak cocok, batalkan salah satu Penyesuaian Kas di Riwayat.',
    });
  }

  // 11. ClosedMonths (union by monthKey, LWW with status 'closed' | 'open')
  const monthMap = new Map<string, MonthClosure>();
  for (const m of localInput.closedMonths) {
    monthMap.set(m.monthKey, { ...m, status: m.status ?? 'closed' });
  }
  for (const inc of incomingInput.closedMonths) {
    const normalizedInc: MonthClosure = { ...inc, status: inc.status ?? 'closed' };
    const cur = monthMap.get(inc.monthKey);
    if (!cur) {
      monthMap.set(inc.monthKey, normalizedInc);
      summary.updatedClosedMonths++;
      continue;
    }
    const curTs = parseMs(cur.updatedAt || EPOCH_ISO);
    const incTs = parseMs(normalizedInc.updatedAt || EPOCH_ISO);
    if (incTs > curTs) {
      monthMap.set(inc.monthKey, normalizedInc);
      summary.updatedClosedMonths++;
    } else if (incTs === curTs && cur.status !== normalizedInc.status) {
      // Tie-breaker deterministik untuk status bulan: 'closed' menang agar aman.
      if (normalizedInc.status === 'closed') {
        monthMap.set(inc.monthKey, normalizedInc);
        summary.updatedClosedMonths++;
      }
    }
  }
  const mergedClosedMonths = Array.from(monthMap.values()).sort((a, b) =>
    b.monthKey.localeCompare(a.monthKey)
  );

  // 12. RULE C: Deteksi transaksi masuk baru yang bertanggal di bulan tertutup atau <= rekonsiliasi terakhir.
  const closedMonthKeys = new Set(
    mergedClosedMonths.filter(isMonthClosedEntry).map((m) => m.monthKey)
  );
  const closedHits = new Map<string, number>();
  const latestRecByAccount = new Map<string, string>();
  for (const r of mergedReconciliations) {
    const prev = latestRecByAccount.get(r.accountId);
    if (!prev || r.date > prev) latestRecByAccount.set(r.accountId, r.date);
  }
  const recAffectedByAccount = new Map<string, number>();

  for (const tx of normalizedTransactions) {
    if (!newTxIds.has(tx.id)) continue;
    const mk = monthKeyOf(tx.date);
    if (closedMonthKeys.has(mk)) {
      closedHits.set(mk, (closedHits.get(mk) ?? 0) + 1);
    }
    const lastRecDate = latestRecByAccount.get(tx.accountId);
    if (lastRecDate && tx.date <= lastRecDate) {
      recAffectedByAccount.set(tx.accountId, (recAffectedByAccount.get(tx.accountId) ?? 0) + 1);
    }
  }
  for (const [mk, count] of closedHits.entries()) {
    warnings.push({
      code: 'closed_month_tx',
      severity: 'warning',
      title: `${count} transaksi masuk ke bulan tertutup (${formatMonthID(mk)})`,
      detail:
        'Transaksi sah dari perangkat lain tetap disimpan (tidak dibuang). Buka kembali bulan tersebut atau rekonsiliasi ulang laporannya.',
    });
  }
  for (const [accId, count] of recAffectedByAccount.entries()) {
    const accName = accountMap.get(accId)?.name || accId;
    warnings.push({
      code: 'reconciliation_affected',
      severity: 'warning',
      title: `${count} transaksi baru mendahului cek saldo "${accName}"`,
      detail: `Ada transaksi bertanggal sebelum atau pada tanggal pemeriksaan saldo terakhir (${formatDateID(latestRecByAccount.get(accId) || '')}). Lakukan cek saldo ulang bila perlu.`,
    });
  }

  // 13. Cek dangling references lintas entitas.
  const validAccIds = new Set(mergedAccounts.map((a) => a.id));
  const validInvIds = new Set(mergedInventory.map((i) => i.id));
  let danglingCount = 0;
  let danglingLegacyInvCount = 0;
  for (const tx of normalizedTransactions) {
    if (!validAccIds.has(tx.accountId)) danglingCount++;
    if (tx.kind === 'transfer' && tx.toAccountId && !validAccIds.has(tx.toAccountId)) danglingCount++;
    if (tx.inventoryItemId && !validInvIds.has(tx.inventoryItemId)) danglingLegacyInvCount++;
  }
  for (const mv of mergedStockMovements) {
    if (!validInvIds.has(mv.itemId)) danglingCount++;
  }
  for (const rec of mergedReconciliations) {
    if (!validAccIds.has(rec.accountId)) danglingCount++;
  }
  if (danglingCount > 0) {
    warnings.push({
      code: 'dangling_ref',
      severity: 'error',
      title: `Ditemukan ${danglingCount} referensi ID menggantung`,
      detail: 'Beberapa catatan merujuk ke akun atau item mutasi stok yang tidak ada di kedua file.',
    });
  }
  if (danglingLegacyInvCount > 0) {
    warnings.push({
      code: 'dangling_ref',
      severity: 'warning',
      title: `${danglingLegacyInvCount} transaksi merujuk ke item stok yang sudah tidak ada`,
      detail:
        'Kemungkinan barang tersebut pernah dihapus permanen di versi v3 sebelum tombstone v4 aktif. Saldo kas tetap valid, namun nama barang pada riwayat tidak tertaut.',
    });
  }

  // 14. Buyback emas.
  const goldItemMerge = mergeGoldRecords(localInput.goldItems, incomingInput.goldItems, summary);
  const goldSaleMerge = mergeGoldRecords(localInput.goldSales, incomingInput.goldSales, summary);
  summary.newGoldItems = goldItemMerge.added.length;
  summary.newGoldSales = goldSaleMerge.added.length;
  const { conflictSales } = resolveGold({ goldItems: goldItemMerge.merged, goldSales: goldSaleMerge.merged });
  if (conflictSales.length > 0) {
    warnings.push({
      code: 'gold_conflict',
      severity: 'warning',
      title: `${conflictSales.length} penjualan emas bentrok`,
      detail: `Barang yang sama tercatat terjual dua kali, atau pembeliannya sudah dibatalkan. Penjualan bentrok (${conflictSales
        .map((s) => `${s.date} ${formatRp(s.amount)}`)
        .join(', ')}) tidak dihitung. Periksa lalu batalkan yang salah.`,
    });
  }
  const goldAdded = [...goldItemMerge.added, ...goldSaleMerge.added];
  const goldClosed = goldAdded.filter((r) => closedMonthKeys.has(monthKeyOf(r.date))).length;
  if (goldClosed > 0) {
    warnings.push({
      code: 'closed_month_tx',
      severity: 'warning',
      title: `${goldClosed} catatan emas masuk ke bulan tertutup`,
      detail: 'Catatan tetap disimpan. Buka kembali bulan tersebut dan cek ulang laporannya.',
    });
  }
  const goldBeforeRec = goldAdded.filter((r) => r.date <= (latestRecByAccount.get(r.accountId) ?? '')).length;
  if (goldBeforeRec > 0) {
    warnings.push({
      code: 'reconciliation_affected',
      severity: 'warning',
      title: `${goldBeforeRec} catatan emas mendahului cek saldo`,
      detail: 'Lakukan cek saldo ulang bila perlu.',
    });
  }
  if ([...goldItemMerge.merged, ...goldSaleMerge.merged].some((r) => !validAccIds.has(r.accountId))) {
    warnings.push({
      code: 'dangling_ref',
      severity: 'error',
      title: 'Catatan emas merujuk ke akun yang tidak ada',
      detail: 'Penggabungan dibatalkan agar data tidak rusak.',
    });
  }

  const mergedState: BookkeepingState = {
    goldItems: goldItemMerge.merged,
    goldSales: goldSaleMerge.merged,
    businessName: localInput.businessName,
    accounts: mergedAccounts,
    transactions: normalizedTransactions,
    debts: mergedDebts,
    inventory: mergedInventory,
    stockMovements: mergedStockMovements,
    fixedAssets: mergedFixedAssets,
    reconciliations: mergedReconciliations,
    closedMonths: mergedClosedMonths,
    contacts: mergedContacts,
    ...(localInput.serviceOrders || incomingInput.serviceOrders ? { serviceOrders: mergedOrders } : {}),
    usingSampleData: false,
  };

  return {
    mergedState,
    summary,
    warnings,
    hasErrors: warnings.some((w) => w.severity === 'error'),
    hasClockSkew: Boolean(maxFutureTimestamp),
    maxFutureTimestamp,
  };
}
