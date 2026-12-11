# POS structure

`App.jsx` composes routes; `pages/` owns screens; `layouts/MainLayout.jsx` owns navigation.
Pages call `src/api/*Api.js`; only Axios transport owns interceptors, credentials and cache adaptation.
Offline business logic lives in `src/services/offline/`; Electron IPC/SQLite stays in `electron/`.
Business-day routing UI lives in `src/features/business-day/`; shared guards live in `src/components/guards/`.
API methods/paths, persisted offline payloads, keys and permissions are unchanged.

Run `npm test`. Workspace boundary checks: `npm run check:workspace` from the sibling backend.
Full cross-application rationale, verification and remaining work: `../restaurant-system-backend/docs/workspace-architecture.md` (relative to this repository root).
