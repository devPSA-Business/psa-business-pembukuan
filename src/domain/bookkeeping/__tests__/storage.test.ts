import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSampleState } from '../../../data/seedData';
import { BACKUP_RAW_KEY, STORAGE_KEY, loadStateFromStorage } from '../storage';

function stubStorage(raw: string) {
  const map = new Map([[STORAGE_KEY, raw]]);
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  });
  return map;
}

afterEach(() => vi.unstubAllGlobals());

describe('loadStateFromStorage saat data rusak', () => {
  it.each(['{"terpotong":', '{"bukan":"buku"}'])('menyimpan salinan mentah: %s', (raw) => {
    const map = stubStorage(raw);
    const sampleState = createSampleState();
    const loaded = loadStateFromStorage(sampleState);
    expect(loaded.recovery?.raw).toBe(raw);
    expect(loaded.state).toBe(sampleState);
    expect(map.get(BACKUP_RAW_KEY)).toBe(raw);
    expect(map.get(STORAGE_KEY)).toBe(raw);
  });
});
