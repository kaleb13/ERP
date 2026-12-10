# QMT Figma — Canonical Templates & Column-First Table Specs

## 1. Authoritative Copy Templates (`05qJWp6THRmHsOuLX8oc5U` → Node `10178:21881`)

Call `get_metadata` on `10178:21881` first, locate the exact template frame ID, and duplicate it before editing:

| Use Case | Canonical Node / Frame Name | Notes |
| :--- | :--- | :--- |
| **Directory (No Metrics)** | `10178:30728` — `Page Without metrics card Example` | Governance/reference lists, `AppBreadcrumb` + `AppDataTable` (`1440px` shell). |
| **Directory (With Metrics)** | `10178:31133` — `Page With metrics card Example` | Operational lists with 4 KPI `MetricCard`s above `AppDataTable`. |
| **Tabular Create (1:N)** | `10178:31718` — `Tabular Create Page - To Copy` | Sticky top bar, master card, capsule tabs + `Dynamic Table` + Rich Text accordion. |
| **Workflow Detail** | `10178:33649` — `Workflow Detail Page - To Copy` | Archetype 1 split dossier + right `ApprovalWorkflowRail` (`7009:114669` / `9066:90379`). |
| **Single Approval Detail** | `10178:33832` — `Not Workflow Single Approval  Detail Page - To Copy` | Streamlined direct approval / inspection dossier. |
| **Table Filter Bar** | `10178:34537` — `Table Top Filter Section - To Copy` | `400×44` search, secondary `Filter` & `Sort` (`stroke-width: 2.5`), `<IconColumnSolid>` (`6095:96606`), Fullscreen, Primary CTA. |
| **Dynamic Sub-Table** | `10178:23032` — `Dynamic Table - To Copy` | `68px` combined `No.` + Checkbox lead col (`7009:114120`), 1+ pre-populated default rows, `+ Add Row` CTA. |
| **Dynamic Row Modal** | `10178:22759` — `Dynamic Tables Expanded Modal - To Copy` | `6095:96370`: 2-col white body (`Input field State=Disabled`, `FormCheckbox`, bottom `Textarea`), `74px` `#FAFAFA` footer (`Delete` left; `↓`, `↑`, `Duplicate Row`, `Insert Above`, `Insert Below` right). |
| **Quick Create Modal** | `10178:23168` — `Quick Create Modal - To Copy` | Lightweight `3–5` field modal with `Expand Full Form` left & `Save` right. |
| **Activity Log** | `10679:31692` — `Activity Section - To Copy` | `Activity Log` header (`20px` SemiBold), `Filter` + `3-dots`, `#404040` / `#737373` `5px` dots, inline hover action button. |
| **Comparison / Transition** | `10716:32900` & `10703:39712` | Left `#FFFFFF` Current card vs Right `#F1F7FE` / `#BDDBFA` / `#0B529C` Proposed card + `Alert - 2` banners. |
| **Column Presets** | `10178:34623` – `10178:34653` | Pre-styled vertical columns (e.g. `10178:34635` for `Table cell / Toggle`). |
| **Persistent Alert** | `10777:60848` — `Alert - 2` (`b6227631ee40dda6c8b58f547661af196fb8b7e2`) | `Type=Subtle\|Outline` × `Status=Default\|Info\|Success\|Warning\|Error`; match `Title badge` color to `Status`. |
| **Transient Toast** | `10178:13172` — `Toast` (`de28b1018b03ec565ae96165032a21798a02a15f`) | `Color=success\|error\|info\|warning\|default`, `Type=flat`, `Radius=md`. |
| **Confirm Modals** | `10178:13344` (`Delete`), `10178:13400` (`Deactivate`), `10178:13447` (`Activate`) | `Activate` CTA = brand blue `#0B529C` (`10178:13455` has stale copy — always fix text to match activation). |

---

## 2. Mandatory Column-First Table Assembly (Zero Horizontal Row Frames)

Authoritative Figma layout: `10015:10134` / `5520:79511` + QMT Cell Library `EVkNwnkJXcHROkdv2QqXoU` (`3345:71204`):
1. **Outer Table Container (`Content`)**: `layoutMode = 'HORIZONTAL'`, `itemSpacing = 0`, `padding = 0`, `width = FILL`.
2. **Each `Column` Frame**: `layoutMode = 'VERTICAL'`, `itemSpacing = 0`, `padding = 0`.
   - Widths: Lead col `300–340px` (or `FILL`), categorical `160–220px`, numeric/currency `130–160px`, codes/grades `110–130px`, status/state `120–140px`, actions `100–110px` (`109px`).
3. **Header Cell (Child 0)**: Linked **`Table header gray`** (`#FAFAFA`, border `#E5E5E5`, `height = 44px`, `width = FILL`). First column uses `Checkbox=True, Text=True`. Never use `Table header white`.
4. **Body Cells (Child 1..N)**: Linked **`Table cell / [Variant]`** (`height = 72px`, `width = FILL`):
   - `Lead checkbox` | `Single badge` | `Multiple badge` | `Text` (`#404040` primary id, `#737373` metadata) | `Currency` | `Toggle` (`10178:34635`) | `Progress bar` | `Trending positive/negative` | `Leader avatar` / `Avatar group` | `Action 3-dots` (`MoreVertical`, explicit header title `Action`/`Actions`).
5. **Footer**: Linked QMT **`Pagination`** (`8948:56247`, `68px` height, `40×40` page buttons).

---

## 3. Dynamic Table Vertical Cell Dividers (`DynamicSubTable`)

Editable Dynamic Tables (`10178:23032` / `6095:96580`) MUST show crisp **`1px` vertical dividers** between columns:
- Default QMT `Table header cell` and `Table cell` ship with only `strokeBottomWeight = 1` (`left = 0, right = 0`).
- On every column/cell **after Column 1**, apply **`strokeLeftWeight = 1`** bound to **`color/border/subtle`** (`#E5E5E5`).
- Bottom primary button strictly reads **`Add Row`** (`+ Add Row`). Always show **3–5 inline scanning columns** (rest in `10178:22759`) and **1 pre-populated default row minimum** (`0` empty initial tables). Left-align editable number cells.
