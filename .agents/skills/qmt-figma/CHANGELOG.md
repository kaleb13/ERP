# QMT Figma Skill Changelog (`/qmt-figma`)

## [1.16.1] - 2026-12-27

- A line with its own roles, targets or evidence is created and edited on its own tabbed form, opened from the list or the parent record; no second page edits all lines in one table.
- Edit forms never touch reported results; the owner comes from the Responsible role; Done checks evidence everywhere; Carry Over and Pass Down create the linked record.
- **Table cells:** checkbox, number and lead-name cells share one geometry in `style.css`; header and body start at the same left edge on every table, including detail pages.

## [1.16.0] - 2026-12-26

- **Figma frame sidebar:** show only the frame's own page: module header, its section title and that one item, selected, with the web's icon for it (plus the footer).

## [1.15.0] - 2026-12-26

- **Figma metric cards:** use the library `Metric card` (linked instance, `Size=Small`, trailing icon tile), never the old `ERP Metric Card`. Four cards use icon tones `Brand`, `Info`, `Orange`, `Purple`, left to right (the component has no green or amber).

## [1.14.0] - 2026-12-25

- Mandatory objectives reach every scorecard at their level once approved; minimum counts block Submit, maximum counts only warn.
- Weights follow the framework (share of parent, share of total, or off); amounts use the measure's own currency; an approval check such as Plan Adequacy is picked by the approver.
- Alert buttons that open something end with `ExternalLink`; small problems are fixed in a popup on the same page.
- Alert title badges match the alert: warning on warning, error on error, success on success, `blue` on info; never white.
- Detail pages keep the create form's tabs, names, order and main columns.
- Every link a detail page shows has a place to enter it on the create form, beside the record it belongs to.
- `Share Measure` opens the edit page on Shared With while a scorecard is editable.
- One dropdown lists one kind of record: type first, then name.
- Rows approved after creation (measure shares) get their own section on the tab, with visible actions.
- Directory row menus offer the record's next actions, opening the right tab ready to fill.
- Fixed rows per parent (rating levels) get one collapsible section per parent.
- Main lists with parent and child records are tree tables.
- New shared `ProgressBar` for read-only progress; its label says what it measures.
- Detail pages show parent and child records in one indented tree table without branch lines.

## [1.13.0] - 2026-12-25

- Every required line value is a column, including ones another choice makes required; the row popup holds optional inputs only.
- Dropdown search can add a new record (`Add "name"`); a picked record's required settings stay visible as filled columns.
- Ask only what the system cannot know: catalog pickers fill settings, calculated dates are one pick, overlapping fields share one input.

## [1.12.0] - 2026-12-25

- `ProblemChecklist` is mandatory on every full-page create form.
- Always-required line inputs are columns, never only in the row popup.
- A table opened by a choice in another table gets its own tab.

## [1.11.0] - 2026-12-25

- New `ProblemChecklist`: a failed Save or Submit lists every problem as a link to its input, struck through once fixed.
- Long row popups fold rarely used inputs under a collapsed `Advanced` section.

## [1.10.2] - 2026-12-25

- Every hint stays in the normal grey, including one that says what a choice opened; that one keeps its info icon.

## [1.10.1] - 2026-12-25

- A hint that says what a choice opened uses the info colour and info icon; ordinary hints stay grey.

## [1.10.0] - 2026-12-25

- A choice that opens or fills something elsewhere says so in its input's hint.
- Name columns and inputs read `Measure Name`, never the bare noun.

## [1.9.2] - 2026-12-25

- The children total and its warning sit under the parent's weight, not its name.

## [1.9.1] - 2026-12-25

- A choice that reveals four or more inputs, or a table, gets its own block directly under the trigger's row; one to three stay inline.

## [1.9.0] - 2026-12-25

- An input shown by another field renders right after that field.

## [1.8.0] - 2026-12-25

- `+ Add Row` is disabled, with a reason, once a no-duplicates picker has no option left.

## [1.7.1] - 2026-12-25

- A tree row without children can show its own subtitle line (`2 measures`), amber with a tooltip on warning.

## [1.7.0] - 2026-12-25

- Parent fields and columns name their noun.

## [1.6.0] - 2026-12-25

- Record name labels read `Name`, not `Title`.

## [1.5.3] - 2026-12-24

- Sub-row line is plain text with a `N sub` expand link; no chips or filled add button.

## [1.5.2] - 2026-12-24

- Sub-row count and add button sit under the parent's name; sub-table cell borders are always visible.

## [1.5.1] - 2026-12-24

- Parent/child lines show the sub-row count on the expand toggle, keeping the number column narrow.

## [1.5.0] - 2026-12-24

- Parent/child lines use the dynamic table's tree rows; no separate child tables or per-row delete.

## [1.4.1] - 2026-12-24

- Table + card views: view tabs moved to the title row, `Create` back in the toolbar.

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
