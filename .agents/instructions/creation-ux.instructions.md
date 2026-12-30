---
description: "Use when creating or editing ERP quick-create modals, dedicated creation pages, or form flows. Covers field-count decisions, data preservation, controls, and save actions."
---

# ERP Creation UX & Modal Standard Rule

This document defines the mandatory creation pattern across all modules (Human Resources, Procurement, Inventory, Sales, Company Setup) in Haleta ERP.

---

## 1. The Core Philosophy of Quick Create vs. Direct Create Form

### **Why Quick Create Is Default Up to 10 Required Fields (Including `1:N` Parents)**
The Quick Create Modal (`<QuickCreateModal />`) provides a high-velocity, frictionless entry path whenever a flat or `1:N` parent entity has **`<= 10` required (`NOT NULL`) user inputs**. Instead of burdening the user with optional parameters, rich-text narratives, or child-line grids upfront, `<QuickCreateModal />` captures the essential parent fields (respecting Slot-1 `<FormEntitySelect>` when `entity_id` exists) so the master record can be created immediately — **never** placing `<DynamicSubTable />` rows inside `<QuickCreateModal />` itself.

- **Adding `[LINE]` Child Entries After Quick Create (`Add [Line Name]` with `icon: Plus` in Row `⋯` Menu)**:
  Even when an entity owns `1:N` `[LINE]` child tables, if its required parent fields are `<= 10`, clicking `+ Create [Entity]` opens `<QuickCreateModal />` first. Once the parent record appears in the directory table, its 3-dot row action menu (`⋯`) exposes **`Add [Line Name]`** (`icon: Plus`, zero literal `'+'` inside `label` — e.g. `Add Scale Point`, `Add Rating Level`):
  - **Small / simple line form** (few fields): opens a **dedicated modal** right there to add line entries.
  - **Large / complex line form** (many fields or complex configuration): **navigates to a full page** to fill the line entries.
- **`Expand Full Form` (`<Maximize2 />`)**:
  Clicking bottom-left **"Expand Full Form"** inside `<QuickCreateModal />` navigates to `[Entity]Create.vue` (carrying over any already-entered values via `route.query`), structured with **2 or more `<BaseTabs />` as needed** (`Tab 1`: Master Details; `Tab 2+`: child `[LINE]` `<DynamicSubTable />` sections with reactive `count` badges) plus optional/conditional/rich-text fields.

### **When to Bypass the Quick Create Modal (`> 10` Required Fields Rule)**
Bypass `<QuickCreateModal />` and navigate straight from **`+ Create [Entity]`** to `[Entity]Create.vue` **ONLY** when the parent entity has **`> 10` required user fields** or heavy upfront multi-rule configuration that cannot fit comfortably in a modal.

---

## 2. Schema Representation & Design Decision Matrix

Our schema interpretation directly dictates the creation architecture:

| Schema Characteristics | Primary `+ Create [Entity]` Flow | Child `[LINE]` & `Expand Full Form` Flow | Examples |
| :--- | :--- | :--- | :--- |
| **Flat Entities (`<= 10` Required Fields)**<br>($\le 10$ required `NOT NULL` user fields, no `[LINE]` child tables) | **Quick Create Modal**<br>(with "Expand Full Form") | Clicking `+ Create` opens `<QuickCreateModal />` with essential inputs (zero `<DynamicSubTable />`, zero rich text). Bottom-left **"Expand Full Form"** (`<Maximize2 />`) navigates to `[Entity]Create.vue` passing typed values via `route.query`. | `ProcurementCategory`<br>`ProcurementApprovalRoute`<br>`ProcurementAssignmentRule`<br>`ProcurementCommitteeMandate`<br>`LeaveType`<br>`JobPosition` |
| **`1:N` Parent + `[LINE]` Child Entities (`<= 10` Required Parent Fields)**<br>($\le 10$ required parent fields + `1:N` child lines) | **Quick Create Modal First**<br>+ Row `⋯` **`Add [Line Name]`** (`icon: Plus`) | 1) `+ Create [Entity]` opens `<QuickCreateModal />` for the parent record.<br>2) Directory row `⋯` menu exposes **`Add [Line Name]`** (`icon: Plus`, no `'+'` in text; dedicated modal for simple lines, full page for complex lines).<br>3) **"Expand Full Form"** navigates to `2+` tab `[Entity]Create.vue` (`Tab 1` Master Details; `Tab 2+` `<DynamicSubTable />`) carrying over typed values via `route.query`. | `RatingScale` (`Add Scale Point`)<br>`RatingLevelSet` (`Add Rating Level`)<br>`PurchaseMethod`<br>`ProcurementUnit` |
| **Heavy / Comprehensive Entities (`> 10` Required Fields)**<br>($> 10$ required inputs or heavy upfront multi-rule configuration) | **Direct Create Page**<br>(Immediate Route Navigation) | Clicking `+ Create` bypasses the modal and navigates directly to `[Entity]Create.vue` (multi-card or `2+` `<BaseTabs />` with `<DynamicSubTable />` when child lines exist). | `Employee`<br>`ReceiptToleranceRule`<br>`MatchingToleranceRule`<br>`LeavePolicy`<br>`WorkCalendar` |

---

## 3. The Core Creation Rules ($\le 10$ vs. $> 10$ Required Fields)

Every entity creation flow MUST adhere to the following rule based on the number of required parent fields:

### **Case A: $\le 10$ Essential / Required Parent Fields $\rightarrow$ Quick Create Modal (`<QuickCreateModal />`)**
When a flat or `1:N` parent entity can be created with 10 or fewer essential required fields:
1. Clicking **`+ Create [Entity]`** MUST open **`<QuickCreateModal />`** (with `<FormEntitySelect>` in Slot 1 whenever `entity_id` exists, and **zero** `<DynamicSubTable />` rows inside the modal).
2. The modal presents only schema-backed essential parent fields. Do not add manual business-code inputs or lifecycle-state controls to create forms.
3. **No Notes/Descriptions in Parent Quick Modals**: Master rich-text descriptions/narratives belong in the expanded full-form creation page (`<FormRichText />`).
4. **"Save as draft" Prohibition in Quick Modals**: `"Save as Draft"` never appears in `<QuickCreateModal />`; it is reserved for expanded full creation pages whose schema supports `draft`.
5. **Footer Action Hierarchy:**
   - **Bottom-Left**: **"Expand Full Form"** styled as a **Secondary Button** (`<Maximize2 />` icon) $\rightarrow$ Navigates to `[Entity]Create.vue` (`2+` `<BaseTabs />` with `<DynamicSubTable />` when `[LINE]` tables exist), carrying over any already-typed state via `route.query`.
   - **Bottom-Right**: **"Save"** styled as the **Primary Button** (strictly plain text **"Save"**, **ZERO icons**) $\rightarrow$ Instantly validates, creates the parent record, adds it to the directory table, and closes the modal.
6. **Adding `[LINE]` Child Entries on `1:N` Parents**: In the directory row's 3-dot action menu (`⋯`), include **`Add [Line Name]`** with `icon: Plus` (no literal `'+'` character in `label`, e.g., `Add Scale Point`, `Add Rating Level`) — opening a dedicated modal for small/simple line forms or navigating to a full page for large/complex line forms.

### **Case B: $> 10$ Required Fields or Heavy Multi-Rule Configuration $\rightarrow$ Direct Full Page**
When an entity requires more than 10 required user inputs or heavy upfront multi-rule configuration that cannot fit comfortably in a modal:
1. Clicking **`+ Create [Entity]`** goes **directly to `[Entity]Create.vue`**.
2. The modal is omitted.
3. The page uses `<BaseTabs />` (`2+` tabs with `<DynamicSubTable />` for child lines) or clean 3-column form cards with collapsible `<FormRichText />` cards.

---

## 2. Standardized Modal Component Reference: `<QuickCreateModal />`

Located at: `frontend/src/components/common/overlays/QuickCreateModal.vue`

### **Component API:**
```typescript
interface Props {
  show: boolean;                     // v-model:show
  title: string;                     // e.g. 'Create Customer'
  expandRoute?: string | object;     // Route for "Expand Full Form" (e.g. '/sales/customers/create')
  expandLabel?: string;              // Default: 'Expand Full Form'
  showExpandButton?: boolean;        // Default: true
  showExpand?: boolean;             // Backwards-compatible alias
  isOpen?: boolean;                 // Backwards-compatible visibility alias
  saveLabel?: string;                // Default: 'Save'
  cancelLabel?: string;              // Default: 'Cancel'
  loading?: boolean;                 // Spinner state
  disabled?: boolean;                // Disable save button
  width?: 'sm' | 'md' | 'lg';        // Modal width (default: 'md')
}

// Emits:
// - 'update:show': (value: boolean)
// - 'update:isOpen': (value: boolean)
// - 'save': ()
// - 'cancel': ()
// - 'close': ()
// - 'expand': ()
```

### **Template Implementation Structure:**
```html
<QuickCreateModal
  v-model:show="showQuickModal"
  title="Create Customer"
  expandRoute="/sales/customers/create"
  @save="handleQuickSave"
>
  <div class="form-grid">
    <FormInput v-model="quickForm.party_name" label="Party Name" required />
    <FormInput v-model="quickForm.phone" label="Phone Number" required />
    <FormSelect
      v-model="quickForm.group"
      label="Customer Group"
      placeholder="Select Group"
      :options="customerGroupOptions"
    />
    <FormCheckbox
      v-model="quickForm.is_walk_in"
      label="Walk-in Customer"
      description="Identify customers who purchase without a registered account."
    />
  </div>
</QuickCreateModal>
```

Use the shared `FormInput`, `FormSelect`, and `FormCheckbox` components shown above (import them where required). **Plain text, number, textarea, and rich text inputs (`<FormInput />` text/number, `<FormTextarea />`, `<FormRichText />`) MUST NEVER have a `placeholder` attribute.** Only two control types carry placeholders:
1. **Select / Dropdown inputs (`<FormSelect />`)**: concise and action-led `Select [core noun]`, never the full field label (for example, `Statutory Purchase Method` uses `Select Method`, and both `Category Scope` and `Buying Desk Scope` use `Select Scope`). Do not use explanatory text such as `All Categories (Global Scope)` as a form placeholder; use `All ...` prompts for filters only.
2. **Date inputs (`<FormInput type="date" />` / QMT `Date Input`)**: MUST display the standard **`DD/MM/YYYY`** placeholder format when empty. For date ranges (preferring `Effective From` / `Effective To` whenever representing an effective period, or domain labels like `Window From` / `Window To` when `effective` does not apply), the **`From`** date always defaults to **today's current numeric date** (`DD/MM/YYYY` in Figma, `todayIso()` on Web), while the **`To`** date and standalone future dates show the **`DD/MM/YYYY`** placeholder.

- **2-Column Input Pairs in Quick Create Modals**: When a `<QuickCreateModal />` has 2 inputs (for example, `Method Name` and `Minimum Quotations Required`), place them side-by-side in a single 2-column `.modal-grid-2` row rather than stacking a lone input in a half-empty row.

- **2-Column Checkbox Grid in Quick Create Modals**: When a `<QuickCreateModal />` contains 2 or more `<FormCheckbox />` controls, arrange them in a **2-column side-by-side grid** (`display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px;`) rather than stacking them in a single vertical column. If there is an odd number (e.g. 3 checkboxes), the first 2 sit side-by-side on row 1 and the 3rd wraps to row 2 left column (`2 + 1`). In Figma, mirror this with 2-column horizontal rows (`gap: 12px`) inside the `Policy Checkboxes` container.

---

## 3. Strict Rules for All New HR & ERP Pages

1. **Never create ad-hoc modal dialogs** with raw HTML/CSS. Always use `<QuickCreateModal />`.
2. **Never hide the "Expand Full Form" option** unless an entity truly has no full form page.
3. **Always preserve form state** when transitioning from the quick modal to the full creation page.
4. **All action and modal buttons** must strictly use a **well-rounded rectangle shape (`border-radius: 8px` to `10px`)**. ONLY Primary Tabs (`<BaseTabs />`) use the 100% fully rounded capsule/pill shape.

---

## 4. Dedicated Full Creation Page Architecture (Expand Full Form Standard)

When the user clicks **"Expand Full Form"** from `<QuickCreateModal />` (or navigates to a dedicated `.../create` route):

### **A. Entity Domain Naming Standard**
- Always name the page, breadcrumb, primary tab, and form labels after the specific entity domain (e.g. `Party`, `Create Party`, `Party Details`, `Party Information`, `Create Customer`, `Customer Details`).
- **NEVER use generic "User" or "Create User" naming** unless the record is explicitly a platform user account. For example, a Party in Haleta ERP can be an individual person or an organization/company.

### **B. Page Layout Structure**
1. **Top Bar & Action Strip**:
   - **Strict Canvas Background**: The top bar (`.create-header-bar`, `.top-nav-bar`) MUST ALWAYS be transparent on the page canvas (`background: transparent; border: none; box-shadow: none; padding: 0;`). **NEVER** wrap the breadcrumbs and top actions in a white card box (`background-color: #ffffff; border: 1px solid #e5e5e5; border-radius: 12px; padding: 14px 24px;`).
   - Breadcrumbs: `[Monitor Root Icon] > [Module / Directory Link] > Create [Entity]`.
   - Save state: use `<SaveStateBadge />` and let the shared `SaveStateBadge` / `BaseBadge` components control status text and colors. Do not recreate the badge with ad-hoc markup or hardcoded colors.
   - Right Actions:
     - **Dynamic 3-Dots More Menu `[ ⋮ ]`**: Placed on the far left of the actions block (`[ ⋮ ] [ ✕ Clear Form ] [ Save ]`). This 3-dots button **MUST ONLY appear on creation pages where the schema entity supports a `draft` lifecycle state** (e.g. `EmployeeCreate` for `EMPLOYMENT_STATUS = draft`, `OrgStructureCreate` for `ORG_STRUCTURE_STATE = draft`, `LeaveRequest`, `LeaveAllocation`, `OvertimeRequest`, `HeadcountBudget`). Clicking `[ ⋮ ]` opens a popup dropdown containing `"Save as Draft"`. Pages without draft in their schema enum omit this 3-dots button and display only `[ ✕ Clear Form ] [ Save ]`.
     - `<FormClearUndoButton />` (`✕ Clear Form` ↔ `↺ Undo Change`): Secondary button left of primary CTA (resets form on Create or clean Edit; on Edit, automatically switches to **`Undo Change`** with `<Undo2 />` once fields change or `Clear Form` is clicked, restoring the saved baseline via `useEditUndo`).
     - **Strict Primary CTA Vocabulary (`Save` | `Submit` | `Request`)**: The primary `#0B529C` brand-blue button on EVERY Create form (and Quick Create modal) MUST strictly use ONLY ONE of these three exact single-word labels — **zero icons, zero extra words, zero compound phrases**:
       - **`Save`** — configuration, catalog, draftable setup, or direct record creation (never `"Save Route"`, `"Update"`, `"Create Minutes"`, `"Save Score"`, `"Log Receipt"`).
       - **`Submit`** — workflow/approval submissions (never `"Update & Submit"`, `"Submit Registration"`, `"Submit Recommendation"`).
       - **`Request`** — formal request documents such as Policy Exceptions, Approval Delegations, Change Requests, or Requisitions (never `"Submit Request"`, `"Request Waiver"`).
2. **Top-Level Tabs (`<BaseTabs />`)**:
   - Capsule/Pill shaped tabs with active white elevated pill across top to switch between primary entity details and 1:N relations (e.g. `Party Details`, `Addresses`, `Dependents`, `Qualifications`, `Work Experience`, `Skills & Languages`).
3. **Master Creation Card (`border-radius: 16px`, `border: 1px solid #f1f5f9`)**: Include only identity and profile fields required by this entity's domain and schema. The Party/individual identity example below is not a universal template for other entities.
   - **Profile Photo / Logo Section**:
     - 90px circular avatar with "No Media" fallback state (image icon + `#94a3b8` label).
     - `"Upload New Photo / Logo"` outline button connected to hidden file input.
     - Dimension advice text: *"At least 800×800 px recommended and size should be less than 10MB. JPG or PNG is allowed"*.
   - **Identification & Verification Row**:
     - Label: Primary identifier (e.g. `National ID`, `Fayda ID`, `Tax ID / TIN`).
     - Input field with green `<Check />` checkmark indicator when verified.
     - `"Verify ID"` action button.
     - Confirmation subtext: *"ID Verified Successfully."* in green (`#059669`).
   - **Entity Information Fields Grid**:
     - 3-column name grid (`First name`, `Middle name`, `Last name` for individuals) or entity name input (no placeholder text per Haleta ERP rule).
     - Contact row: Phone input with country code dropdown (`[ET ⌵] +251`) + Email input.
     - Demographics row: Gender dropdown (`placeholder="Select"`) + Date of Birth with `<Calendar />` prefix and `[GC]` badge suffix.
     - Extended domain fields (Place of Birth, Blood Group, Marital Status, Nationality Country, Nationality Type).
   - **Biography / Narrative WYSIWYG Editor**:
     - Label: `Biography` or `Entity Remarks`.
     - Rich text toolbar: Paragraph dropdown, Font Type dropdown, List dropdown, Bold, Italic, Underline, Strikethrough, Code, Table, Color, Link, Image, Undo, Redo.
     - Rich-text editing surface (not a plain textarea).
     - Footer character counter: dynamic `0 / 5,000 Characters`.
4. **Sub-Record Panels on Subsequent Tabs (Strict Tabular Separation Standard)**:
   - **Never Stack on Same Scrollable Page**: When an entity includes related lines, child schemas, or 1:N associations (e.g. `ProcurementUnitMember` lines for a `ProcurementUnit`, purchase order lines, committee members, addresses, qualifications), **THEY MUST NEVER BE RENDERED ON THE SAME PAGE AS THE MASTER FORM CARD**. Stacking child tables below master forms on a single page degrades UX and breaks our design system.
   - **Mandatory Dedicated Tabs (`<BaseTabs />`)**: All child line tables and related sub-schemas MUST be isolated into their own dedicated tabs using the primary capsule `<BaseTabs />`.
     - **Tab 1**: Master entity information & parameters (`[Entity] Details`).
     - **Tab 2+**: Related lines, child rosters, or line item tables (`[Line/Member] Roster` using `<DynamicSubTable />`).
   - **Reactive Tab Counters**: Subsequent tab labels must display reactive item counts (e.g. `Unit Members (3)`, `Addresses (2)`).
   - **Validation Route-Back**: If the user clicks "Save" while on a sub-record tab and master fields in Tab 1 fail validation, the system MUST automatically switch `activeTab` back to Tab 1 and display the validation toasts/errors.
   - **Initial State (Web vs. Figma)**: Web: tables open **empty** on Create (never `:default-initial-row="true"`, no blank or sample row in `v-model`, also after `Clear Form`); the built-in short tertiary `No rows yet` text shows. Figma: keep **at least one filled row** so the design shows its columns and controls.
   - **Zero Raw Browser Selects**: All dropdowns, options, and filter pickers across master cards, modal dialogs, and dynamic tables MUST use `<FormSelect>` or teleported QMT dropdown popovers. Never use raw HTML `<select>` elements.

---

## 5. Dedicated Rich Text Description Cards & Dynamic Table Container Invariants

- **Zero "Solutionary Explanations" in Form Sections**: Creation form cards and blueprint specification sections must NEVER include verbose, multi-sentence narrative banners or redundant section headers (e.g. `.config-header`). Form cards must remain clean, focused, and immediately actionable.
- **Dedicated Collapsible Rich Text Description Card (Zero Sharp Edges)**:
  - **Zero `<textarea>` in Master Card**: Operational narratives, statutory guidelines, procedural notes, and descriptions MUST NEVER be placed as a `<textarea>` or `<FormTextarea>` inside the master parameters grid card.
  - **Collapsed First View on Web vs. Expanded Preview in Figma**: On **Web (`frontend/src/`)**, ALL collapsible/accordion sections on Create forms MUST start **collapsed by default on initial entry** (`:default-open="false"` on `<BaseCollapsible>` or `ref(false)` on custom accordions), auto-expanding only when Edit mode hydrates populated data or on submit validation errors. In **Figma** Create designs, 1–2 collapsible sections may be drawn **expanded** so the hosted rich-text/sub-fields are visible in the spec.
  - **Separate Collapsible Card**: Place inside `<BaseCollapsible :default-open="false" radius="lg">` (or `<div class="clean-card accordion-card">`) positioned beneath the master card, rendered strictly with `<FormRichText v-model="form.description" />`.
  - **Single Explanatory Title (No Stacked Title + Subtitle)**: The header `.card-accordion-header` MUST declare a single, concise, explanatory title (e.g., `<span>Description</span>`, `<span>Mandate Guidelines</span>`, `<span>Routing Rationale</span>`) directly beside the chevron. NEVER stack a title and secondary description/subtitle inside the accordion header.
  - **Zero Label & Zero Description Placeholder on `<FormRichText />` (Web + Figma Parity)**: Inside the accordion body, `<FormRichText />` MUST NOT have a `label` prop (the collapsible header title already identifies the section). **NEVER write placeholder or sample description text inside `<FormRichText />` (on Web) or `Rich Text editor input field` (in Figma)**, and **NEVER overwrite the bottom-left character counter pill (`0 / 5,000 Characters`)**. Leave the editing surface cleanly blank on empty/create forms so Web and Figma align 1:1.
  - **Mandatory `overflow: hidden`**: Both `.clean-card` and `.clean-card.accordion-card` MUST have `overflow: hidden; border-radius: 12px;`. The header `.card-accordion-header` and body `.card-accordion-body` must explicitly respect and clip to this border radius (via `overflow: hidden` and `border-radius: inherit`) so child element backgrounds NEVER bleed past card boundaries or create square 90° corners when open or collapsed.
- **Dynamic SubTable Inset & Scanning Column Invariants**:
  - **3 to 5 Scanning Columns Only**: Inline dynamic tables (`<DynamicSubTable />`) must ONLY display 3 to 5 mandatory scanning attributes. Secondary/scope attributes (e.g. scopes, units, categories, validity dates) belong inside the `#expand-modal` slot (`<DynamicTableModal>`).
  - **Mandatory 24px Container Padding**: Cards hosting `<DynamicSubTable />` MUST have `padding: 24px; display: flex; flex-direction: column; gap: 16px;`. NEVER wrap `<DynamicSubTable />` in a zero-padding wrapper (`.subtable-body { padding: 0 }`).
- **Subtle Hints Only**: Where a field or subsection genuinely requires explanation, use a concise, single-line explanation (e.g. `hint="..."` or `.card-plain-desc`), never multi-sentence instructional paragraphs.

---

## 6. Zero Backend-Managed / System-Derived Fields in Create Forms

- **Never Expose Status, Audit Stamps, Sequence Numbers, or Derived/Backend Columns on Create Forms**:
  - **Status / Governance Lookups** (`status`, `status_lookup_value_id`, `*_status_lookup_value_id`, e.g., `Governance Sharing Scope`): workflow states set by the backend — NEVER create inputs.
  - **Backend Sequences & Identifiers** (`code`, `<x>_number`, `revision_number`): minted or incremented by the backend — NEVER create inputs.
  - **Backend Actor & Timestamp Stamps** (`submitted_at`, `approved_at`, `recommended_at`, `decided_at`, `verified_at`, `qualification_verified_at`, `received_by`, `checked_by`, `evaluated_by`, `published_by`): populated automatically by the backend — NEVER create inputs.
  - **Backend-Computed Totals / Verdicts** (`subtotal`, `grand_total`, `evaluated_total`, `overall_score`, `supplier_rating_band_id`, `meets_specification`, derived `Allocation Mode` / `Envelope Architecture`): computed from child lines or recorded in downstream evaluation/approval steps — NEVER rendered as disabled fake inputs on Create master cards.
- **Applies to Both ERP Code & Figma**: Do NOT render any of these fields in `<QuickCreateModal />`, dedicated `[Entity]Create.vue` pages, or their Figma counterparts.

---

## 7. Conditional Expandable Checkbox Cards (`<FormCheckboxCard />`) — Strict Real-Boolean Law

**Component**: `frontend/src/components/common/forms/FormCheckboxCard.vue`  
**Figma Reference**: `10415:37682` (Collapsed) & `10415:37687` (Expanded) in `Haleta-ERP---Procurement-Module`.

### Mandatory Rule: Real SQL `bool` Column Only (Zero Phantom Booleans)
- **ONLY** use `<FormCheckboxCard />` when the authoritative SQL schema contains an **actual `bool` column** that activates one or more dependent companion inputs (e.g., `RfqTenderDetail.bid_bond_required` gating `bid_bond_percent` / `bid_bond_amount` / `bid_bond_validity_days`, or `FrameworkAgreement.price_revision_allowed` / `auto_renew`).
- **NEVER invent phantom/synthetic booleans** (neither negative inverted flags like *"No Minimum Pass Score"*, *"No Minimum Floor"*, *"Unlimited / Open Ceiling"*, *"Full Authority"*, *"No Maximum Order Cap"*, *"Free Tender Document"*, *"Single-Document Exception Only"* nor positive boolean twins like *"Revised Quotation"* or *"Post-Tender Negotiation Conducted"*) to wrap nullable columns that do not have a `bool` column in SQL.
- **Nullable Scalar / Date / FK Columns (`minimum_amount`, `maximum_amount`, `minimum_pass_score`, `performance_bond_percent`, `document_fee`, `expires_at`, `maximum_order_value`, `revised_from_id`, `negotiated_at`)** MUST ALWAYS be rendered directly as plain optional `<FormInput>` / `<FormSelect>` fields (blank = `NULL`).
- **Plain Standalone Booleans (`is_knockout`, `is_sealed`, `is_two_envelope`, `is_alternative_offer`, etc.)** that do NOT expand dependent inputs MUST ALWAYS use plain `<FormCheckbox />` sitting directly on the white card surface with **zero `#FAFAFA` background and zero border**.

### Visual Contract (Strict QMT Tokens — Only When Gating Dependent Inputs via Real SQL `bool`)
- **Collapsed State (Unchecked)**: `background-color: #FAFAFA;` (`var(--alias-color-background-primary)`), `border: 1px solid #E5E5E5;`, `border-radius: 12px;`, `padding: 16px;`.
- **Expanded State (Checked)**: `background-color: #FFFFFF;` (matches the white card surface behind it), `border: 1px solid #E5E5E5;`, `border-radius: 12px;`, clean `16px` vertical gap between the checkbox header and the slot inputs (NO internal horizontal divider line).

### Template Example
```html
<FormCheckboxCard
  v-model="tenderForm.bid_bond_required"
  :expand-when-checked="true"
  label="Require Bid Bond Security"
  description="Bidders must lodge a bank guarantee or CPO with their sealed submission."
>
  <div class="form-grid-3">
    <FormInput v-model.number="tenderForm.bid_bond_percent" type="number" label="Bid Bond (%)" />
    <FormInput v-model.number="tenderForm.bid_bond_amount" type="number" label="Fixed Bond Amount" />
    <FormInput v-model.number="tenderForm.bid_bond_validity_days" type="number" label="Bond Validity (Days)" />
  </div>
</FormCheckboxCard>
```

## Save as Draft

**Save as Draft:** a create or detail page shows the 3-dot `Save as Draft` item only when that record's status list in the module schema includes `draft`. No `draft` status, no item (and no 3-dot menu if it would be empty).

## Empty by default (forms, popups, drawers, action dialogs)

**Create forms, popups, drawers and action dialogs open empty**: never invent text, notes, locations, amounts, people or a first-in-list pick, and never pre-sign attendance. Only today's date, the locked entity, currency, genuine system defaults and values from a record the user opened or picked may be filled. Applies to open handlers, reset and `Clear Form` too. A required field that starts empty is validated on save with an inline or toast error.

## Dependent inputs

**Dependent inputs sit beside their trigger:** an input that appears because of another field's value renders right after that field, never further down the form. One to three inputs stay inline in the grid. One choice that reveals four or more inputs, or a table, gets its own block directly under the trigger's row, never at the bottom of the form. When a choice opens or fills something the user cannot see beside the input (another section, tab or popup), the triggering input shows a `hint` naming it, only while it applies: `Set its levels in the Standards section, below the Measures table.` It keeps the normal grey hint colour, never blue, with a small info icon (`hint-tone="info"` on `FormSelect`). Inputs that appear right beside the trigger need no hint. Example: `Currency` right after `Unit`, `Range Minimum`/`Range Maximum` right after `Polarity`, `Rating Scale` and `Tolerance` right after `Method`. An input with two triggers sits between them. Applies to pages, popups, drawers and `#expand-modal`.

## Problem checklist

**Problem checklist:** when Save or Submit fails on a full-page Create/Edit form, show every problem at once in `ProblemChecklist` (floating bottom-right, above the help button), never one toast at a time. Each item names the record and the problem (`Returned Plans: enter a score cap.`) and leads to its input: it switches tab, opens the section or row popup, scrolls, focuses and briefly outlines the field. `useProblemChecklist(collect)` reviews the form again as the user edits; a fixed item is struck through with a check at its end, and once all are fixed the card says so and offers the same action again (`Submit`, `Save as Draft`). The card can be collapsed or closed. Field-level errors still show on the inputs. Reference: `ScorecardCreate.vue`.

## Long row popups

A row popup with more than about twelve inputs keeps the everyday ones on top and folds the rest under a collapsed `Advanced` section (`BaseCollapsible surface="subtle" radius="md"`). A required input never sits inside it: one that becomes required by another field's value renders beside that field.

## Ask only what the system cannot know

When the schema has more fields than a user should fill, simplify the form and leave the schema alone:

- **Pick, don't describe:** a line that can come from a catalog starts with one picker. The record fills its own settings. Required ones stay visible as columns, filled and read-only.
- **Add from the search:** where the schema allows a one-off record, typing a name with no exact match offers `Add "name"` at the bottom of the dropdown (`onCreate` on a `DynamicSubTable` select column, `create-label` + `@create` on `FormSelect`). The new row's required columns are then open to fill, and it is stored when the form is saved. It also joins the shared list on its own page, so the popup asks for any value only that list requires, and nothing is guessed.
- **Calculated dates are one pick:** once an interval and a period are known, list the date ranges in one `Dates` select instead of two date inputs.
- **One input for overlapping fields:** show one choice and map it on save (`Linear` plus an optional score cap saves as capped).
- **Keep old values:** a hidden field shows again on a row that already holds a value, so nothing is lost silently.

- **Results are one number:** a form that records a result asks for the record, its dates (one pick, without dates already recorded) and the number. Target, achievement, signers, source and who entered it are filled or shown, never typed. Signers come from the measure's roles, and a changed number starts sign-off again.
- **Signers on a scorecard measure:** `Signed By` is the last, optional column of the Measures table and an input in the row's expanded form. A picked measure fills its own signers; choosing someone else counts for that scorecard only. Empty means results are final once saved. Reference: `ScorecardCreate.vue`.

Reference: Measures and Targets in `ScorecardCreate.vue`; results in `MeasureActualCreate.vue`.

## Links to a parent record

- Every link a detail page shows has a place to enter it on the create form, beside the record it belongs to. Reference: `Parent Goal` and `Parent Measure` in `ScorecardCreate.vue`, shown once a Parent Scorecard is chosen.
- Choosing another parent clears the picks that no longer fit it.

**One kind per dropdown:** One dropdown lists one kind of record. When a value can be a unit, a position or an employee, the first input picks the type and the next lists only that type (`Select Employee`), disabled until the type is chosen; changing the type clears the name. Never mix kinds in one grouped list. Reference: Shared With in `ScorecardCreate.vue`.

**Weights follow the framework:** read `scorecardWeights.ts`, never a fixed 100%. Share of Parent: children total 100% in their parent and measures total 100% in their objective. Share of Total: they add up to their parent's points. Weights off: no weight inputs, show `Equal`.

**A shared record's stricter rule stays on:** when a picked measure requires evidence, the checkbox is ticked and locked, with a description saying why. A scorecard may add proof, never drop it.

**Amounts use the record's own currency:** never write a fixed `ETB` beside a measure's value; use `formatCurrencyAmount`.

**Mandatory means everyone at the level:** a mandatory objective reaches every scorecard at its level in the period once its plan is approved (`scorecardLevelRules.ts`). New forms open with it: name locked, tick locked, not deletable, weight empty and required on Submit. Plans already submitted are named in a warning, never changed.

**Minimum blocks, maximum guides:** a configured minimum shows as progress in the tab badge (`1 of 3`) and blocks Submit; a maximum only shows a warning. The level's own limit wins over the framework's.

**Editing a plan never touches results:** rows already reported or locked are shown disabled on the edit form, cannot be deleted, and are left out of the save. Results change only on the record's own page.

**One place for the owner:** when a roles table exists, the owner comes from its first Responsible row and shows as a read-only field; never ask for it twice.

**Done needs its proof:** a record that requires evidence has an Evidence tab with `FormFileUpload`, and every path to Done (page, list, popup) uses the same check.

**Copying to another plan (Carry Over, Pass Down):** a popup asks for the scorecard, objective and target, fills in what can be worked out, and creates the linked record; it never only changes a status.

**One record, one form:** a line with its own roles, targets or evidence (an action plan activity) is created and edited on its own tabbed form (`ActionPlanCreate.vue`), never in a second page that edits all lines in one table. The parent record's page and row menu open that form with only the parent filled. Dates and other values are not filled silently: show the parent's period as a hint.

**Plans read by objective:** the Action Plans directory lists the logged-in employee's own activities (`isWorkOf`), each on its own, with its scorecard as a link. A scorecard's whole plan is the `Action Plan` tab of its detail page (`ScorecardActionPlan.vue`, opened with `?tab=plan`): each objective is a section with the things to do under it (steps indented), who does them, by when, progress and a `Report` button when a result is due. Objectives without activities stay visible with `Nothing planned yet` and `Create Activity`. Never list the parents in a child's own directory. Both places share one set of row actions (`useActivityActions.ts`). Saving returns to where the form was opened from. An activity that belongs to someone else opens on its scorecard instead, since the directory would not show it.

**Codes, order and parents come from the table:** never ask for a row's code, order number or parent code. The code is made from the name (`makeFormCode`), the order is the row's place, and a sub-row belongs to the row above it (tree mode). A form that must be filled lists its rows as required when it means nothing without them.

**New versions:** a prescribed record, or one already used, is read-only and offers `Create Version`. The new version keeps the code, takes the next number, starts after the older one, and ends the older one the day before.

**Pickers offer what can be used:** a form template dropdown lists only accepted templates of the right purpose and framework whose dates include today (`getUsableFormTemplates`); the one a record already has always stays.

## Records that are sent for sign-off

- `Submit` appears on Create and on the record's page or row menu. In edit mode the button is `Save`, stores the changes and never sends the record.
- Create, the detail page and the list send through one shared function, so the signers are always the same (`submitReport` in `progressReportData.ts`).
- On a list, the status badge may send a record; `Accepted` and `Rejected` open its page (`openPage`), because only a signer decides.
- **Reporting dates:** pick the `Interval`, then the `Dates` offered from the scorecard's period (already begun, not reported yet). `Day` uses the calendar input, never a list of days. Typed dates appear only for `Own Dates`.

## A checkbox that asks for other records

- The main tab (`Details`) is always visible, even alone. Ticking the box adds the second tab, named after the checkbox (`Integrated Report` → `Integrated Reports`); it never appears together with a new tab bar, and it does not switch tabs by itself.
- When there is nothing to pick, the checkbox is disabled and its tooltip says why. Never let people tick it and find an empty tab. A ticked box can always be unticked.
- Offer only records that can really be used (accepted reports), so the table needs no `Status` column. A saved record that stopped qualifying stays, with its reason on the line.
- The checkbox description names the tab. The records are lines of a `DynamicSubTable` there, each with its `Note`. Reference: `ProgressReportCreate.vue`.

- **Save as Draft icon:** the 3-dot item always uses the `Save` icon, on every form.

**People and entity dropdowns:** every employee dropdown lists photo, name and email (`employeeOption` in PMS). When a Type choice decides what the next input lists, that input is named after the type (`Employee`, `Unit`, `Position`), never a general word like `Party`. The entity type in the entity dropdown looks like the number badge on the primary tabs: a soft grey pill with grey text, never solid blue.

**Short form first, for work people add often** (reference `ActivityQuickCreate.vue`): `Create Activity` opens a popup with only what the person must decide: scorecard (chosen when there is one), objective, name, target, the owner only on a scorecard without a person, and dates (or `Continuous`) last. The system fills what it knows: the entity from the scorecard, unit, polarity and method from the measure (else number, higher is better, capped linear), the parent from `Create Step`, and one dated target from the total, so a result can be reported. Staff are never asked for scoring terms up front; the full form keeps them in a collapsed `Scoring` section, with rare links in `Links` and evidence in `Verification`. `Expand Full Form` carries everything typed. In a popup, an input alone in its row takes the full width; only short inputs (dates, numbers) share a row, and pickers with long names (scorecard, objective) never do. A board has one `Create` button, in the page's top section. The only other way in is one short dashed card with a plus (`Plan a New Activity`) after the last card of the first status, which is also that column's empty state; no other column has one, because new work always starts in the first status. Users who may not create see neither.

**Inputs filled by one main choice:** when a form's other inputs come from one record (an agreement from its scorecard), show them all from the start, disabled, with a tooltip that says why (`Select the scorecard first.`). Disable only what that record fills or decides; optional picks and texts that do not depend on it stay open, and what the user already entered is kept when the record fills the rest. Picking the record fills and unlocks them; what the record alone decides stays disabled with its own reason. Never hide them until the pick. An input that applies only to some choices still appears right after its trigger. Optional long texts written by different people get a closed collapsible section each, open only when they already hold text.
