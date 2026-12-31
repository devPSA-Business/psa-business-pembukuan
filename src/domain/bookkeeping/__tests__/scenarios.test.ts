// Skenario penerimaan dengan angka yang bisa dicocokkan. Kode = nomor di laporan uji.
import { CURRENT_SCHEMA_VERSION } from '../../../types/bookkeeping';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { BookkeepingState } from '../../../types/bookkeeping';
import { createEmptyState } from '../../../data/seedData';
import { getAccountBalance, getTotalPayables, getTotalReceivables } from '../../../utils/analytics';
import { BookkeepingAction, applyBookkeepingAction } from '../reducer';
import { mergeBackups } from '../merge';
import { createBackupEnvelope } from '../migrations';
import { readBackupText } from '../backupPreview';
import { getGoldLedger, resolveGold } from '../gold';
import { STORAGE_KEY, loadStateFromStorage, saveStateToStorage } from '../storage';

let clock = Date.parse('2026-12-11T00:00:00.000Z');
beforeAll(() => void vi.useFakeTimers({ toFake: ['Date'] }));
afterAll(() => void vi.useRealTimers());
afterEach(() => void vi.unstubAllGlobals());
const tick = () => vi.setSystemTime((clock += 1000));

const DAY = '2026-12-10';

function run(state: BookkeepingState, action: BookkeepingAction) {
  tick();
  return applyBookkeepingAction(state, action);
}
function ok(state: BookkeepingState, action: BookkeepingAction) {
  const res = run(state, action);
  if (!res.feedback.ok) throw new Error(res.feedback.message);
  return { state: res.state, id: res.feedback.createdId ?? '' };
}
/** Aksi harus ditolak dan data tidak berubah sama sekali. */
function rejected(state: BookkeepingState, action: BookkeepingAction) {
  const res = run(state, action);
  expect(res.feedback.ok).toBe(false);
  expect(res.state).toBe(state);
}

const book = () => createEmptyState();
const acc = (s: BookkeepingState, i = 0) => s.accounts[i].id;
const bal = (s: BookkeepingState, i = 0) => getAccountBalance(s, acc(s, i)) - s.accounts[i].openingBalance;
const stockOf = (s: BookkeepingState, id: string) => s.inventory.find((i) => i.id === id)!.stock;

const money = (s: BookkeepingState, kind: 'masuk' | 'keluar', amount: number, extra: object = {}): BookkeepingAction => ({
  type: 'transaction/add',
  input: { date: DAY, kind, category: kind === 'masuk' ? 'Penjualan' : 'Operasional', amount, accountId: acc(s), ...extra },
});
const item = (s: BookkeepingState, stock: number) =>
  ok(s, {
    type: 'inventory/add',
    item: { name: 'Cincin', group: 'barang_dagangan', stock, unit: 'pcs', minStock: 1, costPrice: 1000, lastMovedDate: DAY },
  });
const debt = (s: BookkeepingState, direction: 'piutang' | 'hutang', total: number) =>
  ok(s, {
    type: 'debt/add',
    input: { direction, counterparty: 'Ani', title: 'Gelang', totalAmount: total, createdDate: DAY, dueDate: '2026-12-31' },
  });
const pay = (s: BookkeepingState, debtId: string, amount: number): BookkeepingAction => ({
  type: 'debt/recordPayment',
  input: { debtId, amount, date: DAY, accountId: acc(s) },
});
const goldInput = (s: BookkeepingState, ...costs: number[]) => ({
  date: DAY,
  accountId: acc(s),
  items: costs.map((cost, i) => ({ description: `Emas ${i + 1}`, cost })),
});
const lock = (s: BookkeepingState) => ok(s, { type: 'month/toggleClosure', monthKey: '2026-12' }).state;

describe('T - transaksi dan arus kas', () => {
  it('T1 masuk 100rb, keluar 30rb: saldo +70rb', () => {
    let s = ok(book(), money(book(), 'masuk', 100_000)).state;
    s = ok(s, money(s, 'keluar', 30_000)).state;
    expect(bal(s)).toBe(70_000);
  });
  it('T2 edit nominal dan pindah akun menghitung ulang kedua saldo', () => {
    const a = ok(book(), money(book(), 'masuk', 100_000));
    const s = ok(a.state, { type: 'transaction/update', id: a.id, patch: { amount: 40_000, accountId: acc(a.state, 1) } }).state;
    expect([bal(s, 0), bal(s, 1)]).toEqual([0, 40_000]);
  });
  it('T3 batal: saldo kembali, catatan tetap ada, batal kedua ditolak', () => {
    const a = ok(book(), money(book(), 'masuk', 100_000));
    const s = ok(a.state, { type: 'transaction/void', id: a.id, reason: 'salah' }).state;
    expect(bal(s)).toBe(0);
    expect(s.transactions).toHaveLength(1);
    rejected(s, { type: 'transaction/void', id: a.id, reason: 'lagi' });
  });
  it('T4 pindah saldo tidak mengubah total', () => {
    const b = book();
    const s = ok(b, {
      type: 'transaction/add',
      input: { date: DAY, kind: 'transfer', category: 'Pindah Saldo', amount: 25_000, accountId: acc(b, 0), toAccountId: acc(b, 1) },
    }).state;
    expect([bal(s, 0), bal(s, 1)]).toEqual([-25_000, 25_000]);
  });
  it('T5 bulan ditutup: tambah, ubah, batal ditolak', () => {
    const a = ok(book(), money(book(), 'masuk', 100_000));
    const s = lock(a.state);
    rejected(s, money(s, 'masuk', 1));
    rejected(s, { type: 'transaction/update', id: a.id, patch: { amount: 1 } });
    rejected(s, { type: 'transaction/update', id: a.id, patch: { date: '2027-01-02' } });
    rejected(s, { type: 'transaction/void', id: a.id, reason: 'x' });
  });
});

describe('S - stok', () => {
  const sale = (s: BookkeepingState, id: string, quantity: number) =>
    money(s, 'masuk', 5000, { inventoryItemId: id, quantity });

  it('S1 jual sampai habis boleh, lewat dari itu ditolak', () => {
    const i = item(book(), 3);
    const s = ok(i.state, sale(i.state, i.id, 3)).state;
    expect(stockOf(s, i.id)).toBe(0);
    rejected(s, sale(s, i.id, 1));
  });
  it('S2 edit jumlah penjualan lama mengikuti angka baru, melebihi stok ditolak', () => {
    const i = item(book(), 10);
    const a = ok(i.state, sale(i.state, i.id, 2));
    const s = ok(a.state, { type: 'transaction/update', id: a.id, patch: { quantity: 5 } }).state;
    expect(stockOf(s, i.id)).toBe(5);
    rejected(s, { type: 'transaction/update', id: a.id, patch: { quantity: 11 } });
  });
  it('S3 penyesuaian stok tercatat sebagai mutasi dan tidak bisa membuat minus', () => {
    const i = item(book(), 10);
    const s = ok(i.state, { type: 'inventory/adjustStock', id: i.id, delta: -4, reason: 'opname', note: 'hitung fisik' }).state;
    expect(stockOf(s, i.id)).toBe(6);
    expect(s.stockMovements!.at(-1)).toMatchObject({ delta: -4, reason: 'opname' });
    rejected(s, { type: 'inventory/adjustStock', id: i.id, delta: -7 });
  });
});

describe('U - utang dan piutang', () => {
  it.each(['piutang', 'hutang'] as const)('U1 %s: cicil, lunas, tidak boleh lebih bayar', (direction) => {
    const d = debt(book(), direction, 100_000);
    const total = direction === 'piutang' ? getTotalReceivables : getTotalPayables;
    let s = ok(d.state, pay(d.state, d.id, 40_000)).state;
    expect(total(s)).toBe(60_000);
    rejected(s, pay(s, d.id, 60_001));
    s = ok(s, pay(s, d.id, 60_000)).state;
    expect(total(s)).toBe(0);
    expect(bal(s)).toBe(direction === 'piutang' ? 100_000 : -100_000);
  });
  it('U2 batal pembayaran mengembalikan sisa tagihan', () => {
    const d = debt(book(), 'piutang', 100_000);
    const p = ok(d.state, pay(d.state, d.id, 40_000));
    const s = ok(p.state, { type: 'transaction/void', id: p.id, reason: 'salah' }).state;
    expect([getTotalReceivables(s), bal(s)]).toEqual([100_000, 0]);
  });
  it('U3 catatan berpembayaran tidak bisa dihapus, hanya dibatalkan', () => {
    const d = debt(book(), 'piutang', 100_000);
    const s = ok(d.state, pay(d.state, d.id, 40_000)).state;
    rejected(s, { type: 'debt/delete', id: d.id });
    const c = ok(s, { type: 'debt/cancel', id: d.id }).state;
    expect([getTotalReceivables(c), bal(c)]).toEqual([0, 40_000]);
    rejected(c, pay(c, d.id, 1));
  });
  it('U4 dibatalkan di HP A, dicicil belakangan di HP B: tetap batal, uang tetap tercatat, ada peringatan', () => {
    const d = debt(book(), 'piutang', 100_000);
    const a = ok(d.state, { type: 'debt/cancel', id: d.id, reason: 'batal pesan' }).state;
    const b = ok(d.state, pay(d.state, d.id, 40_000)).state; // jam lebih baru
    for (const res of [mergeBackups(a, b), mergeBackups(b, a)]) {
      expect(res.mergedState.debts[0]).toMatchObject({ status: 'dibatalkan', cancelReason: 'batal pesan' });
      expect(bal(res.mergedState)).toBe(40_000);
      expect(res.warnings.map((w) => w.code)).toContain('debt_cancel_conflict');
    }
  });
});

describe('E - emas', () => {
  it('E1 beli dua, jual satu, barang tidak bisa dijual dua kali', () => {
    const b = book();
    let s = ok(b, { type: 'gold/buy', input: goldInput(b, 500_000, 300_000) }).state;
    const id = s.goldItems[0].id;
    const sell: BookkeepingAction = { type: 'gold/sell', input: { date: DAY, accountId: acc(s, 1), itemIds: [id], amount: 600_000 } };
    s = ok(s, sell).state;
    expect([bal(s, 0), bal(s, 1), resolveGold(s).held.length]).toEqual([-800_000, 600_000, 1]);
    rejected(s, sell);
    rejected(s, { type: 'gold/voidItem', id });
    expect(s.transactions).toHaveLength(0);
  });
  it('E2 beli-langsung-jual yang gagal di penjualan tidak menyisakan pembelian', () => {
    const b = book();
    rejected(b, { type: 'gold/buyAndSell', input: goldInput(b, 500_000), sale: { accountId: 'tidak-ada', amount: 1 } });
  });
  it('E3 batal jual lalu batal beli: saldo nol, riwayat tetap dua baris', () => {
    const b = book();
    const r = ok(b, { type: 'gold/buyAndSell', input: goldInput(b, 500_000), sale: { accountId: acc(b), amount: 550_000 } });
    let s = ok(r.state, { type: 'gold/voidSale', id: r.id }).state;
    s = ok(s, { type: 'gold/voidItem', id: s.goldItems[0].id }).state;
    expect(bal(s)).toBe(0);
    expect(getGoldLedger(s).map((x) => x.status)).toEqual(['Batal', 'Batal']);
  });
});

describe('G - gabung dua HP', () => {
  it('G1 transaksi dari dua HP terkumpul, digabung ulang tidak menggandakan', () => {
    const a = ok(book(), money(book(), 'masuk', 100_000)).state;
    const base = { ...a, transactions: [] };
    const b = ok(base, money(base, 'keluar', 30_000)).state;
    const once = mergeBackups(a, b).mergedState;
    const twice = mergeBackups(once, b).mergedState;
    expect([twice.transactions.length, bal(twice)]).toEqual([2, 70_000]);
  });
  it('G2 barang terakhir terjual di dua HP: keduanya disimpan, stok -1 dan DIPERINGATKAN', () => {
    const i = item(book(), 1);
    const sell = () => ok(i.state, money(i.state, 'masuk', 5000, { inventoryItemId: i.id, quantity: 1 })).state;
    const res = mergeBackups(sell(), sell());
    expect(stockOf(res.mergedState, i.id)).toBe(-1);
    expect(res.warnings.map((w) => w.code)).toContain('negative_stock');
  });
  it('G3 opname barang yang sama di dua HP menjumlahkan koreksi (maka opname di satu HP saja)', () => {
    const i = item(book(), 10);
    const count8 = () => ok(i.state, { type: 'inventory/adjustStock', id: i.id, delta: -2, reason: 'opname' }).state;
    const res = mergeBackups(count8(), count8());
    expect(stockOf(res.mergedState, i.id)).toBe(6);
    expect(res.warnings.map((w) => w.code)).toContain('multi_device_stock');
  });
});

describe('C - cadangan, data rusak, simpan gagal', () => {
  const stubStorage = (raw: string | null, failWith?: Error) => {
    const map = new Map<string, string>(raw === null ? [] : [[STORAGE_KEY, raw]]);
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => {
        if (failWith) throw failWith;
        map.set(k, v);
      },
      removeItem: (k: string) => void map.delete(k),
    });
    return map;
  };

  it('C1 cadangan lalu baca kembali: semua bagian sama', () => {
    let s = item(book(), 5).state;
    const d = debt(s, 'piutang', 10_000);
    s = ok(d.state, pay(d.state, d.id, 4000)).state;
    s = ok(s, { type: 'gold/buy', input: goldInput(s, 500_000) }).state;
    s = ok(s, {
      type: 'asset/add',
      asset: { name: 'Etalase', category: 'Display', purchaseDate: DAY, purchasePrice: 1, condition: 'Baik' },
    }).state;
    const read = readBackupText(JSON.stringify(createBackupEnvelope(s)));
    expect(read.ok && JSON.parse(JSON.stringify(read.state))).toEqual(JSON.parse(JSON.stringify(s)));
  });
  it.each([
    ['terpotong', (t: string) => t.slice(0, t.length / 2)],
    ['versi lebih baru', (t: string) => t.replace(`"schemaVersion":${CURRENT_SCHEMA_VERSION}`, '"schemaVersion":99')],
    ['akun hilang', (t: string) => t.replace(/"accountId":"[^"]+"/, '"accountId":"hilang"')],
  ])('C2 file %s ditolak, data asli tidak ditimpa', (_label, damage) => {
    const a = ok(book(), money(book(), 'masuk', 1000)).state;
    const bad = damage(JSON.stringify(createBackupEnvelope(a)));
    expect(readBackupText(bad).ok).toBe(false);
    const map = stubStorage(bad);
    expect(loadStateFromStorage(createEmptyState()).recovery?.raw).toBe(bad);
    expect(map.get(STORAGE_KEY)).toBe(bad);
  });
  it('C3 penyimpanan penuh dilaporkan gagal dengan saran unduh cadangan', async () => {
    stubStorage(null, new DOMException('penuh', 'QuotaExceededError'));
    await expect(saveStateToStorage(book())).resolves.toMatchObject({
      ok: false,
      error: expect.stringContaining('penuh'),
    });
  });
});

describe('P - angka di UJI-HP.md', () => {
  it('P1 urutan langkah pemilik menghasilkan saldo yang tertulis', () => {
    const empty = book();
    let a: BookkeepingState = {
      ...empty,
      accounts: empty.accounts.map((x, i) => (i === 0 ? { ...x, openingBalance: 1_000_000 } : x)),
    };
    const cash = (s: BookkeepingState) => getAccountBalance(s, acc(s));
    const step = (action: BookkeepingAction) => {
      const r = ok(a, action);
      a = r.state;
      return r.id;
    };
    step(money(a, 'masuk', 100_000));
    expect(cash(a)).toBe(1_100_000);
    const out = step(money(a, 'keluar', 30_000));
    expect(cash(a)).toBe(1_070_000);
    step({ type: 'transaction/void', id: out, reason: 'uji' });
    expect(cash(a)).toBe(1_100_000);
    const i = item(a, 2);
    a = i.state;
    rejected(a, money(a, 'masuk', 50_000, { inventoryItemId: i.id, quantity: 3 }));
    step(money(a, 'masuk', 50_000, { inventoryItemId: i.id, quantity: 2 }));
    expect([cash(a), stockOf(a, i.id)]).toEqual([1_150_000, 0]);
    const d = debt(a, 'piutang', 100_000);
    a = d.state;
    step(pay(a, d.id, 40_000));
    expect([cash(a), getTotalReceivables(a)]).toEqual([1_190_000, 60_000]);
    step({ type: 'gold/buy', input: goldInput(a, 500_000) });
    expect(cash(a)).toBe(690_000);
    step({ type: 'gold/sell', input: { date: DAY, accountId: acc(a), itemIds: [a.goldItems[0].id], amount: 600_000 } });
    expect(cash(a)).toBe(1_290_000);
    step(money(a, 'masuk', 10_000));
    expect(cash(a)).toBe(1_300_000);

    // HP B baru menerima file, mencatat, lalu mengirim balik.
    let b = mergeBackups(book(), a).mergedState;
    expect(cash(b)).toBe(1_300_000);
    b = ok(b, money(b, 'masuk', 5_000)).state;
    a = mergeBackups(a, b).mergedState;
    a = mergeBackups(a, b).mergedState;
    expect(cash(a)).toBe(1_305_000);

    step({ type: 'debt/cancel', id: d.id });
    b = ok(b, pay(b, d.id, 10_000)).state;
    a = mergeBackups(a, b).mergedState;
    expect([cash(a), getTotalReceivables(a), a.debts[0].status]).toEqual([1_315_000, 0, 'dibatalkan']);
  });
});
