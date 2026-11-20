# SQLite Production Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a persistent Express/SQLite backend with secure role-aware workflows while preserving the existing vanilla frontend and inventory business rules.

**Architecture:** Keep Vite and native DOM pages on the frontend, but move operational data behind an API client. Add a modular Node/Express server with migrations, a database adapter, services, validation, session authentication, authorization middleware, and transactional order/kitchen workflows. LocalStorage remains limited to harmless UI preferences and is never authoritative for users, orders, inventory, recipes, shifts, or settings.

**Tech Stack:** Node.js, Express, SQLite, `better-sqlite3`, `express-session`, `bcryptjs`, Vitest, Playwright where available, vanilla JavaScript and Vite.

**Spec:** User-provided pasted specification, `Texto pegado.txt` — Restaurant Management System — Production-Oriented Functional Implementation.

## Global Constraints

- Do not rebuild the application from scratch.
- Do not introduce React, Supabase, PostgreSQL, or another frontend framework.
- The browser must never connect directly to SQLite.
- Do not commit runtime databases, session secrets, credentials, or `.env` files.
- Preserve the existing indigo UI and Spanish interface copy.
- Do not import old demo data automatically; seed only through an explicit command.
- Use integer minor currency units and parameterized SQL.
- Preserve order confirmation as the inventory deduction boundary, but make it atomic and server-authoritative.

## Review Focus

- A failed confirmation must leave every inventory item unchanged, including missing recipes, incompatible units, and insufficient stock.
- Two simultaneous confirmations must not oversell stock or exceed kitchen capacity.
- A cashier cannot open/authorize a shift or access administrator endpoints even if navigation is manually edited.
- Restarting the server preserves SQLite data and does not reseed or erase records.
- Historical order meaning must remain stable after recipes, products, or settings change.

---

### Task 1: Backend foundation and safe configuration

**Files:**
- Modify: `package.json`, `package-lock.json`, `.gitignore`, `README.md`
- Create: `server/index.js`, `server/app.js`, `server/config.js`, `server/errors.js`
- Test: `server/app.test.js`

- [ ] Add minimal runtime dependencies and scripts: `server`, `db:init`, `db:seed`, and backend test commands.
- [ ] Create Express app construction separately from server listening so tests use an isolated app.
- [ ] Add JSON parsing, safe error responses, health endpoint, and environment-driven database/session configuration.
- [ ] Verify the server starts without exposing the database file as static content.

### Task 2: SQLite migrations, schema, seed, and data access

**Files:**
- Create: `server/db/migrate.js`, `server/db/connection.js`, `server/db/schema/001_initial.sql`, `server/db/seed.js`, `server/db/repositories/*.js`
- Create: `server/db/*.test.js`
- Modify: `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/ROADMAP.md`

- [ ] Define normalized tables for users/roles, settings, shifts, categories, products, inventory items/lots/movements, recipes/ingredients/snapshots, orders/items/payments/status history, and replenishment requests.
- [ ] Add foreign keys, unique constraints, useful indexes, migration tracking, and integer currency columns.
- [ ] Make initialization idempotent and seed data explicit and development-only.
- [ ] Test migration idempotence, foreign-key enforcement, parameterized persistence, and restart persistence with a temporary SQLite file.

### Task 3: Authentication, sessions, roles, and authorization

**Files:**
- Create: `server/auth/passwords.js`, `server/auth/session.js`, `server/auth/middleware.js`, `server/routes/auth.js`, `server/routes/users.js`, `server/controllers/auth.js`, `server/validation/auth.js`
- Test: `server/auth/*.test.js`

- [ ] Implement bcrypt password hashing, server-side session cookies, secure cookie settings, logout, and first-run administrator bootstrap without public default credentials.
- [ ] Implement role checks for administrator, cashier, and kitchen at the API boundary.
- [ ] Return 401/403 consistently and test direct unauthorized endpoint access, not only hidden navigation.
- [ ] Add CSRF protection for session-authenticated mutations using the minimal appropriate mechanism for this app.

### Task 4: Core REST APIs and API client

**Files:**
- Create: `server/routes/*.js`, `server/controllers/*.js`, `server/services/*.js`, `server/validation/*.js`
- Create: `src/services/api.js`, `src/services/apiRepository.js`
- Modify: `src/services/repository.js`, `src/app/store.js`, `src/main.js`
- Test: `server/api/*.test.js`, `src/services/api.test.js`

- [ ] Add authenticated endpoints for categories/products, inventory, recipes, settings, shifts, orders, kitchen, payments, and replenishment requests.
- [ ] Map Spanish-safe validation errors to consistent JSON responses.
- [ ] Replace operational reads/writes in the store with API calls; keep LocalStorage only for sidebar/banner preferences.
- [ ] Add loading/error states without breaking existing page renderers.

### Task 5: Atomic inventory, orders, payments, and policy workflow

**Files:**
- Create: `server/services/orderService.js`, `server/services/inventoryService.js`, `server/services/paymentService.js`
- Modify: `server/db/repositories/orderRepository.js`, `server/db/repositories/inventoryRepository.js`
- Test: `server/services/orderService.test.js`

- [ ] Validate recipes, inventory references, unit compatibility, complete stock, integer/decimal precision, and discount bounds before mutation.
- [ ] Snapshot recipe quantities/units into confirmed order lines.
- [ ] Execute order creation, payment-policy checks, idempotency, inventory movement creation, and status history in one SQLite transaction.
- [ ] Test rollback on every validation failure, repeated confirmation, insufficient stock, and concurrent confirmations.

### Task 6: Authorized shifts, kitchen FIFO, and capacity

**Files:**
- Create: `server/services/shiftService.js`, `server/services/kitchenService.js`, `server/routes/shifts.js`, `server/routes/kitchen.js`
- Modify: `src/pages/Cocina.js`, `src/pages/CajaPedidos.js`, `src/pages/Administracion.js`
- Test: `server/services/shiftService.test.js`, `server/services/kitchenService.test.js`

- [ ] Move shift authorization and assignment to administrator APIs; restrict cashier operations to assigned active shifts.
- [ ] Implement FIFO ordering by server timestamps, atomic capacity checks, valid transitions, history records, and authorized reopening/requeue.
- [ ] Keep completed orders in history and expose read-only recipe snapshots to kitchen users.
- [ ] Test capacity under concurrent transitions and role-specific access.

### Task 7: Inventory lifecycle and replenishment requests

**Files:**
- Create: `server/services/inventoryLifecycleService.js`, `server/routes/replenishment.js`
- Modify: `src/pages/Inventario.js`, `src/pages/CajaPedidos.js`, `src/utils/inventory.js`
- Test: `server/services/inventoryLifecycleService.test.js`

- [ ] Support optional expiration tracking/lots, high-value item confirmation, unit-aware quantity precision, and authorized inventory movements.
- [ ] Populate movement selection from API data and preserve the selected item/unit.
- [ ] Add cashier replenishment requests that never mutate stock until an administrator records a movement.
- [ ] Add contextual expired/high-value/insufficient-stock warnings and remove the notification center.

### Task 8: Frontend role flows and search stability

**Files:**
- Modify: `src/components/layout.js`, `src/pages/*.js`, `src/utils/*.js`, `src/styles/global.css`
- Create: `src/services/session.js`, `src/pages/Login.js`
- Test: `src/pages/*.test.js`, browser smoke tests

- [ ] Replace the temporary role selector with authenticated session state and authorized navigation.
- [ ] Fix search focus/caret stability by preserving input state or updating results without replacing the active control.
- [ ] Keep cashier, kitchen, recipe, inventory, settings, empty, loading, and error states clear in Spanish.
- [ ] Remove notification-center UI while retaining contextual safety warnings.

### Task 9: End-to-end verification and documentation

**Files:**
- Modify: `README.md`, `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/ROADMAP.md`
- Create: `tests/e2e/*.py` or equivalent browser tests

- [ ] Run unit/integration tests against a separate test SQLite database.
- [ ] Run migration, seed, server, frontend build, and restart-persistence checks.
- [ ] Run browser-level login, role, cashier, inventory, recipe, order, kitchen, and responsive checks where tooling permits.
- [ ] Review for credentials/database files, SQL parameterization, authorization coverage, and data-integrity risks.
- [ ] Report implemented work, deferred work, known limitations, test/build/browser results, startup/database commands, branch, and status.
