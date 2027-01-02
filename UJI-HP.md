# Uji di HP (sekitar 20 menit)

Alamat: https://devpsa-business.github.io/psa-business-pembukuan/preview/

Data pratinjau memakai namespace kunci lokal berbeda, tetapi alamat pratinjau dan versi asli masih satu origin browser. Ini belum merupakan isolasi keamanan penuh. **Gunakan hanya data percobaan; jangan masukkan atau pulihkan cadangan produksi ke pratinjau.** Cadangan versi asli tetap perlu dibuat sebelum uji yang berisiko.

Saldo dilihat di **Menu > Kas & Rekening > Laci Tunai**. Semua uang di bawah memakai **Tunai**.
Kalau angka berbeda: berhenti, screenshot, tulis nomor langkahnya.

## Bagian A: satu HP

| No | Lakukan | Harus terlihat |
|---|---|---|
| 1 | Pengaturan > **Mulai Buku Kosong**. Isi Laci Tunai 1.000.000 | Tunai 1.000.000 |
| 2 | Catat uang masuk 100.000 | 1.100.000 |
| 3 | Catat uang keluar 30.000 | 1.070.000 |
| 4 | Riwayat > **Batalkan** pengeluaran 30.000 | 1.100.000; catatannya muncul bila "Tampilkan transaksi dibatalkan" |
| 5 | Stok: tambah "Cincin Uji" 2 buah. Catat uang masuk 50.000, **Hubungkan Item Stok** ke cincin itu, jumlah **3** | Ditolak, isian tidak hilang |
| 6 | Ubah jumlah jadi **2**, simpan | 1.150.000; stok 0 |
| 7 | Tagihan: piutang 100.000, lalu catat pembayaran 40.000 | 1.190.000; sisa 60.000 |
| 8 | Menu > Beli Emas: beli 1 barang 500.000 | 690.000 |
| 9 | Jual barang itu 600.000 | 1.290.000 |
| 10 | Catat uang masuk 10.000 | 1.300.000 |
| 11 | Pengaturan > **Simpan ke File (JSON)** | File ada di folder Unduhan |
| 12 | Catat uang masuk 7.000, lalu **Pulihkan & Timpa Total** pakai file langkah 11 | 1.300.000 |
| 13 | Pengaturan > **Kembalikan data sebelumnya** | 1.307.000 |
| 14 | Ulangi **Pulihkan & Timpa Total** pakai file langkah 11 | 1.300.000 |
| 15 | Nyalakan mode pesawat, tutup aplikasi, buka lagi | Terbuka, tetap 1.300.000 |

Selama A, catat juga bila ada tombol tertutup keyboard atau navigasi bawah, atau tulisan terpotong.

## Bagian B: dua HP (matikan mode pesawat)

| No | Lakukan | Harus terlihat |
|---|---|---|
| 16 | HP A: **Bagikan Cadangan** ke HP B. HP B (buku pratinjau kosong): **Gabungkan Cadangan** | HP B 1.300.000 |
| 17 | HP B: uang masuk 5.000, bagikan ke HP A. HP A gabungkan **dua kali** | HP A 1.305.000, tidak berlipat |
| 18 | HP A: **Arsipkan** piutang tadi. HP B (belum terima file baru): catat pembayaran 10.000 di piutang itu, bagikan. HP A gabungkan | HP A 1.315.000; piutang tetap di Arsip; muncul peringatan |

## Cocokkan Kas di dua HP

| Langkah | Hasil yang diharapkan |
|---|---|
| Mulai dari buku yang sama. HP A dan HP B masing-masing **Cocokkan Kas** akun Tunai dengan selisih, lalu gabungkan | Muncul peringatan penyesuaian kas mungkin terhitung dua kali |

## Aturan pakai dua HP

- Setiap tutup toko, **Bagikan Cadangan** ke luar HP (atau ke HP satunya).
- Hitung fisik stok (opname) dan cek saldo: kerjakan di **satu HP saja**. Bila di dua HP, koreksinya terhitung dua kali.
- Barang tinggal sedikit yang terjual di dua HP bisa membuat stok minus setelah digabung. Ikuti peringatannya dan hitung ulang.

## Uji penajaman tampilan (audit UI/UX)

| Langkah | Hasil yang diharapkan |
|---|---|
| Riwayat, pilih **Hari ini**, ketuk **CSV** | File hanya berisi catatan hari ini |
| Catat, isi nominal, ketuk **Kosongkan isian**, lalu **Urungkan** | Isian kembali |
| Beli Emas, tab **Disimpan**, centang satu barang | Muncul tombol **Lanjut Jual** tanpa perlu menggulir |
| Tagihan, **Bayar / Cicil**, ketuk **Setengah** | Tampil sisa setelah bayar |
| Laporan, **Cocokkan Kas** dengan selisih | Ada dialog berisi angka sebelum saldo disesuaikan |
| Pelanggan & Pemasok, ketuk nomor atau **WhatsApp** | Aplikasi telepon / WhatsApp terbuka |
| Stok, ubah jumlah dengan **+** lalu Simpan, ketuk **Riwayat** pada barang itu | Perubahan tampil paling atas; stok awal ditambah semua perubahan sama dengan stok sekarang |

## Uji perapian tampilan (U-01 sampai U-12)

| Langkah | Hasil yang diharapkan |
|---|---|
| Buka Beranda dan Tagihan | "Rp" tidak pernah terpisah baris dari angkanya |
| Buka Catat, ketuk kolom Nominal sampai keyboard muncul | Nominal terlihat dan tombol **Simpan** terjangkau |
| Buka Beli Emas, ketuk **Harga beli** sampai keyboard muncul | Kolom tidak tertutup bilah Simpan; total ikut berubah |
| Dari Beranda ketuk Stok, lalu tekan tombol Kembali HP | Stok tanpa panah di atas; HP kembali ke Beranda |
| Pelanggan & Pemasok, **Edit** > **Hapus** > **Batal** (lakukan juga di Peralatan) | Data tidak terhapus |

## Modal rata-rata, piutang berbarang, dan nominal otomatis (skema v6)

Sebelum membuka versi ini di data asli: cadangkan kedua HP ke luar HP.

1. Catat > Penjualan: pilih barang, ubah jumlah 1 ke 3. Nominal ikut tiga kali.
2. Ketik nominal sendiri, lalu ubah jumlah. Nominal tidak berubah.
3. Barang stok 10, modal Rp 10.000. Belanja Stok 10 buah Rp 200.000. Modal jadi Rp 15.000. Batalkan di Riwayat: modal kembali Rp 10.000.
4. Tagihan > Catat Piutang: pilih barang, jumlah 2. Stok berkurang 2.
5. Batalkan piutang itu (belum dibayar): stok kembali 2.
6. Buat piutang berbarang lagi, bayar sebagian. Laporan menghitungnya sebagai penjualan, bukan pendapatan lain.

## Perbaikan susulan: nominal, tanggal, Penyesuaian Kas

| Langkah | Hasil yang diharapkan |
|---|---|
| Catat > Penjualan: pilih barang A, lalu ganti ke barang B | Nominal mengikuti harga B |
| Tagihan > Catat Piutang: pilih barang, jumlah 5, hapus, ketik 3 | Total dan keterangan mengikuti 3 |
| Catat: ketik tanggal tahun 2062, Simpan | Ditolak dengan pesan tanggal |
| Laporan > Cocokkan Kas dengan selisih, setujui penyesuaian | Saldo berubah; Uang Masuk/Keluar dan Selisih Kas tidak; tampil baris Penyesuaian Kas |

## Susulan: piutang berbarang, koreksi, dan peralatan

| Langkah | Hasil yang diharapkan |
|---|---|
| Catat > Penjualan: pilih barang, jumlah 1, ketik nominal sama dengan harga, lalu ubah jumlah ke 3 | Nominal tetap seperti yang diketik |
| Menu Stok: hapus barang yang masih ada piutangnya | Ditolak dengan pesan |
| Riwayat: koreksi pembayaran piutang berbarang | Tidak ada pilihan barang |
| Peralatan > Tambah, pilih **Baru dibeli** | Saldo akun berkurang; Riwayat memuat "Beli Peralatan" |
| Peralatan > Tambah, pilih **Sudah dimiliki** | Saldo tidak berubah |

## Perbaikan Catat dan kunci bulan

| Langkah | Hasil yang diharapkan |
|---|---|
| Catat uang masuk Penjualan ke Tunai, lalu kategori lain ke QRIS. Kembali ke Penjualan | Akun kembali ke Tunai; tombol menyebut "Simpan Rp … ke …" |
| Pilih akun sendiri, lalu ganti kategori | Akun pilihan tidak berubah |
| Penjualan tanpa Sub-kategori, tekan Simpan | Layar bergeser ke Sub-kategori |
| Laporan: kunci bulan lalu. Arsipkan piutang dari bulan itu, lalu ubah saldo awal | Keduanya ditolak dengan pesan |

## Koreksi utang/piutang

| Langkah | Hasil yang diharapkan |
|---|---|
| Tagihan > **Koreksi** pada piutang yang sudah dicicil, isi total di bawah yang dibayar | Ditolak dengan pesan |
| Ubah nama dan total yang sah, Simpan | Sisa tagihan berubah; Riwayat lama tidak berubah |
| 2 HP: HP A koreksi, lalu HP B (belum terima file) catat cicilan; gabungkan | Koreksi HP A tetap ada dan cicilan HP B masuk |

## Koreksi transaksi (akun dan batas nominal)

| Langkah | Hasil yang diharapkan |
|---|---|
| Riwayat > **Koreksi** pada catatan Tunai, ganti Kategori ke kategori yang biasanya memakai QRIS, Simpan | Akun tetap Tunai |
| Koreksi yang sama, tekan pilihan di **Sering dipakai** | Akun tetap seperti semula |
| Koreksi catatan lama di atas Rp50 juta, ubah Catatan saja (bila ada) | Tersimpan |
| Ubah nominal catatan itu ke angka lain yang masih di atas Rp50 juta | Ditolak dengan pesan |

## Peringatan saldo minus saat koreksi

| Langkah | Hasil yang diharapkan |
|---|---|
| Buku Kosong (saldo awal 0). Catat uang masuk Tunai 100.000, lalu uang keluar Tunai 80.000. Riwayat > **Koreksi** uang masuk, ubah nominal ke 10.000 | Muncul "Saldo akan minus: … −Rp 70.000"; tetap bisa disimpan |
| Kembalikan nominal ke 100.000 | Peringatan hilang |

## Perbaikan audit (retur, reset, pembayaran tagihan, status stok)

Jalankan di pratinjau. Buku pratinjau akan diganti.

| Langkah | Hasil yang diharapkan |
|---|---|
| Jual 1 barang dari stok, lalu catat retur penuh barang itu di bulan yang sama. Buka Laporan | Penjualan tertaut stok Rp 0 dan modalnya Rp 0 |
| Pengaturan > **Mulai Buku Kosong**, lalu **Kembalikan data sebelumnya** | Data lama kembali utuh |
| Mulai Buku Kosong, lalu Muat Data Contoh, lalu **Kembalikan data sebelumnya** | Yang kembali tetap data lama sebelum dikosongkan |
| Stok: edit harga jual barang berstatus "Lambat" | Status "Lambat" tetap ada |

## Kontak, CSV, pengingat, dan offline

| Langkah | Hasil yang diharapkan |
|---|---|
| Menu > Pelanggan & Pemasok, pada pelanggan yang pernah diretur | "Masuk" sudah dikurangi retur; piutang dan utang tertulis terpisah |
| Riwayat > **CSV**, buka di aplikasi spreadsheet | Ada kolom **Kelompok**; HPP pada retur bernilai minus |
| Bulan lalu hanya berisi Beli Emas dan belum dikunci | Beranda mengingatkan "Laporan bulan lalu belum dikunci" |
| Buka pratinjau tanpa internet | Tidak berlaku: pratinjau tidak bekerja offline. Uji di versi asli setelah rilis |

## Tindak lanjut review PR #20

| Langkah | Hasil yang diharapkan |
|---|---|
| Muat Data Contoh, koreksi nominal satu catatan, **Mulai Buku Kosong**, lalu **Kembalikan data sebelumnya** | Koreksi tadi masih ada |
| Catat uang masuk dengan Nomor nota `REKONSILIASI` | Terhitung di Uang Masuk, bukan Penyesuaian Kas |
| Riwayat > **Koreksi** pembayaran tagihan | Kategori hanya tertulis, tidak bisa dipilih |
| Di buku berisi catatan sendiri: Muat Data Contoh, koreksi satu catatan contoh, lalu **Mulai Buku Kosong** | Ditolak dengan pesan. **Kembalikan data sebelumnya** memulihkan catatan sendiri |

## Retur atas penjualan bulan lalu

| Langkah | Hasil yang diharapkan |
|---|---|
| Buku Kosong. Catat penjualan 1 barang stok bertanggal bulan lalu, lalu returnya bertanggal hari ini. Buka Laporan bulan ini | Omzet Terhubung Stok dan HPP minus, Margin "—", ada keterangan minus |
| Pindah ke bulan lalu | Angka penjualan bulan lalu tidak berubah |


## Tanggal tagihan dan kunci stok

| Langkah | Hasil yang diharapkan |
|---|---|
| Tagihan > Catat Piutang, ubah **Tanggal Tagihan** ke 3 hari lalu, simpan. **Bayar / Cicil** bertanggal kemarin | Tersimpan |
| Pada piutang yang sama, **Bayar / Cicil** bertanggal 5 hari lalu | Ditolak dengan pesan tanggal tagihan |
| Laporan: kunci **bulan ini**. Menu Stok: ubah jumlah barang | Ditolak. Ubah harga jual saja tetap bisa. Buka lagi kuncinya |
| Menu > Beli Emas dari penjual yang namanya ada di Pelanggan & Pemasok, lalu buka daftar kontak | "Keluar" bertambah sebesar harga beli |


## Perbaikan audit tahap 1 (31 Desember 2026)

| Langkah | Hasil yang diharapkan |
|---|---|
| Tagihan > Catat **Utang**, isi DP awal melebihi saldo akun yang dipilih | Peringatan saldo akan minus tampil; tombol simpan tetap tersedia |
| Peralatan > Tambah > **Baru dibeli**, isi nilai perolehan melebihi saldo akun | Peringatan saldo akan minus tampil; pencatatan tetap dapat dilanjutkan |
| Peralatan > Tambah > **Sudah dimiliki**, isi tanggal beli tahun 2062 | Ditolak dengan pesan tanggal tidak boleh di masa depan |
| Beli Emas dari penjual bernama, lalu Riwayat > **CSV** | Kolom Pelanggan/Pemasok pada baris Beli Emas berisi nama penjual |
| Catat transaksi dan mulai ketik nama pihak yang hanya ada di tagihan atau pembelian emas | Nama tersebut muncul pada saran kontak |

Catatan: Cocokkan Kas tidak memerlukan peringatan minus tambahan untuk penyesuaian kurang. Formulir menolak saldo nyata negatif; transaksi penyesuaian menetapkan saldo akun ke saldo nyata yang dimasukkan (nol atau lebih). Tetap periksa hasil saldo sesudah menyimpan.

## Peringatan saldo minus saat membatalkan

| Langkah | Hasil yang diharapkan |
|---|---|
| Buku Kosong (saldo 0). Catat uang masuk 100.000, lalu uang keluar 80.000 (Tunai). Riwayat > **Batalkan** uang masuk | Tampil "Saldo akan minus: … −Rp 80.000"; tombol batal tetap bisa ditekan |
| Beli Emas lalu jual, habiskan uang hasil jualnya, lalu **Batalkan** penjualan | Peringatan saldo minus tampil di dialog |

## Urungkan dan stok saat Koreksi

| Langkah | Hasil yang diharapkan |
|---|---|
| Buku Kosong. Catat uang masuk 100.000. Dalam 10 detik notifikasinya jangan ditutup: catat uang keluar 100.000, lalu ketuk **Urungkan** pada notifikasi uang masuk | Muncul "Saldo sekarang minus: …" (bila notifikasi pertama sudah hilang, ulangi lebih cepat) |
| Stok 2 buah, jual 2. Riwayat > **Koreksi**, ubah jumlah ke 1 | Tidak ada pesan "Stok tidak cukup"; tersimpan; stok jadi 1 |

## Struk dan filter stok (1 Januari 2027)

1. Riwayat: pada penjualan, jasa, atau DP/pelunasan, ketuk **Struk**. Pilih WhatsApp; periksa nama usaha, barang, dan total.
2. Pastikan catatan uang keluar dan catatan yang dibatalkan tidak punya tombol Struk.
3. Kantor → Stok: ketuk **Hanya yang menipis**; jumlahnya sama dengan angka di ubin Stok. Ketuk lagi untuk menampilkan semua.

## Titik stok menipis (1 Januari 2027)

| Langkah | Hasil yang diharapkan |
|---|---|
| Di HP, dengan minimal satu barang menipis, buka Beranda dan lihat navigasi bawah | Ada titik kuning pada **Area Kerja** |

## Kasir (1 Januari 2027)

Catatan uang masuk/keluar lewat formulir lama sekarang ada di **Kasir > Lainnya**.

| Langkah | Hasil yang diharapkan |
|---|---|
| Kasir > Jual: ketuk 1 barang stok. Kasir > Jasa: tambah Poles. Simpan ke Tunai dengan uang diterima lebih | Kembalian tampil; Riwayat berisi 2 catatan bernomor nota sama; stok berkurang |
| Tekan **Bagikan struk** | Lembar bagikan HP terbuka, berisi 2 baris dan total |
| Isi keranjang, pindah ke Beranda, kembali ke Kasir | Keranjang masih ada |
| Tambah barang melebihi stok | Tombol tambah mati atau barang tertulis "Habis" |
| Barang tanpa stok: pilih jenis, isi harga, Tambah, Simpan | Masuk Riwayat tanpa mengubah stok |
| Kasir > Beli Emas: catat 1 pembelian | Saldo berkurang; Selisih Kas tidak berubah |

## Kasir (1 Januari 2027)

1. Kasir: ketuk **Riwayat** dan **Kas Keluar**. Pada Kas Keluar, pilih kategori sebelum simpan (bawaan: Belanja Stok).
2. Isi keranjang, pilih kas tunai, ketuk **Uang pas** atau nominal lain; periksa kembalian.

## Struk nota Kasir dari Riwayat

| Langkah | Hasil yang diharapkan |
|---|---|
| Kasir: simpan satu nota berisi 2 baris. Riwayat: ketuk **Struk** pada salah satu baris | Struk memuat kedua baris dan total seluruh nota |
| Batalkan satu baris, lalu ketuk **Struk** pada baris lain | Baris batal tidak ikut; total berkurang |

## Tahan nota

| Langkah | Hasil yang diharapkan |
|---|---|
| Kasir: isi keranjang, ketuk **Tahan nota** | Keranjang kosong; nota tampil di **Nota ditahan**; saldo dan stok tidak berubah |
| Tutup aplikasi, buka lagi, ketuk **Lanjutkan** | Baris, harga, dan nama pelanggan kembali |
| Saat keranjang terisi, lihat nota ditahan lain | Tombol **Lanjutkan** mati |

## Tahan nota: tidak hilang dan tanggal tetap

| Langkah | Hasil yang diharapkan |
|---|---|
| Kasir: isi keranjang, ubah **Tanggal** ke kemarin, **Tahan nota** | Daftar menampilkan tanggal nota |
| **Lanjutkan**, jangan simpan. Tutup aplikasi sepenuhnya, buka lagi | Nota masih ada di **Nota ditahan** |
| **Lanjutkan**, pindah ke Beranda, kembali ke Kasir | Tanggal kemarin, pelanggan, dan kas pilihan tetap |
| **Simpan** nota itu | Riwayat bertanggal kemarin; nota hilang dari daftar tahan |

## Perbaikan audit 1 Januari 2027 (kunci bulan dan peralatan)

| Langkah | Hasil yang diharapkan |
|---|---|
| Tagihan > Catat Piutang berbarang, lalu **Bayar / Cicil**. Tagihan dibuat dua bulan lalu, cicilannya bulan lalu. Kunci bulan lalu saja, lalu **Koreksi** total | Ditolak dengan pesan; ubah keterangan saja tetap bisa |
| Riwayat > **Koreksi** penjualan barang A, ganti ke barang B yang modalnya berbeda | Laporan memakai modal barang B |
| Riwayat > **Batalkan** catatan Beli Peralatan | Dialog mengingatkan bahwa peralatan tidak ikut terhapus |

## Tampilan hidup Tahap A (2 Januari 2027)

| Langkah | Hasil yang diharapkan |
|---|---|
| Ketuk Kasir, ubin Kantor, dan navigasi bawah | Tombol meredup dan mengecil sedikit; tombol mati tetap diam |
| Gulir daftar panjang dengan jari di atas tombol | Tidak terasa seperti menekan dan tidak ada aksi |
| Buka menu ☰, lalu tekan tombol Kembali HP | Menu meluncur dari kiri; sekali tekan tertutup |
| Buka Pengaturan, Batalkan, dan Koreksi; ketuk isian sampai keyboard muncul | Dialog muncul halus; isian tidak tertutup; Kembali sekali tekan menutup |
| Kasir: simpan nota tunai dengan uang lebih, ketuk **Simpan** dua kali cepat | Hanya satu catatan; tanda centang dan Kembalian besar; lembar **Bagikan** tidak ikut terbuka |
| Simpan yang ditolak (mis. stok kurang) | Tidak ada tanda centang |
| Aktifkan "Hapus animasi" di Android, ulangi simpan dan buka dialog | Tanpa gerak, semua tetap berfungsi |

## Tampilan hidup Tahap B dan C (2 Januari 2027)

| Langkah | Hasil yang diharapkan |
|---|---|
| Kasir: isi keranjang, pindah ke Beranda, kembali | Isi keranjang dan isian tetap; halaman memudar masuk singkat |
| Ketuk barang yang sama dua kali | Jumlah bertambah; tombol "Lihat keranjang" berdenyut; baris disorot sebentar |
| Beranda > Grafik 6 Bulan > **Tampilkan** | Batang tumbuh sekali; ketuk batang tetap bekerja |
| Buku kosong: buka Stok, Kontak, Peralatan, Tagihan, Riwayat | Ada ikon dan tombol tambah yang membuka formulir |
| Ulangi di HP termurah toko | Tidak tersendat |

## Status simpan Kasir (2 Januari 2027)

| Langkah | Hasil yang diharapkan |
|---|---|
| Kasir: simpan nota tunai dengan uang lebih | Segera tertulis "Nota ... tersimpan", Kembalian dan **Bagikan struk** tampil |
| Kasir: **Tahan nota**, **Lanjutkan**, **Simpan** | Nota hilang dari **Nota ditahan** |

Kegagalan simpan tidak bisa dipicu aman di HP; diuji otomatis dan di peramban komputer.
