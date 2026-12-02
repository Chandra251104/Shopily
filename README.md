# StoreOS — Multi-Tenant E-Commerce SaaS Platform

StoreOS is a multi-tenant e-commerce SaaS platform inspired by Shopify. It enables multiple business owners to register and operate independent online stores—with isolated dashboards, products, categories, inventory, orders, customers, payments, and analytics—from a unified platform.

## Project Status

- **Current Phase:** Phase 1 & Phase 2 (Environment Preparation & System Architecture)
- **Target Stack:** Laravel (REST API + Sanctum), MySQL, Next.js (React, TypeScript, Tailwind CSS), Midtrans Sandbox

## Repository Structure

```text
StoreOS/
├── backend/          # Laravel REST API, multi-tenant isolation, RBAC, Midtrans integration
├── frontend/         # Next.js App Router, Store Admin, Platform Admin, Storefront
├── docs/             # Architecture, ERD, API specifications, setup guides
│   ├── architecture/ # System architecture, ADRs, tech evaluation, multi-tenancy
│   ├── api/          # REST API contracts & Postman collections
│   ├── database/     # Database schema & ERD
│   └── guides/       # Environment check & setup guides
├── tests/            # Cross-service E2E and security verification tests
│   ├── e2e/
│   └── security/
├── config/           # Shared environment & repository configuration templates
└── deploy/           # Docker, Nginx, and deployment configurations
    ├── docker/
    └── nginx/
```

## Documentation Index

- [Environment Audit & Setup Guide](docs/guides/environment-setup.md)
- [Technology Stack Evaluation](docs/architecture/tech-stack-evaluation.md)
- [Multi-Tenant Architecture & ADRs](docs/architecture/multi-tenancy-and-system-design.md)
- [Database Design & ERD](docs/database/database-design.md)
- [REST API & RBAC Specification](docs/api/api-and-rbac-design.md)
- [Development Roadmap](docs/architecture/roadmap.md)
