# Remaining raw colours

Post-migration raw colour search is intentionally divided into canonical and
exception groups.

## Approved

| Location | Values | Reason |
|---|---|---|
| `src/styles/themes.css` | Maison Violet light/dark values | Canonical theme definitions |
| `src/styles/tokens.css` | lifecycle, payment and chart values | Canonical semantic definitions |
| `src/styles/components.css` | white inverse text | Button foreground invariant |
| `src/index.css` | white inverse text | Compatibility bridge for primary buttons |
| `pages/Tables.jsx` | QR dark/light colours | Generated customer-facing QR asset requires deterministic contrast |
| `pages/Dashboard.jsx` | `#00D8FF` | Data-series colour; requires later chart palette review |
| `assets/react.svg` | asset colour | External development asset; not rendered as product UI |

## Needs review

- Any new HEX/RGB/HSL value outside `src/styles/` must be treated as a failed
  design-system check unless it is a documented chart, QR, image or brand asset.
- Dashboard chart series should move completely to the five documented chart
  tokens when the chart abstraction is extracted.
- Special-request categories retain distinct semantic utility colours because
  they communicate different guest-service flags.

Unexpected hardcoded green page surfaces and inline field colours were removed.
