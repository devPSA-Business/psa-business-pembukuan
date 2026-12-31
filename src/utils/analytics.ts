import { DebtItem, AppSubTab, BookkeepingState, Transaction } from '../types/bookkeeping';
import {
  daysFromToday,
  formatRp,
  getDebtPaidAmount,
  isActiveRecord,
  isDebtActive,
  isMonthClosedEntry,
  monthKeyOf,
  shiftMonthKey,
  toDateInputValue,
} from './format';
import { getGoldCashDeltas, getGoldLedger, getGoldMonthlyResult, getHeldGoldValue, GoldLedgerRow, resolveGold } from '../domain/bookkeeping/gold';

export function getActiveTransactions(transactions: Transaction[]): Transaction[] {
  return transactions.filter((t) => !t.voided);
}

/**
 * Single-pass calculation of all account balances.
 */
export function getAllAccountBalances(state: BookkeepingState): Record<string, number> {
  const balances: Record<string, number> = {};
  for (const acc of state.accounts) {
    balances[acc.id] = acc.openingBalance;
  }
  for (const tx of state.transactions) {
    if (tx.voided) continue;
    if (tx.kind === 'masuk' || tx.kind === 'modal') {
      if (tx.accountId in balances) balances[tx.accountId] += tx.amount;
    } else if (tx.kind === 'keluar' || tx.kind === 'prive') {
      if (tx.accountId in balances) balances[tx.accountId] -= tx.amount;
    } else if (tx.kind === 'transfer') {
      if (tx.accountId in balances) balances[tx.accountId] -= tx.amount;
      if (tx.toAccountId && tx.toAccountId in balances) balances[tx.toAccountId] += tx.amount;
    }
  }
  for (const [accountId, delta] of getGoldCashDeltas(state)) {
    if (accountId in balances) balances[accountId] += delta;
  }
  return balances;
}

export function getAccountBalance(state: BookkeepingState, accountId: string): number {
  const account = state.accounts.find((a) => a.id === accountId);
  if (!account) return 0;

  let balance = account.openingBalance;
  for (const tx of state.transactions) {
    if (tx.voided) continue;
    if (tx.kind === 'masuk' || tx.kind === 'modal') {
      if (tx.accountId === accountId) balance += tx.amount;
    } else if (tx.kind === 'keluar' || tx.kind === 'prive') {
      if (tx.accountId === accountId) balance -= tx.amount;
    } else if (tx.kind === 'transfer') {
      if (tx.accountId === accountId) balance -= tx.amount;
      if (tx.toAccountId === accountId) balance += tx.amount;
    }
  }
  return balance + (getGoldCashDeltas(state).get(accountId) ?? 0);
}

export function getTotalCash(state: BookkeepingState): number {
  const balances = getAllAccountBalances(state);
  return Object.values(balances).reduce((sum, bal) => sum + bal, 0);
}

export function getTotalInventoryValue(state: BookkeepingState): number {
  return state.inventory
    .filter(isActiveRecord)
    .reduce((sum, item) => sum + item.stock * item.costPrice, 0);
}

export function getTotalFixedAssetsValue(state: BookkeepingState): number {
  return state.fixedAssets
    .filter((a) => isActiveRecord(a) && a.condition !== 'Tidak Aktif')
    .reduce((sum, a) => sum + a.purchasePrice, 0);
}

export function getTotalReceivables(state: BookkeepingState): number {
  return state.debts
    .filter((d) => isDebtActive(d) && d.direction === 'piutang')
    .reduce((sum, d) => sum + Math.max(0, d.totalAmount - getDebtPaidAmount(d.payments)), 0);
}

export function getTotalPayables(state: BookkeepingState): number {
  return state.debts
    .filter((d) => isDebtActive(d) && d.direction === 'hutang')
    .reduce((sum, d) => sum + Math.max(0, d.totalAmount - getDebtPaidAmount(d.payments)), 0);
}

export function getNetWorth(state: BookkeepingState): number {
  return (
    getTotalCash(state) +
    getTotalInventoryValue(state) +
    getHeldGoldValue(state) +
    getTotalReceivables(state) +
    getTotalFixedAssetsValue(state) -
    getTotalPayables(state)
  );
}

export interface MonthlySummary {
  monthKey: string;
  incomeTotal: number;
  /** Neto koreksi Cek Saldo (+ lebih, - kurang), di luar masuk/keluar. */
  cashAdjustment: number;
  retailIncome: number;
  serviceIncome: number;
  otherIncome: number;
  expenseTotal: number;
  stockPurchaseExpense: number;
  returnTotal: number;
  operatingExpense: number;
  /** Cash surplus/deficit (incomeTotal - expenseTotal). Does not separate COGS/HPP. */
  netProfit: number;
  /** Operational cash surplus excluding stock purchases (incomeTotal - operatingExpense - returnTotal). */
  operatingCashSurplus: number;
  /** Income minus customer returns/refunds. */
  netSalesIncome: number;
  /** Cost of goods sold snapshot computed ONLY from stock-linked transactions. */
  cogsTotal: number;
  /** Sales revenue from stock-linked transactions (paired with cogsTotal for honest margin). */
  linkedSalesIncome: number;
  grossProfitLinked: number;
  grossMarginPct: number | null;
  unlinkedRetailCount: number;
  capitalAdded: number;
  privateDrawings: number;
  transfersTotal: number;
  txCount: number;
  /** Buyback emas, terpisah dari pemasukan/biaya. */
  goldSales: number;
  goldCost: number;
  goldProfit: number;
  topExpenses: { category: string; amount: number; share: number }[];
  incomeByCategory: { category: string; amount: number }[];
}

/** Koreksi dari Cek Saldo: mengubah saldo, tetapi bukan pendapatan atau biaya usaha. */
export function isCashAdjustment(tx: { reference?: string; counterparty?: string; note?: string }): boolean {
  // Nomor nota bisa diketik pengguna, jadi harus disertai salah satu teks yang diisi sistem.
  return (
    tx.reference === 'REKONSILIASI' &&
    (tx.counterparty === 'Penyesuaian Cek Saldo' || !!tx.note?.startsWith('Koreksi saldo nyata:'))
  );
}

export const isReturnTx = (tx: Pick<Transaction, 'kind' | 'isReturn' | 'category'>) =>
  tx.kind === 'keluar' && (!!tx.isReturn || tx.category === 'Retur & Refund Pelanggan');

export const getGoodsDebts = (debts: DebtItem[]) =>
  new Map(debts.filter((d) => d.inventoryItemId && d.quantity).map((d) => [d.id, d]));

/** Modal barang yang diakui satu transaksi: positif untuk penjualan, negatif untuk retur. */
export function getTxCogs(tx: Transaction, goodsDebts: Map<string, DebtItem>): number | undefined {
  if (isCashAdjustment(tx)) return undefined;
  const linked = tx.inventoryItemId && tx.quantity && tx.unitCost !== undefined ? tx.unitCost * tx.quantity : undefined;
  if (isReturnTx(tx)) return linked === undefined ? undefined : -linked;
  if (tx.kind !== 'masuk') return undefined;
  const goods = tx.debtId ? goodsDebts.get(tx.debtId) : undefined;
  if (!goods) return linked;
  // Pembayaran bon barang: modal diakui sebanding uang yang diterima.
  return Math.round(((goods.unitCost ?? 0) * goods.quantity! * tx.amount) / goods.totalAmount) + (linked ?? 0);
}

export function getMonthlySummary(state: BookkeepingState, monthKey: string): MonthlySummary {
  let incomeTotal = 0;
  let cashAdjustment = 0;
  let retailIncome = 0;
  let serviceIncome = 0;
  let otherIncome = 0;
  let expenseTotal = 0;
  let stockPurchaseExpense = 0;
  let returnTotal = 0;
  let operatingExpense = 0;
  let cogsTotal = 0;
  let linkedSalesIncome = 0;
  let unlinkedRetailCount = 0;
  let capitalAdded = 0;
  let privateDrawings = 0;
  let transfersTotal = 0;
  let txCount = 0;
  let returnedCogs = 0;
  let returnedSales = 0;

  const expenseMap = new Map<string, number>();
  const incomeMap = new Map<string, number>();

  const goodsDebts = getGoodsDebts(state.debts);

  for (const tx of state.transactions) {
    if (tx.voided) continue;
    if (monthKeyOf(tx.date) !== monthKey) continue;
    txCount++;

    if (isCashAdjustment(tx)) {
      cashAdjustment += tx.kind === 'masuk' ? tx.amount : -tx.amount;
    } else if (tx.kind === 'masuk') {
      incomeTotal += tx.amount;
      incomeMap.set(tx.category, (incomeMap.get(tx.category) || 0) + tx.amount);
      cogsTotal += getTxCogs(tx, goodsDebts) ?? 0;
      // Pembayaran bon barang adalah penjualan.
      if (tx.debtId && goodsDebts.has(tx.debtId)) {
        retailIncome += tx.amount;
        linkedSalesIncome += tx.amount;
      } else if (tx.category.toLowerCase().includes('jasa')) {
        serviceIncome += tx.amount;
      } else if (tx.category.toLowerCase().includes('penjualan')) {
        retailIncome += tx.amount;
        if (!tx.inventoryItemId || !tx.quantity) {
          unlinkedRetailCount++;
        }
      } else {
        otherIncome += tx.amount;
      }
      if (tx.inventoryItemId && tx.quantity && tx.unitCost !== undefined) {
        linkedSalesIncome += tx.amount;
      }
    } else if (tx.kind === 'keluar') {
      expenseTotal += tx.amount;
      expenseMap.set(tx.category, (expenseMap.get(tx.category) || 0) + tx.amount);
      if (isReturnTx(tx)) {
        returnTotal += tx.amount;
        if (tx.inventoryItemId && tx.quantity && tx.unitCost !== undefined) {
          returnedCogs += tx.unitCost * tx.quantity;
          returnedSales += tx.amount;
        }
      } else if (
        tx.category === 'Belanja Stok Barang' ||
        tx.category === 'Bahan Perawatan & Kemasan' ||
        tx.category === 'Beli Barang Dagangan (Stok)' ||
        tx.category === 'Bahan Perawatan & Sepuh' ||
        tx.category === 'Kemasan, Kotak & Display'
      ) {
        stockPurchaseExpense += tx.amount;
      } else {
        operatingExpense += tx.amount;
      }
    } else if (tx.kind === 'modal') {
      capitalAdded += tx.amount;
    } else if (tx.kind === 'prive') {
      privateDrawings += tx.amount;
    } else if (tx.kind === 'transfer') {
      transfersTotal += tx.amount;
    }
  }

  // Dikurangkan setelah semua transaksi dijumlahkan, agar tidak bergantung urutan catatan.
  // Retur mengurangi bulan saat retur (keputusan K3), sehingga bulan itu boleh minus.
  cogsTotal -= returnedCogs;
  linkedSalesIncome -= returnedSales;

  const topExpenses = Array.from(expenseMap.entries())
    .map(([category, amount]) => ({
      category,
      amount,
      share: expenseTotal > 0 ? Math.round((amount / expenseTotal) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const incomeByCategory = Array.from(incomeMap.entries())
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);

  const grossProfitLinked = linkedSalesIncome - cogsTotal;
  const grossMarginPct =
    linkedSalesIncome > 0 && cogsTotal >= 0 ? Math.round((grossProfitLinked / linkedSalesIncome) * 100) : null;

  return {
    monthKey,
    incomeTotal,
    cashAdjustment,
    retailIncome,
    serviceIncome,
    otherIncome,
    expenseTotal,
    stockPurchaseExpense,
    returnTotal,
    operatingExpense,
    netProfit: incomeTotal - expenseTotal,
    operatingCashSurplus: incomeTotal - operatingExpense - returnTotal,
    netSalesIncome: incomeTotal - returnTotal,
    cogsTotal,
    linkedSalesIncome,
    grossProfitLinked,
    grossMarginPct,
    unlinkedRetailCount,
    capitalAdded,
    privateDrawings,
    transfersTotal,
    txCount,
    ...getGoldMonthlyResult(state, monthKey),
    topExpenses,
    incomeByCategory,
  };
}

export interface MonthlyCashflowPoint {
  monthKey: string;
  income: number;
  expense: number;
  net: number;
}

/**
 * Single-pass aggregation across the requested month window.
 */
export function getRecentCashflowSeries(
  state: BookkeepingState,
  monthsCount = 6,
  anchorMonth?: string
): MonthlyCashflowPoint[] {
  const endMonth = anchorMonth || monthKeyOf(toDateInputValue());
  const bucketMap = new Map<string, { income: number; expense: number }>();
  const orderedKeys: string[] = [];

  for (let i = monthsCount - 1; i >= 0; i--) {
    const mk = shiftMonthKey(endMonth, -i);
    orderedKeys.push(mk);
    bucketMap.set(mk, { income: 0, expense: 0 });
  }

  for (const tx of state.transactions) {
    if (tx.voided) continue;
    const mk = monthKeyOf(tx.date);
    const bucket = bucketMap.get(mk);
    if (!bucket || isCashAdjustment(tx)) continue;
    if (tx.kind === 'masuk') bucket.income += tx.amount;
    else if (tx.kind === 'keluar') bucket.expense += tx.amount;
  }

  return orderedKeys.map((mk) => {
    const b = bucketMap.get(mk)!;
    return {
      monthKey: mk,
      income: b.income,
      expense: b.expense,
      net: b.income - b.expense,
    };
  });
}

export interface BusinessReminder {
  id: string;
  urgency: 'mendesak' | 'rutin';
  tone: 'danger' | 'warning' | 'positive' | 'neutral';
  label: string;
  title: string;
  detail: string;
  actionView: 'aset' | 'laporan' | 'riwayat' | 'catat' | 'emas';
  actionSubTab?: AppSubTab;
  actionLabel: string;
}

export function buildBusinessReminders(state: BookkeepingState): BusinessReminder[] {
  const items: BusinessReminder[] = [];
  const today = toDateInputValue();
  const prevMonth = shiftMonthKey(monthKeyOf(today), -1);
  const totalCash = getTotalCash(state);

  // Urgent 0: Conflicting gold sales from multi-device merge (excluded from cash & profit)
  const { conflictSales } = resolveGold(state);
  if (conflictSales.length > 0) {
    items.push({
      id: 'rem_gold_conflict',
      urgency: 'mendesak',
      tone: 'danger',
      label: 'Mendesak · Emas',
      title: `${conflictSales.length} penjualan emas bentrok (tidak dihitung)`,
      detail: 'Buka Beli Emas lalu tab Disimpan untuk membatalkan catatan yang salah.',
      actionView: 'emas',
      actionLabel: 'Periksa Emas',
    });
  }

  // Urgent 1: Overdue receivables (active only)
  const overdueRec = state.debts.filter((d) => {
    if (!isDebtActive(d)) return false;
    const rem = d.totalAmount - getDebtPaidAmount(d.payments);
    return d.direction === 'piutang' && rem > 0 && daysFromToday(d.dueDate) < 0;
  });
  if (overdueRec.length > 0) {
    const total = overdueRec.reduce((s, d) => s + (d.totalAmount - getDebtPaidAmount(d.payments)), 0);
    items.push({
      id: 'rem_overdue_rec',
      urgency: 'mendesak',
      tone: 'danger',
      label: 'Mendesak · Piutang',
      title: `${overdueRec.length} pelanggan melewati jatuh tempo (${formatRp(total)})`,
      detail: 'Kirim pengingat lembut agar perputaran kas toko tetap lancar.',
      actionView: 'aset',
      actionSubTab: 'hutang',
      actionLabel: 'Lihat Tagihan',
    });
  }

  // Urgent 2: Payables due within 7 days (active only)
  const dueSoonPay = state.debts.filter((d) => {
    if (!isDebtActive(d)) return false;
    const rem = d.totalAmount - getDebtPaidAmount(d.payments);
    return d.direction === 'hutang' && rem > 0 && daysFromToday(d.dueDate) <= 7;
  });
  if (dueSoonPay.length > 0) {
    const totalDue = dueSoonPay.reduce((s, d) => s + (d.totalAmount - getDebtPaidAmount(d.payments)), 0);
    const enough = totalCash >= totalDue;
    items.push({
      id: 'rem_due_pay',
      urgency: 'mendesak',
      tone: enough ? 'warning' : 'danger',
      label: 'Mendesak · Tagihan',
      title: enough
        ? `Tagihan 7 hari ke depan: ${formatRp(totalDue)}`
        : `Kas kurang untuk tagihan minggu ini (${formatRp(totalDue)})`,
      detail: enough
        ? `Saldo kas (${formatRp(totalCash)}) cukup menutup tagihan dekat.`
        : `Percepat penagihan piutang atau tunda ambil pribadi sementara.`,
      actionView: 'aset',
      actionSubTab: 'hutang',
      actionLabel: 'Kelola Tagihan',
    });
  }

  // Urgent 3: Low stock items
  const lowStock = state.inventory.filter((i) => isActiveRecord(i) && i.stock <= i.minStock);
  if (lowStock.length > 0) {
    items.push({
      id: 'rem_low_stock',
      urgency: 'mendesak',
      tone: 'warning',
      label: 'Mendesak · Stok',
      title: `${lowStock.length} barang / bahan mulai menipis`,
      detail: `${lowStock
        .slice(0, 2)
        .map((i) => i.name)
        .join(', ')}${lowStock.length > 2 ? ', dll.' : ''}`,
      actionView: 'aset',
      actionSubTab: 'stok',
      actionLabel: 'Cek Stok',
    });
  }

  // Routine 1: Slow-moving stock (> 60 days)
  const slowMoving = state.inventory.filter(
    (i) =>
      isActiveRecord(i) &&
      i.group === 'barang_dagangan' &&
      i.stock > 0 &&
      daysFromToday(i.lastMovedDate) <= -60
  );
  if (slowMoving.length > 0) {
    const tiedUp = slowMoving.reduce((s, i) => s + i.stock * i.costPrice, 0);
    items.push({
      id: 'rem_slow_stock',
      urgency: 'rutin',
      tone: 'neutral',
      label: 'Rutin · Perputaran Stok',
      title: `${slowMoving.length} barang jarang bergerak (${formatRp(tiedUp)})`,
      detail: `Pertimbangkan pajang ulang atau paket promo untuk "${slowMoving[0].name}".`,
      actionView: 'aset',
      actionSubTab: 'stok',
      actionLabel: 'Tinjau Barang',
    });
  }

  // Routine 2: Reconciliation reminder (> 7 days since last check)
  const latestRec = [...state.reconciliations].sort((a, b) => b.date.localeCompare(a.date))[0];
  if (!latestRec || daysFromToday(latestRec.date) < -7) {
    items.push({
      id: 'rem_reconcile',
      urgency: 'rutin',
      tone: 'neutral',
      label: 'Rutin · Verifikasi',
      title: 'Waktunya cek saldo nyata di laci & rekening',
      detail: latestRec
        ? `Pemeriksaan terakhir ${formatRp(latestRec.actualBalance)} pada ${latestRec.date}.`
        : 'Biasakan cek saldo seminggu sekali agar angka aplikasi tetap akurat.',
      actionView: 'laporan',
      actionSubTab: 'rekonsiliasi',
      actionLabel: 'Cocokkan Kas',
    });
  }

  // Routine 3: Previous month not locked yet
  const prevHasTx =
    state.transactions.some((t) => !t.voided && monthKeyOf(t.date) === prevMonth) ||
    getGoldLedger(state).some((g) => g.status === 'Aktif' && monthKeyOf(g.date) === prevMonth);
  const prevClosed = state.closedMonths.some(
    (m) => m.monthKey === prevMonth && isMonthClosedEntry(m)
  );
  if (prevHasTx && !prevClosed) {
    items.push({
      id: 'rem_close_prev',
      urgency: 'rutin',
      tone: 'neutral',
      label: 'Rutin · Tutup Buku',
      title: 'Laporan bulan lalu belum dikunci',
      detail: 'Setelah dicek rapi, kunci bulan lalu agar angka riwayat tidak berubah tanpa sengaja.',
      actionView: 'laporan',
      actionLabel: 'Buka Laporan',
    });
  }

  return items;
}

export interface StrategicRecommendation {
  id: string;
  theme: string;
  headline: string;
  action: string;
  basis: string;
}

export function buildStrategicRecommendations(
  state: BookkeepingState,
  monthKey: string
): StrategicRecommendation[] {
  const recs: StrategicRecommendation[] = [];
  const current = getMonthlySummary(state, monthKey);
  const prev = getMonthlySummary(state, shiftMonthKey(monthKey, -1));
  const totalCash = getTotalCash(state);
  const totalInv = getTotalInventoryValue(state);
  const totalRec = getTotalReceivables(state);

  // 1. Service vs Retail mix
  if (current.incomeTotal > 0) {
    const serviceShare = Math.round((current.serviceIncome / current.incomeTotal) * 100);
    if (serviceShare >= 35) {
      recs.push({
        id: 'strat_service_mix',
        theme: 'Layanan Unggulan',
        headline: `Jasa perawatan menyumbang ${serviceShare}% pemasukan bulan ini`,
        action:
          'Pertahankan margin sehat dari layanan cuci/poles/rhodium — tawarkan kartu langganan perawatan berkala ke setiap pembeli retail.',
        basis: `Jasa ${formatRp(current.serviceIncome)} dari total masuk ${formatRp(current.incomeTotal)}`,
      });
    } else if (current.retailIncome > 0) {
      recs.push({
        id: 'strat_upsell_service',
        theme: 'Peluang Pendapatan',
        headline: `Porsi jasa perawatan masih ${serviceShare}% dari pemasukan`,
        action:
          'Tambahkan penawaran "peremajaan/sepuh ulang" saat pelanggan mengambil atau membeli perhiasan untuk menambah pemasukan tanpa beli stok mahal.',
        basis: `Retail ${formatRp(current.retailIncome)} vs Jasa ${formatRp(current.serviceIncome)}`,
      });
    }
  }

  // 2. Cost structure / biggest expense
  if (current.topExpenses.length > 0) {
    const top = current.topExpenses[0];
    recs.push({
      id: 'strat_cost_focus',
      theme: 'Pengendalian Biaya',
      headline: `${top.category} menjadi pos keluar terbesar (${top.share}%)`,
      action:
        top.category === 'Belanja Stok Barang' || top.category === 'Bahan Perawatan & Kemasan'
          ? 'Pastikan belanja stok mengikuti barang yang cepat laku agar kas tidak tertahan di etalase.'
          : 'Tinjau ulang efisiensi pos ini atau bandingkan vendor untuk menjaga keuntungan bersih.',
      basis: `Total ${formatRp(top.amount)} dari pengeluaran ${formatRp(current.expenseTotal)}`,
    });
  }

  // 3. Cash reserve & safe owner drawing
  const estimatedMonthlyOp = Math.max(current.operatingExpense, prev.operatingExpense, 1);
  const reserveMonths = totalCash / estimatedMonthlyOp;
  if (current.operatingExpense > 0 || prev.operatingExpense > 0) {
    recs.push({
      id: 'strat_reserve',
      theme: 'Ketahanan Kas',
      headline:
        reserveMonths >= 2
          ? `Cadangan kas cukup menutup sekitar ${reserveMonths.toFixed(1).replace('.', ',')} bulan biaya rutin`
          : 'Cadangan kas di bawah 2 bulan biaya rutin toko',
      action:
        reserveMonths >= 2
          ? 'Posisi aman untuk mulai menyisihkan dana pengembangan atau restok barang terlaris secara terukur.'
          : 'Tahan pengambilan pribadi (prive) besar sementara dan kumpulkan dana darurat minimal 2 bulan biaya rutin.',
      basis: `Kas siap pakai ${formatRp(totalCash)} · Estimasi biaya rutin ${formatRp(estimatedMonthlyOp)}/bln`,
    });
  }

  // 4. Slow-moving inventory & receivables release
  const slowItems = state.inventory.filter(
    (i) =>
      isActiveRecord(i) &&
      i.group === 'barang_dagangan' &&
      i.stock > 0 &&
      daysFromToday(i.lastMovedDate) <= -60
  );
  if (slowItems.length > 0 || totalRec > 0) {
    const tiedUp = slowItems.reduce((s, i) => s + i.stock * i.costPrice, 0);
    if (tiedUp > 0 || totalRec > totalCash * 0.2) {
      recs.push({
        id: 'strat_capital_release',
        theme: 'Perputaran Modal',
        headline: `Modal yang bisa segera dicairkan: ${formatRp(tiedUp + totalRec)}`,
        action:
          'Prioritaskan penagihan piutang pelanggan dan buat promo bundling perawatan gratis untuk barang lama yang mengendap.',
        basis: `Piutang ${formatRp(totalRec)} · Stok lambat ${formatRp(tiedUp)} · Total stok ${formatRp(totalInv)}`,
      });
    }
  }

  // 5. Fallback encouraging empty recommendation
  if (recs.length === 0) {
    recs.push({
      id: 'strat_start',
      theme: 'Langkah Awal',
      headline: 'Terus catat transaksi harian agar rekomendasi makin tajam',
      action:
        'Catat minimal 1 minggu transaksi masuk, keluar, dan stok agar sistem bisa memetakan sumber untung terbesar dan batas aman kas Anda.',
      basis: 'Data masih terbatas pada bulan ini',
    });
  }

  return recs;
}

/** Uang hari ini. Modal, ambil pribadi, dan emas dipisah dari usaha agar perubahan kas terlihat utuh. */
export function getDayCash(state: BookkeepingState, day: string) {
  let masuk = 0;
  let keluar = 0;
  let modal = 0;
  let prive = 0;
  let penyesuaian = 0;
  for (const tx of getActiveTransactions(state.transactions)) {
    if (tx.date !== day) continue;
    if (isCashAdjustment(tx)) penyesuaian += tx.kind === 'masuk' ? tx.amount : -tx.amount;
    else if (tx.kind === 'masuk') masuk += tx.amount;
    else if (tx.kind === 'keluar') keluar += tx.amount;
    else if (tx.kind === 'modal') modal += tx.amount;
    else if (tx.kind === 'prive') prive += tx.amount;
  }
  const emas = getGoldLedger(state)
    .filter((row) => row.status === 'Aktif' && row.date === day)
    .reduce((sum, row) => sum + row.amount, 0);
  return { masuk, keluar, modal, prive, emas, penyesuaian };
}

/** Buku berisi catatan asli (transaksi atau emas) dan cadangan terakhir sudah lewat 3 hari atau belum ada. */
export function needsBackupReminder(state: BookkeepingState, lastBackupDay: string | null): boolean {
  if (state.usingSampleData) return false;
  if (
    state.transactions.length === 0 &&
    state.goldItems.length === 0 &&
    state.inventory.length === 0 &&
    state.fixedAssets.length === 0
  ) return false;
  return !lastBackupDay || daysFromToday(lastBackupDay) <= -3;
}

export type RecentActivity = { date: string; createdAt: string } & (
  | { source: 'tx'; tx: Transaction }
  | { source: 'emas'; row: GoldLedgerRow }
);

/** Catatan terakhir Beranda: transaksi dan uang emas yang dihitung, terbaru di atas. */
export function getRecentActivity(state: BookkeepingState, limit = 5): RecentActivity[] {
  return [
    ...getActiveTransactions(state.transactions).map(
      (tx): RecentActivity => ({ source: 'tx', tx, date: tx.date, createdAt: tx.createdAt })
    ),
    ...getGoldLedger(state)
      .filter((row) => row.status === 'Aktif')
      .map((row): RecentActivity => ({ source: 'emas', row, date: row.date, createdAt: row.createdAt })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}
