# Pemetaan Referensi UI/UX — PSA Business Suite

Status: pemetaan referensi dan catatan implementasi UI/UX untuk PSA Business Pembukuan.

## Sumber

- Referensi: `PSA-Business-Suite-main` (arsip ZIP yang diberikan).
- Proyek tujuan: `devPSA-Business/psa-business-pembukuan`.
- Referensi navigasi utama: `src/shared/components/navigation/GlobalSidebar.tsx`, `CollapsibleBottomBar.tsx`, `ContextualBottomSheet.tsx`, `src/pages/HomePage.tsx`, `WorkspacePage.tsx`, dan `OfficePage.tsx`.

## Pola UI/UX yang diadopsi

1. Beranda sebagai titik masuk dengan ringkasan operasional dan pintasan tindakan.
2. Sidebar desktop dengan kelompok menu yang jelas; navigasi bawah HP dengan aksi cepat kontekstual.
3. Halaman kerja dipisah dari halaman pengelolaan/laporan.
4. Kartu ringkasan, status proses, indikator kondisi, dan pintasan ke detail.
5. Navigasi responsif, target sentuh yang memadai, dialog konfirmasi, toast, serta keadaan kosong/error yang jelas.
6. Identitas visual yang konsisten: warna dasar tenang, aksen hijau, tipografi tegas, jarak dan hierarki yang konsisten.

## Pemetaan menu ke domain pembukuan

| Area referensi | Pemetaan pada PSA Business Pembukuan |
| --- | --- |
| Beranda | Beranda/ringkasan kas, kondisi usaha, pengingat, aktivitas terbaru |
| Front Line / Workspace | Tombol Catat Transaksi dan kelompok Area Kerja: Riwayat, Stok, Beli Emas |
| Back Office / Office | Pusat pengelolaan: Hutang & Piutang, Pelanggan & Pemasok, Kas & Rekening, Peralatan Usaha |
| Eksekutif | Laporan, ringkasan periode, rekonsiliasi, tutup/buka buku; ditempatkan sebagai kelompok tersendiri |
| Settings | Pengaturan & Cadangan di sidebar dan kelompok Pengaturan & Keamanan di Menu: identitas usaha, PIN/kunci aplikasi, cadangan JSON, ekspor CSV, gabung/pulihkan cadangan, data contoh/reset |

## Menu tujuan yang dipertahankan

- Beranda
- Riwayat
- Catat Transaksi
- Stok
- Beli Emas
- Hutang & Piutang
- Pelanggan & Pemasok
- Laporan (termasuk rekonsiliasi dan tutup buku)
- Kas & Rekening
- Peralatan Usaha
- Pengaturan & Cadangan

## Batas implementasi

- **Audit Log pada halaman Kantor tidak dibuat dan tidak dipindahkan.**
- Fitur domain referensi yang tidak ada padanan aman pada aplikasi pembukuan (misalnya kasir POS multi-karyawan, shift/handover, layanan reparasi sebagai modul transaksi tersendiri, autentikasi Firebase/cloud sync, dan DLQ) tidak disalin secara otomatis.
- UI boleh mengambil pola visual/interaksi dari referensi, tetapi aturan pembukuan, reducer, validasi stok, format data, penyimpanan lokal/offline-first, dan mekanisme backup/merge PSA Business Pembukuan tetap menjadi sumber kebenaran.
- Perubahan istilah UI mengikuti baseline proyek: gunakan “Hutang & Piutang” dan “Kas & Rekening”; istilah teknis/domain internal tidak perlu diganti.
- Tidak mengubah kebijakan stok atau perhitungan akuntansi sebagai bagian dari pekerjaan UI/UX.

## Status implementasi navigasi

- Sidebar desktop dan halaman Menu kini memakai pemisahan yang konsisten: Aktivitas Harian, Front Line / Area Kerja, Back Office, dan Eksekutif. Pengaturan tetap menjadi area tersendiri.
- Istilah yang tampil pada halaman Hutang & Piutang diseragamkan memakai ejaan “Hutang”; halaman Kas & Rekening menggunakan istilah tersebut untuk pengguna, sementara nama variabel/domain internal tetap dipertahankan.
- Form kas/rekening menggunakan label yang mudah dipahami dan peringatan saldo awal sebelum perubahan; CSV pada Laporan menjelaskan periode yang sedang dipilih.
- Catat Transaksi dipertahankan sebagai aksi utama yang menonjol, bukan disembunyikan di dalam kelompok menu.
- Pada HP, navigasi bawah tetap ringkas; halaman Menu mengelompokkan tujuan Back Office, Eksekutif, dan Pengaturan.

## Tahap 2: struktur halaman (menunggu uji dan persetujuan pemilik)

| Referensi | Di PSA-Business |
| --- | --- |
| PSA Ruang Kerja (ubin aksi, cek katalog, transaksi terakhir) | Halaman **Area Kerja** |
| PSA Kantor (ringkasan, ubin menu) | Halaman **Kantor** |
| Navigasi bawah per area | Beranda · Area Kerja · Catat · Kantor · Laporan |
| Menu geser ☰ | Isi sama dengan sidebar desktop |
| Aktivitas Sistem Terkini / Audit Log | **Tidak dibuat** (permintaan pemilik) |

Belum dibuat karena butuh data baru (naik versi skema, ditahan sampai alamat pratinjau dipisah):
pesanan reparasi/custom berstatus, keranjang kasir, barcode/struk, shift dan serah terima,
karyawan, kas kecil, papan pesan.

## Tahapan implementasi yang disarankan

1. Kerangka aplikasi: navigasi desktop/HP, hierarki halaman, header, dan identitas visual.
2. Beranda: kartu ringkasan, pengingat, aktivitas, dan pintasan.
3. Area kerja: Catat, Riwayat, Stok, dan Beli Emas.
4. Back Office: Hutang & Piutang, Kontak, Kas & Rekening, Peralatan.
5. Eksekutif: Laporan, Rekonsiliasi, Tutup Buku.
6. Pengaturan: Cadangan/Gabung/Pulihkan, ekspor CSV, PIN, dan data contoh.
7. Verifikasi responsif, aksesibilitas, alur offline, dan regresi domain.

