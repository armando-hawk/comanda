# Frontend-to-SQLite Integration Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the vanilla frontend consume authenticated Express/SQLite data for every operational module while preserving the existing backend and indigo UI.

**Architecture:** Keep DOM renderers and hash routing, but replace the LocalStorage store used by `main.js` with an asynchronous API-backed store. The API client owns credentials, cookies, CSRF, errors, and session restoration; page renderers receive normalized state and call store actions. LocalStorage is limited to sidebar/banner preferences.

**Tech Stack:** Vanilla JavaScript ES modules, Vite, Express, SQLite, Vitest, Playwright where available.

**Spec:** User-provided pasted specification, `Texto pegado.txt` — Complete Frontend-to-SQLite Integration.

## Execution status

Implemented in the current branch. The frontend modules now use the authenticated SQLite API store, the legacy operational LocalStorage store was removed, and the final Vitest/build checks pass. Browser smoke was attempted with Playwright but could not complete because the local browser runtime blocked during launch; this remains an environment limitation rather than a passed browser result.

## Global Constraints

- Do not rebuild the backend unnecessarily.
- Do not introduce React or a second state/persistence implementation.
- Do not use LocalStorage for operational records, roles, authentication, or inventory.
- Preserve server-side authorization and transaction boundaries.
- Keep all UI text in Spanish and preserve the indigo responsive design.

## Review Focus

- Refreshing an authenticated browser session must restore the user and data without reintroducing the role selector.
- A 401 must clear session state and route to login; a 403 must explain that the module is restricted.
- All mutating API calls must include the CSRF token and display Spanish validation errors.
- Search/filter inputs must keep focus and caret position during API-backed updates.
- Kitchen ordering must remain server-derived; the frontend must never sort or enforce capacity independently.

---

### Task 1: API normalization and authenticated store

**Files:** `src/services/api.js`, `src/app/apiStore.js`, `src/main.js`, `src/app/apiStore.test.js`

- [ ] Add missing API client operations and consistent `ApiError`/401/403 handling.
- [ ] Build a normalized async store for session, products, categories, inventory, movements, recipes, orders, settings, shifts, kitchen queue, and replenishment requests.
- [ ] Keep only UI preferences in LocalStorage.
- [ ] Test session restoration, CSRF mutation headers, 401 logout behavior, and normalized API payloads.

### Task 2: Authenticated shell and role navigation

**Files:** `src/main.js`, `src/components/layout.js`, `src/pages/Acceso.js`, `src/app/router.js`, `src/styles/global.css`

- [ ] Render login while session is unknown/absent, then route by role after restoration.
- [ ] Remove the temporary role selector and show the authenticated user with logout.
- [ ] Filter routes by role while preserving backend authorization as the source of truth.
- [ ] Test unauthorized route handling and login/logout UI states.

### Task 3: Dashboard and administration

**Files:** `src/pages/Dashboard.js`, `src/pages/Administracion.js`, `src/components/layout.js`

- [ ] Replace local dashboard data with normalized API state.
- [ ] Add employee creation, shift authorization/activation/closure, payment policy, and kitchen capacity controls.
- [ ] Test that administrator-only actions call the correct API paths and render server errors.

### Task 4: Catalog and recipes

**Files:** `src/pages/Catalogo.js`, `src/pages/Recetas.js`, `src/components/modal.js`

- [ ] Replace catalog/category mutations with API calls and reload normalized state.
- [ ] Persist recipes through `/api/recipes`, keep inventory-only selections, and show validation errors.
- [ ] Keep kitchen recipe access read-only and preserve historical snapshots server-side.

### Task 5: Inventory and replenishment

**Files:** `src/pages/Inventario.js`, `src/utils/inventory.js`, `src/components/ui.js`

- [ ] Load items/movements from SQLite and populate the selected item/unit correctly.
- [ ] Preserve search focus/caret during filtering and render precision/status/expiration/high-value states from server data.
- [ ] Add cashier replenishment requests without changing stock.

### Task 6: Cashier and kitchen

**Files:** `src/pages/CajaPedidos.js`, `src/pages/Cocina.js`, `src/utils/orders.js`

- [ ] Use API catalog/orders/shifts/settings and enforce active shift/payment policy in the UI without duplicating authority.
- [ ] Wire order creation, payment, confirmation, close, and error states to API actions.
- [ ] Render the server FIFO queue, capacity, completed history, and read-only recipe details.

### Task 7: Integration verification and documentation

**Files:** `README.md`, `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/ROADMAP.md`, `scripts/*.py`

- [ ] Add integration tests for refresh/session persistence, module API calls, and role restrictions.
- [ ] Attempt browser E2E flows; report unavailable checks precisely.
- [ ] Run `npm test`, `npm run build`, migration/seed/restart persistence checks, and `git diff --check`.
- [ ] Document remaining limitations without claiming full integration prematurely.
