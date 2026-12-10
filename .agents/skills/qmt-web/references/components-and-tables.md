# QMT Web — Authoritative Component Matrix & Table Specs

Never delete or bypass shared components in `frontend/src/components/`. Every control MUST use its designated QMT component.

---

## 1. Component Selection Matrix

| Category | Primary Component | Specialized / Variant | Hard Constraints |
| :--- | :--- | :--- | :--- |
| **Breadcrumb** | `<AppBreadcrumb>` | `#badge` slot (`<SaveStateBadge>` / `<BaseBadge>`) | Sits bare on `#FAFAFA` canvas; intermediate items clickable (`to`/`onClick`); **zero** Back buttons or floating top CRUD buttons on detail profiles. |
| **Directory Tables** | `<AppDataTable>` | `<BaseTable>`, `<BasePagination>`, `<TableFloatingBar>` | Exact props: `title`, `subtitle`, `v-model:searchQuery`, `searchPlaceholder="Search [entity]..."` (strictly concise singular `Search [entity]...` — never comma-separated column lists), `v-model:currentSort`, `v-model:sortOrder`, `v-model:currentPage`, `v-model:perPage`, `:totalEntries`, `:filterCount`, `:showSort="true"`, `@toggleColumn`, `@resetFilter`, `#filter-panel` slot, and `size="sm"` `+ Create` CTA inside `#actions`. Keep demo titles, badge labels, and cell names crisp (`2–4` words, never verbose parenthetical sentences). |
| **Inline Table Controls** | `<FormCheckbox>` | `<TableToggleCell size="sm">` (booleans), `<BaseAvatar>` (lead only) | Integrated in Lead col 1 (`300–340px`); Actions col **titled** (`Action`/`Actions`) using `<MoreVertical>` `.btn-action-dots` (`outline: none !important`). Never loose inline View/Edit/Trash icons. |
| **1:N Sub-Tables** | `<DynamicSubTable>` | `<DynamicTableModal>` (`#expand-modal`), Stacked Cards | **3–5 scanning columns**, `68px` `th-lead`/`td-lead` (`11px` pad, `12px` gap), `padding: 24px` wrapper, **ALWAYS `:default-initial-row="true"` with at least 1 pre-populated default/example row** (never `:default-initial-row="false"` or blank on mount; filter untouched blank optional rows on save), `+ Add Row` only, left-aligned numbers, `switch` in table vs `<FormCheckbox>` in modal. |
| **Inputs & Selects** | `<FormInput>` | `<FormSelect>`, `<FormCombobox>`, `<FormTextarea>`, `<FormRichText>` | Text/number/textarea/richtext have **zero placeholder**; Selects use `Select [Core Noun]` + `teleport: true`; Date uses `DD/MM/YYYY` (`From` = today); disabled fields use `<FormInput disabled />`. |
| **Toggles & Cards** | `<FormCheckbox>` | `<FormToggle>` (instant runtime), `<FormCheckboxCard>` | `<FormCheckboxCard>` strictly for real SQL `bool` columns gating dependent inputs (`#FAFAFA` collapsed / `#FFFFFF` expanded, `12px` radius, `16px` pad). |
| **Tabs** | `<BaseTabs type="rounded">` | `<UnderlineTabs>` | Single/top-level tab tier = Primary pill `<BaseTabs>` (with leading Lucide icons on 1:N Create tabs); Secondary tabs inside cards/sections = `<UnderlineTabs :show-bottom-border="false" size="sm" color="brand" />`. **ALWAYS express tab counts via the `count` property on `BaseTabItem`/`UnderlineTabItem`** (renders the native QMT badge pill) — **NEVER concatenate `(N)` or `, N` inside `tab.label`**. Omit `count` on passive directory tabs; show `count` on 1:N Create tabs, breakdown tabs, or urgent queues (`countColor: 'warning'` with solid warning pill when active if count `> 0`). |
| **Badges & Alerts** | `<BaseBadge :color="...">` | `<BadgeGroup>`, `<BaseAlert>`, `useToast()` | Bind `:color="..."` (never `:variant`), `gray` strictly for `state === 'inactive'`. Always nest persistent `<BaseAlert>` banners **inside** the owning `.detail-card`, `.form-card`, or modal — NEVER bare on `#FAFAFA` canvas; use `useToast()` for transient notifications. |
| **Modals & Drawers** | `<QuickCreateModal>` | `<BaseModal>`, `<BaseDrawer>`, `useConfirmModal()` | Right drawer `680px–780px` (`100vh`, `16px` left radius, `#badge` on title); Bottom drawer `92vh` (`100vw`, `16px` top radius, `720px` stack, `Open Full Form` left of `×`). Rectangular `tertiary-gray` (`8px`) close `×`. Canonical confirmations via `useConfirmModal()` (`Delete`, `Deactivate`, `Activate`). |
| **Workflow & Collapsibles** | `<ApprovalWorkflowRail>` | `<BaseStepper>`, `<BaseCollapsible>` | Approval rail strictly on Right (`360px`/`68px`) with `PanelLeft` Focus toggle, `.step-card` surfaces `#FAFAFA`, `44px` circles, `2px` gradient connectors. `<BaseCollapsible>` ALWAYS `chevronPosition="inline"`, title-only, `:default-open="false"`, `flush` when wrapping tables. |
| **Metrics & Charts** | `<MetricCard>` | `BarChart`, `LineChart`, `PieChart`, `DatePickerPopover` | Follow Above-the-Metrics Rule (`gap: 20px`). Exact props: **`label`**, **`value`** (use compact currency e.g. `ETB 7.75M`), **`subtext`**, **`:icon`**, **`:show-menu="false"`** — NEVER `title` or `subtitle`! Charts strictly inside `components/charts/`. |

---

## 2. Standard Table Visual Contract (Web CSS)

- **Header (`<th>`)**: `background: var(--alias-color-background-primary, #fafafa)`, `color: var(--alias-color-text-secondary, #404040)`, `12px` SemiBold (`600`), `line-height: 18px`, `border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5)`. Default ERP height: **`36px` (Compact)** (other valid densities: `40px` Small, `44px` Medium, `52px` Large).
- **Sort Arrows**: Render **only** on the active sorted column using single directional `16px` Lucide icons (`<ArrowUp :size="16" />` asc / `<ArrowDown :size="16" />` desc) in `var(--alias-color-icon-secondary, #404040)` — never `<ArrowUpDown>` or brand blue.
- **Columns & Wrapping**: Support 2-line identity (`name` `#404040` + optional `.tabular-nums` `code` `#737373`) **only** on the lead column; all remaining standard columns single-line only in **Tertiary (`#737373`)**, reserving Secondary (`#404040`) outside column 1 only for rare standout anchor cells (such as a final monetary total). Zero horizontal overflow/scrollbars on desktop directory tables (`5–8` visible columns default, rest hidden in Column Hider).
- **Edge-to-Edge Inside Cards & Collapsibles**: `.erp-table` inside any card or `<BaseCollapsible flush>` MUST have `0` left/right padding and `0` bottom padding when nothing sits below it. Table card titles (`.table-heading`) have **no `border-bottom`**.

---

## 3. Quick Create & Dynamic Modal Contracts

- **`<QuickCreateModal>` (`3–5` fields)**:
  - Inputs in `.modal-grid-2` (2-column pairs so 2 inputs sit side-by-side).
  - 2+ checkboxes in `.modal-checkbox-grid` (2-column grid, `gap: 20px 16px`, `2 + 1` if odd).
  - Footer: Bottom-left `Expand Full Form` (`secondary-gray`, `<Maximize2 />`), Bottom-right plain text `Save` (`primary`, zero icon). No Cancel button; Esc / `×` closes.
- **`<DynamicTableModal>` (`#expand-modal`)**:
  - 2-column grid (`gap: 20px`), includes ALL row fields (both inline and secondary), `FormInput disabled` for readonly fields, `<FormCheckbox>` for row booleans, `<FormTextarea>` at bottom.
  - Footer (`74px`, `#FAFAFA`): Bottom-left `Delete` (`error`), Bottom-right `ArrowDown`, `ArrowUp`, `Duplicate Row`, `Insert Above`, `Insert Below` (`secondary-gray`).
