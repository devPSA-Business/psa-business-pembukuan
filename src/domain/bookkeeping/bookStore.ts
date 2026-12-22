/**
 * Penyimpanan buku di IndexedDB dengan tembolok di memori, sehingga pembacaan tetap sinkron.
 * Tanpa initBookStore() (atau bila IndexedDB tidak ada) perilakunya sama dengan localStorage.
 */
import { storageKey } from '../../utils/namespace';

const MARKER = storageKey('idb_v1');
const WIPE_PENDING = storageKey('wipe_pending_v1');
let mode: 'local' | 'idb' | 'broken' = 'local';
const cache = new Map<string, string>();
let db: IDBDatabase;
let queue: Promise<void> = Promise.resolve();
let onError: () => void = () => undefined;
let channel: BroadcastChannel | null = null;
let stray: string | null = null;

/** Sidik jari isi buku (waktu simpan diabaikan), disimpan sebagai penanda pindah. */
function fingerprint(raw: string | null): string {
  if (raw === null) return '';
  let text = raw;
  try {
    text = JSON.stringify((JSON.parse(raw) as { state?: unknown }).state) ?? raw;
  } catch {
    // Bukan JSON: pakai apa adanya.
  }
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return `${text.length}:${hash >>> 0}`;
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error('IndexedDB tidak merespons'));
    }, 5000);
    let req: IDBOpenDBRequest;
    try {
      req = indexedDB.open(storageKey('db'), 1);
    } catch (err) {
      clearTimeout(timer);
      settled = true;
      reject(err);
      return;
    }
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains('kv')) req.result.createObjectStore('kv');
    };
    req.onsuccess = () => {
      if (settled) {
        req.result.close();
        return;
      }
      settled = true;
      clearTimeout(timer);
      req.result.onversionchange = () => req.result.close();
      resolve(req.result);
    };
    req.onerror = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(req.error);
    };
  });
}

/** Selesai hanya setelah transaksi benar-benar tersimpan (commit). */
function run<T>(kind: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    let tx: IDBTransaction;
    try {
      tx = db.transaction('kv', kind);
    } catch (err) {
      reject(err);
      return;
    }
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = tx.onabort = () => reject(tx.error ?? new Error('Transaksi penyimpanan dibatalkan'));
    let req: IDBRequest<T>;
    try {
      req = op(tx.objectStore('kv'));
    } catch (err) {
      try { tx.abort(); } catch { /* transaksi sudah berakhir */ }
      reject(err);
      return;
    }
  });
}

function clearStore(): Promise<void> {
  return run('readwrite', (s) => s.clear()).then(() => undefined);
}

export async function initBookStore(keys: string[]): Promise<void> {
  let migrated = false;
  let wipePending = false;
  cache.clear();
  stray = null;
  try {
    wipePending = localStorage.getItem(WIPE_PENDING) === '1';
    migrated = !wipePending && localStorage.getItem(MARKER) !== null;
    db = await open();
    if (wipePending) {
      // Hapus total sempat tertunda karena IndexedDB mati: bersihkan sebelum membaca apa pun.
      await clearStore();
      for (const key of keys) localStorage.removeItem(key);
      localStorage.removeItem(MARKER);
      localStorage.removeItem(WIPE_PENDING);
      migrated = false;
    }
    for (const key of keys) {
      // Sebelum ditandai pindah, localStorage adalah sumber yang benar.
      const legacy = migrated ? null : localStorage.getItem(key);
      if (legacy !== null) {
        await run('readwrite', (s) => s.put(legacy, key));
        if ((await run('readonly', (s) => s.get(key))) !== legacy) throw new Error('Salinan tidak cocok');
      }
      const value: unknown = await run('readonly', (s) => s.get(key));
      if (typeof value === 'string') cache.set(key, value);
    }
    if (migrated) {
      // Versi lama (atau tab lama) masih menulis ke localStorage setelah pindah: jangan diabaikan diam-diam.
      const old = localStorage.getItem(keys[0]);
      stray = old !== null && fingerprint(old) !== localStorage.getItem(MARKER) ? old : null;
    } else {
      const mark = fingerprint(localStorage.getItem(keys[0]));
      // Bila penyimpanan penuh, kosongkan sumber lama (sudah terverifikasi) agar penanda muat.
      // Salinan lama buku (keys[0]) dipertahankan selama masih bisa.
      for (const key of [...keys].reverse()) {
        try { localStorage.setItem(MARKER, mark); break; } catch { localStorage.removeItem(key); }
      }
      localStorage.setItem(MARKER, mark);
      for (const key of keys.slice(1)) localStorage.removeItem(key);
    }
    mode = 'idb';
    channel?.close();
    if (typeof BroadcastChannel !== 'undefined') channel = new BroadcastChannel(storageKey('book'));
  } catch {
    // Sudah pindah atau masih ada hapus tertunda, tetapi IndexedDB gagal: jangan pakai salinan lama.
    mode = migrated || wipePending ? 'broken' : 'local';
    cache.clear();
    stray = null;
  }
}

function assertReadable(): void {
  if (mode === 'broken') throw new Error('Penyimpanan tidak dapat diakses');
}

export function getItem(key: string): string | null {
  assertReadable();
  return mode === 'idb' ? (cache.get(key) ?? null) : localStorage.getItem(key);
}

function enqueue<T>(write: () => Promise<T>, reportError = true): Promise<T> {
  // Antrean dibuat satu per satu agar transaksi kritis tidak disusul tulisan lama yang sedang diulang.
  const task = queue.then(() => write().catch(async () => {
    db = await open();
    return await write();
  }));
  queue = task.then(
    () => { channel?.postMessage('changed'); },
    () => undefined
  );
  if (reportError) void task.catch(() => onError());
  return task;
}

/** Catatan versi lama yang belum masuk ke buku sekarang, bila ada. */
export const readStrayCopy = (): string | null => stray;

/** Dipanggil setelah pemilik menyatakan salinan lama sudah digabung. */
export function dismissStrayCopy(): void {
  if (stray === null) return;
  try {
    localStorage.setItem(MARKER, fingerprint(stray));
  } catch {
    // Biarkan peringatan tetap tampil bila penanda belum bisa disimpan.
    return;
  }
  stray = null;
}

export function setItem(key: string, value: string): void {
  assertReadable();
  if (mode === 'local') return localStorage.setItem(key, value);
  cache.set(key, value);
  void enqueue(() => run('readwrite', (s) => s.put(value, key)));
}

/**
 * Menulis beberapa kunci sekaligus. Di IndexedDB satu transaksi: semua berhasil atau tidak sama sekali.
 * Tembolok baru diubah setelah transaksi commit; bila gagal, data lama tetap utuh.
 */
export async function writeBatch(puts: Record<string, string>, deletes: string[] = []): Promise<void> {
  assertReadable();
  const entries = Object.entries(puts);
  if (mode === 'local') {
    const keys = [...entries.map(([k]) => k), ...deletes];
    const before = new Map(keys.map((k) => [k, localStorage.getItem(k)] as const));
    try {
      for (const [k, v] of entries) localStorage.setItem(k, v);
      for (const k of deletes) localStorage.removeItem(k);
      return;
    } catch (err) {
      for (const [k, v] of before) {
        try {
          if (v === null) localStorage.removeItem(k);
          else localStorage.setItem(k, v);
        } catch { /* upaya mengembalikan sebisanya */ }
      }
      throw err;
    }
  }

  await enqueue(() => new Promise<void>((resolve, reject) => {
    let tx: IDBTransaction;
    try {
      tx = db.transaction('kv', 'readwrite');
    } catch (err) {
      reject(err);
      return;
    }
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error ?? new Error('Transaksi penyimpanan dibatalkan'));
    try {
      const store = tx.objectStore('kv');
      for (const [k, v] of entries) store.put(v, k);
      for (const k of deletes) store.delete(k);
    } catch (err) {
      try { tx.abort(); } catch { /* transaksi sudah berakhir */ }
      reject(err);
    }
  }), false);

  for (const k of deletes) cache.delete(k);
  for (const [k, v] of entries) cache.set(k, v);
}

/**
 * Menghapus seluruh isi object store dan penyimpanan lokal. Bila IndexedDB tidak bisa dibersihkan sekarang,
 * penanda WIPE_PENDING tetap disimpan agar buku lama tidak pernah terbaca setelah dimuat ulang.
 */
export async function wipeBookStore(keys: string[]): Promise<void> {
  let hadIdbData = mode !== 'local';
  try { hadIdbData = hadIdbData || localStorage.getItem(MARKER) !== null; } catch { /* abaikan */ }
  const clearLocal = () => {
    for (const key of [...keys, MARKER]) {
      try { localStorage.removeItem(key); } catch { /* abaikan */ }
    }
  };
  const rememberWipe = () => {
    try { localStorage.setItem(WIPE_PENDING, '1'); } catch { /* abaikan */ }
  };

  rememberWipe();
  try {
    if (typeof indexedDB === 'undefined') {
      if (hadIdbData) throw new Error('IndexedDB sedang tidak dapat diakses');
    } else {
      await enqueue(async () => {
        if (mode !== 'idb') db = await open();
        await clearStore();
      }, false);
    }
    clearLocal();
    try { localStorage.removeItem(WIPE_PENDING); } catch { /* abaikan */ }
    cache.clear();
    stray = null;
    mode = typeof indexedDB === 'undefined' ? 'local' : 'idb';
  } catch {
    // PIN dan data lokal tetap dihapus; flag menjaga agar isi IndexedDB lama tidak dipercaya lagi.
    clearLocal();
    rememberWipe();
    cache.clear();
    stray = null;
    mode = 'broken';
  }
  channel?.postMessage('changed');
}

export function removeItem(key: string): void {
  localStorage.removeItem(key);
  if (mode !== 'idb') return;
  cache.delete(key);
  void enqueue(() => run('readwrite', (s) => s.delete(key)));
}

/** Menunggu semua penulisan selesai, mis. sebelum memuat ulang halaman. */
export const flushBookStore = (): Promise<void> => queue;

/** Melapor bila penulisan gagal atau buku diubah di tab lain. */
export function watchBookStore(handlers: { error: () => void; external: () => void }): () => void {
  onError = handlers.error;
  if (channel) channel.onmessage = handlers.external;
  return () => {
    onError = () => undefined;
    if (channel) channel.onmessage = null;
  };
}
