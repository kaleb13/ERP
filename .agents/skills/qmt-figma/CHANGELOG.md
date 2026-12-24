# QMT Figma Skill Changelog (`/qmt-figma`)

## [1.4.0] - 2026-12-24

- Popups, drawers and action dialogs also open empty.

## 1.3.6 — 2026-12-24
- Four-card metric rows use four different icon colours.

## 1.3.5 — 2026-12-24
- Save as Draft appears only when the record has a draft status in the schema.

## 1.3.4 — 2026-12-24
- Main list pages: alerts sit above the standard table. Inner create and detail pages are unchanged.

## 1.3.3 — 2026-12-24
- All card views share one hover and selected style (`list-card`).

## 1.3.2 — 2026-12-24
- Layout switches such as tree/list use the same icon-only primary tabs as table/card views.

## 1.3.1 — 2026-12-24
- **View switch** is the primary tab component showing icons only; no new controls.

## 1.3.0 — 2026-12-24
- **Table + card views**: one toolbar for both views with the primary view tabs; only the body changes.

## 1.2.3 — 2026-12-24
- **Minimum-requirement tab badge**: A minimum-requirement tab is the exception: while unmet it shows progress in a `warning` badge, from `0 of 3`; once met it returns to the normal count.

## 1.2.2 — 2026-12-24
- **Checkbox & radio size**: `md` is the default with Figma text sizes (`16/24` title, `14/20` description); `sm` (`14/20`, `12/18`) only in tables.

## 1.2.1 — 2026-12-24
- **Empty table text**: dynamic tables show only the short tertiary `No rows yet` (no "Click + Add Row" sentence).

## 1.2.0 — 2026-12-24
- **Empty Start Law**: Web create forms open with empty dynamic tables and no prefilled demo data; Figma keeps at least one filled row. Tabs show count badges only from `1`. Total/weight errors and alerts are hidden on empty tables.

## 1.1.0 — 2026-12-24
- **Button Label Law**: commit buttons read `Save` / `Submit` / `Request`; new records read `Create [Noun]`; nouns over 17 characters drop the leading qualifier on buttons. Full text in `ui-copy.instructions.md` §7.

## 1.0.2 — 2026-12-15
- Consolidated workspace skills vs. instructions layout under `.agents/` and aligned all module schema folder paths (`HR Module Schema/`, `PMS/`, `Procurment Module Schema/`, `Inventory Module Schema/`, `Common Module Schema/`): kept `.agents/skills/` strictly for `qmt-figma` and `qmt-web`, and placed all 10 domain & UI/UX instruction files inside `.agents/instructions/*.instructions.md`.

## 1.0.1 — 2026-12-09
- Codified the **Zero Section Titles & Descriptions on Create Form Cards** rule across `SKILL.md` and `references/schema-to-figma.md` (normal Create/Edit form cards omit section titles and descriptions; only collapsible sections carry a title-only header, Dynamic Table sections may occasionally include a title/description, and rare unavoidable labels are limited to small tertiary text with no description).

## 1.0.0 — 2026-12-07
- Initial release consolidating Haleta ERP Figma workflow (`figma-component-first` + `figma-use`), `haleta-ui-ux-craft` visual taste, QMT Team Library (`EVkNwnkJXcHROkdv2QqXoU`) typography/color rules, canonical `10178:21881` template node directory, Column-First vertical table construction, Dynamic Table `1px` dividers, and SQL schema-to-Figma representation rules.
- Added [schema-to-figma.md](references/schema-to-figma.md) and [templates-and-tables.md](references/templates-and-tables.md).
- Added self-updating semantic versioning protocol (`PATCH` / `MINOR` / `MAJOR`).
