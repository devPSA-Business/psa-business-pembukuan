import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CATEGORIES_BY_KIND,
  defaultSubcategory,
  requiresSubcategoryChoice,
  KIND_LABELS,
  searchCategoryPaths,
} from '../../data/categories';
import { useBookkeeping } from '../../context/BookkeepingContext';
import {
  InventoryItem, QuickEntryPreset, Transaction, TransactionKind } from '../../types/bookkeeping';
import {
  formatInputDigits,
  formatRp,
  isActiveRecord,
  monthKeyOf,
  parseNumericInput,
  toDateInputValue,
} from '../../utils/format';
import { defaultAccountFor } from '../../utils/defaultAccount';
import { suggestAmount } from '../../utils/suggestAmount';
import { validateTransactionInput } from '../../domain/bookkeeping/validators';
import { negativeBalanceWarning } from '../../domain/bookkeeping/negativeBalance';
import { getStockDeltaForTransaction } from '../../domain/bookkeeping/reducer';
import { EntryDraft, readEntryDraft, writeEntryDraft } from '../../utils/entryDraft';
import { getContactSuggestions } from '../../utils/contacts';

export type EntryMode = 'cepat' | 'lengkap';

export interface FavoriteEntry {
  kind: TransactionKind;
  category: string;
  subcategory: string;
  accountId: string;
  count: number;
}

/** Hanya transaksi 120 hari terakhir yang dipakai untuk menentukan "Sering dipakai". */
const FAVORITE_WINDOW_DAYS = 120;
const FAVORITE_LIMIT = 6;

interface UseTransactionEntryFormOptions {
  preset?: QuickEntryPreset | null;
  editTx?: Transaction | null;
  onClearPreset?: () => void;
  onSuccess?: (result: { kind: TransactionKind; label: string; amount: number; isEdit: boolean }) => void;
  active?: boolean;
  /** Pertahankan isian yang belum disimpan saat pindah halaman (halaman Catat). */
  keepDraft?: boolean;
}

export function useTransactionEntryForm({
  preset,
  editTx,
  onClearPreset,
  onSuccess,
  active = true,
  keepDraft = false,
}: UseTransactionEntryFormOptions) {
  const { state, derived, addTransaction, updateTransaction, undoTransaction, isMonthClosed, notify } =
    useBookkeeping();

  const [initial] = useState(() => (keepDraft ? readEntryDraft() : null));
  const [entryMode, setEntryMode] = useState<EntryMode>(initial?.entryMode ?? 'cepat');
  const [finderQuery, setFinderQuery] = useState('');
  const [kind, setKind] = useState<TransactionKind>(initial?.kind ?? 'masuk');
  const [category, setCategory] = useState(initial?.category ?? CATEGORIES_BY_KIND.masuk[0].name);
  const [subcategory, setSubcategory] = useState(initial?.subcategory ?? defaultSubcategory('masuk', CATEGORIES_BY_KIND.masuk[0].name));
  const [amountInput, setAmountInput] = useState(initial?.amountInput ?? '');
  // Akun mengikuti jenis + kategori, kecuali pengguna sudah memilihnya sendiri.
  // Saat koreksi, akun tercatat tidak pernah diganti otomatis.
  const stateRef = useRef(state);
  stateRef.current = state;
  const accountPickedRef = useRef(Boolean(initial?.accountId));
  const [accountId, setAccountId] = useState(
    () => initial?.accountId || defaultAccountFor(state, kind, category)
  );
  const followAccount = useCallback((nextKind: TransactionKind, nextCategory: string) => {
    if (!editTx && !accountPickedRef.current) {
      setAccountId(defaultAccountFor(stateRef.current, nextKind, nextCategory));
    }
  }, [editTx]);
  const pickAccount = (id: string) => {
    accountPickedRef.current = true;
    setAccountId(id);
  };
  const [toAccountId, setToAccountId] = useState(
    initial?.toAccountId ||
      state.accounts.find((a) => a.id !== accountId)?.id ||
      ''
  );
  const [date, setDate] = useState(initial?.date ?? toDateInputValue());
  const [counterparty, setCounterparty] = useState(initial?.counterparty ?? '');
  const [reference, setReference] = useState(initial?.reference ?? '');
  const [note, setNote] = useState(initial?.note ?? '');
  const [inventoryItemId, setInventoryItemId] = useState(initial?.inventoryItemId ?? '');
  const [quantityInput, setQuantityInput] = useState(initial?.quantityInput ?? '1');
  // Nominal yang diketik sendiri tidak boleh ditimpa saran, walau angkanya kebetulan sama.
  const amountTypedRef = useRef(initial?.amountTyped ?? false);
  const [error, setError] = useState('');
  const [presetNotice, setPresetNotice] = useState('');

  const hasDraft = Boolean(amountInput || counterparty || reference || note || inventoryItemId);

  useEffect(() => {
    if (!keepDraft) return;
    writeEntryDraft(
      hasDraft
        ? {
            kind,
            category,
            subcategory,
            amountInput,
            accountId,
            toAccountId,
            date: date === toDateInputValue() ? undefined : date,
            counterparty,
            reference,
            note,
            inventoryItemId,
            quantityInput,
            entryMode,
            amountTyped: amountTypedRef.current,
          }
        : null
    );
  }, [keepDraft, hasDraft, kind, category, subcategory, amountInput, accountId, toAccountId, date,
    counterparty, reference, note, inventoryItemId, quantityInput, entryMode]);

  const clearForm = useCallback(() => {
    amountTypedRef.current = false;
    setAmountInput('');
    setCounterparty('');
    setReference('');
    setNote('');
    setInventoryItemId('');
    setQuantityInput('1');
    setDate(toDateInputValue());
    setFinderQuery('');
    setPresetNotice('');
    setError('');
    if (requiresSubcategoryChoice(kind, category)) setSubcategory('');
    accountPickedRef.current = false;
    followAccount(kind, category);
  }, [kind, category, followAccount]);

  /** Kosongkan atas permintaan pengguna, dengan kesempatan mengembalikan isian. */
  const clearFormWithUndo = () => {
    const snapshot: EntryDraft = {
      kind, category, subcategory, amountInput, accountId, toAccountId, counterparty,
      reference, note, inventoryItemId, quantityInput, entryMode,
      date: date === toDateInputValue() ? undefined : date,
      amountTyped: amountTypedRef.current,
    };
    clearForm();
    notify('Isian dikosongkan.', 'success', {
      label: 'Urungkan',
      onClick: () => {
        // Draf ditulis juga agar kembali walau halaman sudah ditinggalkan.
        if (keepDraft) writeEntryDraft(snapshot);
        setKind(snapshot.kind);
        setCategory(snapshot.category);
        setSubcategory(snapshot.subcategory);
        amountTypedRef.current = snapshot.amountTyped ?? false;
        setAmountInput(snapshot.amountInput);
        pickAccount(snapshot.accountId);
        setToAccountId(snapshot.toAccountId);
        setCounterparty(snapshot.counterparty);
        setReference(snapshot.reference);
        setNote(snapshot.note);
        setInventoryItemId(snapshot.inventoryItemId);
        setQuantityInput(snapshot.quantityInput);
        setEntryMode(snapshot.entryMode);
        setDate(snapshot.date ?? toDateInputValue());
      },
    });
  };

  // Sync preset or editTx when opened or updated
  useEffect(() => {
    if (!active) return;
    setError('');
    setFinderQuery('');

    if (editTx) {
      setPresetNotice('');
      setKind(editTx.kind);
      const cats = CATEGORIES_BY_KIND[editTx.kind];
      const matchedCat = cats.find((c) => c.name === editTx.category) || cats[0];
      setCategory(editTx.category || matchedCat.name);
      // Koreksi tidak boleh mengisi sub-kategori yang dulu memang kosong.
      setSubcategory(editTx.subcategory || '');
      amountTypedRef.current = false;
      setAmountInput(formatInputDigits(String(editTx.amount)));
      setAccountId(editTx.accountId);
      setToAccountId(
        editTx.toAccountId || state.accounts.find((a) => a.id !== editTx.accountId)?.id || ''
      );
      setDate(editTx.date);
      setCounterparty(editTx.counterparty || '');
      setReference(editTx.reference || '');
      setNote(editTx.note || '');
      setInventoryItemId(editTx.inventoryItemId || '');
      setQuantityInput(editTx.quantity ? String(editTx.quantity) : '1');
      setEntryMode(
        editTx.counterparty || editTx.reference || editTx.note || editTx.inventoryItemId
          ? 'lengkap'
          : 'cepat'
      );
      return;
    }

    if (!preset) return;
    const nextKind = preset.kind || 'masuk';
    const cats = CATEGORIES_BY_KIND[nextKind];
    const matchedCat =
      (preset.category && cats.find((c) => c.name === preset.category)) || cats[0];
    const matchedSub =
      (preset.subcategory && matchedCat.subcategories.includes(preset.subcategory)
        ? preset.subcategory
        : defaultSubcategory(nextKind, matchedCat.name)) || '';
    accountPickedRef.current = Boolean(preset.accountId);
    const firstAcc = preset.accountId || defaultAccountFor(stateRef.current, nextKind, matchedCat.name);
    setKind(nextKind);
    setCategory(matchedCat.name);
    setSubcategory(matchedSub);
    setAccountId(firstAcc);
    setToAccountId(state.accounts.find((a) => a.id !== firstAcc)?.id || '');
    // Jangan hapus nominal yang sudah diketik pengguna dari halaman sebelumnya; ganti jenis/kategori saja.
    if (!amountInput.trim()) setAmountInput('');
    setPresetNotice(
      amountInput.trim()
        ? 'Nominal dari isian sebelumnya tetap dipertahankan. Periksa kembali sebelum Simpan.'
        : ''
    );
    setDate(toDateInputValue());
    setCounterparty('');
    setReference('');
    setNote('');
    setInventoryItemId('');
    setQuantityInput('1');
    setEntryMode('cepat');
    onClearPreset?.();
  }, [active, preset, editTx, state.accounts, onClearPreset]);

  // Keep valid accounts selected if accounts list changes
  useEffect(() => {
    if (!state.accounts.some((a) => a.id === accountId) && state.accounts[0]) {
      setAccountId(state.accounts[0].id);
    }
    if (
      (!toAccountId || toAccountId === accountId || !state.accounts.some((a) => a.id === toAccountId)) &&
      state.accounts.length > 1
    ) {
      setToAccountId(state.accounts.find((a) => a.id !== accountId)?.id || '');
    }
  }, [state.accounts, accountId, toAccountId]);

  const finderHits = useMemo(() => searchCategoryPaths(finderQuery), [finderQuery]);

  // "Sering dipakai": kombinasi jenis + kategori + sub-kategori yang paling sering dicatat belakangan ini.
  const favorites = useMemo<FavoriteEntry[]>(() => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - FAVORITE_WINDOW_DAYS);
    const cutoffKey = toDateInputValue(cutoff);
    const groups = new Map<string, FavoriteEntry & { lastAt: string }>();
    for (const t of state.transactions) {
      if (t.voided || t.kind !== kind || !t.subcategory || t.date < cutoffKey) continue;
      if (!state.accounts.some((a) => a.id === t.accountId)) continue;
      const key = `${t.category}|${t.subcategory}`;
      const prev = groups.get(key);
      if (!prev) {
        groups.set(key, {
          kind: t.kind,
          category: t.category,
          subcategory: t.subcategory,
          accountId: t.accountId,
          count: 1,
          lastAt: t.createdAt,
        });
      } else {
        prev.count += 1;
        if (t.createdAt > prev.lastAt) {
          prev.lastAt = t.createdAt;
          prev.accountId = t.accountId;
        }
      }
    }
    const validCategories = new Set(CATEGORIES_BY_KIND[kind].map((c) => c.name));
    return [...groups.values()]
      .filter((g) => validCategories.has(g.category))
      .sort((a, b) => b.count - a.count || b.lastAt.localeCompare(a.lastAt))
      .slice(0, FAVORITE_LIMIT)
      .map(({ lastAt: _lastAt, ...rest }) => rest);
  }, [state.transactions, state.accounts, kind]);

  const applyFavorite = useCallback(
    (fav: FavoriteEntry) => {
      setCategory(fav.category);
      setSubcategory(fav.subcategory);
      accountPickedRef.current = false;
      if (!editTx && state.accounts.some((a) => a.id === fav.accountId)) {
        setAccountId(fav.accountId);
        if (kind === 'transfer' && toAccountId === fav.accountId) {
          setToAccountId(state.accounts.find((a) => a.id !== fav.accountId)?.id || '');
        }
      }
      setInventoryItemId('');
      setQuantityInput('1');
      setError('');
    },
    [editTx, state.accounts, kind, toAccountId]
  );
  const categories = CATEGORIES_BY_KIND[kind];
  const activeCategoryObj = categories.find((c) => c.name === category) || categories[0];

  // Pembayaran bon barang: stok sudah dipotong saat piutang dicatat.
  const paysGoodsDebt = Boolean(
    editTx?.debtId && state.debts.some((d) => d.id === editTx.debtId && d.inventoryItemId)
  );
  const canLinkStock =
    !paysGoodsDebt &&
    ((kind === 'masuk' && activeCategoryObj.name === 'Penjualan Retail Perhiasan') ||
      (kind === 'keluar' &&
        (Boolean(activeCategoryObj.isStockPurchase) || Boolean(activeCategoryObj.isReturn))));

  const linkedInventoryItem = useMemo(
    () => (inventoryItemId ? state.inventory.find((i) => i.id === inventoryItemId) : undefined),
    [state.inventory, inventoryItemId]
  );

  // Saat koreksi, dampak catatan lama dibalik dulu (sama dengan reducer) sebelum stok dibandingkan.
  const availableStock = linkedInventoryItem
    ? linkedInventoryItem.stock -
      (editTx && editTx.inventoryItemId === linkedInventoryItem.id ? getStockDeltaForTransaction(editTx) : 0)
    : 0;

  const contactSuggestions = useMemo(
    () => getContactSuggestions(state),
    [state.contacts, state.transactions, state.debts, state.goldItems]
  );

  const handleKindChange = useCallback(
    (nextKind: TransactionKind) => {
      if (editTx?.debtId && nextKind !== editTx.kind) {
        setError('Jenis transaksi yang terhubung dengan utang/piutang tidak dapat diubah.');
        return;
      }
      setKind(nextKind);
      const nextCat = CATEGORIES_BY_KIND[nextKind][0];
      setCategory(nextCat.name);
      followAccount(nextKind, nextCat.name);
      setSubcategory(defaultSubcategory(nextKind, nextCat.name));
      if (nextKind === 'transfer' && (!toAccountId || toAccountId === accountId)) {
        setToAccountId(state.accounts.find((a) => a.id !== accountId)?.id || '');
      }
      setInventoryItemId('');
      setQuantityInput('1');
      setError('');
    },
    [editTx, toAccountId, accountId, state.accounts]
  );

  const handleCategoryPick = useCallback(
    (catName: string) => {
      setCategory(catName);
      followAccount(kind, catName);
      setSubcategory(defaultSubcategory(kind, catName));
      setInventoryItemId('');
      setQuantityInput('1');
      setError('');
    },
    [kind, followAccount]
  );

  const unitPriceOf = (item: InventoryItem) =>
    kind === 'masuk' || activeCategoryObj.isReturn ? item.sellPrice || item.costPrice : item.costPrice;

  // Dasar saran terakhir. Disinkronkan lewat efek agar draf, urungkan, dan koreksi ikut tercakup;
  // nilai lama dipertahankan saat kolom jumlah kosong sesaat atau barang dilepas.
  const lastQtyRef = useRef(1);
  const lastPriceRef = useRef(0);
  useEffect(() => {
    const qty = Number(quantityInput);
    if (Number.isInteger(qty) && qty > 0) lastQtyRef.current = qty;
    const item = state.inventory.find((i) => i.id === inventoryItemId);
    if (item) lastPriceRef.current = unitPriceOf(item);
  }, [quantityInput, inventoryItemId, kind, activeCategoryObj.isReturn, state.inventory]);

  const typeAmount = (next: string) => {
    amountTypedRef.current = next !== '';
    setAmountInput(next);
  };

  const applySuggestion = (item: InventoryItem, qty: number) => {
    if (amountTypedRef.current) return;
    const suggested = suggestAmount(
      parseNumericInput(amountInput),
      lastPriceRef.current,
      lastQtyRef.current,
      unitPriceOf(item),
      qty
    );
    if (suggested !== null) setAmountInput(suggested > 0 ? formatInputDigits(String(suggested)) : '');
  };

  const handleQuantityChange = (next: string) => {
    setQuantityInput(next);
    const item = state.inventory.find((i) => i.id === inventoryItemId);
    if (item) applySuggestion(item, Number(next));
  };

  const handleInventoryPick = (nextItemId: string) => {
    setInventoryItemId(nextItemId);
    setError('');
    const item = state.inventory.find((i) => i.id === nextItemId && isActiveRecord(i));
    if (item) applySuggestion(item, Math.max(1, Number(quantityInput) || 1));
  };

  const handleQuickJump = useCallback(
    (hit: { kind: TransactionKind; category: string; subcategory: string }) => {
      if (editTx?.debtId && hit.kind !== editTx.kind) {
        setError('Jenis transaksi yang terhubung dengan utang/piutang tidak dapat diubah.');
        return;
      }
      setKind(hit.kind);
      setCategory(hit.category);
      followAccount(hit.kind, hit.category);
      setSubcategory(hit.subcategory);
      if (hit.kind === 'transfer' && (!toAccountId || toAccountId === accountId)) {
        setToAccountId(state.accounts.find((a) => a.id !== accountId)?.id || '');
      }
      setFinderQuery('');
      setError('');
    },
    [editTx, toAccountId, accountId, state.accounts]
  );

  const amount = parseNumericInput(amountInput);
  const currentAccountBalance = accountId ? derived.accountBalances[accountId] ?? 0 : 0;
  const effectiveBalance =
    editTx &&
    editTx.accountId === accountId &&
    (editTx.kind === 'keluar' || editTx.kind === 'prive' || editTx.kind === 'transfer')
      ? currentAccountBalance + editTx.amount
      : currentAccountBalance;

  const isOutflow = kind === 'keluar' || kind === 'prive' || kind === 'transfer';
  const willGoNegative = !editTx && isOutflow && amount > 0 && amount > effectiveBalance;
  const monthLocked = isMonthClosed(monthKeyOf(date));

  const buildPayload = () => {
    const parsedQty = Number(quantityInput);
    const shouldAttachStock = Boolean(canLinkStock && linkedInventoryItem);
    const keepingLegacyOrphan = Boolean(
      canLinkStock &&
        editTx?.inventoryItemId &&
        inventoryItemId === editTx.inventoryItemId &&
        !linkedInventoryItem
    );
    return {
      date,
      kind,
      category: activeCategoryObj.name,
      subcategory: editTx ? subcategory : subcategory || undefined,
      amount,
      accountId,
      toAccountId: kind === 'transfer' ? toAccountId : undefined,
      counterparty: editTx ? counterparty.trim() : counterparty.trim() || undefined,
      reference: editTx ? reference.trim() : reference.trim() || undefined,
      note: editTx ? note.trim() : note.trim() || undefined,
      inventoryItemId: shouldAttachStock
        ? linkedInventoryItem!.id
        : keepingLegacyOrphan
          ? editTx!.inventoryItemId
          : editTx
            ? ''
            : undefined,
      quantity: shouldAttachStock
        ? parsedQty
        : keepingLegacyOrphan
          ? editTx!.quantity
          : undefined,
      unitCost: shouldAttachStock
        ? editTx && editTx.inventoryItemId === linkedInventoryItem!.id && editTx.unitCost !== undefined
          ? editTx.unitCost
          : linkedInventoryItem!.costPrice
        : keepingLegacyOrphan
          ? editTx!.unitCost
          : undefined,
      isReturn: Boolean(activeCategoryObj.isReturn) || undefined,
    };
  };

  // Koreksi bisa membuat akun minus dari banyak arah (uang masuk dikecilkan, akun atau
  // jenis diganti), jadi hasilnya dicoba dulu pada buku tanpa menyimpan.
  const correctionWarning = editTx
    ? negativeBalanceWarning(state, { type: 'transaction/update', id: editTx.id, patch: buildPayload() })
    : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = buildPayload();

    const openDetailsIfNeeded = (msg: string) => {
      if (/stok|unit|modal satuan/i.test(msg)) setEntryMode('lengkap');
    };

    const validation = validateTransactionInput(payload, state, {
      editingId: editTx?.id,
    });
    if (!validation.ok) {
      openDetailsIfNeeded(validation.error);
      setError(validation.error);
      return;
    }

    const legacyWithoutSub = Boolean(
      editTx && !editTx.subcategory && editTx.category === activeCategoryObj.name
    );
    if (requiresSubcategoryChoice(kind, activeCategoryObj.name) && !subcategory && !legacyWithoutSub) {
      setError('Pilih jenis barang yang terjual di bagian Sub-kategori.');
      return;
    }

    if (editTx) {
      const res = updateTransaction(editTx.id, payload, { silentError: true });
      if (!res.ok) {
        const msg = res.error || 'Gagal menyimpan koreksi transaksi.';
        openDetailsIfNeeded(msg);
        setError(msg);
        return;
      }
      onSuccess?.({
        kind,
        label: subcategory || activeCategoryObj.name,
        amount,
        isEdit: true,
      });
      return;
    }

    const res = addTransaction(payload, { silentError: true });
    if (!res.ok) {
      const msg = res.error || 'Gagal menyimpan transaksi.';
      openDetailsIfNeeded(msg);
      setError(msg);
      return;
    }

    const savedId = res.txId;
    notify(
      `Tersimpan di ${KIND_LABELS[kind]} → ${subcategory || activeCategoryObj.name} (${formatRp(amount)}).`,
      'success',
      savedId
        ? {
            label: 'Urungkan',
            onClick: () => undoTransaction(savedId),
          }
        : undefined
    );
    setAmountInput('');
    setCounterparty('');
    setReference('');
    setNote('');
    clearForm();
    onSuccess?.({
      kind,
      label: subcategory || activeCategoryObj.name,
      amount,
      isEdit: false,
    });
  };

  return {
    accounts: state.accounts,
    entryMode,
    setEntryMode,
    finderQuery,
    setFinderQuery,
    finderHits,
    favorites,
    applyFavorite,
    kind,
    category,
    subcategory,
    setSubcategory,
    categories,
    activeCategoryObj,
    amountInput,
    setAmountInput: typeAmount,
    accountId,
    setAccountId: pickAccount,
    toAccountId,
    setToAccountId,
    date,
    setDate,
    counterparty,
    setCounterparty,
    reference,
    setReference,
    note,
    setNote,
    inventoryItems: state.inventory.filter(isActiveRecord),
    canLinkStock,
    inventoryItemId,
    handleInventoryPick,
    quantityInput,
    setQuantityInput: handleQuantityChange,
    linkedInventoryItem,
    availableStock,
    linkedUnitPrice: linkedInventoryItem ? unitPriceOf(linkedInventoryItem) : 0,
    contactSuggestions,
    error,
    setError,
    presetNotice,
    clearPresetNotice: () => setPresetNotice(''),
    effectiveBalance,
    willGoNegative,
    correctionWarning,
    monthLocked,
    isDebtLinked: Boolean(editTx?.debtId),
    handleKindChange,
    handleCategoryPick,
    handleQuickJump,
    handleSubmit,
    hasDraft,
    clearForm: clearFormWithUndo,
    // Koreksi mempertahankan modal satuan lama agar pratinjau sama dengan yang disimpan.
    linkedUnitCost:
      editTx && editTx.inventoryItemId === linkedInventoryItem?.id && editTx.unitCost !== undefined
        ? editTx.unitCost
        : linkedInventoryItem?.costPrice ?? 0,
  };
}
