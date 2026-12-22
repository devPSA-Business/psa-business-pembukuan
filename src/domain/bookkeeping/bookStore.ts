/**
 * Penyimpanan buku di IndexedDB dengan tembolok di memori, sehingga pembacaan tetap sinkron.
 * Tanpa initBookStore() (atau bila IndexedDB tidak ada) perilakunya sama dengan localStorage.
 */
import { storageKey } from '../../utils/namespace';

const MARKER = storageKey('idb_v1');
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
    const timer = setTimeout(() => reject(new Error('IndexedDB tidak merespons')), 5000);
    const req = indexedDB.open(storageKey('db'), 1);
    req.onupgradeneeded = () => void req.result.createObjectStore('kv');
    req.onsuccess = () => { clearTimeout(timer); resolve(req.result); };
    req.onerror = () => { clearTimeout(timer); reject(req.error); };
  });
}

/** Selesai hanya setelah transaksi benar-benar tersimpan (commit). */
function run<T>(kind: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('kv', kind);
    const req = op(tx.objectStore('kv'));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

export async function initBookStore(keys: string[]): Promise<void> {
  let migrated = false;
  try {
    migrated = localStorage.getItem(MARKER) !== null;
    db = await open();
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
    if (typeof BroadcastChannel !== 'undefined') channel = new BroadcastChannel(storageKey('book'));
  } catch {
    // Sudah pindah tetapi IndexedDB gagal: jangan pakai salinan lama yang usang.
    mode = migrated ? 'broken' : 'local';
    cache.clear();
  }
}

function assertReadable(): void {
  if (mode === 'broken') throw new Error('Penyimpanan tidak dapat diakses');
}

export function getItem(key: string): string | null {
  assertReadable();
  return mode === 'idb' ? (cache.get(key) ?? null) : localStorage.getItem(key);
}

function enqueue(write: () => Promise<unknown>): void {
  queue = queue
    // Browser HP bisa memutus koneksi saat aplikasi di latar belakang: sambung ulang sekali.
    .then(() => write().catch(async () => { db = await open(); await write(); }))
    .then(() => channel?.postMessage('changed'))
    .catch(() => onError());
}

/** Catatan versi lama yang belum masuk ke buku sekarang, bila ada. */
export const readStrayCopy = (): string | null => stray;

/** Dipanggil setelah pemilik menyatakan salinan lama sudah digabung. */
export function dismissStrayCopy(): void {
  if (stray === null) return;
  localStorage.setItem(MARKER, fingerprint(stray));
  stray = null;
}

export function setItem(key: string, value: string): void {
  assertReadable();
  if (mode === 'local') return localStorage.setItem(key, value);
  cache.set(key, value);
  enqueue(() => run('readwrite', (s) => s.put(value, key)));
}

export function removeItem(key: string): void {
  localStorage.removeItem(key);
  if (mode !== 'idb') return;
  cache.delete(key);
  enqueue(() => run('readwrite', (s) => s.delete(key)));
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
