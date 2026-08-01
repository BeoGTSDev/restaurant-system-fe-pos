<div align="center">

<img src="public/app-icon.png" width="132" alt="Maison Lucas POS logo" />

# Maison Lucas POS

**A touch-friendly restaurant operations desktop application with secure offline continuity.**

![Electron](https://img.shields.io/badge/Electron-40-47848F?style=for-the-badge&logo=electron&logoColor=white)
![React](https://img.shields.io/badge/React-19-149ECA?style=for-the-badge&logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-7-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Windows](https://img.shields.io/badge/Windows-Installer-0A64BC?style=for-the-badge&logo=windows&logoColor=white)

</div>

---

## Overview

Maison Lucas POS is the operational workspace for restaurant staff. It connects front-of-house service, menu availability, table management, staff deployment, inventory, settlement and reporting in one Electron application.

## Highlights

- Role-aware navigation and permissions
- Business-day opening cash, cash in/out and closing reconciliation
- Table QR display, guest profile, order entry and bill checking
- Menu availability with remaining quantity and daily sold-out control
- Item cancellation approval and table/item transfer workflows
- Cash, card and verified bank-transfer settlement
- Voucher, discount, VAT and service-charge calculation
- Shift deployment, staff, inventory, receipts and reports
- Light/dark themes built for desktop and touch operation
- Local SQLite cache, encrypted offline login and queued synchronisation

## Offline behaviour

```mermaid
flowchart LR
    UI["POS action"] --> Online{"Backend reachable?"}
    Online -->|Yes| API["Cloud PostgreSQL API"]
    Online -->|No| Local[("Local SQLite")]
    Local --> Queue["Idempotent sync queue"]
    Queue -->|Connection restored| API
```

Read operations use cached API snapshots when the backend is unavailable. Supported mutations are queued with an idempotency key and replayed after reconnection. Cached staff credentials are salted and hashed; cloud tokens are protected using Electron `safeStorage`. Offline settlement is deliberately restricted to cash.

## Local setup

```bash
cp .env.example .env.local
npm install
npm run dev
```

The Vite renderer runs at `http://localhost:5173` and Electron opens automatically after the port is ready.

### Environment variables

| Variable | Purpose |
|---|---|
| `VITE_API_BASE_URL` | Restaurant API base URL ending in `/api` |
| `VITE_CUSTOMER_WEB_URL` | Public customer web URL embedded in table QR codes |

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Run Vite and Electron together |
| `npm run lint` | Check JavaScript and React source |
| `npm run build` | Create the production renderer bundle |
| `npm run dist:win` | Build the Windows NSIS installer |
| `npm run dist:portable` | Build a portable Windows executable |

`dist:win` packages in the Windows temporary directory to avoid Defender file locks under `Documents`, then publishes the installer artifacts to `release/`.

## Repository structure

```text
electron/        Main process, preload bridge and offline SQLite store
src/
├── api/         Axios client, caching and synchronisation
├── components/  Shared layout and controls
├── hooks/       Application state hooks
└── pages/       Operational workspaces
public/          Renderer assets
build/           Windows application icon
scripts/         Packaging helpers
```

## Related repositories

- [Backend API](https://github.com/BeoGTSDev/restaurant-system-backend)
- [Customer Ordering Web](https://github.com/BeoGTSDev/restaurant-system-fe-csweb)
- [Kitchen / Expeditor](https://github.com/BeoGTSDev/restaurant-system-fe-backoffice)

## Production note

Set deployment URLs before packaging. `.env.local`, local databases, logs, `dist/` and `release/` are intentionally excluded from Git.

