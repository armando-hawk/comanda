# Restaurant Management System Functional and UI Refinement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refine the existing vanilla restaurant application into a clearer, more operationally useful demonstration while preserving the LocalStorage repository and inventory-consumption engine.

**Architecture:** Keep the current Vite + native ES modules + DOM-renderer architecture. Add pure domain helpers for discounts, inventory statuses, alerts, categories, and recipe validation; expose the smallest necessary store actions; then update pages and the shell to consume those helpers without introducing React, a backend, or new runtime dependencies.

**Tech Stack:** Vanilla JavaScript, HTML5 DOM APIs, CSS3, Vite, Vitest, Playwright browser checks where available.

**Spec:** User-provided pasted specification, `Texto pegado.txt` — Restaurant Management System — Functional and UI Refinement.

## Global Constraints

- Keep the application primarily HTML5, CSS3, and vanilla JavaScript.
- Preserve the indigo identity, Spanish UI copy, responsive layout, and existing modules.
- Preserve the LocalStorage repository and current order-confirmation inventory deduction timing.
- Do not configure PostgreSQL, Supabase, authentication, credentials, or backend endpoints.
- Do not add unnecessary dependencies or perform a framework migration.
- Do not invent real restaurant business data.
- Keep demo-only reset utilities isolated from the production-oriented Administration screen.

## Review Focus

- A discount must never be negative or greater than the current subtotal; its total must not affect inventory consumption. Test pure calculation and the cashier flow.
- Recipe lines must reference existing inventory, use positive quantities, use compatible units, and reject duplicates. Test validation errors and save behavior.
- Inventory at, below, zero, or below zero relative to its threshold must receive distinct statuses. Test calculations with movements and inconsistent seed data.
- Navigation and shell state must survive rerenders without leaking the clock timer or losing sidebar accessibility. Test routes, collapse/expand, and clock presence.
- Existing order confirmation must still deduct grouped recipe consumption exactly once. Retain and extend the current store regression tests.

---

### Task 1: Domain helpers and store state

**Files:**
- Create: `src/utils/orders.js`
- Create: `src/utils/alerts.js`
- Modify: `src/utils/inventory.js`
- Modify: `src/utils/format.js`
- Modify: `src/app/store.js`
- Modify: `src/mocks/demoData.js`
- Test: `src/utils/orders.test.js`
- Test: `src/utils/inventory.test.js`
- Test: `src/utils/alerts.test.js`
- Test: `src/app/store.test.js`

**Interfaces:**
- Produce pure helpers for `calculateDiscount(subtotal, discount)`, `getOrderTotals(items, discount)`, `getStockStatus(current, minimum)`, `getInventoryStatus(item, stock)`, `getOperationalAlerts(data)`, `getCategories(products)`, and `validateRecipeLines(lines, ingredients)`.
- Extend stored data with categories, settings/banner, and cashier shift state while keeping old demo data loadable through defaults.
- Add store actions for `startShift`, `endShift`, category CRUD/assignment, and recipe-save validation; keep `confirmOrder` and consumption semantics intact.

- [ ] Write failing tests for discount bounds/rounding, category uniqueness, stock statuses, alert deduplication, recipe validation, and shift persistence.
- [ ] Run the focused Vitest files and confirm the new assertions fail for the expected missing behavior.
- [ ] Implement the minimal pure helpers and store actions, including backward-compatible defaults for existing LocalStorage data.
- [ ] Run the focused tests, then the complete `npm test` suite.

### Task 2: Recipe editor redesign

**Files:**
- Modify: `src/pages/Recetas.js`
- Modify: `src/styles/global.css`
- Modify: `src/components/ui.js`
- Test: `src/utils/alerts.test.js` or a focused recipe validation test from Task 1

**Interfaces:**
- Consume `validateRecipeLines` and the existing conversion/calculation helpers.
- Render two product groups: products without recipes and products with recipes; select a product into a dedicated editor panel.

- [ ] Add/adjust validation tests for nonexistent inventory references, zero/negative quantities, incompatible units, and duplicate items.
- [ ] Implement the two-list desktop layout and stacked mobile layout with field-level error text and inventory-only selects.
- [ ] Preserve editing existing recipes and explain that deduction happens once at order confirmation.
- [ ] Run tests and inspect the rendered recipe flow in a browser.

### Task 3: Catalog categories and product editing

**Files:**
- Modify: `src/pages/Catalogo.js`
- Modify: `src/app/store.js`
- Modify: `src/styles/global.css`
- Test: `src/app/store.test.js`

**Interfaces:**
- Consume category helpers/actions from Task 1.
- Keep product fields name, category, price, availability, description; reject missing names, invalid prices, and duplicate category names.

- [ ] Add failing store tests for category creation/editing/deletion safeguards and product update validation.
- [ ] Implement a compact category management area and conservative deletion behavior for referenced categories.
- [ ] Improve the product modal feedback and keep demonstration products unchanged.
- [ ] Run tests and exercise create/edit/filter flows in the browser.

### Task 4: Inventory thresholds and organization

**Files:**
- Modify: `src/pages/Inventario.js`
- Modify: `src/utils/inventory.js`
- Modify: `src/styles/global.css`
- Test: `src/utils/inventory.test.js`

**Interfaces:**
- Consume status helpers from Task 1.
- Present ingredients, supplies, stock status, movement history, and replenishment attention through filters/tabs rather than extra screens.

- [ ] Add failing tests for normal, replenishment-required, out-of-stock, and negative-stock cases.
- [ ] Implement consistent badges, warning copy, and a configurable minimum-stock field in the item form if the existing UI supports item editing.
- [ ] Limit warning summaries to items at/below minimum and make negative stock explicit.
- [ ] Run tests and verify responsive table/filter behavior.

### Task 5: Cashier discounts, shifts, and category filters

**Files:**
- Modify: `src/pages/CajaPedidos.js`
- Modify: `src/components/layout.js`
- Modify: `src/utils/format.js`
- Modify: `src/styles/global.css`
- Test: `src/utils/orders.test.js`
- Test: `src/app/store.test.js`

**Interfaces:**
- Consume order-total and category helpers plus shift actions from Task 1.
- Render subtotal, discount, final total, a bounded manual discount input, compact horizontal category chips, and active-shift controls.

- [ ] Add failing tests for discount UI-state calculations and shift start/end timestamps.
- [ ] Implement the cashier flow without restricting unrelated module testing when no shift is active.
- [ ] Keep discount data on the order only if needed for display/persistence and never pass it into inventory consumption.
- [ ] Run automated tests and browser-check category filtering, discount validation, order creation, and shift controls.

### Task 6: Dashboard operational overview

**Files:**
- Modify: `src/pages/Dashboard.js`
- Modify: `src/components/layout.js`
- Modify: `src/styles/global.css`
- Test: `src/app/router.test.js`

**Interfaces:**
- Consume stock/alert/order helpers and router navigation.
- Make the four overview cards keyboard-accessible links with relevant routes/filters; add recent orders, deduplicated alerts, scrollable activity, useful-only shortcuts, and a locally selected banner style.

- [ ] Add route/filter assertions for dashboard card destinations where the router supports them.
- [ ] Implement current-date/time-safe Spanish labels instead of a stale hard-coded dashboard date.
- [ ] Add operational alert rendering and hide healthy stock from the warning section.
- [ ] Run browser checks for card navigation, visible focus, scrolling activity, and banner selection.

### Task 7: Shell clock and collapsible sidebar

**Files:**
- Modify: `src/components/layout.js`
- Modify: `src/styles/global.css`
- Modify: `src/ui/icons.js` only if a suitable existing icon is unavailable

**Interfaces:**
- Keep `renderShell(store, route, renderPage)` compatible with `main.js`.
- Add a cleanup-aware clock and an expanded/collapsed sidebar state with accessible labels/tooltips and preserved mobile behavior.

- [ ] Implement the clock update lifecycle so rerenders do not accumulate intervals.
- [ ] Implement desktop collapse/expand and mobile open/close with keyboard-visible states and usable touch targets.
- [ ] Run browser checks at desktop and narrow viewport sizes.

### Task 8: Administration, login prototype, and documentation

**Files:**
- Create: `src/pages/Acceso.js`
- Modify: `src/app/router.js`
- Modify: `src/main.js`
- Modify: `src/pages/Administracion.js`
- Modify: `src/components/layout.js`
- Modify: `src/styles/global.css`
- Modify: `docs/ARCHITECTURE.md`
- Modify: `docs/DECISIONS.md`
- Modify: `docs/ROADMAP.md`

**Interfaces:**
- Add a polished but clearly non-authenticating login/registration prototype; no passwords are stored and registration remains disabled.
- Remove reset/persistence/demo-only controls from visible Administration and replace them with a future-features placeholder.

- [ ] Add route and rendered-copy checks for the disabled registration and future administration scope.
- [ ] Implement the prototype and documentation without touching repository or authentication infrastructure.
- [ ] Run the complete test suite and browser checks.

### Task 9: Final verification and review

**Files:**
- No new implementation files; inspect all changed files and generated output.

- [ ] Run `npm test` and record the complete result.
- [ ] Run `npm run build` and record the complete result.
- [ ] Run the webapp-testing helper with `--help`, then browser-level smoke tests for navigation, forms, inventory, recipes, discounts, shifts, and responsive layouts.
- [ ] Review the diff, confirm no database/auth/environment changes, confirm Spanish UI copy, and confirm `git status`.
- [ ] Report changed files, implemented/deferred features, tests, build, branch, limitations, and next phase.
