# Kamus Data Inti PSA Business

Status: **Deskripsi skema 6** berdasarkan `src/types/bookkeeping.ts` dan `migrations.ts`. Ini ringkasan field penting, bukan pengganti tipe dan skema Zod yang menjadi kontrak teknis.

## 1. Konvensi umum

| Jenis | Format/arti |
|---|---|
| ID | String unik per entitas; jangan tampilkan sebagai teks utama pengguna |
| Uang | Rupiah bulat, bilangan aman JavaScript; bukan string berformat |
| Kuantitas | Angka hingga pecahan bila satuan barang memerlukannya |
| Tanggal bisnis | String `YYYY-MM-DD` |
| Bulan | String `YYYY-MM` |
| Waktu audit | Timestamp ISO-8601; `createdAt` pada mutasi stok didokumentasikan sebagai ISO-8601 UTC |
| Boolean histori | Field seperti `voided`/penanda opsional; ketiadaan field pada data lama harus diperlakukan sesuai kompatibilitas |
| Field opsional | Boleh tidak ada pada data lama; jangan mengarang nilai default yang mengubah makna historis |

Jangan menyimpan nominal yang sudah diformat seperti `Rp 1.000` ke field angka.

## 2. Entitas inti

### Account

| Field | Arti |
|---|---|
| `id` | Identitas akun |
| `name` | Nama tampilan |
| `type` | `tunai`, `bank`, atau `ewallet` |
| `openingBalance` | Saldo awal rupiah bulat |
| `note` | Catatan opsional |
| `updatedAt`, `deviceId` | Metadata perubahan/perangkat |

### Transaction

| Field | Arti |
|---|---|
| `id` | Identitas transaksi |
| `date` | Tanggal bisnis |
| `kind` | `masuk`, `keluar`, `transfer`, `modal`, `prive` |
| `category`, `subcategory` | Kategori dan subkategori; jangan jadikan teks bebas sebagai kode klasifikasi |
| `amount` | Nominal rupiah positif |
| `accountId`, `toAccountId` | Akun asal dan, untuk transfer, akun tujuan |
| `counterparty` | Pelanggan/pemasok |
| `reference` | Nomor nota/bukti. Nota kasir: `KSR-YYMMDD-XXXXXX`, sama untuk semua baris satu nota; hanya pengelompokan struk, bukan dasar aturan |
| `debtId` | Relasi opsional ke tagihan |
| `inventoryItemId`, `quantity` | Relasi barang dan kuantitas |
| `unitCost` | Snapshot modal satuan saat kejadian |
| `isReturn` | Penanda retur |
| `affectsCost` | Penanda pembelian yang memengaruhi modal rata-rata |
| `voided`, `voidReason`, `voidedAt` | Status dan jejak pembatalan |
| `createdAt`, `updatedAt`, `deviceId` | Metadata histori/perangkat |

### DebtItem dan DebtPayment

| Field | Arti |
|---|---|
| `direction` | `piutang` berarti pihak lain berutang kepada usaha; `hutang` berarti usaha berutang |
| `counterparty`, `title` | Pihak terkait dan keterangan tagihan |
| `totalAmount` | Nilai tagihan |
| `createdDate`, `dueDate` | Tanggal pencatatan dan jatuh tempo |
| `payments` | Daftar pembayaran |
| `inventoryItemId`, `quantity`, `unitCost` | Snapshot relasi barang pada piutang barang |
| `status`, `cancelledAt`, `cancelReason` | Status/pembatalan |
| `correctedAt`, `updatedAt`, `deviceId` | Metadata koreksi/perangkat |
| `DebtPayment.date`, `amount`, `accountId` | Tanggal, nominal, dan akun pembayaran |
| `DebtPayment.transactionId` | Relasi opsional ke transaksi kas |
| `DebtPayment.voided`, `voidedAt` | Pembatalan pembayaran |

### InventoryItem dan StockMovement

| Field | Arti |
|---|---|
| `group` | `barang_dagangan`, `bahan_perawatan`, `kemasan` |
| `stock` | Cache saldo stok hasil hitung |
| `openingStock` | Baseline kuantitas |
| `unit`, `minStock` | Satuan dan batas stok minimum |
| `costPrice` | Harga modal untuk valuasi stok |
| `baseCost` | Basis modal sebelum pembelian yang dirata-rata |
| `costSetAt` | Waktu perubahan modal manual |
| `sellPrice` | Harga jual opsional |
| `lastMovedDate` | Tanggal gerak stok terakhir |
| `StockMovement.delta` | Perubahan kuantitas; tidak boleh nol |
| `StockMovement.reason` | Alasan mutasi terstruktur |
| `StockMovement.txId` | Relasi opsional ke transaksi |

### GoldItem dan GoldSale

| Field | Arti |
|---|---|
| `GoldItem.cost` | Harga beli item dari konsumen |
| `GoldItem.accountId` | Akun yang digunakan membayar |
| `weightGram`, `karat` | Detail emas opsional |
| `sellerName`, `sellerPhone` | Identitas penjual opsional |
| `GoldSale.itemIds` | Item emas yang dijual bersama |
| `GoldSale.amount` | Total uang diterima dari pengepul |
| `GoldSale.accountId` | Akun penerima |
| `voided`, `voidedAt` | Pembatalan |

### Entitas pendukung

- `Contact`: tipe pelanggan/pemasok, nama, telepon, catatan, metadata perubahan, dan `deletedAt` bila dinonaktifkan/dihapus secara logis.
- `FixedAsset`: nama, kategori, tanggal dan harga beli, kondisi (`Baik`, `Perlu Servis`, `Tidak Aktif`).
- `ReconciliationLog`: akun, tanggal, saldo tercatat, saldo aktual, selisih, alasan, dan ID transaksi penyesuaian opsional.
- `MonthClosure`: `monthKey`, `closedAt`, status opsional (`closed`/`open`), catatan dan metadata.
- `BookkeepingState`: agregat koleksi-koleksi tersebut dan nama usaha/penanda data contoh.

## 3. Validasi dan integritas

Skema Zod di `migrations.ts` memeriksa bentuk data, tipe, tanggal kalender, nominal, enum, dan beberapa relasi/ID. Pemeriksaan struktur persistensi berbeda dari validasi aturan bisnis saat pengguna membuat aksi.

Saat menambah atau mengubah field:
1. Perbarui TypeScript type.
2. Perbarui skema Zod.
3. Tambahkan migrasi versi lama ke versi baru.
4. Periksa backup preview, restore, merge, data contoh, dan ekspor.
5. Tambahkan tes migrasi serta round-trip.
6. Jangan menghapus dukungan field lama sebelum ada rencana kompatibilitas.

## 4. Field yang perlu diperlakukan hati-hati

- `category`, `subcategory`, `title`, `note`, dan `reference` adalah teks yang dapat berubah. Jangan jadikan kata-katanya sebagai satu-satunya identitas aturan.
- `unitCost` adalah snapshot historis.
- `stock` adalah cache; mutasi stok harus ditelusuri.
- `voided` dan `deletedAt` tidak setara: pembatalan transaksi dan penghapusan logis master memiliki arti berbeda.
- `updatedAt`/ `deviceId` membantu merge, tetapi tidak otomatis menyelesaikan konflik jam perangkat.

## Pesanan jasa (skema v7)

`serviceOrders`: pelanggan, no. HP, jenis (sepuh/patri/reparasi/custom), barang, janji selesai, perkiraan biaya, status (diterima, dikerjakan, selesai, diambil), `cancelledAt`. Tidak memengaruhi kas atau laporan. Gabung cadangan: ID sama, `updatedAt` terbaru menang.

## Jenis tagihan dan penanda cek saldo (skema v7)

- `DebtItem.saleType`: `jasa` atau `barang`, opsional, hanya piutang tanpa barang stok. Tagihan lama kosong.
- `Transaction.source`: `cek_saldo`, diisi sistem pada penyesuaian Cocokkan Kas.
