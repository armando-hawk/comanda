# Final Corrective Pass Implementation Plan

> **For agentic workers:** Execute this plan task-by-task with TDD and verification before completion.

**Goal:** Restore administrator inventory-entry authorization and prevent Kitchen from blanking after newly created orders.

**Architecture:** Keep the existing React/Vite, Express, SQLite, session and CSRF architecture. Normalize the kitchen API contract at the server boundary and make the Kitchen renderer defensive for legitimately nullable optional fields. Verify inventory authorization through an isolated authenticated HTTP flow without changing operational data.

**Tech Stack:** React, Vite, JavaScript/JSX, Express, SQLite, Vitest, Testing Library, Playwright when available.

**Spec:** `D:\DesarrolloIA\Codex\attachments\d444be0f-638d-43ad-90e7-1620e9f253c4\Texto pegado.txt`

## Global Constraints

- Do not reset, reseed, delete, or modify the operational SQLite database.
- Preserve authentication, CSRF, role restrictions, inventory validation, unit conversion, FIFO, kitchen capacity, snapshots and transitions.
- Do not redesign the UI or introduce unrelated features/dependencies.
- Do not push, merge, deploy, or change credentials.
- Keep user-facing text in Spanish.

## Review Focus

- Administrator inventory mutation with a current session and CSRF token: the movement persists and stock/history reflect it.
- Cajero inventory mutation: role authorization rejects it even with a valid session.
- Kitchen queue rows from SQLite: `created_at`/`consumption_applied` are normalized before React renders.
- Kitchen orders with `notes = NULL` or empty items: the page remains visible without fabricating data.
- Empty, active, pending, completed, multi-order and refreshed kitchen queues: FIFO/capacity and transitions remain unchanged.

---

### Task 1: Prove inventory authorization and persistence

**Files:**
- Modify: `server/routes/inventory.test.js`
- Inspect: `src/services/api.js`, `src/app/apiStore.js`, `server/auth/middleware.js`, `server/routes/inventory.js`

- [ ] Add an isolated HTTP test that logs in the administrator, obtains CSRF, posts a valid `entrada`, then verifies 201, movement history and recalculated stock after reload.
- [ ] Add a test that omits CSRF and expects 403 `CSRF_INVALID`.
- [ ] Add a test that authenticates a cajero and expects 403 for the same mutation.
- [ ] Run the focused tests and inspect the exact status/code before changing production code.
- [ ] If the valid administrator test fails, trace the token/session at the client and middleware boundary and apply the smallest lifecycle fix.
- [ ] Re-run focused tests and then the inventory route suite.

### Task 2: Normalize kitchen queue contract and protect rendering

**Files:**
- Modify: `server/services/kitchenService.js`
- Modify: `src/pages/kitchen/KitchenPage.jsx`
- Test: `server/services/kitchenService.test.js`
- Test: `src/pages/kitchen/KitchenPage.test.jsx`

- [ ] Add a failing service test asserting queue orders expose `createdAt`, `consumptionApplied`, `paymentStatus`, and other frontend contract names.
- [ ] Add failing React tests for empty queue, raw nullable optional fields, newly eligible pending orders, multiple orders, and transition callbacks.
- [ ] Normalize SQLite columns with explicit aliases in `getKitchenQueue()`; preserve ordering and capacity queries.
- [ ] Make time display tolerate absent/invalid optional timestamps without throwing; keep `notes` and `items` safely nullable.
- [ ] Run focused service and component tests after the minimal fix.

### Task 3: End-to-end regression verification

**Files:**
- Modify only tests if additional coverage is needed.

- [ ] Run authenticated HTTP integration tests for administrator and kitchen roles, including order creation/confirmation and kitchen queue retrieval.
- [ ] Attempt browser verification using `with_server.py --help` first and report actual result.
- [ ] Run `npm test`, `npm run build`, and `git diff --check`.
- [ ] Confirm operational SQLite file was not modified and report branch/commit status.
