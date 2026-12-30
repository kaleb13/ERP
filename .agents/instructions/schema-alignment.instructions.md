---
description: "Authoritative architectural standard for schema alignment, relational integrity, aggregate roots, and exact schema naming across all ERP modules."
applyTo: "**/*.{sql,vue,ts,js,md}"
---

# Schema Alignment & Relational Integrity Standard

This standard governs how SQL schemas are translated into UI pages, navigation, components, and forms across all modules of Haleta ERP (HR, Procurement, Inventory, Finance, Sales).

---

## 1. Authoritative Domain Schemas

Always inspect the authoritative SQL schema before designing or modifying UI components, payloads, routes, or navigation:
- **HR Module**: `HR Module Schema/HR_Schema_final-v4.sql` (`HR Module Schema/HR Schema Designer 1.sql`, `HR Module Schema/hr_attendance-v5- New Update.sql`)
- **PMS Module**: `PMS/hr_pms-v9.sql` (`PMS/Designer 2 - hr_pms-v9.sql`)
- **Procurement Module**: `Procurment Module Schema/procurement-v4.sql` (`Procurment Module Schema/Designer 1 - Procurement-v4.sql`)
- **Inventory Module**: `Inventory Module Schema/Inventory and its related schema New.md` (`Inventory Module Schema/Inventory and its related schema.md`)
- **Common Module**: `Common Module Schema/Comon Module Schema Schema.sql`

Never guess columns, types, or relationships. If a field does not exist in the authoritative SQL schema, do NOT invent phantom columns in the UI.

---

## 2. The Master-Child Relational Integrity Law (Zero Orphan Child Pages)

In relational enterprise databases, entities are organized into **Aggregate Roots** (master configurations, reference templates) and **Child / Line Schemas** (amount bands, roster lines, items, allocations).

### Strict Anti-Pattern: The "Orphan Child Table" Trap
❌ **NEVER** isolate a child line schema into a flat, independent directory table while ignoring or erasing its master aggregate root.
- **Example of Failure**: Taking `PurchaseMethodThreshold` (`purchase_method_id -- FK PurchaseMethod`) and creating a standalone page called "Spend Threshold Bands", while completely omitting `PurchaseMethod` (which holds statutory legal rules: `minimum_quotations`, `requires_committee`, `requires_sealed_bid`, `allows_single_source`, `is_open_invitation`).
- This severs relational integrity, confuses users, and destroys the business model.

### Mandatory Pattern: Unified Master-Child Representation
✅ **ALWAYS** represent the Master Entity and its Child Lines in a unified, cohesive interface:
1. **Unified Multi-Tab Directory View (`<BaseTabs />`)**:
   - When both the master entity and the global child matrix need to be browsed, use primary pill tabs (`<BaseTabs />`):
     - **Tab 1 (Master Entity)**: Primary master entities (e.g. `Purchase Methods`) displaying master statutory rules, quotation minimums, governance badges, and a summary of active child lines.
     - **Tab 2 (Child Lines / Scope Matrix)**: Comprehensive cross-entity child roster (e.g. `Value Threshold Bands`) showing the full matrix across all categories, units, and ranges.
2. **Tabular Create Forms for 1:N Lines (`<DynamicSubTable />`)**:
   - Creation and edit views MUST use the Tabular Create standard (`creation-ux.instructions.md` & `dynamic-relations.instructions.md`):
     - **Tab 1**: Master entity parameters.
     - **Tab 2+**: Child lines entered via `<DynamicSubTable />` (e.g., threshold bands for the method, unit members for the buying desk).

---

## 3. Exact Schema Naming Fidelity Law (Zero Ad-Hoc Marketing Jargon)

UI page titles, sidebar navigation items, breadcrumb labels, TypeScript interfaces, and routes **MUST directly reflect the authoritative schema entity names**:

| Schema SQL Entities | Required Navigation & Page Title | Forbidden Ad-Hoc Naming |
| :--- | :--- | :--- |
| `PurchaseMethod` + `PurchaseMethodThreshold` | **Purchase Methods** / **Purchase Methods & Thresholds** | ❌ "Spend Threshold Bands", "Spending Limits" |
| `ProcurementCategory` | **Procurement Categories** | ❌ "Spend Classifications", "Item Groups" |
| `ProcurementUnit` + `ProcurementUnitMember` | **Procurement Units** | ❌ "Buying Desks", "Purchasing Teams" |
| `JobPosition` | **Job Positions** | ❌ "Role Profiles", "Openings" |
| `WorkShift` + `ShiftPattern` | **Work Shifts & Shift Patterns** | ❌ "Working Hours", "Timings" |
| `LeavePolicy` + `LeaveAllocation` | **Leave Policies & Allocations** | ❌ "Time-off Rules" |

**Why this is mandatory**:
Developers, database administrators, and AI agents must be able to trace every UI screen directly back to its SQL source table. When arbitrary colloquial phrases are used, traceability is lost, components are duplicated, and agents hallucinate incorrect models.

---

## 4. Pre-Flight Schema Relational Checklist (Mandatory for Every Screen)

Before creating or auditing any view, the agent MUST explicitly execute and verify this 4-step checklist:

1. **Identify the Aggregate Root**:
   - What is the primary parent entity in the schema? (`[REF]`, `[DIST]`, `[INH]`)
2. **Identify Dependent Child Lines**:
   - Does this entity have child line tables (`[LINE]`, 1:N FKs)?
   - Are those child lines represented in the UI via `<DynamicSubTable />` or a dedicated tab?
3. **Verify Master Statutory Attributes**:
   - Are the master entity's boolean flags, approval requirements, and governance constraints visible on the primary screen, or were they buried/omitted?
4. **Audit Naming Against SQL**:
   - Does the page title, sidebar label, and breadcrumb match the SQL table name 1:1?

---

## 5. Strict Schema-to-Control Fidelity (`<FormCheckboxCard />`, Plain Checkboxes, & Backend Fields)

1. **`<FormCheckboxCard />` Requires an Actual SQL `bool` Column**:
   - Use `<FormCheckboxCard :expand-when-checked="true" />` **ONLY** when the SQL schema defines a real `bool` column that gates one or more dependent companion inputs (e.g., `RfqTenderDetail.bid_bond_required` gating `bid_bond_percent` / `bid_bond_amount` / `bid_bond_validity_days`, or `FrameworkAgreement.price_revision_allowed` / `auto_renew`).
   - ❌ **NEVER invent phantom/synthetic booleans** for nullable scalar, date, or FK columns (`minimum_amount`, `maximum_amount`, `minimum_pass_score`, `performance_bond_percent`, `document_fee`, `expires_at`, `maximum_order_value`, `revised_from_id`, `negotiated_at`). Nullable columns MUST be rendered directly as plain optional `<FormInput>` / `<FormSelect>` controls (blank = `NULL`).
2. **Standalone Booleans Have Zero Card Background**:
   - Plain `bool` flags without dependent inputs (`is_knockout`, `is_sealed`, `is_two_envelope`, `is_alternative_offer`, etc.) MUST use plain `<FormCheckbox />` directly on the white card surface — **NEVER** wrapped in a `#FAFAFA` bordered card/slot box.
3. **Zero Backend-Managed Fields in Create Forms**:
   - Never expose backend-generated codes/numbers (`code`, `*_number`, `revision_number`), workflow status lookups (`*_status_lookup_value_id`), actor/timestamp stamps (`submitted_at`, `approved_at`, `recommended_at`, `verified_at`, `evaluated_by`, `received_by`), or derived/computed totals (`subtotal`, `grand_total`, `evaluated_total`, `overall_score`, `supplier_rating_band_id`) as inputs on Create forms.
4. **Strict 3-Word Create Form Primary CTA Vocabulary**:
   - Every Create form's top-right primary button MUST strictly read **`Save`**, **`Submit`**, or **`Request`** — zero extra words or variants.

**Passing scorecards down:** an approved scorecard warns, in one `Not Fully Passed Down` alert, about goals no scorecard below supports and divided targets whose units take less than 100%. It names them (three, then `and N more`) and never blocks. A parent measure picker offers only measures with the same unit and direction. An objective has one main `Parent Goal` in the table; further ones are added in the row's popup (`Other Parent Goals`), and the next one takes over when the main one is cleared.
