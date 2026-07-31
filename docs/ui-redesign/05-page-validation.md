# POS page validation matrix

Static validation and production build cover all pages. The unauthenticated
dark Login state was also inspected at 1440×900 with no horizontal overflow or
console warnings/errors. Runtime rows remain marked manual where authenticated
API data, light-theme switching inside the protected shell, or a specific
operational state is required.

Captured evidence: `screenshots/dark/login.png`.

| Page/state | Light | Dark | Components | Status colours | Functional | Notes |
|---|---|---|---|---|---|---|
| Login | Static | Runtime pass | Pass | N/A | Build/runtime | 1440×900; no console errors |
| Loading / invalid session | Static | Static | Pass | N/A | Build/static | JWT logic unchanged |
| Open Business Day | Static | Static | Pass | Pass | Build/static | Manual cash count recommended |
| Previous-day recovery | Static | Static | Pass | Pass | Build/static | Requires stale business day |
| Dashboard | Static | Static | Pass | Pass | Build/static | Chart data requires API |
| Menu / Availability | Static | Static | Pass | Pass | Build/static | Dialog states need manual review |
| Tables | Static | Static | Pass | Pass | Build/static | QR colours intentionally fixed |
| Table View / Ordering | Static | Static | Pass | Pass | Build/static | Payment and transfer states need API |
| Transfers | Static | Static | Pass | Pass | Build/static | Data table inherits theme |
| Staff | Static | Static | Pass | Pass | Build/static | Dropdown layering needs runtime review |
| Inventory | Static | Static | Pass | Pass | Build/static | Shared fields replace inline styles |
| Receipt List | Static | Static | Pass | Pass | Build/static | Receipt detail needs paid data |
| Vouchers | Static | Static | Pass | Pass | Build/static | Toggle state preserved |
| Reports | Static | Static | Pass | Pass | Build/static | Print stylesheet needs manual check |
| Shift | Static | Static | Pass | Pass | Build/static | Deployment workflow unchanged |
| Cash & Day | Static | Static | Pass | Pass | Build/static | Close-day blockers unchanged |
| Roles & Access | Static | Static | Pass | Pass | Build/static | Permission matrix unchanged |
| Profile | Static | Static | Pass | Pass | Build/static | PIN update requires live account |
| Exit confirmation | Static | Static | Pass | Pass | Build/static | Electron-only runtime state |
