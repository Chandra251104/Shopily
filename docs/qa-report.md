# Laporan QA dan Keamanan Shopily

Tanggal pemeriksaan: 2 Desember 2026. Cakupan kode backend, frontend, route API, middleware, konfigurasi, test, dan file yang dilacak Git. Tidak ada kode aplikasi yang diubah.

## Ringkasan pengujian yang dijalankan

| Pemeriksaan | Hasil nyata |
|---|---|
| Backend `php artisan test` | Lulus: 30 test, 230 assertion, durasi sekitar 0,99 detik. |
| Frontend `npx tsc --noEmit` | Lulus, tanpa keluaran error. Dijalankan ulang setelah build selesai. |
| `npm run build` (Turbopack bawaan) | Gagal di sandbox: Turbopack gagal membuat subprocess saat memproses CSS (`Operation not permitted`, `Failed to write app endpoint /page`). Percobaan yang disetujui di luar sandbox juga gagal dengan error yang sama. |
| `npm run build -- --webpack` | Lulus: compile, pemeriksaan TypeScript, 25 halaman statis, optimisasi dan trace selesai. Next memberi peringatan package-lock di direktori induk di luar repository diabaikan. |
| Pemeriksaan browser | Tidak dijalankan: Playwright, `@playwright/test`, Puppeteer, dan executable Chrome/Chromium tidak tersedia. Backend `127.0.0.1:8000` dan frontend `localhost:3000` juga tidak berjalan. Tidak menginstal dependensi atau mengubah konfigurasi. |

## Cakupan route API dan kontrol akses

Semua route di `backend/routes/api.php` ditelusuri ke controller serta middleware. Pembuktian dinamis terbatas pada test suite yang tersedia; layanan eksternal dan server produksi tidak diakses.

| Route | Middleware/izin | Controller dan catatan |
|---|---|---|
| `GET /api/v1/health` | Tidak ada autentikasi khusus | Closure health check; tidak mengembalikan data tenant. |
| `POST /api/v1/auth/register`, `POST /api/v1/auth/login` | Publik; tidak ada throttle | `AuthController`; validasi dasar ada, lihat temuan rate limit dan aktivasi email. |
| `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`, `POST /api/v1/auth/stores` | `auth:sanctum`, `user.active` | `AuthController`; pembuatan toko hanya untuk pengguna aktif yang login. |
| `GET /api/v1/platform/dashboard`, `/stores`, `/users`, `/transactions`, `/activity-logs`, `/settings`; `PATCH /platform/stores/{store}/status`, `/users/{user}/status`; `PUT /platform/settings` | `auth:sanctum`, `user.active`, `platform.admin` | `PlatformAdminController`; operasi lintas tenant menghapus global scope secara eksplisit di area platform. Status user nonaktif mencabut token. Test memverifikasi owner biasa ditolak dari dashboard platform. |
| `GET /api/v1/stores/{store}`, `/dashboard` | `auth:sanctum`, `user.active`, `store.admin` | `StoreController`; konteks tenant menuntut keanggotaan aktif. Dashboard membatasi metrik staf berdasarkan izin yang diberikan. |
| `PUT /api/v1/stores/{store}` | Middleware tenant di atas + `store.permission:store.settings` | `StoreController`. |
| `GET/POST /staff`, `PATCH/DELETE /staff/{member}` | Middleware tenant + `store.owner` | `StoreStaffController`; ditemukan password default berisiko tinggi saat membuat akun baru. |
| `GET /categories`; `POST/PUT/DELETE /categories[/{category}]` | Middleware tenant; mutasi memerlukan `categories.manage` | `CategoryController`; query memakai model tenant-scoped. GET kategori tidak punya izin baca terpisah. |
| `GET /products`, `/products/{product}`; `POST/PUT/DELETE /products[/{product}]`; `POST/DELETE /products/{product}/images[/{image}]` | Middleware tenant; mutasi dan gambar memerlukan `products.manage`; GET tidak punya izin baca terpisah | `ProductController`; query/model binding tenant-scoped. GET juga tidak membatasi produk berdasarkan status. Ini menimbulkan kebocoran katalog internal ke staf tanpa izin katalog. |
| `GET /inventory`, `/inventory/movements`; `POST /inventory/adjust` | Middleware tenant + `inventory.manage` | `InventoryController`; pemeriksaan tenant dilakukan. |
| `GET /customers`, `/customers/{customer}` | Middleware tenant + `customers.view` | `CustomerController`; data pelanggan dan order mengikuti tenant. |
| `GET /orders`, `/orders/{order}`; `PATCH /orders/{order}/status` | Middleware tenant + `orders.manage` | `OrderController`; binding/query mengikuti tenant. |
| `GET /analytics/overview`, `/sales-chart`, `/top-products`, `/customers`, `/transactions` | Middleware tenant + `analytics.view` | `AnalyticsController`; model tenant-scoped, tetapi parameter tanggal diparse tanpa validasi format/rentang. |
| `GET /api/v1/storefront` | Publik | `StorefrontController::stores`; daftar toko publik. |
| `GET /storefront/{store}`, `/products`, `/products/{productSlug}` | `store.public` | `StorefrontController`; middleware hanya memilih toko aktif dan menetapkan konteks tenant. Data storefront memang publik. |
| `GET/POST /cart`, `/cart/items`; `PATCH/DELETE /cart/items/{item}` | `store.public` | `CartController`; cart divalidasi terhadap toko dan item. Endpoint publik diperlukan untuk guest; tidak dianggap autentikasi pembeli. |
| `POST /checkout` | `store.public` | `CheckoutController`; validasi item dan stok menggunakan toko aktif. Test checkout dan Midtrans tersedia. |
| `GET /orders/{orderNumber}`, `POST /orders/{orderNumber}/verify-payment` | `store.public`, `throttle:10,1` | `CheckoutController`; token akses pesanan, kedaluwarsa/revoke dan verifikasi Midtrans diterapkan. |
| `POST /orders/{orderNumber}/revoke-access-token` | `store.public`, `auth:sanctum`, `user.active`, `throttle:10,1` | `CheckoutController`; hanya pemilik akun pesanan yang bisa mencabut token. |
| `GET /my-orders` | `store.public`, `auth:sanctum`, `user.active` | `CheckoutController`; dibatasi user dan toko saat ini. |
| `POST /api/v1/webhooks/midtrans` | Publik secara jaringan (webhook server-to-server); signature harus valid | `MidtransWebhookController` → `MidtransService`; signature SHA-512 diverifikasi dengan `hash_equals`, jumlah bruto dicocokkan dan event duplikat dideduplikasi. Lihat temuan urutan status webhook. |

### Skenario akses yang diperiksa

- **Pemilik toko A ke toko B:** test `TenantIsolationAndRbacTest` membuat dua tenant; akses rute admin toko B dari A mendapat 403, ID produk B di bawah rute A mendapat 404, dan checkout A dengan varian produk B mendapat 422. Lulus untuk skenario yang diuji.
- **Staf di luar izinnya:** test membuktikan staf dengan `products.manage` ditolak untuk pesanan, pelanggan, analitik, staf, dan pengaturan toko. Namun test tidak mencakup staf tanpa izin katalog; pemeriksaan route/controller menunjukkan endpoint GET produk tetap terbuka bagi semua anggota toko. Temuan sedang di bawah.
- **Customer ke platform admin:** test membuktikan owner non-admin ditolak dari `/platform/dashboard`; route group menerapkan `platform.admin`. Tidak ada test browser login customer, dan tidak semua endpoint platform dicoba satu per satu secara runtime.
- **User nonaktif:** `AuthAndStoreActivationTest` menguji login pengguna tersuspensi ditolak dan token yang sudah diterbitkan tidak lagi dapat memakai `/auth/me`. Middleware `user.active` diterapkan pada rute privat. Lulus untuk skenario tersebut.
- **IDOR:** binding resource tenant menggunakan konteks store/global scope; test di atas membuktikan beberapa kasus produk dan checkout lintas tenant. Seluruh variasi ID pada semua resource tidak dieksekusi satu per satu; kesimpulan lain berasal dari pemeriksaan kode.

## Temuan

### Tinggi — akun staf baru dapat memakai password bersama yang dapat ditebak

`backend/app/Http/Controllers/Api/V1/StoreStaffController.php:36-42,59-65` mengizinkan password kosong (`nullable`), lalu membuat user baru dengan password literal `StoreStaff#2026!` dan status aktif. Orang yang mengetahui nilai di repository dapat login sebagai staf jika email akun tersebut diketahui. Password yang sama dapat berlaku lintas toko/instalasi.

**Saran:** hapus fallback; buat alur undangan dengan token acak sekali pakai dan kedaluwarsa untuk menetapkan password, atau wajibkan password unik kuat disertai verifikasi. Jangan mengaktifkan akun sebelum kredensial pemilik akun ditetapkan.

### Tinggi — login dan registrasi tidak memiliki rate limit

`backend/routes/api.php:28-32` mendaftarkan kedua endpoint secara publik tanpa middleware throttle. `AuthController.php:24-33,70-80` memvalidasi input dan password, tetapi tidak membatasi percobaan. Route list aktual menunjukkan middleware bawaan saja, bukan throttle. Hal ini membuka brute force credential stuffing dan spam registrasi.

**Saran:** terapkan pembatasan berlapis per IP dan identitas (dengan respons yang tidak membocorkan keberadaan akun), backoff/lock sementara, serta pemantauan. Tambahkan test ambang throttle untuk login dan register.

### Sedang — staf tanpa izin katalog dapat membaca seluruh produk internal toko

`backend/routes/api.php:81-83` menempatkan `GET /products` dan `GET /products/{product}` hanya di bawah `store.admin`; `products.manage` hanya dipasang ke mutasi di baris 84-90. `ProductController.php:25-42` mengembalikan produk, varian, gambar, dan SKU; filter `status` opsional sehingga draft/arsip juga bisa diminta. Dashboard menyembunyikan sebagian informasi tetapi tidak menggantikan otorisasi endpoint.

**Saran:** tentukan izin baca katalog terpisah atau terapkan `products.manage` ke kedua GET. Batasi respons untuk status aktif bila memang ada kebutuhan staf baca terbatas. Tambahkan test untuk staf dengan izin kosong dan staf dengan izin lain.

### Sedang — notifikasi Midtrans yang datang terlambat dapat menurunkan status pembayaran

Signature webhook diverifikasi dengan benar (`backend/app/Services/MidtransService.php:91-110,112-135`). Namun `applyStatusPayload()` menerima status baru tanpa pemeriksaan transisi terminal (`:207-260`): status `pending` dapat menimpa `payment_status=paid` (`:233-234`), dan `deny/cancel/expire` dapat mengubahnya menjadi gagal/kedaluwarsa (`:235-255`). Event key mencegah duplikat identik, tetapi tidak menolak event lama berbeda yang dikirim ulang atau tiba di luar urutan. Ini lebih berpotensi membuat status pembayaran tidak konsisten daripada memalsukan pembayaran karena signature tetap diwajibkan.

**Saran:** tentukan state machine monotonic untuk transisi pembayaran dan jangan menurunkan state terminal. Untuk notifikasi yang bertentangan, verifikasi status terbaru melalui Status API sebelum perubahan; pertahankan audit event.

### Rendah — parameter tanggal analitik tidak divalidasi dan rentang tidak dibatasi

`backend/app/Http/Controllers/Api/V1/AnalyticsController.php:131-141` meneruskan `from`/`to` langsung ke `Carbon::parse`, tanpa aturan format, urutan tanggal, atau maksimum rentang. Input tanggal malformed dapat menghasilkan error 500; rentang arbitrer dapat memicu query/hasil lebih berat pada data besar.

**Saran:** validasi format ISO date, pastikan `from <= to`, batasi rentang, dan kembalikan 422 untuk input invalid.

### Sedang bersyarat — kredensial demo dan password default ada di seeder

`backend/database/seeders/DatabaseSeeder.php:27-65` membuat akun platform admin, merchant, staf, dan customer dengan password demo bersama yang tertanam di kode. `StoreStaffController.php:63` juga memiliki password default di atas. Ini bukan bukti kredensial produksi aktif, tetapi berisiko jika seeder dijalankan pada lingkungan publik atau akun demo dibiarkan aktif.

**Saran:** cegah seeder demo dijalankan pada production, gunakan password acak yang hanya dicetak di lingkungan lokal, dan hapus/rotasi akun demo dari deployment.

## Audit kontrol keamanan lainnya

- **Validasi input:** register, produk, kategori, staf, perubahan status dan gambar memiliki validasi Laravel. Validasi unik produk/kategori dibatasi `store_id`; relasi kategori dan SKU juga memeriksa toko. Ada kekurangan parameter analitik pada temuan rendah. Tidak dilakukan fuzzing menyeluruh pada seluruh field dan payload.
- **Upload gambar:** `ProductController.php:272-296` mewajibkan file gambar dan maksimum 5120 KB, memvalidasi alt text/boolean, dan menyimpan pada path tenant + produk. Model gambar terikat ke tenant/product. Tidak terlihat pembatasan jumlah gambar, kuota upload per toko, dimensi, atau throttle upload; risiko resource exhaustion belum diukur.
- **CORS:** `backend/config/cors.php:18-36` mengizinkan origin dari `FRONTEND_URL` serta localhost/127.0.0.1, tanpa pola origin dan `supports_credentials=false`. Header/metode wildcard tetapi origin tidak wildcard. Pastikan `FRONTEND_URL` production hanya berisi domain resmi; origin localhost tetap tercantum sebagai hygiene konfigurasi.
- **APP_DEBUG:** `backend/config/app.php:42` default ke `false`, tetapi `backend/.env.example:4` menetapkan `APP_DEBUG=true` untuk setup contoh. Nilai konfigurasi efektif server tidak dapat diperiksa tanpa akses lingkungan deployment. Pastikan deployment mengatur `APP_DEBUG=false`.
- **Webhook:** signature SHA-512 dengan server key dibandingkan constant-time (`hash_equals`); key kosong menolak verifikasi. Test `InventoryAndCheckoutTest` menguji signature tidak valid, pembayaran valid, deduplikasi event dan expired. Tidak mengirim request ke Midtrans nyata; konfigurasi sandbox/production dan webhook URL eksternal tidak diverifikasi.
- **Secret/keys ter-commit:** pemindaian nama file yang dilacak Git hanya menemukan `backend/.env.example`, tidak menemukan `.env`, file private key PEM/P12/PFX. Pencarian pola `APP_DEBUG`, `MIDTRANS_*`, signature dan password demo menemukan nilai konfigurasi key kosong pada contoh, bukan server/client key aktif. Pemindaian pola bukan jaminan untuk semua kemungkinan secret tersembunyi/terenkripsi.
- **Akun demo:** `admin@shopily.local` (platform admin), `merchant@technova.local` (pemilik toko TechNova), `staff@technova.local` (staf), `owner@kopinusantara.local` dan `owner@karsaskin.local` (pemilik toko), serta `customer@shopily.local` (customer). Seeder menggunakan password demo bersama; jangan gunakan akun/kredensial tersebut pada lingkungan publik.

## Yang belum bisa diperiksa

- Alur browser guest dari katalog → cart → checkout dan login setiap role, karena browser automation dan server lokal tidak tersedia. Tidak dilakukan pemasangan Playwright.
- Pengujian live terhadap Midtrans (pembuatan Snap, callback eksternal, retry, urutan notifikasi), email, storage publik, CORS dari browser, dan perilaku production.
- Nilai runtime `APP_DEBUG`, secret deployment, konfigurasi reverse proxy/firewall, serta database production. Repository tidak menyediakan akses ke lingkungan tersebut.
- Fuzzing dan pengujian beban untuk semua endpoint, validasi input, pembatasan upload, dan seluruh permutasi IDOR. Hasil statis tidak membuktikan semua kemungkinan runtime aman.

## Prioritas tindak lanjut

1. Hapus password fallback staf dan gunakan undangan aman.
2. Tambahkan rate limit login dan register serta test pembatasannya.
3. Tegakkan izin untuk endpoint baca produk dan uji role tanpa izin.
4. Lindungi status pembayaran dari transisi webhook yang mundur; tambah test urutan event.
5. Validasi dan batasi rentang tanggal analitik; tetapkan konfigurasi production (`APP_DEBUG=false`, CORS domain resmi, seeder demo tidak dijalankan).
6. Jalankan E2E browser dan pengujian integrasi Midtrans pada lingkungan QA yang tersedia.
