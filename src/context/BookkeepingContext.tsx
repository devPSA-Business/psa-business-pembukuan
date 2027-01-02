import { monthCsvPeriod, CsvPeriod } from '../utils/csv';
import { buildTransactionsCsv } from '../utils/transactionsCsv';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getGoldLedger, getHeldGoldValue } from '../domain/bookkeeping/gold';
import {
  Account,
  BookkeepingState,
  Contact,
  FixedAsset,
  InventoryItem,
  Transaction,
} from '../types/bookkeeping';
import { createEmptyState, createSampleState } from '../data/seedData';
import {
  downloadFile,
  isActiveRecord,
  isMonthClosedEntry,
  monthKeyOf,
  shareFile,
  toDateInputValue,
} from '../utils/format';
import {
  BusinessReminder,
  buildBusinessReminders,
  getAllAccountBalances,
  getTotalFixedAssetsValue,
  getTotalInventoryValue,
  getTotalPayables,
  getTotalReceivables,
} from '../utils/analytics';
import { BookkeepingAction, applyBookkeepingAction } from '../domain/bookkeeping/reducer';
import { negativeBalanceWarning } from '../domain/bookkeeping/negativeBalance';
import {
  AddDebtInput, DebtCorrection,
  ReconcileAccountInput,
  RecordDebtPaymentInput,
} from '../domain/bookkeeping/validators';
import {
  createBackupEnvelope,
  parseAndMigrateBookkeepingData,
} from '../domain/bookkeeping/migrations';
import {
  commitBookReplacement,
  keepRawCopy,
  readPreRestore,
  STORAGE_KEY,
  loadStateFromStorage,
  markBackupDone,
  markMergeDone,
  readLastBackupDate,
  readLastMergeDate,
  saveStateToStorage,
} from '../domain/bookkeeping/storage';
import { isOwnBook, planUndo } from '../domain/bookkeeping/disposable';
import { readStrayCopy, watchBookStore } from '../domain/bookkeeping/bookStore';
import { writeEntryDraft } from '../utils/entryDraft';
import { ToastAction, useToast } from './ToastContext';

export interface BookkeepingDerived {
  accountBalances: Record<string, number>;
  totalCash: number;
  totalInventoryValue: number;
  totalFixedAssetsValue: number;
  totalGoldValue: number;
  totalReceivables: number;
  totalPayables: number;
  netWorth: number;
  reminders: BusinessReminder[];
  urgentRemindersCount: number;
  lowStockCount: number;
  assetAlertCount: number;
  /** Jumlah pengingat tagihan (piutang lewat jatuh tempo / hutang segera jatuh tempo). */
  dueDebtsCount: number;
}

export interface OnboardingOptions {
  mode: 'empty' | 'sample';
  businessName: string;
  openingBalances?: {
    tunai?: number;
    bank?: number;
    ewallet?: number;
  };
}

interface BookkeepingContextValue {
  state: BookkeepingState;
  derived: BookkeepingDerived;
  storageWarning: string | null;
  /** true bila simpan terakhir gagal: catatan masih di layar, belum di perangkat. */
  saveFailed: boolean;
  /** Jalankan setelah catatan terakhir benar-benar tersimpan. Tidak dijalankan bila simpan gagal terus. */
  afterSaved: (fn: () => void) => void;
  retrySave: () => void;
  /** true jika buku yang sama diubah di tab/jendela lain; penyimpanan ditahan agar data tidak tertimpa. */
  externalChange: boolean;
  isFirstRun: boolean;
  lastBackupAt: string | null;
  lastMergeAt: string | null;
  dispatch: (action: BookkeepingAction, options?: { silentError?: boolean }) => { ok: boolean; error?: string; createdId?: string; reference?: string };
  notify: (text: string, tone?: 'success' | 'warning' | 'error', action?: ToastAction) => void;
  isMonthClosed: (monthKey: string) => boolean;
  completeOnboarding: (options: OnboardingOptions) => void;
  dismissOnboarding: () => void;

  // Transactions
  addTransaction: (tx: Omit<Transaction, 'id' | 'createdAt'>, options?: { silentError?: boolean }) => { ok: boolean; error?: string; txId?: string };
  updateTransaction: (id: string, patch: Partial<Omit<Transaction, 'id' | 'createdAt'>>, options?: { silentError?: boolean }) => { ok: boolean; error?: string };
  voidTransaction: (id: string, reason: string) => boolean;
  /** Batal dari notifikasi simpan: tanpa dialog, jadi peringatan saldo minus muncul sesudahnya. */
  undoTransaction: (id: string) => void;

  // Debts & Receivables
  addDebt: (input: AddDebtInput, options?: { silentError?: boolean }) => { ok: boolean; error?: string };
  recordDebtPayment: (input: RecordDebtPaymentInput, options?: { silentError?: boolean }) => { ok: boolean; error?: string };
  correctDebt: (id: string, input: DebtCorrection) => { ok: boolean; error?: string };
  cancelDebt: (id: string, reason?: string) => boolean;
  deleteDebt: (id: string) => boolean;

  // Inventory
  addInventoryItem: (item: Omit<InventoryItem, 'id'>) => boolean;
  updateInventoryItem: (id: string, patch: Partial<Omit<InventoryItem, 'id'>>) => boolean;
  adjustInventoryStock: (
    id: string,
    delta: number,
    options?: { reason?: 'adjust' | 'opname'; note?: string }
  ) => boolean;
  deleteInventoryItem: (id: string) => boolean;

  // Fixed Assets
  addFixedAsset: (asset: Omit<FixedAsset, 'id'>, paidFromAccountId?: string) => boolean;
  updateFixedAsset: (id: string, patch: Partial<Omit<FixedAsset, 'id'>>) => boolean;
  deleteFixedAsset: (id: string) => void;

  // Accounts
  addAccount: (account: Omit<Account, 'id'>) => boolean;
  updateAccount: (id: string, patch: Partial<Omit<Account, 'id'>>) => boolean;

  // Reconciliation & Month Close
  reconcileAccount: (input: ReconcileAccountInput) => boolean;
  toggleMonthClosure: (monthKey: string, note?: string) => void;

  // Contacts (Pelanggan & Supplier)
  addContact: (contact: Omit<Contact, 'id'>) => boolean;
  updateContact: (id: string, patch: Partial<Omit<Contact, 'id'>>) => boolean;
  deleteContact: (id: string) => void;

  // Data Management
  updateBusinessName: (name: string) => void;
  exportTransactionsCSV: (filter?: string | CsvPeriod) => void;
  exportBackupJSON: () => void;
  shareBackupJSON: () => Promise<void>;
  /** Mengganti seluruh buku dengan cadangan yang sudah dikonfirmasi setelah tersimpan di perangkat. */
  restoreBackup: (next: BookkeepingState) => Promise<{ ok: boolean; error?: string }>;
  /** Menerapkan hasil penggabungan Smart Merge dengan snapshot preRestore otomatis. */
  mergeBackup: (merged: BookkeepingState) => Promise<{ ok: boolean; error?: string }>;
  preRestoreAt: string | null;
  undoRestore: () => Promise<{ ok: boolean; error?: string }>;
  /** Terisi bila data asli tidak bisa dibaca (mode pemulihan). */
  recovery: { raw: string | null; reason: string } | null;
  /** Keluar dari mode pemulihan dengan buku kosong. */
  startEmptyFromRecovery: (rawDownloaded: boolean) => Promise<{ ok: boolean; error?: string }>;
  loadSampleData: () => void;
  resetToEmpty: () => void;
}

const STALE_MESSAGE = 'Buku ini diubah di tab lain. Muat ulang dulu; isian ini belum disimpan.';

const BookkeepingContext = createContext<BookkeepingContextValue | null>(null);

export function BookkeepingProvider({ children }: { children: React.ReactNode }) {
  const { notify, clearErrors, clearSuccess } = useToast();
  const initialRef = useRef<ReturnType<typeof loadStateFromStorage> | null>(null);
  if (initialRef.current === null) {
    initialRef.current = loadStateFromStorage(createSampleState());
  }

  const [state, setState] = useState<BookkeepingState>(initialRef.current.state);
  const stateRef = useRef<BookkeepingState>(state);
  stateRef.current = state;
  const lastCommittedStateRef = useRef<BookkeepingState | null>(null);

  const [isFirstRun, setIsFirstRun] = useState<boolean>(initialRef.current.isFirstRun);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(() => readLastBackupDate());
  const [lastMergeAt, setLastMergeAt] = useState<string | null>(() => readLastMergeDate());
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [externalChange, setExternalChange] = useState(false);
  const externalChangeRef = useRef(false);
  const initNoticeShownRef = useRef(false);
  const [recovery, setRecovery] = useState(initialRef.current.recovery ?? null);
  const recoveryRef = useRef(recovery);
  const [preRestoreAt, setPreRestoreAt] = useState<string | null>(() => readPreRestore()?.savedAt ?? null);

  // Surface migration / corrupt-storage notices once on mount
  useEffect(() => {
    if (initNoticeShownRef.current) return;
    initNoticeShownRef.current = true;
    if (readStrayCopy()) notify('Ada catatan dari versi lama yang belum masuk. Buka Pengaturan.', 'warning');
    const notice = initialRef.current?.notice;
    if (notice) {
      notify(notice.message, notice.tone);
      if (notice.tone === 'error') setStorageWarning(notice.message);
    }
  }, [notify]);

  // Deteksi buku yang sama dibuka & diubah di tab/jendela lain.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      // Termasuk penghapusan data dari tab lain (key null = seluruh penyimpanan dikosongkan).
      if (e.key === STORAGE_KEY || e.key === null) {
        externalChangeRef.current = true;
        setExternalChange(true);
      }
    };
    window.addEventListener('storage', onStorage);
    const unwatch = watchBookStore({
      external: () => {
        externalChangeRef.current = true;
        setExternalChange(true);
      },
      error: () => {
        const message = 'Gagal menyimpan data ke perangkat ini. Segera unduh cadangan JSON di Pengaturan.';
        setStorageWarning(message);
        notify(message, 'error');
      },
    });
    return () => {
      window.removeEventListener('storage', onStorage);
      unwatch();
    };
  }, [notify]);

  // Hanya anggap data tersimpan setelah transaksi penyimpanan benar-benar selesai.
  const saveAttemptRef = useRef(0);
  const [saveFailed, setSaveFailed] = useState(false);
  const saveFailedRef = useRef(false);
  const afterSavedRef = useRef<{ minAttempt: number; fn: () => void }[]>([]);
  const afterSaved = useCallback((fn: () => void) => {
    // Hanya simpan yang dimulai sesudah pendaftaran yang memuat catatan ini.
    afterSavedRef.current.push({ minAttempt: saveAttemptRef.current + 1, fn });
  }, []);
  // Selama buku diganti, perubahan baru ditolak agar tidak tertimpa isi pengganti.
  const replacingRef = useRef(false);
  const persist = useCallback(
    function persist() {
      // Jangan menimpa data yang baru disimpan dari tab lain.
      if (externalChangeRef.current || replacingRef.current) return;
      const attempt = ++saveAttemptRef.current;
      void saveStateToStorage(stateRef.current).then((res) => {
        // Abaikan hasil simpan lama bila state yang lebih baru sudah mulai disimpan.
        if (attempt !== saveAttemptRef.current) return;
        if (!res.ok) {
          saveFailedRef.current = true;
          setSaveFailed(true);
          setStorageWarning(res.error);
          clearSuccess();
          // Catatan masih ada di layar: mencatat ulang akan menggandakannya.
          notify(`${res.error} Catatan terakhir BELUM tersimpan. Jangan catat ulang atau tutup aplikasi.`, 'error', {
            label: 'Coba simpan lagi',
            onClick: persist,
          });
        } else {
          if (saveFailedRef.current) clearErrors();
          saveFailedRef.current = false;
          setSaveFailed(false);
          setStorageWarning(null);
          const ready = afterSavedRef.current.filter((w) => w.minAttempt <= attempt);
          afterSavedRef.current = afterSavedRef.current.filter((w) => w.minAttempt > attempt);
          ready.forEach((w) => w.fn());
        }
      });
    },
    [notify, clearErrors, clearSuccess]
  );

  useEffect(() => {
    // State yang baru saja disimpan secara atomik tidak perlu ditulis ulang oleh efek.
    if (isFirstRun || recoveryRef.current || lastCommittedStateRef.current === state) {
      // Hasil simpan yang lebih lama tidak boleh lagi mengubah status.
      saveAttemptRef.current++;
      return;
    }
    persist();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, isFirstRun, recovery]);

  const commitReplacement = useCallback(async (...args: Parameters<typeof commitBookReplacement>) => {
    replacingRef.current = true;
    try {
      await commitBookReplacement(...args);
      // Buku sudah diganti: catatan yang menunggu tersimpan tidak ikut terbawa.
      afterSavedRef.current = [];
      saveFailedRef.current = false;
      setSaveFailed(false);
    } finally {
      replacingRef.current = false;
    }
  }, []);

  const dispatch = useCallback(
    (action: BookkeepingAction, options?: { silentError?: boolean }): { ok: boolean; error?: string; createdId?: string; reference?: string } => {
      // Jangan pernah menyatakan "tersimpan" bila penyimpanan sedang dihentikan.
      if (externalChangeRef.current) {
        if (!options?.silentError) notify(STALE_MESSAGE, 'error');
        return { ok: false, error: STALE_MESSAGE };
      }
      if (replacingRef.current) {
        const error = 'Buku sedang diganti. Tunggu sebentar, lalu simpan lagi.';
        if (!options?.silentError) notify(error, 'error');
        return { ok: false, error };
      }
      const result = applyBookkeepingAction(stateRef.current, action);
      if (result.feedback.ok) {
        stateRef.current = result.state;
        setState(result.state);
      }
      if (result.feedback.message && !(options?.silentError && !result.feedback.ok)) {
        notify(result.feedback.message, result.feedback.tone);
      }
      return {
        ok: result.feedback.ok,
        error: result.feedback.ok ? undefined : result.feedback.message,
        createdId: result.feedback.createdId,
        reference: result.feedback.reference,
      };
    },
    [notify]
  );

  const isMonthClosed = useCallback(
    (monthKey: string) =>
      state.closedMonths.some((m) => m.monthKey === monthKey && isMonthClosedEntry(m)),
    [state.closedMonths]
  );

  // Pengingat bergantung tanggal: hitung ulang saat hari berganti walau data tidak berubah.
  const [today, setToday] = useState(() => toDateInputValue());
  useEffect(() => {
    const refresh = () => setToday(toDateInputValue());
    const timer = window.setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  const derived = useMemo<BookkeepingDerived>(() => {
    const accountBalances = getAllAccountBalances(state);
    const totalCash = Object.values(accountBalances).reduce((s, b) => s + b, 0);
    const totalInventoryValue = getTotalInventoryValue(state);
    const totalFixedAssetsValue = getTotalFixedAssetsValue(state);
    const totalReceivables = getTotalReceivables(state);
    const totalPayables = getTotalPayables(state);
    const totalGoldValue = getHeldGoldValue(state);
    const netWorth =
      totalCash + totalInventoryValue + totalReceivables + totalFixedAssetsValue - totalPayables +
      totalGoldValue;
    const reminders = buildBusinessReminders(state);
    const urgentRemindersCount = reminders.filter((r) => r.urgency === 'mendesak').length;
    const lowStockCount = state.inventory.filter(
      (i) => isActiveRecord(i) && i.stock <= i.minStock
    ).length;
    const dueDebtsCount = reminders.filter(
      (r) => r.id === 'rem_overdue_rec' || r.id === 'rem_due_pay'
    ).length;

    return {
      accountBalances,
      totalCash,
      totalInventoryValue,
      totalFixedAssetsValue,
      totalReceivables,
      totalPayables,
      netWorth,
      totalGoldValue,
      reminders,
      urgentRemindersCount,
      lowStockCount,
      assetAlertCount: lowStockCount + dueDebtsCount,
      dueDebtsCount,
    };
  }, [state, today]);

  const addTransaction = useCallback(
    (input: Omit<Transaction, 'id' | 'createdAt'>, options?: { silentError?: boolean }) => {
      const res = dispatch({ type: 'transaction/add', input }, options);
      return { ok: res.ok, error: res.error, txId: res.createdId };
    },
    [dispatch]
  );

  const updateTransaction = useCallback(
    (
      id: string,
      patch: Partial<Omit<Transaction, 'id' | 'createdAt'>>,
      options?: { silentError?: boolean }
    ): { ok: boolean; error?: string } => {
      const res = dispatch({ type: 'transaction/update', id, patch }, options);
      return { ok: res.ok, error: res.error };
    },
    [dispatch]
  );

  const voidTransaction = useCallback(
    (id: string, reason: string) => dispatch({ type: 'transaction/void', id, reason }).ok,
    [dispatch]
  );

  const undoTransaction = useCallback(
    (id: string) => {
      const action: BookkeepingAction = { type: 'transaction/void', id, reason: 'Diurungkan setelah simpan' };
      // Dihitung saat tombol ditekan, bukan saat notifikasi dibuat.
      const warning = negativeBalanceWarning(stateRef.current, action);
      if (dispatch(action).ok && warning) {
        notify(warning.replace('Saldo akan minus', 'Saldo sekarang minus'), 'warning');
      }
    },
    [dispatch, notify]
  );

  const addDebt = useCallback(
    (input: AddDebtInput, options?: { silentError?: boolean }) => dispatch({ type: 'debt/add', input }, options),
    [dispatch]
  );

  const recordDebtPayment = useCallback(
    (input: RecordDebtPaymentInput, options?: { silentError?: boolean }) => dispatch({ type: 'debt/recordPayment', input }, options),
    [dispatch]
  );

  const correctDebt = useCallback(
    (id: string, input: DebtCorrection) => dispatch({ type: 'debt/correct', id, input }, { silentError: true }),
    [dispatch]
  );

  const cancelDebt = useCallback(
    (id: string, reason?: string) => dispatch({ type: 'debt/cancel', id, reason }).ok,
    [dispatch]
  );

  const deleteDebt = useCallback(
    (id: string) => dispatch({ type: 'debt/delete', id }).ok,
    [dispatch]
  );

  const addInventoryItem = useCallback(
    (item: Omit<InventoryItem, 'id'>) => dispatch({ type: 'inventory/add', item }).ok,
    [dispatch]
  );

  const updateInventoryItem = useCallback(
    (id: string, patch: Partial<Omit<InventoryItem, 'id'>>) =>
      dispatch({ type: 'inventory/update', id, patch }).ok,
    [dispatch]
  );

  const adjustInventoryStock = useCallback(
    (
      id: string,
      delta: number,
      options?: { reason?: 'adjust' | 'opname'; note?: string }
    ) =>
      dispatch({
        type: 'inventory/adjustStock',
        id,
        delta,
        reason: options?.reason,
        note: options?.note,
      }).ok,
    [dispatch]
  );

  const deleteInventoryItem = useCallback(
    (id: string) => dispatch({ type: 'inventory/delete', id }).ok,
    [dispatch]
  );

  const addFixedAsset = useCallback(
    (asset: Omit<FixedAsset, 'id'>, paidFromAccountId?: string) =>
      dispatch({ type: 'asset/add', asset, paidFromAccountId }).ok,
    [dispatch]
  );

  const updateFixedAsset = useCallback(
    (id: string, patch: Partial<Omit<FixedAsset, 'id'>>) =>
      dispatch({ type: 'asset/update', id, patch }).ok,
    [dispatch]
  );

  const deleteFixedAsset = useCallback(
    (id: string) => {
      dispatch({ type: 'asset/delete', id });
    },
    [dispatch]
  );

  const addAccount = useCallback(
    (account: Omit<Account, 'id'>) => dispatch({ type: 'account/add', account }).ok,
    [dispatch]
  );

  const updateAccount = useCallback(
    (id: string, patch: Partial<Omit<Account, 'id'>>) =>
      dispatch({ type: 'account/update', id, patch }).ok,
    [dispatch]
  );

  const reconcileAccount = useCallback(
    (input: ReconcileAccountInput) => dispatch({ type: 'reconciliation/record', input }).ok,
    [dispatch]
  );

  const toggleMonthClosure = useCallback(
    (monthKey: string, note?: string) => {
      dispatch({ type: 'month/toggleClosure', monthKey, note });
    },
    [dispatch]
  );

  const addContact = useCallback(
    (contact: Omit<Contact, 'id'>) => dispatch({ type: 'contact/add', contact }).ok,
    [dispatch]
  );

  const updateContact = useCallback(
    (id: string, patch: Partial<Omit<Contact, 'id'>>) =>
      dispatch({ type: 'contact/update', id, patch }).ok,
    [dispatch]
  );

  const deleteContact = useCallback(
    (id: string) => {
      dispatch({ type: 'contact/delete', id });
    },
    [dispatch]
  );

  const updateBusinessName = useCallback(
    (name: string) => {
      dispatch({ type: 'business/rename', name });
    },
    [dispatch]
  );

  const exportTransactionsCSV = useCallback(
    (filter?: string | CsvPeriod) => {
      const period = typeof filter === 'string' ? monthCsvPeriod(filter) : filter;
      const suffix = period?.suffix || 'semua';
      downloadFile(
        `\uFEFF${buildTransactionsCsv(stateRef.current, period)}`,
        `psa-business-transaksi-${suffix}.csv`,
        'text/csv;charset=utf-8;'
      );
      notify('File CSV transaksi berhasil diunduh.');
    },
    [notify]
  );

  const exportBackupJSON = useCallback(() => {
    const envelope = createBackupEnvelope(stateRef.current);
    downloadFile(
      JSON.stringify(envelope, null, 2),
      `psa-business-cadangan-${toDateInputValue()}.json`,
      'application/json'
    );
    const now = new Date().toISOString();
    markBackupDone(now);
    setLastBackupAt(now);
    notify('Cadangan data lengkap berversi (JSON) berhasil diunduh.');
  }, [notify]);

  const shareBackupJSON = useCallback(async () => {
    const envelope = createBackupEnvelope(stateRef.current);
    const filename = `psa-business-cadangan-${toDateInputValue()}.json`;
    const content = JSON.stringify(envelope, null, 2);
    const outcome = await shareFile(content, filename, 'application/json', 'Cadangan PSA-Business');
    if (outcome === 'dibagikan') {
      const now = new Date().toISOString();
      markBackupDone(now);
      setLastBackupAt(now);
      notify('Cadangan dibagikan. Pastikan file tersimpan di tujuan yang Anda pilih.');
    } else if (outcome === 'tidak_didukung') {
      downloadFile(content, filename, 'application/json');
      const now = new Date().toISOString();
      markBackupDone(now);
      setLastBackupAt(now);
      notify('Menu Bagikan tidak tersedia di perangkat ini, cadangan diunduh sebagai file.');
    }
  }, [notify]);

  const completeOnboarding = useCallback(
    (options: OnboardingOptions) => {
      const trimmedName = options.businessName.trim() || 'PSA-Business';
      if (options.mode === 'sample') {
        const sample = createSampleState();
        sample.businessName = trimmedName;
        stateRef.current = sample;
        setState(sample);
        setIsFirstRun(false);
        notify('Data contoh siap dicoba. Kapan saja Anda bisa beralih ke buku kosong lewat Pengaturan.');
        return;
      }

      const empty = createEmptyState();
      empty.businessName = trimmedName;
      empty.accounts = empty.accounts.map((acc) => {
        if (acc.type === 'tunai') return { ...acc, openingBalance: Math.max(0, options.openingBalances?.tunai || 0) };
        if (acc.type === 'bank') return { ...acc, openingBalance: Math.max(0, options.openingBalances?.bank || 0) };
        if (acc.type === 'ewallet') return { ...acc, openingBalance: Math.max(0, options.openingBalances?.ewallet || 0) };
        return acc;
      });
      stateRef.current = empty;
      setState(empty);
      setIsFirstRun(false);
      notify(`Buku kas "${trimmedName}" siap digunakan.`);
    },
    [notify]
  );

  const dismissOnboarding = useCallback(() => {
    setIsFirstRun(false);
  }, []);

  const applyCommittedState = useCallback((next: BookkeepingState) => {
    lastCommittedStateRef.current = next;
    stateRef.current = next;
    setState(next);
    writeEntryDraft(null);
  }, []);

  const restoreBackup = useCallback(
    async (next: BookkeepingState): Promise<{ ok: boolean; error?: string }> => {
      if (externalChangeRef.current) return { ok: false, error: STALE_MESSAGE };
      const currentRecovery = recoveryRef.current;
      // Di mode pemulihan yang tampil hanyalah data contoh; jangan jadikan data contoh sebagai salinan Urungkan.
      let undoFrom = !currentRecovery && !isFirstRun ? stateRef.current : null;
      // Buku contoh/kosong tidak boleh menimpa salinan data asli yang masih tersimpan.
      const previous = readPreRestore()?.state ?? null;
      const keepUndo = !!undoFrom && !!previous && isOwnBook(previous) && planUndo(undoFrom, previous) !== 'save';
      if (keepUndo) undoFrom = null;
      if (currentRecovery?.raw && !keepRawCopy(currentRecovery.raw)) {
        const error = 'Salinan data asli belum aman. Tekan "Unduh data asli" terlebih dahulu.';
        notify(error, 'error');
        return { ok: false, error };
      }
      try {
        await commitReplacement(next, { undoFrom, clearUndo: !undoFrom && !keepUndo });
      } catch {
        const error =
          'Penyimpanan perangkat gagal. Buku sebelumnya tidak diubah; coba lagi atau unduh cadangan JSON.';
        notify(error, 'error');
        return { ok: false, error };
      }
      if (currentRecovery) {
        recoveryRef.current = null;
        setRecovery(null);
        clearErrors();
      }
      applyCommittedState(next);
      setIsFirstRun(false);
      setPreRestoreAt(readPreRestore()?.savedAt ?? null);
      setStorageWarning(null);
      notify('Cadangan berhasil dipulihkan.');
      return { ok: true };
    },
    [applyCommittedState, clearErrors, isFirstRun, notify, commitReplacement]
  );

  const mergeBackup = useCallback(
    async (merged: BookkeepingState): Promise<{ ok: boolean; error?: string }> => {
      if (externalChangeRef.current) return { ok: false, error: STALE_MESSAGE };
      let undoFrom = !isFirstRun && !recoveryRef.current ? stateRef.current : null;
      const previous = readPreRestore()?.state ?? null;
      const keepUndo = !!undoFrom && !!previous && isOwnBook(previous) && planUndo(undoFrom, previous) !== 'save';
      if (keepUndo) undoFrom = null;
      try {
        await commitReplacement(merged, { undoFrom, clearUndo: !undoFrom && !keepUndo });
      } catch {
        const error =
          'Penyimpanan perangkat gagal. Buku sebelumnya tidak diubah; coba lagi atau unduh cadangan JSON.';
        notify(error, 'error');
        return { ok: false, error };
      }
      applyCommittedState(merged);
      setIsFirstRun(false);
      setPreRestoreAt(readPreRestore()?.savedAt ?? null);
      setStorageWarning(null);
      const now = new Date().toISOString();
      markMergeDone(now);
      setLastMergeAt(now);
      notify('Data berhasil digabungkan. Salinan sebelum gabung disimpan otomatis untuk Urungkan.');
      return { ok: true };
    },
    [applyCommittedState, isFirstRun, notify, commitReplacement]
  );

  const undoRestore = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    if (externalChangeRef.current) return { ok: false, error: STALE_MESSAGE };
    const previous = readPreRestore();
    if (!previous) {
      notify('Salinan sebelum pemulihan tidak tersedia.', 'error');
      return { ok: false, error: 'Salinan sebelum pemulihan tidak tersedia.' };
    }
    try {
      await commitReplacement(previous.state, { clearUndo: true });
    } catch {
      const error = 'Gagal mengembalikan data. Salinan Urungkan tetap tersimpan; silakan coba lagi.';
      notify(error, 'error');
      return { ok: false, error };
    }
    applyCommittedState(previous.state);
    setPreRestoreAt(null);
    setStorageWarning(null);
    notify('Data sebelum pemulihan sudah dikembalikan.');
    return { ok: true };
  }, [applyCommittedState, notify, commitReplacement]);

  const startEmptyFromRecovery = useCallback(
    async (rawDownloaded: boolean): Promise<{ ok: boolean; error?: string }> => {
      const current = recoveryRef.current;
      if (current?.raw && !keepRawCopy(current.raw) && !rawDownloaded) {
        return { ok: false, error: 'Salinan data asli belum aman. Tekan "Unduh data asli" terlebih dahulu.' };
      }
      const empty = createEmptyState();
      try {
        await commitReplacement(empty, { clearUndo: true });
      } catch {
        return {
          ok: false,
          error: 'Penyimpanan perangkat gagal. Data asli tidak diubah; coba lagi.',
        };
      }
      recoveryRef.current = null;
      setRecovery(null);
      applyCommittedState(empty);
      setIsFirstRun(false);
      setPreRestoreAt(null);
      clearErrors();
      notify('Buku kosong siap digunakan.');
      return { ok: true };
    },
    [applyCommittedState, clearErrors, notify, commitReplacement]
  );

  /** Ganti seluruh buku (contoh/kosong) dengan salinan Urungkan bila ada catatan sendiri. */
  const replaceWithBackup = useCallback(
    async (next: BookkeepingState, message: string) => {
      if (externalChangeRef.current) return notify(STALE_MESSAGE, 'error');
      if (recoveryRef.current) return;
      const plan = planUndo(stateRef.current, readPreRestore()?.state ?? null);
      if (plan === 'block') {
        return notify(
          'Belum diganti: data asli Anda masih tersimpan. Buka Pengaturan, tekan "Kembalikan data sebelumnya" dulu. Catatan di data contoh akan hilang.',
          'error'
        );
      }
      const undoFrom = plan === 'save' ? stateRef.current : null;
      try {
        await commitReplacement(next, { undoFrom });
      } catch {
        notify('Penyimpanan perangkat gagal. Buku tidak diubah; coba lagi.', 'error');
        return;
      }
      applyCommittedState(next);
      setIsFirstRun(false);
      setPreRestoreAt(readPreRestore()?.savedAt ?? null);
      setStorageWarning(null);
      notify(message);
    },
    [applyCommittedState, notify, commitReplacement]
  );

  const loadSampleData = useCallback(() => {
    void replaceWithBackup(createSampleState(), 'Data contoh retail & perawatan perhiasan berhasil dimuat.');
  }, [replaceWithBackup]);

  const resetToEmpty = useCallback(() => {
    void replaceWithBackup(createEmptyState(), 'Buku kas dikosongkan. Anda siap memulai pencatatan usaha yang baru.');
  }, [replaceWithBackup]);

  const value = useMemo<BookkeepingContextValue>(
    () => ({
      state,
      derived,
      storageWarning,
      saveFailed,
      afterSaved,
      retrySave: persist,
      externalChange,
      isFirstRun,
      lastBackupAt,
      lastMergeAt,
      dispatch,
      notify,
      isMonthClosed,
      completeOnboarding,
      dismissOnboarding,
      addTransaction,
      updateTransaction,
      voidTransaction,
      undoTransaction,
      addDebt,
      recordDebtPayment,
      correctDebt,
      cancelDebt,
      deleteDebt,
      addInventoryItem,
      updateInventoryItem,
      adjustInventoryStock,
      deleteInventoryItem,
      addFixedAsset,
      updateFixedAsset,
      deleteFixedAsset,
      addAccount,
      updateAccount,
      reconcileAccount,
      toggleMonthClosure,
      addContact,
      updateContact,
      deleteContact,
      updateBusinessName,
      exportTransactionsCSV,
      exportBackupJSON,
      shareBackupJSON,
      restoreBackup,
      mergeBackup,
      preRestoreAt,
      undoRestore,
      recovery,
      startEmptyFromRecovery,
      loadSampleData,
      resetToEmpty,
    }),
    [
      state,
      derived,
      storageWarning,
      saveFailed,
      afterSaved,
      persist,
      externalChange,
      isFirstRun,
      lastBackupAt,
      lastMergeAt,
      dispatch,
      notify,
      isMonthClosed,
      completeOnboarding,
      dismissOnboarding,
      addTransaction,
      updateTransaction,
      voidTransaction,
      undoTransaction,
      addDebt,
      recordDebtPayment,
      correctDebt,
      cancelDebt,
      deleteDebt,
      addInventoryItem,
      updateInventoryItem,
      adjustInventoryStock,
      deleteInventoryItem,
      addFixedAsset,
      updateFixedAsset,
      deleteFixedAsset,
      addAccount,
      updateAccount,
      reconcileAccount,
      toggleMonthClosure,
      addContact,
      updateContact,
      deleteContact,
      updateBusinessName,
      exportTransactionsCSV,
      exportBackupJSON,
      shareBackupJSON,
      restoreBackup,
      mergeBackup,
      preRestoreAt,
      undoRestore,
      recovery,
      startEmptyFromRecovery,
      loadSampleData,
      resetToEmpty,
    ]
  );

  return <BookkeepingContext.Provider value={value}>{children}</BookkeepingContext.Provider>;
}

export function useBookkeeping() {
  const ctx = useContext(BookkeepingContext);
  if (!ctx) throw new Error('useBookkeeping must be used inside BookkeepingProvider');
  return ctx;
}

export function useBookkeepingDerived() {
  return useBookkeeping().derived;
}

export function useTransactions() {
  const { state, isMonthClosed, addTransaction, updateTransaction, voidTransaction, exportTransactionsCSV } =
    useBookkeeping();
  return {
    transactions: state.transactions,
    accounts: state.accounts,
    isMonthClosed,
    addTransaction,
    updateTransaction,
    voidTransaction,
    exportTransactionsCSV,
  };
}

export function useDebts() {
  const { state, addDebt, recordDebtPayment, correctDebt, cancelDebt, deleteDebt, isMonthClosed } = useBookkeeping();
  return {
    debts: state.debts,
    accounts: state.accounts,
    transactions: state.transactions,
    isMonthClosed,
    addDebt,
    recordDebtPayment,
    correctDebt,
    cancelDebt,
    deleteDebt,
  };
}

export function useInventory() {
  const { state, addInventoryItem, updateInventoryItem, adjustInventoryStock, deleteInventoryItem } =
    useBookkeeping();
  return {
    inventory: state.inventory,
    stockMovements: state.stockMovements,
    addInventoryItem,
    updateInventoryItem,
    adjustInventoryStock,
    deleteInventoryItem,
  };
}

export function useAccounts() {
  const { state, derived, addAccount, updateAccount } = useBookkeeping();
  return {
    accounts: state.accounts,
    accountBalances: derived.accountBalances,
    totalCash: derived.totalCash,
    addAccount,
    updateAccount,
  };
}

export function useContacts() {
  const { state, addContact, updateContact, deleteContact } = useBookkeeping();
  return {
    contacts: state.contacts,
    transactions: state.transactions,
    debts: state.debts,
    goldItems: state.goldItems,
    addContact,
    updateContact,
    deleteContact,
  };
}
