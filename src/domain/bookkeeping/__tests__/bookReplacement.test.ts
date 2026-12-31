import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyState } from '../../../data/seedData';

let map: Map<string, string>;
let factory: IDBFactory;

beforeEach(() => {
  map = new Map();
  factory = new IDBFactory();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  });
  vi.stubGlobal('indexedDB', factory);
  vi.stubGlobal('BroadcastChannel', undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Modul baru dengan penyimpanan yang sama = aplikasi ditutup lalu dibuka lagi. */
async function launch() {
  vi.resetModules();
  const storage = await import('../storage');
  await storage.initStorage();
  return storage;
}

const namedBook = (businessName: string) => ({ ...createEmptyState(), businessName });

describe('commitBookReplacement', () => {
  it('menyimpan buku baru dan salinan Urungkan hingga benar-benar bertahan setelah dibuka ulang', async () => {
    const s = await launch();
    const lama = namedBook('Buku Lama');
    const baru = namedBook('Buku Pulih');
    await s.commitBookReplacement(lama);
    await s.commitBookReplacement(baru, { undoFrom: lama });

    const b = await launch();
    expect(b.loadStateFromStorage(createEmptyState()).state.businessName).toBe('Buku Pulih');
    expect(b.readPreRestore()?.state.businessName).toBe('Buku Lama');

    await b.commitBookReplacement(b.readPreRestore()!.state, { clearUndo: true });
    const c = await launch();
    expect(c.loadStateFromStorage(createEmptyState()).state.businessName).toBe('Buku Lama');
    expect(c.readPreRestore()).toBeNull();
  });

  it('bila salinan Urungkan gagal ditulis, buku utama tidak tertimpa (termasuk setelah dibuka ulang)', async () => {
    const s = await launch();
    await s.commitBookReplacement(namedBook('Buku Asli'));

    const originalPut = IDBObjectStore.prototype.put;
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (
      this: IDBObjectStore,
      value: unknown,
      key?: IDBValidKey
    ) {
      if (key === s.PRE_RESTORE_KEY) throw new Error('gagal menulis salinan urungkan');
      return originalPut.call(this, value, key as IDBValidKey);
    } as IDBObjectStore['put']);

    await expect(s.commitBookReplacement(namedBook('Buku Pengganti'), { undoFrom: namedBook('Buku Asli') })).rejects.toThrow();
    expect(s.loadStateFromStorage(createEmptyState()).state.businessName).toBe('Buku Asli');
    vi.restoreAllMocks();

    const reopened = await launch();
    expect(reopened.loadStateFromStorage(createEmptyState()).state.businessName).toBe('Buku Asli');
    expect(reopened.readPreRestore()).toBeNull();
  });

  it('bila penulisan buku saat Urungkan gagal, salinan Urungkan tidak ikut terhapus', async () => {
    const s = await launch();
    const lama = namedBook('Sebelum Pulih');
    await s.commitBookReplacement(namedBook('Sesudah Pulih'), { undoFrom: lama });

    const originalPut = IDBObjectStore.prototype.put;
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (
      this: IDBObjectStore,
      value: unknown,
      key?: IDBValidKey
    ) {
      if (key === s.STORAGE_KEY) throw new Error('gagal menulis buku utama');
      return originalPut.call(this, value, key as IDBValidKey);
    } as IDBObjectStore['put']);

    await expect(s.commitBookReplacement(lama, { clearUndo: true })).rejects.toThrow();
    vi.restoreAllMocks();

    const reopened = await launch();
    expect(reopened.loadStateFromStorage(createEmptyState()).state.businessName).toBe('Sesudah Pulih');
    expect(reopened.readPreRestore()?.state.businessName).toBe('Sebelum Pulih');
  });
});
