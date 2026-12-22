import { IDBDatabase, IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let map: Map<string, string>;
let full = false;

beforeEach(() => {
  map = new Map([['buku', 'lama'], ['pra', 'salinan']]);
  full = false;
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (full && map.size >= 2) throw new Error('penuh');
      map.set(k, v);
    },
    removeItem: (k: string) => void map.delete(k),
  });
  vi.stubGlobal('indexedDB', new IDBFactory());
  vi.stubGlobal('BroadcastChannel', undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Modul baru = aplikasi dibuka ulang. */
async function launch() {
  vi.resetModules();
  const store = await import('../bookStore');
  await store.initBookStore(['buku', 'pra']);
  return store;
}

describe('bookStore', () => {
  it('memindahkan data lama utuh dan bertahan setelah dibuka ulang', async () => {
    const a = await launch();
    expect([a.getItem('buku'), a.getItem('pra')]).toEqual(['lama', 'salinan']);
    a.setItem('buku', 'baru');
    await a.flushBookStore();
    expect((await launch()).getItem('buku')).toBe('baru');
  });

  it('tetap pindah saat localStorage penuh', async () => {
    full = true;
    const a = await launch();
    expect(a.getItem('buku')).toBe('lama');
    expect((await launch()).getItem('pra')).toBe('salinan');
  });

  it('menyimpan data jauh di atas batas localStorage', async () => {
    const a = await launch();
    const besar = 'x'.repeat(20_000_000);
    a.setItem('buku', besar);
    await a.flushBookStore();
    expect((await launch()).getItem('buku')).toHaveLength(besar.length);
  });

  it('memakai localStorage bila IndexedDB tidak ada', async () => {
    vi.stubGlobal('indexedDB', undefined);
    expect((await launch()).getItem('buku')).toBe('lama');
  });

  it('menolak salinan usang bila IndexedDB gagal setelah pindah', async () => {
    await launch();
    vi.stubGlobal('indexedDB', undefined);
    const b = await launch();
    expect(() => b.getItem('buku')).toThrow();
    expect(() => b.setItem('buku', 'x')).toThrow();
  });

  it('melaporkan catatan yang ditulis versi lama setelah pindah', async () => {
    await launch();
    map.set('buku', 'lama+penjualan');
    const b = await launch();
    expect(b.readStrayCopy()).toBe('lama+penjualan');
    expect(b.getItem('buku')).toBe('lama');
    b.dismissStrayCopy();
    expect((await launch()).readStrayCopy()).toBeNull();
  });

  it('tidak melapor bila versi lama hanya menyimpan ulang isi yang sama', async () => {
    map.set('buku', JSON.stringify({ savedAt: '1', state: { a: 1 } }));
    await launch();
    map.set('buku', JSON.stringify({ savedAt: '2', state: { a: 1 } }));
    expect((await launch()).readStrayCopy()).toBeNull();
  });

  it('hapus total juga menghapus di IndexedDB', async () => {
    const a = await launch();
    a.removeItem('buku');
    await a.flushBookStore();
    expect((await launch()).getItem('buku')).toBeNull();
  });

  it('sambung ulang sekali saat transaksi putus dan tetap menyimpan tulisan', async () => {
    const a = await launch();
    const original = IDBDatabase.prototype.transaction;
    let shouldFail = true;
    vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementation(function (
      this: IDBDatabase,
      storeNames: string | string[],
      mode?: IDBTransactionMode
    ) {
      if (shouldFail && mode === 'readwrite') {
        shouldFail = false;
        throw new Error('koneksi terputus');
      }
      return mode === undefined ? original.call(this, storeNames) : original.call(this, storeNames, mode);
    } as IDBDatabase['transaction']);

    a.setItem('buku', 'berhasil-setelah-sambung-ulang');
    await a.flushBookStore();
    expect(shouldFail).toBe(false);
    expect((await launch()).getItem('buku')).toBe('berhasil-setelah-sambung-ulang');
  });

  it('writeBatch atomik: bila satu kunci gagal, kunci lain dan tembolok tidak berubah', async () => {
    const a = await launch();
    const originalPut = IDBObjectStore.prototype.put;
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (
      this: IDBObjectStore,
      value: unknown,
      key?: IDBValidKey
    ) {
      if (key === 'pra') throw new Error('penulisan salinan gagal');
      return originalPut.call(this, value, key as IDBValidKey);
    } as IDBObjectStore['put']);

    await expect(a.writeBatch({ buku: 'buku-baru', pra: 'salinan-baru' })).rejects.toThrow();
    expect(a.getItem('buku')).toBe('lama');
    expect(a.getItem('pra')).toBe('salinan');
    vi.restoreAllMocks();
    expect((await launch()).getItem('buku')).toBe('lama');
    expect((await launch()).getItem('pra')).toBe('salinan');
  });

  it('writeBatch dapat menulis buku dan menghapus salinan lama dalam satu transaksi', async () => {
    const a = await launch();
    await a.writeBatch({ buku: 'setelah-urungkan' }, ['pra']);
    expect(a.getItem('buku')).toBe('setelah-urungkan');
    expect(a.getItem('pra')).toBeNull();
    const b = await launch();
    expect(b.getItem('buku')).toBe('setelah-urungkan');
    expect(b.getItem('pra')).toBeNull();
  });

  it('hapus total saat IndexedDB mati tetap menghapus PIN dan mencegah buku lama muncul lagi', async () => {
    const factory = indexedDB as IDBFactory;
    const a = await launch();
    a.setItem('buku', 'buku-rahasia');
    map.set('pin', 'hash-pin');
    await a.flushBookStore();

    vi.stubGlobal('indexedDB', undefined);
    const b = await launch();
    await b.wipeBookStore(['buku', 'pra', 'pin']);
    expect(map.has('buku')).toBe(false);
    expect(map.has('pin')).toBe(false);
    expect(() => b.getItem('buku')).toThrow();

    // IndexedDB pulih setelah aplikasi dimuat ulang: isi lama harus dibersihkan dulu, bukan ditampilkan.
    vi.stubGlobal('indexedDB', factory);
    const c = await launch();
    expect(c.getItem('buku')).toBeNull();
    expect([...map.keys()].some((k) => k.includes('wipe_pending'))).toBe(false);
  });

  it('hapus total pada mode localStorage tanpa IndexedDB langsung bersih dan bisa dipakai lagi', async () => {
    vi.stubGlobal('indexedDB', undefined);
    const a = await launch();
    a.setItem('buku', 'data-lokal');
    await a.wipeBookStore(['buku', 'pra', 'pin']);
    expect(a.getItem('buku')).toBeNull();
    const b = await launch();
    expect(b.getItem('buku')).toBeNull();
    b.setItem('buku', 'mulai-baru');
    expect((await launch()).getItem('buku')).toBe('mulai-baru');
  });
});
