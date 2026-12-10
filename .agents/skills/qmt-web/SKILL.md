---
name: qmt-web
description: Unified QMT Web architecture, Haleta ERP UI/UX craft, typography/token standards, and SQL schema-to-UI runbook for building or refining Vue 3 web screens, forms, tables, drawers, and detail dossiers. Use via /qmt-web or whenever creating, editing, or auditing frontend pages and components in frontend/src/.
metadata:
  version: "1.0.6"
  last_updated: "2026-12-10"
---

# QMT Web — Haleta ERP Implementation Skill (`/qmt-web`)

> **Version:** `1.0.6` | **History:** [CHANGELOG.md](CHANGELOG.md) | **Living Skill:** Auto-updates its rules and version on new Web features or approved UX changes.

Build every Haleta ERP web screen strictly inside the **QMT Design System**, **Haleta UX Craft Laws**, and **Schema Alignment Standards**. Before coding, load the two detailed references inside this skill when your task touches schemas, tables, forms, or components:
- [Schema Representation Guide](references/schema-to-web.md) — SQL-to-UI mapping, Master-Child integrity, Tier 1/2/3 creation flows, `State` vs `Status`, lookup representation, and zero-phantom-field rules.
- [QMT Components & Table Specs](references/components-and-tables.md) — Exact Vue component APIs (`AppDataTable`, `DynamicSubTable`, `BaseDrawer`, `BaseBadge`, `BaseAlert`, `ApprovalWorkflowRail`, `FormCheckboxCard`, etc.) and pixel spacing rules.

Also check [haleta-ui-ux-craft](../haleta-ui-ux-craft/SKILL.md) for any newly approved visual refinements.

---

## 1. Pre-Flight Checklist (Mandatory Before Coding)

1. **Inspect Authoritative SQL First**: Check the owning schema (`HR/HR_Schema_final-v4.sql`, `Procurment Module Schema/Designer 1 - Procurement-v4.sql`, etc.) — never invent phantom columns, unbacked flags, or colloquial page names.
2. **Reuse Established Components & Composables**: Inspect `frontend/src/components/` before creating anything custom. Never write raw `<select>`, `<input type="checkbox">`, `<span class="status-pill">`, inline `.toast-bar` alerts, or arbitrary UI `<svg>` icons (use named `lucide-vue-next` icons + `IconColumnSolid.vue` only).
3. **Inspect Live Route & Data Stores**: Check `frontend/src/router/` and existing module data stores so routes, `globalSearchCatalog.ts`, and `AppSidebar.vue` stay synchronized.

---

## 2. QMT Fonts, Colors & Dark Mode Tokens

- **Authoritative QMT Typography (QMT `Inter` Everywhere + `tabular-nums`)**:
  - Bundled locally via `@fontsource/inter` (`400`, `500`, `600`, `700`) and `@fontsource/jetbrains-mono` (`400`, `500`, `600`) in `frontend/src/main.ts`.
  - Use **`var(--qmt-font-family-sans)` (`Inter`, `letter-spacing: 0`)** consistently across **all** directory tables, create forms, detail dossiers, document numbers (`PO-2026-0455`, `GRN-9912`), dates, quantities, and currency amounts — paired with `font-variant-numeric: tabular-nums` (`.tabular-nums`) for clean numerical alignment. **NEVER** apply `.font-mono` or raw `ui-monospace` to ERP document codes, numbers, or tables (reserve `JetBrains Mono` strictly for code snippets/technical blocks).
- **Darkest Text/Icon Color Law & Table Text Hierarchy**: **Secondary (`#404040` / `var(--alias-color-text-secondary)` / `icon-secondary`)** is the darkest text and icon color system-wide (do not use `#262626` or `#0f172a`/`#2563eb` generic slate/blue). Inside data tables (directory and detail tables alike), use **Secondary (`#404040`)** for the **first (lead) column's primary text** (and exceptionally for a standout anchor cell such as a grand total), while **all other standard data columns** (and lead subtitles) MUST use **Tertiary (`#737373` / `var(--alias-color-text-tertiary)`)** so rows stay visually quiet and scannable.
- **Palette & Dark Mode Safety**:
  - Light canvas: `#FAFAFA` (`--alias-color-background-primary`); elevated cards: `#FFFFFF` (`--alias-color-background-surface-elevated`); subtle borders: `#E5E5E5` (`--alias-color-border-subtle`); brand blue: `#0B529C`; success: `#009966`; error: `#E7000B`; warning: `#E17100`; info: `#0069A8`.
  - **Zero Bare Hex Inside Components**: Wrap surface, border, text, and icon colors in `--alias-color-*` / `--qmt-*` semantic CSS variables so `[data-theme="dark"]` switches cleanly without bright white spots.

---

## 3. Core UX & Layout Architecture Laws

1. **Transparent Canvas Breadcrumbs & Top Action Rules**:
   - `<AppBreadcrumb>` ALWAYS sits directly on `#FAFAFA` canvas (`background: transparent; border: none; box-shadow: none;`). Intermediate items MUST be clickable (`to` / `onClick`).
   - Top-level directories show **only** the exact page name (`[{ label: 'Exact Page Name' }]`).
   - **Zero Back Buttons** anywhere (`← Back to ...` is forbidden).
   - **Breadcrumb Badge Sealing**: Place status/save-state badges strictly inside `<AppBreadcrumb><template #badge>...</template></AppBreadcrumb>` (1 overall workflow `Status`, or `State` fallback if the entity has no `Status`). Never duplicate status inside detail hero cards.
   - **Where Primary CTAs Live**:
     - Directory pages: `+ Create [Entity]` inside `<AppDataTable #actions>`.
     - Create / non-tabbed operational workspaces: Top-right `.top-bar-actions` on the transparent breadcrumb bar.
     - **Tabbed Hubs**: Primary action lives inside the **active tab's own section header**, never in the breadcrumb bar.
     - Approval-gated (`ApprovalWorkflowRail`) & read-only detail profiles: **Zero** floating `Edit`/`Delete`/`Activate` buttons in the top bar.
2. **Above-the-Metrics Rule**:
   - Place `.metrics-grid` (`<MetricCard />`) bare on `#FAFAFA` canvas **ONLY** when nothing sits above or alongside it except `<AppBreadcrumb />`.
   - Whenever any Hero/Title/Banner sits above metrics OR tabs share the zone, nest `.metrics-grid` inside the white top card (`border-radius: 16px; padding: 20px 24px; gap: 20px;`).
3. **Common Page Width, Padding, Card Spacing & Table Action Hygiene**:
   - **Full-Width Page Canvas (`DashboardLayout.vue` Owns Outer Padding)**: `DashboardLayout.vue` `.page-content` already provides `padding: 20px 24px 32px 24px`. Every view root (`.list-page`, `.create-page`, `.detail-page`) MUST be **100% full-width** (`display: flex; flex-direction: column; gap: 20px;`) — **NEVER** add `max-width: ...px`, `margin: 0 auto`, or duplicate outer page padding on Create, Detail, or Directory pages.
   - **Unified Card, Grid & Metric Spacing**: All cards (`.form-card`, `.detail-card`, `.clean-card`, and `<BaseCollapsible radius="md">`) use **`12px` radius**, **`24px` padding**, **`20px` vertical stack gap**, and **`20px` form grid gap** (`.form-grid-3` / `.form-grid-2`). `.metrics-grid` uses **`gap: 16px`**. Approval split layouts (`ApprovalWorkflowRail`) use **`gap: 24px`**. `#filter-panel` inside `<AppDataTable>` uses `.filter-panel-grid` (matching `BaseTable.vue`'s flex-wrap filter layout; never hardcoded `min-width: 580px`).
   - **Directory Table Lead Checkbox, Action Trigger & Floating Bar Hygiene**:
     - Integrate `<FormCheckbox>` **inside** the first lead column (`th.th-lead` / `td.td-lead` `.lead-cell-wrap`, `padding-left: 24px`) — never render a separate `.th-check` / `.td-check` column.
     - Always render the table row action button using the centered borderless `32×32` `<button type="button" class="btn-action-dots"><MoreVertical :size="18" /></button>` inside `th.th-actions` / `td.td-actions` (`width: 80px; text-align: center; padding-right: 24px;`) — never `<AppButton variant="tertiary">` or `<AppButton variant="tertiary-gray">` inside `td-actions`.
     - **Remove Unrelated Table Actions**: Directory table row kebab menus contain ONLY real entity CRUD/domain actions (`View Details`, `Edit` when mutable, domain shortcuts, `Deactivate`/`Activate`, divider, `Delete`). Never put `Print`, dummy `Refresh`/`Sync` toasts, or raw `Change Status` bypass modals in directory table rows.
     - **`<TableFloatingBar>`**: Always pass `:show="selectedRowIds.length > 0"` and explicitly disable every unused default button (`:showChangeStatus="false" :showActivate="false" :showDuplicate="false" :showEdit="false" :showExport="false" :showMore="false"`).
     - **`useConfirmDelete()`**: Always `await` with an options object (`await confirmDelete({ entityType, entityName, count })`), never positional callback arguments.
   - **Zero Section Titles/Descriptions on Create Form Cards**: Standard Create/Edit form cards NEVER carry a section title (`<h2>`) or description (`<p>`). Exceptions are strictly limited to: (a) **collapsible sections (`<BaseCollapsible>`)**, which carry a **title only** (no description), (b) **Dynamic Table sections (`<DynamicSubTable>`)**, which may occasionally carry a title and description, and (c) the rare unavoidable divider case, which may use at most a **small-font tertiary title only** (`12px`–`13px`, `var(--alias-color-text-tertiary)`, zero description).
   - **DynamicSubTable Default Initial Row Law**: EVERY `<DynamicSubTable>` MUST pass `:default-initial-row="true"` and initialize its `v-model` array with **at least 1 default/example row** (both on initial mount, edit hydration when empty, and after `Clear Form`) — **NEVER** pass `:default-initial-row="false"` or leave a dynamic table rendering empty on open. For optional child tables, cleanly filter out untouched blank placeholder rows during save/validation.
   - **Max-Cap Listing Law**: Use quiet outline cards (`transparent` at rest, `#FAFAFA` on hover) ONLY for naturally bounded small lists (1–6 items); use `<AppDataTable>` for any unbounded list (20–100+ items).
4. **Surface Escalation Law**:
   - Concise records (1–5 fields / compact info) → **Centered `<BaseModal>` / `<QuickCreateModal>`**. Mix-list `View Details` must open one consistent surface.
   - Rich multi-line inspection → **Right Slide-Over `<BaseDrawer position="right" width="680px–780px">`** (`100vh`, `16px` left radius, badge sealed in `#badge`, primary tables on top, collapsed 3-column metadata below).
   - Contextual secondary Create from parent dossier → **Bottom `<BaseDrawer position="bottom" height="92vh" :show-full-form="true">`** (`720px` centered stack, `Open Full Form` left of `×`). Flip trigger from `Create [Entity]` to `Open [Code]` (`ExternalLink`) once linked.
   - Standalone complex or 1:N Create flows → **Dedicated Full Page**.
5. **Restrained Badging, Banners & Feedback**:
   - **Never place a `<BaseBadge>` directly beside an action button**.
   - **No In-Page Toasts & Strict In-Card `<BaseAlert>` Placement Law**: Always dispatch transient notifications via `useToast()` (`<BaseToaster>`). **NEVER float `<BaseAlert>` bare on the `#FAFAFA` page canvas** (directly under `<AppBreadcrumb>` or between top-level cards) — ALWAYS nest persistent `<BaseAlert>` banners strictly inside the `.detail-card`, `.form-card`, modal, or section card to which the alert applies, and never use a banner solely to restate why a disabled button is disabled (use disabled state + `<BaseTooltip>`).
   - **Search & Form Input Placeholder Standard**:
     - Directory `<AppDataTable searchPlaceholder="...">`: Strictly use the concise 2-word singular formula **`Search [entity]...`** (e.g. `Search order...`, `Search invoice...`, `Search receipt...`). **NEVER** list searchable columns (`Search GRN #, PO #, supplier, or waybill...`) or pluralize unnecessarily.
     - Text, Number, Textarea & RichText (`<FormInput>`, `<FormTextarea>`, `<FormRichText>`): **ZERO placeholder** (labels live cleanly above inputs — never add `Enter ...`, `e.g. ...`, `0.00`, hardcoded sample IDs, or multi-clause hints).
     - Dropdown Selects (`<FormSelect>`): Use crisp Title Case **`Select [Core Noun]`** in forms/modals (`Select Supplier`, `Select Currency`), and `All [Plural]` or `Select [Core Noun]` inside `#filter-panel`.
   - **Collapsibles & Edge-to-Edge Tables**: `<BaseCollapsible>` ALWAYS uses `chevronPosition="inline"`, title-only headers (no subtitle), collapsed by default (`:default-open="false"`), badges/counts in `#header-right`, and `flush` whenever hosting a table.
6. **Three Detail Page Archetypes & Activity Log**:
   - **Archetype 1 (Workflow + Approval)**: Left dossier + Right `<ApprovalWorkflowRail />` (`360px` / `68px` Focus mode via `PanelLeft`, `.step-card` surfaces `#FAFAFA`, `44px` circles + `2px` gradient lines).
   - **Archetype 2 (360° Master Dossier)**: Hero banner → Master Workspace Card (4 KPIs + narrative with inline `[Edit Record]` link + flush `<UnderlineTabs>`) → Tab panels.
   - **Archetype 3 (In-Place Sanction)**: Submitter justification + approver-editable grid + progressive trail.
   - **Activity Log (Transparent Canvas — Figma `10679:31692`)**: Sits **directly on the transparent `#FAFAFA` canvas** (NEVER wrapped in a white card!), with `20px` SemiBold `Activity Log` header + BOTH `Filter` and `MoreVertical` (`size="md" :iconOnly="true"`, `BaseDropdownMenu`) buttons (`gap: 8px`), `5px` circular dots (`icon-secondary` `#404040` latest, `icon-tertiary` `#737373` older) + `1px` vertical rails, `16px` Regular `#737373` text with inline date (`— MMM D, YYYY`), and inline action buttons revealed on `:hover`/`:focus-within`.
   - **Dates**: Always display via `formatDisplayDate()` / `formatDisplayDateRange()` (`MMM D, YYYY`).
7. **Strictly English Copy**: Zero Amharic/Ethiopic script or `*_am` fields unless requested by backend localization.

---

## 4. Web Build & Verification Checklist

Before finishing any `/qmt-web` task:
1. Verify all imports, routes, sidebar items, and dark-mode semantic tokens (`--alias-color-*`, `--qmt-font-family-*`).
2. Confirm zero forbidden patterns (no `Border`/`border-bottom` under table headings, no raw `<select>`/`<input type="checkbox">`, no `variant` on `<BaseBadge>`, no `Add` except `+ Add Row` in `DynamicSubTable`).
3. Run `cd frontend; npx vite build` after final edits and confirm exit code `0` with all transformed modules clean. Inspect live rendered views in Chrome when browser inspection is active.

---

## 5. Living Skill Versioning & Auto-Update Protocol

Keep `qmt-web` synchronized whenever Web features, QMT components, schema patterns, or user-approved UX refinements evolve:

1. **When to Update**:
   - The user approves a new visual pattern, component rule, font/token update, or layout standard for Web.
   - A new shared component (`frontend/src/components/`), detail archetype, or schema mapping convention is introduced.
   - A mistake or edge case is corrected during Web implementation so it is never repeated.
2. **Semantic Version Bump (`MAJOR.MINOR.PATCH`)**:
   - **`PATCH` (`1.0.0` → `1.0.1`)**: Clarifications, typo/rule refinements, bug-prevention notes, or small token tweaks.
   - **`MINOR` (`1.0.0` → `1.1.0`)**: New component contracts, new schema-to-Web patterns, or new feature layout standards.
   - **`MAJOR` (`1.0.0` → `2.0.0`)**: Breaking architectural or design-system overhauls.
3. **Required Update Steps**:
   - Edit the relevant rule in `SKILL.md` or `references/*.md` (and [haleta-ui-ux-craft](../haleta-ui-ux-craft/SKILL.md) if the refinement applies to shared UX taste).
   - Increment `metadata.version`, `metadata.last_updated`, and the header `**Version:**` badge in `SKILL.md`.
   - Prepend a concise entry to [CHANGELOG.md](CHANGELOG.md) stating the new version, date, and what changed, and report the bump to the user.
