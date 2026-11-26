# COMANDA V1.2 — Final UI Refinement and Order Amendments Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refinar la interfaz final de V1.2 y añadir modificación/cancelación segura de pedidos sin perder historial, inventario, pagos ni autorizaciones.

**Architecture:** Mantener React/Vite/Express/SQLite. La conciliación se implementará en `orderService.js` dentro de transacciones `BEGIN IMMEDIATE`, usando movimientos compensatorios y tablas aditivas de auditoría. Las cancelaciones se expondrán como estado derivado para no reconstruir la tabla `orders` ni alterar datos existentes.

**Tech Stack:** React 19, JSX, Vite, Express 5, SQLite, Vitest, Testing Library.

**Spec:** `D:\DesarrolloIA\Codex\attachments\769b45f5-c105-498c-9561-0ebb6ee09dc8\Texto pegado.txt`

## Global Constraints

- Preservar `comanda-v1.1`, el commit `d57d395` y toda la funcionalidad V1.2 anterior.
- No resetear, reseedear ni modificar automáticamente la SQLite operativa.
- Mantener textos de interfaz en español.
- No eliminar columnas ni datos históricos de caducidad.
- No crear procesador de reembolsos; bloquear cambios de pedidos pagados con explicación clara.
- Mantener CSRF, sesiones, roles, snapshots, FIFO y consumo transaccional.
- No introducir dependencias innecesarias ni features fuera de alcance.
- Crear solamente el commit final `fix: refine recipe UI and support order amendments and cancellation`.

## Review Focus

- Pedido confirmado en cola: modificar debe reconciliar diferencias sin duplicar salidas ni restauraciones.
- Pedido en preparación/listo: no devolver inventario por defecto y exigir confirmación explícita.
- Pedido pagado: modificación y cancelación deben bloquearse sin alterar pagos.
- Cancelación repetida: debe ser idempotente y no duplicar compensaciones.
- Artículo histórico con caducidad: debe seguir aceptando entradas sin pedir fecha.

### Task 1: Baseline and additive order-audit migration

**Files:**
- Create: `server/db/schema/004_order_amendments.sql`
- Create: `server/db/orderAmendmentsMigration.test.js`
- Modify: `server/db/migrate.test.js`

Add `order_amendments`, `order_inventory_adjustments` and `order_cancellations` with foreign keys, responsible users, reasons, timestamps, JSON details, movement references and idempotent cancellation uniqueness. Use additive migration only; do not alter `orders` constraints.

- [ ] Write migration tests from a representative V1.2 schema.
- [ ] Verify existing orders, items, snapshots, payments and movements remain unchanged.
- [ ] Run focused migration tests.

### Task 2: Order domain reconciliation and lifecycle

**Files:**
- Modify: `server/services/orderService.js`
- Modify: `server/services/kitchenService.js`
- Create/modify: `server/services/orderAmendment.test.js`, `server/services/orderService.test.js`, `server/services/kitchenService.test.js`

Add `modifyOrder(database, orderId, input, user)` and `cancelOrder(database, orderId, input, user)`. Preserve existing product prices/snapshots for unchanged lines; use current catalog/recipe snapshots only for new lines. Reconcile net consumed quantities in base units. For waiting confirmed orders, automatically restore reductions and deduct additions. For `en_preparacion`/`listo`, require acknowledgement and only apply explicit `restoreUnused` entries. Block paid, closed and already-cancelled orders. Record amendments, compensating movements, cancellation reason and status history. Requeue ready orders only when extra preparation is required and respect kitchen capacity.

- [ ] Write failing tests for all review-focus cases and authorization.
- [ ] Run tests to observe expected failures.
- [ ] Implement minimal transactional helpers and service methods.
- [ ] Run focused service tests and verify rollback/idempotency.

### Task 3: Order API, queue and report integration

**Files:**
- Modify: `server/routes/orders.js`
- Modify: `server/services/kitchenService.js`
- Modify: `server/services/reportPdf.js`
- Modify: `server/routes/reports.test.js`
- Modify: `server/routes/orders.test.js`

Expose derived `cancelado`, cancellation metadata and aggregated snapshot requirements in order responses. Add authenticated CSRF-protected `PUT /api/orders/:id` and `POST /api/orders/:id/cancel`. Exclude cancelled orders from active/pending kitchen queues while retaining historical reporting. Include cancellation reason, amendment data and compensating movements in PDF output.

- [ ] Add failing HTTP tests for permissions, CSRF, state transitions, payloads and report data.
- [ ] Implement endpoints and response normalization.
- [ ] Run focused HTTP tests with isolated SQLite.

### Task 4: Remove expiration from active UI and optional backend validation

**Files:**
- Modify: `src/pages/inventory/InventoryPage.jsx`
- Modify: `server/routes/inventory.js`
- Modify: `server/services/inventoryItems.js`
- Modify: `src/pages/inventory/InventoryPage.test.jsx`
- Modify: `server/routes/inventory.test.js`
- Modify: `README.md`, `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`

Remove expiration fields, date inputs, indicators and active documentation claims. Preserve columns/lots and historical values; do not require dates for new entries or edits. Keep high-value, minimum stock, replenishment, presentations and conversions.

- [ ] Add failing tests proving legacy expiration-configured articles accept entries without dates and UI has no expiration controls.
- [ ] Implement removal and preserve stored metadata.
- [ ] Run focused inventory/UI tests.

### Task 5: QuantityInput and recipe editor refinement

**Files:**
- Modify: `src/components/ui/QuantityInput.jsx`
- Modify: `src/components/ui/QuantityInput.test.jsx`
- Modify: `src/styles/global.css`
- Modify: `src/pages/recipes/RecipesPage.jsx`
- Modify: `src/pages/recipes/RecipesPage.test.jsx`

Hide native number spinners while retaining editable inputs and custom ±1 controls. Remove the order-consumption presentation panel, widen the recipe editor, stack rows on narrow screens, and render exactly one visible unit representation: a selector for weight/volume and a static/custom label for count.

- [ ] Add failing UI tests for native-spinner suppression class, panel removal, unit selectors and count labels.
- [ ] Implement CSS and component/page changes.
- [ ] Run focused frontend tests and production build check.

### Task 6: Order editing/cancellation UI and API store

**Files:**
- Create: `src/pages/cashier/OrderAmendmentModal.jsx`
- Create: `src/pages/cashier/OrderAmendmentModal.test.jsx`
- Modify: `src/pages/cashier/CashierPage.jsx`
- Modify: `src/services/api.js`
- Modify: `src/app/apiStore.js`
- Modify: `src/test/fixtures.js`
- Modify: relevant frontend tests

Add `Modificar` and `Cancelar` actions to eligible recent orders. The modal preserves current order items, notes, discount and status; supports add/remove/quantity changes and cancellation reason. For preparation-started orders, acknowledgement is required and unused-ingredient restoration is opt-in per snapshot requirement. Paid/closed/cancelled orders show clear restrictions.

- [ ] Add failing component/API/store tests.
- [ ] Implement explicit save/cancel actions and Spanish consequences.
- [ ] Run focused frontend tests.

### Task 7: Full regression, browser attempt, documentation and checkpoint

**Files:**
- Modify: documentation only where final behavior requires it.

- [ ] Run `npm test`.
- [ ] Run `npm run build`.
- [ ] Run `git diff --check`.
- [ ] Attempt browser checks; report if Chromium/Playwright is unavailable.
- [ ] Review status, tags, databases and generated artifacts.
- [ ] Create local commit `fix: refine recipe UI and support order amendments and cancellation`.
- [ ] Do not create `comanda-v1.2`, push, merge or deploy.
