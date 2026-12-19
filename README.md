# Sistem Informasi Pensiun PT ABC

Aplikasi web Sistem Informasi Manajemen Pensiun sebagai subsistem dari Sistem Informasi Penggajian PT ABC. Dibangun menggunakan **Next.js (App Router)**, **TypeScript**, **Prisma ORM**, dan **PostgreSQL** untuk mengelola data kepegawaian terkait pensiun secara terstruktur dan terintegrasi.

## ✨ Fitur Utama

- **Autentikasi Pengguna**: Login dan logout berbasis sesi/route handler (`app/api/auth/`).
- **Dashboard Ringkasan**: Menampilkan metrik dan ringkasan data pensiun pegawai (`app/(main)/dashboard`).
- **Manajemen Dana Pensiun**: Pengelolaan dan perhitungan dana pensiun pegawai (`app/(main)/dana-pensiun`).
- **Setoran Iuran**: Pencatatan dan API pengelolaan setoran iuran pensiun (`app/api/setoran-iuran`).
- **Potongan & Subsidi**: Pengelolaan komponen potongan serta subsidi pensiun (`app/(main)/potongan-subsidi`).
- **Sisa Masa Kerja**: Pemantauan dan perhitungan sisa masa kerja pegawai (`app/(main)/sisa-masa-kerja`).
- **Pembayaran Pensiun**: Pengelolaan transaksi pembayaran pensiun berdasarkan nomor bayar (`[noBayar]`) lengkap dengan dukungan cetak laporan (`app/(main)/pembayaran-pensiun`).
- **Pemeriksaan Koneksi Database**: Endpoint utilitas `/api/db-check` untuk memverifikasi status koneksi database.

## 🛠️ Teknologi yang Digunakan

- **Framework**: Next.js (App Router)
- **Bahasa**: TypeScript
- **ORM & Database**: Prisma ORM & PostgreSQL
- **Styling**: CSS / Global Styles (`app/globals.css`)
- **Linting**: ESLint

## 🗄️ Model Database (Prisma)

Skema database (`prisma/schema.prisma`) mencakup entitas utama berikut:
- **Master Data**: `User`, `Pegawai`, `Divisi`, `Golongan`, `Bank`
- **Transaksi & Perhitungan**: `DanaPensiun`, `SetoranIuran`, `PotonganSubsidi`, `SisaMasaKerja`, `PembayaranPensiun`

## 📂 Struktur Proyek

```text
├── app/
│   ├── (main)/                 # Halaman utama aplikasi (layout & shell)
│   │   ├── components/         # Komponen UI reusable (app-shell, print-button)
│   │   ├── dashboard/          # Halaman dashboard
│   │   ├── dana-pensiun/       # Halaman dana pensiun
│   │   ├── pembayaran-pensiun/ # Halaman pembayaran pensiun
│   │   ├── potongan-subsidi/   # Halaman potongan & subsidi
│   │   └── sisa-masa-kerja/    # Halaman sisa masa kerja
│   ├── api/                    # Route handlers (REST API)
│   │   ├── auth/               # Login & logout
│   │   ├── dana-pensiun/
│   │   ├── dashboard/
│   │   ├── db-check/
│   │   ├── pembayaran-pensiun/
│   │   ├── potongan-subsidi/
│   │   ├── setoran-iuran/
│   │   └── sisa-masa-kerja/
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx                # Halaman awal / login
├── prisma/
│   ├── migrations/             # Riwayat migrasi database
│   └── schema.prisma           # Skema database Prisma
├── public/                     # Aset statis
├── src/
│   ├── generated/prisma/       # Client & model hasil generate Prisma
│   └── lib/                    # Utilitas (auth, prisma client, perhitungan pensiun)
├── next.config.ts
├── package.json
└── tsconfig.json
```

## 🚀 Cara Menjalankan Secara Lokal

1. **Clone repository**
   ```bash
   git clone [https://github.com/ridhozendy/sistem-pensiun-pt-abc.git](https://github.com/ridhozendy/sistem-pensiun-pt-abc.git)
   cd sistem-pensiun-pt-abc
   ```

2. **Install dependensi**
   ```bash
   npm install
   ```

3. **Konfigurasi Environment Variables**
   Buat file `.env` di root proyek dan sesuaikan koneksi PostgreSQL kamu:
   ```env
   DATABASE_URL="postgresql://USERNAME:PASSWORD@localhost:5432/NAMA_DATABASE?schema=public"
   ```

4. **Jalankan migrasi & generate Prisma Client**
   ```bash
   npx prisma migrate dev
   npx prisma generate
   ```

5. **Jalankan server development**
   ```bash
   npm run dev
   ```
   Buka `http://localhost:3000` di browser.

## 📄 Lisensi

Proyek ini dibuat untuk keperluan akademik dan pengembangan sistem informasi.
