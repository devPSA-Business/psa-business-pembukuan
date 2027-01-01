// @vitest-environment jsdom
// Titik "stok menipis" di navigasi bawah HP harus menempel di tab yang memang tampil (Area Kerja).
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import App from '../App';

describe('navigasi bawah HP', () => {
  it('memberi tanda stok menipis pada tab Area Kerja', async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    window.scrollTo = () => {};
    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    // Buku awal adalah data contoh, yang memuat barang menipis.
    await act(async () => root.render(<App />));

    const nav = host.querySelector('nav[aria-label="Navigasi utama seluler"]')!;
    const tab = Array.from(nav.querySelectorAll('button')).find((b) => b.textContent?.includes('Area Kerja'))!;
    expect(tab.textContent).toContain('Ada stok menipis');

    act(() => root.unmount());
  });
});
