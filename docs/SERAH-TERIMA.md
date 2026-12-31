# Serah Terima dan Rencana Kerja PSA-Business

Diperbarui: 31 Desember 2026. Untuk asisten AI atau pengembang berikutnya.
Keadaan acuan: `main` = `68b58cf` (v1.1.0, skema data 6); `preview` = `ca26972` + commit dokumen ini. PR #20 (`preview` → `main`) **terbuka**, menunggu uji dan penggabungan oleh pemilik.

Label keyakinan: **[Tinggi]** diverifikasi lewat tes atau kode pada tanggal di atas; **[Sedang]** dibaca dari kode atau diuji sebagian; **[Rendah]** perlu verifikasi.

## 0. Mulai di sini

1. Baca `AGENTS.md` → `docs/ATURAN-BISNIS.md` → dokumen ini. Baca `DESIGN.md` bila menyentuh layar, `UJI-HP.md` sebelum menyatakan selesai.
2. Cek keadaan nyata; dokumen ini bisa usang:
   ```bash
   git fetch origin
   git log --oneline origin/main..origin/preview   # belum dirilis
   git log --oneline origin/preview..origin/main   # harus kosong; bila tidak, sinkronkan dulu
   ```
   Cek juga PR terbuka, **komentar review di PR**, dan hasil Actions.
3. `npm ci && npm run lint && npm test && npm run build` harus lulus sebelum mengubah apa pun. Acuan: 34 berkas tes, 193 tes.
4. Tanyakan keputusan yang memblokir (bagian 6), **satu per satu**. Yang sedang menunggu jawaban: **K3**.

## 1. Tujuan dan konteks

**Tujuan:** pembukuan harian yang akurat dan bisa dipakai sendiri oleh pemilik di HP, tanpa tim IT dan tanpa biaya.

- **Usaha:** toko perhiasan imitasi dan jasa (sepuh, patri, reparasi, pesanan) plus buyback emas. Toko tidak menjual emas ke konsumen.
- **Pengguna:** 2 pemilik, HP Android, tanpa terminal.
- **Aplikasi:** PWA statis di GitHub Pages. Tanpa server, akun, atau layanan berbayar. Data di HP (IndexedDB); 2 HP disatukan lewat "Gabungkan Cadangan".
- **Alamat asli (`main`):** https://devpsa-business.github.io/psa-business-pembukuan/
- **Pratinjau (`preview`):** alamat yang sama + `preview/`
- **Repo (publik):** https://github.com/devPSA-Business/psa-business-pembukuan
- **Stack:** React 19, TypeScript 7 (`tsc --noEmit`), Vite 8, Tailwind 4, Zod 4, Vitest 5, lucide-react. **Tidak** memakai Firebase, Dexie, atau Zustand. Skill `psa-it-team` / `psa-business-suite` milik proyek lain; abaikan.

### 1.1 Cara bekerja dengan pemilik

- Bahasa Indonesia, padat, langsung ke inti, markdown. Kerjakan langsung dalam batas yang disepakati; hindari istilah teknis yang tidak perlu.
- Jadilah mitra berpikir: angkat risiko dan peluang tanpa diminta, mulai dari yang paling penting. Tanpa pujian kosong.
- Beri label keyakinan pada klaim teknis penting beserta alasan singkat. Sebutkan trade-off.
- Sertakan bagian `[VISIONER]` (saran ke depan) pada jawaban teknis.
- Bila harus menolak, tawarkan alternatif aman lebih dulu.

### 1.2 Alur kerja dan batas

- Kerja hanya di `preview`. **Jangan push ke `main`. Pemilik yang menggabungkan PR.**
- Setiap push ke `preview` otomatis masuk PR yang terbuka. Sebelum pekerjaan besar (terutama migrasi), minta pemilik merilis yang sudah ada.
- Audit berkas terkait dan terdampak sebelum mengubah; rencana bisa usang. Rencana yang keliru atau berisiko boleh disesuaikan, dengan penjelasan.
- Satu perbaikan satu commit, pesan bahasa Indonesia. Cacat: tulis tes yang gagal dulu.
- Akses tulis: token sementara fine-grained, repo ini saja. Jangan simpan di repo, konfigurasi git, atau catatan.
- Laporan akhir: selesai, cara uji, belum diuji, risiko. "Lulus" hanya untuk yang benar-benar dijalankan.

## 2. Pekerjaan selesai

### 2.1 Sudah dirilis di `main`

PR #1–#19: penyimpanan IndexedDB, pulih/gabung atomik, pratinjau dan CI, Buyback Emas (skema 5), penajaman UI/UX (U-01–U-12), modal rata-rata dan piutang berbarang (skema 6), umpan balik galat, kunci bulan, alur Catat, koreksi utang/piutang, batas nominal.

### 2.2 Selesai di `preview`, menunggu rilis (PR #20)

| ID | Hasil | Commit | Bukti dan sisa |
|---|---|---|---|
| A1 (sebagian) | Retur tidak bergantung urutan catatan | `aba5538` | Tes. Batas bawah 0 menunggu K3 |
| A2 (sebagian) | Nota ketikan `REKONSILIASI` tidak lagi menghilangkan penjualan dari laporan, CSV, kontak | `d3b6627` | Tes. Lihat 5.1 |
| A3 | Buku Kosong dan Data Contoh bisa diurungkan | `a3ad903` | Tes + browser. Satu tingkat (disengaja) |
| A3 susulan | Data contoh yang sudah diubah disimpan salinannya sebelum diganti | `7f28bcf` | Tes, termasuk muat ulang dan ganti bulan |
| Simpan | Catatan baru ditahan selama buku sedang diganti | `ae9551f` | Browser dengan penyimpanan diperlambat. Tanpa tes otomatis |
| Urungkan | Data contoh yang diubah, serta buku kosong, tidak lagi menimpa salinan data asli (`planUndo`) | lihat log | Tes + browser 360 px. Jalur Pulihkan dari file **belum diuji** di browser |
| Operasional | Anjuran kunci layar di Pengaturan PIN; kebiasaan bagikan cadangan di `UJI-HP.md` | lihat log | Lint/build |
| A6 | Jenis/kategori pembayaran tagihan terkunci dan tidak ditawarkan di layar | `e80ccce`, `655c131` | Tes + browser 360 px |
| A8 | CSV: kolom `Kelompok`; `HPP Total` bertanda, menghitung piutang berbarang | `1555b60` | Tes + unduh di browser |
| A9 | Kontak: masuk/keluar dan piutang/utang terpisah; refund mengurangi masuk | `ed610a9` | Tes + browser 360 px. "Masuk" bisa minus bila hanya ada refund |
| A10 | Edit barang tidak menyetel ulang tanggal gerak | `bb94002` | Lint/build. **Belum diuji** |
| A11 | Pengingat tutup bulan menghitung emas; diperbarui saat tanggal berganti | `6d25551` | Tes. Pergantian tanggal **belum diuji** |
| Offline | Versi cache dari isi berkas; `cache: 'reload'`; `ignoreVary` | `48967da`, `e5544e8` | Browser offline lokal. GitHub Pages/HP **belum diuji** |

Status verifikasi pada `ca26972`: lint, 189 tes, build, dan CI `Periksa` lulus **[Tinggi]**.

**Belum ada yang diuji di HP asli.** Halaman `/preview/` yang terbit juga belum dibuka oleh AI.

Catatan CSV:
- Nominal selalu positif. Untuk `penyesuaian`, tanda mengikuti kolom `Jenis`.
- Belanja stok tidak mengisi `HPP Total`.
- Jumlah HPP bisa berbeda dari layar bila retur melebihi penjualan bulan itu (layar dibatasi 0; menunggu K3).
- Baris emas berstatus `Batal` atau `Bentrok` tidak dihitung.

### 2.3 Review otomatis PR #20

Lima temuan per `ca26972`:

| Temuan | Status |
|---|---|
| Data contoh yang diubah tertimpa tanpa salinan | Diperbaiki (`7f28bcf`) |
| Isian saat buku diganti bisa hilang | Diperbaiki (`ae9551f`) |
| Kolom CSV `Kelompok` bergantung teks nota | Diperbaiki sebagian (`d3b6627`) |
| Kontak mengabaikan catatan bernota `REKONSILIASI` | Tercakup `d3b6627` |
| Satu commit per perbaikan dilanggar | Tidak terbukti: commit sudah terpisah |

Utas komentar di GitHub belum dibalas atau ditutup. Cek temuan baru sebelum melanjutkan.

## 3. Rencana yang belum selesai

Urut prioritas. Butir Tahap 1–3 masih ada di kode per 31 Des 2026 **[Tinggi]**, kecuali disebut lain.

### Langkah 0 — Rilis (pemilik) — langkah berikutnya

1. Cadangkan kedua HP ke luar HP.
2. Uji `/preview/` dengan `UJI-HP.md`, terutama "Tindak lanjut review PR #20".
3. Gabungkan PR #20.
4. Uji offline di versi asli.

### Tahap 1 — tanpa ubah struktur data

- **A1 sisa (butuh K3).** Bila "bulan retur": hapus `Math.max(0, …)` pada `cogsTotal`/`linkedSalesIncome` di `getMonthlySummary`; periksa angka minus dan persentase margin di `ReportsView.tsx`; tes retur bulan berikutnya = -100rb/-60rb; tambah tes CSV = layar.
- **A5 — pembayaran bertanggal sebelum tagihan (butuh persetujuan).** `DebtFormModal.tsx` selalu mengisi `createdDate` = hari ini. Urutan: (1) tambah isian "Tanggal tagihan" (bawaan hari ini; `validateDebtInput` sudah memeriksa rentang dan kunci bulan); (2) di `validateDebtPayment` tolak `date < debt.createdDate`; (3) periksa koreksi tanggal pembayaran lewat `transaction/update`. Jangan pasang aturan di `migrations.ts`. Pesan galat menyebut langkah perbaikan.

### Tahap 2 — satu migrasi, skema 6 → 7

- **A4 — jasa lewat Tagihan/DP masuk "lain-lain" (butuh K2).** `DebtItem` menyimpan jenis (`jasa`/`barang`/`pesanan`); formulir menanyakannya; `getMonthlySummary` memakainya. Tagihan lama tanpa jenis tetap "lain-lain"; jangan menebak dari judul.
- **A2 sisa (opsional, sekalian migrasi ini).** Field sistem `source: 'cek_saldo'`, diisi di `reconciliation/record`. Tandai catatan lama yang lolos `isCashAdjustment` atau id-nya ada di `reconciliations[].adjustmentTxId`.
- Berkas terdampak: `types`, `migrations.ts`, `merge.ts`, `backupPreview.ts`, data contoh, `analytics.ts`, `transactionsCsv.ts`, Beranda, Laporan, tes migrasi dan gabung.
- Rilis: cadangkan kedua HP ke luar HP, perbarui keduanya di hari yang sama.

### Tahap 3

- **Pratinjau satu asal web dengan asli.** Hanya dipisah awalan `pratinjau_` (`namespace.ts`), jadi kode pratinjau yang salah bisa menyentuh data asli. Usulan: pindahkan pratinjau ke asal lain yang gratis. **Jangan** ubah alamat versi asli (data HP tidak ikut pindah). Disarankan didahulukan sebelum migrasi Tahap 2.
- **A7 (butuh K6).** `inventory/add`, `update`, `adjustStock`, `delete` tidak memeriksa kunci bulan. Edit nama/harga hari ini tidak boleh ikut terblokir.

### Operasional

- (Teks "PIN bukan enkripsi" dan pengingat cadangan lewat 3 hari sudah ada **[Sedang]**.)
- Jadikan cek "Periksa" syarat wajib PR di pengaturan GitHub **[Rendah]**.

### Tahap 4 — perapian, perilaku tidak boleh berubah

1. Satukan klasifikasi ke `domain/accounting/classify.ts`: `includes('jasa')`/`includes('penjualan')`, daftar kategori belanja stok (ganda di `reducer.ts` dan `analytics.ts`), rumus sisa tagihan, batas stok lambat 60 hari (3 tempat), dua rumus saldo akun. `getTxCogs` dan `isReturnTx` sudah jadi fungsi bersama.
2. Baru pecah `reducer.ts`, `merge.ts`, `BookkeepingContext.tsx`, `App.tsx`, bertahap. `domain` tidak boleh mengimpor React, penyimpanan, atau data contoh.

**Belum perlu:** server/sinkronisasi awan, state library baru, ORM, pembukuan berpasangan, pemecahan bundle (peringatan >500 kB sudah diketahui), refaktor massal. Penyimpanan JSON tunggal: ukur dulu (ambang usulan 2 MB atau simpan terasa lambat).

## 4. Peta teknis

| Bagian | Berkas (di `src/`) |
|---|---|
| Aksi data (semua mutasi) | `domain/bookkeeping/reducer.ts` (±1.280 baris), `goldActions.ts`, `validators.ts` |
| Angka laporan, pengingat | `utils/analytics.ts`, `domain/bookkeeping/gold.ts` |
| CSV, ringkasan kontak | `utils/transactionsCsv.ts`, `csv.ts`, `contactStats.ts` |
| Tipe dan versi skema | `types/bookkeeping.ts` |
| Migrasi + skema Zod, cadangan, gabung | `migrations.ts`, `backupPreview.ts`, `merge.ts` |
| Penyimpanan | `bookStore.ts`, `storage.ts`, `disposable.ts`, `utils/namespace.ts` |
| Konteks React | `context/BookkeepingContext.tsx`, `LockContext.tsx` |
| Formulir catat/koreksi | `components/transactions/`, `components/debts/` |
| PIN | `domain/security/pin.ts` |
| Service worker | dibuat `vite.config.ts`, didaftarkan di `main.tsx` (hanya versi asli) |
| Data contoh, kategori | `data/seedData.ts`, `categories.ts` |
| Tes | `domain/bookkeeping/__tests__/`, `domain/security/__tests__/`, `utils/*.test.ts` |

**Alur data:** UI → `BookkeepingContext` → `applyBookkeepingAction(state, action)` → `{ state, feedback }` → disimpan lewat `bookStore`. Uang emas ada di `goldItems`/`goldSales`, bukan `transactions`. Jenis transaksi: `masuk`, `keluar`, `transfer`, `modal`, `prive`.

**Invarian:** rupiah bulat; void, bukan hapus; maksimal Rp 50 juta per transaksi (`constants.ts`); stok tidak boleh minus lewat input; bulan terkunci menolak perubahan uang; kunci penyimpanan lewat `storageKey()`; teks CSV lewat `csvText()`. Lengkapnya di `ATURAN-BISNIS.md`.

**Jebakan migrasi [Tinggi]:**
- Skema Zod di `migrations.ts` **membuang field yang tidak terdaftar**. Field baru wajib ditambah di tipe **dan** skema Zod.
- Naikkan `CURRENT_SCHEMA_VERSION`, tambah blok `if (detectedVersion < 7)`, tulis tes migrasi.
- `merge.ts` memakai "perubahan terbaru menang" (`updatedAt`); catatan emas: batal selalu menang. Uji gabung dua kali tidak menggandakan.
- Kode lama menolak data versi baru. Tidak ada jalan mundur; perbaiki maju.

## 5. Keputusan, kendala, dan asumsi

### 5.1 Keputusan teknis yang sudah diambil

| Keputusan | Alasan | Konsekuensi |
|---|---|---|
| Penyesuaian Kas = nota `REKONSILIASI` **dan** (pihak `Penyesuaian Cek Saldo` **atau** catatan berawalan `Koreksi saldo nyata:`) | Menutup cacat tanpa migrasi | Penyesuaian lama yang kedua teks sistemnya sudah diubah akan terhitung sebagai usaha |
| "Buku boleh dibuang" = isinya persis kosong atau persis data contoh (tanggal diabaikan) | Perbandingan ID saja melewatkan hasil edit | Perubahan sekecil apa pun membuat salinan baru |
| Salinan Urungkan hanya satu tingkat | Disengaja | Data contoh yang diubah tidak bisa diganti selama salinan data asli ada; kembalikan data asli dulu |
| Saat buku diganti, simpanan baru ditolak (bukan diantrekan) | Paling sederhana dan aman | Pengguna menekan Simpan sekali lagi |

### 5.2 Keputusan pemilik (belum dijawab; jangan menebak)

| ID | Pertanyaan | Usulan | Memblokir |
|---|---|---|---|
| **K3** (sudah ditanyakan) | Retur penjualan bulan lalu mengurangi bulan mana? | Bulan retur; laporan bulan itu bisa minus | A1 sisa |
| — | Tambah isian "Tanggal tagihan"? | Ya | A5 |
| K2 | DP pesanan diakui saat diterima atau diserahkan? | Saat diterima, tampil "Pesanan belum selesai" | A4 |
| K6 | Kunci bulan mencakup stok? | Ya | A7 |
| K1 | Laporan berbasis kas atau laba? | Kas; selisih kas jangan disebut "laba" | Istilah laporan |
| K4 | Saldo boleh minus? | Boleh, dengan peringatan | — |
| K5 | Batas Rp 50 juta per transaksi (sudah berlaku)? | Pertahankan | — |
| K7 | Bahan sepuh dihitung modal jasa? | Belum; tulis batasan margin | — |

### 5.3 Kendala

- Tanpa biaya: tidak ada layanan berbayar.
- Pemilik bekerja hanya dari HP; langkah yang dibebankan harus mudah dan tanpa terminal.
- Repo publik: jangan memuat token, kata sandi, atau cadangan usaha.
- Tidak ada tes komponen; alur layar mengandalkan `UJI-HP.md` dan browser otomatis.

### 5.4 Asumsi (perlu verifikasi)

- Kedua HP menjalankan versi asli yang sama (`68b58cf`) **[Rendah]**.
- Belum ada catatan penyesuaian lama yang kedua teks sistemnya sudah diubah **[Rendah]**.

## 6. Pengujian dan lingkungan

- Pola tes: `auditFixes.test.ts`, `temuanReview.test.ts` (waktu palsu, `applyBookkeepingAction`, muat ulang lewat `parseAndMigrateBookkeepingData`).
- Uji layar: `npm run build && npx vite preview --port 4173`, buka `http://localhost:4173/`, Playwright 360×740.
  - Di sandbox, proses latar mati saat perintah selesai: jalankan server dan tes dalam satu panggilan.
  - Dialog awal: "Coba Data Contoh" lalu "Jelajahi Data Contoh" (klik hanya bila muncul).
  - Navigasi: `nav button:visible` berteks `Beranda`/`Riwayat`/`Menu`.
  - Simpan penjualan butuh Sub-kategori. Verifikasi lewat isi IndexedDB (kunci `psa_business_bookkeeping_v1`). Toast "Urungkan" bertahan ±10 detik.
  - Simulasi penyimpanan lambat: bungkus setter `IDBTransaction.prototype.oncomplete` lewat `add_init_script` dan tunda panggilannya.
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
