# Shopily System Architecture & Multi-Tenancy Design

## 1. High-Level System Architecture

Shopily uses a decoupled client-server SaaS architecture:

```mermaid
flowchart LR
    Customer["Customer Browser"] -->|"Storefront /store/slug"| NextJS["Next.js Frontend (App Router + Tailwind)"]
    Merchant["Store Owner / Staff"] -->|"Store Admin /admin"| NextJS
    Admin["Platform Super Admin"] -->|"Platform Admin /platform"| NextJS

    NextJS -->|"HTTPS + Sanctum Bearer Token + Tenant Context"| API["Laravel REST API (/api/v1)"]
    Midtrans["Midtrans Sandbox"] -->|"Webhook POST + SHA-512 Signature"| API
    API -->|"Snap API & Status Verification"| Midtrans

    API -->|"Tenant-Scoped Queries"| MySQL[("MySQL 9.6 (Shared DB + store_id)")]
    API -->|"Sessions / Cache / Queues (MVP)"| MySQL
    API -->|"Local / S3-ready Disk"| Storage["Product Media Storage"]
```

## 2. Multi-Tenant Architecture Evaluation

Shopily requires strict isolation across stores so one business owner, staff member, or customer action can never read or mutate another store's data. Three standard multi-tenancy patterns were evaluated:

| Criteria | 1. Shared Database + `store_id` (Row-Level Isolation) | 2. Schema per Tenant | 3. Database per Tenant |
| :--- | :--- | :--- | :--- |
| **Security & Isolation** | Logical isolation enforced via tenant context middleware, Eloquent global scopes, policies, and composite FKs. Risk of leakage if raw queries omit `store_id` — mitigated via strict ORM discipline + isolation test suite. | Schema-level separation (`USE store_x`). Still shares DB server credentials unless per-tenant DB users exist. | Strongest physical isolation per tenant database. |
| **Complexity** | **Low–Medium.** Single migration pipeline, single connection pool, simple Laravel models & testing. | **Medium–High.** MySQL treats schemas as databases; dynamic connection switching & parallel migrations required. | **High.** Connection manager, dynamic provisioning, per-tenant migrations, harder rollback & cross-DB testing. |
| **Operational Cost** | **Lowest.** One MySQL instance, one backup schedule, predictable connection pooling. | **Medium.** Metadata & buffer pool overhead grows with schema count (thousands of tables). | **Highest.** Connection pool exhaustion, backup orchestration, high memory footprint at scale. |
| **Scalability** | **High.** Scales to thousands of small/medium stores easily; supports indexing by `store_id`, read replicas, and future horizontal sharding by `store_id`. | **Moderate.** MySQL filesystem/table-cache limits degrade past a few thousand schemas. | **Moderate–High** for enterprise tenants, poor density for self-serve SaaS with many small stores. |
| **Platform Analytics** | **Simple & Fast.** Platform Admin aggregates platform GMV, order counts, and store health with standard SQL queries. | **Hard.** Requires cross-schema union queries or ETL pipeline. | **Very Hard.** Requires separate analytics warehouse / ETL. |

### Decision: Shared Database with Strict Row-Level Isolation (`store_id`)

**Selected Approach:** Shared MySQL database using a mandatory `store_id` foreign key on all tenant-owned tables.

**Justification for Shopily:**
1. Shopily is a self-serve Shopify-style SaaS where store onboarding must be instantaneous (seconds, no DDL/database provisioning latency).
2. Platform Administration requires real-time platform-wide analytics, transaction monitoring, and store status controls across all tenants.
3. Single-schema migrations and seeders keep development, CI/CD, and automated testing fast and reliable on macOS and in production.

## 3. Defense-in-Depth Tenant Isolation & Routing

To prevent cross-tenant data leakage ("IDOR" or missing `WHERE store_id = ?`), isolation is enforced across **four backend layers**:

1. **Layer 1 — Tenant Context Resolution (`ResolveTenantContext` Middleware):**
   - **Storefront Routing (MVP):** Path-based URL `/store/{slug}` on Next.js mapped to `/api/v1/storefront/{storeSlug}/...` on Laravel. `subdomain` and `custom_domain` columns remain in the `stores` table for future Phase 8+ domain routing without breaking schema compatibility.
   - **Store Admin Routing:** `/api/v1/stores/{storeSlug}/...` resolves the `Store` and binds `TenantContext` into Laravel's request container.
   - **Status Separation:** `stores.status` (`active`, `suspended`, `deactivated`) and `users.status` (`active`, `suspended`, `deactivated`) are managed independently. Suspending or deactivating a store blocks Store Admin & Storefront access for that specific store without affecting the owner's user account or other active stores; suspending/deactivating a user blocks authentication across all endpoints.
2. **Layer 2 — Membership & Role Authorization (`EnsureStoreMember` + Laravel Policies):**
   - Authenticated users accessing Store Admin endpoints must have an active row in `store_members` for the resolved `store_id` with the required role/permission.
   - Every resource Policy (`ProductPolicy`, `OrderPolicy`, `CustomerPolicy`, etc.) explicitly asserts `$resource->store_id === $currentStore->id`.
3. **Layer 3 — ORM Global Scope & Auto-Assignment (`BelongsToStore` Trait):**
   - All tenant-scoped Eloquent models use `BelongsToStore`, which registers a `StoreScope` (`where($table . '.store_id', $tenantContext->id())`) whenever a tenant context is active, and automatically populates `store_id` during model creation.
   - Platform Admin routes explicitly opt out via `withoutGlobalScope(StoreScope::class)` only inside dedicated Platform Admin services.
4. **Layer 4 — Database Constraints & Automated Isolation Tests:**
   - Composite unique constraints (e.g., `UNIQUE(store_id, sku)`, `UNIQUE(store_id, slug)`, `UNIQUE(store_id, email)`) prevent cross-tenant collisions.
   - Dedicated `TenantIsolationTest` suite verifies that Store A tokens cannot read, update, or delete Store B resources even when guessing IDs.

## 4. Concurrency, Inventory & Payment Integrity

- **Inventory Safety:** Order creation and stock deduction run inside `DB::transaction()` using pessimistic locking (`SELECT ... FOR UPDATE` on `product_variants`). Orders attempting to buy more than `stock` fail with HTTP `422` and roll back cleanly—preventing negative stock.
- **Centralized Payment Verification (Midtrans Sandbox MVP):**
  - Both `MIDTRANS_SERVER_KEY` and `MIDTRANS_CLIENT_KEY` live exclusively in backend configuration (`config/services.php` / `.env`)—never stored in frontend `.env` or tenant-accessible database tables.
  - Every `payments` and `payment_events` record stores `store_id` and `order_id` along with a store-traceable `midtrans_order_id` (`STR-{store_id}-{order_number}-{attempt}`).
  - Snap transactions are created server-side from backend-calculated totals. Frontend receives only the transaction `snap_token` / `snap_redirect_url` for customer checkout.
  - Midtrans webhook (`POST /api/v1/webhooks/midtrans`) validates the SHA-512 signature (`hash('sha512', order_id . status_code . gross_amount . server_key)`), performs idempotency checks via `payment_events`, verifies transaction status via Midtrans Status API when required, updates `payments` and `orders` atomically, and restores stock if a pending payment expires/cancels/fails.

## 5. Future Architecture: Merchant-Specific Payments & Per-Tenant Settlement

While the MVP uses centralized platform Midtrans Sandbox credentials for unified onboarding and traceability, the database and service boundaries are designed to support future evolution:

1. **Merchant-Specific Credentials (BYO Gateway):**
   - Introduce a dedicated `store_payment_configs` table (accessible only to backend payment services, never exposed via general store settings serialization) storing `provider`, `merchant_id`, and Laravel-encrypted `server_key_encrypted` / `client_key_encrypted` (`Crypt::encryptString`).
   - Refactor `MidtransService` to accept a `PaymentCredentialsResolver` interface that selects tenant credentials if configured/verified, or falls back to platform aggregator credentials.
2. **Platform-Collected Split Settlement & Payout Ledger:**
   - If Shopily remains the Merchant of Record, introduce `tenant_wallet_entries` (`gross_amount`, `platform_fee_amount`, `gateway_fee_amount`, `net_amount`, `status`: `pending` | `available` | `paid_out`) and `payout_requests` tables.
   - Settle funds into each tenant's available balance upon `settlement`/`capture` webhook confirmation, and integrate Midtrans Iris / disbursement APIs for scheduled or on-demand merchant withdrawals.
