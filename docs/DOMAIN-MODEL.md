# Model Domain PSA Business

Status: **Berlaku sebagai deskripsi model kode pada skema 6**. Dokumen ini merangkum struktur yang terlihat pada `src/types/bookkeeping.ts`; bukan usulan perubahan skema.

## 1. Gambaran agregat

Satu `BookkeepingState` adalah satu buku usaha lokal yang memuat:

| Koleksi / properti | Entitas | Fungsi |
|---|---|---|
| `accounts` | `Account` | Kas, rekening bank, dan dompet elektronik |
| `transactions` | `Transaction` | Peristiwa uang umum, transfer, modal, dan prive |
| `debts` | `DebtItem` | Piutang pelanggan atau utang usaha, termasuk pembayaran |
| `inventory` | `InventoryItem` | Data master barang/bahan dan saldo stok tersimpan |
| `stockMovements` | `StockMovement` | Riwayat perubahan kuantitas stok |
| `fixedAssets` | `FixedAsset` | Peralatan/aset tetap yang dicatat |
| `reconciliations` | `ReconciliationLog` | Riwayat pencocokan saldo akun |
| `closedMonths` | `MonthClosure` | Status penguncian periode bulanan |
| `contacts` | `Contact` | Data pelanggan dan pemasok |
| `goldItems` | `GoldItem` | Emas yang dibeli dari konsumen |
| `goldSales` | `GoldSale` | Penjualan kumpulan emas kepada pengepul |
| `usingSampleData` | boolean | Penanda buku menggunakan data contoh |

Emas merupakan domain tersendiri. `GoldItem` dan `GoldSale` **tidak** disimpan sebagai `Transaction`. Semua ringkasan uang harus secara sadar memasukkan dampak kas emas atau menyatakan pengecualian.

## 2. Entitas dan hubungan penting

### Akun dan transaksi

- `Account.id` menjadi referensi `Transaction.accountId`.
- Transfer menggunakan `Transaction.toAccountId` sebagai akun tujuan.
- `Transaction.kind` bernilai `masuk`, `keluar`, `transfer`, `modal`, atau `prive`.
- Transaksi dapat terhubung ke tagihan melalui `debtId`, atau barang melalui `inventoryItemId`.
- `quantity` dan `unitCost` merekam kuantitas serta snapshot modal terkait transaksi stok.

### Tagihan dan pembayaran

- `DebtItem` menyatakan arah `piutang` atau `hutang`.
- `DebtItem.payments` memuat `DebtPayment`.
- Pembayaran dapat menunjuk transaksi kas melalui `transactionId`.
- Piutang barang dapat menunjuk `inventoryItemId`, `quantity`, dan `unitCost`.
- Status tagihan: `aktif`, `dibatalkan`, atau `diarsipkan` (opsional pada data lama).

### Barang dan mutasi stok

- `InventoryItem.stock` adalah nilai tersimpan/cache, bukan sumber histori utama.
- Komentar tipe menyatakan stok dihitung dari `openingStock + sum(stockMovements)` pada skema v4+.
- `StockMovement` menyimpan `itemId`, `delta`, `reason`, tanggal, dan waktu pembuatan.
- Mutasi mempunyai alasan seperti `sale`, `purchase`, `return`, `adjust`, `opname`, `void_reversal`, `edit_reversal`, `manual_edit`, dan `merge_fix`.

### Emas

- `GoldItem` mencatat pembelian dari konsumen, termasuk biaya beli dan akun kas yang digunakan.
- `GoldSale.itemIds` menunjuk satu atau lebih `GoldItem`.
- Status disimpan/terjual/batal diturunkan dari relasi dan status void; bukan field status tersendiri pada `GoldItem`.

### Periode dan rekonsiliasi

- `MonthClosure.monthKey` memakai format `YYYY-MM`.
- `ReconciliationLog` menyimpan saldo tercatat, saldo aktual, selisih, alasan, dan referensi transaksi penyesuaian bila ada.

## 3. Invarian model

1. ID entitas harus unik dalam koleksinya.
2. Relasi harus menunjuk entitas yang valid sesuai pemeriksaan integritas yang diterapkan.
3. Nilai uang disimpan sebagai rupiah bulat; jangan menyimpan pecahan rupiah.
4. Tanggal bisnis memakai `YYYY-MM-DD`; waktu audit seperti `createdAt` memakai timestamp ISO-8601.
5. Transaksi dan catatan emas dibatalkan melalui status void, bukan dihapus sebagai koreksi histori.
6. Nilai historis `unitCost` adalah snapshot; jangan menggantinya dengan harga master terkini saat menghitung histori.
7. `stockMovements` adalah histori perubahan kuantitas; `InventoryItem.stock` harus konsisten dengan baseline dan mutasi.
8. Field opsional pada tipe dapat muncul pada data lama. Jangan menjadikan ketiadaannya alasan untuk menebak nilai historis.

## 4. Identitas dan penggabungan perangkat

Sebagian entitas memiliki `deviceId`, `updatedAt`, atau `createdAt` untuk membantu penelusuran perubahan dan merge. Keberadaan metadata tersebut tidak dengan sendirinya membuktikan kebijakan konflik tertentu. Aturan konflik harus dibaca dari `src/domain/bookkeeping/merge.ts` dan tes terkait.

Jangan mengasumsikan timestamp perangkat selalu akurat atau jam kedua HP selalu sinkron.

## 5. Batas dokumen

Dokumen ini mendeskripsikan tipe yang ditemukan pada skema 6. Ini bukan izin untuk:
- menambah/menghapus field;
- mengganti nama field tersimpan;
- mengubah status atau relasi;
- mengubah strategi merge;
- mengubah pengakuan pendapatan atau HPP.

Perubahan tersebut memerlukan keputusan, migrasi bila struktur berubah, serta tes kompatibilitas data lama.

## Pesanan jasa (skema v7)

`serviceOrders`: pelanggan, no. HP, jenis (sepuh/patri/reparasi/custom), barang, janji selesai, perkiraan biaya, status (diterima, dikerjakan, selesai, diambil), `cancelledAt`. Tidak memengaruhi kas atau laporan. Gabung cadangan: ID sama, `updatedAt` terbaru menang.
