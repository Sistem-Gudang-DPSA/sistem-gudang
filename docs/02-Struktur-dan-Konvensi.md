# Struktur dan Konvensi

## Ringkasan

Catatan ini memuat aturan struktur kode frontend yang tidak terlihat dari nama folder. Aturan kerja harian, seperti larangan memformat ulang berkas dan kewajiban memakai helper bersama, ada di `AGENTS.md`. Cara frontend memanggil backend ada di `01-Koneksi-ke-BE.md`.

## Routing dan Domain

- `src/app` hanya berisi route App Router. Isinya glue tipis, biasanya satu baris:

  ```tsx
  export { default } from "@/domains/ppic/components/Dokubah";
  ```

- Logika, UI, pemanggilan API, dan redirect ditulis di `src/domains/<domain>/components`.
- `src/test/integration/routes.test.ts` menjaga aturan glue ini dan memastikan setiap link menu punya halaman.

| Folder | Isi |
|---|---|
| `src/domains/auth` | Login, refresh, konteks user, dan konfigurasi menu (`nav.ts`) |
| `src/domains/inventory` | Layar Gudang, Gudang Barang Jadi, serta API barang, lokasi, dan transaksi |
| `src/domains/ppic` | Dokubah, SPK internal, penawaran harga, dan permintaan pembelian dari sisi PPIC |
| `src/domains/purchasing` | Purchase order, supplier, dan rekap pembelian |
| `src/domains/produksi` | Data barang dan lihat PO untuk divisi Produksi |
| `src/domains/keuangan` | Laporan untuk divisi Keuangan |
| `src/domains/superadmin` | Pengaturan user, role, dan log aktivitas |
| `src/domains/notification` | Notifikasi dan tujuannya |
| `src/shared` | Helper, komponen, dan hook yang dipakai lintas domain |

- Backend menyebut divisi Gudang dengan nama Inventory. Folder frontend mengikuti nama itu, tetapi route dan menu tetap `gudang`, yaitu `/dashboard/gudang`.
- Gudang Barang Jadi memakai layar dari `src/domains/inventory` lewat route-nya sendiri. Link di dalam layar harus memakai `gudangBasePath(pathname)` dari `src/domains/inventory/base-path.ts`. Tanpa helper ini, pengguna Gudang Barang Jadi terlempar ke `/dashboard/gudang`.
- Menu sidebar didefinisikan di `src/domains/auth/nav.ts`. Item dengan `hidden: true` tidak tampil di sidebar, tetapi tetap dijaga `canAccess`. Untuk menampilkannya lagi, hapus flag `hidden`.
- Menu baru harus memakai kode permission yang sudah ada di seed backend. `src/domains/auth/nav.test.ts` gagal jika ada permission menu yang tidak dimiliki role seed.

## Batas Input

- Helper input ada di `src/shared/lib/input.ts`:
  - `digitsOnly` membuang karakter selain angka, dan `INTEGER_INPUT` menampilkan keypad numerik di ponsel.
  - `decimalOnlyMax(value, n)` menerima desimal dengan maksimal `n` digit di belakang koma.
  - `PHYSICAL_QTY_INPUT` dipakai untuk jumlah fisik di stok opname.
  - `roundQty` hanya untuk tampilan dan perbandingan. Nilai yang dikirim ke API tidak dibulatkan.
- Batas angka maksimal tidak punya konstanta bersama. `MAX_QTY` di `src/domains/inventory/components/barang-masuk/useFormBarangMasuk.ts` bernilai 100.000, sedangkan `MAX_PHYSICAL_QTY` di `input.ts` bernilai 1.000.000. Saat batas berubah, cari setiap form yang memakainya.
- Input teks memakai `maxLength` sesuai batas di spec backend. Spec itu bisa dibaca di `<alamat backend>/openapi.json`.

## Format Kode

- Repo ini belum memakai Prettier. Tidak ada konfigurasi Prettier dan paket itu tidak ada di `package.json`. Gaya kutip antar berkas belum seragam.
- Rencananya Prettier dijalankan sekali di akhir, dengan satu konfigurasi, pada waktu ketika tidak banyak branch yang sedang mengubah berkas yang sama. Diff-nya menyentuh hampir semua berkas, jadi jangan dicampur dengan fitur atau perbaikan bug.
- Sampai itu terjadi, berkas yang sedang diubah tidak diformat ulang. Ini berlaku untuk kutip, pemecahan JSX, dan penghapusan komentar.

## Pengujian

- Test ditulis di samping kodenya, dalam berkas `*.test.ts` atau `*.test.tsx`. Aturan wajib test untuk layar baru ada di `AGENTS.md`.
- `src/test/fake-api.ts` mengganti `fetch` global. Rute ditulis seperti `"GET /api/v1/items"`, dan `api.calls("POST /api/v1/items")` mengembalikan panggilan yang tercatat, lengkap dengan body.
- Test integrasi di `src/test/integration` memeriksa route, menu, dan permission terhadap seed role.
