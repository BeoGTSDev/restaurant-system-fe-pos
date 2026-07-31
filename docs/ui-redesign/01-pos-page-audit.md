# POS page audit

Audit date: 29 July 2026  
Application: React 19, Vite 7, Electron 40, React Router, Tailwind CSS 4.

The application uses one global stylesheet (`src/index.css`), shared semantic
styles under `src/styles/`, Tailwind utility classes, and a small number of
inline state-dependent classes. Electron files only bootstrap the desktop
window and do not own page styling.

| Route/state | Page component | Main children and shared code | Styling before migration | Duplication / notes |
|---|---|---|---|---|
| `/login` | `pages/Login.jsx` | local form fields | Tailwind; green gradient and raw colours | Form controls resembled but did not reuse other fields |
| protected loading | `App.jsx` | `ProtectedRoute`, `BusinessDayGate` | dark-only utility classes | Shell state, not a route |
| no business day | `pages/OpenBusinessDay.jsx` | `CashCounter` | dark-only surface utilities | Cash counter also used by day operations |
| previous day recovery | `App.jsx` | business-day gate | dark panel, warning utilities | Operational warning state |
| `/` | `pages/Dashboard.jsx` | API summary cards, charts, recent bills, floor map | mixed green surfaces and status utilities | Metric cards repeated local card patterns |
| `/products` | `pages/Product.jsx` | `AppSelect`, availability editor, dialogs | local cards, badges, modal markup | Several button and field variants |
| `/tables` | `pages/Tables.jsx` | QR generation, table cards, zone filters | rainbow table state configuration | Table state semantics were inconsistent with Table View |
| `/tables/:id` | `pages/TableView.jsx` | `AppSelect`, order/cart/payment/transfer dialogs | large utility-based workspace | Lifecycle badge colours duplicated locally |
| `/transfers` | `pages/Transfers.jsx` | transfer history tables | utility-based tables | Table styling duplicated with Reports |
| `/staff` | `pages/Staff.jsx` | `AppSelect`, create/edit dialogs | inline `.staff-field` stylesheet | Field styling duplicated Inventory |
| `/inventory` | `pages/Inventory.jsx` | `AppSelect`, stock modal and movements | inline `.field` stylesheet and raw greens | Field styling duplicated Staff |
| `/receipts` | `pages/Receipts.jsx` | filters, details dialog | utility tables and modal | Shared table/modal primitives absent |
| `/vouchers` | `pages/Vouchers.jsx` | filters, toggle, receipt details | hardcoded green surfaces | Toggle and modal patterns local |
| `/reports` | `pages/Reports.jsx` | local `TH`, `Row`, `Cell` helpers | utility tables and chart colours | Helpers should become table primitives later |
| `/shift` | `pages/Shift.jsx` | `AppSelect`, deployment workflow | local tabs, cards, dialogs | Operational density must remain |
| `/settings` | `pages/Settings.jsx` | `CashCounter`, cash/day/VAT controls | utility cards and modal patterns | Sensitive actions require semantic warning/danger |
| `/roles` | `pages/Roles.jsx` | permission matrix, `AppSelect` | local matrix/table styling | Checkbox/table primitives absent |
| `/profile` | `pages/Profile.jsx` | PIN fields | local cards and field utilities | Uses account section in global shell |

## Shared application shell

- `components/MainLayout.jsx`: sidebar, permission-filtered navigation, account
  section, theme switcher and outlet.
- `components/AppSelect.jsx`: application dropdown.
- `components/CashCounter.jsx`: opening/closing cash denomination entry.
- `components/RequirePermission.jsx`: permission guard; no visual ownership.
- `components/StatusBadge.jsx`: canonical dish lifecycle badge added during this
  migration.
- `src/styles/tokens.css`, `themes.css`, `components.css`: canonical visual
  architecture.

## Business code explicitly left unchanged

API modules, authentication/JWT, permissions, business-day recovery, table
sessions, QR payloads, pricing, payments, inventory calculations, routing and
order lifecycle transitions were inspected but not modified.
