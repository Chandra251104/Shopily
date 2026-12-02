# StoreOS REST API & RBAC Design

## 1. User Roles & Least-Privilege Authorization Matrix

| Capability | Super Admin (Platform) | Store Owner | Store Staff (Permission-Scoped) | Customer |
| :--- | :--- | :--- | :--- | :--- |
| Manage all stores (approve/suspend/view) | **Yes** | No | No | No |
| Manage platform settings & global users | **Yes** | No | No | No |
| View platform-wide analytics & transactions | **Yes** | No | No | No |
| Register new store | Yes | **Yes** | No | Can register own store |
| Update store profile, settings, domain | Audit/Override | **Yes** | Only if `store.settings` | No |
| Invite/remove store staff & assign permissions | No | **Yes** | No | No |
| Manage products, categories, discounts | Read-only audit | **Yes** | Requires `products.manage` | Read active catalog |
| Adjust inventory & view stock history | No | **Yes** | Requires `inventory.manage` | No |
| View customers & activity | No | **Yes** | Requires `customers.view` | Own profile only |
| Manage orders & update fulfillment status | No | **Yes** | Requires `orders.manage` | Own orders only |
| View store revenue & analytics reports | Platform aggregate | **Yes** | Requires `analytics.view` | No |
| Browse storefront, cart, checkout, pay | No | Storefront public | Storefront public | **Yes** |

### Staff Granular Permissions
`products.manage`, `categories.manage`, `inventory.manage`, `orders.manage`, `customers.view`, `analytics.view`, `store.settings`.
Backend middleware + Laravel Policy classes enforce every check on the API regardless of frontend UI state.

## 2. API Conventions & Context Routing

- **Base URL:** `/api/v1`
- **Authentication:** `Authorization: Bearer <sanctum_token>`
- **Response Envelope:**
  - Success: `{ "success": true, "message": "...", "data": ..., "meta": ... }`
  - Error: `{ "success": false, "message": "...", "errors": { ... } }`
- **Tenant Scoping:**
  - Store Admin endpoints use `/api/v1/stores/{store:slug}/...` (resolved and checked against `store_members` for the authenticated user).
  - Storefront endpoints use `/api/v1/storefront/{store:slug}/...` (publicly readable only when `store.status === 'active'`).
  - Platform Admin endpoints use `/api/v1/platform/...` (requires `is_platform_admin === true`).

## 3. Core REST API Endpoints

### A. Authentication & Profile (`/api/v1/auth`)
- `POST /auth/register` — Register user (Store Owner or Customer)
- `POST /auth/login` — Issue Sanctum token
- `POST /auth/logout` — Revoke current token
- `GET /auth/me` — Current user, platform role, and store memberships
- `POST /auth/stores` — Authenticated user creates a new store (becomes `owner`)

### B. Platform Administration (`/api/v1/platform`)
- `GET /platform/dashboard` — Platform GMV, total stores, active users, recent orders
- `GET /platform/stores` — List/filter all stores
- `PATCH /platform/stores/{store}/status` — Set store status (`active`, `suspended`, `deactivated`) independently from user account status
- `GET /platform/users` — List platform users & statuses
- `PATCH /platform/users/{user}/status` — Set user status (`active`, `suspended`, `deactivated`) independently from store status
- `GET /platform/transactions` — Cross-platform payment transaction monitor (filtered by `store_id` / `order_id` / status)
- `GET /platform/activity-logs` — Platform audit trail
- `GET /platform/settings` & `PUT /platform/settings` — Manage platform configuration

*(Note: Store creation via `POST /auth/stores` activates the store immediately with `status = 'active'`. No tenant endpoint exists for Midtrans credentials in MVP.)*

### C. Store Management & Staff (`/api/v1/stores/{store}`)
- `GET /stores/{store}` & `PUT /stores/{store}` — Store profile, branding, business info, domain/subdomain
- `GET /stores/{store}/dashboard` — Store KPIs, low-stock alerts, recent orders
- `GET /stores/{store}/staff` — List staff members
- `POST /stores/{store}/staff` — Add/invite staff with granular permissions
- `PATCH /stores/{store}/staff/{member}` — Update staff permissions/status
- `DELETE /stores/{store}/staff/{member}` — Remove staff member

### D. Catalog & Inventory (`/api/v1/stores/{store}`)
- `GET /stores/{store}/categories` | `POST` | `PUT /{category}` | `DELETE /{category}`
- `GET /stores/{store}/products` | `POST` | `GET /{product}` | `PUT /{product}` | `DELETE /{product}`
- `POST /stores/{store}/products/{product}/images` | `DELETE /stores/{store}/products/{product}/images/{image}`
- `GET /stores/{store}/inventory` — Stock levels + low-stock filter
- `POST /stores/{store}/inventory/adjust` — Adjust stock with reason + prevent negative stock
- `GET /stores/{store}/inventory/movements` — Audit history of stock changes

### E. Orders & Customers (`/api/v1/stores/{store}`)
- `GET /stores/{store}/orders` | `GET /stores/{store}/orders/{order}`
- `PATCH /stores/{store}/orders/{order}/status` — Transition (`paid` -> `processing` -> `shipped` -> `completed` or `cancelled`)
- `GET /stores/{store}/customers` | `GET /stores/{store}/customers/{customer}` — Contact info, order history, transaction details

### F. Analytics & Reports (`/api/v1/stores/{store}/analytics`)
- `GET /stores/{store}/analytics/overview?from=&to=` — Total sales, revenue, order count, average order value
- `GET /stores/{store}/analytics/sales-chart?from=&to=&interval=day` — Time-series revenue & order chart
- `GET /stores/{store}/analytics/top-products?from=&to=` — Best-selling products/variants
- `GET /stores/{store}/analytics/customers?from=&to=` — Customer growth & repeat buyers
- `GET /stores/{store}/analytics/transactions?from=&to=` — Store payment & transaction report

### G. Storefront Shopping Experience (`/api/v1/storefront/{store}`)
- `GET /storefront/{store}` — Store public info & active categories
- `GET /storefront/{store}/products?q=&category=&sort=` — Browse & search active products
- `GET /storefront/{store}/products/{productSlug}` — Product details & variants
- `GET /storefront/{store}/cart` | `POST /cart/items` | `PATCH /cart/items/{item}` | `DELETE /cart/items/{item}`
- `POST /storefront/{store}/checkout` — Validate stock atomically, create Order + Payment + Midtrans Snap token
- `GET /storefront/{store}/orders/{orderNumber}` — Customer order status & payment summary (protected by customer auth or signed order lookup token)
- `POST /storefront/{store}/orders/{orderNumber}/verify-payment` — Trigger backend Midtrans Status API check

### H. Midtrans Payment Webhook (`/api/v1/webhooks`)
- `POST /webhooks/midtrans` — Public webhook endpoint secured by SHA-512 signature verification + idempotent event logging
