# Gambaran Sistem Shopily Saat Ini

Dokumen ini merangkum implementasi yang ada di backend dan frontend, bukan roadmap.

## 1. Fitur

**Sudah tersedia dalam kode:** registrasi/login Sanctum, pembuatan toko dan membership, isolasi data berdasarkan `store_id`, dashboard merchant, katalog produk/kategori, varian dan stok, pengelolaan pesanan, pelanggan dan analitik, storefront per slug, cart, checkout guest/login, integrasi pembayaran pembeli Midtrans Snap, webhook bertanda tangan, serta panel platform admin.

**Belum lengkap atau bergantung konfigurasi:** pembayaran Midtrans memerlukan kredensial backend yang valid. Jika Snap gagal atau belum terkonfigurasi, checkout tetap membuat order dan mengurangi stok, tetapi pembayaran tidak siap. Paket Starter/Growth hanya menerapkan batas produk/staf; harga masih belum ditetapkan dan aktivasi paket berupa simulasi, tanpa billing langganan. Email verification belum memiliki alur pengiriman/konfirmasi. Domain kustom tersimpan di data toko, sementara storefront memakai slug. Token akses guest order berlaku 30 hari dan dapat dicabut oleh pemilik akun tertaut; token guest tidak dapat diterbitkan ulang. Pesanan lama tanpa token hanya dapat dilihat melalui akun yang sudah tertaut.

## 2. Halaman Frontend per Role

| Role | Rute | Kegunaan |
|---|---|---|
| Publik | `/`, `/pricing`, `/login`, `/register` | Beranda, paket, autentikasi dan pendaftaran. |
| Publik / customer guest | `/store/[slug]`, `/store/[slug]/products/[productSlug]`, `/store/[slug]/cart`, `/store/[slug]/checkout`, `/store/[slug]/orders/[orderNumber]` | Jelajah toko, belanja, checkout, dan lacak order memakai token privat dari checkout. |
| Customer login | `/store/[slug]/orders`, `/store/[slug]/orders/[orderNumber]` | Riwayat dan detail order milik akun. Halaman detail juga mendukung token privat. |
| Staf | `/admin`, `/admin/[slug]`, `/admin/[slug]/products`, `/admin/[slug]/categories`, `/admin/[slug]/inventory`, `/admin/[slug]/orders`, `/admin/[slug]/customers`, `/admin/[slug]/analytics` | Workspace toko; menu dan operasi dibatasi permission membership. |
| Pemilik toko | Semua rute admin staf, ditambah `/admin/[slug]/staff` dan `/admin/[slug]/settings` | Mengelola toko, staf/akses, dan pengaturan. Pemilik melewati pemeriksaan permission granular selama membership aktif. |
| Platform admin | `/platform/login`, `/platform` | Login dan panel toko/pengguna, transaksi, activity log, serta pengaturan platform. |

## 3. Endpoint API, Middleware, dan Izin

Semua endpoint memakai prefix `/api/v1`. Middleware `store.public` memilih toko aktif dan mengikat konteks tenant; `store.admin` juga mensyaratkan user aktif serta membership aktif. Tenant-scoped Eloquent models menerapkan scope `store_id`. `store.permission:X` menegakkan izin di server; pemilik aktif diizinkan semua izin toko. `platform.admin` memerlukan user platform admin.

| Endpoint | Middleware / izin |
|---|---|
| `GET /health` | Tanpa middleware khusus. |
| `POST /auth/register`, `POST /auth/login` | Publik. |
| `POST /auth/logout`, `GET /auth/me`, `POST /auth/stores` | `auth:sanctum`, `user.active`. |
| `GET /platform/dashboard`, `GET /platform/stores`, `PATCH /platform/stores/{store}/status`, `GET /platform/users`, `PATCH /platform/users/{user}/status`, `GET /platform/transactions`, `GET /platform/activity-logs`, `GET /platform/settings`, `PUT /platform/settings` | `auth:sanctum`, `user.active`, `platform.admin`. |
| `GET /stores/{store}`, `GET /stores/{store}/dashboard` | `auth:sanctum`, `user.active`, `store.admin`. Data dashboard juga disaring per permission staf. |
| `PUT /stores/{store}` | Middleware store admin + `store.permission:store.settings`. |
| `GET/POST /stores/{store}/staff`, `PATCH/DELETE /stores/{store}/staff/{member}` | Middleware store admin + `store.owner` (pemilik saja). |
| `GET/POST /stores/{store}/categories`, `PUT/DELETE /stores/{store}/categories/{category}` | Store admin; mutasi memerlukan `categories.manage`; GET hanya membership aktif. |
| `GET /stores/{store}/products`, `GET /stores/{store}/products/{product}` | Store admin; membership aktif. |
| `POST/PUT/DELETE /stores/{store}/products/...`, `POST/DELETE /stores/{store}/products/{product}/images/...` | Store admin + `products.manage`. |
| `GET /stores/{store}/inventory`, `POST /stores/{store}/inventory/adjust`, `GET /stores/{store}/inventory/movements` | Store admin + `inventory.manage`. |
| `GET /stores/{store}/customers`, `GET /stores/{store}/customers/{customer}` | Store admin + `customers.view`. |
| `GET /stores/{store}/orders`, `GET /stores/{store}/orders/{order}`, `PATCH /stores/{store}/orders/{order}/status` | Store admin + `orders.manage`. |
| `GET /stores/{store}/analytics/overview`, `/sales-chart`, `/top-products`, `/customers`, `/transactions` | Store admin + `analytics.view`. |
| `GET /storefront` | Publik; daftar toko aktif. |
| `GET /storefront/{store}`, `GET /storefront/{store}/products`, `GET /storefront/{store}/products/{productSlug}` | `store.public`. |
| `GET /storefront/{store}/cart`, `POST /storefront/{store}/cart/items`, `PATCH/DELETE /storefront/{store}/cart/items/{item}` | `store.public`; keranjang guest memakai token sesi. |
| `POST /storefront/{store}/checkout` | `store.public`; checkout guest atau user Sanctum opsional. Harga dan stok divalidasi backend. |
| `GET /storefront/{store}/orders/{orderNumber}`, `POST .../verify-payment` | `store.public`, `throttle:10,1`; perlu token akses order valid atau akun customer yang terkait. |
| `POST .../orders/{orderNumber}/revoke-access-token` | `store.public`, `auth:sanctum`, `user.active`, `throttle:10,1`; controller hanya mengizinkan akun yang tertaut ke customer order tersebut. |
| `GET /storefront/{store}/my-orders` | `store.public`, `auth:sanctum`, `user.active`; hanya order dengan customer `user_id` milik user login. |
| `POST /webhooks/midtrans` | Tidak memakai auth user; memvalidasi tanda tangan SHA-512 Midtrans dan nominal transaksi di service. |

## 4. Role dan Permission

| Role / permission | Akses |
|---|---|
| Platform admin (`is_platform_admin`) | Mengelola status toko/pengguna, melihat agregat dan transaksi lintas toko, activity log, serta pengaturan platform. Bukan role membership toko. |
| Store owner (`owner`) | Semua operasi toko; satu-satunya role yang mengelola staf dan permission. Akses tetap memerlukan membership aktif. |
| Store staff (`staff`) | Hanya izin yang diberikan dan membership aktif. |
| Customer | Belanja publik; akun login melihat riwayat yang tertaut ke `user_id`; guest memakai token order privat. Tidak ada tabel/role customer terpisah dari user umum. |

Permission staf yang tersedia: `products.manage` (produk dan gambar), `categories.manage`, `inventory.manage`, `orders.manage`, `customers.view`, `analytics.view`, `store.settings`. Hak akses selalu ditegakkan backend, walaupun menu frontend juga disembunyikan.

## 5. Checkout dan Pembayaran Midtrans

1. Checkout menerima item keranjang atau daftar varian, lalu backend memeriksa produk aktif, menghitung harga/diskon/ongkir, mengunci stok dalam transaksi, mengurangi stok, dan membuat order berstatus `pending_payment` serta pembayaran `pending`.
   Profil customer hanya ditautkan ke akun login jika email checkout cocok dengan email akun yang terverifikasi. Email berbeda/tidak terverifikasi tidak membuat tautan; email profil yang sudah dimiliki akun lain ditolak.
2. Jika Midtrans terkonfigurasi, backend membuat Snap transaction. Frontend menerima token/URL Snap dan token akses order. Jika inisialisasi gagal, order tetap dibuat dan respons memberi `gateway_warning`.
3. Status order yang ada: `pending_payment`, `paid`, `processing`, `shipped`, `completed`, `cancelled`, `refunded`. Alur fulfillment manual: `paid → processing → shipped → completed`; pembatalan juga didukung pada tahap tertentu.
4. Status pembayaran order: `unpaid`, `pending`, `paid`, `failed`, `expired`, `refunded`. Notifikasi Midtrans yang diproses mencakup `pending`, `settlement`, `capture`, `deny`, `cancel`, `expire`, `refund`, dan `partial_refund`. Settlement/capture yang diterima menandai order paid; deny/cancel/expire dapat membatalkan order pending dan memulihkan stok; refund menandai order refunded.
5. Webhook diverifikasi dengan server key, dicatat idempoten, dan memperbarui payment/order dalam transaksi. Halaman status juga dapat meminta backend memeriksa status ke API Midtrans.

## 6. Akun Demo

Seeder mendefinisikan akun berikut (email saja; kredensial tidak dicantumkan):

- `admin@shopily.local` — platform admin.
- `merchant@technova.local` — pemilik toko `technova` (nama toko demo: Loka Pagi).
- `staff@technova.local` — staf `technova`; izin `products.manage`, `inventory.manage`, `orders.manage`.
- `owner@kopinusantara.local` — pemilik `kopi-nusantara`.
- `owner@karsaskin.local` — pemilik `karsa-skin`.
- `customer@shopily.local` — akun customer demo, tanpa membership toko yang ditetapkan seeder.

Seeder juga membuat order contoh untuk email `dina@example.com`; profil tersebut adalah data order demo dan bukan akun login yang dibuat seeder.

## 7. Menjalankan Lokal

Backend (dari database development kosong/khusus; `.env.example` mengarah ke MySQL `storeos`):

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
# Buat dan konfigurasi database development storeos di .env terlebih dahulu.
php artisan migrate --seed
php artisan serve --host=127.0.0.1 --port=8000
```

Atur `MIDTRANS_SERVER_KEY`, `MIDTRANS_CLIENT_KEY`, dan pilihan sandbox/production di environment backend jika ingin menguji pembayaran. Frontend:

```bash
cd frontend
npm install
printf 'NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8000/api/v1\n' > .env.local
npm run dev
```

Buka `http://localhost:3000`. Test backend dapat dijalankan dari `backend` dengan `php artisan test`; production build frontend memakai `npm run build`.

## 8. Keterbatasan yang Diketahui

- Tidak ada pembayaran langganan merchant, invoice, atau billing cycle; pilihan paket saat ini hanya simulasi batas pemakaian.
- Tidak ada alur verifikasi email, sehingga akun baru tidak otomatis punya email terverifikasi untuk pengaitan profil customer.
- Kredensial Midtrans terpusat milik platform; pembayaran nyata belum terverifikasi hanya dengan test yang memakai HTTP fake.
- Checkout tetap membuat order dan mengurangi stok bila Snap gagal/tidak terkonfigurasi; perlu operasi pemulihan atau kebijakan gagal checkout sebelum produksi.
- Domain kustom/subdomain belum menjadi mekanisme routing storefront; storefront menggunakan `/store/{slug}`.
- Token guest tidak bisa diterbitkan ulang; token kedaluwarsa setelah 30 hari. Order guest lama tanpa token memerlukan pemulihan kepemilikan terverifikasi yang belum tersedia.
- `backend/README.md` dan `frontend/README.md` masih template Laravel/Next.js, bukan panduan Shopily khusus.
