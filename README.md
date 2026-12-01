# Booking Cake

Aplikasi web pemesanan kue berbasis konsep **Modern Luxury Patisserie** yang membantu customer memesan kue secara online serta membantu toko mengelola pesanan, pembayaran, stok, dan kapasitas produksi secara terpusat.

## Fitur Utama

- **Autentikasi & Hak Akses Berbasis Role** (`Customer`, `Cashier`, `Owner`) menggunakan Supabase Auth dan Row Level Security (RLS).
- **Tiga Jenis Pemesanan:**
  - **Ready Stock** — pemesanan menggunakan stok fisik yang tersedia.
  - **Pre-order** — pemesanan produk katalog berdasarkan kapasitas produksi dan tanggal pengambilan.
  - **Custom Cake** — pengajuan desain khusus yang ditinjau dan diberi penawaran harga oleh Owner.
- **Pembayaran DP 50%** — simulasi transfer bank / Virtual Account serta konfirmasi pembayaran tunai oleh Cashier.
- **Pelacakan & Pengelolaan Pesanan** — pemisahan status pembayaran dan status pesanan, riwayat pesanan customer, serta audit log aktivitas Owner.

## Status Pengembangan Saat Ini

- [x] **Fondasi Backend & Auth** — Register, Login, Refresh Token, Logout, Forgot Password, Middleware JWT & Role Guard (`backend/`).
- [x] **Fondasi Frontend & Auth UI** — Token Strategy, Route Guard per Role, Layout Customer/Cashier/Owner, Halaman Login & Register (`frontend/`).
- [x] **Manajemen Kategori (Owner)** — CRUD kategori produk + pencatatan `audit_logs`.
- [ ] **Manajemen Produk, Varian & Stok** *(tahap berikutnya)*.
- [ ] **Katalog Produk, Booking, Pembayaran DP 50%, & Dashboard Operasional**.

## Teknologi yang Digunakan

| Bagian | Teknologi |
|---|---|
| Frontend | React.js, TypeScript, Tailwind CSS, Vite, React Router, Axios |
| Backend | Node.js, Express.js, TypeScript, Zod |
| Database, Auth & Storage | Supabase (PostgreSQL, Supabase Auth, Supabase Storage) |

## Struktur Project

```text
booking-cake/
├── backend/          # REST API (Express.js + TypeScript + Supabase)
│   ├── docs/         # PRD-Booking-Cake.md
│   └── src/          # config, controllers, middleware, routes, utils
└── frontend/         # Aplikasi Web (React + TypeScript + Tailwind CSS)
    └── src/          # api, assets, components, context, layouts, pages, routes, types
```

## Cara Menjalankan di Lokal

### 1. Backend

```bash
cd backend
npm install
```

Salin `backend/.env.example` menjadi `backend/.env`, lalu isi konfigurasi Supabase Anda:

```env
NODE_ENV=development
PORT=5000
FRONTEND_URL=http://localhost:5173

SUPABASE_URL=https://xxxxxxxx.supabase.co
SUPABASE_ANON_KEY=isi_anon_key
SUPABASE_SERVICE_ROLE_KEY=isi_service_role_key
```

Jalankan server backend:

```bash
npm run dev
```

### 2. Frontend

Buka terminal baru:

```bash
cd frontend
npm install
```

Buat file `frontend/.env` berisi:

```env
VITE_API_URL=http://localhost:5000/api
```

Jalankan server frontend:

```bash
npm run dev
```

Aplikasi dapat diakses di `http://localhost:5173`.

## Referensi Dokumen

- [PRD Booking Cake](backend/docs/PRD-Booking-Cake.md)
