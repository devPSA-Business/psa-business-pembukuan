# DESIGN.md — Panduan tampilan PSA-Business

Ringkas. Untuk dipakai saat menyentuh layar. Jangan ubah massal; ganti warna heksa ke token
hanya saat layar itu sedang dikerjakan.

## 1. Token warna (`src/index.css`, blok `@theme`)

| Kegunaan | Token | Nilai |
|---|---|---|
| Latar halaman | `canvas` | `#F6F6F3` |
| Kartu / kolom | `surface` | `#FFFFFF` |
| Latar redup (chip, tab) | `surface-muted` | `#F0EFE9` |
| Garis | `line` | `#E4E2DA` |
| Garis tegas | `line-strong` | `#D3D0C5` |
| Teks utama | `ink` | `#14171A` |
| Teks redup | `ink-muted` | `#5A6169` |
| Warna utama | `accent` | `#0F5C4D` |
| Warna utama ditekan | `accent-hover` | `#0B473B` |
| Latar utama lembut | `accent-soft` | `#E7F2EF` |
| Positif (masuk, laba) | `positive` | `#157347` |
| Negatif (keluar, rugi, hapus) | `negative` | `#B42318` |
| Garis area berbahaya | `negative-line` | `#F3B5B0` |
| Peringatan | `warning` | `#B45309` |
| Latar kotak peringatan | `warning-soft` | `#FEF6E7` |
| Garis kotak peringatan | `warning-line` | `#F3D19E` |
| Teks kotak peringatan | `warning-ink` | `#92400E` |

Di Tailwind 4 token ini tersedia sebagai utilitas: `bg-canvas`, `text-ink`, `text-ink-muted`,
`border-line`, `bg-accent`, `text-negative`, `text-positive`, `text-warning`, `bg-surface-muted`, dll.
Warna heksa langsung di komponen masih banyak (warisan). Jangan menambah warna heksa baru;
pakai token. Warna turunan yang belum bertoken (mis. `#FEF2F2`, `#FAF9F6`) hanya
untuk latar/situasi khusus dan tidak perlu ditambah tanpa alasan.

## 2. Huruf
- Judul dan angka: Plus Jakarta Sans (`font-display`, kelas `.num-tabular` untuk angka sejajar).
- Isi: DM Sans (`font-sans`).
- Di bawah 640 px ukuran `text-xs` dinaikkan ke 0.875rem agar terbaca di HP.

## 3. Ukuran dan ketukan (360 px)
- Area ketuk utama minimal 44 px (diatur global di `index.css`). Tautan di dalam teks memakai
  `.btn-inline`; ikon kecil memakai `.ketuk-kecil`.
- Tidak boleh ada geser samping.
- Angka utama terlihat di layar pertama 360 × 740.
- Header, navigasi bawah, dialog, dan notifikasi tidak saling menutupi.

## 4. Lapisan (z-index)
header/nav `z-30` < modal `z-50` < dialog lanjutan `z-[60]` < notifikasi `z-[70]`.
Notifikasi di bawah header pada layar < 1024 px; saat dialog terbuka notifikasi naik ke atas.

## 5. Istilah baku antarmuka
- **Tagihan**: nama item di tab Menu (isi: piutang dan utang).
- **Piutang**: pelanggan berutang ke kita.
- **Utang**: kita berutang ke pemasok. Ejaan baku "utang", bukan "hutang".
- **Pelanggan & Pemasok**.
- Navigasi HP (usulan, berlaku bila pemilik menggabungkan): **Beranda · Area Kerja · Kasir · Kantor · Laporan**.
  **Kasir** berisi tab Jual · Jasa · Beli Emas · Lainnya (formulir catat biasa).
  **Kantor** menggantikan tab "Menu"; menu geser ☰ memuat semua halaman.
- Gunakan **Beli Emas** untuk nama menu/tombol beli, dan **Beli/Jual Emas** bila merujuk ringkasan dua arah (riwayat/laporan).
- Nama aksi sama di tombol, notifikasi, dan riwayat: "Beli Emas", "Jual Emas", "Batalkan",
  "Simpan pembelian", "Catat Pembayaran", "Bayar / Cicil".
- Pesan galat selalu menyebut langkah yang bisa dilakukan.

## 6. Istilah yang disimpan di data (jangan diganti tanpa migrasi)
Nilai tersimpan sengaja dibiarkan walau ejaannya lama, agar data 2 HP tetap cocok:
- `direction: 'hutang'` pada catatan tagihan.
- Nama kategori "Hutang & Pengeluaran Lain" dan subkategori "Bayar Hutang Supplier" di
  `categories.ts` dan transaksi lama. Tampil apa adanya di daftar kategori dan CSV.
- Mengganti teks tersimpan berarti menaikkan versi skema (cadangkan 2 HP, perbarui di hari
  yang sama). Belum dilakukan; status: Usulan.

## 7. Pola yang dipakai
- Kartu: `rounded-xl`/`rounded-2xl`, latar putih, garis `line`.
- Tombol utama: latar `accent`, teks putih, `min-h-11`, sudut membulat.
- Tombol bahaya: teks/latar `negative`.
- Kotak peringatan (belum menghalangi simpan): `rounded-lg border border-warning-line bg-warning-soft px-3 py-2 text-xs font-medium text-warning-ink`.
- Formulir: label di atas kolom (bukan hanya placeholder), placeholder singkat atau "0".
- Aksi berisiko (jual, batal, pulihkan, tutup buku) selalu lewat dialog konfirmasi yang
  menyebut angkanya.
- Semua uang ditulis dengan `formatRp`; ekspor CSV lewat `csvText()`.

## 8. Gerak (Tahap A, 2 Januari 2027)
- Gerak hanya untuk memberi tahu: ketukan diterima, tersimpan, atau asal panel. Durasi 100–200 ms.
- Hanya saat muncul; tanpa animasi keluar. Hanya `transform`/`scale` dan `opacity`. Angka uang tidak dianimasikan.
- Aturan ada di `src/index.css`. Dialog baru: tambahkan `lapisan-dialog` pada lapisan luarnya, tanpa blur latar.
- Gerak hanya aktif bila HP tidak meminta "kurangi gerakan"; redup saat ditekan tetap tampil.
