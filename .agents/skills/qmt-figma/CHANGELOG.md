# QMT Figma Skill Changelog (`/qmt-figma`)

## 1.0.2 — 2026-12-15
- Consolidated workspace skills vs. instructions layout under `.agents/` and aligned all module schema folder paths (`HR Module Schema/`, `PMS/`, `Procurment Module Schema/`, `Inventory Module Schema/`, `Common Module Schema/`): kept `.agents/skills/` strictly for `qmt-figma` and `qmt-web`, and placed all 10 domain & UI/UX instruction files inside `.agents/instructions/*.instructions.md`.

## 1.0.1 — 2026-12-09
- Codified the **Zero Section Titles & Descriptions on Create Form Cards** rule across `SKILL.md` and `references/schema-to-figma.md` (normal Create/Edit form cards omit section titles and descriptions; only collapsible sections carry a title-only header, Dynamic Table sections may occasionally include a title/description, and rare unavoidable labels are limited to small tertiary text with no description).

## 1.0.0 — 2026-12-07
- Initial release consolidating Haleta ERP Figma workflow (`figma-component-first` + `figma-use`), `haleta-ui-ux-craft` visual taste, QMT Team Library (`EVkNwnkJXcHROkdv2QqXoU`) typography/color rules, canonical `10178:21881` template node directory, Column-First vertical table construction, Dynamic Table `1px` dividers, and SQL schema-to-Figma representation rules.
- Added [schema-to-figma.md](references/schema-to-figma.md) and [templates-and-tables.md](references/templates-and-tables.md).
- Added self-updating semantic versioning protocol (`PATCH` / `MINOR` / `MAJOR`).
