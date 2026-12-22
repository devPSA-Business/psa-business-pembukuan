import '@fontsource-variable/dm-sans';
import '@fontsource-variable/plus-jakarta-sans';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initStorage } from './domain/bookkeeping/storage';
import { IS_PREVIEW } from './utils/namespace';

// Muat buku dari IndexedDB dulu; initStorage tidak pernah gagal (ada jalur cadangan).
void initStorage().then(() => createRoot(document.getElementById('root')!).render(<App />));

// Aktifkan mode offline hanya di versi produksi.
if (IS_PREVIEW) {
  document.title = `PRATINJAU · ${document.title}`;
  document.querySelector('link[rel="manifest"]')?.remove();
}

if (import.meta.env.PROD && !IS_PREVIEW && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Tanpa service worker aplikasi tetap berfungsi normal saat online.
    });
  });
}

// Minta browser menjaga data agar tidak dihapus otomatis saat memori HP penuh.
if (navigator.storage && typeof navigator.storage.persist === 'function') {
  navigator.storage.persist().catch(() => undefined);
}
