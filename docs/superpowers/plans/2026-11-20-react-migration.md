# Comanda React Migration Implementation Plan

> **For agentic workers:** The requested `superpowers:executing-plans` skill is not installed in this environment. Execute this plan natively, task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the active vanilla DOM frontend with a maintainable React application while preserving the existing Express + SQLite backend, business rules, Spanish UI, indigo visual identity, and hash-compatible URLs.

**Architecture:** Keep `src/services/api.js` and the pure business utilities as the backend boundary. Replace the manual DOM store/renderers with React state, a small application context for session/data/actions, React Router `HashRouter`, reusable React shell/UI components, and feature pages. Keep the existing CSS selectors and responsive tokens during the migration, adding only React-specific accessibility or layout fixes.

**Tech Stack:** React, React DOM, React Router, Vite, JavaScript/JSX, existing CSS3, Vitest, React Testing Library, Playwright where available.

**Spec:** User-provided pasted specification `D:\DesarrolloIA\Codex\attachments\e5e50770-803f-46c4-82c6-92c2fdd33907\Texto pegado.txt`.

## Implementation status

Completed on branch `codex/react-migration`. The implementation uses `AppContext` plus the existing `apiStore.js` as the API-backed React data adapter; the planned `useAppData.js`/`data.js` split was intentionally not introduced to avoid an unnecessary architectural rewrite. The shared shell is consolidated in `AppShell.jsx`, and the role-protected route fallback serves as the not-found behavior. The obsolete vanilla DOM runtime was removed after import checks. Browser automation was attempted but Chromium hung in this environment before rendering; automated Vitest and build verification remain authoritative for this run.

## Global Constraints

- Preserve Express, SQLite, migrations, sessions, bcrypt, CSRF, role authorization, and transactional order/inventory services.
- Do not reset, recreate, or delete the SQLite database.
- Do not use LocalStorage for operational data, credentials, session tokens, recipes, orders, inventory, shifts, or settings.
- Keep all user-facing text in Spanish and preserve the existing indigo responsive design.
- Do not add Redux, Next.js, TypeScript, or a large UI component framework.
- Do not automatically push, merge, deploy, or modify the main branch.
- Run focused tests after each migration task and the complete suite/build before completion.

## Review Focus

- Session restoration and 401/403 handling must route users safely without exposing unauthorized modules.
- React effects must not trigger payment, confirmation, or inventory mutations; StrictMode must not duplicate operational writes.
- Controlled search/form inputs must retain focus and caret position after state updates.
- Kitchen ordering and capacity must remain server-derived; React must not sort or enforce capacity locally.
- Recipe and order mutations must refresh stale data and preserve Spanish inline/aria-live errors.

---

### Task 1: React foundation and dependency checkpoint

**Files:**
- Modify: `package.json`, `package-lock.json`, `index.html`, `vite.config.js` or create the Vite JSX config required by the installed Vite version.
- Create: `src/main.jsx`, `src/app/App.jsx`, `src/app/router.jsx`.
- Test: `src/app/App.test.jsx`, `src/app/router.test.jsx`.

**Interfaces:**
- `main.jsx` mounts `<App />` with `createRoot` and imports the existing global stylesheet.
- `App` owns the React route tree and exposes a stable route map for later features.

- [ ] Write a failing smoke test proving React mounts a Spanish loading/access state and that `HashRouter` resolves `#/login` and `#/dashboard` without a full-page reload.
- [ ] Run the focused test and confirm it fails because React entry files/dependencies do not exist.
- [ ] Install only `react`, `react-dom`, `react-router-dom`, `@vitejs/plugin-react`, `@testing-library/react`, `@testing-library/jest-dom`, and `jsdom` if needed by the current Vitest version; configure JSX transformation and test setup.
- [ ] Implement the React entry point and minimal route shell without migrating operational pages yet.
- [ ] Run the focused React tests, the existing backend tests, and `npm run build`.
- [ ] Commit the foundation with a focused message.

### Task 2: API-backed React session/data layer

**Files:**
- Create: `src/app/AppContext.jsx`, `src/app/useAppData.js`, `src/app/data.js`.
- Modify: `src/services/api.js` only if a verified React integration defect requires it.
- Remove later: `src/app/apiStore.js` after all consumers are migrated.
- Test: `src/app/AppContext.test.jsx`, `src/app/useAppData.test.js`.

**Interfaces:**
- `AppProvider` exposes `{ status, user, data, toast, refresh, login, logout, actions }` through `useAppContext()`.
- `useAppData(apiClient)` performs session restoration and parallel read-only loads; mutation actions call the API, then refresh, and never run from effects.
- Normalized data preserves the current `products`, `ingredients`, `recipes`, `orders`, `settings`, `shift`, `kitchen`, and `replenishments` shapes used by existing utilities.

- [ ] Write failing tests for unauthenticated restoration, normalized minor-unit prices, CSRF loading, 401 state clearing, and mutation refresh/error handling.
- [ ] Run the focused tests and verify the missing React context/hook behavior fails for the expected reason.
- [ ] Implement the provider/hook with `Promise.all` for independent reads, primitive effect dependencies, mounted-request cleanup, and Spanish error state.
- [ ] Run the focused tests and the full existing suite.
- [ ] Commit the authenticated data layer.

### Task 3: React shell, authentication, protected routes, and shared UI

**Files:**
- Create: `src/components/layout/AppShell.jsx`, `src/components/layout/Sidebar.jsx`, `src/components/layout/Topbar.jsx`, `src/components/ui/Ui.jsx`, `src/components/ui/Modal.jsx`, `src/pages/auth/LoginPage.jsx`, `src/pages/NotFoundPage.jsx`.
- Modify: `src/styles/global.css` only for React shell/accessibility gaps.
- Test: `src/components/layout/AppShell.test.jsx`, `src/pages/auth/LoginPage.test.jsx`.

**Interfaces:**
- `ProtectedRoute({ roles, children })` redirects unauthenticated users to `/login` and unauthorized users to their role landing route.
- `AppShell` renders role-filtered navigation, clock, user identity, logout, mobile menu, skip link, and toast.
- `Modal` provides dialog semantics, close behavior, focus return, and Spanish accessible labels.

- [ ] Write failing tests for role-filtered navigation, login submit, logout, protected redirects, skip link, and accessible error announcement.
- [ ] Implement the shell using semantic React elements and the existing class names/icons; keep login password-manager and paste support.
- [ ] Verify focused tests and build.
- [ ] Commit the shell/auth stage.

### Task 4: Dashboard, catalog, inventory, and recipes

**Files:**
- Create: `src/pages/dashboard/DashboardPage.jsx`, `src/pages/catalog/CatalogPage.jsx`, `src/pages/inventory/InventoryPage.jsx`, `src/pages/recipes/RecipesPage.jsx`.
- Create as needed: `src/components/catalog/*`, `src/components/inventory/*`, `src/components/recipes/*`.
- Preserve: `src/utils/*.js` pure calculation/conversion utilities and their tests.
- Test: feature tests for dashboard rendering, catalog forms, inventory search/replenishment, and recipe editing/read-only kitchen access.

**Interfaces:**
- Pages read normalized data and actions from `useAppContext()`; they never call `fetch` directly or mutate server data in effects.
- Search is controlled state with stable keys and preserved focus/caret.
- Kitchen recipe users can inspect but cannot save; the backend remains the final authorization boundary.

- [ ] Write failing React Testing Library tests for one behavior per module before implementing each page.
- [ ] Implement Dashboard and run its focused tests.
- [ ] Implement Catalog with category/product mutations and run focused tests.
- [ ] Implement Inventory with admin movement forms, cashier replenishment requests, status/precision display, and run focused tests.
- [ ] Implement Recipes with validation, duplicate prevention, save behavior, and kitchen read-only controls; run focused tests.
- [ ] Run the full frontend suite after all four modules.
- [ ] Commit the module group.

### Task 5: Administration, cashier, and kitchen

**Files:**
- Create: `src/pages/administration/AdministrationPage.jsx`, `src/pages/cashier/CashierPage.jsx`, `src/pages/kitchen/KitchenPage.jsx`.
- Create as needed: `src/components/orders/*`, `src/components/kitchen/*`, `src/components/administration/*`.
- Test: administration forms, cashier order flow, payment policy, kitchen queue/capacity rendering and state actions.

**Interfaces:**
- Cashier uses `createOrder`, `confirmOrder`, `registerPayment`, `closeOrder`, and shift/replenishment actions from context.
- Kitchen renders the server-provided FIFO queue and calls only authorized state transition actions.
- Administration uses user, shift, settings, and replenishment review actions from context.

- [ ] Write failing tests for active-shift restrictions in the UI, discount totals, before/after payment policies, kitchen queue state actions, and admin settings/forms.
- [ ] Implement Administration and verify focused tests.
- [ ] Implement Cashier and verify focused tests; ensure effects never submit operational mutations.
- [ ] Implement Kitchen and verify focused tests; display capacity from server settings without local enforcement.
- [ ] Run the full frontend and backend suites.
- [ ] Commit the operational module group.

### Task 6: Remove vanilla runtime and migrate documentation

**Files:**
- Modify: `README.md`, `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/ROADMAP.md`.
- Remove after `rg` confirms no imports: `src/main.js`, `src/app/router.js`, `src/app/apiStore.js`, `src/components/layout.js`, `src/components/ui.js`, `src/components/modal.js`, and obsolete vanilla page files.
- Preserve: pure utilities and backend tests unless equivalent React tests replace only obsolete renderer tests.

- [ ] Run `rg` to prove no active import references the manual DOM renderer, old hash router, or operational LocalStorage store.
- [ ] Remove only verified-dead vanilla runtime files and update entrypoint/documentation.
- [ ] Run focused import/build checks and the complete suite.
- [ ] Commit cleanup and documentation.

### Task 7: Final verification and browser review

**Files:**
- Create/update: `scripts/react_integration_smoke.py` if Playwright is available.
- Review: all changed source files, Git diff, and branch status.

- [ ] Run `npm test` with fresh output and record frontend/backend counts.
- [ ] Run `npm run build` and `git diff --check`.
- [ ] Run `npm run db:init` only if it is idempotent and does not reset data; do not seed or recreate the existing database.
- [ ] Run the webapp-testing helper `python D:\DesarrolloIA\Codex\skills\webapp-testing\scripts\with_server.py --help` before any browser attempt.
- [ ] Attempt administrator, cashier, and kitchen browser flows; report blocked/unverified flows precisely.
- [ ] Update this plan status, document limitations, inspect Git status, and do not push/merge/deploy.
