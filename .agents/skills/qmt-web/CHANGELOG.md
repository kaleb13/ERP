# QMT Web Skill Changelog (`/qmt-web`)

## 1.0.6 — 2026-12-10
- Codified the **Search & Form Input Placeholder Standard** across `SKILL.md` and `references/components-and-tables.md`: directory `searchPlaceholder` strictly uses the concise singular formula `Search [entity]...` (never comma-separated field lists); `<FormInput>`, `<FormTextarea>`, and `<FormRichText>` carry zero placeholders; `<FormSelect>` uses Title Case `Select [Core Noun]` (or `All [Plural]` in `#filter-panel`).
- Reinforced the **In-Card `<BaseAlert>` Placement Law**: persistent alert banners must always be nested inside their owning `.detail-card`, `.form-card`, modal, or section card — never floated bare on the `#FAFAFA` canvas.

## 1.0.5 — 2026-12-09
- Codified the **DynamicSubTable Default Initial Row Law** across `SKILL.md` and `references/components-and-tables.md`: every `<DynamicSubTable>` MUST pass `:default-initial-row="true"` and initialize with at least 1 default/example row (filtering untouched blank optional rows cleanly on save); never pass `:default-initial-row="false"` or render empty sub-tables.
- Updated `references/components-and-tables.md` table column styling note from `.font-mono` to `.tabular-nums` (QMT `Inter`) with Tertiary (`#737373`) standard columns.

## 1.0.4 — 2026-12-09
- Codified the **Table Column Text Color Hierarchy**: first (lead) column primary text uses **Secondary (`#404040`)** while all subsequent standard data columns (and lead subtitles) use **Tertiary (`#737373`)**, reserving Secondary outside column 1 only for rare exceptional anchor cells (such as a final monetary total).

## 1.0.3 — 2026-12-09
- Codified the **Common Full-Width Page Layout & Spacing Standard**: `DashboardLayout.vue` owns outer page padding (`20px 24px 32px 24px`); every list, create, and detail root must stay full-width (`gap: 20px`, zero `max-width` / `margin: 0 auto`); cards & collapsibles standardized to `12px` radius, `24px` padding, `20px` form grid gaps, and `16px` KPI grid gaps.
- Standardized **QMT `Inter` Everywhere + `tabular-nums`**: removed `.font-mono` / `ui-monospace` from ERP tables, document numbers, and dossiers so all screens share unified `Inter` typography.
- Codified **Directory Table Action & Floating Bar Hygiene**: integrated lead checkbox inside `th-lead`/`td-lead`, centered borderless `32×32` `.btn-action-dots` (`<MoreVertical :size="18" />`) instead of `<AppButton>` inside `td-actions`, removed `Print`/`Refresh`/`Change Status` clutter from directory row menus, and required explicit `:show` + disabling unused buttons on `<TableFloatingBar>` plus async options-object `useConfirmDelete()` calls.

## 1.0.2 — 2026-12-09
- Documented exact `<MetricCard>` props (`label`, `value`, `subtext`, `:icon`, `:show-menu="false"` — never `title`/`subtitle`) and exact `<AppDataTable>` prop/slot contract (`v-model:searchQuery`, `:totalEntries`, `:filterCount`, `#filter-panel`).
- Enforced native `count` badge pill usage on `<BaseTabs>` / `<UnderlineTabs>` (never putting `(N)` or `, N` in `tab.label`) and `<UnderlineTabs>` for secondary in-card tabs.
- Clarified transparent-canvas `Activity Log` specification (no white card wrapper, `20px` SemiBold header, both `Filter` & `MoreVertical` `size="md"`, `16px` Regular text with inline date) and short `2–4` word table/badge labels.

## 1.0.1 — 2026-12-09
- Codified the **Zero Section Titles & Descriptions on Create Form Cards** rule across `SKILL.md` and `references/schema-to-web.md` (normal Create/Edit form cards omit section headings and descriptions; only `<BaseCollapsible>` carries a title-only header, `<DynamicSubTable>` sections may occasionally include a title/description, and rare unavoidable labels inside create cards are limited to small tertiary text with no description).

## 1.0.0 — 2026-12-07
- Initial release consolidating Haleta ERP Vue 3 Web instructions, `haleta-ui-ux-craft` design taste, QMT typography (`Inter` + `JetBrains Mono`) and dark-mode semantic CSS tokens, QMT component/table specifications, and SQL schema-to-Web representation rules.
- Added [schema-to-web.md](references/schema-to-web.md) and [components-and-tables.md](references/components-and-tables.md).
- Added self-updating semantic versioning protocol (`PATCH` / `MINOR` / `MAJOR`).
