---
description: "Use when creating or editing ERP quick-create modals, dedicated creation pages, or form flows. Covers field-count decisions, data preservation, controls, and save actions."
---

# ERP Creation UX & Modal Standard Rule

This document defines the mandatory creation pattern across all modules (Human Resources, Procurement, Inventory, Sales, Company Setup) in Haleta ERP.

---

## 1. The Core Philosophy of Quick Create vs. Direct Create Form

### **Why Was Quick Create Needed?**
The Quick Create Modal exists to provide a high-velocity, frictionless entry path when an entity is **simple enough to be created with a small number of essential inputs (3 to 5 fields)**. Instead of burdening the user with ten, twelve, or more secondary parameters, policy flags, audit memo boxes, or validity windows upfront, the quick create modal captures *only* the minimum viable data needed to instantiate an operative record immediately. 

The user will find all remaining, secondary, specialized, and full inputs **once they expand the full form** via the **"Expand Full Form"** (`<Maximize2 />`) button.

### **When the Quick Create Modal is NOT Needed (Direct Page Rule)**
If an entity inherently requires **full information—such as several, ten, or more inputs, multi-stage configurations, statutory compliance profiles, or 1:N relational child lines—in order to even be created or operative, the quick modal is NOT needed at all.**
- In these scenarios, placing a quick modal creates an artificial, frustrating double-step for the user.
- Clicking the primary **"+ Create [Entity]"** button MUST **go straight to the dedicated creation page/route** (`[Entity]Create.vue`).

---

## 2. Schema Representation & Design Decision Matrix

Our schema interpretation directly dictates the creation architecture:

| Schema Characteristics | Creation Flow | UI Representation & Flow | Examples |
| :--- | :--- | :--- | :--- |
| **Simple Flat & Essential-Field Entities**<br>($\le 5$ required `NOT NULL` user fields, no mandatory child tables; optional overrides live in full form) | **Quick Create Modal**<br>(with "Expand Full Form") | Clicking `+ Create` opens `<QuickCreateModal />` with 3–5 core inputs. Bottom-left footer has **"Expand Full Form"** (`<Maximize2 />`) which navigates to `[Entity]Create.vue` passing already-typed values via `route.query`. | `ProcurementCategory`<br>`ProcurementApprovalRoute`<br>`ProcurementAssignmentRule`<br>`ProcurementCommitteeMandate`<br>`LeaveType`<br>`JobPosition`<br>`Customer`<br>`Warehouse` |
| **Comprehensive / Full Information Entities**<br>($> 5$ required inputs, multi-parameter tolerances, or multi-field dependencies required upfront) | **Direct Create Page**<br>(Immediate Route Navigation) | Clicking `+ Create` **bypasses any modal entirely** and navigates directly to `[Entity]Create.vue`. Form is laid out in a clean master card with collapsible cards for rich text descriptions. | `ReceiptToleranceRule`<br>`MatchingToleranceRule`<br>`LeavePolicy`<br>`WorkCalendar` |
| **Aggregate Roots with Child Schemas**<br>(1:N lines, threshold bands, rosters, committee members) | **Direct Tabular Create Page**<br>(Unified Master-Child Tabs) | Clicking `+ Create` navigates directly to `[Entity]Create.vue`. Tab 1 hosts master entity configuration; Tab 2+ hosts `<DynamicSubTable />` for child records with row expansion modal. | `PurchaseMethod` (+ Thresholds)<br>`ProcurementUnit` (+ Members)<br>`WorkShift` (+ Patterns)<br>`Employee` (+ Details) |

---

## 3. The Core Creation Rules ($\le 5$ vs. $> 5$ Required Fields)

Every entity creation flow MUST adhere to the following rule based on the number of required fields:

### **Case A: $\le 5$ Essential / Required Fields $\rightarrow$ Quick Create Modal (`<QuickCreateModal />`)**
When an entity can be created with 5 or fewer essential fields (e.g. Customer, Organization Unit, Job Title, Leave Type, Shift, Supplier, Product Group):
1. Clicking the **"+ Add / Create"** button MUST open a **`<QuickCreateModal />`**.
2. The modal presents only schema-backed essential fields (e.g. Name, Type, Primary Identifier). Do not add manual business-code inputs or lifecycle-state controls to create forms.
3. **No Notes/Descriptions in Quick Modals**: Descriptions, remarks, long texts, or note sections MUST NEVER appear in `<QuickCreateModal />`. They belong strictly in dedicated expanded full-form creation pages.
4. **"Save as draft" Prohibition in Quick Modals**: The "Save as draft" action will NEVER appear in a quick create modal. It is strictly reserved for expanded full creation pages.
5. **Footer Action Hierarchy:**
   - **Bottom-Left**: **"Expand Full Form"** styled as a **Secondary Button** (`<Maximize2 />` icon) $\rightarrow$ Navigates/switches to the dedicated full creation page/drawer, carrying over any already-typed state.
   - **Bottom-Right**: **"Save"** styled as the **Primary Button** (strictly plain text **"Save"**, **ZERO icons**) $\rightarrow$ Instantly validates, creates the record, adds it to the table/directory, and closes the modal. (Cancel button is omitted; modal dismisses via Esc/Close/Backdrop).

### **Case B: $> 5$ Required Fields or Full Information Required $\rightarrow$ Direct Page / Wizard Form**
When an entity fundamentally requires more than 5 complex inputs or full information (several, ten, or more inputs, 1:N relations, or statutory compliance profiles):
1. Clicking **"+ Add / Create"** goes **directly to the dedicated creation page/route** (e.g. `/procurement/methods/create`, `/procurement/units/create`, `/hr/employees/create`, `/stock-reservation/create`).
2. The modal is completely omitted.
3. The page utilizes a multi-step tabbed interface (`<BaseTabs />`) or clean form card with collapsible cards for notes (`<FormRichText />`).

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
   - **Mandatory Default 1-Row Initial State**: In every dynamic child table tab (`<DynamicSubTable />`), the initial design state MUST NEVER be blank or empty (`[]`). Always provide at least **one pre-populated default row** (`defaultInitialRow: true`) so that column definitions, interactive cell inputs, action buttons, and table alignments are immediately visible and testable, directly mirroring the Figma design representation.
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
