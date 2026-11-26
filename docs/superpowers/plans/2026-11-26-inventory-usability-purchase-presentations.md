# COMANDA V1.2 — Inventory Usability and Purchase Presentations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make inventory article management, purchase presentations, quantity controls, recipes and administration clearer for restaurant staff while preserving SQLite persistence, role permissions and transactional order consumption.

**Architecture:** Keep the existing React/Vite + Express + SQLite architecture. Add one idempotent SQLite migration for item display metadata and purchase-presentation metadata, centralize server-side item validation/normalization, and reuse the existing `convertUnit`, `stockFor` and order transaction paths. Extend the existing Inventory and Recipes pages with focused forms and a shared quantity control instead of redesigning the application.

**Tech Stack:** React 19, JSX, Vite, Express 5, Node `node:sqlite`, SQLite migrations, Vitest, React Testing Library, Playwright when available.

**Spec:** `D:\DesarrolloIA\Codex\attachments\0bf5ee64-4b3a-4db1-8f29-ee6883a0e61c\Texto pegado.txt`

## Global Constraints

- Preserve the existing indigo design system, responsive layout and Spanish interface text.
- Preserve SQLite, server-side sessions, CSRF protection and role authorization.
- Do not reset, reseed, delete or reinterpret operational data.
- Preserve existing inventory deduction policy: consumption is transactional and idempotent on order confirmation.
- Weight converts only `g`/`kg`; volume converts only `ml`/`L`; count arithmetic stays item-specific and canonicalized to `pza`.
- Purchase presentations are optional, one default per item, and are normalized before creating movements.
- Do not add suppliers, purchase orders, expenses, warehouses, barcodes, dashboards or a new order type.
- Do not create `comanda-v1.2` until the user confirms manual acceptance tests; create only the requested local feature commit.

## Review Focus

- Existing rows without new metadata must migrate with unchanged stock and remain editable only through compatible fields; pin in migration/API tests.
- A package/bottle/sack entry must normalize to base units while retaining historical presentation metadata; pin in inventory route tests.
- Count labels such as `rebanadas` must change display only, never conversion arithmetic; pin in unit, recipe and order tests.
- Fractional weight/volume input must remain valid while count values reject fractions; pin in validation and component tests.
- Failed initial movement or incompatible family change must leave the database unchanged; pin in transaction/authorization tests.

---

### Task 0: Baseline and test-run stability

**Files:**
- Modify only if required: `vitest.config.js`
- Test: existing server HTTP tests and full `npm test`

**Interfaces:**
- Produces a documented baseline. If the existing 5-second Vitest timeout is the only cause of isolated HTTP tests expiring under worker contention, set a test-only `testTimeout` of 15000 ms; do not change application timeouts.

- [ ] Reproduce the baseline failure and verify the same tests pass in isolation.
- [ ] If confirmed as test-run contention, make only the test-timeout configuration change.
- [ ] Run the affected tests and then full `npm test`; record counts before V1.2 implementation.

### Task 1: Versioned inventory metadata migration

**Files:**
- Create: `server/db/schema/003_inventory_item_metadata.sql`
- Modify: `server/db/migrate.test.js`
- Test: `server/db/inventoryMetadataMigration.test.js`

**Interfaces:**
- Adds nullable/default-compatible fields to `inventory_items`: `count_label_singular`, `count_label_plural`, `purchase_presentation_name`, `purchase_presentation_quantity`.
- Adds nullable historical fields to `inventory_movements`: `purchase_presentation_name`, `purchase_presentation_quantity`, `purchase_presentation_units`.
- Existing rows receive `pieza`/`piezas` defaults and null purchase presentation values; no stock-changing UPDATE is allowed.

- [ ] Write tests against an isolated pre-migration-shaped database for idempotence, defaults, preserved IDs, quantities, recipes and movements.
- [ ] Run the migration tests red.
- [ ] Implement the SQL migration with the existing filename-based migration runner.
- [ ] Run migration tests green twice against the same database.

### Task 2: Server inventory domain validation and normalization

**Files:**
- Create: `server/services/inventoryItems.js`
- Modify: `server/services/units.js`
- Test: `server/services/inventoryItems.test.js`, `server/services/units.test.js`

**Interfaces:**
- `measurementFamilyForBaseUnit(baseUnit) -> 'peso' | 'volumen' | 'unidades'`.
- `baseUnitForFamily(family) -> 'g' | 'ml' | 'pza'`.
- `unitOptionsForItem(item) -> Array<{ value: string, label: string }>` using Spanish labels and item-specific count labels.
- `validateInventoryItemInput(input, existingItem?) -> normalized item metadata or throws AppError`.
- `normalizeMovementInput(item, input) -> { quantity, unit, purchasePresentationName?, purchasePresentationQuantity?, purchasePresentationUnits? }`.
- Valid count presentation quantities are whole numbers; weight/volume values use the existing precision rules.

- [ ] Write failing tests for ingredient/supply, all three families, duplicate names, negative values, invalid families, custom count labels, compatible/incompatible presentation quantities and decimal rules.
- [ ] Run the domain tests red.
- [ ] Implement the smallest shared validation/normalization layer; keep `convertUnit` as the arithmetic authority.
- [ ] Run domain tests green and verify existing `g`/`kg`, `ml`/`L`, `pza`/`pieza` behavior remains unchanged.

### Task 3: Inventory article and movement API

**Files:**
- Modify: `server/routes/inventory.js`, `server/index.js` only if route mounting changes
- Test: `server/routes/inventory.test.js`

**Interfaces:**
- `POST /api/inventory/items` — administrator only; creates an article and optional initial entry in one transaction.
- `PUT /api/inventory/items/:id` — administrator only; edits name, labels, minimum, high-value, expiration and presentation metadata; rejects incompatible family/base-unit changes when historical references exist.
- `POST /api/inventory/movements` accepts direct compatible units or `{ purchasePresentation: true, quantity: packages }`, stores normalized movement quantities and historical presentation metadata.
- `GET /api/inventory` returns `measurementFamily`, `baseUnit`, `countLabelSingular`, `countLabelPlural`, and optional `purchasePresentation` without removing existing aliases.

- [ ] Add failing HTTP tests for article creation, all families, supplies, duplicate names, permissions, initial stock movement, rollback, presentation conversions, direct entry, high-cost/expiration validation and incompatible edits.
- [ ] Run focused route tests red.
- [ ] Implement authorization, CSRF, transaction boundaries and response normalization without changing order consumption policy.
- [ ] Run focused route tests green; assert row/movement counts and stock before/after failures.

### Task 4: API/store data contracts

**Files:**
- Modify: `src/services/api.js`, `src/app/apiStore.js`, `src/test/fixtures.js`
- Test: `src/services/api.test.js`, `src/app/apiStore.test.js`

**Interfaces:**
- Add `api.createInventoryItem(item)`, `api.updateInventoryItem(id, item)`, and preserve `api.addMovement` with presentation fields.
- Normalize inventory items into `baseUnit`, `unit` (canonical arithmetic unit), `unitLabel`, `measurementFamily`, count labels and purchase presentation fields.
- Preserve existing `ingredients`, `movements`, actions and role-aware data loading.

- [ ] Write failing tests for request payloads, returned metadata and legacy fixture compatibility.
- [ ] Run focused frontend tests red.
- [ ] Implement the API/store boundary with no LocalStorage additions.
- [ ] Run focused frontend tests green.

### Task 5: Shared accessible quantity control

**Files:**
- Create: `src/components/ui/QuantityInput.jsx`
- Modify: `src/styles/global.css`
- Test: `src/components/ui/QuantityInput.test.jsx`

**Interfaces:**
- `<QuantityInput value onChange min allowZero integer aria-label unitFamily />` renders a labeled numeric input plus accessible `Disminuir` and `Aumentar` buttons.
- Buttons change by exactly `1`; manual decimal text remains possible for `peso`/`volumen`; `unidades` rejects/normalizes fractional values in validation, not by silently truncating.

- [ ] Write failing interaction tests for keyboard/manual decimals, +/- one behavior, count whole-number behavior, disabled state and accessible names.
- [ ] Run component tests red.
- [ ] Implement the compact control with visible focus, no layout shift and responsive styling.
- [ ] Run component tests green.

### Task 6: Inventory page and administration visual refinement

**Files:**
- Modify: `src/pages/inventory/InventoryPage.jsx`, `src/pages/inventory/InventoryPage.test.jsx`, `src/pages/administration/AdministrationPage.jsx`, `src/pages/administration/AdministrationPage.test.jsx`, `src/styles/global.css`

**Interfaces:**
- Administrators see `+ Nuevo artículo`; cashiers do not.
- Article modal supports conditional family fields, initial stock, minimum, flags and optional presentation.
- Movement modal supports direct/presentation entry, conversion preview, expiration/high-cost confirmation and `Entrada` remains the primary action.
- Inventory rows show classification, formatted human-readable stock/unit, minimum, status, indicators and actions; admin can edit safe metadata.
- Administration user and shift rows use separate block-level name/email/role/status/time/action regions and remain usable below 600px.

- [ ] Add failing RTL tests for admin-only new article action, conditional fields, conversion preview, package submission, count/decimal controls, no incompatible fields, and improved administration row structure/responsiveness.
- [ ] Run focused page tests red.
- [ ] Implement page behavior using existing components and shared indigo tokens; do not redesign other modules.
- [ ] Run focused page tests green.

### Task 7: Recipe unit selection and display labels

**Files:**
- Modify: `src/pages/recipes/RecipesPage.jsx`, `src/utils/alerts.js`, `src/utils/conversions.js`, `src/pages/recipes/RecipesPage.test.jsx`, `src/utils/conversions.test.js`

**Interfaces:**
- Each recipe line selects item, quantity and compatible unit options.
- Weight offers `g`/`kg`; volume offers `ml`/`L`; count offers canonical `pza` rendered with the selected item’s label.
- Changing item resets a previously incompatible unit; count recipes reject fractions; decimal weight/volume remains valid.
- Backend recipe validation consumes canonical units and stores snapshots unchanged in arithmetic meaning.

- [ ] Write failing tests for family options, custom labels (`rebanadas`, `tiras`), reset behavior, duplicate articles, whole count values and decimal weight/volume.
- [ ] Run recipe tests red.
- [ ] Implement unit option derivation and validation while preserving recipe persistence.
- [ ] Run recipe tests green.

### Task 8: Order consumption, migration and PDF regression coverage

**Files:**
- Modify: `server/services/orderService.test.js`, `server/routes/reports.test.js`, `server/services/reportPdf.js`, `server/routes/inventory.test.js`
- Test additions remain isolated SQLite tests.

**Interfaces:**
- Existing `createOrder`/`confirmOrder` remain the sole stock-consumption path.
- Package entries are normalized before stock validation; custom labels never enter arithmetic as new global units.
- PDF inventory rows include classification, human-readable unit, current/minimum stock and purchase presentation when configured; recipes/movements show readable labels without exposing secrets.

- [ ] Add failing tests for 3 packages × 20 slices → 60 slices, recipe consumption of 6 slices for 3 hamburgers, supply consumption, idempotent confirmation, insufficient stock, historical snapshots and PDF labels/presentation.
- [ ] Run focused order/PDF tests red.
- [ ] Implement only the required response/display mappings and reuse existing transaction/conversion logic.
- [ ] Run focused tests green and verify database rows are unchanged by report generation.

### Task 9: Documentation, browser/manual verification and final checkpoint

**Files:**
- Modify: `README.md`, `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`

- [ ] Document ingredient vs supply, families/base units, count labels, purchase presentations, quantity behavior, recipe consumption, migration backup procedure and PDF fields for nontechnical staff.
- [ ] Attempt Playwright checks for login, Administration, article creation, package entry, recipe, order deduction, Kitchen and PDF export; if Chromium cannot launch, report exactly which layer was verified instead.
- [ ] Run `npm test`, `npm run build`, `git diff --check`, inspect status and sensitive/temporary files.
- [ ] Create local commit `feat: improve inventory usability and purchase presentations` only after verification.
- [ ] Do not create `comanda-v1.2`; wait for manual acceptance confirmation.
