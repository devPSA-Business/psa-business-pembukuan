import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {execSync} from 'node:child_process';
import {defineConfig, type Plugin} from 'vite';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

// Kode commit ditampilkan di spanduk pratinjau agar pemilik tahu versi mana yang diuji.
function commitId(): string {
  try {
    return execSync('git rev-parse --short HEAD', {cwd: rootDir}).toString().trim();
  } catch {
    return 'tanpa-versi';
  }
}

// Membuat sw.js saat build: daftar semua berkas hasil build disimpan di cache
// agar aplikasi bisa dibuka tanpa internet. Tidak ada pustaka tambahan.
function offlineServiceWorker(): Plugin {
  const extraFiles = [
    './',
    './index.html',
    './manifest.webmanifest',
    './icons/icon-192.png',
    './icons/icon-512.png',
    './icons/icon-maskable-512.png',
    './icons/apple-touch-icon.png',
    './icons/favicon-64.png',
  ];
  return {
    name: 'psa-offline-service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      // Font aksara non-Latin tidak diperlukan (teks Indonesia). Berkas .woff lama juga dilewati.
      const built = Object.keys(bundle)
        .filter((name) => !/(cyrillic|greek|vietnamese)/.test(name) && !name.endsWith('.woff'))
        .map((name) => `./${name}`);
      const precache = Array.from(new Set([...extraFiles, ...built])).sort();
      // Isi berkas bernama tetap ikut dihitung; berkas lain sudah ber-hash pada namanya.
      const hash = createHash('sha256').update(precache.join('|'));
      for (const file of ['index.html', ...extraFiles.slice(2).map((name) => `public/${name.slice(2)}`)]) {
        hash.update(readFileSync(path.join(rootDir, file)));
      }
      const version = hash.digest('hex').slice(0, 10);
      const source = `// Dibuat otomatis oleh vite.config.ts. Jangan ubah manual.
const CACHE = 'psa-business-${version}';
const PRECACHE = ${JSON.stringify(precache)};

self.addEventListener('install', (event) => {
  event.waitUntil(
    // 'reload' melewati cache HTTP agar versi baru tidak menyimpan berkas lama.
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k.startsWith('psa-business-')).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Versi pratinjau tidak boleh masuk ke cache versi asli.
  if (url.pathname.startsWith(new URL('./preview/', self.location.href).pathname)) return;

  // Halaman: coba jaringan dulu (agar pembaruan cepat sampai), lalu cadangan offline.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          // Halaman galat (404/500) atau respons non-HTML tidak boleh menimpa versi offline yang baik.
          const isHtml = (res.headers.get('content-type') || '').includes('text/html');
          if (!res.ok || !isHtml) return caches.match('./index.html').then((r) => r || res);
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html').then((r) => r || caches.match('./')))
    );
    return;
  }

  // Berkas lain: cache dulu, jaringan jika belum ada.
  event.respondWith(
    caches.match(req, { ignoreVary: true }).then(
      (hit) =>
        hit ||
        fetch(req)
          .then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(req, copy));
            }
            return res;
          })
          .catch(() => Response.error())
    )
  );
});
`;
      this.emitFile({type: 'asset', fileName: 'sw.js', source});
    },
  };
}

export default defineConfig({
  // './' membuat hasil build bisa ditaruh di alamat mana pun (GitHub Pages, subfolder, dll).
  base: './',
  define: {__COMMIT__: JSON.stringify(commitId())},
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
  plugins: [react(), tailwindcss(), offlineServiceWorker()],
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: {'@': rootDir},
  },
});
