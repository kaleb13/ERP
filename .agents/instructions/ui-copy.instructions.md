---
description: "Use when writing or editing user-facing ERP text, labels, descriptions, table content, or seed data. Covers English-only UI copy."
---

# Global Rule: Strictly English UI & No Amharic Text

Across the entire Haleta ERP application (all views, components, models, schemas, and dummy seed data):

## 1. Strictly English Interface & Seed Data
- **NEVER** include Amharic text, Ethiopic script (e.g. 'የዲሲፕሊን ሰሚ ኮሚቴ', 'የቅሬታ ሰሚ ኮሚቴ', 'አበበ ከበደ'), or bilingual translations in UI labels, subtitles, table columns, badges, or mock data.
- All UI text, headers, table headers, labels, descriptions, and mock data MUST be purely in clean, professional English.

## 2. No Localized Amharic Properties in Models
- **NEVER** expose `name_am`, `title_am`, or similar Amharic fields in interfaces, templates, or displays unless specifically asked by backend localization pipelines. In the UI presentation layer, display only clean English strings.

## 3. Form Selection Placeholder Standard: `Select [Core Noun]`
- **Concise, Action-Led Format**: All dropdown selectors and combobox placeholders inside form inputs and creation modals MUST use the concise action pattern: **`Select [Core Noun]`**.
- **Never Repeat Long Labels**: Do not repeat the full multi-word label or use wordy sentences in placeholders:
  - Label: `Statutory Purchase Method` $\rightarrow$ Placeholder: **`Select Method`**
  - Label: `Category Scope` $\rightarrow$ Placeholder: **`Select Scope`**
  - Label: `Buying Desk Scope` $\rightarrow$ Placeholder: **`Select Scope`**
  - Label: `Procurement Unit` $\rightarrow$ Placeholder: **`Select Unit`**
  - Label: `Employee` $\rightarrow$ Placeholder: **`Select Employee`**
  - Label: `Department` $\rightarrow$ Placeholder: **`Select Department`**
  - Label: `Work Calendar` $\rightarrow$ Placeholder: **`Select Calendar`**
  - Label: `Receipt Mode` $\rightarrow$ Placeholder: **`Select Mode`**
  - Label: `Spend Class` $\rightarrow$ Placeholder: **`Select Class`**
- **Form Placeholders vs. Filter Prompts**:
  - `All ...` phrases (e.g. `All Categories`, `All Buying Desks`, `All States`) are **strictly reserved for table filter dropdowns** to indicate clearing or unfiltering.
  - In form inputs and modals, NEVER use `All Categories (Global Scope)` as a placeholder; use `Select Scope`.

## 4. Top-Level Directory Breadcrumbs Standard
- On top-level directory/listing pages (e.g. `Spend Threshold Bands`, `Procurement Units`, `Procurement Categories`, `Leave Policies`), the breadcrumb MUST contain **strictly the exact page name** (`[{ label: 'Exact Page Name' }]`).
- NEVER prefix directory breadcrumbs with the parent module name (`Procurement`) or sibling page links.
- Detail / inspection drill-downs expand to: `[{ label: 'Page Name', to: '...', onClick: ... }, { label: 'Item Name' }]`.

## 5. Table Search Input Placeholder Standard (`Search [entities]...`)
- Directory table search inputs (`searchPlaceholder`) MUST use short, crisp 2–4 word prompts ending with an ellipsis:
  - `Search requisitions...`
  - `Search consolidations...`
  - `Search policy exceptions...`
  - `Search suppliers...`
- **NEVER** write verbose comma-separated field lists (e.g. `Search requisition number, title, department, or category...`). Keep search hints minimal and scannable.

## 6. Input Placeholder, Date Format (`DD/MM/YYYY`), & Rich Text Empty-Body Standard (Web + Figma)
- **No Placeholders on Plain Text, Number, Textarea, or Rich Text Inputs**: Only dropdown selectors (`Select [Core Noun]`), table search inputs (`Search [entities]...`), and date inputs carry placeholders.
- **Date Input Placeholder & Range Defaults**:
  - Standard date placeholder is **`DD/MM/YYYY`** (never `mm/dd/yyyy` or blank).
  - Range **`From`** dates (`Effective From`, `Window From`, `Service Period From`) always default to **today's current date in numbers** (`DD/MM/YYYY` in Figma; `YYYY-MM-DD` ISO for native `<input type="date">` on Web).
  - Range **`To`** dates (`Effective To`, `Window To`, `Service Period To`) and standalone future dates (`Required Date`, `Expires At`) display **`DD/MM/YYYY`**.
  - Prefer **`Effective From` / `Effective To`** wherever an effective validity period applies; use domain-specific labels (e.g. `Window From` / `Window To`) only where `effective` is not the schema concept.
- **Rich Text Editors (`<FormRichText />` / Figma `Rich Text editor input field`)**:
  - **NEVER** render placeholder text or prefilled description prompts inside empty Rich Text boxes on either Web or Figma.
  - **NEVER** overwrite the character counter pill — it MUST always show **`0 / 5,000 Characters`** when empty.

## 7. Button Labels (Web + Figma)

### 7.1 Commit buttons: `Save`, `Submit`, `Request`
The button that commits a create form, popup or record action uses one of these three words only. Choose by what happens:

| Label | What happens | Examples |
|---|---|---|
| `Save` | Information is only stored or recorded, including a direct grant or a buyer recording a supplier's document | Job Title, Work Shift, Leave Allocation, Supplier Invoice, Supplier Quotation, Delivery Notice |
| `Submit` | Work goes forward: for approval, to another party, or to the next stage | Purchase Order, Contract, Goods Receipt, Goods Inspection, Issue RFQ, Close Order |
| `Request` | Permission or a change is asked for and can be refused | Leave, Leave Encashment, Overtime, Shift Swap, HR Service Request, Policy Exception, Approval Delegation |

- Submits on create but only stores on edit: `Save` in edit mode.
- `ApprovalWorkflowRail` button: `Submit`. When the chosen option is not a verdict (`In Review`, marked `isProgress`), Remark is hidden and the button reads `Save`.
- A row menu item that only chooses an action keeps its short action name (`Issue`, `Cancel`); the commit button in the popup it opens follows the table above.
- `Save` never carries an icon.

### 7.2 Create buttons: `Create [Noun]`
- Every control that opens a new record reads `Create [Noun]`: table toolbar, section header, empty state, row menu.
- Never `New`, `Record`, `Register`, `Log`, `Raise`, `Report`, `Initiate`, `Allocate` or `Assign` for a new record.
- `Add` only for attaching something that exists (`Add Member`) or a child line of a record (`+ Add Row`, `Add Criterion`, `Add Scale Point`).

### 7.3 Short nouns on buttons
When the noun is longer than 17 characters, the button drops the leading qualifier; the screen already gives the context.

| Full name (titles, breadcrumbs, search) | Button |
|---|---|
| Award Recommendation | `Create Recommendation` |
| Improvement Action | `Create Action` |
| Attendance Exception | `Create Exception` |
| Supplier Quotation | `Create Quotation` |
| Service Acceptance | `Create Acceptance` |
| Matching Tolerance / Receipt Tolerance | `Create Tolerance` |

- 17 characters or fewer stays whole: `Create Purchase Order`, `Create Import Shipment`, `Create Field of Study`.
- Paired sibling tabs shorten together (both tolerance tabs).
- If two buttons on one screen would read the same, keep the qualifier.

### 7.4 Buttons that keep their own names
Approve/reject decisions; openers and navigation (`Edit`, `Continue to…`, `Convert to…`); destructive actions (`Delete`, `Discard`, `Rollback`, `Deactivate`); dismiss and tool buttons (`Close`, `Print`, `Download`, `Send`).

## Name, not Title

**Name, not Title:** a record's own name is labelled `Name` (`Clause Name`), in fields, columns, sort options and errors. `Title` stays only for a person's job title (`Job Title`, signatory title). The bare noun is not enough: the column or input holding the name reads `Measure Name`, never `Measure`; the bare noun is for picking or linking another record (`Measure` on a target).

## Clear parent labels

**Clear parent labels:** the label names what the link points to (`Parent Scorecard`, `Parent Period`), never a bare `Parent`; the placeholder stays two words (`Select Scorecard`).

**Evaluation Scheme, in full:** a field, column, filter or error that picks an evaluation scheme reads `Evaluation Scheme`, never a bare `Scheme`. The placeholder stays `Select Scheme`.

- **Measure Results:** the page, buttons and messages for what a measure achieved say `Measure Results`, `Create Result`, `Edit Result`, never Actual or Reading. Popups still commit with `Submit` (or `Save` when nobody signs). The schema table stays `ScorecardMeasureActual`.
- **Unit in the label:** the input for a result shows the measure's unit in its label (`Result (%)`, `Result (days)`, `Result (ETB)`); a plain count shows none. Use `withUnit`.
- **Target Status:** the coloured band of a result is labelled `Target Status`, never a bare `Band`, and always shows its colour and name together as a badge. In a form or summary card the badge sits beside the achievement percentage instead of in a field of its own.

**Disabled menu items** say why through `disabledReason` on the `BaseDropdownMenu` item, as disabled inputs do with `BaseTooltip`.
