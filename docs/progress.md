# Progres terbaru

- **Tugas:** Menutup tiga temuan QA: rate limit login/register, password staf tanpa nilai default (password baru wajib diisi pemilik dan minimal 10 karakter), serta izin `products.manage` untuk baca katalog admin. Storefront publik tetap dapat menampilkan katalog.
- **File penting:** `backend/app/Providers/AppServiceProvider.php`, `backend/routes/api.php`, `backend/app/Http/Controllers/Api/V1/StoreStaffController.php`, `backend/tests/Feature/AuthRateLimitTest.php`, `backend/tests/Feature/TenantIsolationAndRbacTest.php`.
- **Verifikasi:** PHPUnit lulus (34 test, 263 assertion); `npx tsc --noEmit` lulus; `npm run build -- --webpack` lulus (25 halaman statis). Build menampilkan peringatan package-lock di direktori induk di luar repository diabaikan.
- **Keterbatasan:** Build memakai Webpack sesuai verifikasi yang diminta; browser E2E tidak dijalankan. Tidak ada perubahan frontend.

# Progres terbaru

- **Tugas:** Menambahkan masa berlaku token akses pesanan selama 30 hari serta pencabutan token oleh pemilik akun yang terhubung. Akses akun, checkout guest/login, isolasi antar-toko, dan integrasi Midtrans/webhook tetap dicakup pengujian.
- **File penting:** `backend/app/Services/OrderService.php`, `backend/app/Models/Order.php`, `backend/app/Http/Controllers/Api/V1/CheckoutController.php`, `backend/routes/api.php`, `backend/tests/Feature/OrderAccessSecurityTest.php`.
- **Migration baru:** `backend/database/migrations/2026_12_02_000003_add_order_access_token_lifecycle_to_orders_table.php` menambah waktu kedaluwarsa dan pencabutan secara nullable.
- **Verifikasi:** PHPUnit lulus, 30 test dan 230 assertion. `tsc` dan `next build` tidak dijalankan karena tidak ada perubahan frontend.
- **Keterbatasan:** Belum ada penerbitan ulang token guest. Pesanan lama tanpa token tetap tidak dapat diakses lewat token; pemilik akun yang tertaut tetap dapat mengakses riwayatnya.

