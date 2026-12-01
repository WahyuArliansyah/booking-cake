# PRODUCT REQUIREMENTS DOCUMENT (PRD)
# BOOKING CAKE

**Versi:** 1.1  
**Status:** Draft – Acuan Pengembangan MVP  
**Jenis Produk:** Responsive Website  
**Konsep Visual:** Modern Luxury Patisserie  
**Tanggal Pembaruan:** 19 November 2026

---

# 1. Ringkasan Produk

## 1.1 Nama Produk

Booking Cake

## 1.2 Deskripsi Produk

Booking Cake adalah aplikasi website pemesanan kue yang membantu customer melakukan pemesanan secara online tanpa harus datang langsung ke toko atau melakukan pemesanan melalui WhatsApp.

Customer dapat melihat katalog produk, memeriksa ketersediaan stok, memilih jenis pemesanan Ready Stock atau Pre-order, mengajukan Custom Cake, menentukan jadwal pengambilan, melakukan pembayaran uang muka (DP), dan memantau status pesanan.

Owner dan Cashier dapat mengelola pesanan, memverifikasi pembayaran, serta memperbarui status pesanan melalui dashboard masing-masing.

## 1.3 Latar Belakang Masalah

1. Customer harus datang ke toko dan berpotensi mengantre untuk mengetahui ketersediaan produk.
2. Customer tidak selalu mengetahui apakah kue yang diinginkan masih tersedia atau sudah habis.
3. Pemesanan melalui WhatsApp berpotensi membuat data pesanan tersebar dan sulit dikelola.
4. Pemilik toko mengalami kesulitan memantau seluruh pesanan.
5. Customer tidak memiliki informasi terpusat untuk mengetahui perkembangan pesanan.

## 1.4 Tujuan Produk

- Mempermudah customer melakukan pemesanan kue secara online.
- Memberikan informasi katalog, harga, dan stok.
- Memfasilitasi pemesanan Ready Stock, Pre-order, dan Custom Cake.
- Membantu toko mengelola pesanan dan pembayaran secara terpusat.
- Memudahkan customer memantau status pesanan hingga selesai.

## 1.5 Target Pengguna

- Customer yang ingin memesan kue secara online.
- Cashier yang bertanggung jawab mengelola pesanan dan pembayaran.
- Owner yang bertanggung jawab atas keseluruhan operasional website.

---

# 2. Permasalahan dan Solusi

| Permasalahan | Solusi |
|---|---|
| Customer tidak mengetahui stok produk | Menampilkan informasi stok Ready Stock |
| Customer harus mengantre untuk memesan | Menyediakan pemesanan melalui website |
| Pesanan tersebar di WhatsApp | Pengelolaan pesanan terpusat |
| Stok tidak mencukupi kebutuhan customer | Menyediakan pilihan Pre-order |
| Customer ingin desain kue yang tidak tersedia | Menyediakan fitur Custom Cake |
| Customer tidak mengetahui perkembangan pesanan | Menyediakan tracking pesanan |
| Owner kesulitan memantau transaksi | Menyediakan dashboard operasional |

---

# 3. Ruang Lingkup Produk

## 3.1 In Scope

Fitur yang termasuk dalam pengembangan MVP:

- Registrasi dan login pengguna.
- Pengelolaan role pengguna.
- Katalog produk dan kategori.
- Informasi harga dan stok.
- Pemesanan Ready Stock.
- Pemesanan Pre-order.
- Pengajuan Custom Cake.
- Pemilihan tanggal dan waktu pengambilan.
- Pembayaran DP sebesar 50%.
- Simulasi pembayaran bank dan Virtual Account.
- Konfirmasi pembayaran tunai oleh Cashier.
- Pengelolaan pesanan.
- Pelacakan status pesanan.
- Riwayat pesanan customer.
- Pengelolaan produk dan stok oleh Owner.
- Pengaturan kapasitas produksi.

## 3.2 Out of Scope

Fitur yang belum termasuk dalam MVP:

- Payment gateway sungguhan.
- Integrasi WhatsApp API.
- Membership dan loyalty point.
- Voucher dan diskon.
- Rating dan ulasan produk.
- Pengiriman atau kurir.
- Multi-cabang toko.
- Analisis penjualan lanjutan.
- Integrasi akuntansi.

---

# 4. Jenis Pengguna dan Hak Akses

## 4.1 Customer

Customer merupakan pengguna yang melakukan pemesanan kue.

Hak akses:

- Melihat katalog produk.
- Melihat detail produk dan harga.
- Melihat stok Ready Stock.
- Memilih jenis pemesanan.
- Melakukan pemesanan.
- Mengajukan Custom Cake.
- Melakukan pembayaran DP.
- Melihat status pesanan.
- Melihat riwayat pesanan.
- Mengelola profil pribadi.

Customer hanya boleh melihat dan mengelola data pesanan miliknya sendiri.

## 4.2 Cashier

Cashier bertanggung jawab membantu operasional pemesanan dan pembayaran.

Hak akses:

- Melihat dashboard operasional.
- Melihat daftar pesanan.
- Melihat detail pesanan.
- Memverifikasi pembayaran.
- Mengonfirmasi pembayaran tunai.
- Memperbarui status pesanan.
- Mengonfirmasi pelunasan.
- Menyelesaikan pesanan.

Cashier tidak memiliki hak untuk:

- Mengelola produk dan kategori.
- Mengubah stok produk.
- Mengelola akun Cashier.
- Mengakses laporan penjualan Owner.
- Mengubah konfigurasi sistem.

## 4.3 Owner

Owner merupakan pemilik toko dan administrator utama.

Hak akses:

- Mengakses seluruh fitur operasional Cashier.
- Melihat dashboard Owner.
- Mengelola produk.
- Mengelola kategori.
- Mengelola stok.
- Mengatur ketersediaan Pre-order.
- Mengelola kapasitas produksi.
- Meninjau Custom Cake.
- Mengelola akun Cashier.
- Melihat seluruh pesanan.
- Mengelola laporan penjualan.
- Mengelola pengaturan toko.

Aktivitas penting Owner tetap perlu dicatat dalam audit log.

---

# 5. Alur Bisnis Utama

## 5.1 Alur Customer

1. Customer membuka website.
2. Customer melihat halaman utama.
3. Customer membuka katalog produk.
4. Customer memilih produk.
5. Customer melihat detail produk, harga, varian, dan stok.
6. Customer memilih jenis pemesanan:
   - Ready Stock.
   - Pre-order.
   - Custom Cake.
7. Customer menentukan jumlah pesanan.
8. Customer memilih tanggal dan waktu pengambilan.
9. Customer menambahkan catatan jika diperlukan.
10. Sistem memvalidasi stok atau kapasitas produksi.
11. Customer melihat ringkasan pesanan.
12. Sistem menghitung total pembayaran dan DP.
13. Customer memilih metode pembayaran.
14. Sistem menghasilkan nomor pesanan.
15. Customer memantau status pesanan.
16. Customer datang ke toko untuk mengambil pesanan.
17. Customer melunasi sisa pembayaran.
18. Cashier mengonfirmasi pelunasan.
19. Pesanan berubah menjadi Selesai.

## 5.2 Alur Cashier

1. Cashier login.
2. Cashier membuka dashboard.
3. Cashier melihat daftar pesanan.
4. Cashier membuka detail pesanan.
5. Cashier memeriksa informasi pembayaran.
6. Cashier mengonfirmasi pembayaran tunai atau memeriksa hasil simulasi pembayaran.
7. Cashier memperbarui status pesanan.
8. Cashier mengubah status menjadi Siap Diambil ketika pesanan selesai dibuat.
9. Customer datang mengambil pesanan.
10. Cashier memverifikasi pelunasan.
11. Cashier mengubah status menjadi Selesai.

## 5.3 Alur Owner

1. Owner login.
2. Owner membuka dashboard.
3. Owner memantau ringkasan pesanan.
4. Owner mengelola produk dan kategori.
5. Owner memperbarui stok.
6. Owner mengatur kapasitas produksi.
7. Owner meninjau pengajuan Custom Cake.
8. Owner menyetujui, menolak, atau meminta revisi.
9. Owner memantau proses pesanan.
10. Owner mengelola akun Cashier.
11. Owner melihat laporan penjualan.

---

# 6. Aturan Bisnis Pemesanan

## 6.1 Ready Stock

Ready Stock adalah pemesanan produk yang menggunakan stok fisik yang tersedia di toko.

Ketentuan:

- Produk harus aktif.
- Produk harus memiliki stok.
- Jumlah pesanan tidak boleh melebihi stok tersedia.
- Stok harus direservasi ketika pesanan berhasil dibuat.
- Sistem tidak boleh mengizinkan stok menjadi negatif.

Contoh:

Stok Lemper tersedia 10 buah. Customer memesan 5 buah melalui Ready Stock. Sistem menerima pesanan jika stok masih mencukupi.

Jika customer ingin memesan 15 buah, sistem menolak pesanan Ready Stock tersebut.

## 6.2 Pre-order

Pre-order adalah pemesanan produk yang sudah terdaftar dalam katalog toko untuk disiapkan atau diproduksi pada tanggal pengambilan yang dipilih customer.

Ketentuan:

- Customer hanya dapat melakukan Pre-order untuk produk yang sudah terdaftar di katalog.
- Produk harus mengaktifkan opsi Pre-order.
- Pre-order boleh dipilih meskipun stok Ready Stock masih tersedia.
- Jumlah Pre-order tidak dibatasi oleh stok fisik Ready Stock.
- Jumlah pesanan harus memenuhi kapasitas produksi.
- Tanggal pengambilan harus memenuhi batas minimal waktu persiapan.
- Pesanan harus memenuhi ketentuan DP.
- Pesanan tidak boleh melebihi kapasitas produksi pada tanggal dan slot yang dipilih.

Contoh:

Produk Lemper memiliki stok Ready Stock sebanyak 2 buah. Customer membutuhkan 20 buah.

Customer dapat memilih Pre-order sebanyak 20 buah apabila kapasitas produksi dan jadwal toko memungkinkan.

Stok Ready Stock dan kapasitas Pre-order merupakan dua hal yang berbeda. Keduanya tidak boleh menggunakan satu kolom stok yang sama.

## 6.3 Custom Cake

Custom Cake adalah pemesanan kue dengan jenis, desain, ukuran, rasa, atau spesifikasi yang tidak tersedia dalam katalog standar.

Contoh:

- Customer meminta desain kue karakter tertentu yang tidak tersedia.
- Customer meminta bentuk kue khusus.
- Customer meminta kombinasi rasa atau dekorasi yang tidak disediakan dalam katalog.

Ketentuan:

1. Customer mengisi formulir permintaan Custom Cake.
2. Customer dapat menambahkan deskripsi, ukuran, rasa, dan referensi gambar.
3. Sistem menyimpan permintaan dengan status Menunggu Peninjauan.
4. Owner meninjau permintaan.
5. Owner menentukan harga dan estimasi pengerjaan.
6. Owner menyetujui, menolak, atau meminta revisi.
7. Jika disetujui, customer mendapatkan penawaran harga.
8. Customer menyetujui penawaran.
9. Sistem menyediakan pembayaran DP.
10. Pesanan diproses setelah pembayaran dan konfirmasi sesuai aturan toko.

Custom Cake tidak boleh masuk ke proses produksi sebelum harga, spesifikasi, dan jadwal disetujui.

## 6.4 Perbandingan Jenis Pemesanan

| Aspek | Ready Stock | Pre-order | Custom Cake |
|---|---|---|---|
| Produk tersedia di katalog | Ya | Ya | Tidak harus |
| Menggunakan stok fisik | Ya | Tidak | Tidak |
| Boleh memesan melebihi stok | Tidak | Ya | Bergantung persetujuan |
| Memerlukan kapasitas produksi | Tidak untuk stok yang sudah tersedia | Ya | Ya |
| Memerlukan persetujuan harga khusus | Tidak | Tidak | Ya |
| DP 50% | Ya | Ya | Ya, setelah penawaran disetujui |

---

# 7. Aturan Pembayaran

## 7.1 Ketentuan DP

Customer wajib membayar uang muka sebesar 50% dari total harga pesanan.

Rumus:

**DP = Total Harga × 50%**

**Pelunasan = Total Harga - DP**

Contoh:

- Total pesanan: Rp200.000.
- DP: Rp100.000.
- Sisa pembayaran: Rp100.000.

## 7.2 Metode Pembayaran

Untuk kebutuhan latihan dan demonstrasi, sistem menyediakan:

1. Transfer Bank BCA simulasi.
2. Virtual Account simulasi.
3. Pembayaran tunai di toko.

Informasi rekening dan Virtual Account merupakan data dummy, bukan rekening atau VA yang terhubung ke sistem perbankan.

## 7.3 Simulasi Pembayaran Bank dan VA

- Customer memilih metode pembayaran.
- Sistem menampilkan instruksi pembayaran simulasi.
- Customer dapat menggunakan tombol simulasi pembayaran berhasil.
- Sistem mencatat transaksi sebagai pembayaran simulasi.
- Sistem tidak menghubungi bank atau payment gateway.
- Hasil simulasi tidak boleh dianggap sebagai transaksi keuangan sungguhan.

## 7.4 Pembayaran Tunai

- Customer memilih pembayaran tunai di toko.
- Pembayaran belum dianggap diterima hanya karena customer memilih metode tunai.
- Cashier harus mengonfirmasi penerimaan uang.
- Sistem mencatat siapa yang melakukan konfirmasi dan kapan pembayaran diterima.
- Sisa pembayaran dilakukan saat pengambilan pesanan.

## 7.5 Pemisahan Status Pembayaran dan Pesanan

Status pembayaran:

- `unpaid`
- `partially_paid`
- `paid`
- `failed`
- `refunded`
- `partially_refunded`

Status pesanan:

- `pending_payment`
- `pending_confirmation`
- `confirmed`
- `in_progress`
- `ready_for_pickup`
- `completed`
- `cancelled`

Keduanya disimpan secara terpisah.

Contoh: Customer sudah membayar DP, tetapi Cashier belum mengonfirmasi pesanan. Status pembayaran dapat menunjukkan `partially_paid`, sedangkan status pesanan masih `pending_confirmation`.

---

# 8. Status dan Siklus Hidup Pesanan

| Status | Keterangan |
|---|---|
| `pending_payment` | Pesanan menunggu pembayaran DP |
| `pending_confirmation` | Pembayaran DP sudah tercatat, menunggu konfirmasi toko |
| `confirmed` | Pesanan telah dikonfirmasi toko |
| `in_progress` | Pesanan sedang diproses |
| `ready_for_pickup` | Pesanan sudah siap diambil |
| `completed` | Pesanan telah diambil dan dilunasi |
| `cancelled` | Pesanan dibatalkan |

## 8.1 Aturan Perubahan Status

- Pesanan tidak boleh diproses sebelum memenuhi persyaratan pembayaran dan konfirmasi.
- Pesanan tidak boleh menjadi `completed` sebelum pelunasan tercatat.
- Pesanan yang sudah `cancelled` tidak boleh kembali diproses tanpa mekanisme khusus Owner.
- Perubahan status harus mencatat waktu dan pengguna yang melakukan perubahan.
- Perubahan status harus divalidasi di backend/database.

## 8.2 Pembatalan Pesanan

Rekomendasi awal:

- Customer dapat mengajukan pembatalan selama pesanan belum masuk tahap produksi.
- Pesanan yang sudah diproses tidak dapat dibatalkan otomatis oleh customer.
- Owner atau Cashier dapat menangani pembatalan sesuai kebijakan toko.
- Pengembalian dana tidak dilakukan otomatis dalam MVP.
- Setiap pembatalan mencatat alasan, pengguna, dan waktu.
- Jika pembayaran sudah diterima, pengembalian dana dicatat secara terpisah.

Kebijakan final mengenai apakah DP dapat dikembalikan perlu ditentukan Owner.

---

# 9. Aturan Stok dan Kapasitas Produksi

## 9.1 Ready Stock

- Stok harus divalidasi ketika customer membuat pesanan.
- Sistem harus mencegah dua customer memesan unit stok terakhir secara bersamaan.
- Sistem dapat melakukan reservasi stok sementara selama pembayaran menunggu.
- Jika pembayaran tidak dilakukan sampai batas waktu, reservasi stok dilepas.
- Stok yang sudah direservasi tidak boleh tersedia untuk pesanan lain.

## 9.2 Pre-order dan Custom Cake

- Sistem memiliki pengaturan kapasitas produksi berdasarkan tanggal dan slot waktu.
- Kapasitas idealnya dapat dibedakan berdasarkan produk atau kategori.
- Pesanan yang diterima harus mengurangi kapasitas tersedia.
- Kapasitas diperiksa ulang ketika customer mengonfirmasi pesanan.
- Jika kapasitas penuh, customer harus memilih tanggal lain.

## 9.3 Reservasi Sementara

Rekomendasi untuk MVP:

- Reservasi Ready Stock dan kapasitas produksi dibuat ketika pesanan berhasil dibuat.
- Reservasi memiliki waktu kedaluwarsa.
- Jika DP tidak dibayar dalam batas waktu, pesanan dibatalkan atau ditandai kedaluwarsa.
- Reservasi hanya boleh dilepas satu kali.
- Proses pelepasan reservasi harus aman jika dijalankan berulang.

Nilai awal simulasi: 30 menit. Nilai ini dapat diubah oleh Owner.

---

# 10. Daftar Halaman Website

## 10.1 Customer

| Halaman | Isi |
|---|---|
| Homepage | Informasi toko, produk unggulan, cara pemesanan |
| Katalog Produk | Daftar produk, kategori, harga, dan stok |
| Detail Produk | Foto, deskripsi, varian, harga, stok, pilihan Ready Stock dan Pre-order |
| Form Booking | Jenis pesanan, jumlah, tanggal, waktu, dan catatan |
| Form Custom Cake | Deskripsi, ukuran, rasa, referensi gambar |
| Ringkasan Pesanan | Detail produk, jumlah, total, DP, dan sisa pembayaran |
| Pembayaran | Metode pembayaran dan instruksi simulasi |
| Tracking Pesanan | Nomor pesanan, status, dan detail pembayaran |
| Riwayat Pesanan | Daftar seluruh pesanan customer |
| Profil | Informasi akun customer |
| Login | Form login |
| Register | Form pendaftaran |
| Lupa Password | Permintaan reset password |

## 10.2 Cashier

| Halaman | Isi |
|---|---|
| Dashboard | Ringkasan pesanan dan aktivitas operasional |
| Daftar Pesanan | Pesanan berdasarkan status dan tanggal |
| Detail Pesanan | Data customer, produk, jumlah, jadwal, dan catatan |
| Verifikasi Pembayaran | Konfirmasi DP dan pelunasan |
| Update Status | Pengelolaan tahapan pesanan |

## 10.3 Owner

| Halaman | Isi |
|---|---|
| Dashboard | Ringkasan transaksi dan pesanan |
| Manajemen Produk | Tambah, edit, nonaktifkan produk |
| Manajemen Kategori | Tambah dan edit kategori |
| Manajemen Stok | Pengelolaan stok Ready Stock |
| Kapasitas Produksi | Pengaturan kapasitas dan slot produksi |
| Custom Cake | Meninjau dan menentukan harga permintaan custom |
| Manajemen Pesanan | Memantau seluruh pesanan |
| Manajemen Cashier | Membuat dan mengelola akun Cashier |
| Laporan Penjualan | Ringkasan transaksi dan penjualan |
| Pengaturan | Konfigurasi toko dan aturan operasional |

---

# 11. Kebutuhan Fungsional

| ID | Kebutuhan | Prioritas |
|---|---|---|
| FR-01 | Pengguna dapat melakukan registrasi dan login | Must Have |
| FR-02 | Sistem menerapkan hak akses berdasarkan role | Must Have |
| FR-03 | Customer dapat melihat katalog produk | Must Have |
| FR-04 | Owner dapat mengelola produk dan kategori | Must Have |
| FR-05 | Customer dapat memesan produk Ready Stock | Must Have |
| FR-06 | Customer dapat memesan produk melalui Pre-order | Must Have |
| FR-07 | Customer dapat mengajukan Custom Cake | Must Have |
| FR-08 | Sistem dapat memvalidasi stok dan kapasitas produksi | Must Have |
| FR-09 | Sistem dapat menghitung DP sebesar 50% | Must Have |
| FR-10 | Sistem dapat mencatat pembayaran simulasi | Must Have |
| FR-11 | Cashier dapat mengonfirmasi pembayaran tunai | Must Have |
| FR-12 | Cashier dan Owner dapat mengelola status pesanan | Must Have |
| FR-13 | Customer dapat melihat status dan riwayat pesanan | Must Have |
| FR-14 | Owner dapat mengelola akun Cashier | Should Have |
| FR-15 | Owner dapat melihat dashboard dan laporan sederhana | Should Have |
| FR-16 | Customer menerima notifikasi perubahan status | Could Have |

Catatan: Pengaturan kapasitas produksi merupakan kebutuhan wajib secara operasional untuk menerima Pre-order dan Custom Cake, meskipun dashboard kapasitasnya dapat dibuat sederhana.

---

# 12. Prioritas MVP

## 12.1 Must Have

1. **Authentication dan Role Management** — memastikan setiap pengguna memiliki akses sesuai perannya.
2. **Katalog dan Manajemen Produk** — menyediakan informasi produk, harga, varian, dan stok.
3. **Booking dan Manajemen Pesanan** — menjadi fungsi inti yang menghubungkan customer dengan operasional toko.
4. **Pembayaran DP dan Verifikasi** — mendukung pembayaran 50% melalui simulasi dan konfirmasi tunai.
5. **Tracking Status Pesanan** — memberikan informasi perkembangan pesanan kepada customer.

## 12.2 Should Have

- Dashboard Owner.
- Dashboard Cashier.
- Pengelolaan kapasitas produksi.
- Laporan penjualan sederhana.
- Nomor pesanan otomatis.

## 12.3 Could Have

- Notifikasi perubahan status.
- Filter dan pencarian pesanan lanjutan.
- Grafik penjualan.
- Ekspor laporan.

## 12.4 Won't Have

- Payment gateway sungguhan.
- WhatsApp API.
- Membership.
- Voucher.
- Rating dan ulasan.
- Sistem pengiriman.
- Multi-cabang.

---

# 13. Rancangan Database

Database menggunakan PostgreSQL melalui Supabase.

## 13.1 `profiles`

| Kolom | Tipe Data | Keterangan |
|---|---|---|
| id | UUID | PK, FK ke auth.users |
| full_name | VARCHAR | Nama pengguna |
| email | VARCHAR | Email pengguna |
| phone | VARCHAR | Nomor telepon |
| role | ENUM | owner, cashier, customer |
| avatar_url | TEXT | Foto profil |
| created_at | TIMESTAMPTZ | Waktu dibuat |
| updated_at | TIMESTAMPTZ | Waktu diperbarui |

## 13.2 `categories`

| Kolom | Tipe Data | Keterangan |
|---|---|---|
| id | UUID | PK |
| name | VARCHAR | Nama kategori |
| description | TEXT | Deskripsi |
| is_active | BOOLEAN | Status aktif |
| created_at | TIMESTAMPTZ | Waktu dibuat |

## 13.3 `products`

| Kolom | Tipe Data | Keterangan |
|---|---|---|
| id | UUID | PK |
| category_id | UUID | FK ke categories |
| name | VARCHAR | Nama produk |
| description | TEXT | Deskripsi |
| base_price | NUMERIC | Harga dasar |
| is_preorder_available | BOOLEAN | Apakah dapat di-Pre-order |
| is_active | BOOLEAN | Status produk |
| created_at | TIMESTAMPTZ | Waktu dibuat |
| updated_at | TIMESTAMPTZ | Waktu diperbarui |

## 13.4 `product_variants`

| Kolom | Tipe Data | Keterangan |
|---|---|---|
| id | UUID | PK |
| product_id | UUID | FK ke products |
| variant_name | VARCHAR | Nama varian |
| size | VARCHAR | Ukuran |
| flavor | VARCHAR | Rasa |
| additional_price | NUMERIC | Tambahan harga |
| stock_quantity | INTEGER | Stok Ready Stock |
| is_active | BOOLEAN | Status varian |
| updated_at | TIMESTAMPTZ | Waktu diperbarui |

## 13.5 `product_images`

| Kolom | Tipe Data | Keterangan |
|---|---|---|
| id | UUID | PK |
| product_id | UUID | FK ke products |
| image_url | TEXT | Lokasi gambar |
| is_primary | BOOLEAN | Foto utama |
| created_at | TIMESTAMPTZ | Waktu dibuat |

## 13.6 `production_slots`

| Kolom | Tipe Data | Keterangan |
|---|---|---|
| id | UUID | PK |
| slot_date | DATE | Tanggal produksi/pengambilan |
| start_time | TIME | Awal slot |
| end_time | TIME | Akhir slot |
| capacity | INTEGER | Kapasitas maksimum |
| reserved_capacity | INTEGER | Kapasitas yang sudah dipesan |
| is_available | BOOLEAN | Status slot |
| created_at | TIMESTAMPTZ | Waktu dibuat |

Catatan: Untuk kapasitas berdasarkan jenis produk, tabel ini perlu dikembangkan dengan relasi ke produk atau tabel kapasitas produk per slot.

## 13.7 `orders`

| Kolom | Tipe Data | Keterangan |
|---|---|---|
| id | UUID | PK |
| order_number | VARCHAR | Nomor pesanan unik |
| customer_id | UUID | FK ke profiles |
| production_slot_id | UUID | FK ke production_slots |
| pickup_date | DATE | Tanggal pengambilan |
| pickup_time | TIME | Waktu pengambilan |
| notes | TEXT | Catatan pesanan |
| subtotal | NUMERIC | Total harga item |
| total_amount | NUMERIC | Total pembayaran |
| dp_amount | NUMERIC | DP 50% |
| remaining_amount | NUMERIC | Sisa pembayaran |
| order_status | ENUM | Status pesanan |
| reservation_expires_at | TIMESTAMPTZ | Batas waktu reservasi |
| confirmed_by | UUID | FK ke profiles |
| confirmed_at | TIMESTAMPTZ | Waktu konfirmasi |
| created_at | TIMESTAMPTZ | Waktu dibuat |
| updated_at | TIMESTAMPTZ | Waktu diperbarui |

## 13.8 `order_items`

| Kolom | Tipe Data | Keterangan |
|---|---|---|
| id | UUID | PK |
| order_id | UUID | FK ke orders |
| product_id | UUID | FK ke products, nullable untuk custom |
| variant_id | UUID | FK ke product_variants, nullable |
| order_type | ENUM | ready_stock, preorder, custom |
| product_name_snapshot | VARCHAR | Nama produk saat transaksi |
| variant_snapshot | JSONB | Informasi varian saat transaksi |
| quantity | INTEGER | Jumlah |
| unit_price | NUMERIC | Harga saat transaksi |
| subtotal | NUMERIC | Total item |
| item_notes | TEXT | Catatan item |

## 13.9 `custom_requests`

| Kolom | Tipe Data | Keterangan |
|---|---|---|
| id | UUID | PK |
| order_item_id | UUID | FK ke order_items |
| design_description | TEXT | Deskripsi desain |
| flavor_request | VARCHAR | Permintaan rasa |
| size_request | VARCHAR | Ukuran |
| reference_image_url | TEXT | Referensi gambar |
| proposed_price | NUMERIC | Harga penawaran |
| estimated_completion_at | TIMESTAMPTZ | Estimasi pengerjaan |
| approval_status | ENUM | pending, approved, rejected, revision |
| reviewed_by | UUID | FK ke profiles |
| reviewed_at | TIMESTAMPTZ | Waktu peninjauan |
| created_at | TIMESTAMPTZ | Waktu dibuat |

## 13.10 `payments`

| Kolom | Tipe Data | Keterangan |
|---|---|---|
| id | UUID | PK |
| order_id | UUID | FK ke orders |
| payment_type | ENUM | dp, final |
| payment_method | ENUM | bank, va, cash |
| amount | NUMERIC | Nominal |
| payment_status | ENUM | pending, paid, failed, refunded |
| reference_number | VARCHAR | Referensi simulasi |
| verified_by | UUID | FK ke profiles |
| paid_at | TIMESTAMPTZ | Waktu pembayaran |
| created_at | TIMESTAMPTZ | Waktu dibuat |

## 13.11 `order_status_history`

| Kolom | Tipe Data | Keterangan |
|---|---|---|
| id | UUID | PK |
| order_id | UUID | FK ke orders |
| old_status | VARCHAR | Status sebelumnya |
| new_status | VARCHAR | Status baru |
| changed_by | UUID | FK ke profiles |
| notes | TEXT | Catatan perubahan |
| created_at | TIMESTAMPTZ | Waktu perubahan |

## 13.12 `audit_logs`

| Kolom | Tipe Data | Keterangan |
|---|---|---|
| id | UUID | PK |
| actor_id | UUID | FK ke profiles |
| action | VARCHAR | Jenis aktivitas |
| entity_type | VARCHAR | Jenis data |
| entity_id | UUID | ID data terkait |
| metadata | JSONB | Detail perubahan yang aman |
| created_at | TIMESTAMPTZ | Waktu aktivitas |

## 13.13 Relasi Antar Tabel

- `profiles` 1:N `orders`.
- `categories` 1:N `products`.
- `products` 1:N `product_variants`.
- `products` 1:N `product_images`.
- `orders` 1:N `order_items`.
- `orders` 1:N `payments`.
- `orders` 1:N `order_status_history`.
- `production_slots` 1:N `orders`.
- `order_items` 1:0..1 `custom_requests`.
- `profiles` 1:N `audit_logs`.
- `profiles` 1:N `custom_requests` melalui `reviewed_by`.

Catatan desain:

- Harga dan nama produk harus disimpan sebagai snapshot agar perubahan katalog tidak mengubah transaksi lama.
- Satu pesanan dapat berisi beberapa item.
- Custom Cake memiliki status persetujuan tersendiri.
- Untuk MVP, satu pesanan menggunakan satu jadwal pengambilan.
- Jika setiap item membutuhkan jadwal berbeda, struktur jadwal harus dikembangkan.
- Nomor pesanan harus memiliki unique constraint.

---

# 14. Keamanan dan Privasi

## 14.1 Authentication

- Menggunakan Supabase Auth.
- Password tidak boleh disimpan dalam bentuk plaintext.
- Email harus divalidasi.
- Reset password menggunakan mekanisme resmi Supabase Auth.
- Akun Owner tidak boleh dibuat bebas melalui registrasi publik.
- Pembuatan akun Cashier hanya dilakukan Owner atau proses administrasi yang diotorisasi.

## 14.2 Authorization

- Menggunakan Row Level Security (RLS).
- Customer hanya dapat membaca pesanan miliknya.
- Customer tidak dapat mengubah status pesanan atau pembayaran.
- Cashier hanya dapat menjalankan operasi yang diizinkan.
- Owner memiliki akses administrasi.
- Role divalidasi di server/database.
- Jangan mempercayai nilai role dari frontend.

## 14.3 Perlindungan Pembayaran

- Jangan menyimpan data kartu atau kredensial perbankan.
- Jangan mengklaim pembayaran simulasi sebagai pembayaran sungguhan.
- Nominal pembayaran dihitung oleh backend.
- Customer tidak boleh mengubah nominal DP melalui request frontend.
- Verifikasi pembayaran memiliki identitas pengguna dan timestamp.
- Pembayaran tidak boleh diproses dua kali akibat klik berulang.
- Setiap pembayaran memiliki ID transaksi unik.

## 14.4 Perlindungan Data Pribadi

- Hanya mengumpulkan data yang diperlukan.
- Nomor telepon customer tidak boleh ditampilkan kepada pengguna lain.
- Referensi gambar Custom Cake menggunakan akses terbatas.
- Gunakan Supabase Storage dengan kebijakan akses sesuai.
- Jangan mencatat password atau token ke audit log.
- Sediakan mekanisme pembaruan profil.
- Data transaksi dipertahankan sesuai kebutuhan operasional dan ketentuan yang berlaku.

## 14.5 Keamanan Teknis

- Jangan memasukkan Supabase Service Role Key ke frontend.
- Gunakan environment variables untuk konfigurasi sensitif.
- Validasi seluruh input di backend.
- Batasi ukuran dan jenis file.
- Sanitasi input untuk mencegah XSS.
- Gunakan query parameterized untuk mencegah SQL injection.
- Terapkan rate limiting pada login dan endpoint sensitif.
- Gunakan HTTPS pada deployment.
- Terapkan transaksi database untuk operasi stok, pembayaran, dan kapasitas produksi.

---

# 15. Edge Cases dan Penanganannya

| No. | Skenario | Penanganan |
|---|---|---|
| 1 | Stok Ready Stock hanya tersisa 2, customer memesan 5 | Tolak Ready Stock dan tawarkan Pre-order jika tersedia |
| 2 | Stok masih ada, customer memilih Pre-order | Izinkan Pre-order tanpa bergantung pada stok fisik |
| 3 | Pre-order melebihi kapasitas produksi | Tolak atau minta customer memilih tanggal lain |
| 4 | Dua customer memesan stok terakhir bersamaan | Gunakan transaksi database dan locking |
| 5 | Dua customer memilih slot produksi terakhir bersamaan | Gunakan reservasi kapasitas secara atomik |
| 6 | Customer tidak membayar DP | Lepaskan reservasi setelah batas waktu |
| 7 | Customer membayar setelah reservasi kedaluwarsa | Jangan otomatis mengonfirmasi; lakukan pemeriksaan |
| 8 | Customer menekan tombol pembayaran berulang | Gunakan idempotency key atau referensi transaksi unik |
| 9 | Customer mengubah harga melalui Developer Tools | Hitung ulang harga di backend |
| 10 | Owner menonaktifkan produk yang sudah dipesan | Pertahankan snapshot transaksi |
| 11 | Customer mengajukan Custom Cake tanpa gambar | Izinkan deskripsi teks dan minta detail tambahan jika diperlukan |
| 12 | Owner menolak Custom Cake | Tampilkan alasan penolakan |
| 13 | Harga Custom Cake berubah setelah disetujui | Simpan versi penawaran dan persetujuan customer |
| 14 | Customer membatalkan pesanan setelah produksi dimulai | Terapkan kebijakan pembatalan toko |
| 15 | Customer mengambil pesanan tanpa melunasi | Jangan tandai selesai |
| 16 | Cashier salah mengonfirmasi pembayaran | Catat audit log dan sediakan koreksi oleh Owner |
| 17 | Customer membuka pesanan orang lain | Terapkan RLS berdasarkan customer_id |
| 18 | File gambar terlalu besar atau berbahaya | Validasi MIME type, ukuran, dan akses file |
| 19 | Owner dan Cashier mengubah status bersamaan | Validasi transisi status di database |
| 20 | Produk tidak aktif masih ada di keranjang | Validasi ulang saat checkout |

---

# 16. Kebutuhan Non-Fungsional

## 16.1 Responsivitas

Website dapat digunakan pada:

- Desktop.
- Laptop.
- Tablet.
- Smartphone.

## 16.2 Performa

- Katalog menggunakan pagination atau pemuatan bertahap jika diperlukan.
- Gambar produk harus dioptimalkan.
- Query database harus efisien.
- Transaksi penting harus divalidasi di backend.

## 16.3 Reliabilitas

- Pesanan tidak boleh tercatat ganda.
- Stok tidak boleh negatif.
- Kapasitas produksi tidak boleh terlampaui.
- Status pembayaran harus konsisten dengan data transaksi.
- Kegagalan proses tidak boleh meninggalkan reservasi yang tidak jelas.

## 16.4 Usability

- Alur pemesanan mudah dipahami.
- Informasi harga dan DP terlihat sebelum checkout.
- Pesan kesalahan menjelaskan penyebab dan tindakan yang dapat dilakukan.
- Status pesanan mudah dipahami customer.

---

# 17. Teknologi yang Digunakan

| Bagian | Teknologi |
|---|---|
| Frontend | React.js |
| Bahasa Frontend | TypeScript |
| Styling | Tailwind CSS |
| Backend | Node.js + Express.js + TypeScript |
| Database | Supabase PostgreSQL |
| Authentication | Supabase Auth |
| File Storage | Supabase Storage |
| Version Control | Git dan GitHub |
| UI/UX Design | Figma |

Catatan:

Supabase menangani Authentication, Database, dan Storage. Express.js digunakan untuk business logic yang memerlukan validasi server-side khusus.

Operasi kritis seperti reservasi stok dan kapasitas produksi sebaiknya menggunakan database function/RPC dengan transaksi PostgreSQL.

---

# 18. Acceptance Criteria

## Authentication

- Customer dapat registrasi dan login.
- Owner dan Cashier dapat login dengan akun yang telah dibuat.
- Pengguna tidak dapat mengakses halaman yang tidak sesuai role.

## Katalog

- Customer dapat melihat produk aktif.
- Customer dapat melihat harga dan stok.
- Produk nonaktif tidak dapat dipesan.

## Ready Stock

- Customer dapat memesan jika stok mencukupi.
- Sistem menolak pesanan jika stok tidak mencukupi.
- Sistem tidak mengizinkan stok negatif.

## Pre-order

- Customer dapat memilih Pre-order meskipun stok Ready Stock tersedia.
- Customer dapat memesan jumlah lebih banyak dari stok Ready Stock.
- Sistem menolak pesanan jika kapasitas produksi tidak mencukupi.
- Customer hanya dapat melakukan Pre-order untuk produk yang mengaktifkan fitur tersebut.

## Custom Cake

- Customer dapat mengirim permintaan Custom Cake.
- Owner dapat menyetujui, menolak, atau meminta revisi.
- Harga harus disetujui sebelum pembayaran DP.
- Pesanan tidak dapat diproduksi sebelum persyaratan terpenuhi.

## Pembayaran

- Sistem menghitung DP sebesar 50%.
- Sistem menghitung sisa pembayaran dengan benar.
- Pembayaran simulasi dapat dicatat.
- Pembayaran tunai harus dikonfirmasi Cashier.
- Pesanan tidak dapat selesai sebelum pelunasan.

## Tracking

- Customer dapat melihat status pesanan miliknya.
- Perubahan status dicatat dalam riwayat.
- Customer tidak dapat melihat pesanan pengguna lain.

---

# 19. Risiko Produk dan Mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Owner tidak memperbarui stok | Informasi tidak akurat | Sediakan pengelolaan stok yang mudah |
| Kapasitas produksi tidak realistis | Keterlambatan pesanan | Atur kapasitas berdasarkan kemampuan toko |
| Customer tidak memahami Pre-order | Kesalahan ekspektasi | Berikan penjelasan dan estimasi waktu |
| Pembayaran simulasi dianggap transaksi asli | Kesalahpahaman | Beri label simulasi secara jelas |
| Pembatalan tidak konsisten | Konflik dengan customer | Tetapkan kebijakan pembatalan |
| Akses data tidak aman | Kebocoran data | Terapkan RLS dan validasi backend |
| Data pesanan tidak konsisten | Kesalahan operasional | Gunakan transaksi database dan audit log |

---

# 20. Hal yang Masih Perlu Diputuskan

| No. | Pertanyaan | Rekomendasi Awal |
|---|---|---|
| 1 | Berapa lama batas waktu pembayaran DP? | 30 menit untuk simulasi |
| 2 | Apakah DP dapat dikembalikan? | Tentukan kebijakan toko |
| 3 | Berapa hari minimal Pre-order? | Owner menentukan berdasarkan produk |
| 4 | Apakah ada batas maksimal jumlah Pre-order? | Mengikuti kapasitas produksi |
| 5 | Apakah satu pesanan dapat berisi Ready Stock dan Pre-order? | Izinkan jika satu jadwal pengambilan dapat dipenuhi; jika tidak, pisahkan pesanan |
| 6 | Apakah customer dapat mengubah pesanan setelah DP? | Perubahan melalui persetujuan Owner/Cashier |
| 7 | Apakah harga Pre-order sama dengan Ready Stock? | Gunakan harga katalog kecuali ada harga khusus |
| 8 | Bagaimana jika customer terlambat mengambil pesanan? | Tentukan toleransi dan kebijakan penyimpanan |
| 9 | Apakah Cashier boleh menyetujui Custom Cake? | Hanya Owner |
| 10 | Apakah customer dapat memesan tanpa login? | Wajib login untuk menjaga riwayat dan kepemilikan pesanan |

Keputusan di atas harus disepakati sebelum implementasi fitur terkait. Rekomendasi dapat digunakan sebagai default untuk proyek latihan.

---

# 21. Rencana Pengembangan

## Tahap 1 – Fondasi Sistem

- Membuat project React dan Express.
- Menghubungkan Supabase.
- Membuat struktur database.
- Mengatur Authentication.
- Mengimplementasikan Role Management.
- Mengatur RLS.

## Tahap 2 – Katalog Produk

- Homepage.
- Katalog.
- Detail produk.
- Manajemen kategori.
- Manajemen produk.
- Manajemen stok.

## Tahap 3 – Booking

- Form pemesanan.
- Ready Stock.
- Pre-order.
- Validasi kapasitas produksi.
- Form Custom Cake.
- Ringkasan pesanan.
- Nomor pesanan.

## Tahap 4 – Pembayaran

- Perhitungan DP.
- Simulasi transfer.
- Simulasi Virtual Account.
- Konfirmasi tunai.
- Pelunasan.

## Tahap 5 – Operasional

- Dashboard Cashier.
- Dashboard Owner.
- Pengelolaan pesanan.
- Update status.
- Tracking pesanan.
- Riwayat pesanan.

## Tahap 6 – Pengujian

- Pengujian Authentication.
- Pengujian Role Access.
- Pengujian Ready Stock.
- Pengujian Pre-order.
- Pengujian Custom Cake.
- Pengujian Pembayaran.
- Pengujian Status Pesanan.
- Pengujian keamanan RLS.
- Pengujian responsivitas.

---

# 22. Kesimpulan Produk

Booking Cake merupakan website pemesanan kue yang berfokus pada kemudahan customer dalam memesan produk dan membantu toko mengelola pesanan secara terpusat.

Tiga jenis pemesanan menjadi bagian utama:

1. **Ready Stock:** Pemesanan menggunakan stok fisik yang tersedia.
2. **Pre-order:** Pemesanan produk katalog untuk tanggal pengambilan tertentu, tanpa bergantung pada stok Ready Stock.
3. **Custom Cake:** Pemesanan kue dengan spesifikasi di luar katalog yang memerlukan persetujuan dan penawaran harga dari toko.

Sistem menggunakan pembayaran DP sebesar 50%, dengan simulasi pembayaran bank/VA dan konfirmasi tunai oleh Cashier.

Fokus utama MVP adalah membangun alur pemesanan yang konsisten, pengelolaan stok dan kapasitas produksi yang aman, pembayaran yang tercatat dengan benar, serta pelacakan status pesanan.

---

# 23. UI/UX Design Direction

## 23.1 Design Concept

**Modern Luxury Patisserie**

Booking Cake menggunakan konsep desain modern luxury yang menggabungkan kesan premium, elegan, minimalis, dan hangat.

Desain tidak menggunakan kemewahan yang berlebihan. Fokus utamanya adalah tampilan yang bersih, penggunaan warna yang terkontrol, tipografi yang elegan, serta foto produk sebagai elemen visual utama.

Tujuan desain:

- Membangun identitas brand bakery yang premium.
- Memberikan pengalaman pemesanan yang nyaman.
- Menampilkan produk secara menarik dan profesional.
- Menjaga konsistensi tampilan antara halaman Customer dan dashboard internal.

## 23.2 Design Character

Karakter visual yang ingin dibangun:

- Premium.
- Elegant.
- Clean.
- Warm.
- Minimalist.
- Sophisticated.

Hindari tampilan yang terlalu ramai, penggunaan warna mencolok, dekorasi berlebihan, dan efek visual yang mengganggu fokus pengguna.

## 23.3 Color Palette

Palet warna utama Booking Cake menggunakan kombinasi Ivory, Deep Mocha, dan Champagne Gold.

| Peran Warna | Nama | HEX | Penggunaan |
|---|---|---|---|
| Primary Background | Ivory | `#F5F1E9` | Background utama |
| Surface | White | `#FFFFFF` | Card, modal, dan area konten |
| Primary | Deep Mocha | `#604632` | Tombol utama dan elemen brand |
| Accent | Champagne Gold | `#B99A70` | Aksen visual dan dekorasi |
| Primary Text | Espresso | `#30251F` | Heading dan teks utama |
| Secondary Text | Warm Gray | `#887D73` | Deskripsi dan teks sekunder |
| Secondary Background | Soft Beige | `#E8DED0` | Background alternatif dan border |

### Warna Status

Warna status menggunakan warna semantik agar mudah dibedakan.

| Status | Warna | HEX |
|---|---|---|
| Success | Green | `#387A59` |
| Warning | Orange | `#C58B3C` |
| Error | Red | `#C05252` |
| Informational | Blue | `#527A9B` |

Warna status tidak perlu mengikuti warna brand. Fungsinya adalah membantu pengguna memahami kondisi sistem dengan cepat.

### Proporsi Penggunaan Warna

Panduan proporsi awal:

- 55% Ivory.
- 25% White.
- 12% Deep Mocha.
- 8% Champagne Gold.

Proporsi dapat berubah sesuai kebutuhan halaman. Warna Gold digunakan sebagai aksen, bukan warna utama untuk seluruh elemen interaktif.

### Aturan Penggunaan Warna

- Deep Mocha digunakan untuk tombol utama dan elemen navigasi aktif.
- Ivory menjadi warna dasar halaman.
- White digunakan untuk permukaan card dan form.
- Champagne Gold digunakan secara terbatas untuk aksen.
- Espresso digunakan untuk teks utama.
- Warm Gray digunakan untuk teks sekunder.
- Pastikan kontras teks dan background tetap mudah dibaca.
- Hindari menggunakan Champagne Gold untuk teks kecil pada background Ivory atau White karena kontrasnya terbatas.

## 23.4 Typography

Arah tipografi menggunakan font modern yang mudah dibaca dengan karakter elegan.

Rekomendasi:

- **Plus Jakarta Sans:** pilihan utama untuk tampilan modern, bersih, dan konsisten.
- **Inter:** alternatif untuk teks dan dashboard yang berorientasi fungsional.
- **Poppins:** alternatif untuk heading yang lebih dekoratif.

Panduan:

- Gunakan maksimal dua keluarga font.
- Heading memiliki hierarki ukuran yang konsisten.
- Body text harus nyaman dibaca.
- Gunakan font weight secara terkontrol.
- Hindari penggunaan font dekoratif pada teks operasional dan form.

Font final ditentukan ketika proses Design System dimulai.

## 23.5 Layout dan Spacing

- Gunakan whitespace yang cukup.
- Hindari menumpuk terlalu banyak informasi dalam satu area.
- Gunakan grid yang konsisten untuk katalog produk.
- Gunakan alignment yang konsisten.
- Pisahkan area konten berdasarkan fungsi.
- Pastikan layout tetap nyaman digunakan pada layar kecil.

## 23.6 Bentuk Komponen

Panduan awal:

| Komponen | Rekomendasi |
|---|---|
| Button | Radius 8–12px |
| Input | Radius 8–12px |
| Card | Radius 12–16px |
| Modal | Radius 16px |
| Product Image | Konsisten menggunakan rasio gambar |
| Shadow | Halus dan tidak berlebihan |
| Border | Tipis menggunakan warna Soft Beige |

## 23.7 Komponen UI

Komponen yang perlu disiapkan dalam Design System:

- Navbar.
- Sidebar.
- Topbar.
- Product Card.
- Category Filter.
- Search Bar.
- Primary Button.
- Secondary Button.
- Input Field.
- Dropdown.
- Date Picker.
- Modal Dialog.
- Confirmation Dialog.
- Status Badge.
- Data Table.
- Pagination.
- Toast Notification.
- Empty State.
- Loading Skeleton.

Komponen harus memiliki kondisi normal, hover, focus, disabled, dan error jika relevan.

## 23.8 Customer Interface

Fokus desain:

- Foto produk menjadi fokus utama.
- Navigasi sederhana.
- Proses pemesanan mudah dipahami.
- Informasi stok dan harga jelas.
- Informasi DP dan pelunasan transparan.
- Tracking pesanan mudah dipahami.

Arahan layout:

- Navbar pada bagian atas.
- Hero section pada homepage.
- Katalog produk berbentuk grid.
- Filter kategori dan pencarian.
- Detail produk dengan area foto dan informasi pemesanan.
- Checkout dengan ringkasan pesanan yang jelas.

## 23.9 Cashier Dashboard

Fokus desain:

- Kecepatan operasional.
- Informasi pesanan mudah ditemukan.
- Status pembayaran terlihat jelas.
- Aksi perubahan status mudah digunakan.

Arahan layout:

- Sidebar navigasi.
- Topbar profil pengguna.
- Ringkasan pesanan.
- Tabel pesanan.
- Filter status dan tanggal.
- Detail pesanan dalam halaman atau drawer.

## 23.10 Owner Dashboard

Fokus desain:

- Monitoring operasional toko.
- Pengelolaan produk dan stok.
- Monitoring kapasitas produksi.
- Pengelolaan Cashier.
- Laporan penjualan.

Arahan layout:

- Sidebar navigasi.
- Topbar.
- Summary Cards.
- Grafik penjualan sederhana.
- Tabel pesanan terbaru.
- Panel aktivitas operasional.

## 23.11 Responsive Design

Website harus mendukung:

- Desktop.
- Laptop.
- Tablet.
- Smartphone.

Ketentuan:

- Navigasi desktop dapat menggunakan navbar atau sidebar sesuai role.
- Navigasi mobile harus sederhana dan mudah digunakan.
- Katalog produk menyesuaikan jumlah kolom berdasarkan lebar layar.
- Tabel dashboard harus memiliki strategi tampilan mobile yang sesuai.
- Form pemesanan harus nyaman digunakan dengan layar sentuh.
- Tidak boleh ada horizontal overflow yang mengganggu.

## 23.12 Design Consistency

- Seluruh halaman harus menggunakan color token yang sama.
- Komponen yang memiliki fungsi sama harus memiliki tampilan konsisten.
- Jarak antar elemen mengikuti sistem spacing.
- Ikon menggunakan satu gaya visual yang konsisten.
- Warna status harus memiliki arti yang sama di semua halaman.
- Perbedaan Customer, Cashier, dan Owner terletak pada struktur informasi dan hak akses, bukan pada identitas visual brand.

## 23.13 Design Reference

Arah visual dapat mengambil inspirasi dari website bakery dan patisserie premium modern.

Inspirasi digunakan untuk mempelajari:

- Komposisi layout.
- Penggunaan whitespace.
- Penempatan foto produk.
- Hierarki tipografi.
- Navigasi.
- Penggunaan warna dan aksen.

Desain akhir tetap harus memiliki identitas Booking Cake sendiri, bukan menyalin tampilan brand lain.

---

# 24. Riwayat Perubahan Dokumen

| Versi | Perubahan |
|---|---|
| 1.0 | Penyusunan kebutuhan produk, alur bisnis, fitur MVP, database, keamanan, dan edge cases |
| 1.1 | Penambahan UI/UX Design Direction dengan konsep Modern Luxury Patisserie dan color palette Ivory, Deep Mocha, serta Champagne Gold |

**Akhir Dokumen PRD Booking Cake – Versi 1.1**