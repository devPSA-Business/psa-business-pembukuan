/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';

const sources = import.meta.glob(['../../../**/*.{ts,tsx}', '!../../../**/__tests__/**', '!../../../utils/namespace.ts'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

describe('pemisahan data pratinjau', () => {
  it('semua kunci penyimpanan dibuat lewat storageKey()', () => {
    const offenders = Object.entries(sources)
      .filter(([, code]) => /['"`]psa_business_/.test(code))
      .map(([file]) => file);
    expect(Object.keys(sources).length).toBeGreaterThan(20);
    expect(offenders).toEqual([]);
  });
});
