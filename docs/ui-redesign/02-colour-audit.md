# POS colour audit

## Initial findings

The pre-redesign source used approximately 110 raw visual colour matches. The
dominant values were the previous green palette:

| Raw value | Representative files/components | Previous purpose | Maison Violet token |
|---|---|---|---|
| `#518763` | `index.css`, buttons and shell | brand/action green | `--primary` |
| `#3f7053` | Inventory, dropdowns, vouchers | card/panel green | `--bg-surface` |
| `#355f48` | dialogs and native option backgrounds | elevated green surface | `--bg-surface-elevated` |
| `#31543d` | login and dark workspace | application background | `--bg-app` |
| `#294733` | page backgrounds | application background | `--bg-app` |
| `#263b2e` | text, QR and deep surface | text / brand dark | `--text-primary`; QR exception |
| `#e0eed5` | secondary text and page background | pale green | `--text-secondary` / `--bg-app` |
| `#a3db9a` | borders, focus and labels | generic green emphasis | `--primary`, `--primary-soft`, `--border-default` |
| `#dee892` | selected text/accent | lime highlight | `--accent-lime` or `--primary` by intent |
| hardcoded white | cards, text, inputs | surface or inverse text | `--bg-surface`, `--text-primary`, `--text-inverse` |
| `rgba(163,219,154,...)` | Staff/Inventory inline styles | field border/focus | `--border-default`, primary focus ring |
| `rgba(38,59,46,...)` | login/dropdown shadows | elevation | `--shadow-md`, `--shadow-lg` |

## Lifecycle mapping

| Status | Foreground token | Background token |
|---|---|---|
| Pending | `--status-pending-fg` | `--status-pending-bg` |
| Fired | `--status-fired-fg` | `--status-fired-bg` |
| Cooking | `--status-cooking-fg` | `--status-cooking-bg` |
| Pickup | `--status-pickup-fg` | `--status-pickup-bg` |
| Served | `--status-served-fg` | `--status-served-bg` |
| Cancelled | `--status-cancelled-fg` | `--status-cancelled-bg` |
| Remake | `--status-remake-fg` | `--status-remake-bg` |

Pickup and Served remain distinct in label, icon, foreground and background.

## Table and payment mapping

- Ready: neutral foreground/surface.
- Open/Occupied: primary violet/primary-soft.
- Payment pending/Bill Check: warning foreground/surface.
- Paid: success foreground/surface.
- Attention: danger foreground/surface.
- Payment adjustment: informational blue.

## Search scope

The audit covered HEX, `rgb()`, `rgba()`, `hsl()`, Tailwind arbitrary values,
inline `style`, background, border, colour and shadow declarations under
`src/`. Electron bootstrap files contained no product colour system.
