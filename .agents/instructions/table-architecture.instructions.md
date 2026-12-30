---
description: "Use when creating or editing ERP directory/listing views or data tables. Covers atomic columns, visibility defaults, table components, identity hierarchy, and status display."
---

# Haleta ERP — Table Column Architecture & Single-Information Standard

This rule governs how all data tables must structure columns, display information, and implement the column hider feature across Haleta ERP.

## Standard Directory Table Composition (QMT)

Use the linked QMT components for both Figma and the ERP implementation. The canonical Figma examples are the [table composition](https://www.figma.com/design/Zo2sdiJUDpOdTRMjnswMXw/Haleta-ERP---HR-Module?node-id=8948-56167), [Table Top Filter Section](https://www.figma.com/design/Zo2sdiJUDpOdTRMjnswMXw/Haleta-ERP---HR-Module?node-id=8957-94541), [Pagination](https://www.figma.com/design/Zo2sdiJUDpOdTRMjnswMXw/Haleta-ERP---HR-Module?node-id=8948-56247), and [Lead checkbox table cell](https://www.figma.com/design/Zo2sdiJUDpOdTRMjnswMXw/Haleta-ERP---HR-Module?node-id=8948-56215).

- **Title block:** Use `20px` top/bottom and `24px` left/right padding for the title and description.
- **Toolbar:** Place the linked QMT **Table Top Filter Section** directly below the title block. Preserve its layout, filters, column controls, and fullscreen action; change only the search prompt and primary action label needed by the page.
- **Table body:** Stretch the table to the card’s left and right edges with no horizontal wrapper padding. Do not add spacer columns or inset the table.
- **Selection:** Do not create a checkbox-only column. The first header cell combines its label and select-all checkbox (`Text=True`, `Checkbox=True`); each body row uses the QMT `Lead checkbox` table-cell variant. In Vue, render the shared `<FormCheckbox />` inside the first identity cell and give it an accessible label. Keep that identity column visible so row selection remains available.
- **Footer:** Use the linked QMT **Pagination** component in Figma (the desktop square card button-group variant) and the existing `<BasePagination />` through `<AppDataTable />`/`<BaseTable />` in Vue. Do not replace pagination with a hand-built footer or plain “Showing entries” text.
- **Component integrity:** Figma controls must remain linked instances of their source components. Build only the row/column structure around those instances; do not detach or redraw shared controls.
- **Sort & Filter Buttons Standard (Secondary Button with Icon Bold):** The Sort button in the Table Top Filter Section MUST ALWAYS be styled as our **Secondary Button** (`secondary-gray`: white background `#ffffff`, subtle border `#e5e5e5`, secondary text `#404040`), exactly matching the Filter button in visual hierarchy. It MUST NEVER be rendered as a colored/brand-blue button. Both Filter (`Filter`) and Sort (`ArrowUpDown`) button icons MUST have the property of `icon bold` (`stroke-width="2.5"` / `class="icon-bold"`).
- **Mandatory Table Header Standard (`Table header gray`):**
  - Table headers across all ERP tables in both Vue and Figma MUST use the gray header background (`#FAFAFA` / `var(--color-background-primary)`).
  - In Figma, always use the linked **`Table header gray`** component; **NEVER** use `Table header white`.
  - The first header cell uses `Table header gray` with `Checkbox=True, Text=True`.
- **Authoritative Geometry & Dimensional Specifications (Figma `5520:79458` & `8957:94541`):**
  - **Outer Card Container**: Full-bleed 100% width, `bg-white`, border `1px solid #E5E5E5` / `#E9EAEB`, `rounded-[12px]`, shadow `0px 1px 3px rgba(10,13,18,0.1)`.
  - **Title Block**: `px-24px py-16px` (Title 20px semi-bold `#404040`, Subtitle 14px regular `#737373`).
  - **Table Top Filter Section**: Height `74px`, `pt-20px pb-19px px-24px`.
    - **Search Input**: Width **400px**, height **44px**, border `1px solid #D5D7DA`, `rounded-8px`, icon `20px`.
    - **Filter Button**: Height **44px**, `px-18px py-10px`, `rounded-8px`, `secondary-gray` (`#FFFFFF`, border `#D9D9D9`), bold icon (`stroke-width="2.5"`).
    - **Sort Button**: Height **44px**, `px-12px py-10px`, `rounded-8px`, `secondary-gray` (`#FFFFFF`, border `#D9D9D9`), bold icon (`stroke-width="2.5"`).
    - **Column Solid Toggle**: Height **44px**, width **44px** (`p-10px`), `rounded-8px`, border `1px solid #D5D7DA`, icon `<IconColumnSolid>` `20px`.
    - **Maximize Button**: Height **44px**, width **44px** (`p-10px`), `rounded-8px`, border `1px solid #D5D7DA`, icon `maximize` `20px`.
    - **Primary CTA**: Height **44px**, `px-16px py-10px`, `rounded-8px`, `bg-[#0B529C]`, semi-bold white text (14px), Plus icon `20px`.
  - **Table Header Cells**: Height **44px**, `bg-[#FAFAFA]`, border-b `1px solid #E9EAEB`, `px-24px py-12px`, text 12px Medium (`#737373`).
  - **Table Body Cells**: Height **72px**, border-b `1px solid #E9EAEB`, `px-24px py-16px`.
    - **Lead Identity Column**: Width **300px–340px** (`331px` in canonical Figma frame `5520:79458`), housing row checkbox (`20px`) + primary title (14px Medium, `#404040`) + code subtext (12px Regular, `#737373`).
    - **Data Columns**: `flex: 1 0 0` (proportional distribution, min-width 120px–200px).
    - **Actions Column**: `Table cell / Action 3-dots` (`MoreVertical`), width **60px–80px**.
  - **Pagination Footer**: Height **68px**, `px-24px py-16px`, border-t `1px solid #E9EAEB`, `bg-white`. Page buttons: **40px × 40px** square buttons (active `bg-[#0B529C]`).
- **Mandatory Table Cell Component Taxonomy (1:1 Design System Mapping):**
  - Every table column must map directly to its corresponding canonical **`Table cell / [Variant]`** from the QMT Team Library:
    1. **`Table cell / Lead checkbox`**: First identity column combining row-selection `<FormCheckbox />`, primary title (`#404040`), and optional code subtext (`#737373`).
    2. **`Table cell / Single badge`**: For Status, State, and salient policy/mode lookups using `<BaseBadge :color="...">`.
    3. **`Table cell / Multiple badge`**: For multi-value tag arrays or collections of pills.
    4. **`Table cell / Text`**: Standard data cells using `#404040` (secondary) for primary identifiers, or `#737373` (tertiary) for descriptions, dates, and foreign keys.
    5. **`Table cell / Currency` / `Amount`**: Formatted monetary values with currency code (e.g., `12,500.00 ETB`).
    6. **`Table cell / Toggle`**: For every boolean in a table cell or dynamic sub-table column (`<FormToggle />` labelled `Yes` / `No`; read-only `Yes` stays brand blue, `No` grey). Row selection stays a checkbox.
    7. **`Table cell / Progress bar`**: For visual quota consumption, allocation percentages, or completion rates.
    8. **`Table cell / Trending positive` & `Trending negative`**: For metric deltas and percentage variances.
    9. **`Table cell / Leader avatar` & `Avatar group`**: For profile photo identity (entity's own directory) or team/committee rosters.
    10. **`Table cell / Action 3-dots`**: Standard 3-dot kebab menu button (`<MoreVertical />`) triggering the standardized action popover. Never use loose inline action buttons.

---

## Mandatory Column-First Table Construction in Figma (Zero Row-Based Assembly)

In Figma, tables MUST ALWAYS be constructed vertically by **Columns**, NEVER horizontally by **Rows**. The authoritative canonical standard is demonstrated in [Figma `10015:10134`](https://www.figma.com/design/05qJWp6THRmHsOuLX8oc5U/Haleta-ERP---Procurement-Module?node-id=10015-10134) and [Figma `5520:79511`](https://www.figma.com/design/Zo2sdiJUDpOdTRMjnswMXw/Haleta-ERP---HR-Module?node-id=5520-79511).

```
┌─────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ Table Content Frame (Horizontal Auto-Layout, layoutMode: 'HORIZONTAL', itemSpacing: 0, padding: 0)         │
├─────────────────┬─────────────────┬─────────────────┬─────────────────┬─────────────────┬───────────────────┤
│ Column 1        │ Column 2        │ Column 3        │ Column 4        │ Column 5        │ Column 6 (Actions)│
│ (Vertical Frame)│ (Vertical Frame)│ (Vertical Frame)│ (Vertical Frame)│ (Vertical Frame)│ (Vertical Frame)  │
│ w: 300–340px    │ w: 190px        │ w: 122px        │ w: 176px        │ w: 127px        │ w: 109px          │
│ itemSpacing: 0  │ itemSpacing: 0  │ itemSpacing: 0  │ itemSpacing: 0  │ itemSpacing: 0  │ itemSpacing: 0    │
├─────────────────┼─────────────────┼─────────────────┼─────────────────┼─────────────────┼───────────────────┤
│ Header Cell 44px│ Header Cell 44px│ Header Cell 44px│ Header Cell 44px│ Header Cell 44px│ Header Cell 44px  │
│ (Table header)  │ (Table header)  │ (Table header)  │ (Table header)  │ (Table header)  │ (Table header)    │
│ width: FILL     │ width: FILL     │ width: FILL     │ width: FILL     │ width: FILL     │ width: FILL       │
├─────────────────┼─────────────────┼─────────────────┼─────────────────┼─────────────────┼───────────────────┤
│ Row 1 Cell 72px │ Row 1 Cell 72px │ Row 1 Cell 72px │ Row 1 Cell 72px │ Row 1 Cell 72px │ Row 1 Cell 72px   │
│ (Lead checkbox) │ (Text)          │ (Text)          │ (Text)          │ (Single badge)  │ (Action 3-dots)   │
│ width: FILL     │ width: FILL     │ width: FILL     │ width: FILL     │ width: FILL     │ width: FILL       │
├─────────────────┼─────────────────┼─────────────────┼─────────────────┼─────────────────┼───────────────────┤
│ Row 2 Cell 72px │ Row 2 Cell 72px │ Row 2 Cell 72px │ Row 2 Cell 72px │ Row 2 Cell 72px │ Row 2 Cell 72px   │
│ (Lead checkbox) │ (Text)          │ (Text)          │ (Text)          │ (Single badge)  │ (Action 3-dots)   │
│ width: FILL     │ width: FILL     │ width: FILL     │ width: FILL     │ width: FILL     │ width: FILL       │
├─────────────────┼─────────────────┼─────────────────┼─────────────────┼─────────────────┼───────────────────┤
│ Row 3 Cell 72px │ Row 3 Cell 72px │ Row 3 Cell 72px │ Row 3 Cell 72px │ Row 3 Cell 72px │ Row 3 Cell 72px   │
│ (Lead checkbox) │ (Text)          │ (Text)          │ (Text)          │ (Single badge)  │ (Action 3-dots)   │
│ width: FILL     │ width: FILL     │ width: FILL     │ width: FILL     │ width: FILL     │ width: FILL       │
└─────────────────┴─────────────────┴─────────────────┴─────────────────┴─────────────────┴───────────────────┘
```

### 1. Structural Auto-Layout Specification:
- **Table Body Container (`Content` / `Card Content`)**:
  - `layoutMode: 'HORIZONTAL'`
  - `itemSpacing: 0` (zero gap between column frames)
  - `padding: 0` (cells extend edge-to-edge)
  - `layoutAlign: 'STRETCH'` / `width: 'FILL'` (full bleed to card borders)
- **Column Container (`Column`)**:
  - `layoutMode: 'VERTICAL'`
  - `itemSpacing: 0` (zero gap between header cell and data cells)
  - `padding: 0`
  - Sizing: Either fixed width (e.g. `w-[190px]`, `w-[122px]`, `w-[176px]`, `w-[109px]`) or `layoutGrow: 1` (`flex: 1 0 0`).
- **Cells Inside Each Column Frame**:
  - **Child 0 (Header)**: Linked instance of **`Table header gray`** (`bg-[#FAFAFA]`, height `44px`, `width: FILL` / `layoutAlign: 'STRETCH'`).
  - **Child 1..N (Body)**: Linked instances of **`Table cell / [Variant]`** (height `72px`, `width: FILL` / `layoutAlign: 'STRETCH'`).

### 2. Why Row-Based Assembly is Forbidden:
- ❌ **NEVER create horizontal Row frames** (`Row 1`, `Row 2`, `Row 3`...):
  - In a row-based layout, adding a new column requires opening every row frame individually and manually inserting and resizing a cell across all rows.
  - Reordering columns requires moving individual cells in every row frame.
  - Deleting or hiding a column requires touching every single row.
- ✅ **Column-First Benefits**:
  - **Instant Column Addition**: Duplicate or insert ONE `Column` vertical frame.
  - **Drag-and-Drop Reordering**: Drag a `Column` frame left or right in Figma; all cells for that column move together.
  - **One-Click Column Resizing**: Resizing the parent `Column` frame automatically resizes the header and all body cells because children are set to `width: FILL`.
  - **Direct Column Hider Synchronization**: Hiding or showing a column in Figma simply toggles the `visible` property of that single `Column` frame, matching the ERP Column Hider mechanism 1:1.

### 3. Column Width Guidelines:
- **Lead Identity Column**: `300px–340px` (or `flex: 1 0 0` / `width: FILL`), housing the checkbox, entity name, and code subtext.
- **Categorical & Scope Columns**: `160px–220px` (e.g. Organization Unit `190px`, Reports To `176px`).
- **Numeric & Monetary Columns**: `130px–160px` (e.g. Guarantee `137px`, Spend Band `140px`).
- **Codes & Pay Grades**: `110px–130px` (e.g. Pay Grade `122px`, Unit Code `110px`).
- **State & Status Badges**: `120px–140px` (e.g. State `127px`, Status `130px`).
- **Actions Column**: `100px–110px` (`109px` in canonical frame), centering the 3-dot kebab menu button (`Table cell / Action 3-dots`).

---

## 1. Atomic Data Columns (One Column = One Information)
- **Strict Atomicity**: Every table column MUST represent a single, specific data field or attribute.
- **NEVER merge different or unrelated data attributes into one cell**:
  - ❌ **Forbidden**: A "Demographics" column combining Gender, Blood Group, and Marital Status.
  - ❌ **Forbidden**: A "Nationality & Status" column combining Nationality Type and Country Code.
  - ❌ **Forbidden**: A "Place of Birth" column combining Place of Birth and Date of Birth (DOB).
  - ✅ **Mandatory**: Each attribute has its own independent column (`Gender`, `Blood Group`, `Marital Status`, `Nationality Type`, `Country`, `Date of Birth`, `Place of Birth`).
- **Exception for Multi-Value Collections**:
  - A single cell may contain multiple items **if and only if** that specific field itself is a collection/list of items of the exact same data type (e.g., an array of multiple phone numbers, role pills, or assigned skills).

---

## 2. Minimalist Default View & Column Hider Standard
- **Clean Initial Table**:
  - Do not overwhelm the user with 10+ columns simultaneously.
  - Tables MUST default to 4–6 essential columns required for immediate identification and daily operations (e.g., `Identity`, `Gender`/`Type`, `Primary Identifier/Contact`, `State`, `Actions`).
- **Column Hider Integration & Exact Figma Icon**:
  - All non-essential, secondary, or detailed columns MUST still be configured in the column definitions with `visible: false` by default.
  - Users can enable or disable any column using the built-in Column Hider dropdown menu.
  - **Figma Column Icon (`<IconColumnSolid :size="16" />`)**: The column hide/show trigger button MUST use the exact 3-column solid SVG icon from Figma (`6095:96606` / `column-solid`), never generic Lucide `<Columns />`.
  - **Product Checkbox Component**: The column hide/show checklist (as well as all table row and select-all checkboxes) MUST use the authoritative product checkbox component (`<FormCheckbox />`) from QMT (`3345:24771` / `FormCheckbox.vue`). Never use raw `<input type="checkbox">`.
  - **Integrated Selection Column**: Do not add a separate checkbox-only column. Combine the select-all checkbox and identity header label in the first header cell, and use the `Lead checkbox` cell variant for each identity row. Keep that identity column visible when it contains row-selection controls.

---

## 3. Mandatory Component Architecture: `<AppDataTable />`
- Always use `<AppDataTable />` (`frontend/src/components/common/tables/AppDataTable.vue`) or `<BaseTable />` (`frontend/src/components/common/tables/BaseTable.vue`).
- Define the column configuration using `ColumnDef[]`:

```typescript
import AppDataTable from '../../components/AppDataTable.vue';
import { type ColumnDef } from '../../components/BaseTable.vue';

const tableColumns = ref<ColumnDef[]>([
  // Essential columns visible by default
  { key: 'party_identity', label: 'Party Identity', visible: true },
  { key: 'gender', label: 'Gender', visible: true },
  { key: 'phone', label: 'Phone', visible: true },
  { key: 'fayda_id', label: 'Fayda ID', visible: true },
  { key: 'state', label: 'State', visible: true },

  // Secondary columns hidden by default, accessible in Column Hider menu
  { key: 'email', label: 'Email', visible: false },
  { key: 'marital_status', label: 'Marital Status', visible: false },
  { key: 'blood_group', label: 'Blood Group', visible: false },
  { key: 'nationality_type', label: 'Nationality Type', visible: false },
  { key: 'country', label: 'Country', visible: false },
  { key: 'birth_date', label: 'Date of Birth', visible: false },
  { key: 'birth_place', label: 'Place of Birth', visible: false },
  { key: 'residence', label: 'Primary Residence', visible: false },
]);

const handleToggleColumn = (key: string) => {
  const col = tableColumns.value.find(c => c.key === key);
  if (col) {
    col.visible = col.visible === false ? true : false;
  }
};

const isColVisible = (key: string) => {
  const col = tableColumns.value.find(c => c.key === key);
  return col ? col.visible !== false : true;
};
```

---

## 4. Template Integration Pattern
```vue
<AppDataTable
  v-model:searchQuery="searchQuery"
  :showFilter="true"
  :filterCount="activeFilterCount"
  :showColumns="true"
  :columns="tableColumns"
  @toggleColumn="handleToggleColumn"
  :showFullscreen="true"
  :totalEntries="filteredItems.length"
  v-model:currentPage="currentPage"
  v-model:perPage="perPage"
  :showPagination="true"
>
  <template #filter-panel>
    <!-- Filter fields in responsive grid -->
  </template>

  <table class="erp-table">
    <thead>
      <tr>
        <th v-if="isColVisible('party_identity')">
          <div class="th-name-content">
            <FormCheckbox
              :model-value="isAllSelected"
              :indeterminate="isPartiallySelected"
              size="md"
              @update:model-value="toggleSelectAll"
            >
              <span class="sr-only">Select all rows on this page</span>
            </FormCheckbox>
            <span>Party Identity</span>
          </div>
        </th>
        <th v-if="isColVisible('gender')">Gender</th>
        <!-- other atomic headers with v-if="isColVisible('...')" -->
        <th style="width: 80px; text-align: center;">Actions</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="item in paginatedItems" :key="item.id">
        <td v-if="isColVisible('party_identity')" class="td-name">
          <div class="name-cell-content">
            <FormCheckbox
              :model-value="selectedRowIds.includes(item.id)"
              size="md"
              @click.stop
              @update:model-value="() => toggleSelectRow(item.id)"
            >
              <span class="sr-only">Select {{ item.name }}</span>
            </FormCheckbox>
            <div class="name-cell-stack">
              <span class="table-name-primary">{{ item.name }}</span>
              <span class="table-code-subtext">{{ item.code }}</span>
            </div>
          </div>
        </td>
        <td v-if="isColVisible('gender')">...</td>
        <!-- other atomic cells with v-if="isColVisible('...')" -->
        <td class="action-cell">...</td>
      </tr>
    </tbody>
  </table>
</AppDataTable>
```

---

## 5. Entity Directory Page & Master-Detail Standard
- **No Outer Headers / Metrics on Directory Pages**:
  - Directory pages are composed directly as: `AppBreadcrumb` -> `<AppDataTable />`.
  - The entity title (`title="..."`) and rich multi-line description (`subtitle="..."`) sit inside the card header block.
  - The primary creation button (`+ Create [Entity]`) sits in the table toolbar's `#actions` slot.
  - Do not add unrequested KPI/Metric cards above standard directory tables. Operational/workflow directories are the documented exception and follow `status-metrics.instructions.md`; governance/reference directories do not show metrics.
- **Master-to-Detail Navigation & Strict Data Isolation**:
  - **Never use `<BaseTabs />`** as a top-level switcher between a Directory list table and a Detail profile view.
  - Directory table is always the root view.
  - Clicking a record row or selecting "View Details" from the action menu transitions to the detail view (`viewMode = 'detail'`).
  - **Zero Back Buttons (Strict Breadcrumb-Only Navigation)**: Detail views and sub-pages MUST navigate strictly via the clickable breadcrumb (`AppBreadcrumb`). **NEVER** create a "Back" button, back arrow, or `← Back to [Entities]` button.
  - **Strict Data Isolation**: Detail pages MUST be dedicated exclusively to the selected record. **NEVER** display other entities as selector tabs or pill bars inside a detail page.

---

## 6. Zero Standalone "Code" Column & Column Color Hierarchy Standard
- **No Standalone "Code" Column**:
  - `Code` MUST NEVER have its own standalone column in tables.
  - The first column MUST always be the **Name / identity** column. Put select-all and row-selection checkboxes inside that column; never add a separate checkbox-only column.
  - If the code is important enough to display, write the Name on top and Code at the bottom as sub-text:
    ```html
    <td class="col-name">
      <div class="name-cell-stack">
        <span class="table-name-primary">{{ item.name }}</span>
        <span class="table-code-subtext font-mono">{{ item.code }}</span>
      </div>
    </td>
    ```
  - If not that important, omit code entirely.
- **Column Text Color Hierarchy (Secondary for Name, Tertiary for Right Columns)**:
  - The first data column (the Name column) MUST be styled in the **Secondary Color** (`#404040` / `--alias-color-text-secondary`, font-weight `500` or `600`).
  - This establishes clear typographic scan hierarchy where the primary entity identity stands out, and all auxiliary column details recede harmoniously into clean tertiary tones.

---

## 7. Table Data Representation: Status, State, and Dual-Lookup Standard (Badges vs. Plain Text)
- **Status and State are Always Represented with Badges**:
  - In all sections and tables across the system, **Status** (`status_lookup_value_id`, approval status, lifecycle status) and **State** (`active` / `inactive`) MUST ALWAYS be represented with badges (`BaseBadge` / status pills).
- **Dual Representation for Schema Lookup Values**:
  - Schema lookup values (e.g. `mode_lookup_value_id`, `class_lookup_value_id`, `receipt_mode_lookup_value_id`, `unit_type_id`, `method_type_id`) have two valid representations:
    1. **Plain Tertiary Text** (`#737373` / `.tertiary-plain-text`): Clean typography for quiet, secondary, or high-density columns.
    2. **Badges** (`BaseBadge`): Visually anchored badges for high-impact operational distinctions.
- **Agent/Designer Decision Responsibility**:
  - It is for the agent/designer to carefully evaluate each table and decide whether a lookup value is best represented in text or in a badge:
    - **Avoid Badge Clutter**: We do not want too many badges across the table rows. An excess of badges across multiple columns creates visual noise, eye fatigue, and reduces table scanability.
    - **Prevent Hidden Information**: We do not want critical operational information to be obscured or overlooked by flattening everything into plain text. When a lookup represents a vital operational distinction or mode that users must quickly distinguish at a glance, a badge provides optimal hierarchy.
    - **Evaluation Rule**: Inspect the table as a whole. Consider total column count, existing badge density (since Status and State are already badged), and the business criticality of the lookup. If a lookup represents a key operational mode (e.g. `Centralized` vs `Decentralized` in Procurement Units), a badge is effective. If the table is wide or the lookup is secondary/taxonomic, use plain tertiary text.
- **No Inactive Gray for Active Lookups**:
  - `color="gray"` is **strictly reserved for Inactive / Dormant states** (`state === 'inactive'`).
  - **NEVER** use `gray` for active functional lookup values, policy modes, or options (such as `Permissive` in policy enforcement, secondary operational modes, etc.).
  - Using inactive gray for operational options makes active configurations appear dead, disabled, or dormant, and conflicts with the State column.
  - Active lookups that warrant a badge MUST use dedicated QMT Library semantic colors from Figma node `3345:21147`:
    - Policy Enforcement: `Mandatory` ➔ `indigo` (`#432DD7` / `#EEF2FF`), `Permissive` ➔ `blue` (`#0069A8` / `#F0F9FF`).
    - Governance Status: `acceptForAll` ➔ `success`, `acceptForThis` ➔ `primary`, `pending` ➔ `warning`, `reject` ➔ `error`.
    - Custom classifications: `purple` (`#8200DB` / `#FAF5FF`), `orange` (`#CA3500` / `#FFF7ED`).
- **Strict Anti-Badge Rule for Non-Lookup Raw Data**:
  - Raw numbers, scalar attributes, counts, and dates MUST NEVER be wrapped in badges:
    - ❌ **Forbidden**: Wrapping unit or item counts (`16 Units`, `8 Items`) in badge pills.
    - ❌ **Forbidden**: Wrapping simple boolean flags (`Yes`, `No`, `Visible`, `Hidden`) in badges.
    - ❌ **Forbidden**: Wrapping dates or timestamps in badge pills.
    - ✅ **Mandatory**: Render raw scalar data as clean, readable plain text.

---

## 8. Zero Extraneous Decorative Icons in Table Cells
- **No Decorative Icons**: Table data cells MUST NOT contain decorative or redundant icons:
  - ❌ **Forbidden**: Placing `<Building2 />` before an owning entity name.
  - ❌ **Forbidden**: Placing `<Layers />` before a unit count.
  - ❌ **Forbidden**: Placing `<FolderTree />` before a unit type.
  - ❌ **Forbidden**: Placing `<Calendar />` or `<ArrowRight />` inside effective timeline date cells.
- **Icons Permitted Only for Functional Actions**:
  - Icons are allowed in tables ONLY when strictly functional (e.g., sort indicators in headers, 3-dots action menu dropdown buttons, row selection checkboxes, or expandable row chevrons).

---

## 9. Cross-Entity Reference Standard (Zero Foreign Avatars in Middle Columns)
- **Middle Columns Must Never Contain Avatars**:
  - When a table row references an external or linked entity (e.g. `Current Manager` / `Unit Head`, `Owning Company`, `Supervisor`, `Approver`):
    - ❌ **Forbidden**: Rendering profile avatars, thumbnails, employee IDs (`EMP-00142`), or compound profile identity cards inside middle columns of a table.
    - Doing so severely degrades UX: it disrupts visual scanning across rows, creates jarring visual noise, and unnecessarily inflates row heights.
    - Avatars belong **exclusively** on the far-left primary identity column of that entity's *own* primary directory table (e.g., `EmployeesView.vue`).
    - ✅ **Mandatory**: Render ONLY the clean plain text name of the person or entity (e.g. `Dawit Tadesse`, `Raleh Girma`, `Solomon Mengistu`) in the tertiary color (`#737373`).
    - The user can click into the record's detail view to inspect full profile photos, IDs, titles, and appointment history.

---

## 10. Strict Separation of "State" vs "Status" & Absolute Prohibition of Active/Inactive on Status Columns
- **"Active" and "Inactive" Belong Exclusively to "State"**:
  - The words **`Active`** and **`Inactive`** are strictly and exclusively reserved for the **State** column (`state`), which represents the mechanical system record lifecycle (active vs soft-deleted/dormant).
- **Zero "Active" / "Inactive" on Status Columns**:
  - A **Status** column (`status_lookup_value_id`, `employment_status_lookup_value_id`, `approval_status`, etc.) MUST NEVER display "Active" or "Inactive" badges.
- **Translating Schema Status Lookups**:
  - When the underlying database schema defines an enum or lookup value named `active` for an entity's status column:
    - ❌ **Forbidden**: Rendering an `Active` badge in the Status column (causes confusing collision with the State column).
    - ✅ **Mandatory**: The UI must synthesize an appropriate business domain term:
      - **Employees (`EMPLOYMENT_STATUS`)**: `active` ➔ **`In Service`** (e.g. `In Service`, `Probation`, `Suspended`, `On Leave`, `Separated`).
      - **Governance Catalogues (`status_lookup_value_id`)**: `acceptForAll` ➔ **`Accept for All`**, `acceptForThis` ➔ **`Accept for This`**, `pending` ➔ **`Pending Approval`**.
      - **Versioned Blueprints (`structure_state_lookup_value_id`)**: `active` ➔ **`Current / In Effect`**, `draft` ➔ **`Draft`**, `superseded` ➔ **`Superseded`**.

---

## 11. Mandatory 3-Dot Actions Column Standard (MoreVertical / Zero Loose Inline Action Buttons)
- **Strict Prohibition of Loose Inline Buttons**:
  - The Actions column in tables MUST NEVER render loose, bare, or inline action buttons side-by-side in the table cell (e.g. `Eye`, `Edit2`, and `Trash2` sitting bare next to each other).
  - Inline action buttons create visual clutter, break row rhythm, cause unpredictable column widths, and violate QMT design system standards.
- **Mandatory 3-Dot Kebab Menu (`MoreVertical`)**:
  - The Actions cell MUST ALWAYS contain a single 3-dot kebab menu button (`.btn-action-dots` with `<MoreVertical :size="15" />`).
- **Standardized Action Popover Menu (`.action-menu-popup`)**:
  - Clicking the 3-dot trigger button toggles a floating menu containing contextual actions for that record:
    1. **Inspect / View Details**: `<Eye :size="14" />` with `Inspect [Noun]` or `View Details`.
    2. **Edit Record**: `<Edit2 :size="14" />` with `Edit [Noun]`.
    3. **Lifecycle State Toggle**: `<Check :size="14" />` with `Activate [Noun]` or `Deactivate [Noun]`.
    4. **Divider**: `<div class="menu-divider"></div>` separating non-destructive from destructive operations.
    5. **Delete Record**: `<Trash2 :size="14" />` with danger styling (`.menu-item.danger` with `#E7000B`).
- **Standard Implementation Pattern (Vue)**:
  ```html
  <td v-if="isColVisible('actions')" class="col-actions">
    <div class="action-dropdown-wrapper">
      <button
        type="button"
        class="btn-action-dots"
        title="More actions"
        @click="toggleActionMenu(row.id, $event)"
      >
        <MoreVertical :size="15" />
      </button>

      <div
        v-if="activeActionMenuId === row.id"
        class="action-menu-popup"
        @click.stop
      >
        <button type="button" class="menu-item" @click="() => { closeActionMenu(); openInspectDrawer(row); }">
          <Eye :size="14" />
          <span>Inspect Details</span>
        </button>
        <button type="button" class="menu-item" @click="() => { closeActionMenu(); openEditModal(row); }">
          <Edit2 :size="14" />
          <span>Edit Record</span>
        </button>
        <button type="button" class="menu-item" @click="() => { closeActionMenu(); handleToggleState(row); }">
          <Check :size="14" />
          <span>{{ row.state === 'active' ? 'Deactivate' : 'Activate' }}</span>
        </button>
        <div class="menu-divider"></div>
        <button type="button" class="menu-item danger" @click="() => { closeActionMenu(); handleDelete(row); }">
          <Trash2 :size="14" />
          <span>Delete</span>
        </button>
      </div>
    </div>
  </td>
  ```
- **Outside-Click & Cleanup**:
  - Register a document/window click handler to automatically close the action popover when the user clicks elsewhere.
  - Always clean up the event listener in `onUnmounted`.

---

## 12. One-Line Rows, Sideways Scroll
- **Never squeeze, never grow taller:** every table keeps its rows on one line. When the columns need more room than the card has, the table scrolls sideways.
  - This is the default in `style.css` for all our table classes; do not set `white-space` or cell widths per page to work around it.
  - `AppDataTable` already scrolls. A table placed directly in a card, collapsible or popup sits inside `<div class="table-scroll-x">`.
  - Text wider than 360px ends in an ellipsis and shows in full on hover (`utils/cellTitles.ts`, automatic).
  - Expanded rows and empty messages (`colspan`) may use more lines. Printed sheets wrap as before.
- **Compact & High-Signal Column Architectures**:
  - Maintain 5 to 8 high-signal scanning columns by default. Non-essential, detailed, or secondary columns should be toggleable via the Column Hider (`visible: false` by default).
  - Never dump every database column into the default directory table view, which forces table containers to overflow and scroll.

---

## 13. Mandatory Action Column Header Label
- **Explicit Column Title**:
  - The Actions column header MUST ALWAYS display an explicit column title (`Action` or `Actions`), matching Figma specifications.
  - **NEVER** leave the Action column header empty (`label: ''` or empty `<th>`), which causes confusing blank gaps in the table header row.

---

## 14. Zero Focus Outline on Action Buttons (`MoreVertical` / `.btn-action-dots`)
- **No Browser Focus Halos**:
  - Clicking the 3-dot kebab action menu button must NEVER display a browser focus outline, halo ring, or black/blue focus border.
  - All `.btn-action-dots` styles MUST strictly specify:
    ```css
    .btn-action-dots,
    .btn-action-dots:focus,
    .btn-action-dots:focus-visible,
    .btn-action-dots:active {
      outline: none !important;
      box-shadow: none !important;
      -webkit-tap-highlight-color: transparent !important;
    }
    ```

## Table and card views of one list

Both views are one list, drawn two ways. Switching changes only the body.

Other switches between layouts of the same records (such as tree and list on Org Structures) use the same icon-only primary `BaseTabs`, with a tooltip on each.

- Use `AppDataTable` with `v-model:view`, `viewStorageKey="view:<page>"` and a `#cards` slot.
- Title, description and the view tabs sit on top; `Create [Noun]` sits at the end of the toolbar (`#actions`); KPI cards, where the page has them, sit above the list card.
- Search, filter, sort, `activeFilters` chips (closable `BaseBadge`), pagination, selection and the floating bulk bar work in both views; cards render the paginated records.
- `Columns` is offered in table view only. The view switch is the primary `BaseTabs` (`type="rounded"`) showing icons only (names as tooltip and screen-reader label), never a custom control.
- On phones the component forces cards and hides the switch.
- A later board or calendar view is added as another tab, not as a second toolbar.
- **Card surface:** add `list-card` to each card. `BaseTable` gives it the surface, 14px radius, hover (brand-subtle border and soft shadow) and selected border. Page styles cover layout only. Use `cursor: pointer` only when the card opens something.

## Alerts and tables

**Alerts on main list pages sit above the table:** on a top-level page built on our standard table (`AppDataTable`), an alert or warning banner is its own part on top of the table, passed through its `#alert` slot, never inside the table card, toolbar or card view. Content inside create and detail pages keeps its alerts where they are, including in its section cards.

- Actions on the alert go in `BaseAlert` `#button`.
- Keep the empty-table rule: total and weight alerts stay hidden until rows exist.

## Main lists whose records have a parent

- When records in one list have parents in that same list, show a tree table: children indented 22px under a parent that opens and closes, all open at first, no branch lines and no `Parent` column. Reference: `PerformancePeriodsView.vue`.
- A child found by search or a filter keeps its parent above it in tertiary text; `Select all` skips that parent.
- Pages count parents, so a family is never split over two pages. Rows are numbered `1`, `1.1`, `1.2`.

## Progress in tables

- Read-only progress uses the shared `ProgressBar`, and its label says what it measures (`Time Passed`), never a bare `Progress`.

- A result's achievement is a plain percentage (`97%`, `formatAchievement`) in the Measure Results list, where a bar crowds the row. The scorecard's Progress tab keeps the `ProgressBar`, which fills up to 100% while its number shows the real value (`120%`).

## Lists that hold work to do

- A main list with work waiting uses its four metric cards as the quick views (`All Results`, `To Enter`, `To Sign Off`, `Returned`): a click shows that card's rows in the table, the open card is marked with `selected`, and a second click goes back to all. Never add tabs that repeat the cards. The count on a card equals the rows it opens. Each view but `All Results` has a visible button on every row, in the same `Actions` column as the 3-dot menu, never a second action column, and the sign-off view names who it is waiting for. Reference: `MeasureActualsView.vue`.

**Useful row menus:** A directory table's row menu also offers the record's usual next actions (`Add Objective`, `Add Measure`, `Share Measure`, `Add Member`), each opening the right tab with the new row or popup ready. Show an action only when the record's status allows it. Reference: `ScorecardsView.vue`. `Share Measure` follows the same split everywhere (menu, button, row `Edit`): a draft or returned scorecard opens its edit page on the Measures tab with Shared With expanded and a row ready; one already in effect opens its own page.

## Checkbox, number and lead cells

**Checkbox, number and lead cells:** their geometry lives once in `frontend/src/style.css` (the "Table checkbox, number and lead-name cells" block), not in each page. A lead cell (checkbox, then name and code) starts at the same left edge in its header and body.

**Things that print show their look:** a record that is a printed layout (form template, letter template) is listed as cards with a small drawing of the real sheet, opens on its own page (`FormTemplateDetail.vue`: sheet left, details right, columns below; never a side drawer), and its create form redraws the sheet on every change. Draw it once in one component (`FormSheet.vue`) and reuse it for the card, the page, the form and `PrintPreviewDrawer`. Say that example values are examples; paper prints with empty rows. Its create form is a full-screen bottom drawer over the list (Figma `7528:132772`): inputs left, live sheet right, `Split View` / `Editor` / `Preview` tabs in the header, `Close` left and `Save` right in the footer. A wide table shows only its main columns in Split View and all of them in Editor. It opens in Split View from 768px (tablets, one input per row) and in Editor only on phones; the Editor form is at most 1100px wide. The view follows the screen size until the user picks a view. Reference: `FormTemplateCreate.vue`.

- **Date range columns** take `th-dates` on the header (220px, shared in `style.css`); in `DynamicSubTable` set `minWidth: '220px'`.

**Work boards:** a list of work people follow by status (Action Plans) offers a board as its card view: one bordered column per status, on the primary background (`#FAFAFA`) while its cards are plain white and on white in Colorful mode, titled in plain text (no badge, no status icon) with its count, and cards with name, objective, result and due date only (the scorecard is in the popup and the table; the popup, and a `Done` card, also says `38% of target met` under the result; a card still going does not, because a percentage there reads as its status; the real figure above 100% and nothing without a target). A card waiting for a result comes first in its column and has a clickable `Report Due` badge right after its name (the name is cut with `…` before the badge; the badge opens the result popup, so there is no border or extra button); a Done card whose results are all locked has a small grey `Lock` icon in its top right corner, with who locked them and when in its tooltip, and it stays: when dragged it gives way only a little and springs back, and the column it is held over gets a red outline and a tooltip with the reason; the column title does not repeat it, and only a folded column shows a small flag. A card other people, units or committees have a role on ends in a white strip with up to three photos, a `+N` circle and the text `Linked Roles` (no names) that opens the shared roles menu (`AvatarGroup` with `showRosterMenu` and `#label`); it never grows the card, and cards without other roles have no strip. The page shows only the logged-in employee's own work (what they own or do) and work they support or are accountable for (a short `Support` or `Accountable` badge above the name, never beside the owner; the owner's photo and name in their own ruled-off section at the bottom, no result entry, and a `You Are Supporting` or `You Are Accountable` note first in the popup saying who does the work and what the user's part is; missing evidence reads `Waiting for Evidence` with the owner's name and no button there, and `Evidence Needed` with `Attach Document` only for the person doing the work; `My Role` in the filter panel narrows it; the top section has three parts, with no side panel. **Top:** title, description and the view switch at the far right, as on every list (no list of due work, which the cards already flag, and no bell of its own: the bell in the top bar is the only one). **Middle, its own ruled-off section (`#below-title`):** the dates between two circular arrow buttons, as on the calendar page (`‹ Dec 28, 2026 → Jan 3, 2027 ›`) at the left, and `All`, `Day`, `Week` (open by default) and `Month` in the centre. **Bottom:** the normal toolbar with the search field, `Filter`, the table tools, the colour button and `Create`. An active filter shows only its number on `Filter`: no removable badges under the row. All four share one date, so changing the view keeps it; the arrows step by the chosen unit; away from now a `Today` button comes back; `All` has no arrows. Other days show only their own work. On a phone the tabs come first with the dates below them, and below 360px of page width `Create Activity` is a plus icon with its name as label. The dates narrow the board to what is due, late work included, and on a phone a day, week or month becomes one list grouped by day with the status on each card; work finished in those days stays visible, and creating something due later switches to `All`; so it has no people picker or owner filter; it is laid out as its own page, not as a table with cards: the normal top section of `AppDataTable` (`cards-on-page`): never a hand-made toolbar, so search, `Filter` and its panel, `Columns` and `Create` look the same as everywhere; then the columns directly on the page. No sort, metric cards or white box around the columns. **Switching views never moves the top:** card and table view share the same top section, in the same place and with controls of one height, and keep the search and filters; only the content below changes, with a short fade. `Sort`, `Columns` and full screen show in the table only, and extra filters go last. **Layouts may be unique, parts may not:** a page for doing work (board, calendar) gets the layout and tools its job needs, built from the shared colours, text, buttons, inputs and popups; record lists keep the standard table. The table view adds small filter buttons (`2 reports due`, `1 late`), hidden at zero. A manager sees someone's full plan on that scorecard's Action Plan tab. Final statuses that are rare (`Dropped`, `Carried Over`) get a column only when they hold something. The board is at most as tall as the space left on the screen (`useAvailableHeight`): cards scroll inside their column under a fixed title, and the page does not scroll. Each column is only as tall as its own cards, never stretched to the tallest one; an empty one is 160px, and a card can also be dropped in the space below a short column. While a card is held over a column that takes it, the column grows smoothly by an empty dashed place as tall as that card, opened where the card is held (top, between two cards or end), which also replaces `Nothing here`, and shrinks back when the card leaves. The card stays where it was put, also when moved within its own column; choosing a sort puts all cards back in that order. It folds with a button beside its count into a 44px strip as tall as it was open, with the name running down it; the whole strip opens it again, still takes a dropped card, and the choice is remembered. On phones one column shows at a time (86% wide, the next one showing at the edge), a swipe stops at each column, nothing folds, the top section is the table's own phone toolbar. With a finger, press and hold lifts a card (`useTouchDrag`) and the board scrolls along at its edges. A dragged card stays solid and swings against the movement (`useDragCard`), and its place shows a dashed outline. Cards are dragged to another column to change status, with the same rules as the status popup: cards move freely forwards and back, also out of Done (a column that cannot take the card dims), a status that needs a reason opens the popup for it, and rare columns appear while a card that can go there is dragged. The popup keeps `Change Status` for keyboard and touch. **A card opens in a popup, not a page:** clicking a card (or its table row) opens a large popup (`ActivityModal` on `BaseModal size="xl"`) over the board. The status badge sits beside the name in its header, and clicking it changes the status. The body is one vertical view, never two columns: figures, a collapsible `Details`, the targets table, steps, evidence, collapsible `Roles` and `Scoring`, then the log. All actions, including `Change Status`, live in the 3-dot menu in the popup's header, so cards have no menu. Marking work with a target `Done` (by drag, badge or menu) first asks for its result: `Save` or `Skip` finishes it, closing the popup leaves the status as it was. `Edit` opens the full form as a normal page on the activity's own list page; from another page (a scorecard) it opens in a bottom drawer that returns to the popup and asks before losing changes. The activity has no page of its own: every page that lists activities opens the same popup (`ActivityPopups`), and an old link opens it over the list. Names that lead elsewhere (its scorecard) are styled as links. **An activity's result is plain text, never a bar or stars:** `Result: 3 of 8` (`None yet, target 8` before the first report), because a bar reads as if it moved the status. In the popup, targets come first, one row each with target, result, achievement and a visible button (`Enter Result`, `Edit Result`, `Correct Result`); above three targets only the current one shows, with `Show All`; `Details` starts folded. A move that is blocked says why in a toast with a button to the place that fixes it (`Attach Evidence First` → `Attach Document`). A card dropped on a status that needs a reason opens a popup with the reason only (`Move to Delayed`, `chosen` in `openStatusModal`), never the list of statuses again. **Colorful cards:** badges keep their own colour on a tinted card, over a see-through layer of it (never white); one icon button as tall as `Filter`, right before `Create`, showing the current mode: an empty rectangle for plain, a palette with coloured dots for colorful (`toolbar-right` slot; off at first, remembered) gives cards the soft fill of their status badge, with `#404040` text; never free colours per card or person, and no gradients. The `Report Due` badge carries the same flag icon that a folded column shows, and both have a tooltip that says what is due. The `Support` and `Accountable` badges say on hover whose task it is and what the user does in it.
