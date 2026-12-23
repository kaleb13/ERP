# QMT Web — SQL Schema Representation Standard

Always read the authoritative SQL schema before designing interfaces, fields, filters, tables, tabs, or payloads:
- **Procurement**: `Procurment Module Schema/Designer 1 - Procurement-v4.sql` (`Procurment Module Schema/procurement-v4.sql`)
- **PMS**: `PMS/Designer 2 - hr_pms-v9.sql` (`PMS/hr_pms-v9.sql`)
- **HR**: `HR Module Schema/HR_Schema_final-v4.sql`
- **Inventory & Common**: `Inventory Module Schema/Inventory and its related schema New.md`, `Common Module Schema/Comon Module Schema Schema.sql`

---

## 1. Master–Child Relational Integrity (Zero Orphan Child Pages)

Never isolate a `[LINE]` / 1:N child table (e.g., `PurchaseMethodThreshold`, `ProcurementUnitMember`) into a standalone flat directory page detached from its `[REF]` / `[DIST]` Aggregate Root (`PurchaseMethod`, `ProcurementUnit`).

- **Clean Single-Table Operational Directories vs. Multi-Root Setup Hubs**:
  - Keep operational workflow directories (`Performance Periods`, `Scorecards`, `Performance Agreements`, `Procurement Plans`, etc.) as **clean single-table pages** (4 `<MetricCard>`s bare on `#FAFAFA` canvas + `<AppDataTable>`) whenever `[LINE]` child tables (`ScorecardObjectiveLink`, `ScorecardMeasureAssignment`, `ProcurementPlanLine`) are already inspected inside each parent record's detail dossier — **NEVER** invent redundant secondary directory tabs (`Cascade Matrix`, `Deadlines Calendar`).
  - Use `<BaseTabs type="rounded" />` on a directory **only** when a setup/hub page intentionally consolidates multiple peer setup tables (e.g., `Monitoring Setup`, `Approval & Assignment Rules`) or an explicit action-required inbox queue.
  - **No Artificial Type Tabs**: Never split one SQL table into multiple directory tabs by a lookup column (`type_lookup_value_id`); keep a single directory table with a `Type` column and Filter selector.
- **Tabular Create / Edit Forms (`<BaseTabs />` + `<DynamicSubTable />`)**:
  - **Tab 1**: Master entity details.
  - **Tab 2+**: Related 1:N child lines with reactive item counts in tab labels (e.g., `Unit Members (3)`), **never stacked below the master card on the same scrollable view**.
  - On `Save` / `Submit` / `Request`, if Tab 1 fails validation while the user is on Tab 2+, auto-switch `activeTab` back to Tab 1 and highlight errors.
- **1:1 SQL Naming Fidelity**: Keep page titles, sidebar labels, breadcrumbs, interfaces, and routes strictly faithful to the authoritative SQL table/entity names (`Purchase Methods`, `Procurement Categories`, `Procurement Units`, `Work Shifts & Shift Patterns`), never colloquial marketing phrases.

---

## 2. Schema-to-Creation Flow Decision Matrix (`<= 10` vs `> 10` Required Fields & `1:N` Row-Action Line Entry)

Count **required `NOT NULL` parent user inputs** (excluding backend-managed columns):

| Schema Pattern | Criteria | Primary `+ Create [Entity]` Flow | Child `[LINE]` & `Expand Full Form` Flow | Examples |
| :--- | :--- | :--- | :--- | :--- |
| **Pattern A: Flat Entity (`<= 10` Required Fields)** | `<= 10` required user fields, no `[LINE]` child tables | Opens `<QuickCreateModal />` (essential/required fields in `.modal-grid-2`, Slot-1 `<FormEntitySelect>` when `entity_id` exists, **zero** Rich Text/Notes, **zero** `Save as Draft`, **zero** `<DynamicSubTable />`) | Bottom-left **`Expand Full Form`** (`<Maximize2 />`) carries typed values via `route.query` into `[Entity]Create.vue` for optional, narrative, and conditional fields | `ProcurementCategory`, `ProcurementApprovalRoute`, `ProcurementAssignmentRule`, `ProcurementCommitteeMandate`, `LeaveType`, `JobPosition`, `EntityType` |
| **Pattern B: `1:N` Parent + `[LINE]` Child (`<= 10` Required Parent Fields)** | Parent has `<= 10` required user fields + `1:N` `[LINE]` child table(s) | Opens `<QuickCreateModal />` first to create the parent record quickly (**never** put `<DynamicSubTable />` inside `<QuickCreateModal />`) | 1) **From Directory Row `⋯` Menu:** expose **`Add [Line Name]`** (`icon: Plus`, zero literal `'+'` in `label` — e.g. `Add Scale Point`, `Add Rating Level`) → opens a **dedicated modal** when the line form is small/simple, or **navigates to a full page** when the line form is large/complex.<br>2) **Via `Expand Full Form`:** navigates to `[Entity]Create.vue` (carrying over typed modal values via `route.query`) with **2+ `<BaseTabs />` as needed** (`Tab 1`: Master Details; `Tab 2+`: child `[LINE]` `<DynamicSubTable />` with reactive `count` badges) | `RatingScale` (+ `RatingScalePoint`), `RatingLevelSet` (+ `RatingLevel`), `PurchaseMethod` (+ `PurchaseMethodThreshold`), `ProcurementUnit` (+ `ProcurementUnitMember`) |
| **Pattern C: Heavy / Comprehensive (`> 10` Required Fields)** | `> 10` required user fields or heavy upfront multi-rule configuration that cannot fit comfortably in a modal | Bypass modal; `+ Create [Entity]` navigates straight to `[Entity]Create.vue` | Multi-card or `2+` tabbed `[Entity]Create.vue` (`Tab 1` Master, `Tab 2+` `<DynamicSubTable />` / `.address-cards-stack` when `1:N` lines exist) | `Employee`, `ReceiptToleranceRule`, `MatchingToleranceRule`, `LeavePolicy`, `WorkCalendar` |

---

## 3. Create Form Field Ordering, Controls & Zero Phantom Fields

1. **Universal Entity-First (Slot 1) & Permission-Lock Law (`<FormEntitySelect>`)**:
   - Whenever an Entity selection field (`entity_id`, owning entity, branch/location entity, or parent entity) appears on **any** form or creation modal (whether or not the form also has a `Name` or `Title` field), **`<FormEntitySelect>` MUST ALWAYS be placed in Slot 1 (the very first field in the form grid)** — followed by `Name / Title` or the next primary cascade field in Slot 2, and `Organization Unit / Department` (if present) in Slot 3.
   - Always render entity selectors with **`<FormEntitySelect>`** (QMT `Tree Select` Figma `5431:2`), NEVER a flat `<FormSelect>`.
   - **Permission Enforcement (`useEntityPermission`)**: If the user has permission to select/switch entities (`canSelectEntity === true`), `<FormEntitySelect>` is enabled; if the user lacks permission (`canSelectEntity === false`), `<FormEntitySelect>` MUST automatically lock to the user's assigned entity and render **`disabled`** (use `:ignore-permission-lock="true"` only on secondary target/counterparty/parent-entity fields where a user within their own entity targets another branch).
   - Scope forms strictly to the acting persona (e.g., Supplier Portal invoice forms expose supplier reference fields only—never buyer-owned `Match Mode`).
2. **Strict 3-Column Form Grid (`.form-grid-3`) & Zero Section Titles/Descriptions**:
   - Rows with 1 or 2 inputs keep natural 1/3 or 2/3 widths (do not stretch lone inputs full-width).
   - **No Section Titles or Descriptions on Create Cards**: Never put `<h2>` titles or `<p>` descriptions at the top of standard Create/Edit `.form-card` sections. Only `<BaseCollapsible>` cards carry a title (title-only, zero description), and `<DynamicSubTable>` sections may occasionally include a title and brief description. In the rare case a visual divider inside a normal create card is truly unavoidable, use at most a small-font tertiary title only (`12px`–`13px`, `#737373`, zero description).
3. **Zero Backend-Managed / Derived Fields on Create**:
   - Omit backend-minted sequences (`code`, `*_number`, `revision_number`), workflow status lookups (`*_status_lookup_value_id`), audit actor/time stamps (`submitted_at`, `approved_at`, `verified_at`, `evaluated_by`, `received_by`), computed totals (`subtotal`, `grand_total`, `overall_score`), and active/inactive `state` toggles from Create forms.
4. **Strict `FormCheckboxCard` Real-Boolean Rule**:
   - Use `<FormCheckboxCard :expand-when-checked="true" />` **ONLY** when SQL has an actual `bool` column that gates dependent companion inputs (e.g. `RfqTenderDetail.bid_bond_required` gating bond %, amount, validity).
   - **Never invent synthetic booleans** for nullable columns (`minimum_amount`, `maximum_amount`, `expires_at`, `document_fee`) — render nullable columns directly as plain optional inputs.
   - **Plain standalone SQL booleans** without dependent inputs go in a dedicated bottom 2-column `.controls-checkbox-grid` (`gap: 20px 16px`) directly on the white card surface (no `#FAFAFA` box), never squeezed inline beside text/date inputs.
5. **Narratives vs Notes (Collapsed First View on Create)**:
   - Full Create pages: NEVER use `<FormTextarea>` on header cards — always use `<FormRichText placeholder="" :max-length="5000" />`. On **Web**, keep **ALL** collapsible sections (`<BaseCollapsible :default-open="false" radius="lg">` and custom collapsible/accordion sections) **collapsed by default on the initial Create view** (`ref(false)`), expanding automatically only when edit mode hydrates existing text or when submit validation fails on a required collapsed field. Render **optional** narrative/description columns inside a separate collapsed `<BaseCollapsible :default-open="false" radius="md">` (title-only, e.g. `Commentary`, `Verification`, with **zero `'Optional'`/`'Added'` `#header-right` text** and no inner `label`); render **required** narratives **uncollapsed inside a normal `.form-card` with `label="..." required`** unless explicitly structured as an accordion validated on submit. (Note: Figma Create designs may leave 1–2 collapsible sections expanded for visual spec clarity, whereas Web Create entry always starts collapsed.)
   - Modals / `#expand-modal`: ALWAYS use `<FormTextarea />` with zero placeholder, placed **at the bottom** below structured inputs/checkboxes.
6. **Action Button Vocabulary (`Create` + `Save` | `Submit` | `Request`)**:
   - Always name entity creation buttons **`Create [Entity]`** (never `"Add [Entity]"` — `"Add Row"` is valid **only** below `<DynamicSubTable />`).
   - Top-right Create CTA strictly reads **`Save`**, **`Submit`**, or **`Request`** (zero icons, zero multi-word variants). If the schema supports `draft`, add `[ ⋮ MoreVertical ("Save as Draft") ]` left of `Clear Form`.

---

## 4. Lookup Columns, Governance vs Operational Metrics & State vs Status

1. **Governance vs Operational Directory Rule**:
   - **Admin Multi-Entity Governance (`acceptForAll`, `acceptForThis`, `pending`, `reject`)**: Standard `<AppDataTable />`, **NO** top `<MetricCard />` KPIs.
   - **Entity Operational / Workflow Lifecycle (`draft`, `submitted`, `approved`, `published`, etc.)**: **MANDATORY** 4-card `<MetricCard />` KPI grid above `<AppDataTable />`.
2. **State vs Status Separation**:
   - `"Active"` and `"Inactive"` belong **strictly to `state`** (`active` / `inactive`). A `Status` column (`status_lookup_value_id`, `employment_status`) MUST translate its values semantically (`Published`, `Confirmed`, `Verified`, `Under Review`) — never `"Active"`/`"Inactive"`.
   - **Default Visibility Rule**: When a table has an explicit `Status` column, register `{ key: 'state', label: 'State', visible: false }` in `columns` (discoverable via Column Hider). When a table has **no** `Status` column, keep `State` `visible: true` by default.
3. **Dual Representation for Lookup Columns**:
   - Status & State → **Always `<BaseBadge :color="...">`**.
   - Operational lookups (`mode`, `class`, `unit_type`, `enforcement`) → Weigh visual density: render low-salience taxonomy as quiet `#737373` tertiary text, and salient policy/mode distinctions as distinct semantic `<BaseBadge>` colors (`indigo` Mandatory, `blue` Permissive, `purple` specialized, `warning`, `error`, `success`, `primary` — **NEVER `gray` for active options**).
   - Never badge raw numbers, counts, Yes/No text, or dates.
4. **Atomic Columns & Foreign Entities**:
   - Never combine unrelated fields in one cell (except Name + Code subtext in Lead column 1). No standalone `Code` column.
   - Never render `<BaseAvatar>` for foreign-key people/entities in middle table columns (avatars appear **only** on an entity's own directory lead column).
   - **Complex Cascading 1:N Entities** (e.g. multi-level Addresses): Use Stacked Card Repeater (`.address-cards-stack`) instead of a cramped sub-table.
