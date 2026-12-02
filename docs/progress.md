# Progres terbaru

- **Tugas:** Menambahkan masa berlaku token akses pesanan selama 30 hari serta pencabutan token oleh pemilik akun yang terhubung. Akses akun, checkout guest/login, isolasi antar-toko, dan integrasi Midtrans/webhook tetap dicakup pengujian.
- **File penting:** `backend/app/Services/OrderService.php`, `backend/app/Models/Order.php`, `backend/app/Http/Controllers/Api/V1/CheckoutController.php`, `backend/routes/api.php`, `backend/tests/Feature/OrderAccessSecurityTest.php`.
- **Migration baru:** `backend/database/migrations/2026_12_02_000003_add_order_access_token_lifecycle_to_orders_table.php` menambah waktu kedaluwarsa dan pencabutan secara nullable.
- **Verifikasi:** PHPUnit lulus, 30 test dan 230 assertion. `tsc` dan `next build` tidak dijalankan karena tidak ada perubahan frontend.
- **Keterbatasan:** Belum ada penerbitan ulang token guest. Pesanan lama tanpa token tetap tidak dapat diakses lewat token; pemilik akun yang tertaut tetap dapat mengakses riwayatnya.

