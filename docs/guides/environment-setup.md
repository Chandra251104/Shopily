# StoreOS Environment Audit & Setup Guide

## 1. macOS Environment Audit (Phase 1)

Audit executed on the development machine:

| Component | Status | Observed Version / Detail | Path / Notes |
| :--- | :--- | :--- | :--- |
| Operating System | Ready | macOS 26.5.2 (Build `25F84`, `arm64`) | Apple Silicon |
| PHP | Ready | `8.5.5` (CLI, NTS, Zend OPcache) | `/opt/homebrew/bin/php` |
| PHP Extensions | Ready (Core/MySQL) | `bcmath`, `ctype`, `curl`, `dom`, `fileinfo`, `gd`, `intl`, `mbstring`, `pdo_mysql`, `pdo_sqlite`, `openssl`, `pcntl`, `sodium`, `xml`, `zip` | `redis` PHP extension not installed |
| Composer | Ready | `2.9.7` | `/opt/homebrew/bin/composer` |
| Node.js | Ready | `v26.4.0` | `/opt/homebrew/bin/node` |
| npm | Ready | `11.17.0` | `/opt/homebrew/bin/npm` |
| MySQL | Installed (Stopped) | `9.6.0` (`arm64`, Homebrew) | `/opt/homebrew/bin/mysql`; `brew services` status: `none` |
| Git | Ready (Needs Identity) | `2.50.1 (Apple Git-155)` | `/usr/bin/git`; no `~/.gitconfig` found |
| Redis | Not Installed | — | `redis-server` and `phpredis` absent |
| GitHub CLI (`gh`) | Not Installed | — | Not required for local development |
| Docker | Not Installed | — | Native Homebrew PHP/Node/MySQL used locally |

## 2. Identified Missing Configuration & Preparation Notes

1. **MySQL Service Not Running:** `mysql` is installed via Homebrew (`9.6.0`) with existing databases in `/opt/homebrew/var/mysql` (`ecommerce_db`, `klinik`, `rsia_latihan`, `rsni_test`). It must be started safely (`brew services start mysql`) and a dedicated `storeos` database created during Phase 3 without altering existing schemas.
2. **Git Author Identity:** No global `~/.gitconfig` exists yet. Before creating commits (when approved), configure `user.name` and `user.email` locally inside the repository (`git config user.name` / `git config user.email`).
3. **Redis Not Installed:** Neither `redis-server` nor `phpredis` is present. Laravel will be configured to use the `database` driver for cache, sessions, and queues during initial development (see [Technology Stack Evaluation](../architecture/tech-stack-evaluation.md)).
4. **Midtrans Sandbox Keys:** Required during Phase 5 integration (`MIDTRANS_MERCHANT_ID`, `MIDTRANS_CLIENT_KEY`, `MIDTRANS_SERVER_KEY`).
