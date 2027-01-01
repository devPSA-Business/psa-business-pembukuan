# Arsitektur PSA Business

Status: **Deskripsi kondisi repositori yang diperiksa pada 31 Desember 2026**, bukan klaim bahwa seluruh batas modul sudah ideal. Struktur target di bagian akhir adalah arah refaktor, bukan struktur yang sudah diterapkan.

## 1. Batas produk

- Aplikasi web/PWA statis untuk dua pemilik usaha non-IT.
- Offline-first; tidak bergantung pada server operasional, akun pengguna, atau layanan berbayar.
- Data usaha disimpan lokal pada perangkat.
- Pertukaran antarperangkat melalui berkas cadangan dan alur gabung.
- Stack yang tercatat di `package.json`: React, TypeScript, Vite, Tailwind, Zod, Vitest, dan lucide-react.

## 2. Arsitektur aktual (tingkat tinggi)

```text
Antarmuka React
  App.tsx / components / hooks
          |
          v
BookkeepingContext
  state, koordinasi aksi, nilai turunan, integrasi alur aplikasi
          |
          v
Domain bookkeeping
  reducer / validators / goldActions / merge / perhitungan
  domain/accounting/classify (metadata kategori terstruktur)
          |
          +-------------------+
          |                   |
          v                   v
Penyimpanan lokal         Perhitungan laporan
bookStore / storage       analytics / gold / CSV
          |
          v
IndexedDB dengan jalur penyimpanan lokal cadangan
```

Diagram ini menyederhanakan alur. Untuk perubahan nyata, telusuri import dan pemanggil pada branch aktif; jangan menganggap semua operasi selalu melewati jalur yang sama.

## 3. Peta tanggung jawab aktual

| Area | Lokasi utama | Catatan |
|---|---|---|
| Komposisi aplikasi | `src/App.tsx` | Perlu dievaluasi bila navigasi/layout bertambah |
| UI | `src/components/**` | Form, tabel, dialog, halaman dan alur pengguna |
| State/koordinasi | `src/context/BookkeepingContext.tsx` | Berpotensi terlalu banyak tanggung jawab; refaktor bertahap |
| Model data | `src/types/bookkeeping.ts` | Tipe entitas dan skema versi |
| Mutasi domain | `src/domain/bookkeeping/reducer.ts` | Pusat aksi data; file besar |
| Aksi emas | `src/domain/bookkeeping/goldActions.ts` | Domain emas terpisah dari transaksi umum |
| Validasi | `src/domain/bookkeeping/validators.ts` | Aturan validasi aksi |
| Merge | `src/domain/bookkeeping/merge.ts` | Konflik dua buku/perangkat; area risiko tinggi |
| Migrasi dan validasi persistensi | `src/domain/bookkeeping/migrations.ts` | Skema Zod, migrasi dan integritas data |
| Penyimpanan | `src/domain/bookkeeping/bookStore.ts`, `storage.ts` | Abstraksi penyimpanan lokal dan persistensi |
| Laporan | `src/utils/analytics.ts`, `src/domain/bookkeeping/gold.ts` | Periksa seluruh pemakai dan ekspor |
| Kategori | `src/data/categories.ts` | Metadata kategori; nama tampilan bukan kunci klasifikasi |
| Klasifikasi domain | `src/domain/accounting/classify.ts` | Satu tempat untuk retail, jasa, retur, belanja stok, dan penyesuaian kas skema 6 |
| Namespace | `src/utils/namespace.ts` | Semua kunci penyimpanan harus melalui `storageKey()` |
| CSV | `src/utils/csv.ts` dan pembuat ekspor | Teks bebas harus melalui `csvText()` |

Kasir (`components/cashier/`) mengirim satu aksi `sale/checkout`; reducer memecahnya menjadi
`transaction/add` per baris dan menolak seluruh nota bila satu baris gagal.

## 4. Batas arsitektur yang harus dijaga

1. Domain tidak boleh mengimpor React atau komponen UI.
2. Aturan akuntansi tidak boleh disalin ke formulir atau komponen laporan.
3. Penyimpanan tidak boleh memutuskan kebijakan bisnis; tugasnya membaca/menulis dan melaporkan kegagalan.
4. UI tidak boleh menghitung ulang angka bisnis dengan rumus lokal yang berbeda.
5. Data contoh tidak boleh menjadi dependensi domain/infrastruktur inti.
6. Merge dan migrasi harus menggunakan aturan data yang kompatibel dan dites bersama.
7. Seluruh akses kunci penyimpanan menggunakan `storageKey()`.
8. Ekspor CSV meng-escape teks bebas melalui `csvText()`.

## 5. Arah struktur jangka menengah

Refaktor boleh bergerak menuju pengelompokan fitur/domain seperti transaksi, stok, tagihan, kontak, akun, emas, laporan, backup, dan infrastruktur penyimpanan. Jangan memindahkan folder massal hanya untuk mencapai bentuk ideal.

Prinsip migrasi:
- Satu kelompok tanggung jawab per perubahan.
- Pertahankan API/pemanggil lama bila membantu transisi.
- Tes perilaku sebelum dan sesudah harus setara.
- Jangan mengubah reducer, kebijakan akuntansi, dan struktur data dalam satu refaktor besar.
- Perbarui peta file setelah setiap pemindahan.
- Hapus duplikasi hanya setelah semua pemakai ditemukan.

## 6. Area kompleksitas yang perlu dikendalikan

- `reducer.ts`: banyak aksi dan aturan mutasi.
- `merge.ts`: konflik histori antarperangkat.
- `BookkeepingContext.tsx`: koordinasi state dan efek aplikasi.
- `analytics.ts`: perhitungan yang dipakai beberapa tampilan/ekspor.
- Formulir transaksi: validasi tampilan berisiko menggandakan aturan domain.

Ukuran file adalah sinyal untuk diperiksa, bukan bukti otomatis bahwa implementasinya salah.

## 7. Keputusan yang tidak boleh diasumsikan

- Tidak ada sinkronisasi server/cloud.
- Tidak ada penggantian state management tanpa kebutuhan terukur.
- Tidak ada penggantian IndexedDB/ORM tanpa bukti masalah.
- Tidak ada perubahan ke pembukuan berpasangan tanpa keputusan produk.
- Tidak ada refaktor besar bersamaan dengan migrasi skema.
