# StoreOS Database Design & Entity Relationship Diagram

## 1. Entity Relationship Diagram (Mermaid)

```mermaid
erDiagram
    users ||--o{ store_members : "belongs to"
    stores ||--o{ store_members : "has staff"
    stores ||--o{ categories : "owns"
    stores ||--o{ products : "owns"
    products ||--o{ product_variants : "has"
    categories ||--o{ products : "categorizes"
    stores ||--o{ product_variants : "scopes"
    stores ||--o{ inventory_movements : "tracks"
    product_variants ||--o{ inventory_movements : "logs"
    stores ||--o{ customers : "owns"
    users ||--o{ customers : "optional account"
    stores ||--o{ carts : "scopes"
    carts ||--o{ cart_items : "contains"
    product_variants ||--o{ cart_items : "referenced in"
    stores ||--o{ orders : "owns"
    customers ||--o{ orders : "places"
    orders ||--o{ order_items : "contains"
    product_variants ||--o{ order_items : "fulfilled from"
    stores ||--o{ payments : "scopes"
    orders ||--o{ payments : "paid by"
    payments ||--o{ payment_events : "audits"
    stores ||--o{ activity_logs : "optional scope"
    users ||--o{ activity_logs : "performs"
```

## 2. Table Specifications

### A. Platform & Identity Tables (Global)

1. **`users`**
   - `id` (PK), `name`, `email` (UNIQUE), `password`, `phone` (nullable), `is_platform_admin` (boolean, default `false`), `status` (`active` | `suspended` | `deactivated`), `email_verified_at`, `timestamps`
   - *Note:* User account status is managed independently from store status.
2. **`personal_access_tokens`** (Laravel Sanctum)
   - Standard Sanctum token table with `abilities` JSON
3. **`platform_settings`**
   - `id` (PK), `key` (UNIQUE), `value` (JSON/text), `description`, `updated_by` (FK -> `users.id`), `timestamps`
4. **`activity_logs`**
   - `id` (PK), `store_id` (nullable FK -> `stores.id`), `user_id` (nullable FK -> `users.id`), `actor_role`, `action` (e.g., `store.suspended`, `product.created`, `order.status_updated`), `subject_type`, `subject_id`, `metadata` (JSON), `ip_address`, `created_at`
   - Index: `(store_id, created_at)`, `(user_id, created_at)`

### B. Tenant Core Tables

5. **`stores`**
   - `id` (PK), `owner_id` (FK -> `users.id`), `name`, `slug` (UNIQUE), `subdomain` (nullable UNIQUE, reserved for future), `custom_domain` (nullable UNIQUE, reserved for future), `description` (text), `logo_path` (nullable), `banner_path` (nullable), `email`, `phone`, `address` (text), `currency` (default `IDR`), `status` (`active` | `suspended` | `deactivated`, default `active` on self-service creation), `settings` (JSON: tax rate, low stock default threshold, shipping flat options), `timestamps`, `softDeletes`
   - *Note:* Store status is managed independently from owner/staff `users.status`.
6. **`store_members`**
   - `id` (PK), `store_id` (FK -> `stores.id`), `user_id` (FK -> `users.id`), `role` (`owner` | `staff`), `permissions` (JSON array of granular permissions for staff), `status` (`active` | `invited` | `disabled`), `timestamps`
   - Unique: `(store_id, user_id)`

### C. Catalog & Inventory Tables (Tenant-Scoped via `store_id`)

7. **`categories`**
   - `id` (PK), `store_id` (FK -> `stores.id`), `parent_id` (nullable FK -> `categories.id`), `name`, `slug`, `description` (nullable), `is_active` (boolean, default `true`), `timestamps`
   - Unique: `(store_id, slug)`
8. **`products`**
   - `id` (PK), `store_id` (FK -> `stores.id`), `category_id` (nullable FK -> `categories.id`), `name`, `slug`, `description` (text), `status` (`draft` | `active` | `archived`), `base_price` (decimal 15,2), `discount_type` (`none` | `percentage` | `fixed`), `discount_value` (decimal 15,2, default `0`), `has_variants` (boolean, default `false`), `timestamps`, `softDeletes`
   - Unique: `(store_id, slug)`
   - Index: `(store_id, status)`
9. **`product_images`**
   - `id` (PK), `store_id` (FK -> `stores.id`), `product_id` (FK -> `products.id`), `path`, `alt_text` (nullable), `sort_order` (int, default `0`), `is_primary` (boolean, default `false`), `timestamps`
10. **`product_variants`**
    - *Design Note:* Every product always has at least one variant (auto-created "Default" variant for simple products) so SKU, pricing, stock, cart, orders, and inventory movements share a single uniform code path.
    - `id` (PK), `store_id` (FK -> `stores.id`), `product_id` (FK -> `products.id`), `name` (e.g., `Default` or `Size L / Black`), `sku`, `options` (JSON, e.g., `{"size": "L", "color": "Black"}`), `price` (decimal 15,2), `compare_at_price` (nullable decimal 15,2), `stock` (unsigned integer, default `0`), `low_stock_threshold` (unsigned integer, default `5`), `is_active` (boolean, default `true`), `timestamps`
    - Unique: `(store_id, sku)`
    - Index: `(store_id, stock)`
11. **`inventory_movements`**
    - `id` (PK), `store_id` (FK -> `stores.id`), `product_variant_id` (FK -> `product_variants.id`), `user_id` (nullable FK -> `users.id`), `type` (`initial` | `restock` | `adjustment` | `sale` | `return` | `cancellation`), `quantity_change` (signed integer), `stock_before` (unsigned integer), `stock_after` (unsigned integer), `reference_type` (nullable, e.g., `order`), `reference_id` (nullable bigint), `notes` (nullable string), `created_at`
    - Index: `(store_id, product_variant_id, created_at)`

### D. Customer, Cart & Order Tables (Tenant-Scoped via `store_id`)

12. **`customers`**
    - `id` (PK), `store_id` (FK -> `stores.id`), `user_id` (nullable FK -> `users.id`), `name`, `email`, `phone`, `default_address` (JSON/text), `total_orders` (unsigned int, default `0`), `total_spent` (decimal 15,2, default `0`), `last_order_at` (nullable timestamp), `timestamps`
    - Unique: `(store_id, email)`
13. **`carts`**
    - `id` (PK), `store_id` (FK -> `stores.id`), `customer_id` (nullable FK -> `customers.id`), `session_token` (string, nullable), `timestamps`
    - Index: `(store_id, session_token)`, `(store_id, customer_id)`
14. **`cart_items`**
    - `id` (PK), `store_id` (FK -> `stores.id`), `cart_id` (FK -> `carts.id`), `product_variant_id` (FK -> `product_variants.id`), `quantity` (unsigned integer), `timestamps`
    - Unique: `(cart_id, product_variant_id)`
15. **`orders`**
    - `id` (PK), `store_id` (FK -> `stores.id`), `customer_id` (FK -> `customers.id`), `order_number` (string), `status` (`pending_payment` | `paid` | `processing` | `shipped` | `completed` | `cancelled` | `refunded`), `payment_status` (`unpaid` | `pending` | `paid` | `failed` | `expired` | `refunded`), `subtotal` (decimal 15,2), `discount_total` (decimal 15,2, default `0`), `shipping_fee` (decimal 15,2, default `0`), `grand_total` (decimal 15,2), `shipping_address` (JSON: recipient, phone, address, city, postal_code, notes), `notes` (nullable text), `paid_at` (nullable), `cancelled_at` (nullable), `timestamps`
    - Unique: `(store_id, order_number)`
    - Index: `(store_id, status, created_at)`, `(store_id, customer_id)`
16. **`order_items`**
    - `id` (PK), `store_id` (FK -> `stores.id`), `order_id` (FK -> `orders.id`), `product_id` (FK -> `products.id`), `product_variant_id` (FK -> `product_variants.id`), `product_name` (snapshot), `variant_name` (snapshot), `sku` (snapshot), `unit_price` (decimal 15,2), `discount_amount` (decimal 15,2, default `0`), `quantity` (unsigned integer), `line_total` (decimal 15,2), `timestamps`

### E. Payment & Webhook Audit Tables

17. **`payments`**
    - `id` (PK), `store_id` (FK -> `stores.id`), `order_id` (FK -> `orders.id`), `gateway` (default `midtrans`), `midtrans_order_id` (UNIQUE string), `snap_token` (nullable string), `snap_redirect_url` (nullable string), `payment_type` (nullable, e.g., `bank_transfer`, `qris`, `gopay`, `credit_card`), `transaction_id` (nullable string), `transaction_status` (`pending` | `settlement` | `capture` | `deny` | `cancel` | `expire` | `refund`), `fraud_status` (nullable), `gross_amount` (decimal 15,2), `raw_response` (JSON, masked/safe), `expires_at` (nullable), `paid_at` (nullable), `timestamps`
    - Index: `(store_id, order_id)`, `(midtrans_order_id)`
18. **`payment_events`**
    - `id` (PK), `store_id` (FK -> `stores.id`), `payment_id` (FK -> `payments.id`), `event_key` (UNIQUE string for idempotency), `transaction_status`, `status_code`, `signature_valid` (boolean), `payload` (JSON), `processed_at` (timestamp), `created_at`
