# Pengajuan Edit Barang Keluar

## Ringkasan

Barang keluar harus diajukan ke superadmin sebelum dapat diedit. Tombol **Ajukan Edit** ada di baris transaksi, termasuk transaksi berisi banyak barang, sejak pencatatan sampai sebelum `createdAt + 24 jam`. Batas dihitung dari waktu pencatatan, bukan tanggal transaksi yang diinput. Tombol hilang otomatis saat batas habis.

## Alur

1. Admin gudang dengan izin `outbound.update` menekan **Ajukan Edit**. Satu transaksi hanya dapat memiliki satu pengajuan.
2. Status menjadi **Menunggu persetujuan**. Superadmin membuka **Super Admin > Transaksi > Pengajuan Edit Barang Keluar** untuk menyetujui atau menolak.
3. Setelah disetujui, admin pengaju mendapatkan tombol **Edit**. Persetujuan masih dapat dipakai jika peninjauan melewati 24 jam, karena batas 24 jam berlaku saat pengajuan.
4. Form memuat semua barang dalam transaksi agar seluruh koreksi dapat disimpan sekaligus. Satu penyimpanan berhasil menghabiskan izin edit untuk seluruh transaksi.
5. Tombol Edit dan Ajukan Edit hilang setelah penyimpanan berhasil. **Riwayat Edit** menampilkan pengaju, peninjau, waktu dan nilai sebelum/sesudah perubahan.

Pengajuan yang ditolak tidak membuka form edit atau pengajuan baru. Gagal menyimpan, misalnya karena stok tidak cukup, tidak menghabiskan izin edit. Admin lain tidak dapat memakai persetujuan milik pengaju. Tampilan gudang memuat ulang status setiap 15 detik selama menunggu dan saat tab kembali aktif. Halaman superadmin juga memperbarui daftar setiap 15 detik.

## Halaman PPIC

Menu **PPIC → Transaksi → Pengajuan Edit Barang Keluar**
(`/dashboard/ppic/transaksi/pengajuan-edit-barang-keluar`) memakai daftar yang
sama dengan superadmin, tanpa tautan ke halaman riwayat superadmin. Menu tampil
untuk akun dengan `material-request.create`. API saat ini hanya mengizinkan
superadmin untuk melihat, menyetujui, dan menolak pengajuan, sehingga akun PPIC
mendapat pesan penolakan sampai backend membuka akses tersebut.

## Riwayat di superadmin

Menu **Super Admin > Laporan > Riwayat Edit Barang Keluar** memuat transaksi yang editnya sudah berhasil disimpan (`USED`), diurutkan berdasarkan waktu edit terbaru. Tabel menampilkan nomor transaksi, client/SPK, produk/proyek, admin gudang yang mengedit dan waktu edit dalam WIB. Halaman pengajuan dan halaman riwayat memiliki tautan satu sama lain.

Tombol **Lihat Perubahan** membuka rincian pengaju, superadmin yang meninjau dan waktu setiap aksi, serta tabel **Data / Sebelum / Sesudah**. Tabel rincian hanya menampilkan nilai yang berubah: tanggal, client, SPK, nama item/projek, tujuan/penerima, catatan, penggantian material, jumlah dan pengambil. Penambahan/penghapusan material juga terlihat. Material dicocokkan berdasarkan ID agar urutan baris yang berubah tidak menimbulkan riwayat palsu. Lokasi master barang saat ini tidak dianggap sebagai koreksi transaksi oleh gudang.

Persetujuan yang belum dipakai tetap berada di halaman pengajuan. Penyimpanan tanpa perubahan nilai ditampilkan dengan keterangan tersendiri; riwayat yang tidak memiliki snapshot juga diberi keterangan. Fitur riwayat memakai tabel dan endpoint yang sudah ada sehingga tidak memerlukan migrasi tambahan. Pembaca snapshot di API menangani objek JSON MySQL maupun teks JSON MariaDB, sehingga riwayat existing dapat langsung dibandingkan tanpa mengubah data tersimpan.

## Backend

Implementasi API berada di repo BE `../sistem-gudang-be` (branch `feat/outbound-edit-request`). Status, peninjauan dan snapshot disimpan di tabel `outbound_edit_requests`. Unique key `outbound_id` serta penguncian header transaksi melindungi pengajuan dan konsumsi persetujuan dari permintaan bersamaan. Perubahan stok, snapshot, audit log dan status `USED` ditulis dalam transaksi database yang sama.

| Method | Endpoint | Akses |
|---|---|---|
| POST | `/api/v1/outbound/:id/edit-request` | `outbound.update`, sebelum 24 jam |
| GET | `/api/v1/outbound/edit-requests` | Superadmin |
| POST | `/api/v1/outbound/:id/edit-request/approve` | Superadmin |
| POST | `/api/v1/outbound/:id/edit-request/reject` | Superadmin |
| PUT | `/api/v1/outbound/:id` | `outbound.update`, pengaju dengan status `APPROVED` |
| GET | `/api/v1/outbound/:id/edit-history` | `outbound.view` |

`GET /outbound` dan detail transaksi mengembalikan `editRequest`, bernilai `null` sebelum diajukan. Snapshot hanya dikirim dari endpoint riwayat agar daftar tetap ringan. Transaksi lama tidak mendapat persetujuan otomatis.

## Migrasi dan verifikasi

Migrasi baru: `../sistem-gudang-be/src/db/migrations/0038_outbound_edit_requests.sql` (`0037` sudah dipakai untuk `business_domains`). Deploy tabel bersama API sebelum frontend baru. SQL memakai satu `CREATE TABLE IF NOT EXISTS` yang mencakup seluruh foreign key dan index sehingga aman jika dijalankan kembali oleh migrator.

Jika tabel belum dibuat, daftar dan proses simpan barang keluar akan gagal dengan query ke `outbound_edit_requests`. Setelah tabel tersedia, percobaan simpan yang gagal dapat diulang; pembuatan transaksi, perubahan stok dan pencatatan idempotensi berada dalam transaksi database yang sama sehingga kegagalan tersebut tidak menyimpan transaksi sebagian. Verifikasi lokal mencakup pembacaan daftar, pembuatan dan pembacaan kembali transaksi, status pengajuan `PENDING → APPROVED → USED` dan pengulangan SQL. Seluruh data simulasi dibatalkan dengan rollback; jumlah transaksi existing tetap sama.

Tes frontend mencakup batas waktu tepat 24 jam, pengajuan, persetujuan saat tab kembali aktif, edit beberapa barang sekaligus, akses pengaju dan riwayat. Tes layanan API tanpa MySQL dijalankan dengan `npm test -- --config vitest.unit.config.ts` dari proyek API. Tes integrasi HTTP juga diperbarui untuk alur baru; akun database lokal saat ini tidak berizin membuat database pengujian terpisah sehingga tes tersebut belum dapat dijalankan.


## Barang keluar stok/internal

Tombol **Barang Keluar** membuka pilihan **Barang Keluar SPK** dan **Barang Keluar Stok / Internal**. Memilih salah satu menutup pilihan dan membuka form sesuai jenisnya. Panah di kiri atas kedua form kembali ke pilihan jenis transaksi tanpa menyimpan. Memilih jenis transaksi membuka form baru. Panah dinonaktifkan saat menyimpan. Pilihan dapat ditutup dengan tombol Tutup atau Escape. Tombol Barang Keluar hanya tampil untuk pengguna dengan permission `outbound.create`.

Formulir **Barang Keluar Stok / Internal** menerima **ID Stok / Internal** serta **Nama Item** sebagai input teks manual yang dimulai kosong. Mengubah ID tidak menghapus nama item yang sudah diketik. Formulir SPK tetap memakai pilihan client, SPK dan produk dari tracking. Bahan yang dikeluarkan tetap terhubung ke master barang agar jumlah stok dapat diperiksa dan dikurangi sesuai barangnya.

Transaksi stok/internal memakai `recipientType: INTERNAL`, ID manual disimpan pada field `spk` yang sudah ada, dan `clientName` ditetapkan server sebagai `Internal`. Tidak memerlukan migrasi tambahan. Preview dan cetak menampilkan ID stok/internal. Aturan pengajuan edit 24 jam, persetujuan superadmin, satu kali edit dan riwayat perubahan tetap berlaku. Form edit untuk transaksi internal juga memakai input ID manual. Transaksi internal tidak dihitung sebagai realisasi SPK, termasuk jika ID manual kebetulan sama dengan nomor SPK tracking.

Kolom **Dokubah** pada form Barang Keluar SPK dan stok/internal bersifat
opsional dan menerima angka desimal dengan koma, maksimal 3 angka desimal.
Jika diisi, jumlah harus lebih dari 0 dan maksimal 999999999. Input memakai
validasi karakter yang sama dengan Pengambilan; nilai yang tidak valid
menghalangi Preview dengan pesan singkat. Preview dan cetak menampilkan
koma desimal. Dokubah hanya digunakan pada preview dan cetak langsung
setelah simpan; field ini belum disimpan dalam payload API Barang Keluar.
