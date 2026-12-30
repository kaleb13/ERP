---
description: "Use when displaying ERP lifecycle or governance statuses, status badges, or KPI/metric cards on listing pages."
---

# Haleta ERP — Status Classification & Metric Card Standard

This document codifies the mandatory architectural distinction between **Admin Multi-Entity Governance Status** and **Operational / Workflow Lifecycle Status** across all schema tables, and defines when top KPI / Metric Cards (`<MetricCard />`) MUST be rendered.

---

## 1. The Core Distinction: Governance vs. Operational Workflow

Schema tables in Haleta ERP feature two distinct categories of `status_lookup_id` (or status enums):

### Category A: Admin Multi-Entity Governance Status
- **Lookup Enum Values**: `acceptForAll` (Accept for All), `acceptForThis` (Accept for This), `pending` (Pending Admin Review), `reject` (Rejected by Admin).
- **Entities**: Global catalogs, master classifications, and organizational taxonomies shared across tenants/entities (e.g. `JobLevel`, `JobTitle`, `FieldOfStudy`, `Institution`, `IndustrySector`).
- **Authority**: Central System Administrator.
- **UI Architecture**:
  - Render as a **standard canonical directory table** (`<AppDataTable />`).
  - **DO NOT render top KPI / Metric Cards** above these governance tables, as they represent reference taxonomies rather than operational workforce allocations.
  - Display the `Status` column with clear badges reflecting approval scope (`Approved (Global)`, `Approved (Entity)`, `Pending`, `Rejected`).

---

### Category B: Entity Operational / Workflow Lifecycle Status
- **Lookup Enum Values**: `draft`, `approved`, `active` / `Published`, `closed`, `probation`, `in_service`, `suspended`, `on_leave`, `separated`, `deactivated`, etc.
- **Entities**: Day-to-day organizational workforce records, fiscal capacity allocations, and transaction workflows managed directly by the entity (e.g. `HeadcountBudget`, `EmployeeDetail` / `EmployeeProfile`, `LeaveRequest`, `OvertimeRequest`, `AttendanceLog`, `PayrollRun`).
- **Authority**: Entity Department Heads, HR Managers, Finance Directors, and Executive Leadership.
- **UI Architecture**:
  - **MANDATORY**: Render a **Top KPI / Metric Cards Grid (`<MetricCard />`)** directly above `<AppDataTable />`.
  - This is the explicit exception to the standard directory layout's no-metrics default: operational/workflow directories require metrics; governance/reference directories do not.
  - The Metric Cards grid must provide instant executive visibility into critical operational aggregates, capacity utilization, budget rollups, active headcount, and pipeline alerts.
  - As rows are created, edited, or deleted, these metric cards reactively reflect the updated state.

---

## 2. Metric Cards Grid Standard for Operational Pages

When implementing or refining an Operational Lifecycle Status page:

1. **Placement**: Directly between `<AppBreadcrumb />` and `<AppDataTable />`.
2. **Grid Layout**: Responsive 4-column layout (`grid-template-columns: repeat(4, 1fr)` on desktop, 2 columns on tablet, 1 column on mobile).
3. **Card Metrics Content**:
   - **Card 1: Primary Ceiling / Volume** (e.g. *Total Approved Capacity*, *Total Workforce*).
   - **Card 2: Active Utilization / In-Service** (e.g. *Filled Headcount* with `% Capacity Utilized` trend badge, *Active In-Service Staff*).
   - **Card 3: Pipeline / In-Flight / Alert State** (e.g. *Open Requisitions*, *Staff on Probation / Pending Confirmation*).
   - **Card 4: Financial Ceiling / Exceptions** (e.g. *Annual Rolled-Up Salary Budget (ETB)*, *Separations / Absences*).

4. **Component Standard (`<MetricCard />`)**:
   - Top Label: `#737373`, Medium (`500`), `12.5px`.
   - Main Number (Value): `#404040`, Semi-Bold (`600`), `24px`.
   - Bottom Subtext: `#737373`, Medium (`500`), `12px`.
   - Card Padding: `15px 18px`, Min-height `106px`.
   - Border Radius: `14px`, Border: `1px solid #e2e8f0`.

5. **Top Container Background Law (The "Above-the-Metrics" Rule)**:
   - **NOTHING Above the Metrics (Standalone on `#FAFAFA` Canvas)**: When `<MetricCard />` KPIs are the **very first content block directly underneath `<AppBreadcrumb />`** — with NO hero card, NO page title/description header, NO utilization banner, and NO top `<BaseTabs />` above or beside them (e.g., `StockSummary.vue`, Employee Directory in `EmployeeProfile.vue`, `SupplierRegistrationsView.vue`, `PurchaseRequisitionsView.vue`, `DemandConsolidationsView.vue`, `ProcurementPolicyExceptionsView.vue`) — render `.metrics-grid` **directly on the `#FAFAFA` canvas** with NO outer white wrapper card.
   - **ANY Section Above or Tabs Sharing the Zone (Contained Inside White Top Section)**: Whenever **any section exists above the metric cards** (e.g., an identity/hero header on a detail page like Employee Detail in `EmployeeProfile.vue`, `SupplierPortalWorkspaceView.vue`, a progress/utilization card like `ProcurementPlanDetail.vue`, a page title block like `RfqsView.vue`) **OR** whenever top `<BaseTabs />` / `<UnderlineTabs />` appear together with the metrics (e.g., `ProcurementRoutingRulesView.vue`, `ProcurementTolerancesView.vue`), **NEVER float `<MetricCard />` grids bare on the `#FAFAFA` canvas below that section or isolated inside a single tab**. Always nest `.metrics-grid` (`gap: 20px`) **inside the white top section / master workspace card** (`border: 1px solid var(--alias-color-border-subtle, #e5e5e5); border-radius: 16px; padding: 20px 24px;`), persistent above the tabs across tab switches.
   - **No Artificial Type-Splitting Tabs**: Never add tabs solely to filter one SQL table by a lookup column (`type_lookup_value_id`) when all rows share the same schema and create form — put the type filter inside the table's `#filter-panel` instead.

---

## 3. Table Data Representation: Status, State, and Dual-Lookup Standard (Badges vs. Plain Text)

- **Status and State are Always Represented with Badges**:
  - In all sections, tables, and views across the system, **Status** (`status_lookup_value_id`, governance status, approval status, lifecycle status) and **State** (`active` / `inactive`) MUST ALWAYS be represented with badges (`BaseBadge` / status pills).
- **Dual Appearance for Schema Lookup Values**:
  - Schema lookup values (e.g., `mode_lookup_value_id`, `class_lookup_value_id`, `receipt_mode_lookup_value_id`, `unit_type_id`, `method_type_id`) have two valid representations:
    1. **Plain Tertiary Text** (`#737373` / `.tertiary-plain-text`): Clean typography for quiet, secondary, or high-density categorical columns.
    2. **Badges** (`BaseBadge`): Visually anchored badges for high-salience operational classifications.
- **Agent/Designer Decision Authority & Balancing Principle**:
  - The agent/designer has the discretion and responsibility to decide whether each lookup column is best rendered as plain text or as a badge:
    - **Avoid Badge Clutter**: Carefully inspect the table's visual density. Never overload a table row with badges across multiple columns, which creates visual noise and degrades scanability.
    - **Prevent Hidden Information**: Never bury critical operational distinctions in plain text if doing so conceals vital workflow differences or routing categories from quick visual identification.
    - **Decision Criteria**: Evaluate the operational impact, cardinality, and column count of the specific table. If a lookup represents a critical operational mode (e.g., `Centralized` vs `Decentralized` procurement unit mode) in a moderate table, a badge may be optimal; if the table already has several badged/highlighted columns or the lookup is secondary metadata, render it in clean plain tertiary text.
    - **Semantic Badge Colors**: Do not give every lookup badge the same color by default. Choose a color only when it communicates the value's business meaning; use neutral for non-emphasized alternatives and tertiary text for low-salience lookups. Keep lifecycle State colors distinct from other classifications (for example, Active uses success, while Inactive is neutral).

## Metric card icon colours

**Four metric cards, four icon colours:** a row of four `MetricCard`s with icons shows brand blue, green, amber and purple, left to right. `MetricCard` does this itself; never pass `iconTone` to force two alike in such a row.

## Figma metric card component

**Figma metric cards:** use the library `Metric card` (linked instance, `Size=Small`, trailing icon tile), never the old `ERP Metric Card`. Four cards use icon tones `Brand`, `Info`, `Orange`, `Purple`, left to right (the component has no green or amber). Show only the parts the web card has (label, value, supporting text, icon); library key `e0b60846cdd37ffccaa24407136019aac93167f8`.

- **Status popup shows only the next possible statuses:** never an earlier one (`Submitted` does not go back to `Draft`). A decision made on the record page keeps the `openPage` option. A finished record has no popup. Example: `nextStatuses` in `ProgressReportsView.vue`.

**Activities:** open the popup through `useActivityStatus()`. Activities are the exception to the rule above: people move their own work freely, forwards and back (`possibleActivityStates`), also from Done to Planned, in the popup and by dragging. Only these limits stay: Done needs its evidence when the activity requires it, Delayed and Dropped ask for a reason, only open work can be carried over, and an activity whose copy already runs on a later scorecard stays Carried Over.

**Two-sided signing (Performance Agreements):** the status follows the signatures, so its badge is never clickable and no popup sets it. Only the person whose turn it is gets the decision rail; everyone else sees `Waiting for [name]`. Declining or voiding needs a reason, shown again on the form of the next offer. The two sides are never the same person. A signed record stays in force until its replacement is signed, not when the replacement is saved. Never show a file, a stamp or a "verified" mark that nobody uploaded or gave. The form starts from the record being agreed on and lists only those that can be signed now; that record fills the people, period and template. Compare versions by listing only what changed, before and now. Shared rules live in `performanceAgreementData.ts`.

**Notifications:** the bell tells a person only about work they have a part in (`Role Given`, `Scorecard Locked`, `Activity Done` for Informed, `Activity Started` for Consulted), never the one who made the change, and sends one message per event. The message names the record and the person's part in it, and a click opens that record. Each module has its own filter and icon colour in the bell. Example: `useNotifications.ts`.
