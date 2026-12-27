---
name: qmt-web
description: Unified QMT Web architecture, Haleta ERP UI/UX craft, typography/token standards, and SQL schema-to-UI runbook for building or refining Vue 3 web screens, forms, tables, drawers, and detail dossiers. Use via /qmt-web or whenever creating, editing, or auditing frontend pages and components in frontend/src/.
metadata:
  version: "1.24.1"
  last_updated: "2026-12-26"
---

# QMT Web — Haleta ERP Implementation Skill (`/qmt-web`)

> **Version:** `1.24.1` | **History:** [CHANGELOG.md](CHANGELOG.md) | **Living Skill:** Auto-updates its rules and version on new Web features or approved UX changes.

Build every Haleta ERP web screen strictly inside the **QMT Design System**, **Haleta UX Craft Laws**, and **Schema Alignment Standards**. Before coding, load the two detailed references inside this skill when your task touches schemas, tables, forms, or components:
- [Schema Representation Guide](references/schema-to-web.md) — SQL-to-UI mapping, Master-Child integrity, Tier 1/2/3 creation flows, `State` vs `Status`, lookup representation, and zero-phantom-field rules.
- [QMT Components & Table Specs](references/components-and-tables.md) — Exact Vue component APIs (`AppDataTable`, `DynamicSubTable`, `BaseDrawer`, `BaseBadge`, `BaseAlert`, `ApprovalWorkflowRail`, `FormCheckboxCard`, etc.) and pixel spacing rules.

Also check [haleta-ui-ux-craft](../../instructions/haleta-ui-ux-craft.instructions.md) and the scoped standards in `.agents/instructions/` for any newly approved visual refinements.

---

## 1. Pre-Flight Checklist (Mandatory Before Coding)

1. **Inspect Authoritative SQL First**: Check the owning schema (`HR Module Schema/HR_Schema_final-v4.sql`, `PMS/hr_pms-v9.sql` / `PMS/Designer 2 - hr_pms-v9.sql`, `Procurment Module Schema/Designer 1 - Procurement-v4.sql`, etc.) — never invent phantom columns, unbacked flags, or colloquial page names.
2. **Reuse Established Components & Composables**: Check [COMPONENT_CATALOG.md](../../../frontend/src/components/common/COMPONENT_CATALOG.md) (and barrel `frontend/src/components/common/index.ts`) before creating anything custom. Never write raw `<select>`, `<input type="checkbox">`, `<span class="status-pill">`, inline `.toast-bar` alerts, ad-hoc file-ref text inputs / custom dropzone `<div>`s (ALWAYS use `<FormFileUpload>` matching Figma `Dropzone` `3345:4137` + `File upload item` `4102:11054`), or arbitrary UI `<svg>` icons (use named `lucide-vue-next` icons + `IconColumnSolid.vue` only).
3. **Inspect Live Route & Data Stores**: Check `frontend/src/router/` and existing module data stores so routes, `globalSearchCatalog.ts`, and `AppSidebar.vue` stay synchronized.

---

## 2. QMT Fonts, Colors & Dark Mode Tokens

- **Authoritative QMT Typography & Strict Type Scale (`Inter` + `tabular-nums`, Zero Off-Scale Sizes)**:
  - Bundled locally via `@fontsource/inter` (`400`, `500`, `600`, `700`) and `@fontsource/jetbrains-mono` (`400`, `500`, `600`) in `frontend/src/main.ts`.
  - Use **`var(--qmt-font-family-sans)`** (NEVER hardcoded `'Inter', ...` strings), **`letter-spacing: 0`**, and ONLY QMT weights (**`400`, `500`, `600`, `700`** — never `450`/`550`) consistently across **all** directory tables, create forms, detail dossiers, document numbers (`PO-2026-0455`, `GRN-9912`), dates, quantities, and currency amounts — paired with `font-variant-numeric: tabular-nums` (`.tabular-nums`) for clean numerical alignment. **NEVER** apply `.font-mono` or `var(--qmt-font-family-mono)` to ERP document codes, numbers, or tables (reserve `JetBrains Mono` strictly for code snippets/technical blocks and rich-text monospace picker).
  - **Strict QMT Font-Size Ladder (`--qmt-font-size-*`)**: Use ONLY the official QMT scale tokens — **`xs` (`11px / 16px`)**, **`sm` (`13px / 18px`)**, **`md` (`14px / 20px`)**, **`lg` (`16px / 24px`)**, **`xl` (`18px / 26px`)**, **`2xl` (`21px / 28px`)**, **`3xl` (`26px / 34px`)**, `4xl` (`34px`), `5xl` (`40px`), `6xl`/`desk` (`48px`), `7xl` (`58px`). **NEVER** author off-scale or fractional hardcoded `px` sizes (`10px`, `11.5px`, `12.5px`, `13.5px`, `14.5px`, `15px`, `17px`, `22px`, `28px`) or non-zero `letter-spacing`. Table headers use `xs` (`11px` SemiBold), table cells use `sm` (`13px`), **sidebar text uses `sm` (`13px` min — nav items, section titles, badges, switcher, footer) to `md` (`14px` max — module title trigger)**, card/modal titles use `md`–`lg` (`14px`–`16px` SemiBold), and page/activity headers use `xl` (`18px` SemiBold). Standard `md` buttons and tabs target `36px` height, while **Input family controls (`FormInput`, `FormSelect`, `FormCombobox`, `FormTextarea`, `UserEmailLookup`) strictly replicate Figma `QMT · Input family` (`5274:6434`) and default to `size="md"`**: `sm` = **`40px`** (`12px` px), **`md` (default)** = **`44px`** (`14px` px), `lg` = **`48px`** (`16px` px), `20px` leading/chevron icons, `16px` help/status icons, input-scoped `Label/md` (`14px/20px` `600`), `Body/md` (`16px/24px` `400`, `#404040`), `Caption/sm` (`12px/18px` `400`), `requiredIndicator` (`default` | `asterisk` | `optional`), `:read-only` (`#f5f5f5`, no shadow), `loading` (`aria-busy` + spinner), password toggle + Caps Lock notice, number `chevrons`/`split` spinbutton keyboard nav, and APG combobox/select keyboard navigation. Data table headers use `34px` (`padding: 7px 14px`) and body cells use `38px` minimum height (`padding: 7px 14px`, `.erp-table tbody tr { height: auto !important; }`).
- **Darkest Text/Icon Color Law, Table Text Hierarchy & Strict Table Left-Alignment Law**: **Secondary (`#404040` / `var(--alias-color-text-secondary)` / `icon-secondary`)** is the darkest text and icon color system-wide (do not use `#262626` or `#0f172a`/`#2563eb` generic slate/blue). Inside data tables (directory, detail, and `DynamicSubTable` alike), **ALL data columns — including text, quantities, percentages, and monetary amounts — MUST be LEFT-ALIGNED (`text-align: left`)** — **NEVER** right-align table column headers or data cells (`align: 'right'`, `.th-right`, `.td-right`, `.td-num { text-align: right }`). **ALL main/primary text across EVERY table column (`<td>`) MUST use Secondary (`#404040` / `var(--alias-color-text-secondary)`)** — NEVER color regular single-line data columns in Tertiary (`#737373`). **Tertiary (`#737373` / `var(--alias-color-text-tertiary)`)** inside table cells is **strictly reserved for second-line stacked subtitles below a primary cell title** (e.g. `.cell-sub`, `.cell-subtext`, `.col-secondary-desc`, `.qmt-table-sub` for codes, emails, or supporting descriptions), `<MoneyValue />`'s smaller currency prefix, and empty-table placeholder text.
- **Currency Display Standard (`<MoneyValue />`)**: Whenever rendering monetary figures in tables, sub-tables, stat boxes, KPI cards, or detail dossiers, ALWAYS place the **currency code/symbol IN FRONT of the amount** (e.g. `ETB 12,500.00` — NEVER trailing `12,500.00 ETB`) using **`<MoneyValue :value="..." />`** (or `<MoneyValue :amount="..." :currency="..." />`). The currency prefix renders in a **slightly smaller font (`0.8em`, `font-weight: 500`, baseline-aligned)** than the `tabular-nums` amount. On **neutral/black text** (tables, KPI cards, stat pills, neutral metadata), the currency prefix uses **Tertiary color (`#737373`)**; inside **colored surfaces or semantic text** (`<BaseBadge>` non-gray variants, `<BaseAlert>` info/success/warning/error banners, or colored brand/success/warning/error figures), the currency prefix **adopts the section's semantic color** (`inherit` at subtle `0.82` opacity via `--qmt-money-currency-color`) instead of clashing gray.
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
   - **Where Primary CTAs & Alert Actions Live**:
     - Directory pages: `+ Create [Noun]` inside `<AppDataTable #actions>`.
     - Create / non-tabbed operational detail workspaces: Top-right `.top-bar-actions` on the transparent breadcrumb bar is reserved **strictly for the document's own default next lifecycle progression actions** (a committing step reads `Submit`; openers and operations keep their names, e.g. `Run Invoice Match`, `Lock Period`) plus the `MoreVertical` menu.
     - **Alert-Driven & Linked-Document Button Law**: **NEVER** place alert-related actions, remediation prompts, or linked-document shortcuts (`Open SIA-...`, `Raise Improvement Action`, `Open APH-...`, `Open IM-...`, `Open PEX-...`, `Open Source GRN`, `Open Purchase Order`, `Re-Lock Now`) in the top breadcrumb bar. Whenever a contextual alert/info banner appears (`Improvement Action Linked`, `Mandatory Improvement Action Required`, `Handed Over to Accounts Payable`, `Invoice Match Linked`, `Policy Exception Required`, `Time-Boxed Reopen Active`, etc.), its action button **MUST live strictly inside `<BaseAlert><template #button>...</template></BaseAlert>`** (and upstream references remain clean inline links inside the hero/metadata card).
     - **Tabbed Hubs**: Primary action lives inside the **active tab's own section header**, never in the breadcrumb bar.
     - Approval-gated (`ApprovalWorkflowRail`) & read-only detail profiles: **Zero** floating `Edit`/`Delete`/`Activate` buttons in the top bar.
2. **Above-the-Metrics & Clean Single-Directory Rule**:
   - **No Redundant Secondary Tabs on Operational Directories**: Never add secondary view/matrix tabs (e.g., `Deadlines Calendar`, `Cascade Matrix`) onto a primary operational entity directory (`Performance Periods`, `Scorecards`, `Performance Agreements`, etc.) when child lines, alignments, or schedules are already inspected inside each record's detail dossier. Keep operational directories as a **clean single-table page** unless the page explicitly consolidates two distinct peer Aggregate Roots or a dedicated action-required sign-off queue.
   - Place `.metrics-grid` (`<MetricCard />`) bare on `#FAFAFA` canvas **ONLY** when nothing sits above or alongside it except `<AppBreadcrumb />`.
   - Whenever any Hero/Title/Banner sits above metrics OR tabs genuinely share the zone, nest `.metrics-grid` inside the white top card (`border-radius: 16px; padding: 20px 24px; gap: 20px;`).
3. **Common Page Width, Padding, Card Spacing & Table Action Hygiene**:
   - **Full-Width Page Canvas (`DashboardLayout.vue` Owns Outer Padding)**: `DashboardLayout.vue` `.page-content` already provides `padding: 20px 24px 32px 24px`. Every view root (`.list-page`, `.create-page`, `.detail-page`) MUST be **100% full-width** (`display: flex; flex-direction: column; gap: 20px;`) — **NEVER** add `max-width: ...px`, `margin: 0 auto`, or duplicate outer page padding on Create, Detail, or Directory pages.
   - **Unified Card, 3-Column Form Grid, Universal Slot-1 `<FormEntitySelect>` & Metric Spacing**: Outer Create/section cards (`.form-card`, `.clean-card`, `.subtable-card`, `<SubmitOnBehalfCard>`, and `<BaseCollapsible radius="lg">`) use **`16px` radius** (`var(--alias-radius-2xl, 16px)`), **`24px` padding**, **`20px` vertical stack gap**, and **`20px` form grid gap**, while nested inner sub-containers inside cards use concentric **`12px` radius** (`var(--alias-radius-xl, 12px)`). Full-page Create/Edit forms MUST use a **3-column grid (`repeat(3, minmax(0, 1fr))` — 3 inputs per row)**, never 2-per-row (reserve 2-column grids strictly for narrow modals/drawers). **Universal Entity Selection, Slot-1 Placement & Permission Lock Law (`<FormEntitySelect>` — Figma `5431:2`)**: Every entity selector MUST use **`<FormEntitySelect>`** (built on QMT **`<FormTreeSelect>`** hierarchical `Group → Entity → Branch → Shop/Outlet` tree select — NEVER flat `<FormSelect>`), MUST always sit in **Slot 1 (the very first field)** of any form or quick-create modal where an entity selection occurs (before `Name`, `Title`, or any other input), and MUST obey `useEntityPermission()`: enabled when the user has `canSelectEntity` permission, and automatically **`disabled` (locked to the user's assigned default entity)** when `!canSelectEntity` (pass `:ignore-permission-lock="true"` only on secondary target/counterparty branch selectors or parent-entity pickers). When a form has many fields, split it cleanly across multiple cards rather than jamming 15–30 fields into one card: **Card 1** for core identity/commercial fields (`6–9` fields), **Card 2+** (separate uncollapsed `.form-card`) for important operational/tax/schedule fields, and collapsed-by-default `<BaseCollapsible :default-open="false">` for optional/auto-filled/secondary fields and narrative `<FormRichText>`. `.metrics-grid` uses **`gap: 16px`**. Approval split layouts (`ApprovalWorkflowRail`) use **`gap: 24px`**. `#filter-panel` inside `<AppDataTable>` uses `.filter-panel-grid` (matching `BaseTable.vue`'s flex-wrap filter layout; never hardcoded `min-width: 580px`).
   - **`SaveStateBadge` Create vs. Edit vs. Draft Law**:
     - Brand-new **Create** opens with `isSaved = false, isDraft = false` → **`Not Saved`** (NEVER initialize `isSaved = ref(true)` on Create New, and never set `isSaved = true` inside `clearForm`).
     - Clicking **Save Draft** sets `isDraft = true, isSaved = true` → **`Draft Saved`**; clicking **Save / Submit** sets `isDraft = false, isSaved = true` → **`Saved`**.
     - Opening **Edit** on an existing draft shows **`Draft Saved`** (`isSaved = true, isDraft = true`); opening **Edit** on an existing non-draft shows **`Saved`** (`isSaved = true, isDraft = false`). Guard Edit hydration so deep watchers never clobber `isSaved` to `false` on mount.
     - Any subsequent user edit flips `isSaved = false` → **`Not Saved`**, and every edit form uses `<FormClearUndoButton>` + `useEditUndo()` so `✕ Clear Form` automatically switches to **`Undo Change`** (`<Undo2 />`) whenever fields change or `Clear Form` is clicked, reverting cleanly back to the saved snapshot (`Saved` / `Draft Saved`).
   - **Post-Save Redirect Law (Directory / Table View First)**: After saving or submitting any Create or Edit form (including Save Draft), ALWAYS navigate back to the entity's **Directory / Table View** (`router.push('/module/directory')`) — NEVER redirect to the individual detail page (`/module/directory/${id}`).
   - **Directory Table Lead Checkbox, Action Trigger & Floating Bar Hygiene**:
     - Integrate `<FormCheckbox>` **inside** the first lead column (`th.th-lead` / `td.td-lead` `.lead-cell-wrap`, `padding-left: 24px`) — never render a separate `.th-check` / `.td-check` column.
     - Always render the table row action button using the centered borderless `32×32` `<button type="button" class="btn-action-dots"><MoreVertical :size="18" /></button>` inside `th.th-actions` / `td.td-actions` (`width: 80px; text-align: center; padding-right: 24px;`) — never `<AppButton variant="tertiary">` or `<AppButton variant="tertiary-gray">` inside `td-actions`.
     - **Remove Unrelated Table Actions & Keep Labels Crisp**: Directory table row kebab menus contain ONLY real entity CRUD/domain actions, using **short 1-word labels wherever the row context already names the entity** (`View`, `Edit`, `Duplicate`, `Submit`, `Issue`, `Approve`, `Reject`, `Deactivate`, `Activate`, `Cancel`, `Delete` — NEVER verbose `Edit Purchase Order`, `Delete Plan`, `View Route Details`, `Deactivate Rule`). Reserve 2–3 word labels strictly when disambiguation is genuinely important (e.g. `Quick Edit` vs `Full Editor`, `Create Version`, `Open Invoice`, `Convert to PO`, `Convert to RFQ`, `Close Permanently`). Never put `Print`, dummy `Refresh`/`Sync` toasts, or raw `Change Status` bypass modals in directory table rows.
     - **Rounded Action Menu, Calm Separated Lifecycle/Danger Section & Hover-Reveal Standard (`BaseDropdownMenu`, `TopbarProfileMenu`, `TableFloatingBar`, `AppSidebar`)**:
     - All action dropdown popovers use a softer rounded container (`--qmt-dropdown-panel-radius: 14px`, `--qmt-dropdown-panel-padding: 6px`) with concentric inner item hover radius (`--qmt-dropdown-item-radius: 8px`).
     - **Top Standard Actions** (`View Details`, `Edit`, `Duplicate`, `Export`, `User Profile`, `Settings`, etc.): BOTH title and icon render in **Secondary (`#404040`)** at rest and on hover (`#F5F5F5` neutral hover surface).
     - **Bottom Separated Confirmation / Lifecycle / Dangerous Section** (`Activate`, `Deactivate`, `Suspend`, `Close`, `Cancel`, `Reject`, `Revoke`, `Delete`, `Logout`, etc.): ALWAYS sit below a single horizontal divider line (`1px solid #E5E5E5`). At rest, they render calmly with **normal Secondary text (`#404040`)** and **Tertiary icon (`#737373`)** on a transparent background (NEVER permanently colored red/amber/green at rest). On `:hover` / `:focus-visible`, background surface + text + icon reveal their semantic tone together: **Delete / Cancel / Reject / Revoke / Logout** → Error Red (`#FEF2F2` bg, `#C10007` text, `#E7000B` icon); **Deactivate / Suspend / Close / Hold** → Warning Amber (`#FFFBEB` bg, `#BB4D00` text, `#E17100` icon); **Activate / Reactivate / Restore / Reopen** → Success Green (`#ECFDF5` bg, `#007A55` text, `#009966` icon).
     - **`<TableFloatingBar>`**: Always pass `:show="selectedRowIds.length > 0"` and explicitly disable every unused default button (`:showChangeStatus="false" :showActivate="false" :showDuplicate="false" :showEdit="false" :showExport="false" :showMore="false"`). Floating bar `Delete` (and `Activate`) stays calm Secondary text + Tertiary icon at rest and transitions its background, text, and icon together to Error Red (or Success Green for `Activate`) on hover.
     - **`useConfirmDelete()`**: Always `await` with an options object (`await confirmDelete({ entityType, entityName, count })`), never positional callback arguments.
   - **Zero Section Titles/Descriptions on Create Form Cards**: Standard Create/Edit form cards NEVER carry a section title (`<h2>`) or description (`<p>`). Exceptions are strictly limited to: (a) **collapsible sections (`<BaseCollapsible>`)**, which carry a **title only** (no description), (b) **Dynamic Table sections (`<DynamicSubTable>`)**, which may occasionally carry a title and description, and (c) the rare unavoidable divider case, which may use at most a **small-font tertiary title only** (`var(--qmt-font-size-xs, 11px)`, `var(--alias-color-text-tertiary)`, zero description).
   - **DynamicSubTable Header, Outline Stat Pill & Default Initial Row Law**:
     - EVERY `<DynamicSubTable>` section card MUST render a header row with **BOTH a Title (`14px` SemiBold `#404040` via `--qmt-font-size-md`) AND a Description (`13px` Regular `#737373` via `--qmt-font-size-sm`)** on the left (never description-only or headerless).
     - On the **top-right** of every `<DynamicSubTable>` section header, render counts, weights, or monetary totals inside the unified **White Outlined Stat Box** (`background: var(--alias-color-background-surface-elevated, #ffffff); border: 1px solid var(--alias-color-border-subtle, #e5e5e5); border-radius: 8px; padding: 6px 12px;`, label `#737373`, value `#404040` SemiBold `.tabular-nums`) — **NEVER** use primary blue fills (`#F1F7FE`), gray `#FAFAFA` fills, or bare unoutlined text.
     - **Empty Start Law**: On Web, every `<DynamicSubTable>` opens **empty** on Create (never `:default-initial-row="true"`, no blank or sample row in `v-model`, also after `Clear Form`); the built-in short tertiary `No rows yet` text shows. Figma: keep **at least one filled row** so the design shows its columns and controls. The empty prompt is compact (`14px 16px` padding, centered `TableProperties` icon). Required child lines are enforced on Save. A minimum-requirement tab is the exception: while unmet it shows progress in a `warning` badge, from `0 of 3`; once met it returns to the normal count.
     - **Validation on empty tables**: total/weight errors (`must equal 100%`), allocation bars and table-level alerts are hidden while the table is empty; they appear only once rows exist. Save-time validation still applies.
     - **Clean Expanded Row Modal Law (`#expand-modal` / `<DynamicTableModal>`)**: NEVER place `<BaseAlert>` banners, policy callouts, or computed metric/summary strips inside expanded row detail modals. Keep `#expand-modal` strictly focused on the row's form inputs, checkboxes, and textareas; use inline field `:error` for row-level validation and keep aggregate alerts on the owning parent table card.
     - **Unique Row Picker Law (`unique: true` + `getRowOptions`)**: Whenever a `DynamicSubTable` `select` column forbids duplicates across rows (e.g., Invited Suppliers, Evaluation Criteria, Required Documents, Publication Channels, Requisition/PO/GRN/Quotation Lines, Unit Members, Rating Grades, KPI Criteria), ALWAYS set `unique: true` on the column and bind `:options="getRowOptions('col_key')"` inside `#expand-modal` so already-selected values are excluded from subsequent rows at the source — NEVER show already-selected items in the next row only to render a duplicate-error alert banner. Once every option is taken, `+ Add Row` is disabled with a short reason beside it (`All perspectives are already added.`); the table does this itself for `unique` columns. Where uniqueness spans two columns (one level per measure), filter each row's list with `rowOptions` and pass the reason through `addRowDisabledText`.
     - **Inline Row Errors vs. Document/Section-Wide Alerts Law**: NEVER show a `<BaseAlert>` banner above a table for row/line-specific errors or warnings (over-quantity on a line, unqualified supplier on a row, duplicate row, missing cell value). Display line-specific errors and soft warnings directly inline on the offending cell via `DynamicTableColumn.error` / `warning` (and `:error` / `:hint` in `#expand-modal`). Reserve `<BaseAlert>` strictly for **document-wide or section-wide aggregate issues** (e.g. *Total Weights ≠ 100%*, *Invited Suppliers Below Minimum Quotations*, *Document Locked*, *Whole-Document Budget/Policy Threshold*).
   - **Alerts on main list pages sit above the table:** on a top-level page built on our standard table (`AppDataTable`), an alert or warning banner is its own part on top of the table, passed through its `#alert` slot, never inside the table card, toolbar or card view. Content inside create and detail pages keeps its alerts where they are, including in its section cards.
   - **Table + Card Views**: one `AppDataTable` (`v-model:view`, `#cards`, `activeFilters`); view tabs on the title row, `Create` in the toolbar (`#actions`), same toolbar in both views, `Columns` in table only, icon-only primary `BaseTabs` view tabs (also for tree/list), cards on phones, one `list-card` hover/selected style. See `table-architecture.instructions.md`.
   - **Unified Checkbox Standard (Pages, Modals & Table Columns)**:
     - **In Pages & Modals**: Every `<FormCheckbox>` uses the default `md` size (`16/24` Medium `#404040` title, `14/20` Regular `#737373` description; table cells use `size="sm"`, `14/20` and `12/18`) and MUST separate a short crisp `label` from its supporting `description` (never stuffing long parenthetical or em-dash sentences into `label` without `description`).
     - **In Table Columns (`DynamicSubTable`, `TableToggleCell`, and inline `<td>` boolean columns)**: ALWAYS use **`<FormCheckbox size="sm" />` paired with `Yes` / `No`** (`type: 'checkbox'` in `DynamicSubTable`) — **NEVER** use pill toggle switches (`<FormToggle>` or `.qmt-switch`) inside table columns. Reserve `<FormToggle>` strictly for instant runtime UI preferences outside tables (e.g., print preview switches, Submit-on-Behalf mode).
   - **Max-Cap Listing Law**: Use quiet outline cards (`transparent` at rest, `#FAFAFA` on hover) ONLY for naturally bounded small lists (1–6 items); use `<AppDataTable>` for any unbounded list (20–100+ items).
4. **Surface Escalation, Common Top-Anchored Modal & Compact Footer Law**:
   - Concise records (up to 10 required fields / compact info) → **Top-Anchored `<QuickCreateModal>` / working modal** (`align-items: flex-start` at shared `--qmt-modal-top-offset: clamp(48px, 7vh, 72px)`, growing downward up to `--qmt-modal-max-height: calc(100vh - var(--qmt-modal-top-offset) - var(--qmt-modal-bottom-offset))` with `--qmt-modal-bottom-offset: 40px`, pinning header/footer while body scrolls). Keep ONLY short static destructive confirmations (`<DeleteConfirmModal>`) vertically centered. Mix-list `View Details` must open one consistent surface.
   - **Compact Unified Modal & Dynamic Row Footer Standard**: All modal, confirmation, unsaved-changes, drawer, and expanded dynamic-row footers (`QuickCreateModal`, `DynamicTableModal`, `DeleteConfirmModal`, `UnsavedChangesModal`, `BaseDrawer`, `DynamicSubTable`, and custom modal footers) MUST render as a full-bleed bottom bar (`background-color: var(--alias-color-background-primary, #fafafa)`, `border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5)`, `padding: var(--qmt-modal-footer-padding, 12px 24px)`, zero rigid `74px`/`64px` heights) with uniform `<BaseButton size="sm">` (`32px`) controls matching `QuickCreateModal` — never floating unbordered buttons inside card padding or oversized `44px` raw `<button>` controls.
   - **Tab Count Badge Law**: A `0` count renders no badge (`BaseTabs` / `UnderlineTabs` handle this; never hand-roll a `0` badge). Whenever a primary (`<BaseTabs>`) or secondary (`<UnderlineTabs>`) tab displays a numeric count, ALWAYS pass it via the tab's `count` property so it renders inside a QMT badge — **NEVER** put numbers in parentheses or brackets inside `label` (e.g. `Daily Breakdown Schedule (5)` or `Appointed Members (3)`).
   - Rich multi-line inspection → **Right Slide-Over `<BaseDrawer position="right" width="680px–780px">`** (`100vh`, `16px` left radius, badge sealed in `#badge`, primary tables on top, collapsed 3-column metadata below).
   - Contextual secondary Create from parent dossier → **Bottom `<BaseDrawer position="bottom" height="92vh" :show-full-form="true">`** (`720px` centered stack, `Open Full Form` left of `×`). Flip trigger from `Create [Entity]` to `Open [Code]` (`ExternalLink`) once linked.
   - Standalone complex or 1:N Create flows → **Dedicated Full Page**.
5. **Restrained Badging, Banners & Feedback**:
   - **Never place a `<BaseBadge>` directly beside an action button**.
   - **No In-Page Toasts & Strict In-Card, Tab-Scoped `<BaseAlert>` Placement Law**: Always dispatch transient notifications via `useToast()` (`<BaseToaster>`). **NEVER float `<BaseAlert>` bare on the `#FAFAFA` page canvas** (directly under `<AppBreadcrumb>` or between top-level cards) — ALWAYS nest persistent `<BaseAlert>` banners strictly inside the `.detail-card`, `.form-card`, modal, or section card to which the alert applies, keep child-table/line/budget/threshold/KPI-group alerts strictly inside the **single owning tab** where the user edits those lines (NEVER duplicate or leak `Quoted Lines`, `Planned Items`, `Awarded Lines`, `RFQ Lines`, or `KPI Lines` alerts onto Tab 1 `Details`), and never use a banner solely to restate why a disabled button is disabled (use disabled state + `<BaseTooltip>`).
   - **Search, Placeholder & Intentional Create-Form Prefill Law**:
     - **Clean Unfilled Create Forms (Zero Arbitrary Demo Prefills)**: Clicking `+ Create` MUST open an **unfilled form** (`''` on user-chosen dropdowns, text, number, and date fields) so `<FormSelect>` controls display their crisp `Select [Core Noun]` placeholders and date inputs display `dd-mm-yyyy`. **NEVER** pre-populate Create forms with arbitrary demo IDs, sample targets/weights (`'100'`, `'25'`), or fake `{ value: '', label: 'None (...)' }` select options (use `:clearable="true"` on optional `<FormSelect>`s instead!). Prefilled data on Create is strictly limited to: **genuine workload-reducing defaults** (never sample table rows) (schema-mandated default enums or reactive upstream auto-derivation *after* the user selects a parent/source record, such as picking a `Scorecard` auto-filling its `Period` and `Due Date`).
     - **Crisp `1–2` Word Labels, Titles & `2–4` Word Record/Line Names**:
       - Keep all `<BaseTabs>`, `<BaseCollapsible>`, `.table-card-header` (`<h2>`/`<h3>`), column `<th>` headers, and `+ Create [Noun]` titles short (`1–2` words, zero `&` or multi-clause titles — e.g., `Details`, `Measures`, `Cascading`, `Governance`, `Roles`, `Buckets`, `Scoring`, `Monitoring`, `Implementation`, `Support`, `Create Period`, `Create Agreement` — NEVER `Governance, Adequacy & Monitoring` or `Measurement, Scoring & Cascade Lineage`).
       - Use crisp core-noun field & KV labels (`Entity`, `Period`, `Type`, `Parent`, `Plan`, `Level`, `Title`, `Unit`, `Team`, `Initiative`, `Theme`, `Scheme`, `Template`, `Group`, `Objective`, `Measure`, `Owner`, `Position`, `Target`, `Weight (%)` — NEVER redundant prefixes like `Operating Entity`, `Performance Period`, `Scorecard Objective`, `Action Plan Weight`, or `Means of Verification`).
       - Keep all seeded demo record titles, objective/measure/activity line names, option labels, and approval step titles short (**`2–4` words max**, zero `&` in options/badges, zero redundant em-dash suffixes like `H1 Individual Scorecard — Name`).
     - **Search Surface (`background-primary`) & Directory `searchPlaceholder` Formula**: Both topbar global search (`DashboardLayout.vue` `.search-wrap`) and all table search inputs (`BaseTable.vue` `.search-box-input`, `DynamicSubTable.vue` `.catalog-search-input`, and custom table toolbars) MUST use **`var(--alias-color-background-primary, #fafafa)`** instead of white (`#ffffff`). Directory `<AppDataTable searchPlaceholder="...">`: Strictly use the concise 2-word singular formula **`Search [entity]...`** (e.g. `Search order...`, `Search invoice...`, `Search receipt...`). **NEVER** list searchable columns (`Search GRN #, PO #, supplier, or waybill...`) or pluralize unnecessarily.
     - Text, Number, Textarea & RichText (`<FormInput>`, `<FormTextarea>`, `<FormRichText>`): **ZERO placeholder** (labels live cleanly above inputs — never add `Enter ...`, `e.g. ...`, `0.00`, hardcoded sample IDs, or multi-clause hints). Date inputs (`<FormInput type="date" />`) display the Calendar icon on the left, `dd-mm-yyyy` format text in the middle, and a compact per-input **`GC` / `EC`** switch button on the right (converting Gregorian ↔ Ethiopian Calendar live while always emitting canonical ISO `YYYY-MM-DD` to `v-model`).
     - Dropdown Selects (`<FormSelect>` — **Strict 2-Word `Select [Core Noun]` Law**): Dropdown placeholders MUST ALWAYS be **strictly 2 words**: `Select` + the **single major core noun** (`Select Plan`, `Select Period`, `Select Scorecard`, `Select Activity`, `Select Entity`, `Select Supplier`, `Select Currency`, `Select Template`, `Select Bucket` — **NEVER** 3+ word qualifiers like `Select Strategic Plan`, `Select Parent Period`, `Select Parent Scorecard`, or `Select Parent Activity`, because the field label above already provides the qualifier!). Inside `#filter-panel`, use `Select [Core Noun]` on placeholder and `All [Plural]` on the clear option.
   - **Optional-Only `<BaseCollapsible>`, Zero Redundant `#header-right` Status Notes, Narrative Rich Text & Edge-to-Edge Tables**:
     - **Optional-Only `<BaseCollapsible>` Law**: Only **optional** or supplementary sections belong inside `<BaseCollapsible>` (`chevronPosition="inline"`, title-only header with zero subtitle, collapsed by default `:default-open="false"`, `flush` whenever hosting a table). **NEVER** place a required (or conditionally required when active) field or section inside `<BaseCollapsible>`.
     - **Zero `'Required'` / `'Optional'` / `'Added'` / `'Empty'` Notes in `#header-right`**: Because collapsibles on forms/details only ever contain optional or supplementary sections, **never** render `#header-right` text or badges reading `'Optional'`, `'Required'`, `'Added'`, `'Empty'`, or `'Required on save'`. Reserve `#header-right` strictly for genuine non-zero counts (`v-if="uploadedFiles.length > 0"` → `2 files`, `3 Clauses`, `2/3 Signed`) or real entity status badges (`Version Locked`, `Synced from AMS`).
     - **Full-Page Create/Edit Long Text Placement Law**: Every header-level narrative/long-text field (`notes`, `description`, `reason`, `justification`, `terms`, `release_condition`, `remarks`, `exception_note`) on a full-page Create/Edit view MUST use **`<FormRichText placeholder="" :max-length="5000" />`** (never raw `<FormTextarea>`): if **optional**, render it with no `label` inside a collapsed-by-default `<BaseCollapsible :default-open="false" radius="md">` (no `'Optional'`/`'Added'` note); if **required** (or conditionally required when active), render it **uncollapsed inside a normal `.form-card` with `label="..." required`**. Reserve `<FormTextarea>` strictly for compact modals (`<QuickCreateModal>`, `<DynamicSubTable #expand-modal>`) and live chat/Q&A composers.
6. **Three Detail Page Archetypes & Activity Log**:
   - **Archetype 1 (Workflow + Approval)**: Left dossier + Right `<ApprovalWorkflowRail />` (`360px` / `68px` Focus mode via `PanelLeft`, `.step-card` surfaces `#FAFAFA`, `44px` circles + `2px` gradient lines).
   - **Archetype 2 (360° Master Dossier)**: Hero banner (no `<AvatarGroup>` stack when members are listed below) → Master Workspace Card (4 KPIs + primary `<BaseTabs />`; `<UnderlineTabs />` only beneath an existing `<BaseTabs />`) → Tab panels. On all view/detail pages, **`Edit` lives strictly inside the top-right 3-dot `MoreVertical` menu** (never inline text links or standalone header `Edit` buttons).
   - **Archetype 3 (In-Place Sanction)**: Submitter justification + approver-editable grid + progressive trail.
   - **Activity Log & Dashboard Visual Invariants (Transparent Canvas — Figma `10679:31692`)**: Sits **directly on the transparent `#FAFAFA` canvas** (NEVER wrapped in a white card!), with `18px` (`--qmt-font-size-xl`) SemiBold `Activity Log` header + BOTH `Filter` and `MoreVertical` (`size="md" :iconOnly="true"`, `BaseDropdownMenu`) buttons (`gap: 8px`), circular dots (**first/latest entry MUST use `icon-secondary` `#404040`**, **all older entries MUST use `icon-tertiary` `#737373`** — NEVER `#0B529C` or `#009966`) + `1px` vertical rails, `14px` (`--qmt-font-size-md`) Regular `#737373` text with inline date (`— MMM D, YYYY`), and inline action buttons revealed on `:hover`/`:focus-within`. On **all module Dashboards** (`StockSummary`, `ProcurementDashboardView`, etc.): (1) `<BadgeGroup>` MUST live at the **far right edge of the full-width `<AppBreadcrumb #extra>`** (never compressed left inside a shrunk row); (2) vertical stick/bar charts ALWAYS keep the **consistent primary brand-blue surface (`#F1F7FE` + `#BDDBFA`, hover `#E1EEFD` + `#83BFF6`)** — NEVER recolor bar charts per module; (3) **ONLY the Donut Chart palette and the right-side `<BadgeGroup>` color** change per module.
   - **Dates**: Always display via `formatDisplayDate()` / `formatDisplayDateRange()` (`MMM D, YYYY`).
7. **Strictly English Copy**: Zero Amharic/Ethiopic script or `*_am` fields unless requested by backend localization.

---

### Button Label Law (full text: [ui-copy](../../instructions/ui-copy.instructions.md) §7)
- **Commit buttons** read only `Save` (stores), `Submit` (sends forward or changes stage) or `Request` (asks for something refusable). Check what the handler does before naming.
- **New records** read `Create [Noun]`; `Add` only for existing things or child lines.
- **Noun over 17 characters** → drop the leading qualifier on the button (`Create Recommendation`); titles and breadcrumbs keep the full name.

---

## 4. Web Build & Verification Checklist

Before finishing any `/qmt-web` task:
1. Verify all imports, routes, sidebar items, and dark-mode semantic tokens (`--alias-color-*`, `--qmt-font-family-*`).
2. Confirm zero forbidden patterns (no `Border`/`border-bottom` under table headings, no raw `<select>`/`<input type="checkbox">`, no `variant` on `<BaseBadge>`, button labels follow the Button Label Law).
3. Run `cd frontend; npm run audit:ui` (`0` hard errors), `npm test` (`vitest run`), and `npx vite build` after final edits and confirm exit code `0` with all transformed modules clean. Inspect live rendered views in Chrome when browser inspection is active.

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
   - Edit the relevant rule in `SKILL.md` or `references/*.md` (and [haleta-ui-ux-craft](../../instructions/haleta-ui-ux-craft.instructions.md) if the refinement applies to shared UX taste).
   - Increment `metadata.version`, `metadata.last_updated`, and the header `**Version:**` badge in `SKILL.md`.
   - Prepend a concise entry to [CHANGELOG.md](CHANGELOG.md) stating the new version, date, and what changed, and report the bump to the user.

## Save as Draft

**Save as Draft:** a create or detail page shows the 3-dot `Save as Draft` item only when that record's status list in the module schema includes `draft`. No `draft` status, no item (and no 3-dot menu if it would be empty).

## Metric card icon colours

**Four metric cards, four icon colours:** a row of four `MetricCard`s with icons shows brand blue, green, amber and purple, left to right. `MetricCard` does this itself; never pass `iconTone` to force two alike in such a row.

## Empty by default

**Create forms, popups, drawers and action dialogs open empty**: never invent text, notes, locations, amounts, people or a first-in-list pick, and never pre-sign attendance. Only today's date, the locked entity, currency, genuine system defaults and values from a record the user opened or picked may be filled.

## Parent/child lines

**Parent/child lines:** one `DynamicSubTable` in tree mode (`is-child-row` + `child-row-factory`), never a second table or card per parent, and no per-row delete buttons (tick rows, use the floating bar). The children total and its warning sit under the parent's value in the column it adds up (`Weight (%)`), via that column's `subtitle` and `subtitleWarning`, not under the name.

## Name, not Title

**Name, not Title:** a record's own name is labelled `Name` (`Clause Name`), in fields, columns, sort options and errors. `Title` stays only for a person's job title (`Job Title`, signatory title). The bare noun is not enough: the column or input holding the name reads `Measure Name`, never `Measure`; the bare noun is for picking or linking another record (`Measure` on a target).

## Clear parent labels

**Clear parent labels:** the label names what the link points to (`Parent Scorecard`, `Parent Period`), never a bare `Parent`; the placeholder stays two words (`Select Scorecard`).

## Dependent inputs

**Dependent inputs sit beside their trigger:** an input that appears because of another field's value renders right after that field, never further down the form. One to three inputs stay inline in the grid. One choice that reveals four or more inputs, or a table, gets its own block directly under the trigger's row, never at the bottom of the form. When a choice opens or fills something the user cannot see beside the input (another section, tab or popup), the triggering input shows a `hint` naming it, only while it applies: `Set its levels in the Standards section, below the Measures table.` It keeps the normal grey hint colour, never blue, with a small info icon (`hint-tone="info"` on `FormSelect`). Inputs that appear right beside the trigger need no hint. Example: `Currency` right after `Unit`, `Range Minimum`/`Range Maximum` right after `Polarity`, `Rating Scale` and `Tolerance` right after `Method`. An input with two triggers sits between them. Applies to pages, popups, drawers and `#expand-modal`.

## Problem checklist

**Problem checklist:** when Save or Submit fails on a full-page Create/Edit form, show every problem at once in `ProblemChecklist` (floating bottom-right, above the help button), never one toast at a time. Each item names the record and the problem (`Returned Plans: enter a score cap.`) and leads to its input: it switches tab, opens the section or row popup, scrolls, focuses and briefly outlines the field. `useProblemChecklist(collect)` reviews the form again as the user edits; a fixed item is struck through with a check at its end, and once all are fixed the card says so and offers the same action again (`Submit`, `Save as Draft`). The card can be collapsed or closed. Field-level errors still show on the inputs. Reference: `ScorecardCreate.vue`.

## Long row popups

A row popup with more than about twelve inputs keeps the everyday ones on top and folds the rest under a collapsed `Advanced` section (`BaseCollapsible surface="subtle" radius="md"`). A required input never sits inside it: one that becomes required by another field's value renders beside that field.

## Required inputs in line tables

An input that every row must fill is a **column** of its `DynamicSubTable`, even when the table then scrolls sideways. The row popup repeats the columns and adds the optional inputs. An input that only another choice makes required (a rating scale for the Qualitative method) is a column too: it appears right after that choice as soon as any row needs it, and is disabled on the rows that don't. Never write `Expand the row to…` for a required value.

A child table that exists only because of a choice in another table gets **its own tab**, shown while the choice applies, instead of a section at the bottom of the page; the choice's hint names the tab. Reference: Standards in `ScorecardCreate.vue`.

## Ask only what the system cannot know

When the schema has more fields than a user should fill, simplify the form and leave the schema alone:

- **Pick, don't describe:** a line that can come from a catalog starts with one picker. The record fills its own settings. Required ones stay visible as columns, filled and read-only.
- **Add from the search:** where the schema allows a one-off record, typing a name with no exact match offers `Add "name"` at the bottom of the dropdown (`onCreate` on a `DynamicSubTable` select column, `create-label` + `@create` on `FormSelect`). The new row's required columns are then open to fill, and it is stored when the form is saved. It also joins the shared list on its own page, so the popup asks for any value only that list requires, and nothing is guessed.
- **Calculated dates are one pick:** once an interval and a period are known, list the date ranges in one `Dates` select instead of two date inputs.
- **One input for overlapping fields:** show one choice and map it on save (`Linear` plus an optional score cap saves as capped).
- **Keep old values:** a hidden field shows again on a row that already holds a value, so nothing is lost silently.

Reference: Measures and Targets in `ScorecardCreate.vue`.

## Alerts and detail trees

- An alert button that opens a page, popup or drawer ends with the `ExternalLink` icon; `Create` keeps `Plus`.
- A problem a few inputs can settle is fixed in a popup on the same page, with the full form one click away.
- Title badges match the alert: warning on warning, error on error, success on success, `blue` on info; one shade darker than the banner, never white.
- A detail page keeps the create form's tabs, names, order and main columns; links to other records sit on their row and in its side panel, never in their own tab.
- Parent and child records on a detail page: one tree table, indented children, parents open and close, no branch lines.
- A main list whose records have parents in the same list is a tree table too: children indented under a parent that opens and closes, no `Parent` column; a found child keeps its parent above it.
- Read-only progress uses the shared `ProgressBar`, and its label says what it measures (`Time Passed`), never a bare `Progress`.
- Every link a detail page shows has a place to enter it on the create form, beside the record it belongs to.
- Fixed rows that repeat for each parent, such as a Banded measure's levels, get one collapsible section per parent: rows already listed (`fixed-rows`), no repeated parent column, the first section open, and a filled count or error badge in the header.
- A record's rows that need someone's approval after it is created, such as shares of a scorecard measure, get their own section on the tab they belong to, never only a side panel: a one-line purpose with an example, a `primary` button that opens a popup, a badge with how many wait, and visible `Approve` / `Reject` buttons on each proposed row (the one exception to the 3-dot menu). Rejecting asks for a reason; a changed row must be approved again. They can also be entered on the create form as an optional, closed section beside Targets; approving stays on the detail page.
- A directory table's row menu also offers the record's usual next actions (`Add Objective`, `Add Measure`, `Share Measure`, `Add Member`), each opening the right tab with the new row or popup ready. Show an action only when the record's status allows it. `Share Measure` follows the same split everywhere (menu, button, row `Edit`): a draft or returned scorecard opens its edit page on the Measures tab with Shared With expanded and a row ready; one already in effect opens its own page.
- One dropdown lists one kind of record. When a value can be a unit, a position or an employee, the first input picks the type and the next lists only that type (`Select Employee`), disabled until the type is chosen; changing the type clears the name. Never mix kinds in one grouped list.

## Scorecard weights, currency and checks

**Weights follow the framework:** read `scorecardWeights.ts`, never a fixed 100%. Share of Parent: children total 100% in their parent and measures total 100% in their objective. Share of Total: they add up to their parent's points. Weights off: no weight inputs, show `Equal`.

**A shared record's stricter rule stays on:** when a picked measure requires evidence, the checkbox is ticked and locked, with a description saying why. A scorecard may add proof, never drop it.

**Amounts use the record's own currency:** never write a fixed `ETB` beside a measure's value; use `formatCurrencyAmount`.

**A decision records its real result:** when an approval also stores a check (Plan Adequacy), the approver picks the result in the rail's `#resolution-extra` slot, right after Resolution; results that need a reason show a required note. Never save a result nobody chose.

**Mandatory means everyone at the level:** a mandatory objective reaches every scorecard at its level in the period once its plan is approved (`scorecardLevelRules.ts`). New forms open with it: name locked, tick locked, not deletable, weight empty and required on Submit. Plans already submitted are named in a warning, never changed.

**Minimum blocks, maximum guides:** a configured minimum shows as progress in the tab badge (`1 of 3`) and blocks Submit; a maximum only shows a warning. The level's own limit wins over the framework's.

## Figma metric card component

**Figma metric cards:** use the library `Metric card` (linked instance, `Size=Small`, trailing icon tile), never the old `ERP Metric Card`. The web `<MetricCard />` is unchanged.

## Figma frame sidebar

**Figma frame sidebar:** show only the frame's own page: module header, its section title and that one item, selected, with the web's icon for it (plus the footer). The web sidebar is unchanged and keeps the full menu.

## Checkbox, number and lead cells

**Checkbox, number and lead cells:** their geometry lives once in `frontend/src/style.css` (the "Table checkbox, number and lead-name cells" block), not in each page. A lead cell (checkbox, then name and code) starts at the same left edge in its header and body.

**Editing a plan never touches results:** rows already reported or locked are shown disabled on the edit form, cannot be deleted, and are left out of the save. Results change only on the record's own page.

**One place for the owner:** when a roles table exists, the owner comes from its first Responsible row and shows as a read-only field; never ask for it twice.

**Done needs its proof:** a record that requires evidence has an Evidence tab with `FormFileUpload`, and every path to Done (page, list, popup) uses the same check.

**Copying to another plan (Carry Over, Pass Down):** a popup asks for the scorecard, objective and target, fills in what can be worked out, and creates the linked record; it never only changes a status.

**One record, one form:** a line with its own roles, targets or evidence (an action plan activity) is created and edited on its own tabbed form (`ActionPlanCreate.vue`), never in a second page that edits all lines in one table. The parent record's page and row menu open that form with only the parent filled. Dates and other values are not filled silently: show the parent's period as a hint.
