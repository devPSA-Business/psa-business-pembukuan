# Serah Terima dan Rencana Kerja PSA-Business

Diperbarui: 31 Desember 2026. Ditulis untuk asisten AI atau pengembang berikutnya.
Sumber: audit 31 Des 2026 atas `main` `68b58cf` (v1.1.0, skema data 6), ditambah pengecekan ulang di kode.

## 0. Mulai di sini (5 menit)

1. Baca `AGENTS.md`, `docs/ATURAN-BISNIS.md`, lalu dokumen ini. `DESIGN.md` bila menyentuh layar, `UJI-HP.md` sebelum menyatakan selesai.
2. Cek keadaan nyata dulu; dokumen ini bisa usang:
   ```
   git fetch origin && git log --oneline origin/main..origin/preview
   git log --oneline origin/preview..origin/main
   ```
   Cek juga PR terbuka dan hasil Actions.
3. `npm ci && npm run lint && npm test && npm run build` harus lulus sebelum mengubah apa pun.
4. Ambil item pertama yang belum selesai di bagian 4.

## 1. Konteks

- Pembukuan toko perhiasan imitasi dan jasa (sepuh, patri, reparasi, pesanan), plus buyback emas. 2 pemilik, tanpa tim IT, HP Android, umumnya tanpa terminal.
- PWA statis di GitHub Pages. Tanpa server, akun, atau layanan berbayar. Data tersimpan di HP (IndexedDB); 2 HP disatukan lewat "Gabungkan Cadangan".
- Asli: https://devpsa-business.github.io/psa-business-pembukuan/ (branch `main`)
- Pratinjau: alamat yang sama + `preview/` (branch `preview`)
- Repo: https://github.com/devPSA-Business/psa-business-pembukuan (publik)
- Stack: React 19, TypeScript, Vite, Tailwind 4, Zod, Vitest. Tidak memakai Firebase, Dexie, atau Zustand. Skill `psa-it-team` / `psa-business-suite` untuk proyek lain.

## 2. Alur kerja dan batas

- Kerja hanya di `preview`. `main` terlindungi; **pemilik yang menggabungkan PR**.
- Satu perbaikan satu commit, pesan bahasa Indonesia. Cacat: tulis tes yang gagal dulu.
- CI `Periksa` jalan pada push ke `preview` dan pada PR; `Terbitkan ke GitHub Pages` menerbitkan asli dan pratinjau.
- Akses tulis: minta token sementara (fine-grained, repo ini saja). Jangan simpan di repo, konfigurasi git, atau catatan. Ingatkan pemilik mencabutnya.
- Lapor kepada pemilik dengan bahasa Indonesia yang ringkas: selesai, cara uji, belum diuji, risiko.

## 3. Peta kode

| Bagian | Berkas |
|---|---|
| Aksi data | `src/domain/bookkeeping/reducer.ts` (±1.280 baris), `goldActions.ts`, `validators.ts` |
| Angka laporan | `src/utils/analytics.ts`, `src/domain/bookkeeping/gold.ts` |
| Tipe dan versi skema | `src/types/bookkeeping.ts` (`CURRENT_SCHEMA_VERSION`) |
| Migrasi, cadangan, gabung | `migrations.ts`, `backupPreview.ts`, `merge.ts` (di `domain/bookkeeping`) |
| Penyimpanan | `bookStore.ts`, `storage.ts`, `src/utils/namespace.ts` |
| Ganti seluruh buku, CSV, pengingat turunan | `src/context/BookkeepingContext.tsx` |
| Formulir catat/koreksi | `src/components/transactions/` |
| Service worker | dibuat oleh `vite.config.ts` |
| Tes | `src/domain/bookkeeping/__tests__/`, `src/utils/*.test.ts` |

Invarian lengkap ada di `ATURAN-BISNIS.md` bagian 3. Yang paling sering terlewat: uang rupiah bulat; void, bukan hapus; emas tidak masuk `transactions`; struktur data berubah wajib migrasi + tes; bulan terkunci menolak perubahan.

## 4. Status dan rencana

### 4.1 Selesai di `preview` (belum di `main`)

| ID | Isi | Commit | Bukti |
|---|---|---|---|
| A1 (sebagian) | Retur tidak lagi bergantung urutan catatan | `aba5538` | Tes `auditFixes.test.ts`. Batas bawah 0 masih ada, menunggu K3 |
| A6 | Jenis dan kategori pembayaran tagihan terkunci | `e80ccce` | Tes reducer. Pesan di layar belum diuji; pilihan kategori masih tampil, ditolak saat simpan |
| A3 | Reset dan Data Contoh bisa diurungkan | `a3ad903` | Tes + uji browser 360 px (reset → contoh → urungkan) |
| A10 | Edit barang tidak menyetel ulang tanggal gerak | `bb94002` | Baca kode, lint, build. **Belum diuji** |
| A11 | Pengingat tutup bulan menghitung emas; pengingat diperbarui saat tanggal berganti | `6d25551` | Tes `pengingatTutupBulan.test.ts`. Ganti tanggal **belum diuji** |
| A9 | Kontak: masuk/keluar dan piutang/utang terpisah, refund mengurangi | `ed610a9` | Tes `kontak.test.ts`, uji browser 360 px |
| A8 | CSV: kolom Kelompok; HPP Total bertanda dan menghitung piutang berbarang | `1555b60` | Tes `eksporCsv.test.ts`, unduh di browser |
| Offline | Versi cache mengikuti isi berkas; `cache: 'reload'`; `ignoreVary` | `48967da`, `e5544e8` | Uji browser offline (`vite preview`, server statis). **Belum diuji** di GitHub Pages/HP |

Belum diuji di HP asli: semua item di atas. Langkahnya ada di `UJI-HP.md`, bagian "Perbaikan audit".

Batasan A3 (disengaja): salinan Urungkan hanya satu tingkat; mengganti buku yang berisi catatan sendiri menimpa salinan lama. Buku yang hanya berisi data contoh dianggap boleh dibuang, termasuk bila contoh itu diedit (`disposable.ts`).

### 4.2 Belum dikerjakan, urut prioritas

Semua temuan di bawah masih ada di kode per 31 Des 2026.

**Langkah 0 — Rilis yang sudah selesai.** Pemilik uji di `/preview/`, lalu gabungkan PR.

**Tahap 1 (tanpa ubah struktur data)**

- **A5 — pembayaran bertanggal sebelum tagihan.** Jangan hanya menambah validasi: `DebtFormModal.tsx` selalu mengisi `createdDate` = hari ini, sehingga pencatatan susulan akan terblokir. Urutan: (1) minta persetujuan pemilik; (2) tambah isian "Tanggal tagihan" (bawaan hari ini; `validateDebtInput` sudah memeriksa rentang dan kunci bulan); (3) di `validateDebtPayment` tolak `date < debt.createdDate`. DP awal sudah memakai `createdDate`. Data lama tetap harus terbaca (jangan pasang aturan di `migrations.ts`). Periksa juga koreksi tanggal transaksi pembayaran (`transaction/update`). Lulus: tes tolak dan terima; pesan menyebut langkah perbaikan.
- **A1 sisa — K3.** Bila disetujui "bulan retur": hapus `Math.max(0, …)` untuk `returnedCogs`/`returnedSales` di `getMonthlySummary`, periksa tampilan angka minus di `ReportsView.tsx` (termasuk persentase margin), tambah tes retur bulan berikutnya = -100rb/-60rb. Selama batas 0 ada, jumlah HPP di CSV bisa berbeda dari layar bila retur melebihi penjualan bulan itu.

**Tahap 2 (satu migrasi, skema 6 → 7)**

- **A2 — kata `REKONSILIASI` di nomor nota menghilangkan penjualan.** `isCashAdjustment` (`analytics.ts`) membaca teks `reference`. Tambah field sistem, mis. `source: 'cek_saldo'`, di `Transaction`; isi pada aksi rekonsiliasi di `reducer.ts`. Migrasi: tandai catatan lama yang `reference === 'REKONSILIASI'` **dan** `counterparty === 'Penyesuaian Cek Saldo'`, atau yang id-nya ada di `reconciliations[].adjustmentTxId`. Catatan lama hasil ketikan pengguna jadi terhitung lagi sebagai pendapatan; beri tahu pemilik.
- **A4 — jasa lewat Tagihan/DP masuk "lain-lain".** Butuh K2 dan persetujuan. `DebtItem` menyimpan jenis (`jasa`/`barang`/`pesanan`); formulir tagihan menanyakannya; `getMonthlySummary` memakai jenis itu. Tagihan lama tanpa jenis: tetap "lain-lain", jangan menebak dari judul.
- Berkas terdampak keduanya: `types`, `migrations.ts`, `merge.ts`, `backupPreview.ts`, data contoh, `analytics.ts`, Beranda, Laporan, CSV, tes migrasi dan gabung 2 HP.
- **Sebelum rilis:** pemilik mencadangkan kedua HP ke luar HP, memperbarui keduanya pada hari yang sama. Bila bermasalah, perbaiki maju; kode lama menolak data versi baru.

**Tahap 3**

- **A7** — `inventory/add`, `update`, `adjustStock`, `delete` di `reducer.ts` tidak memeriksa kunci bulan. Ikuti K6.
- **Pratinjau** — pindahkan ke asal web berbeda (tetap gratis). Sekarang hanya dipisah awalan kunci di `namespace.ts`, jadi kode pratinjau harus diperlakukan hati-hati. **Jangan** ubah alamat versi asli: data di HP tidak ikut pindah.

**Operasional (bisa kapan saja)**

- Peringatan bila cadangan lewat 3 hari; anjurkan bagikan cadangan tiap tutup toko.
- Panduan: kunci layar HP wajib; PIN aplikasi bukan enkripsi.
- Offline setelah rilis: uji di HP (rilis, buka daring, matikan jaringan, buka lagi).
- Cek "Periksa" sebagai syarat wajib PR di pengaturan GitHub (perlindungan `main` sudah aktif; syaratnya belum diverifikasi).

**Tahap 4 (perilaku tidak boleh berubah)**

1. Satukan klasifikasi ke `domain/accounting/classify.ts`. Sekarang tersebar: `includes('jasa')`, `includes('penjualan')`, daftar kategori belanja stok ditulis dua kali (`reducer.ts`, `analytics.ts`), rumus sisa tagihan di beberapa tempat, batas stok lambat 60 hari, dua rumus saldo akun.
2. Baru pecah `reducer.ts`, `merge.ts`, `BookkeepingContext.tsx`, `App.tsx`, bertahap saat disentuh. `domain` tidak boleh mengimpor React, penyimpanan, atau data contoh.

**Belum perlu:** server/sinkronisasi awan, state library baru, ORM, pembukuan berpasangan, pemecahan bundle, refaktor massal. Ukur dulu penyimpanan JSON tunggal (ambang usulan: 2 MB atau simpan terasa lambat).

## 5. Keputusan pemilik

Semuanya **belum dijawab**. Jangan menebak; tanyakan satu per satu saat dibutuhkan.

| ID | Pertanyaan | Usulan | Memblokir |
|---|---|---|---|
| K1 | Laporan berbasis kas atau laba? | Kas; jangan sebut "laba" untuk selisih kas | Istilah laporan |
| K2 | DP pesanan diakui saat diterima atau diserahkan? | Saat diterima, tampil "Pesanan belum selesai" | A4 |
| K3 | Retur penjualan bulan lalu mengurangi bulan mana? | Bulan retur | A1 sisa |
| K4 | Saldo boleh minus? | Boleh, dengan peringatan | — |
| K5 | Batas Rp 50 juta per transaksi? | Pertahankan | — |
| K6 | Kunci bulan mencakup stok? | Ya | A7 |
| K7 | Bahan sepuh dihitung modal jasa? | Belum; tulis batasan margin | — |
| — | Tambah isian "Tanggal tagihan"? | Ya | A5 |

## 6. Pengujian dan jebakan

- Pola tes: `auditFixes.test.ts` (waktu palsu, `applyBookkeepingAction`, `createEmptyState`).
- Uji layar: `npm run build`, `npx vite preview`, Playwright 360×740. Simpan transaksi penjualan butuh Sub-kategori; verifikasi lewat isi IndexedDB (kunci `psa_business_bookkeeping_v1`), bukan hanya teks layar.
- Toast "Urungkan" bertahan ±10 detik dan bisa menipu pengecekan teks.
- Tidak ada tes komponen; alur layar mengandalkan `UJI-HP.md`.
- API GitHub tanpa token cepat terkena batas.
- Audit tidak membaca `migrations.ts`, sebagian besar komponen, dan isi tes baris demi baris. Buktikan temuan dengan tes sebelum memperbaiki.

## 7. Selesai berarti

Lint, tes, build lulus; diuji di 360 px; angka layar = CSV; cadangan lama bisa dipulihkan; gabung 2 HP dua kali tidak menggandakan; `ATURAN-BISNIS.md` dan tabel status di sini diperbarui dalam PR yang sama. Tulis "Perlu verifikasi" untuk yang belum dijalankan.
