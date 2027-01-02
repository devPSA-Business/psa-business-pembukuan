# Serah Terima dan Rencana Kerja PSA-Business

Diperbarui: 31 Desember 2026, setelah penambahan paket dokumentasi fondasi. Untuk asisten AI atau pengembang berikutnya.

| Acuan | Keadaan saat ditulis |
|---|---|
| `main` (versi asli) | `723acf7` (merge PR #20, 15.14 WIB), v1.1.0, skema data 6 |
| Penerbitan | Berhasil 15.15 WIB; 36 berkas tes, 204 tes, build lulus |
| `preview` | diselaraskan dengan `main`, ditambah commit dokumen ini |
| PR #20 | Digabung oleh pemilik |
| Review otomatis | Codex pada `aef1024` selesai tanpa komentar baru |
| Uji di HP | **Belum ada laporan** hasil uji dari pemilik |

Label keyakinan: **[Tinggi]** diverifikasi lewat tes atau dijalankan; **[Sedang]** dibaca dari kode atau diuji sebagian; **[Rendah]** perlu verifikasi.

> **Kondisi terbaru ada di bagian 12 (paling akhir).** Tabel di atas dan bagian 3 ditulis sebelum PR #21 dan #22 digabung.

## 0. Mulai di sini

1. Baca `AGENTS.md` → `docs/README.md` → dokumen domain/akuntansi/arsitektur/data yang relevan → dokumen ini. Baca `DESIGN.md` bila menyentuh layar, `UJI-HP.md` sebelum menyatakan selesai.
2. Cek keadaan nyata; dokumen ini bisa usang:
   ```bash
   git fetch origin
   git log --oneline origin/main..origin/preview   # belum dirilis
   git log --oneline origin/preview..origin/main   # harus kosong; bila tidak, sinkronkan dulu
   ```
   Cek juga PR terbuka, **komentar review di PR**, dan hasil Actions.
3. `npm ci && npm run lint && npm test && npm run build` harus lulus sebelum mengubah apa pun. Bila paket tidak bisa dipasang, lihat bagian 6.3.
4. Urutan berikutnya: verifikasi pasca-rilis (3.1) → pisahkan pratinjau (3.2) → migrasi skema 7 (3.3).

## 1. Tujuan dan konteks

**Tujuan:** pembukuan harian yang akurat dan bisa dipakai sendiri oleh pemilik di HP, tanpa tim IT dan tanpa biaya. **Jangan tulis ulang aplikasi**: audit menilai pondasinya layak.

| Hal | Isi |
|---|---|
| Usaha | Toko perhiasan imitasi dan jasa (perawatan, sepuh, patri, reparasi, pesanan) plus buyback emas. Toko **tidak** menjual emas ke konsumen dan tidak menyimpan stok emas dagangan |
| Pengguna | 2 pemilik, HP Android, tanpa terminal |
| Aplikasi | PWA statis di GitHub Pages; data di IndexedDB; 2 HP disatukan lewat "Gabungkan Cadangan" |
| Versi asli (`main`) | https://devpsa-business.github.io/psa-business-pembukuan/ |
| Pratinjau (`preview`) | alamat yang sama + `preview/` |
| Repo (publik) | https://github.com/devPSA-Business/psa-business-pembukuan |
| Stack | React 19, TypeScript 7, Vite 8, Tailwind 4, Zod 4, Vitest 5, lucide-react |

Tidak memakai Firebase, Dexie, atau Zustand. Proyek "PSA Business Suite" dan skill `psa-it-team` adalah proyek lain; jangan campur kode, data, atau aturannya.

**Akar masalah dari audit:** aturan akuntansi dulu tidak tertulis, lalu disimpulkan kode dari teks kategori dan teks bebas. Tes lulus tidak berarti aturannya benar. Acuan aturan sekarang: `docs/ATURAN-BISNIS.md`.

### 1.1 Cara bekerja dengan pemilik

- Bahasa Indonesia, padat, langsung ke inti, markdown. Hindari istilah teknis yang tidak perlu.
- Mitra berpikir: angkat risiko dan peluang tanpa diminta, mulai dari yang terpenting. Tanpa pujian kosong.
- Beri label keyakinan pada klaim teknis penting; sebutkan trade-off.
- Sertakan `[VISIONER]` (saran ke depan) pada jawaban teknis.
- Bila harus menolak, tawarkan alternatif aman lebih dulu.
- Keputusan: pada sesi 31 Des 2026 pemilik meminta AI memutuskan sendiri dengan hati-hati. Di sesi baru, ikuti instruksi pemilik saat itu; bila tidak ada, tanyakan satu per satu.

### 1.2 Alur kerja dan batas

- Kerja hanya di `preview`. **Jangan push ke `main`. Pemilik yang menggabungkan PR.**
- Setiap push ke `preview` otomatis masuk PR terbuka. Sebelum pekerjaan besar (terutama migrasi), minta pemilik merilis yang sudah ada.
- Audit berkas terkait dan terdampak sebelum mengubah. Rencana yang keliru, usang, atau berisiko disesuaikan, dengan penjelasan.
- Satu perbaikan satu commit, pesan bahasa Indonesia. Untuk cacat: tes yang gagal ditulis dulu.
- Jangan menyimpan token di repo, konfigurasi git, atau catatan. Bila token terkirim lewat chat, ingatkan pemilik mencabutnya.
- Laporan akhir: selesai, cara uji, belum diuji, risiko. "Lulus" hanya untuk yang dijalankan.

## 2. Pekerjaan selesai

### 2.1 Sudah dirilis di `main`

PR #20 (31 Des 2026): perbaikan audit, rinciannya di 2.2.

PR #1–#19: penyimpanan IndexedDB, pulih/gabung atomik, pratinjau dan CI, Buyback Emas (skema 5), penajaman UI/UX (U-01–U-12), modal rata-rata dan piutang berbarang (skema 6), umpan balik galat, kunci bulan, alur Catat, koreksi utang/piutang, batas nominal.

### 2.2 Isi PR #20 (sudah di versi asli)

Tidak ada perubahan struktur data (tetap skema 6).

| ID | Hasil | Commit | Bukti dan sisa |
|---|---|---|---|
| A1 | Retur tidak bergantung urutan; retur mengurangi **bulan saat retur**, boleh minus; margin % disembunyikan bila modal minus; ada keterangan di Laporan | `aba5538`, `7bacb36` | **[Tinggi]** tes + browser 360 px; HPP CSV = layar |
| A2 (sebagian) | Nota ketikan `REKONSILIASI` tidak lagi menghilangkan catatan dari laporan, CSV, kontak | `d3b6627` | Tes |
| A3 | Buku Kosong dan Data Contoh bisa diurungkan | `a3ad903`, `7f28bcf` | Tes + browser |
| A5 | Isian "Tanggal Tagihan"; pembayaran dan koreksi tanggalnya tidak boleh sebelum tanggal itu | `1a07fdc` | Tes + CI. Layar **belum diuji** |
| A6 | Jenis/kategori pembayaran tagihan terkunci dan tidak ditawarkan | `e80ccce`, `655c131` | Tes + browser |
| A7 | Jumlah stok tidak bisa diubah pada bulan terkunci; nama dan harga tetap bisa | `858e8c0` | Tes + CI. Layar **belum diuji** |
| A8 | CSV: kolom `Kelompok`; `HPP Total` bertanda, menghitung piutang berbarang | `1555b60` | Tes + unduh di browser |
| A9 | Kontak: masuk/keluar dan piutang/utang terpisah; refund mengurangi masuk | `ed610a9` | Tes + browser. "Masuk" bisa minus bila hanya ada refund |
| Kontak + emas | Uang Beli Emas dari penjual bernama masuk "Keluar" | `9c4e74e` | Tes + CI. Layar **belum diuji** |
| Tanggal gerak | Piutang bertanggal mundur tidak memundurkan tanggal gerak barang | `2c288c2` | Tes + CI |
| A10 | Edit barang tidak menyetel ulang tanggal gerak | `bb94002` | **[Sedang]** kode dibaca ulang; belum diuji di layar |
| A11 | Pengingat tutup bulan menghitung emas; diperbarui saat tanggal berganti | `6d25551` | Tes. Pergantian tanggal **belum diuji** |
| Urungkan | Data contoh yang diubah atau buku kosong tidak lagi menimpa salinan data asli (`planUndo`) | `899a588` | Tes + browser. Alur Gabung **[Sedang]** (tidak diuji di browser) |
| Simpan | Catatan baru ditahan selama buku sedang diganti | `ae9551f` | Browser dengan penyimpanan diperlambat; tanpa tes otomatis |
| Offline | Versi cache dari isi berkas; `cache: 'reload'`; `ignoreVary` | `48967da`, `e5544e8` | Offline lokal. GitHub Pages/HP **belum diuji** |
| Operasional | Anjuran kunci layar HP di Pengaturan PIN; bagikan cadangan tiap tutup toko (`UJI-HP.md`) | `0781394`, `899a588` | Lint/build |

**Belum ada yang diuji di HP asli.** Halaman `/preview/` yang terbit belum pernah dibuka oleh AI.

### 2.3 Perubahan perilaku yang perlu diketahui pemilik

- Laporan bulan yang berisi retur atas penjualan bulan sebelumnya akan **berubah** (dulu dibatasi 0). Disengaja.
- Tagihan lama selalu bertanggal hari dicatat. Pembayaran bertanggal lebih awal dari itu sekarang ditolak. Jalan keluar hanya untuk tagihan yang belum pernah dibayar: hapus, catat ulang dengan Tanggal Tagihan yang benar.
- Kunci stok hanya terasa bila **bulan berjalan** dikunci, karena menu Stok selalu bertanggal hari ini. Hapus barang tidak dikunci.

Catatan CSV: nominal selalu positif (untuk `penyesuaian`, tanda mengikuti kolom `Jenis`); belanja stok tidak mengisi `HPP Total`; saat mencocokkan dengan layar hitung hanya baris `Aktif`.

### 2.4 Review otomatis (Codex) pada PR #20

| Temuan | Status |
|---|---|
| Data contoh yang diubah tertimpa tanpa salinan | Diperbaiki (`7f28bcf`, `899a588`) |
| Isian saat buku diganti bisa hilang | Diperbaiki (`ae9551f`) |
| Kolom CSV `Kelompok` bergantung teks nota | Diperbaiki sebagian (`d3b6627`); sisanya A2 |
| Kontak mengabaikan catatan bernota `REKONSILIASI` | Tercakup `d3b6627` |
| Satu commit per perbaikan dilanggar | Tidak terbukti: commit sudah terpisah |
| **Baru:** koreksi tanggal saja pada data contoh dianggap "belum diubah" (`disposable.ts`) | Belum diperbaiki; tidak terulang pada uji koreksi transaksi (3.4) |
| **Baru:** total uang per kontak tidak menghitung Beli Emas (`contactStats.ts`) | Diperbaiki (`9c4e74e`) |

Utas komentar belum dibalas atau ditutup.

## 3. Rencana yang belum selesai (urut prioritas)

### 3.1 Prioritas 0: verifikasi pasca-rilis (pemilik, hari ini)

1. Cadangkan kedua HP ke luar HP (bila belum dilakukan sebelum merge).
2. Perbarui kedua HP; "Versi aplikasi" di Pengaturan harus `723acf7` atau yang lebih baru **[Sedang]**.
3. Uji di `/preview/` dengan `UJI-HP.md`: "Tanggal tagihan dan kunci stok", "Tindak lanjut review PR #20", "Retur atas penjualan bulan lalu". Jangan mencoba langkah uji di buku asli.
4. Di versi asli: buka sekali saat online, nyalakan mode pesawat, buka lagi.
5. Bandingkan angka Laporan. Bulan berisi retur atas penjualan lama memang berubah.

Bila ada yang salah: minta tangkapan layar dan nomor langkah, perbaiki maju di `preview`.

### 3.2 Prioritas 1: pisahkan asal pratinjau (sebelum migrasi)

Pratinjau dan asli berbagi satu asal web, hanya dipisah awalan `pratinjau_` (`utils/namespace.ts`), sehingga kode pratinjau yang salah bisa menyentuh data asli. Pindahkan pratinjau ke asal lain yang gratis. **Jangan** ubah alamat versi asli (data HP tidak ikut pindah). Sudah diputuskan; **terblokir**: perlu akun/hosting dari pemilik.

### 3.3 Prioritas 2: satu migrasi, skema 6 → 7

Prasyarat "PR #20 dirilis" sudah terpenuhi. Mulai setelah 3.1 tidak menemukan masalah.

- **A4.** Jasa lewat Tagihan/DP masuk "lain-lain". `DebtItem` menyimpan jenis (`jasa`/`barang`/`pesanan`); formulir menanyakannya; `getMonthlySummary` memakainya. Tagihan lama tanpa jenis tetap "lain-lain"; jangan menebak dari judul. DP diakui saat diterima (K2); label "Pesanan belum selesai" masih usulan.
- **A2 sisa (sekalian).** Field sistem `source: 'cek_saldo'` diisi di `reconciliation/record`. Tandai catatan lama yang lolos `isCashAdjustment` atau id-nya ada di `reconciliations[].adjustmentTxId`.
- Terdampak: `types`, `migrations.ts`, `merge.ts`, `backupPreview.ts`, data contoh, `analytics.ts`, `transactionsCsv.ts`, Beranda, Laporan, tes migrasi dan gabung.
- Rilis: cadangkan kedua HP ke luar HP, perbarui di hari yang sama.

### 3.4 Temuan review terbuka (dampak rendah)

**Sidik jari data contoh (`disposable.ts`) [Sedang].**
- Klaim: semua tanggal disamarkan, sehingga perubahan tanggal saja tidak terdeteksi.
- Hasil uji lokal: koreksi tanggal lewat `transaction/update` menambah `updatedAt` dan `deviceId`, sehingga buku **tidak** dianggap bisa dibuang. Jalur lain belum diuji.
- Hanya menyangkut data contoh. Bila diperbaiki: bandingkan selisih hari terhadap satu tanggal acuan.

### 3.5 Prioritas 3 — perapian, perilaku tidak boleh berubah

1. Satukan klasifikasi ke `domain/accounting/classify.ts`: `includes('jasa')`/`includes('penjualan')`, daftar kategori belanja stok (ganda di `reducer.ts` dan `analytics.ts`), rumus sisa tagihan, batas stok lambat 60 hari (3 tempat), dua rumus saldo akun. `getTxCogs` dan `isReturnTx` sudah bersama.
2. Baru pecah `reducer.ts`, `merge.ts`, `BookkeepingContext.tsx`, `App.tsx`, bertahap. `domain` tidak boleh mengimpor React, penyimpanan, atau data contoh.

### 3.6 Kapan saja

- K4 (diperiksa, lihat bagian 12): peringatan saldo akan minus sudah ada pada formulir Catat, pembayaran utang, DP utang, beli emas, dan beli peralatan. Pembatalan (void) yang membuat saldo minus belum diperiksa.
- Jadikan cek "Periksa" syarat wajib PR di pengaturan GitHub (pemilik) **[Rendah]**.
- Tambah tes komponen atau skrip browser tetap untuk alur ganti buku.

**Belum perlu:** server/sinkronisasi awan, state library baru, ORM, pembukuan berpasangan, pemecahan bundle, refaktor massal. Penyimpanan JSON tunggal: ukur dulu (ambang usulan 2 MB atau simpan terasa lambat).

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
| Stok, kontak | `components/assets/InventorySection.tsx`, `ContactsSection.tsx` |
| PIN | `domain/security/pin.ts` |
| Service worker | dibuat `vite.config.ts`, didaftarkan di `main.tsx` (hanya versi asli) |
| Data contoh, kategori | `data/seedData.ts`, `categories.ts` |
| Tes | `domain/bookkeeping/__tests__/`, `domain/security/__tests__/`, `utils/*.test.ts` |

**Alur data:** UI → `BookkeepingContext` → `applyBookkeepingAction(state, action)` → `{ state, feedback }` → disimpan lewat `bookStore`. Uang emas ada di `goldItems`/`goldSales`, bukan `transactions`. Jenis transaksi: `masuk`, `keluar`, `transfer`, `modal`, `prive`.

**Invarian:** rupiah bulat; void, bukan hapus; maksimal Rp 50 juta per transaksi (`constants.ts`); stok tidak boleh minus lewat input; bulan terkunci menolak perubahan uang dan jumlah stok; kunci penyimpanan lewat `storageKey()`; teks CSV lewat `csvText()`.

**Jebakan migrasi [Tinggi]:**
- Skema Zod di `migrations.ts` **membuang field yang tidak terdaftar**. Field baru wajib ditambah di tipe **dan** skema Zod.
- Naikkan `CURRENT_SCHEMA_VERSION`, tambah blok `if (detectedVersion < 7)`, tulis tes migrasi.
- `merge.ts` memakai "perubahan terbaru menang" (`updatedAt`); catatan emas: batal selalu menang. Uji gabung dua kali tidak menggandakan.
- Kode lama menolak data versi baru. Tidak ada jalan mundur; perbaiki maju.
- Jangan pasang aturan validasi baru di `migrations.ts`: data lama harus tetap bisa dibaca.

## 5. Keputusan, kendala, dan asumsi

### 5.1 Keputusan desain

| Keputusan | Alasan | Konsekuensi |
|---|---|---|
| Retur mengurangi bulan saat retur (K3, pemilik) | Laporan bulan lalu tidak berubah | Bulan retur bisa minus; margin % disembunyikan bila modal minus |
| Penyesuaian Kas = nota `REKONSILIASI` **dan** (pihak `Penyesuaian Cek Saldo` **atau** catatan berawalan `Koreksi saldo nyata:`) | Menutup cacat tanpa migrasi | Penyesuaian lama yang kedua teksnya diubah terhitung sebagai usaha |
| "Buku boleh dibuang" = persis kosong atau persis data contoh (tanggal diabaikan) | Perbandingan ID melewatkan hasil edit | Lihat temuan 3.4 |
| Salinan Urungkan satu slot | Sederhana | Lihat dua baris berikut |
| Data contoh yang diubah tidak boleh diganti selama salinan data asli ada | Mencegah data asli hilang permanen | Kembalikan data asli dulu; catatan di data contoh hilang |
| Pulihkan/Gabung dari buku contoh atau kosong mempertahankan salinan data asli | Sama | "Kembalikan data sebelumnya" memulihkan data asli lama |
| Saat buku diganti, simpanan baru ditolak (tidak diantrekan) | Paling aman | Tekan Simpan sekali lagi |
| Koreksi tanggal pembayaran hanya diperiksa bila tanggalnya diubah | Catatan lama tetap bisa dikoreksi | Tanggal lama yang keliru tidak dipaksa diperbaiki |

### 5.2 Keputusan atas delegasi pemilik (31 Des 2026)

| ID | Putusan | Status |
|---|---|---|
| Tanggal tagihan | Isian ditambahkan; pembayaran sebelum tanggal itu ditolak | Selesai |
| K1 | Tetap berbasis kas; selisih kas tidak disebut laba | Berlaku |
| K2 | DP diakui saat diterima | Berlaku; dipakai pada A4 |
| K4 | Saldo boleh minus, dengan peringatan | Ada di alur pencatatan (bagian 12) |
| K5 | Batas Rp 50 juta dipertahankan | Berlaku |
| K6 | Kunci bulan mencakup jumlah stok | Selesai |
| K7 | Bahan sepuh belum dihitung modal jasa; margin hanya untuk barang tertaut stok | Berlaku |
| Alamat pratinjau | Dipisah sebelum skema 7 | Menunggu akun/hosting |

### 5.3 Kendala

- Tanpa biaya: tidak ada layanan berbayar.
- Pemilik bekerja hanya dari HP (akun Claude paket gratis pada sesi ini: tanpa kendali browser/komputer).
- Repo publik: jangan memuat token, kata sandi, atau cadangan usaha.
- Tidak ada tes komponen; alur layar mengandalkan `UJI-HP.md` dan browser otomatis.
- PIN bukan enkripsi; keamanan data bergantung pada kunci layar HP dan cadangan. HP hilang = buku hilang sejak cadangan terakhir.

### 5.4 Asumsi (perlu verifikasi)

- Kedua HP sudah atau akan memakai `723acf7`; belum dikonfirmasi **[Rendah]**.
- Belum ada catatan penyesuaian lama yang kedua teks sistemnya diubah **[Rendah]**.
- Token GitHub yang dikirim pemilik lewat chat sudah dicabut: **belum dikonfirmasi**. Ingatkan lagi.

## 6. Pengujian dan lingkungan

### 6.1 Tes

- Pola: `auditFixes.test.ts`, `temuanReview.test.ts`, `tanggalPembayaran.test.ts`, `monthLock.test.ts` (waktu palsu, `applyBookkeepingAction`, muat ulang lewat `parseAndMigrateBookkeepingData`).
- Uji layar: `npm run build && npx vite preview --port 4173`, buka `http://localhost:4173/`, Playwright 360×740.
  - Di sandbox, proses latar bisa mati saat perintah selesai: jalankan server dan tes dalam satu panggilan.
  - Dialog awal: "Coba Data Contoh" lalu "Jelajahi Data Contoh" (klik bila muncul).
  - Pengaturan: tombol `aria-label="Pengaturan dan cadangan"`. Navigasi: `nav button:visible`.
  - Konfirmasi: "Ya, Kosongkan", "Muat Contoh", "Ya, Kembalikan", "Ya, Timpa Total".
  - Isi buku: IndexedDB `psa_business_db` → store `kv` → `psa_business_bookkeeping_v1`; salinan Urungkan `psa_business_before_restore`.
  - Simpan penjualan butuh Sub-kategori. Toast "Urungkan" bertahan ±10 detik.
  - Simulasi penyimpanan lambat: bungkus setter `IDBTransaction.prototype.oncomplete` lewat `add_init_script`.
- Offline: tunggu `navigator.serviceWorker.ready`, matikan jaringan, muat ulang. Pratinjau tidak mendaftarkan service worker.

### 6.2 CI dan GitHub

- `Periksa` berjalan pada push `preview` dan PR; lalu `Terbitkan ke GitHub Pages`. Run terbitan menampilkan SHA `main` walau dipicu `preview`; itu normal.
- Di sandbox Claude, akses repo diminta lewat alat `add_repo` (akses `push`); setelah itu `git push` dan `gh api` bekerja tanpa token pemilik. `github.io` tidak terjangkau.
- Penulis commit: `Claude <noreply@anthropic.com>`; ikuti aturan atribusi sesi yang berjalan.
- Sesudah PR digabung, selaraskan dulu: `git merge --ff-only origin/main` di `preview`.
- Setiap push mengubah "Versi aplikasi" pratinjau dan memicu review Codex (sekitar 5–15 menit). Hindari push saat pemilik sedang menguji.

### 6.3 Bila `npm ci` ditolak (akses jaringan paket mati)

- Beri tahu pemilik: akses paket bisa diaktifkan di pengaturan jaringan, lalu mulai chat baru.
- Sementara itu, tes logika bisa dijalankan dengan `bun test` pada **salinan** repo (pinjam `zod` yang sudah terpasang di sistem, plus penyesuaian `vi.setSystemTime`/`vi.stubGlobal`). Tes yang butuh `fake-indexeddb`, `react`, atau `import.meta.glob` gagal karena lingkungan.
- Pembuktian akhir tetap CI `Periksa`. Jangan menulis "lulus" sebelum CI selesai.

## 7. Selesai berarti

Lint, tes, build lulus; diuji di 360 px; angka layar = CSV; cadangan lama bisa dipulihkan; gabung 2 HP dua kali tidak menggandakan; `ATURAN-BISNIS.md`, `UJI-HP.md`, dan dokumen ini diperbarui dalam PR yang sama. Yang belum dijalankan ditulis "Perlu verifikasi".

## 8. Perintah pembuka untuk AI berikutnya

> Lanjutkan proyek PSA-Business (https://github.com/devPSA-Business/psa-business-pembukuan). Baca `AGENTS.md`, `docs/ATURAN-BISNIS.md`, dan `docs/SERAH-TERIMA.md` di branch `preview`, lalu cocokkan dengan kondisi repo, PR terbuka, dan komentar review. Mulai dari bagian 3.1 (tanyakan hasil uji HP). Kerjakan hanya di `preview`, jangan push ke `main`. Sesuaikan rencana bila keliru atau berisiko. Jawab dalam Bahasa Indonesia, padat.


## 9. Pembaruan fondasi dokumentasi (31 Desember 2026)

Atas persetujuan pemilik, paket dokumentasi fondasi ditambahkan pada branch `preview`. Tujuannya menyatukan konteks kerja agen AI tanpa mengubah perilaku aplikasi atau struktur data.

### 9.1 Dokumen yang ditambahkan

| Dokumen | Tujuan |
|---|---|
| `docs/README.md` | Urutan baca, otoritas sumber, status informasi |
| `docs/DOMAIN-MODEL.md` | Entitas, hubungan, dan invarian skema 6 |
| `docs/ACCOUNTING-POLICY.md` | Definisi angka, pengakuan, dan pertanyaan bisnis terbuka |
| `docs/ARCHITECTURE.md` | Arsitektur aktual dan arah refaktor bertahap |
| `docs/DATA-DICTIONARY.md` | Field, satuan, format, dan kompatibilitas |
| `docs/TEST-STRATEGY.md` | Strategi unit, integrasi, merge, UI, dan gerbang rilis |
| `docs/DECISIONS/README.md` | Register ADR dan template; belum mengklaim ADR rinci telah disetujui |

### 9.2 Dokumen yang diselaraskan

- `AGENTS.md`: urutan baca wajib, batas perubahan, pemisahan fakta/kebijakan/usulan, dan kewajiban pembaruan dokumentasi.
- `docs/ATURAN-BISNIS.md`: tautan dokumen pendamping dan status informasi yang lebih jelas.
- `docs/SERAH-TERIMA.md`: urutan baca dan catatan pelaksanaan ini.

### 9.3 Commit pada branch preview

- `0725878` — indeks dokumentasi.
- `49c2234` — model domain.
- `065836c` — kebijakan angka dan pengakuan.
- `b9b4551` — arsitektur.
- `5cf4658` — kamus data.
- `8aa12af` — strategi pengujian.
- `8375da7` — register keputusan.
- `9433eef` — kontrak kerja agen AI.
- `b0c2dc8` — penyelarasan aturan bisnis.

Semua perubahan tersebut hanya berupa dokumentasi. Tidak ada file aplikasi, tipe data, migrasi, atau aturan runtime yang diubah dalam rangkaian ini.

### 9.4 Status verifikasi

- [x] Dokumen dibuat di branch `preview`.
- [x] Tipe entitas dan skema yang dirujuk dicocokkan dengan `src/types/bookkeeping.ts` dan `migrations.ts` skema 6.
- [x] Aturan bisnis yang sudah tertulis dipertahankan; hal yang belum diputuskan ditandai terbuka.
- [ ] Lint, seluruh tes, dan build setelah rangkaian perubahan ini: **Perlu verifikasi CI**.
- [ ] Review otomatis PR setelah commit terakhir: **Perlu verifikasi**.
- [ ] Pengujian perangkat nyata dan validasi pemilik: **Belum dilakukan**.

### 9.5 Batas kerja berikutnya

1. Tinjau isi dokumentasi dan hasil CI PR ini.
2. Pemilik menyelesaikan verifikasi pasca-rilis pada kedua HP sesuai bagian 3.1.
3. Pisahkan origin preview dan produksi sebelum migrasi skema 7; pekerjaan ini masih terblokir kebutuhan hosting/akun.
4. Setelah prasyarat terpenuhi, mulai konsolidasi klasifikasi dan rumus sebagai perubahan kode terpisah dengan tes regresi.
5. Jangan mulai migrasi skema 7 sebelum verifikasi perangkat dan cadangan kedua HP selesai.

## 10. Implementasi lanjutan hasil audit (31 Desember 2026)

Pemilik mengonfirmasi kedua HP telah diperbarui dan cadangan data sudah dibuat di luar HP. Catatan: hash `723acf7` yang sempat disebut dalam pertanyaan adalah SHA commit dasar `main`, bukan bukti mandiri versi yang tampil di Pengaturan; versi aplikasi di kedua HP tetap perlu dibaca langsung bila diperlukan untuk audit rilis.

### 10.1 Perbaikan yang sudah diterapkan

| Commit | Perubahan | Bukti |
|---|---|---|
| `6e2bf6f` | Perubahan saldo awal akun meminta konfirmasi eksplisit. Dialog menampilkan nilai lama/baru dan dampak terhadap saldo serta riwayat cocok saldo. | CI `Periksa` lulus (lint, tes, build). |
| `10ba415` | Tes reproduksi pengingat cadangan ketika buku hanya berisi stok atau hanya peralatan. | Tes gagal sebelum perbaikan, sebagaimana diharapkan. |
| `3efe762` | Pengingat cadangan kini mempertimbangkan transaksi, emas, stok, dan peralatan. Buku yang benar-benar kosong tetap tidak memicu pengingat. | CI `Periksa` lulus (lint, seluruh tes, build). |

Tidak ada perubahan skema, migrasi, rumus akuntansi, atau kebijakan stok. Semua perubahan berada di `preview`.

### 10.2 Temuan yang sudah ada sebelum rangkaian ini

Pemeriksaan ulang kode menunjukkan beberapa temuan audit sebelumnya telah ditangani di branch:
- feedback kegagalan saat mengoreksi transaksi yang memengaruhi stok;
- z-index toast/modal dan penataan toast HP;
- pesan kesalahan persisten pada layar pemulihan;
- draf penyesuaian stok per barang;
- field catatan pada akun, stok, dan peralatan.

Ini diverifikasi melalui pembacaan kode; pengujian fisik HP untuk seluruh alur tersebut belum dilakukan ulang.

### 10.3 Status berikutnya

- PR #21 tetap terbuka menuju `main`; pemilik tetap menjadi satu-satunya pihak yang menggabungkan.
- Branch `preview` berada di depan `main` dan tidak tertinggal pada pemeriksaan terakhir; hitungan commit akan bertambah saat catatan ini diperbarui.
- Tidak ada perubahan pada `main`.
- Pekerjaan audit berikutnya: audit akses alur Cadangan & Gabung, pelokalan pesan konflik merge, label pembatalan transaksi, lalu refaktor klasifikasi/rumus secara terpisah dengan tes regresi.
- Pemisahan origin preview dari produksi tetap menjadi prasyarat sebelum migrasi skema 7.


### 10.4 Perbaikan audit skema 6 berikutnya

Perubahan berikut ditambahkan setelah PR #21 dibuka; seluruhnya tetap pada skema 6 dan branch `preview`.

| Commit | Perubahan | Bukti |
|---|---|---|
| `c8c4b03` + `7b2c536` | Tes dan validasi tanggal pembelian peralatan agar tanggal masa depan ditolak, termasuk jalur "Sudah dimiliki". | CI akhir lulus. |
| `3941950` + `3c01062` + `a48911f` | Saran kontak mencakup pihak pada tagihan dan penjual emas; dependensi pembaruan form ikut diperbarui. | Tes kontak dan CI akhir lulus. |
| `9131a9d` + `2fe7915` + `e38178a` | CSV pembelian emas mengisi kolom Pelanggan/Pemasok dengan nama penjual; tes memastikan sel teks CSV tetap dikutip. | CI akhir lulus. |
| `af3f961` + `28650f7` + `dc33c5e` + `4a26e9d` | Peringatan non-pemblokir saat DP awal utang atau pembelian peralatan baru berpotensi membuat saldo akun minus. | CI akhir lulus; uji layar HP 360 px masih perlu dilakukan pemilik. |

**Catatan pemeriksaan:** audit menyebut peringatan tambahan pada penyesuaian kurang di Cocokkan Kas. Setelah menelusuri validasi dan reducer, `actualBalance` diwajibkan tidak negatif dan penyesuaian menyamakan saldo akun dengan nilai aktual yang dimasukkan. Karena itu, alur tersebut tidak dapat menghasilkan saldo minus melalui form ini; peringatan tambahan tidak ditambahkan agar tidak memberi alarm yang keliru.

**CI:** run [Periksa #167](https://github.com/devPSA-Business/psa-business-pembukuan/actions/runs/52935543516) pada commit `e38178a` lulus: `npm ci`, `npm run lint`, `npm test`, dan `npm run build`.

**Belum diverifikasi:** tampilan 360 px pada HP asli, hasil penggunaan kedua pemilik, dan pemisahan origin preview/produksi. Tidak ada perubahan pada `main` dan tidak ada migrasi skema.


### 10.5 Konsolidasi logika skema 6

Perapian berikut juga diterapkan tanpa mengubah skema data atau hasil angka pembukuan:

- `src/domain/accounting/classify.ts` menjadi sumber klasifikasi tunggal untuk retail, jasa, retur, belanja stok, dan penanda penyesuaian kas skema 6. Kategori retail diberi metadata `isRetail`; nama kategori lama untuk belanja stok tetap dikenali melalui daftar alias eksplisit.
- `analytics.ts`, `reducer.ts`, dan `transactionsCsv.ts` menggunakan fungsi klasifikasi bersama. Pencocokan substring `includes('jasa')` / `includes('penjualan')` di laporan dihilangkan.
- `getAccountBalance()` kini memakai hasil `getAllAccountBalances()` sehingga rumus saldo transaksi, transfer, dan uang emas tidak terduplikasi.
- `MonthlySummary.netProfit` diganti menjadi `cashSurplus` di domain, tampilan Beranda/Laporan, dan tes. Label antarmuka tetap **Selisih Kas Usaha**, bukan laba bersih.
- `storage.ts` tidak lagi mengimpor `createSampleState`; state awal disediakan oleh `BookkeepingContext` melalui parameter `loadStateFromStorage()`. Tes persistensi diperbarui agar menyuntikkan state fallback secara eksplisit.

**Batas yang sengaja dipertahankan:** `isCashAdjustment()` masih memakai penanda sistem pada skema 6. Field `source: 'cek_saldo'` tetap menunggu migrasi A2 skema 7 setelah prasyarat Tahap 0 selesai. Tidak ada perubahan rumus akuntansi, aturan stok, atau skema data.

**CI final:** run [Periksa #213](https://github.com/devPSA-Business/psa-business-pembukuan/actions/runs/52936533620) pada commit `483c30c` lulus: `npm ci`, `npm run lint`, `npm test`, dan `npm run build`, termasuk seluruh perubahan dokumentasi yang ada pada commit tersebut.


### 10.6 Penegasan batas isolasi pratinjau

Pemeriksaan konfigurasi GitHub Pages mengonfirmasi bahwa versi asli dan `/preview/` diterbitkan sebagai dua jalur pada hostname yang sama (`devpsa-business.github.io`). Awalan namespace `pratinjau_` memisahkan kunci penyimpanan pada jalur aplikasi yang benar, tetapi **bukan isolasi origin** dan bukan batas keamanan yang kuat.

- `PANDUAN-PUBLIKASI.md` dan `UJI-HP.md` kini secara eksplisit melarang penggunaan/pemulihan data produksi pada pratinjau.
- Isolasi origin yang sesungguhnya masih memerlukan hostname berbeda (misalnya subdomain/domain khusus) atau akun Pages terpisah. Tidak ada konfigurasi DNS/hosting atau kredensial penerbitan yang tersedia di repo untuk menyelesaikannya dengan aman.
- Karena itu migrasi skema 7 tetap ditahan. Jangan menganggap gerbang Tahap 0 selesai hanya karena CI otomatis lulus.
- CI kode terakhir yang terverifikasi: run #214 pada commit `8bb2195` lulus. Dua perubahan dokumentasi keselamatan setelahnya memicu pemeriksaan CI baru dan harus ditunggu hasilnya.

### 10.7 Perbaikan pesan konflik penggabungan (31 Desember 2026)

Audit lanjutan dilakukan setelah PR #21 dirilis ke `main` dan branch `preview` diselaraskan kembali.

- **Akses cadangan/gabung:** tombol cadangan dan `Gabungkan Cadangan` sudah tersedia pada Pengaturan > Cadangan Data. Beranda juga menyediakan aksi cepat membuat cadangan saat pengingat aktif. Tidak dibuat jalur gabung kedua di Beranda agar alur pemulihan/penggabungan tidak terduplikasi.
- **Pembatalan transaksi:** `HistoryView.tsx` sudah memakai ikon `Ban`, label `Batalkan`, dan keterangan aksesibilitas bahwa riwayat tetap tersimpan. Tidak perlu perubahan ulang.
- **Pesan konflik merge:** ditemukan sisa format teknis yang belum ramah pengguna: timestamp ISO, bulan `YYYY-MM`, serta ID internal pada sebagian galat integritas. Pesan sekarang memakai tanggal/waktu Indonesia, nama bulan Indonesia, tidak menampilkan ID internal, dan menjelaskan bahwa penggabungan diblokir serta file cadangan perlu diperiksa.
- **Cakupan:** hanya teks peringatan; tidak mengubah algoritme merge, aturan konflik, saldo, stok, pengakuan akuntansi, atau skema data.

Commit:
- `4397461` — tes reproduksi untuk timestamp, bulan tertutup, dan pesan galat integritas. CI gagal pada 3 ekspektasi baru (211 dari 214 tes lulus), sesuai tujuan tes sebelum perbaikan.
- `a239ca2` — perbaikan pesan peringatan penggabungan.

**CI final:** run [Periksa #222](https://github.com/devPSA-Business/psa-business-pembukuan/actions/runs/52938141780) lulus: `npm ci`, `npm run lint`, seluruh 214 tes pada 37 berkas, dan `npm run build`.

**Belum dilakukan:** pengujian alur pada HP fisik oleh pemilik, termasuk penggabungan dua perangkat. Isolasi origin pratinjau juga belum tersedia; gunakan hanya data percobaan dan jangan pulihkan cadangan produksi di `/preview/`. Migrasi skema 7 tetap ditahan.


## 11. Lanjutan 31 Desember 2026: cocok kas di dua HP

Kondisi saat mulai: `main` `1a4c782` dan `preview` `51edcb7` berisi sama; tidak ada PR terbuka; pemilik sebelumnya menyatakan kedua HP sudah diperbarui dan dicadangkan (10).

- **Cacat:** dua HP yang sama-sama Cocokkan Kas pada satu akun lalu digabung menghitung koreksi dua kali (contoh tes: fisik 90.000, saldo jadi 80.000). Kini muncul peringatan `double_adjustment`. Angka dan aturan gabung **tidak** diubah; pemilik memutuskan penyesuaian mana yang dibatalkan.
- Skema tetap 6. Belum diuji di HP asli.
- Pemisahan alamat pratinjau: ada jalan tanpa biaya, lihat `PRATINJAU-TERPISAH.md` (belum dijalankan). Skema 7 tetap ditahan sampai itu selesai dan diverifikasi.


## 12. Skenario acuan otomatis (31 Desember 2026, malam)

- `src/domain/bookkeeping/__tests__/skenarioAcuan.test.ts`: jual tunai, piutang barang dengan DP dan cicilan, retur lintas bulan, transfer, beli-jual emas, batal, Cocokkan Kas. Memeriksa angka layar, CSV = layar, saldo yang dihitung ulang dari CSV, stok, pulih cadangan, dan gabung dua kali. Tidak ada kode aplikasi yang diubah.
- Angka harapan dihitung tangan menurut aturan yang berlaku; **belum disetujui pemilik** sebagai acuan.
- Tidak mencakup: konflik dua HP, bulan terkunci, tampilan layar.
- Diperiksa pada kode: batas Rp 50 juta juga berlaku untuk beli peralatan (lewat validator transaksi).
- Skema 7 (A4, A2) tetap ditahan sampai alamat pratinjau dipisah dan uji HP dilaporkan.

### 12.1 Pemeriksaan sebelum merge PR #23

- Cacat (juga ada di `main`): catatan yang tidak diubah memunculkan peringatan "Waktu ubah identik" setelah cadangan dipulihkan, karena urutan field berbeda. Diperbaiki di `merge.ts`; angka dan aturan gabung tidak berubah.
- Peramban otomatis 360 px, build pratinjau, dua sesi sebagai dua HP: Cocokkan Kas di keduanya, gabung (peringatan dua kali muncul), gabung ulang (tidak menggandakan), batalkan satu penyesuaian (saldo kembali 90.000). Tidak ada galat konsol; tidak melebar.
- Build versi asli lokal: terbuka tanpa jaringan.
- Belum: HP asli, alamat GitHub Pages.


## 13. Peringatan saldo minus saat pembatalan (31 Desember 2026)

Kondisi saat mulai: `main` `e1fde71` (PR #23 sudah digabung), `preview` diselaraskan, tidak ada PR terbuka.

- Pembatalan transaksi (Riwayat) dan penjualan emas kini memperingatkan bila saldo akun menjadi atau makin minus. Tidak menghalangi (K4). Tidak ada perubahan skema atau rumus.
- Berkas: `domain/bookkeeping/negativeBalance.ts`, tes `batalSaldoMinus.test.ts`.
- Belum diperiksa: **Koreksi** transaksi yang membuat saldo minus. Belum diuji di HP asli.
- Tetap tertunda: verifikasi HP, pemisahan alamat pratinjau, skema 7.

### 13.1 Peringatan saldo minus saat koreksi (31 Desember 2026)

- Cacat: form Koreksi hanya membandingkan nominal keluar dengan saldo. Uang masuk yang dikecilkan atau dipindah akun bisa membuat saldo minus tanpa peringatan (direproduksi di peramban 360 px).
- Perbaikan: form Koreksi memakai `negativeBalanceWarning`. Hanya peringatan; tanpa perubahan rumus atau skema. Input baru tidak berubah.
- Tes form `koreksiSaldoMinus.test.tsx` gagal pada kode sebelum perbaikan, lalu lulus. Menambah `jsdom` 31.1.0 (khusus pengembangan, tidak masuk aplikasi) agar form bisa dirender di tes.
- Temuan review: peringatan tidak lagi disembunyikan oleh galat validasi lama.
- Belum diuji di HP asli.

- Risiko diterima sementara (temuan review): tombol `Urungkan` di notifikasi simpan membatalkan tanpa peringatan saldo minus. Hanya terjadi bila ada catatan keluar lain yang disimpan dalam 10 detik sebelum Urungkan ditekan; datanya tetap benar dan saldo minus terlihat. Perbaikan perlu pemeriksaan di konteks aplikasi, dijadwalkan sesudah PR #24.

## 14. Sinkronisasi PR #25, Urungkan, dan stok saat Koreksi (1 Januari 2027)

Kondisi saat mulai: PR #24 terbuka; `main` `743d118` (PR #25) belum ada di `preview`; satu tes `urungkanSaldoMinus` sengaja gagal.

- `main` digabung ke `preview` tanpa konflik.
- `Urungkan` pada notifikasi simpan kini memperingatkan saldo minus (menutup risiko di 13.1). Hanya peringatan.
- Koreksi penjualan: pesan "Stok tidak cukup" kini menghitung stok yang sudah dipotong catatan itu (temuan review PR #25). Tes `koreksiStok.test.tsx` gagal sebelum perbaikan.
- Lokal: lint, 231 tes, build lulus. Layar 360 px dan HP asli **belum diuji** untuk dua perbaikan ini dan hasil gabungan PR #25.

**Perlu keputusan pemilik:** PR #25 memakai label "Hutang & Piutang" (dicatat di `UI_UX_REFERENCE_MAPPING.md`), bertentangan dengan `AGENTS.md`/`DESIGN.md` yang menetapkan "Tagihan" dan "Utang". Belum diubah. `UJI-HP.md` masih memakai "Tagihan".

## UI tahap 2: Area Kerja dan Kantor (1 Januari 2027)

- Branch `feat/area-kerja-kantor`, berbasis `preview`; tidak mengubah PR #24, data, skema, atau rumus.
- Baru: halaman Area Kerja (ubin catat cepat, ringkasan hari ini, Cek Barang), halaman Kantor
  (ubin menggantikan daftar Menu), menu geser HP, navigasi bawah baru. Riwayat kini lewat Area Kerja
  atau menu geser.
- Diuji otomatis: lint, tes, build; peramban 360 px dan 1280 px dengan data contoh.
- Belum diuji: HP asli, PIN aktif, mode pasang (PWA).
- Istilah diputuskan (pemilik menyerahkan keputusan ke AI, 1 Januari 2027): menu **Tagihan**, ejaan
  **utang**. Hanya teks layar; nama kategori dan nilai tersimpan tetap.

## Struk dan filter stok (1 Januari 2027)

- Riwayat: tombol "Struk" membagikan teks bukti bayar (penjualan, jasa, DP & Pelunasan). Tanpa catatan internal dan nama rekening. Satu struk per catatan.
- Stok: tombol "Hanya yang menipis".
- Tanpa perubahan data, skema, atau rumus.
- Diuji: lint, tes, build; peramban 360 px (struk lewat salin teks). Belum diuji: lembar bagikan di HP asli.

## Pemeriksaan PR #27 (1 Januari 2027)

Kondisi saat mulai: `main` `5c5d0ea` (PR #24), PR #27 terbuka dari `preview`; lint, 236 tes, build lulus.

- Temuan review PR #27 benar: titik stok menipis masih menunjuk tab `stok` yang tidak lagi ada di navigasi bawah. Diperbaiki ke **Area Kerja**; tes `navStokMenipis.test.tsx` gagal sebelum perbaikan.
- Catatan "Perlu keputusan pemilik" soal label di bagian 14 sudah usang: istilah **Tagihan** dan **utang** dipakai di layar.
- Lokal: lint, 237 tes, build lulus; peramban 360 px (titik, menu geser, tombol Kembali, filter menipis) tanpa galat konsol.
- Belum diuji: HP asli, GitHub Pages pratinjau.
- Tetap tertunda: uji HP, pemisahan alamat pratinjau, skema 7 (A4, A2). Perapian 3.5 sengaja tidak dikerjakan di PR ini agar PR yang menunggu rilis tidak membesar.

## Kasir (1 Januari 2027)

Permintaan pemilik: pencatatan utama seperti kasir (penjualan, jasa, buyback emas), transaksi lain tetap bisa dicatat. Acuan pola: halaman kasir PSA Business Suite.

- Tombol tengah menjadi **Kasir**: Jual, Jasa, Beli Emas (layar emas yang ada), Lainnya (formulir lama).
- Satu nota banyak baris lewat aksi `sale/checkout`; semua baris tersimpan atau tidak sama sekali. Tanpa perubahan skema atau rumus.
- Uang diterima dan kembalian hanya tampilan, tidak disimpan.
- Tidak ditiru: shift, tahan keranjang, pembayaran pecah, poin, printer USB, kas kecil.
- Batas: jasa/barang belum lunas atau DP tetap lewat Tagihan; keranjang hilang bila aplikasi ditutup; tidak ada "Urungkan" satu nota (batalkan per baris di Riwayat).
- Jenis barang untuk barang stok diisi dari catatan terakhir barang itu; pengguna perlu memeriksanya.
- Diuji: lint, tes, build; peramban 360 px. Belum diuji: HP asli, lembar bagikan, layar desktop.

### Audit layar Kasir sebelum rilis (1 Januari 2027)

- Review otomatis Codex untuk `9fcb571` gagal dijalankan, jadi kode Kasir diperiksa manual (komponen, `sale/checkout`, struk).
- Diperbaiki: **Struk** dari Riwayat pada nota Kasir berisi beberapa baris hanya memuat satu baris. Sekarang memuat seluruh nota yang masih berlaku. 243 tes, lint, dan build lulus. Layar dan HP **belum diuji**.
- Belum diubah (perlu keputusan pemilik):
  - Batas Rp 50 juta berlaku per baris, bukan per nota.
  - Jasa atau barang tanpa stok dengan jumlah lebih dari 1 disimpan sebagai total; jumlahnya tidak tercatat dan tidak tampil di struk.
- P3 dan P4 tetap menunggu PR #27 dirilis dan alamat pratinjau dipisah.

### Tahan nota (1 Januari 2027)

- Disetujui pemilik. Nota ditahan disimpan di perangkat lewat `storageKey('nota_ditahan')`, maksimal 10.
- Bukan data pembukuan: tidak memesan stok, tidak ikut cadangan atau gabung dua HP, dan tetap ada setelah buku diganti.
- Diuji: tes; peramban 360 px (tahan, muat ulang, lanjutkan). Belum diuji di HP.

### Perbaikan Tahan nota (1 Januari 2027)

- Cacat: **Lanjutkan** langsung menghapus salinan (nota hilang bila aplikasi ditutup sebelum disimpan); tanggal nota tidak ikut ditahan; isian pembayaran (akun, pelanggan, tanggal) kembali ke bawaan setelah pindah halaman.
- Perbaikan: salinan dihapus hanya setelah nota tersimpan; ditahan lagi memperbarui salinan yang sama; tanggal ikut ditahan; isian disimpan di `App` bersama keranjang. Tanpa perubahan skema atau rumus.
- Diketahui: bila semua baris nota yang dibuka dihapus, salinan tahannya tetap ada (hapus manual bila tidak dipakai).

## Audit 1 Januari 2027: perbaikan tanpa ubah skema (branch preview)

- Diperbaiki: total piutang barang tidak bisa diubah bila pembayarannya ada di bulan terkunci; koreksi ganti barang memakai modal barang baru; dialog batal Beli Peralatan mengingatkan bahwa peralatan tidak ikut terhapus (tautan transaksi-aset belum ada).
- Diuji: CI `Periksa` pada `c71b75a` lulus (lint, 258 tes, build). Belum diuji di HP dan di 360 px.
- Koreksi catatan: commit `9755a54` gagal di CI pada lint (field wajib `InventoryItem` hilang di tes baru) walau tertulis lulus; diperbaiki di `c71b75a`.
- Skema 7 ada di branch `feat/pesanan-jasa`, **belum** digabung ke `preview`/`main`. Catatan di branch itu: disetujui pemilik 1 Jan 2027. Jangan dikerjakan ulang. Syarat sebelum gabung: pratinjau dipisah alamatnya dan kedua HP dicadangkan.
- Disetujui pemilik 1 Januari 2027 (K-1 sampai K-4, `ATURAN-BISNIS.md` 4.3): **belum dikerjakan**. Urutan: PR #28 diuji dan digabung; alamat pratinjau dipisah; kedua HP dicadangkan; lalu migrasi (dikoordinasikan dengan skema 7 di `feat/pesanan-jasa`).

## Tampilan hidup Tahap A (2 Januari 2027)

- Dikerjakan: umpan balik tekan; centang pada notifikasi berhasil dan panel selesai Kasir, Kembalian diperbesar; gerak masuk menu geser, dialog, dan notifikasi. Blur latar dialog dihapus agar animasi ringan di HP murah. Tanpa pustaka, skema, atau rumus baru.
- Tidak dikerjakan: getar (perlu pengaturan baru dan hanya andal di Android); animasi `InfoHint`.
- Diuji: lint, 258 tes, build; peramban Chromium 360 px (gerak aktif dan "kurangi gerakan", Kembali sekali tekan pada menu dan Pengaturan, ketuk ganda Simpan Kasir = 1 catatan). JS 189,13 → 189,21 KB gzip.
- Belum diuji: HP Android asli, keyboard HP, angka layar dibanding CSV.
- Tahap B dan C dikerjakan hari yang sama atas permintaan pemilik (bagian di bawah).
- Rilis: perubahan ini ikut PR #28 bersama perbaikan audit; commit terpisah sehingga bisa di-revert sendiri.

## Tampilan hidup Tahap B dan C (2 Januari 2027)

- Dikerjakan: isi halaman memudar masuk (tanpa memasang ulang halaman); transisi warna tab Kasir; sorot baris keranjang dan denyut tombol "Lihat keranjang"; batang grafik tumbuh saat dibuka; ikon pada daftar kosong Stok, Kontak, Peralatan dan tombol tambah (filter/pencarian tanpa tombol).
- Penyesuaian dari rencana: grafik ada di Beranda di balik tombol "Tampilkan", bukan di Laporan. Penanda navigasi bawah sudah punya transisi warna, jadi tidak diubah. Tagihan tidak diberi tombol kedua karena tombol catat tepat di atas daftar. Penyeragaman sudut/bayangan/warna massal tidak dikerjakan (`DESIGN.md`: hanya saat layarnya dikerjakan).
- Keterbatasan: di HP keranjang berada di bawah daftar barang, jadi sorot baris sering di luar layar; yang terlihat adalah denyut tombol. Dengan "kurangi gerakan" sorot tidak tampil.
- Diuji: lint, 258 tes, build; Chromium 360 px (keranjang tetap setelah pindah halaman, sorot hilang sendiri, tombol daftar kosong membuka dialog, dialog Batalkan pada tinggi 420 px, Kembali sekali tekan). Peninjau terpisah membaca kode PR #28: tanpa temuan yang menghalangi. Belum diuji: HP asli.
- Temuan ringan belum diperbaiki (tampaknya sudah ada sebelum PR #28): pesan gagal batal di Riwayat masih tampil saat dialog Batalkan transaksi lain dibuka, bila ditutup dengan Kembali/Escape (`HistoryView.tsx`).

## Audit tampilan hidup Tahap A–C (2 Januari 2027)

- Ditambahkan: ikon pada daftar kosong Tagihan dan Riwayat (Tagihan juga mendapat tombol tambah); jeda 0,6 detik pada **Bagikan struk** setelah simpan agar ketuk ganda tidak membukanya.
- Dijalankan: lint, 259 tes, build; Chromium headless 360 px (data contoh): tidak ada geser samping di Beranda, Kasir, Riwayat; ketuk ganda Simpan menambah satu catatan; Kembali menutup menu; mode kurangi gerakan mematikan animasi menu.
- Ukuran gzip dibanding `main`: JS 188,99 → 189,82 kB; CSS 11,50 → 11,86 kB.
- Belum diuji: HP asli (rasa gerak, getar tidak dibuat, keyboard pada dialog, lembar Bagikan).
- Batas: di HP, sorotan baris keranjang sering di luar layar; yang terlihat adalah denyut tombol **Lihat keranjang**.
- PR #28 kini memuat perbaikan data dan tampilan sekaligus; revert merge membatalkan keduanya.

## 11. Lanjutan 2 Januari 2027: SEC-01A dan T-01 (bagian pertama)

- **SEC-01A** (`pages.yml`): build asli, build pratinjau, dan penerbitan dipisah ke tiga job. Izin terbit hanya di job `deploy`; artefak asli diperiksa sidik SHA-256. Baru berlaku setelah digabung ke `main`, dan **belum pernah dijalankan** di GitHub Actions dalam bentuk ini.
- **SEC-01B masih terbuka:** pratinjau masih satu origin dengan versi asli. Perlu tindakan pemilik (`docs/PRATINJAU-TERPISAH.md`).
- **T-01 sebagian:** bila simpan gagal, notifikasi sukses ditarik, muncul peringatan dengan tombol "Coba simpan lagi", tanpa mencatat ulang. Tes: `src/context/__tests__/gagalSimpan.test.tsx`.
- **Sisa T-01:** formulir sudah kosong dan struk Kasir bisa sudah tampil sebelum hasil simpan diketahui. Jalur "commit dulu, baru ubah layar" belum dikerjakan.

## 12. Lanjutan 2 Januari 2027: T-01 di Kasir

Keadaan repo saat diperiksa: `main` = `b2876cf` (PR #28 sudah digabung); `preview` = `main` + PR #30.

- **Cacat diperbaiki:** Kasir menulis "tersimpan" dan menghapus salinan nota ditahan sebelum penulisan selesai. Bila simpan gagal lalu aplikasi ditutup, nota dan salinannya hilang.
- Sekarang keduanya menunggu simpan berhasil; saat gagal tertulis "BELUM tersimpan", struk disembunyikan, nota ditahan tidak bisa dibuka atau dihapus, dan spanduk punya tombol "Coba simpan lagi". Tanpa perubahan data, skema, atau rumus.
- Diuji: lint, 261 tes, build; Chromium 360 px dengan penulisan IndexedDB dipaksa gagal, lalu dicoba lagi (tercatat satu kali). Belum diuji: HP asli.
- **Masih tersisa dari T-01:** formulir selain Kasir tetap dikosongkan sebelum hasil simpan diketahui; isian hilang bila aplikasi ditutup saat simpan gagal. Jalur "commit dulu" menyeluruh sengaja tidak dikerjakan: mengubah semua formulir untuk kasus yang jarang dan sudah diberi peringatan.
- Branch belum digabung, jangan dihapus: `feat/pesanan-jasa` (skema 7), `feat/pesanan-reparasi` (satu-satunya tempat ADR-001), `docs/audit-master-revisi-2027-01-02` (PR #29, draft).
- PR #29: status SEC-01A dan T-01 di dalamnya ditulis sebelum PR #30; sesuaikan sebelum digabung.
