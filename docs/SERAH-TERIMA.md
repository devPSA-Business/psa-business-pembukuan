# Serah Terima dan Rencana Kerja PSA-Business

Diperbarui: 31 Desember 2026. Untuk asisten AI atau pengembang berikutnya.
Keadaan acuan: `main` = `68b58cf` (v1.1.0, skema data 6); `preview` = `7bacb36` + commit dokumen ini. PR #20 (`preview` → `main`) **terbuka**, tanpa konflik, menunggu uji dan penggabungan oleh pemilik.

Label keyakinan: **[Tinggi]** diverifikasi lewat tes atau dijalankan; **[Sedang]** dibaca dari kode atau diuji sebagian; **[Rendah]** perlu verifikasi.

## 0. Mulai di sini

1. Baca `AGENTS.md` → `docs/ATURAN-BISNIS.md` → dokumen ini. Baca `DESIGN.md` bila menyentuh layar, `UJI-HP.md` sebelum menyatakan selesai.
2. Cek keadaan nyata; dokumen ini bisa usang:
   ```bash
   git fetch origin
   git log --oneline origin/main..origin/preview   # belum dirilis
   git log --oneline origin/preview..origin/main   # harus kosong; bila tidak, sinkronkan dulu
   ```
   Cek juga PR terbuka, **komentar review di PR**, dan hasil Actions.
3. `npm ci && npm run lint && npm test && npm run build` harus lulus sebelum mengubah apa pun. Acuan: **35 berkas tes, 196 tes**.
4. Langkah berikutnya: **rilis PR #20** (bagian 3, Langkah 0). Sesudah itu, tanyakan keputusan yang memblokir **satu per satu** (bagian 5.2).

## 1. Tujuan dan konteks

**Tujuan:** pembukuan harian yang akurat dan bisa dipakai sendiri oleh pemilik di HP, tanpa tim IT dan tanpa biaya.

| Hal | Isi |
|---|---|
| Usaha | Toko perhiasan imitasi dan jasa (sepuh, patri, reparasi, pesanan) plus buyback emas. Toko **tidak** menjual emas ke konsumen |
| Pengguna | 2 pemilik, HP Android, tanpa terminal |
| Aplikasi | PWA statis di GitHub Pages; data di IndexedDB; 2 HP disatukan lewat "Gabungkan Cadangan" |
| Versi asli (`main`) | https://devpsa-business.github.io/psa-business-pembukuan/ |
| Pratinjau (`preview`) | alamat yang sama + `preview/` |
| Repo (publik) | https://github.com/devPSA-Business/psa-business-pembukuan |
| Stack | React 19, TypeScript 7, Vite 8, Tailwind 4, Zod 4, Vitest 5, lucide-react |

Tidak memakai Firebase, Dexie, atau Zustand. Proyek "PSA Business Suite" dan skill `psa-it-team` adalah proyek lain; jangan campur kode, data, atau aturannya.

### 1.1 Cara bekerja dengan pemilik

- Bahasa Indonesia, padat, langsung ke inti, markdown. Hindari istilah teknis yang tidak perlu.
- Mitra berpikir: angkat risiko dan peluang tanpa diminta, mulai dari yang terpenting. Tanpa pujian kosong.
- Beri label keyakinan pada klaim teknis penting; sebutkan trade-off.
- Sertakan `[VISIONER]` (saran ke depan) pada jawaban teknis.
- Bila harus menolak, tawarkan alternatif aman lebih dulu.

### 1.2 Alur kerja dan batas

- Kerja hanya di `preview`. **Jangan push ke `main`. Pemilik yang menggabungkan PR.**
- Setiap push ke `preview` otomatis masuk PR terbuka. Sebelum pekerjaan besar (terutama migrasi), minta pemilik merilis yang sudah ada.
- Audit berkas terkait dan terdampak sebelum mengubah. Rencana yang keliru atau berisiko boleh disesuaikan, dengan penjelasan.
- Satu perbaikan satu commit, pesan bahasa Indonesia. Untuk cacat: tes yang gagal ditulis dulu.
- Akses tulis: token sementara fine-grained, repo ini saja. Jangan simpan di repo, konfigurasi git, atau catatan. Bila token terkirim lewat chat, ingatkan pemilik mencabutnya setelah selesai.
- Laporan akhir: selesai, cara uji, belum diuji, risiko. "Lulus" hanya untuk yang dijalankan.

## 2. Pekerjaan selesai

### 2.1 Sudah dirilis di `main`

PR #1–#19: penyimpanan IndexedDB, pulih/gabung atomik, pratinjau dan CI, Buyback Emas (skema 5), penajaman UI/UX (U-01–U-12), modal rata-rata dan piutang berbarang (skema 6), umpan balik galat, kunci bulan, alur Catat, koreksi utang/piutang, batas nominal.

### 2.2 Selesai di `preview`, menunggu rilis (PR #20)

Tidak ada perubahan struktur data (tetap skema 6).

| ID | Hasil | Commit | Bukti dan sisa |
|---|---|---|---|
| A1 | Retur tidak bergantung urutan; retur mengurangi **bulan saat retur**, boleh minus; margin % disembunyikan bila modal minus; ada keterangan di Laporan | `aba5538`, `7bacb36` | **[Tinggi]** tes + browser 360 px; HPP CSV = layar |
| A2 (sebagian) | Nota ketikan `REKONSILIASI` tidak lagi menghilangkan catatan dari laporan, CSV, kontak | `d3b6627` | Tes |
| A3 | Buku Kosong dan Data Contoh bisa diurungkan | `a3ad903`, `7f28bcf` | Tes + browser |
| Urungkan | Data contoh yang diubah atau buku kosong tidak lagi menimpa salinan data asli (`planUndo`) | `899a588` | Tes; browser: ganti buku dan Pulihkan dari file. Gabung **[Sedang]** (tidak diuji di browser) |
| Simpan | Catatan baru ditahan selama buku sedang diganti | `ae9551f` | Browser dengan penyimpanan diperlambat; tanpa tes otomatis |
| A6 | Jenis/kategori pembayaran tagihan terkunci dan tidak ditawarkan | `e80ccce`, `655c131` | Tes + browser |
| A8 | CSV: kolom `Kelompok`; `HPP Total` bertanda, menghitung piutang berbarang | `1555b60` | Tes + unduh di browser |
| A9 | Kontak: masuk/keluar dan piutang/utang terpisah; refund mengurangi masuk | `ed610a9` | Tes + browser. "Masuk" bisa minus bila hanya ada refund |
| A10 | Edit barang tidak menyetel ulang tanggal gerak | `bb94002` | Lint/build. **[Rendah]** belum diuji |
| A11 | Pengingat tutup bulan menghitung emas; diperbarui saat tanggal berganti | `6d25551` | Tes. Pergantian tanggal **belum diuji** |
| Offline | Versi cache dari isi berkas; `cache: 'reload'`; `ignoreVary` | `48967da`, `e5544e8` | Offline lokal. GitHub Pages/HP **belum diuji** |
| Operasional | Anjuran kunci layar HP di Pengaturan PIN; kebiasaan bagikan cadangan tiap tutup toko di `UJI-HP.md` | `0781394`, `899a588` | Lint/build |

Status: lint, 196 tes, build lokal, dan CI `Periksa` pada `7bacb36` lulus **[Tinggi]**.
**Belum ada yang diuji di HP asli.** Halaman `/preview/` yang terbit belum dibuka oleh AI.

Catatan CSV:
- Nominal selalu positif. Untuk `penyesuaian`, tanda mengikuti kolom `Jenis`.
- Belanja stok tidak mengisi `HPP Total`.
- Saat mencocokkan dengan layar, hitung hanya baris `Aktif`. Baris emas `Batal`/`Bentrok` tidak dihitung.

### 2.3 Review otomatis (Codex) pada PR #20

| Temuan | Status |
|---|---|
| Data contoh yang diubah tertimpa tanpa salinan | Diperbaiki (`7f28bcf`, `899a588`) |
| Isian saat buku diganti bisa hilang | Diperbaiki (`ae9551f`) |
| Kolom CSV `Kelompok` bergantung teks nota | Diperbaiki sebagian (`d3b6627`); sisanya A2 |
| Kontak mengabaikan catatan bernota `REKONSILIASI` | Tercakup `d3b6627` |
| Satu commit per perbaikan dilanggar | Tidak terbukti: commit sudah terpisah |

Utas komentar belum dibalas atau ditutup. Review untuk `7bacb36` masih berjalan saat dokumen ditulis: **cek dulu** **[Rendah]**.

## 3. Rencana yang belum selesai (urut prioritas)

### Langkah 0 — Rilis (pemilik)

1. Cadangkan kedua HP ke luar HP.
2. Buka `/preview/`; "Versi aplikasi" di Pengaturan harus sama dengan commit terakhir `preview` (`git rev-parse --short origin/preview`).
3. Uji dengan `UJI-HP.md`, terutama "Tindak lanjut review PR #20" dan "Retur atas penjualan bulan lalu".
4. Gabungkan PR #20; perbarui kedua HP.
5. Uji offline di versi asli.

Catatan rilis: angka Laporan bulan yang berisi retur atas penjualan lama akan **berubah** (sebelumnya dibatasi 0). Ini disengaja.

### Prioritas 1 — pisahkan asal pratinjau (sebelum migrasi)

Pratinjau dan asli berbagi satu asal web, hanya dipisah awalan `pratinjau_` (`utils/namespace.ts`), sehingga kode pratinjau yang salah bisa menyentuh data asli. Usulan: pindahkan pratinjau ke asal lain yang gratis. **Jangan** ubah alamat versi asli (data HP tidak ikut pindah). Perlu persetujuan pemilik dan pengaturan sekali.

### Prioritas 2 — tanpa ubah struktur data

- **A5 — pembayaran bertanggal sebelum tagihan (butuh persetujuan).** `DebtFormModal.tsx` selalu mengisi `createdDate` = hari ini. Urutan: (1) isian "Tanggal tagihan" (bawaan hari ini; `validateDebtInput` sudah memeriksa rentang dan kunci bulan); (2) `validateDebtPayment` menolak `date < debt.createdDate`; (3) periksa koreksi tanggal pembayaran lewat `transaction/update`. Jangan pasang aturan di `migrations.ts`. Pesan galat menyebut langkah perbaikan.
- **A7 (butuh K6).** `inventory/add`, `update`, `adjustStock`, `delete` belum memeriksa kunci bulan. Edit nama/harga hari ini tidak boleh ikut terblokir.

### Prioritas 3 — satu migrasi, skema 6 → 7

- **A4 (butuh K2).** Jasa lewat Tagihan/DP masuk "lain-lain". `DebtItem` menyimpan jenis (`jasa`/`barang`/`pesanan`); formulir menanyakannya; `getMonthlySummary` memakainya. Tagihan lama tanpa jenis tetap "lain-lain"; jangan menebak dari judul.
- **A2 sisa (opsional, sekalian).** Field sistem `source: 'cek_saldo'` diisi di `reconciliation/record`. Tandai catatan lama yang lolos `isCashAdjustment` atau id-nya ada di `reconciliations[].adjustmentTxId`.
- Terdampak: `types`, `migrations.ts`, `merge.ts`, `backupPreview.ts`, data contoh, `analytics.ts`, `transactionsCsv.ts`, Beranda, Laporan, tes migrasi dan gabung.
- Rilis: cadangkan kedua HP ke luar HP, perbarui di hari yang sama.

### Prioritas 4 — perapian, perilaku tidak boleh berubah

1. Satukan klasifikasi ke `domain/accounting/classify.ts`: `includes('jasa')`/`includes('penjualan')`, daftar kategori belanja stok (ganda di `reducer.ts` dan `analytics.ts`), rumus sisa tagihan, batas stok lambat 60 hari (3 tempat), dua rumus saldo akun. `getTxCogs` dan `isReturnTx` sudah bersama.
2. Baru pecah `reducer.ts`, `merge.ts`, `BookkeepingContext.tsx`, `App.tsx`, bertahap. `domain` tidak boleh mengimpor React, penyimpanan, atau data contoh.

### Kapan saja

- Jadikan cek "Periksa" syarat wajib PR di pengaturan GitHub (pemilik) **[Rendah]**.
- Tambah tes komponen atau skrip browser tetap untuk alur ganti buku.

**Belum perlu:** server/sinkronisasi awan, state library baru, ORM, pembukuan berpasangan, pemecahan bundle (peringatan >500 kB sudah diketahui), refaktor massal. Penyimpanan JSON tunggal: ukur dulu (ambang usulan 2 MB atau simpan terasa lambat).

## 4. Peta teknis

| Bagian | Berkas (di `src/`) |
|---|---|
| Aksi data (semua mutasi) | `domain/bookkeeping/reducer.ts`, `goldActions.ts`, `validators.ts` |
| Angka laporan, pengingat | `utils/analytics.ts`, `domain/bookkeeping/gold.ts` |
| CSV, ringkasan kontak | `utils/transactionsCsv.ts`, `csv.ts`, `contactStats.ts` |
| Tipe dan versi skema | `types/bookkeeping.ts` |
| Migrasi + Zod, pratinjau cadangan, gabung | `domain/bookkeeping/migrations.ts`, `backupPreview.ts`, `merge.ts` |
| Penyimpanan, salinan Urungkan | `bookStore.ts`, `storage.ts`, `disposable.ts`, `utils/namespace.ts` |
| Konteks React | `context/BookkeepingContext.tsx`, `LockContext.tsx` |
| Formulir catat/koreksi | `components/transactions/`, `components/debts/` |
| PIN | `domain/security/pin.ts` |
| Service worker | dibuat `vite.config.ts`, didaftarkan di `main.tsx` (hanya versi asli) |
| Data contoh, kategori | `data/seedData.ts`, `categories.ts` |
| Tes | `domain/bookkeeping/__tests__/`, `domain/security/__tests__/`, `utils/*.test.ts` |

**Alur data:** UI → `BookkeepingContext` → `applyBookkeepingAction(state, action)` → `{ state, feedback }` → disimpan lewat `bookStore`. Uang emas ada di `goldItems`/`goldSales`, bukan `transactions`. Jenis transaksi: `masuk`, `keluar`, `transfer`, `modal`, `prive`.

**Invarian:** rupiah bulat; void, bukan hapus; maksimal Rp 50 juta per transaksi (`constants.ts`); stok tidak boleh minus lewat input; bulan terkunci menolak perubahan uang; kunci penyimpanan lewat `storageKey()`; teks CSV lewat `csvText()`.

**Jebakan migrasi [Tinggi]:**
- Skema Zod di `migrations.ts` **membuang field yang tidak terdaftar**. Field baru wajib ditambah di tipe **dan** skema Zod.
- Naikkan `CURRENT_SCHEMA_VERSION`, tambah blok `if (detectedVersion < 7)`, tulis tes migrasi.
- `merge.ts` memakai "perubahan terbaru menang" (`updatedAt`); catatan emas: batal selalu menang. Uji gabung dua kali tidak menggandakan.
- Kode lama menolak data versi baru. Tidak ada jalan mundur; perbaiki maju.

## 5. Keputusan, kendala, dan asumsi

### 5.1 Keputusan yang sudah diambil

| Keputusan | Alasan | Konsekuensi |
|---|---|---|
| **K3 (pemilik):** retur mengurangi bulan saat retur | Laporan bulan lalu tidak berubah | Bulan retur bisa minus; margin % disembunyikan bila modal minus |
| Penyesuaian Kas = nota `REKONSILIASI` **dan** (pihak `Penyesuaian Cek Saldo` **atau** catatan berawalan `Koreksi saldo nyata:`) | Menutup cacat tanpa migrasi | Penyesuaian lama yang kedua teksnya diubah terhitung sebagai usaha |
| "Buku boleh dibuang" = persis kosong atau persis data contoh (tanggal diabaikan) | Perbandingan ID melewatkan hasil edit | Perubahan sekecil apa pun dianggap isi pengguna |
| Salinan Urungkan satu slot | Sederhana | Lihat baris berikut |
| Data contoh yang diubah tidak boleh diganti (Buku Kosong/Muat Contoh) selama salinan data asli ada | Mencegah data asli hilang permanen | Kembalikan data asli dulu; catatan di data contoh hilang |
| Pulihkan/Gabung dari buku contoh atau kosong mempertahankan salinan data asli | Sama | "Kembalikan data sebelumnya" memulihkan data asli lama, bukan buku contoh/kosong |
| Saat buku diganti, simpanan baru ditolak (tidak diantrekan) | Paling aman | Tekan Simpan sekali lagi |

### 5.2 Keputusan pemilik yang belum dijawab (jangan menebak)

| ID | Pertanyaan | Usulan | Memblokir |
|---|---|---|---|
| — | Tambah isian "Tanggal tagihan"? | Ya | A5 |
| — | Pindahkan alamat pratinjau? | Ya, sebelum skema 7 | Prioritas 1 |
| K6 | Kunci bulan mencakup stok? | Ya | A7 |
| K2 | DP pesanan diakui saat diterima atau diserahkan? | Saat diterima, tampil "Pesanan belum selesai" | A4 |
| K1 | Laporan berbasis kas atau laba? | Kas; selisih kas jangan disebut "laba" | Istilah laporan |
| K4 | Saldo boleh minus? | Boleh, dengan peringatan | — |
| K5 | Batas Rp 50 juta per transaksi (sudah berlaku)? | Pertahankan | — |
| K7 | Bahan sepuh dihitung modal jasa? | Belum; tulis batasan margin | — |

### 5.3 Kendala

- Tanpa biaya: tidak ada layanan berbayar.
- Pemilik bekerja hanya dari HP; langkah untuknya harus mudah, tanpa terminal.
- Repo publik: jangan memuat token, kata sandi, atau cadangan usaha.
- Tidak ada tes komponen; alur layar mengandalkan `UJI-HP.md` dan browser otomatis.
- PIN bukan enkripsi; keamanan data bergantung pada kunci layar HP dan cadangan.

### 5.4 Asumsi (perlu verifikasi)

- Kedua HP menjalankan versi asli yang sama (`68b58cf`) **[Rendah]**.
- Belum ada catatan penyesuaian lama yang kedua teks sistemnya diubah **[Rendah]**.

## 6. Pengujian dan lingkungan

- Pola tes: `auditFixes.test.ts`, `temuanReview.test.ts` (waktu palsu, `applyBookkeepingAction`, muat ulang lewat `parseAndMigrateBookkeepingData`), `returBulanLain.test.ts`, `salinanUrungkan.test.ts`.
- Uji layar: `npm run build && npx vite preview --port 4173`, buka `http://localhost:4173/`, Playwright 360×740.
  - Di sandbox, proses latar mati saat perintah selesai: jalankan server dan tes dalam satu panggilan.
  - Dialog awal: "Coba Data Contoh" lalu "Jelajahi Data Contoh" (klik bila muncul).
  - Pengaturan: tombol `aria-label="Pengaturan dan cadangan"`. Navigasi: `nav button:visible`.
  - Konfirmasi: "Ya, Kosongkan", "Muat Contoh", "Ya, Kembalikan", "Ya, Timpa Total".
  - Isi buku: IndexedDB `psa_business_db` → store `kv` → `psa_business_bookkeeping_v1`; salinan Urungkan `psa_business_before_restore`. Untuk menyiapkan skenario, ubah isinya lalu muat ulang.
  - Simpan penjualan butuh Sub-kategori. Toast "Urungkan" bertahan ±10 detik.
  - Simulasi penyimpanan lambat: bungkus setter `IDBTransaction.prototype.oncomplete` lewat `add_init_script`.
- Offline: tunggu `navigator.serviceWorker.ready`, matikan jaringan, muat ulang. Pratinjau tidak mendaftarkan service worker.
- CI: `Periksa` pada push `preview` dan PR; lalu `Terbitkan ke GitHub Pages`. Run terbitan menampilkan SHA `main` walau dipicu `preview`; itu normal.
- Dari sandbox Claude, `api.github.com` bisa diakses, `github.io` tidak. API tanpa token cepat terkena batas.
- Penulis commit: `Claude <noreply@anthropic.com>`.
- Push tanpa menyimpan token:
  ```bash
  git -c http.extraheader="AUTHORIZATION: basic $(printf 'x-access-token:%s' "$T" | base64 -w0)" push origin preview
  ```
- Audit sejauh ini tidak membaca semua komponen dan tes baris demi baris. Buktikan temuan dengan tes sebelum memperbaiki.

## 7. Selesai berarti

Lint, tes, build lulus; diuji di 360 px; angka layar = CSV; cadangan lama bisa dipulihkan; gabung 2 HP dua kali tidak menggandakan; `ATURAN-BISNIS.md`, `UJI-HP.md`, dan dokumen ini diperbarui dalam PR yang sama. Yang belum dijalankan ditulis "Perlu verifikasi".

## 8. Perintah pembuka untuk AI berikutnya

> Lanjutkan proyek PSA-Business. Baca `AGENTS.md`, `docs/ATURAN-BISNIS.md`, dan `docs/SERAH-TERIMA.md` di branch `preview`, lalu cocokkan dengan kondisi repo, PR terbuka, dan komentar review. Kerjakan hanya di `preview`, jangan push ke `main`. Sesuaikan rencana bila keliru atau berisiko. Tanyakan keputusan pemilik satu per satu. Jawab dalam Bahasa Indonesia, padat.
