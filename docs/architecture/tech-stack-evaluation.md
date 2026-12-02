# Technology Stack Evaluation & Compatibility Analysis

This document evaluates every proposed technology against the local macOS environment (`PHP 8.5.5`, `Node v26.4.0`, `MySQL 9.6.0`) and StoreOS requirements before starting Phase 3 implementation.

## 1. Backend Stack

### PHP 8.5.5 + Laravel (Recommended: Laravel 12.x / latest 12/13 supporting PHP 8.5)
- **Compatibility:** Composer `2.9.7` and PHP `8.5.5` are installed with all required Laravel extensions (`bcmath`, `ctype`, `curl`, `dom`, `fileinfo`, `mbstring`, `openssl`, `pdo_mysql`, `tokenizer`, `xml`, `zip`). Note that PHP `8.5` is a bleeding-edge runtime; during Phase 3 initialization we must verify that every third-party Composer package (e.g., Midtrans SDK or Sanctum) installs cleanly without PHP 8.5 deprecation/version-constraint conflicts.
- **Role:** REST API, multi-tenant scoping, RBAC, inventory transactions, Midtrans webhook verification, analytics aggregation.

### MySQL 9.6.0
- **Compatibility:** MySQL `9.6.0` (`mysqlnd` + `pdo_mysql`) is available natively via Homebrew. Laravel's MySQL driver is compatible with MySQL 8.x/9.x, though we should avoid deprecated MySQL-specific SQL modes and configure strict mode (`strict => true`) and InnoDB with `utf8mb4_unicode_ci`.
- **Role:** Primary relational store with ACID transactions (critical for order placement, stock decrement, and payment reconciliation).

### Laravel Sanctum
- **Compatibility:** First-party Laravel package, zero external daemon dependencies.
- **Role:** Stateless Bearer API token authentication for decoupled Next.js frontend clients (Platform Admin, Store Owner/Staff, Customer), combined with explicit token abilities and backend middleware/policies.

### REST API (Versioned `/api/v1`)
- **Recommendation:** Use clean JSON REST APIs with Laravel API Resources, Form Requests, consistent error envelopes, and strict tenant resolution middleware. No GraphQL or gRPC needed—REST fits Laravel + Next.js + Postman testing cleanly without overengineering.

## 2. Frontend Stack

### Next.js (App Router) + React + TypeScript + Tailwind CSS
- **Compatibility:** Node.js `v26.4.0` and npm `11.17.0` are installed. Next.js 15/16 (App Router) with React 19, TypeScript, and Tailwind CSS v4 works well, though during Phase 4 setup we should verify Next.js/ESLint native dependencies build cleanly on Node `v26.4.0`.
- **Role:** Single Next.js frontend serving three clean route groups:
  - `/store/[slug]/...` — Public customer storefront, cart, checkout, order tracking
  - `/admin/...` — Store Owner / Store Staff dashboard (Shopify-style admin)
  - `/platform/...` — Super Admin / Platform SaaS management dashboard

## 3. Payment Gateway

### Midtrans Sandbox
- **Compatibility:** Can be integrated via Midtrans official PHP SDK (`midtrans/midtrans-php`) or direct Laravel `Http` client calls to Midtrans Snap API (`https://app.sandbox.midtrans.com/snap/v1/transactions`) and Status API (`https://api.sandbox.midtrans.com/v2/{order_id}/status`).
- **Recommendation:** Wrap Midtrans calls behind a clean `PaymentGatewayService` using Laravel's `Http` client (with `midtrans/midtrans-php` evaluated at Phase 3/5 install for PHP 8.5 compatibility). Using Laravel's `Http` client gives full control over timeouts, retries, logging, HTTP faking in automated tests, and strict SHA-512 webhook signature verification (`SHA512(order_id + status_code + gross_amount + ServerKey)`), without relying on legacy SDK patterns.

## 4. Supporting Tools Evaluation (What Is Needed vs. Deferred)

| Tool | Decision | Reasoning & Recommendation |
| :--- | :--- | :--- |
| **Redis** | **Deferred for Initial MVP (Optional Upgrade)** | `redis-server` and `phpredis` are not installed on this machine. For MVP and single-node development, Laravel's `database` driver for `CACHE_STORE`, `SESSION_DRIVER`, and `QUEUE_CONNECTION` provides reliable caching and background jobs without adding a separate daemon or Homebrew dependency. We will keep cache/queue access abstracted through Laravel facades (`Cache`, `Queue`) so switching to Redis later is a 3-line `.env` change. |
| **PHPUnit vs. Pest** | **PHPUnit (Default) or Pest v3/v4** | PHPUnit ships built-in with Laravel and has zero PHP 8.5 compatibility risk. Pest is expressive and runs on top of PHPUnit; during Phase 3 `composer create-project`, we will use **PHPUnit** (or Pest if its latest release installs cleanly on PHP 8.5.5) for unit, feature, API, and tenant-isolation tests. |
| **Postman** | **Collection Export Only** | Provide a versioned Postman collection JSON in `docs/api/` so all endpoints can be manually inspected alongside automated API tests. |
| **Git & GitHub** | **Local Git Now, Remote Later** | Local Git repository initialized. Remote GitHub push (`gh` / `git push`) will not be performed without Product Owner approval. |
