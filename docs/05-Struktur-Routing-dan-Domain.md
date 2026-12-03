# Sistem Gudang — Struktur Routing dan Domain

## Ringkasan

Dokumen ini menjelaskan konvensi struktur folder yang dipakai di proyek ini,
yaitu pemisahan antara routing App Router di `src/app` dan logic fitur di
`src/domains`. Dokumen ini juga mencatat perbaikan branch `dev` yang masih
membawa folder `app/` lama di root, peninggalan sebelum proyek direstruktur
ke `src/`.

## Latar Belakang

Proyek ini awalnya dibuat dengan Next.js App Router langsung di `app/` root,
lalu direstruktur supaya route dan logic fitur terpisah rapi (lihat riwayat
commit "fix: restructure folder to more readable" di branch
`cal-lapbrgmskGdg`). Branch `dev` sempat menerima pekerjaan baru di folder
`app/` lama secara paralel sebelum restrukturisasi itu di-merge, sehingga
setelah merge, `dev` punya dua App Router sekaligus: `app/` di root dan
`src/app/`. Next.js tidak mendukung dua App Router aktif bersamaan di satu
proyek, jadi ini berpotensi membuat build gagal atau routing ambigu.

## Keputusan

| Keputusan | Alasan |
|---|---|
| Satu-satunya App Router yang dipakai adalah `src/app`. | Konsisten dengan `AGENTS.md` dan menghindari konflik routing dengan Next.js. |
| Route di `src/app` hanya berisi glue tipis, biasanya `export { default } from "@/domains/<domain>/components/<Nama>"`. | Memisahkan definisi URL dari logic fitur, supaya logic bisa dites dan dipakai ulang tanpa terikat pada satu route. |
| Logic dan UI fitur ditulis di `src/domains/<domain>/components`. | Satu tempat jelas untuk mencari kode sebuah fitur, terlepas dari path URL-nya. |
| Isi `app/` root yang sudah ada padanannya persis di `src/` dihapus langsung, tanpa migrasi ulang. | Filenya identik byte demi byte, jadi menyalinnya lagi hanya menambah risiko drift. |
| Isi `app/` root yang belum punya padanan dimigrasikan dulu ke `src/domains` sebelum folder `app/` dihapus. | Menghapus tanpa memindah akan menghilangkan pekerjaan yang belum sempat direstruktur. |

## Perubahan

### Pola route glue

Contoh nyata yang sudah ada di repo, di `src/app/dashboard/ppic/transaksi/dokubah/page.tsx`:

```tsx
export { default } from "@/domains/ppic/components/Dokubah";
```

Komponen sesungguhnya ada di `src/domains/ppic/components/Dokubah.tsx`. Pola
ini yang diikuti setiap kali menambah route baru: buat komponennya di
`src/domains/<domain>/components`, lalu re-export dari file route di
`src/app`.

### Migrasi `app/dashboard/ppic/laporan/rekap-dokubah`

Satu-satunya file di `app/` root yang punya isi asli dan belum ada di
`src/` adalah halaman laporan Rekap Dokubah PPIC. File ini dipindah dengan:

- Logic dan UI (287 baris) dipindah ke
  `src/domains/ppic/components/RekapDokubah.tsx` tanpa perubahan perilaku.
- Route barunya di `src/app/dashboard/ppic/laporan/rekap-dokubah/page.tsx`
  hanya berisi re-export ke komponen tersebut.

### Migrasi `app/dashboard/ppic/master/penawaran-harga`

Halaman Penawaran Harga PPIC (103 baris, daftar permintaan) dan halaman
detailnya di `detail-permintaan` (139 baris) sempat tidak dicek sebelum
`app/` dihapus di iterasi pertama pembersihan folder, sehingga hilang dari
`dev` walau masih dilink dari menu navigasi di
`src/app/dashboard/layout.tsx`. Keduanya dipindah ke:

- `src/domains/ppic/components/PenawaranHarga.tsx`
- `src/domains/ppic/components/PenawaranHargaDetailPermintaan.tsx`

dengan route glue tipis masing-masing di
`src/app/dashboard/ppic/master/penawaran-harga/page.tsx` dan
`src/app/dashboard/ppic/master/penawaran-harga/detail-permintaan/page.tsx`.

### Penghapusan `app/` root

Sisa file lain di `app/` root dihapus setelah setiap pasangan file
dibandingkan isinya (bukan cuma jumlah baris), dan masuk salah satu dari
kategori berikut:

- File placeholder kosong (0 byte), belum ada isinya di kedua sisi.
- File dengan isi identik dengan versi yang sudah ada di `src/app` atau
  `src/domains` (misalnya `app/favicon.ico` dan `app/globals.css` sama
  persis dengan `src/app/favicon.ico` dan `src/app/globals.css`).
- File yang isinya sudah dievolusikan di `src/domains` menjadi versi
  tersambung API asli, menggantikan versi mock lama di `app/` (misalnya
  `DataBarang.tsx`, `DataSupplier.tsx`, `Users.tsx`). Ini bukan kehilangan
  fitur, karena versi baru punya lebih banyak handler dan integrasi API
  dibanding versi lama, sesuai commit history "feat: connect X to backend
  api" di branch `cal-lapbrgmskGdg`.

## Status dan Langkah Berikutnya

Branch `dev` sekarang hanya punya satu App Router di `src/app`, sudah
diverifikasi lolos `next build`, `eslint`, dan `vitest run`, termasuk
setelah migrasi susulan halaman Penawaran Harga. Beberapa error lint yang
tersisa (`react-hooks/set-state-in-effect` di `DataSupplier.tsx` dan
`Users.tsx`) sudah ada sebelum perubahan ini dan tidak berkaitan dengan
restrukturisasi folder, jadi belum diperbaiki di sini.

## Folder Gudang Digabung ke Inventory

Divisi Gudang di sisi backend bernama domain Inventory, dan role-nya Koor
Inventory dan Staf Inventory. Di FE sebelumnya ada dua folder untuk hal yang
sama: `src/domains/inventory` hanya berisi API dan tipe barang dan lokasi,
sedangkan `src/domains/gudang` berisi layar divisi dan API transaksinya.
Keduanya digabung ke `src/domains/inventory`: komponen layar ada di
`components`, `api.ts` dan `types.ts` memuat barang, lokasi, barang masuk,
barang keluar, stock opname, dan permintaan material, dan `date.ts` serta
`quota.ts` ikut pindah beserta test-nya.

Route dan menu tetap bernama `gudang`. URL `/dashboard/gudang`, folder
`src/app/dashboard/gudang`, kunci divisi `gudang` di `nav.ts`, dan tulisan
Gudang di layar tidak berubah. Dokumen lama yang menyebut
`src/domains/gudang` sudah disesuaikan ke `src/domains/inventory`.

## Gudang Barang Jadi Memakai Layar Gudang

Divisi Gudang Barang Jadi (`/dashboard/gudang-barang-jadi`) memakai ulang
layar Gudang dari `src/domains/inventory`. File `page.tsx` di
`src/app/dashboard/gudang-barang-jadi` hanya me-re-export komponen yang sama,
termasuk `laporan/dokubah/detail-dokubah/[id]` dan
`transaksi/stock-opname/tambah`. Link di dalam layar mengikuti divisi yang
sedang dibuka lewat `gudangBasePath(pathname)` (`src/domains/inventory/base-path.ts`),
jadi pengguna GBJ tidak dilempar ke `/dashboard/gudang`. Kartu Stok belum
punya route GBJ, sehingga link di `KartuStok` dan `DetailKartuStok` tetap
menuju `/dashboard/gudang`.

## Menu Dashboard

Menu **Dashboard** di sidebar (sebelumnya "Overview") mengikuti divisi role
lewat `dashboardPathFor` (`src/domains/auth/api.ts`): pengguna non-superadmin
menuju `/dashboard/<divisi>` tempat dashboard divisinya tampil, sedangkan
superadmin menuju `/dashboard/superadmin`. Untuk akun tanpa divisi, menu ini
jatuh ke `/dashboard` yang menampilkan ringkasan akses.

## Divisi Manajemen

Sidebar menyediakan bagian **Manajemen** berwarna magenta (fuchsia) yang
dapat dibuka-tutup seperti divisi lain. Bagian ini tampil untuk Superadmin dan akun dengan
`domainCode: manajemen`. Saat ini isinya kosong, tanpa menu atau link halaman;
bagian ini hanya tampilan awal dan belum menambahkan role, route, atau
permission backend.

## Fitur yang disembunyikan

Entri `NAV_DIVISIONS` dan item menu punya penanda `hidden: true`. Entri
tersebut tidak tampil di sidebar (`visibleNav`) tetapi tetap dipakai
`canAccess`, sehingga URL-nya masih dijaga permission dan bukan terbuka bebas.
Saat ini yang disembunyikan (#6):

- Divisi **Gudang Barang Jadi**.
- Gudang: **Checklist Dokubah**, **Rekap Dokubah**, **Realisasi SPK**.
- PPIC: **Penawaran Harga**, **Dokubah**, **SPK Internal & Mutasi Stok**,
  **Approval**.
- Purchasing: **Penawaran Harga / SPH**, **Retur ke Supplier**, **Rekap Stock
  Opname**.
- Keuangan: **Rekap Stok Opname**.

Untuk menampilkan kembali, hapus `hidden: true` pada entri terkait.

## Menu Keuangan

Divisi **Keuangan** tampil untuk pengguna domain `keuangan` dengan permission
`report.view`, serta superadmin. Menu laporannya adalah **Data Barang**
(`/dashboard/keuangan/laporan/data-barang`) dan **Realisasi SPK**
(`/dashboard/keuangan/laporan/realisasi-spk`). Kedua halaman dijaga dengan
permission `report.view` dan domain pengguna; akun PPIC dan Purchasing yang
memiliki `report.view` tetap tidak mendapat akses Keuangan.

Untuk akun tanpa `domainCode`, navigasi mengikuti permission saja sehingga
`report.view` juga menampilkan Keuangan.

## Menu Produksi

Divisi **Produksi** tampil untuk pengguna domain `produksi` dengan permission
`item.view` atau `purchase-order.view`, serta superadmin. Menu yang tersedia:

- **Master → Data Barang** (`/dashboard/produksi/master/data-barang`),
  membutuhkan `item.view` dan hanya menampilkan data, pencarian, filter, serta
  ekspor. Tidak ada aksi tambah, edit, hapus, pengaturan supplier, atau unggah foto.
- **Transaksi → PO Barang** (`/dashboard/produksi/transaksi/po-barang`),
  membutuhkan `purchase-order.view`. Daftar dan detail memakai komponen
  Purchasing dalam mode hanya lihat; pencarian, filter, ekspor, dan cetak
  tetap tersedia. Link detail dan kembali tetap berada di divisi Produksi.
  Aksi edit, pembuatan PO, dan link permintaan Purchasing tidak ditampilkan,
  termasuk saat superadmin membuka layar Produksi.
- **Permintaan Barang** sementara disembunyikan dari menu Produksi, termasuk
  untuk superadmin, melalui `PERMINTAAN_BARANG_ENABLED = false` di
  `src/domains/produksi/features.ts`. URL
  `/dashboard/produksi/transaksi/permintaan-barang` dialihkan ke dashboard
  Produksi tanpa merender halaman, tombol pengajuan, atau memuat data permintaan.
  Implementasi form SPK/Stok-Internal, detail, checklist, dan cetak tetap disimpan.
  Pengaktifan kembali memakai penanda yang sama; checkbox dan Print pada daftar
  memiliki penanda terpisah `PERMINTAAN_BARANG_PRINT_ENABLED`.

Halaman awal Produksi membuka Data Barang jika diizinkan, atau PO Barang jika
pengguna hanya memiliki izin baca PO. Halaman awal tidak mengarahkan pengguna
ke Permintaan Barang selama fitur disembunyikan. Laporan Realisasi SPK tidak
tersedia dalam menu atau akses pengguna Produksi. Akses tetap dijaga sesuai
domain dan permission pengguna. Untuk akun tanpa `domainCode`, navigasi
mengikuti permission barang atau PO.

## Laporan Masalah Superadmin

Halaman `/dashboard/superadmin/laporan-masalah` membuka filter Status pada
**Semua** setiap kali halaman dimasuki. Permintaan `GET /api/v1/bug-reports`
tidak mengirim parameter `status` pada pilihan Semua. Pengguna dapat memilih
**Baru**, **Diproses**, atau **Selesai** untuk memfilter daftar; mengganti filter
mengembalikan paginasi ke halaman pertama.

## Akses Daftar Proyek

Menu dan halaman `/dashboard/daftar-proyek` tersedia untuk semua role yang
sudah login, termasuk role kustom dan akun tanpa permission tambahan.
Sumber datanya `GET /api/v1/tracking/spk`, yang dapat dibaca semua akun
terautentikasi tanpa `dokubah.view`. Ini hanya akses daftar proyek;
permission halaman Dokubah dan endpoint detail SPK tetap berlaku.

## Urutan master Purchasing

Sidebar Purchasing menampilkan **Data Supplier** sebelum **Data Barang**
pada grup Master. Masing-masing menu mengikuti permission `supplier.view`
dan `item.view`.
