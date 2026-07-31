# Maison Violet POS redesign summary

## Scope

This pass audited and migrated the visual colour architecture of the POS
desktop application. It did not change API contracts, authentication, RBAC,
business-day behavior, table sessions, ordering, pricing, payments, inventory,
dish transitions, routing or backend requests.

## Pages and components inspected

Fifteen routed pages plus login, business-day gate states and the Electron exit
dialog were inspected. Shared components included MainLayout, AppSelect,
CashCounter, permission guards and theme infrastructure.

## Major outcomes

1. Canonical spacing, radius, shadow, motion, z-index, theme, lifecycle, payment,
   table and chart tokens.
2. Purpose-designed light and dark palettes.
3. Theme preference stored as `restaurant-pos-theme`; System, Light and Dark
   switch without navigation or state reset.
4. Neutral sidebar with soft violet active and hover states.
5. Neutral, border-driven surfaces and common table behavior.
6. Consolidated form styling for Staff and Inventory.
7. Canonical `StatusBadge` with text, icon, border, shape and colour.
8. Pickup remains visually and semantically different from Served.
9. Table map semantics reduced from rainbow styling to operational meaning.
10. Login changed from a saturated green gradient to a restrained operational
    entry surface.

## Theme switcher

The only global switcher remains in the account area at the bottom of the
sidebar. It is keyboard accessible, labelled, and preserves current route,
session, table, order, form and payment state because it changes only a root
data attribute.

## Remaining exceptions

Generated QR colours stay fixed for scan reliability. A development SVG and a
Dashboard chart series remain approved non-interface raw values. Authenticated
runtime screenshot capture is still required for API-populated and modal states.

## Verification

- ESLint: passed.
- Vite production build: passed (177 modules).
- Runtime: dark Login inspected at 1440×900; no horizontal overflow and no
  browser console warnings/errors.
- Build advisory: the existing main JavaScript chunk remains above 500 kB.
- Manual inspection remains necessary for authenticated light/dark pages and
  data-dependent operational dialogs.

## Design reference translation

### What was learned from Cake Equity

- Neutral-first information hierarchy.
- One disciplined primary interaction colour.
- Soft selected surfaces rather than saturated blocks.
- Subtle borders before permanent heavy shadows.
- Typography and spacing provide hierarchy before colour.

### What was deliberately not copied

No Cake branding, logo, navigation, dashboard composition, chart, typography,
graphic, component geometry or colour proportions were reproduced.

### Restaurant POS adaptation

Maison Violet applies the reference's restraint to operational hospitality:
compact rows, 44px minimum controls, clear table/payment/dish states and dense
workspaces remain intact. Violet identifies interaction and occupancy; amber
signals waiting/payment attention; green is reserved for completion; red is
reserved for destructive or failed outcomes.

### Why the palette suits the product

The neutral foundation reduces fatigue during long shifts. Violet gives Maison
Lucas a premium identity without competing with live operational data. Semantic
badges stay readable in both themes and allow staff to scan state through label,
icon, shape and colour rather than colour alone.
