# Role Permissions and Operational Access Implementation Plan

> **For agentic workers:** The requested `superpowers:executing-plans` skill is not installed in this environment. Execute this plan natively, task by task. Steps use checkbox syntax for tracking.

**Goal:** Make role-aware authentication and administrator operations consistent across React, Express, and SQLite without weakening business rules or altering existing operational data.

**Architecture:** Keep the existing React context/API-store boundary, Express route authorization, SQLite schema, and transactional services. Make operational data loading role-aware, model administrator operations explicitly with nullable `shift_id`, add safe user deactivation, and cover the critical workflows with isolated HTTP/database tests.

**Tech Stack:** React 19, React Router, Vite, JavaScript/JSX, Express, SQLite, bcrypt sessions, Vitest, React Testing Library, Playwright/HTTP smoke tests where available.

**Spec:** User-provided pasted specification `D:\DesarrolloIA\Codex\attachments\f7cf8aa4-5d70-4413-8f08-71fc4fb9b9c6\Texto pegado.txt`.

## Global Constraints

- Preserve SQLite records, sessions, CSRF, bcrypt, recipe snapshots, inventory idempotency, payment policy, FIFO and kitchen capacity.
- Do not reset, reseed, delete, or rewrite the operational database.
- Administrators bypass only cashier-shift restrictions; they do not bypass validation or transaction rules.
- Keep cashier and kitchen authorization restrictions enforced in Express as well as React.
- Deactivate users safely instead of hard-deleting referenced historical users.
- Keep all user-facing text in Spanish and preserve the indigo responsive design.
- Do not add backend services, authentication replacements, or unrelated dependencies.

## Review Focus

- Cashier login must not fail because the session refresh requests a role-forbidden endpoint; test a successful cashier login and redirect.
- Administrator order creation must persist `cashier_id` without fabricating `shift_id`; test no shift is required and inventory still deducts once.
- A kitchen account must appear in the administrator list and remain read-only for recipes/settings/users; test API and React state mapping.
- User deactivation must preserve historical references and prevent self-deletion/last-admin removal; test each guard.
- Inventory entry UI must remove only the redundant header action while preserving indigo row actions and API persistence.

---

### Task 1: Role-aware authentication data loading

**Files:**
- Modify: `src/app/apiStore.js`, `src/app/App.jsx`, `src/app/router.jsx` only if role route assertions require it.
- Test: `src/app/apiStore.test.js`, `src/app/AppContext.test.jsx`, `src/pages/auth/LoginPage.test.jsx`.

**Interfaces:**
- `createApiStore.refresh()` must call `apiClient.recipes()` only for `administrador` or `cocina`; cashier refresh uses an empty recipe collection.
- Login success must retain `{ user, status: 'ready' }` after operational refresh and route `administrador -> /dashboard`, `cajero -> /caja`, `cocina -> /cocina`.

- [ ] Add a failing store test where a cashier recipe request rejects with 403 but login/refresh still becomes ready.
- [ ] Add role redirect/session restoration tests for cashier and kitchen.
- [ ] Run focused tests and observe the expected failure.
- [ ] Implement role-aware loading with `Promise.all` for only authorized reads; preserve admin/kitchen recipes.
- [ ] Run focused tests and commit `fix: restore role-aware authentication loading`.

### Task 2: Administrator superuser and shift exemption

**Files:**
- Modify: `server/services/orderService.js`, `src/app/apiStore.js`, `src/pages/cashier/CashierPage.jsx`, `src/pages/administration/AdministrationPage.jsx`.
- Test: `server/services/orderService.test.js`, `server/auth/authorization.test.js`, `src/pages/cashier/CashierPage.test.jsx`.

**Interfaces:**
- `createOrder(database, input, user)` uses an active shift for `cajero`; for `administrador`, it sets `shift_id` to `NULL` and records `cashier_id = user.id`.
- Cashier UI enables order creation for administrators without presenting a fake active shift; cashiers still require `shift.active`.

- [ ] Add a failing isolated order test proving an administrator can create an order without a shift and that `shift_id` remains null.
- [ ] Add a failing test proving cashier order creation still returns `SHIFT_REQUIRED`.
- [ ] Implement the smallest role branch in the transactional service and UI status.
- [ ] Verify payment, confirmation, inventory deduction, and close preconditions remain unchanged.
- [ ] Run focused tests and commit `feat: allow administrator operational orders`.

### Task 3: Safe administrator user deactivation

**Files:**
- Modify: `server/routes/users.js`, `src/services/api.js`, `src/app/apiStore.js`, `src/pages/administration/AdministrationPage.jsx`.
- Test: `server/auth/authorization.test.js` or a new `server/routes/users.test.js`, `src/pages/administration/AdministrationPage.test.jsx`.

**Interfaces:**
- Add administrator-only `DELETE /api/users/:id`; response is `{ user: { id, active: false } }`.
- The route rejects self-deactivation, deactivation of the last active administrator, missing users, non-admin access, and missing CSRF; it updates `active = 0` and deletes only that user's sessions.
- `api.deactivateUser(id)` calls the endpoint; the React list renders all roles and uses a Spanish confirmation dialog.

- [ ] Add failing tests for kitchen visibility, soft deactivation, self/last-admin guards, historical references, and session invalidation.
- [ ] Implement backend deactivation without deleting users or foreign-key references.
- [ ] Implement the administrator list and immediate refresh after successful deactivation.
- [ ] Run focused tests and commit `feat: add safe user deactivation`.

### Task 4: Recipe creation and role permissions

**Files:**
- Modify: `src/pages/recipes/RecipesPage.jsx` and only the backend recipe route if a verified defect exists.
- Test: `src/pages/recipes/RecipesPage.test.jsx`, backend recipe HTTP tests.

**Interfaces:**
- Administrator can add valid ingredient lines, save, and reload recipes; kitchen can inspect but all editor mutations remain disabled.
- Backend remains authoritative for duplicate ingredients, compatible units, quantity precision, and role authorization.

- [ ] Add failing admin create/edit persistence test and kitchen read-only test.
- [ ] Implement only the verified React state/form issue, preserving snapshots for existing orders.
- [ ] Run focused tests and commit `fix: restore administrator recipe editing`.

### Task 5: Inventory entry UI and administrator access

**Files:**
- Modify: `src/pages/inventory/InventoryPage.jsx`, `src/styles/global.css`.
- Test: `src/pages/inventory/InventoryPage.test.jsx`, backend inventory authorization tests.

**Interfaces:**
- Remove the section-header `Registrar movimiento` action only.
- Keep row-level `Entrada` and `Salida`; `Entrada` uses `button-primary` indigo styling, while `Salida` remains secondary.
- Administrator entry/exit calls the existing CSRF-protected movement API and refreshes stock/history.

- [ ] Add failing component tests for no redundant header action, indigo entry buttons, and admin movement invocation.
- [ ] Implement the focused UI change without removing movement API/history.
- [ ] Run focused tests and commit `fix: clarify administrator inventory actions`.

### Task 6: End-to-end permissions and operational verification

**Files:**
- Modify: `README.md`, `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`.
- Create/update: browser or HTTP smoke script only if needed.
- Test: full server/frontend suites and isolated authenticated workflow.

- [ ] Add/extend isolated HTTP coverage for admin/cashier/kitchen route permissions, role redirects, and full administrator order workflow.
- [ ] Run `npm test`, `npm run build`, and `git diff --check`.
- [ ] Run `python D:\DesarrolloIA\Codex\skills\webapp-testing\scripts\with_server.py --help`, then attempt browser checks without claiming unverified success.
- [ ] Update documentation with permissions, shift exemption, deactivation, recipe and inventory policies.
- [ ] Inspect database state read-only, commit `test: verify role permissions and operations`, and leave no push/merge/deploy.
