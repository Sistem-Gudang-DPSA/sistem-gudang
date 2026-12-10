# Koneksi ke Backend

## Ringkasan

Frontend ini adalah aplikasi Next.js yang hanya memanggil REST API dari repo `sistem-gudang-be`. Frontend tidak memiliki database dan tidak menyimpan aturan bisnis. Dokumen ini menjelaskan cara frontend terhubung ke backend, mulai dari variabel lingkungan, klien API, refresh sesi, unduhan file, sampai cara permission dari backend mengatur menu dan tombol.

Aturan bisnis, seperti status Dokubah, alur persetujuan, dan perhitungan stok, tidak ditulis di sini. Aturan itu ada di `../../sistem-gudang-be/docs/` dan di referensi API backend.

## Cara Kerja

### Alamat backend

- `NEXT_PUBLIC_API_BASE_URL` adalah alamat yang dipakai browser untuk memanggil API. Jika variabel tidak ada sama sekali, kode memakai `http://localhost:3001`.
- Jika nilainya string kosong, browser memanggil path `/api/...` pada origin frontend. Nilai kosong tidak jatuh ke bawaan, karena kode memakai operator `??` yang hanya menangkap `null` dan `undefined`.
- `next.config.ts` memasang `rewrites()` yang meneruskan `/api/:path*` ke `BACKEND_URL`. Nilai bawaannya `http://localhost:3001`. Dengan pola ini, perangkat di jaringan lokal yang membuka `dev:https` tetap bisa memanggil backend tanpa diblokir mixed content.
- Pilih salah satu pola sesuai kebutuhan. Untuk pengembangan biasa, kosongkan `NEXT_PUBLIC_API_BASE_URL` dan atur `BACKEND_URL`. Untuk mengakses backend langsung, isi `NEXT_PUBLIC_API_BASE_URL` dengan alamat backend. Pola kedua membuat browser memanggil backend lintas origin, jadi origin frontend harus diizinkan oleh CORS di backend.

### Klien API

Kode ada di `src/shared/lib/api-client.ts`. Komponen dan `api.ts` per domain memakai `apiClient` dengan method `get`, `post`, `put`, `patch`, `delete`, dan `upload`. Komponen tidak memanggil `fetch` langsung.

- Setiap request mengirim `credentials: "include"`, sehingga cookie refresh dari backend ikut terkirim.
- Access token disimpan di variabel modul lewat `setAccessToken`, tidak di `localStorage`. Token dikirim sebagai `Authorization: Bearer`.
- Setiap request menyertakan header `X-Requested-With: XMLHttpRequest` untuk perlindungan CSRF, dan header `X-Request-Id` acak. Header `X-Request-Id` yang diisi pemanggil menggantikan nilai acak.
- Backend membalas sukses dengan `{ success: true, message, data }`. Client hanya mengembalikan `data`.
- Backend membalas gagal dengan `{ success: false, message, errors?, requestId? }`. Client melempar `ApiError` dengan properti `status`, `errors`, `retryAfter`, dan `requestId`.
- `errors` berisi pesan per field untuk validasi. Impor Excel memakai bentuk `{ row, message }` per baris.
- `retryAfter` dibaca dari header `Retry-After` atau `RateLimit-Reset`, jadi pesan rate limit bisa menyebut waktu tunggu.
- Pesan `ApiError.message` langsung ditampilkan ke pengguna. Karena itu pesan error di backend harus bisa dibaca orang awam.

### Refresh sesi

Refresh dijalankan di `api-client.ts`, sedangkan fungsi `login`, `refreshSession`, dan `logout` ada di `src/domains/auth/api.ts`.

1. Saat request non-auth menerima 401, client memanggil `POST /api/v1/auth/refresh` sekali. Setelah refresh berhasil, request asli diulang dengan token baru. Jika refresh gagal, error asli dilempar ke pemanggil.
2. Request yang 401 dari `/api/v1/auth/*` tidak memicu refresh. Refresh dengan cookie yang sudah dicabut dianggap reuse oleh backend, dan backend lalu mencabut semua sesi pengguna.
3. Dalam satu tab, refresh hanya berjalan satu kali pada satu waktu lewat `refreshPromise`. Request lain yang menunggu memakai promise yang sama.
4. Antar tab, refresh dibungkus Web Lock `auth-refresh` lewat `navigator.locks`. Tab kedua menunggu dan memakai cookie yang sudah dirotasi tab pertama.
5. Saat aplikasi dimuat, `src/app/page.tsx` dan `src/app/dashboard/layout.tsx` memanggil `refreshSession()` lebih dulu. Halaman login langsung diarahkan ke dashboard jika sesi masih aktif. Dashboard yang gagal refresh diarahkan kembali ke halaman login.
6. `logout` memanggil `POST /api/v1/auth/logout`, lalu token di memori dihapus walaupun request gagal.

Cookie refresh diatur backend. Di produksi cookie itu memakai `SameSite=None`, sehingga backend memeriksa header `X-Requested-With` atau origin pada `/auth/refresh` dan `/auth/logout`.

### Unduhan file

- `downloadFile(path, fallbackName)` di `api-client.ts` mengambil file biner dari backend, misalnya hasil export Excel. Fungsi ini ikut mengirim token dan cookie, mencoba refresh sekali saat 401, lalu membaca nama file dari header `Content-Disposition`.
- File disimpan lewat `downloadBlob` di `src/shared/lib/download.ts`. Fungsi itu membuat object URL dan klik link sementara.
- Cetak PDF tidak lewat API. Halaman cetak dibuat di browser lewat `cetakHtml` di `src/shared/lib/print-html.ts`, lalu dicetak dengan dialog cetak browser.
- File yang dilayani backend, misalnya foto barang, dibuka lewat `fileUrl(path)` di `api-client.ts`. Path relatif diubah menjadi URL backend.

### Permission dari backend

Backend mengirim objek `user` saat login dan refresh. Objek itu berisi `permissions`, `isSuperadmin`, `roleName`, dan `domainCode`. Frontend tidak memiliki daftar role atau permission sendiri. Tipe ada di `src/domains/auth/types.ts`.

- `src/domains/auth/user-context.tsx` menyediakan `useAuthUser`, `useCan(permission)`, dan `useCanAny(...permissions)`. Superadmin lolos semua pengecekan.
- Tombol dan form memakai `useCan`. Contohnya ada di `src/domains/superadmin/components/Users.tsx`.
- Menu sidebar didefinisikan di `src/domains/auth/nav.ts`. Setiap item memakai `anyOf` berisi kode permission. `visibleNav(user)` menyaring menu sesuai permission dan divisi.
- Item dengan `hidden: true` tidak tampil di sidebar, tetapi tetap dijaga oleh `canAccess`.
- `canAccess(user, pathname)` dipakai sebagai guard di `src/app/dashboard/layout.tsx`. Jika hasilnya false, halaman akses ditolak yang tampil.
- Kode permission di frontend harus sama persis dengan kode di backend, dengan format `resource.action`. `src/domains/auth/nav.test.ts` dan `src/test/integration/permissions.test.ts` menjaga format itu dan memastikan setiap permission menu dimiliki minimal satu role seed.

Permission di frontend hanya mengatur tampilan. Backend tetap menolak request yang tidak berhak.

### Mock untuk kerja frontend

Untuk mengerjakan tampilan tanpa database, jalankan `bun run mock` di repo backend. Server mock berjalan di port 4001, atau sesuai `MOCK_PORT`. Server ini tidak memerlukan database, `.env`, atau migrasi.

Arahkan frontend ke mock dengan `NEXT_PUBLIC_API_BASE_URL=http://localhost:4001`, atau dengan `BACKEND_URL=http://localhost:4001` jika memakai proxy. Kredensial login mock dicetak saat server mulai dan bisa diganti lewat `MOCK_EMAIL` dan `MOCK_PASSWORD`.

Mock hanya memberi data contoh. Perilaku bisnis yang benar tetap ditentukan backend.

### Referensi API dan aturan bisnis

- Referensi API interaktif ada di `<alamat backend>/docs`. Spec OpenAPI mentah ada di `<alamat backend>/openapi.json`.
- Aturan bisnis ada di `../../sistem-gudang-be/docs/`, dimulai dari `01-Overview.md` dan `README.md`.
- Jika ada perbedaan antara tampilan frontend dan aturan bisnis, aturan di backend yang berlaku.

## Hal yang Perlu Diperhatikan

- Jangan memanggil `fetch` langsung dari komponen. Pakai `apiClient` agar header, refresh, dan format error tetap seragam.
- Jangan menyimpan access token di `localStorage`. Token hanya hidup di memori, dan sesi dipulihkan lewat `refreshSession()` setiap aplikasi dimuat.
- Saat mengirim `FormData`, jangan mengatur `Content-Type` secara manual. Browser harus menambahkan boundary sendiri. `apiClient.upload` sudah menangani ini.
- Nama field request dan response harus mengikuti spec backend, bukan istilah lama di UI. Tipe dan fungsi API tiap domain ada di `src/domains/<domain>/api.ts` dan `types.ts`.
- Ketika backend menambah atau mengubah endpoint, cek spec di `<alamat backend>/openapi.json` sebelum menulis pemanggilannya di frontend.
- `docs/openapi.json` adalah salinan spec backend. Test `src/test/integration/api-contract.test.ts` memastikan setiap panggilan `apiClient` ada di spec itu. Perbarui salinan dengan `bun run sync:openapi` saat backend berjalan. Endpoint backend yang belum dipakai frontend dicatat di `UNUSED_ALLOWLIST` di test tersebut.
- Permission yang dicek di UI harus sama dengan permission yang dicek endpoint. Jika tidak sama, tombol bisa tampil tetapi gagal dengan 403, atau sebaliknya tersembunyi padahal boleh dipakai.
- Permission baru di backend harus juga dicentang di seed role atau di Superadmin, supaya menu dan tombol yang memakainya bisa muncul.
- Akses halaman ditentukan dua lapis, yaitu `canAccess` di frontend dan permission di backend. Lapisan frontend hanya kenyamanan pengguna.

## Lokasi Kode

| Keperluan | Lokasi |
|---|---|
| Variabel lingkungan dan proxy `/api` | `next.config.ts`, bagian Environment di `README.md` |
| Klien HTTP, format error, refresh, dan unduhan | `src/shared/lib/api-client.ts` |
| Unduhan file dari blob | `src/shared/lib/download.ts` |
| Cetak HTML | `src/shared/lib/print-html.ts` |
| Login, refresh, logout, dan tujuan dashboard | `src/domains/auth/api.ts` |
| Tipe user dan permission | `src/domains/auth/types.ts` |
| Hook permission untuk UI | `src/domains/auth/user-context.tsx` |
| Menu sidebar dan guard halaman | `src/domains/auth/nav.ts`, `src/app/dashboard/layout.tsx` |
| API per domain | `src/domains/<domain>/api.ts` |
| Mock server | `scripts/mock-server.ts` di repo backend |
| Dokumen aturan bisnis | `../../sistem-gudang-be/docs/` |
