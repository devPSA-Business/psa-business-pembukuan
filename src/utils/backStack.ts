/**
 * Menghubungkan tombol Kembali HP/browser dengan halaman dan popup di dalam aplikasi.
 * Jumlah entri riwayat browser selalu disamakan dengan jumlah langkah yang bisa "dimundurkan".
 * Entri ditambahkan saat pengguna mengetuk (bukan saat menekan Kembali) agar tidak dilewati browser.
 */
export interface BackLayer {
  /** Popup (1) selalu ditutup lebih dulu daripada halaman (0). */
  priority: number;
  steps: number;
  onBack: () => void;
}

const layers: BackLayer[] = [];
let pushed = 0;
let syncing = false; // sedang menunggu popstate dari history.go() buatan sendiri
let scheduled = false;
let started = false;

const wanted = () => layers.reduce((sum, l) => sum + l.steps, 0);

function sync() {
  if (syncing) return;
  const target = wanted();
  while (pushed < target) window.history.pushState({ psaDepth: ++pushed }, '');
  if (pushed > target) {
    const diff = target - pushed;
    pushed = target;
    syncing = true;
    window.history.go(diff);
  }
}

export function scheduleBackSync() {
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(() => {
    scheduled = false;
    sync();
  });
}

function onPopState(e: PopStateEvent) {
  if (syncing) {
    syncing = false;
    sync();
    return;
  }
  const depth = (e.state as { psaDepth?: number } | null)?.psaDepth ?? 0;
  if (depth > pushed) {
    // Tombol "Maju": tidak didukung, kembalikan ke posisi semula.
    syncing = true;
    window.history.go(pushed - depth);
    return;
  }
  if (depth === pushed) return;
  pushed = depth;
  const active = layers.filter((l) => l.steps > 0).sort((a, b) => a.priority - b.priority);
  active[active.length - 1]?.onBack();
  // Jika lapisan menolak ditutup, riwayat disamakan lagi setelah React selesai.
  window.setTimeout(scheduleBackSync, 0);
}

function start() {
  if (started) return;
  started = true;
  window.addEventListener('popstate', onPopState);
  // Sisa entri dari sebelum halaman dimuat ulang.
  const old = (window.history.state as { psaDepth?: number } | null)?.psaDepth ?? 0;
  if (old > 0) {
    syncing = true;
    window.history.go(-old);
  }
}

export function addBackLayer(layer: BackLayer): () => void {
  start();
  layers.push(layer);
  scheduleBackSync();
  return () => {
    const i = layers.indexOf(layer);
    if (i >= 0) layers.splice(i, 1);
    scheduleBackSync();
  };
}
