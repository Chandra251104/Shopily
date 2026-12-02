# Shopily

Shopily adalah platform SaaS multi-tenant untuk membuat dan mengelola toko online. Setiap toko memiliki katalog, stok, pesanan, pelanggan, dan dashboard sendiri. Pembeli dapat berbelanja sebagai guest atau melalui akun, lalu membayar melalui integrasi Midtrans.

## Fitur

- Registrasi dan login pengguna, pembuatan toko merchant, serta role pemilik dan staf dengan izin per fitur.
- Isolasi data antar-toko untuk dashboard, produk, kategori, inventori, pelanggan, pesanan, dan analitik.
- Storefront publik, katalog produk, keranjang, checkout guest/login, status pesanan, dan akses riwayat pesanan.
- Pembayaran Midtrans Snap dan webhook bertanda tangan.
- Admin platform untuk mengelola toko, pengguna, transaksi, dan pengaturan global.
- Paket toko membatasi jumlah produk dan staf. Pembayaran langganan merchant belum terintegrasi.

## Stack

- Backend: PHP 8.3+, Laravel 13, REST API, Laravel Sanctum, PHPUnit.
- Frontend: Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4.
- Database: MySQL (SQLite dapat digunakan untuk test sesuai konfigurasi test).
- Pembayaran: Midtrans Snap; kredensial default ditujukan untuk Sandbox.

## Menjalankan secara lokal

### Backend

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
```

Atur koneksi database di `backend/.env`, lalu siapkan skema dan data contoh:

```bash
php artisan migrate --seed
php artisan serve
```

Demo seeder hanya berjalan jika `APP_ENV` bukan `production`. Atur `MIDTRANS_SERVER_KEY`, `MIDTRANS_CLIENT_KEY`, dan URL frontend di `.env` untuk menguji pembayaran sandbox.

### Frontend

Di terminal lain:

```bash
cd frontend
npm install
npm run dev
```

Buka `http://localhost:3000`. URL API default adalah `http://127.0.0.1:8000/api/v1`; dapat diubah dengan `NEXT_PUBLIC_API_BASE_URL` pada konfigurasi frontend.

### Test backend

```bash
cd backend
php artisan test
```

## Akun demo

Akun berikut dibuat oleh seeder lokal. README sengaja hanya mencantumkan email; gunakan kredensial yang disediakan secara aman untuk lingkungan lokal.

| Email | Peran |
|---|---|
| `admin@shopily.local` | Admin platform |
| `merchant@technova.local` | Pemilik toko `technova` |
| `staff@technova.local` | Staf toko `technova` |
| `owner@kopinusantara.local` | Pemilik toko `kopi-nusantara` |
| `owner@karsaskin.local` | Pemilik toko `karsa-skin` |
| `customer@shopily.local` | Customer |

Jangan gunakan akun demo pada deployment publik. Seeder tidak membuat akun demo ketika `APP_ENV=production`.
