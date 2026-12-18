# QMT Figma — SQL Schema Representation Guide

Inspect the authoritative SQL schema (`HR Module Schema/HR_Schema_final-v4.sql`, `PMS/Designer 2 - hr_pms-v9.sql`, `Procurment Module Schema/Designer 1 - Procurement-v4.sql`, etc.) before designing any Figma screen.

---

## 1. Master–Child Relational Integrity (Zero Orphan Child Screens)

Never design a standalone directory screen for a `[LINE]` / 1:N child schema detached from its `[REF]` / `[DIST]` Aggregate Root.
- **Directory Pages with 1:N Children**: Present both in one screen using primary capsule `Tabs`: **Tab 1** Master Entity catalog (showing statutory flags & summary counts), **Tab 2** Cross-entity Child Matrix.
- **Never Split One SQL Table by Type**: Never create tabs solely to filter one SQL entity by a `type_lookup_value_id` — use one table + a `Type` column & Filter selector.
- **Create Screens with 1:N Lines (`Tabular Create Page - To Copy` `10178:31718`)**:
  - **Tab 1**: Master entity parameters.
  - **Tab 2+**: Linked `Dynamic Table - To Copy` (`10178:23032`) inside its own tab with reactive count badge (e.g. `Unit Members (3)`), **never stacked below the master card**.
- **1:1 SQL Naming Fidelity**: Screen titles, sidebar labels, and breadcrumbs match SQL entity names (`Purchase Methods`, `Procurement Categories`, `Procurement Units`, `Work Shifts & Shift Patterns`).

---

## 2. Creation Flow Matrix (`<= 5` vs `> 5` Required User Fields)

| Schema Tier | Criteria | Figma Screen Pattern |
| :--- | :--- | :--- |
| **Tier 1: Simple Flat** | `<= 5` required `NOT NULL` user fields, no 1:N child tables | Clone `Quick Create Modal - To Copy` (`10178:23168`): `3–5` inputs in 2-column pairs, 2-column bottom checkboxes, **zero** Rich Text/Textarea/Notes, **zero** `"Save as Draft"`, bottom-left `Expand Full Form`, bottom-right `Save`. |
| **Tier 2: Comprehensive** | `> 5` required fields or multi-rule parameters upfront | No Quick Modal; `+ Create` leads directly to full Create screen (master card + collapsed Rich Text card below). |
| **Tier 3: 1:N Aggregate Root** | Master entity + 1:N child lines | Clone `Tabular Create Page - To Copy` (`10178:31718`): `Tab 1` Master, `Tab 2+` `Dynamic Table` (`1` pre-populated default row minimum) + `Dynamic Tables Expanded Modal` (`10178:22759`). |

---

## 3. Create Screen Controls, Field Ordering & Zero Phantom Fields

1. **Entity-First Field Order (Row 1)**:
   - Screens **with** Name/Title: `Name/Title` (Col 1) → **`Entity`** (Col 2) → `Requesting Department` (Col 3, if present).
   - Screens **without** Name/Title: **`Entity`** in Col 1.
   - Scope supplier portal screens strictly to supplier-owned SQL columns (never buyer-only `Match Mode`).
2. **3-Column Grid & Zero Create-Card Section Titles/Descriptions**:
   - Form rows with 1 or 2 inputs occupy 1/3 or 2/3 width cleanly (no stretched single inputs).
   - **No Section Titles or Descriptions on Create Cards**: Normal Create/Edit form cards NEVER carry section titles or descriptions. Only collapsible sections carry a title (title-only, zero description), and Dynamic Table sections may occasionally include a title and brief description. In the rare case a visual divider inside a normal create card is unavoidable, use at most a small-font tertiary title only (`12px`–`13px`, `#737373`, zero description).
3. **Zero Backend-Managed / Computed Fields**: Omit `code`, `*_number`, `revision_number`, `*_status_lookup_value_id`, `submitted_at`/`approved_at`/`verified_at`/`evaluated_by`, computed `subtotal`/`grand_total`/`overall_score`, and `state` toggles from Create screens.
4. **`FormCheckboxCard` Real-Boolean Rule (`10415:37682` / `10415:37687`)**:
   - **ONLY** use `FormCheckboxCard` when SQL has an actual `bool` column gating dependent inputs (`bid_bond_required`, `price_revision_allowed`, `auto_renew`).
   - **Never** invent phantom booleans (`"No Maximum Cap"`, `"Free Document"`) for nullable SQL columns (`minimum_amount`, `maximum_amount`, `expires_at`, `document_fee`) — render nullable columns directly as optional `Input field` / `Select`.
   - Plain standalone `bool` flags go in the 2-column bottom `Policy Checkboxes` grid (`gap: 20px 16px`) directly on `#FFFFFF` (no `#FAFAFA` box).
5. **Narratives & Create CTAs (Figma Expanded vs. Web Collapsed)**:
   - Full Create pages: Put narrative/description in a separate collapsible accordion card below (`16px` radius on Create section cards, single title) hosting linked **`Rich Text editor input field`** (`10178:31580`) with **zero label**, **zero placeholder/description text**, and bottom-left pill **`0 / 5,000 Characters`** unclipped. **In Figma Create designs, expand 1–2 collapsible sections so reviewers/engineers can see the hosted field layout; on Web runtime entry, all Create collapsibles start collapsed (`:default-open="false"` / `ref(false)`).**
   - Modals / Expanded Row Modals: Use linked **`Textarea input field`** (zero placeholder) placed **at the bottom** below all structured fields/checkboxes; use linked `Input field (State=Disabled)` for read-only fields.
   - **Terminology**: Use **`Create [Entity]`** on creation buttons/modals (`Add Row` is valid **only** below Dynamic Tables). Primary top-right Create CTA strictly reads **`Save`**, **`Submit`**, or **`Request`** (`3-dots` + `Clear Form` + Primary CTA when entity supports `draft`).

---

## 4. Lookup Colors, State vs Status & Metrics Eligibility

- **Governance vs Operational KPIs**:
  - Multi-Entity Governance (`acceptForAll`, `acceptForThis`, `pending`, `reject`): Directory without `MetricCard` KPIs.
  - Operational Lifecycle (`draft`, `submitted`, `approved`, etc.): Mandatory 4-card `<MetricCard>` grid above table.
- **State vs Status**:
  - `"Active"` / `"Inactive"` belong strictly to `State`. Translate workflow `Status` enums semantically (`Published`, `Confirmed`, `Under Review`).
  - Whenever a table has an explicit `Status` column, omit `State` from default visible columns (`Column Hider` stores it; breadcrumb seals `Status`, or `State` only when no `Status` exists).
- **Lookup `Badge` Colors (`3345:21147`)**:
  - **`Color=Gray` is strictly reserved for `state === 'inactive'`** — NEVER paint active lookup values (`Permissive`, etc.) in `Gray`!
  - Use semantic QMT colors (`Indigo` Mandatory, `Blue` Permissive, `Purple`/`Orange` specialized, `Success`/`Warning`/`Error`/`Primary`) balanced with quiet `#737373` tertiary text for low-salience columns so rows never turn into badge confetti.
  - Never wrap counts, dates, or plain Yes/No values in `Badge`. Never put foreign avatars in middle table columns (avatars only on lead col 1 of that entity's own directory).
