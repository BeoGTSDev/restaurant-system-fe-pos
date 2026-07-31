# POS colour consistency report

## Critical

1. Brand green represented primary action, success, page background, active
   navigation and available table state. This made meaning ambiguous.
2. Dish lifecycle colours were declared in Table View rather than a canonical
   component. Pickup and Served used unrelated cyan/blue choices.
3. Several pages contained fixed dark/green surfaces, preventing reliable light
   and dark themes.

## High

1. Staff and Inventory duplicated near-identical field CSS inside JSX.
2. Sidebar active state used a saturated full fill while other selected controls
   used translucent fills.
3. Cards used green fills and strong shadows instead of neutral surfaces and
   borders.
4. Table states used a rainbow palette, even when states shared the same
   operational meaning.
5. Theme preference used a product-agnostic storage key instead of
   `restaurant-pos-theme`.

## Medium

1. Buttons and modals use repeated utility combinations instead of variants.
2. Tables define local header, separator and hover treatments.
3. Muted text uses several slate utilities with no documented hierarchy.
4. Radius values vary between 8, 12, 16, 24 and 28 pixels.
5. Chart colours and semantic state colours are not explicitly separated.

## Low

1. Some icon-only controls rely on `title` rather than richer tooltips.
2. Page headers are locally composed and have small spacing differences.
3. Loading and empty states are visually similar but not shared.

## Resolution in this migration

- Maison Violet semantic tokens are canonical.
- Theme switching is central and persistent.
- The shell, sidebar, dropdown, login, common fields and base tables inherit
  semantic tokens.
- Dish lifecycle rendering uses `StatusBadge`.
- Table states use neutral, violet, amber and green by meaning.
- Remaining component extraction can proceed without another palette rewrite.
