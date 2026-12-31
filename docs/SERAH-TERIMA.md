# Serah Terima dan Rencana Kerja PSA-Business

Diperbarui: 31 Desember 2026. Untuk asisten AI atau pengembang berikutnya.
Keadaan acuan: `main` = `68b58cf` (v1.1.0, skema data 6); `preview` = `08d9ea0` + commit dokumen ini. PR #20 (`preview` → `main`) masih **terbuka**.

Label keyakinan: **[Tinggi]** diverifikasi lewat tes atau kode pada tanggal di atas; **[Sedang]** dibaca dari kode atau diuji sebagian; **[Rendah]** perlu verifikasi.

## 0. Mulai di sini

1. Baca `AGENTS.md` → `docs/ATURAN-BISNIS.md` → dokumen ini. Baca `DESIGN.md` bila menyentuh layar, `UJI-HP.md` sebelum menyatakan selesai.
2. Cek keadaan nyata; dokumen ini bisa usang:
   ```bash
   git fetch origin
   git log --oneline origin/main..origin/preview   # belum dirilis
   git log --oneline origin/preview..origin/main   # harus kosong; bila tidak, sinkronkan dulu
   ```
   Cek juga PR terbuka dan hasil Actions.
3. `npm ci && npm run lint && npm test && npm run build` harus lulus sebelum mengubah apa pun. Acuan: 33 berkas tes, 189 tes.
4. Tanyakan keputusan yang memblokir (bagian 6), **satu per satu**. Pertanyaan yang sedang menunggu jawaban: **K3**.

## 1. Konteks

- Pembukuan toko perhiasan imitasi dan jasa (sepuh, patri, reparasi, pesanan) plus buyback emas. 2 pemilik, tanpa tim IT, HP Android, umumnya tanpa terminal. Toko tidak menjual emas ke konsumen.
- PWA statis di GitHub Pages. Tanpa server, akun, atau layanan berbayar. Data di HP (IndexedDB); 2 HP disatukan lewat "Gabungkan Cadangan".
- Asli (`main`): https://devpsa-business.github.io/psa-business-pembukuan/
- Pratinjau (`preview`): alamat yang sama + `preview/`
- Repo (publik): https://github.com/devPSA-Business/psa-business-pembukuan
- Stack: React 19, TypeScript 7 (`tsc --noEmit`), Vite 8, Tailwind 4, Zod 4, Vitest 5, lucide-react. **Tidak** memakai Firebase, Dexie, atau Zustand. Skill `psa-it-team` / `psa-business-suite` milik proyek lain; abaikan.

## 2. Cara bekerja dengan pemilik

- Bahasa Indonesia, padat, langsung ke inti, markdown. Kerjakan langsung; jelaskan seperlunya, hindari istilah teknis yang tidak perlu.
- Jadilah mitra berpikir: angkat risiko dan peluang tanpa diminta, mulai dari yang paling penting. Tanpa pujian kosong.
- Beri label keyakinan pada klaim teknis penting beserta alasan singkat. Sebutkan trade-off.
- Sertakan bagian `[VISIONER]` (saran ke depan) pada jawaban teknis.
- Bila harus menolak, tawarkan alternatif aman lebih dulu.
- Pemilik sudah memahami risiko token; tidak perlu diingatkan berulang.
- Rencana boleh disesuaikan bila keliru, usang, atau berisiko, berdasarkan isi repo. Jelaskan perubahannya.

## 3. Alur kerja dan batas

- Kerja hanya di `preview`. Jangan push ke `main`. **Pemilik yang menggabungkan PR.**
- Setiap push ke `preview` otomatis masuk PR yang terbuka. Sebelum menambah pekerjaan besar (terutama migrasi), minta pemilik merilis dulu yang sudah ada.
- Satu perbaikan satu commit, pesan bahasa Indonesia. Cacat: tulis tes yang gagal dulu.
- Akses tulis: token sementara fine-grained, repo ini saja. Jangan simpan di repo, konfigurasi git, atau catatan.
- Lapor: selesai, cara uji, belum diuji, risiko. "Lulus" hanya untuk yang benar-benar dijalankan.

## 4. Peta teknis

### 4.1 Berkas

| Bagian | Berkas |
|---|---|
| Aksi data (semua mutasi) | `src/domain/bookkeeping/reducer.ts` (±1.280 baris), `goldActions.ts`, `validators.ts` |
| Angka laporan, pengingat | `src/utils/analytics.ts`, `src/domain/bookkeeping/gold.ts` |
| CSV, ringkasan kontak | `src/utils/transactionsCsv.ts`, `csv.ts`, `contactStats.ts` |
| Tipe dan versi skema | `src/types/bookkeeping.ts` |
| Migrasi + skema Zod, cadangan, gabung | `migrations.ts`, `backupPreview.ts`, `merge.ts` |
| Penyimpanan | `bookStore.ts`, `storage.ts`, `src/utils/namespace.ts` |
| Konteks React | `src/context/BookkeepingContext.tsx`, `LockContext.tsx` |
| Formulir catat/koreksi | `src/components/transactions/`, `src/components/debts/` |
| PIN | `src/domain/security/pin.ts` |
| Service worker | dibuat oleh `vite.config.ts`, didaftarkan di `src/main.tsx` (hanya versi asli) |
| Data contoh, kategori | `src/data/seedData.ts`, `categories.ts` |
| Tes | `src/domain/bookkeeping/__tests__/`, `src/domain/security/__tests__/`, `src/utils/*.test.ts` |

### 4.2 Alur data

UI → `BookkeepingContext` → `applyBookkeepingAction(state, action)` → `{ state, feedback }` → disimpan lewat `bookStore`. Uang emas ada di `goldItems`/`goldSales`, bukan `transactions`. Jenis transaksi: `masuk`, `keluar`, `transfer`, `modal`, `prive`.

### 4.3 Invarian

Rupiah bulat; void, bukan hapus; maksimal Rp 50 juta per transaksi (`constants.ts`); stok tidak boleh minus lewat input; bulan terkunci menolak perubahan uang; kunci penyimpanan lewat `storageKey()`; teks CSV lewat `csvText()`. Lengkapnya di `ATURAN-BISNIS.md`.

### 4.4 Jebakan migrasi **[Tinggi]**

- Skema Zod di `migrations.ts` **membuang field yang tidak terdaftar**. Field baru wajib ditambah di tipe **dan** skema Zod, atau hilang saat dimuat/dipulihkan.
- Naikkan `CURRENT_SCHEMA_VERSION`, tambah blok `if (detectedVersion < 7)`, tulis tes migrasi.
- `merge.ts` memakai "perubahan terbaru menang" (`updatedAt`); catatan emas: batal selalu menang. Uji gabung dua kali tidak menggandakan.
- Kode lama menolak data versi baru. Tidak ada jalan mundur; perbaiki maju.

## 5. Status dan rencana

### 5.1 Sudah dirilis di `main`

PR #1–#19: penyimpanan IndexedDB, pulih/gabung atomik, pratinjau dan CI, Buyback Emas (skema 5), penajaman UI/UX (U-01–U-12), modal rata-rata dan piutang berbarang (skema 6), umpan balik galat, kunci bulan, alur Catat, koreksi utang/piutang, batas nominal.

### 5.2 Selesai di `preview`, menunggu rilis (PR #20)

| ID | Isi | Commit | Bukti dan sisa |
|---|---|---|---|
| A1 (sebagian) | Retur tidak bergantung urutan catatan | `aba5538` | Tes `auditFixes`. Batas bawah 0 menunggu K3 |
| A6 | Jenis/kategori pembayaran tagihan terkunci; pilihan kategori disembunyikan saat koreksi | `e80ccce` dan commit sesudahnya | Tes + browser 360 px |
| A3 | Buku Kosong dan Data Contoh bisa diurungkan | `a3ad903` | Tes + browser. Hanya satu tingkat (disengaja). Buku berisi data contoh saja dianggap boleh dibuang |
| A10 | Edit barang tidak menyetel ulang tanggal gerak | `bb94002` | Lint/build. **Belum diuji** |
| A11 | Pengingat tutup bulan menghitung emas; diperbarui saat tanggal berganti | `6d25551` | Tes. Pergantian tanggal **belum diuji** |
| A9 | Kontak: masuk/keluar dan piutang/utang terpisah; refund mengurangi masuk | `ed610a9` | Tes + browser 360 px. "Masuk" bisa minus bila hanya ada refund |
| A8 | CSV: kolom `Kelompok`; `HPP Total` bertanda, menghitung piutang berbarang | `1555b60` | Tes + unduh di browser |
| Offline | Versi cache dari isi berkas; `cache: 'reload'`; `ignoreVary` | `48967da`, `e5544e8` | Browser offline lokal. GitHub Pages/HP **belum diuji** |

Tindak lanjut review otomatis PR #20:

- Data contoh yang sudah diubah kini disimpan salinannya sebelum diganti (tes).
- Catatan baru ditahan selama buku sedang diganti (browser, penyimpanan diperlambat buatan).
- **A2 (sebagian, tanpa migrasi):** Penyesuaian Kas kini butuh nomor nota `REKONSILIASI` **dan** teks sistem (pihak atau catatan). Catatan sistem yang kedua teksnya sudah dikoreksi pengguna akan terhitung sebagai usaha.
- Temuan "satu commit per perbaikan" tidak terbukti: commit sudah terpisah.

**Belum ada yang diuji di HP asli.** Halaman `/preview/` yang terbit juga belum dibuka oleh AI.

Catatan CSV:
- Nominal selalu positif. Untuk `penyesuaian`, tanda mengikuti kolom `Jenis`.
- Belanja stok tidak lagi mengisi `HPP Total`.
- Jumlah HPP bisa berbeda dari layar bila retur melebihi penjualan bulan itu (layar dibatasi 0; menunggu K3).
- Baris emas berstatus `Batal` atau `Bentrok` tidak dihitung.

### 5.3 Belum dikerjakan, urut prioritas

Diverifikasi masih ada di kode per 31 Des 2026 **[Tinggi]**, kecuali disebut lain.

**Langkah 0 — Rilis.** Pemilik mencadangkan kedua HP ke luar HP, menguji `/preview/` dengan `UJI-HP.md`, lalu menggabungkan PR #20. Setelah itu uji offline di versi asli.

**Tahap 1 — tanpa ubah struktur data**

- **A1 sisa (butuh K3).** Bila "bulan retur": hapus `Math.max(0, …)` pada `cogsTotal`/`linkedSalesIncome` di `getMonthlySummary`; periksa angka minus dan persentase margin di `ReportsView.tsx` (margin kini `null` bila penjualan ≤ 0); tes retur bulan berikutnya = -100rb/-60rb; tambah tes CSV = layar.
- **A5 — pembayaran bertanggal sebelum tagihan (butuh persetujuan).** `DebtFormModal.tsx` selalu mengisi `createdDate` = hari ini, jadi urutannya: (1) tambah isian "Tanggal tagihan" (bawaan hari ini; `validateDebtInput` sudah memeriksa rentang dan kunci bulan); (2) di `validateDebtPayment` tolak `date < debt.createdDate`; (3) periksa koreksi tanggal pembayaran lewat `transaction/update`. Jangan pasang aturan di `migrations.ts`. Pesan galat menyebut langkah perbaikan.

**Tahap 2 — satu migrasi, skema 6 → 7**

- **A2 sisa (opsional, ikut migrasi A4).** Field sistem `source: 'cek_saldo'` agar klasifikasi tidak bergantung teks sama sekali. Tandai catatan lama yang lolos `isCashAdjustment` atau id-nya ada di `reconciliations[].adjustmentTxId`.
- **A4 — jasa lewat Tagihan/DP masuk "lain-lain" (butuh K2).** `DebtItem` menyimpan jenis (`jasa`/`barang`/`pesanan`); formulir menanyakannya; `getMonthlySummary` memakainya. Tagihan lama tanpa jenis tetap "lain-lain"; jangan menebak dari judul.
- Berkas terdampak: `types`, `migrations.ts`, `merge.ts`, `backupPreview.ts`, data contoh, `analytics.ts`, `transactionsCsv.ts`, Beranda, Laporan, tes migrasi dan gabung.
- Rilis: cadangkan kedua HP ke luar HP, perbarui keduanya di hari yang sama.

**Tahap 3**

- **A7 (butuh K6).** `inventory/add`, `update`, `adjustStock`, `delete` tidak memeriksa kunci bulan. Hati-hati: edit nama/harga hari ini tidak boleh ikut terblokir.
- **Pratinjau satu asal web dengan asli.** Hanya dipisah awalan `pratinjau_` (`namespace.ts`), jadi kode pratinjau yang salah bisa menyentuh data asli. Usulan: pindahkan pratinjau ke asal lain yang gratis. **Jangan** ubah alamat versi asli (data HP tidak ikut pindah).

**Operasional**

- Panduan "kunci layar HP wajib" belum ada di aplikasi. (Teks "PIN bukan enkripsi" dan pengingat cadangan lewat 3 hari **sudah ada**.)
- Anjuran membagikan cadangan tiap tutup toko: belum ada sebagai kebiasaan tertulis.
- Jadikan cek "Periksa" syarat wajib PR di pengaturan GitHub **[Rendah]** (belum diverifikasi).

**Tahap 4 — perapian, perilaku tidak boleh berubah**

1. Satukan klasifikasi ke `domain/accounting/classify.ts`: `includes('jasa')`/`includes('penjualan')`, daftar kategori belanja stok (ganda di `reducer.ts` dan `analytics.ts`), rumus sisa tagihan, batas stok lambat 60 hari (3 tempat), dua rumus saldo akun. `getTxCogs` dan `isReturnTx` sudah jadi fungsi bersama.
2. Baru pecah `reducer.ts`, `merge.ts`, `BookkeepingContext.tsx`, `App.tsx`, bertahap. `domain` tidak boleh mengimpor React, penyimpanan, atau data contoh.

**Belum perlu:** server/sinkronisasi awan, state library baru, ORM, pembukuan berpasangan, pemecahan bundle (peringatan >500 kB saat build sudah diketahui), refaktor massal. Penyimpanan JSON tunggal: ukur dulu (ambang usulan 2 MB atau simpan terasa lambat).

## 6. Keputusan pemilik

Semuanya **belum dijawab**. Jangan menebak.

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

## 7. Pengujian dan lingkungan

- Pola tes: `auditFixes.test.ts` (waktu palsu, `applyBookkeepingAction`, `createEmptyState`). Tidak ada tes komponen; alur layar mengandalkan `UJI-HP.md`.
- Uji layar: `npm run build && npx vite preview --port 4173`, Playwright 360×740.
  - Di sandbox, proses latar mati saat perintah selesai: jalankan server dan tes dalam satu panggilan.
  - Tutup dialog awal: "Coba Data Contoh" lalu "Jelajahi Data Contoh".
  - Navigasi: `nav button:visible` berteks `Beranda`/`Riwayat`/`Menu`.
  - Simpan penjualan butuh Sub-kategori. Verifikasi lewat isi IndexedDB (kunci `psa_business_bookkeeping_v1`), bukan hanya teks. Toast "Urungkan" bertahan ±10 detik.
- Offline: tunggu `navigator.serviceWorker.ready`, matikan jaringan, muat ulang. Pratinjau tidak mendaftarkan service worker.
- CI: `Periksa` pada push `preview` dan PR; lalu `Terbitkan ke GitHub Pages`. Run terbitan menampilkan SHA `main` walau dipicu `preview`; itu normal.
- Dari sandbox Claude, `api.github.com` bisa diakses, `github.io` tidak. API tanpa token cepat terkena batas.
- Penulis commit di riwayat terbaru: `Claude <noreply@anthropic.com>`.
- Push tanpa menyimpan token:
  ```bash
  git -c http.extraheader="AUTHORIZATION: basic $(printf 'x-access-token:%s' "$T" | base64 -w0)" push origin preview
  ```
- Audit awal tidak membaca semua komponen dan tes baris demi baris. Buktikan temuan dengan tes sebelum memperbaiki.

## 8. Selesai berarti

Lint, tes, build lulus; diuji di 360 px; angka layar = CSV; cadangan lama bisa dipulihkan; gabung 2 HP dua kali tidak menggandakan; `ATURAN-BISNIS.md`, `UJI-HP.md`, dan dokumen ini diperbarui dalam PR yang sama. Yang belum dijalankan ditulis "Perlu verifikasi".

## 9. Perintah pembuka untuk AI berikutnya

> Lanjutkan proyek PSA-Business. Baca `AGENTS.md`, `docs/ATURAN-BISNIS.md`, dan `docs/SERAH-TERIMA.md` di branch `preview`, lalu cocokkan dengan kondisi repo dan PR terbuka. Kerjakan hanya di `preview`, jangan push ke `main`. Sesuaikan rencana bila keliru atau berisiko. Tanyakan keputusan pemilik satu per satu. Jawab dalam Bahasa Indonesia, padat.
