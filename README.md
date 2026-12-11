# Sistem Gudang (Frontend)

Aplikasi web untuk sistem manajemen gudang. Dibangun dengan Next.js 16, React 19, Tailwind CSS 4, dan shadcn/ui.

## Kebutuhan

- [Bun](https://bun.sh) atau Node.js 20+
- Backend [sistem-gudang-be](https://github.com/Sistem-Gudang-DPSA/sistem-gudang-be) yang sudah berjalan (atau `bun run mock` di repo backend)

## Instalasi

```bash
bun install
bun run dev
```

Buka [http://localhost:3000](http://localhost:3000).

## Environment

Buat `.env.local` bila perlu:

| Variabel | Keterangan |
| --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | URL backend. Kosongkan agar request lewat proxy `/api` Next.js |
| `BACKEND_URL` | Tujuan proxy `/api` (default `http://localhost:3001`) |

## Scripts

| Perintah | Keterangan |
| --- | --- |
| `bun run dev` | Jalankan server development |
| `bun run build` | Build production |
| `bun run start` | Jalankan hasil build |
| `bun run lint` | Cek lint (ESLint) |
| `bun run test` | Jalankan test (Vitest) |

## Struktur

```text
src/
├── app/          # routing Next.js (App Router)
├── domains/      # fitur per domain: auth, inventory, ppic, purchasing, dll.
├── components/   # komponen UI (shadcn)
└── shared/       # komponen dan utilitas bersama
```
