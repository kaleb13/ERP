# Dynamic Location Engine Schema (ERP-Level)

This schema replaces rigid warehouse/shelf/bin tables with a fully dynamic, hierarchical, and scalable location engine.

It supports

* Infinite hierarchy (Warehouse → Floor → Room → Shelf → Bin → Sub-bin → Transit → Cold Storage → Production → POS storage)
* Multi-tenant (`entity_id`)
* Dynamic properties (JSONB with validation)
* ERP-level flexibility (inspired by ERPNext & Odoo)

# 1. LocationType
  id
  uuid
  name                    -- Human name (Warehouse, Shelf, Bin, Cold Storage)
  code                    -- Unique code (warehouse, shelf, bin)
  category                -- physical | logical | virtual
  level                   -- Depth level (1=root)
  parent_id               -- Optional parent type (type hierarchy)
  is_stock_holder         -- TRUE = can hold stock
  entity_id               -- Tenant-specific override (nullable)
  status                  -- track status type registered in entity
  state                   -- active / inactive

### Examples

| id | name         | code         | category | is_stock_holder |
| -- | ------------ | ------------ | -------- | --------------- |
| 1  | Warehouse    | warehouse    | physical | false           |
| 2  | Shelf        | shelf        | physical | false           |
| 3  | Bin          | bin          | physical | true            |
| 4  | Cold Storage | cold_storage | physical | true            |
| 5  | Transit      | transit      | virtual  | true            |

# 2. LocationTypeProperty

id
location_type_id        -- FK → LocationType
key                     -- Property key (temperature, capacity)
label                   -- Display label
data_type               -- number | string | boolean | date |option
is_required             -- TRUE/FALSE
default_value           -- Default value (nullable)
validation_rule         -- Validation logic (e.g. > -30 AND < 10)
measurement_id          -- Measurement unit (°C, kg)
ui_component            -- UI type (input, select, toggle, date, ...)
state                   -- active / inactive

### Examples

| id | location_type | key         | type   | required | unit |
| -- | ------------- | ----------- | ------ | -------- | ---- |
| 1  | Cold Storage  | temperature | number | YES      | °C   |
| 2  | Cold Storage  | capacity    | number | YES      | kg   |
| 3  | Shelf         | max_weight  | number | NO       | kg   |
| 4  | Transit       | vehicle     | string | NO       | -    |

# 3. Location

id
uuid
name                    -- Location name (Main Warehouse, Shelf A, Bin A1)
code                    -- Unique internal code
entity_id               -- Tenant
admin_unit_id           -- Branch / shop
location_type_id        -- FK → LocationType
parent_id               -- Parent location (hierarchy)
is_stock_holder         -- TRUE = can hold stock
path                    -- Hierarchy path (/1/5/12/)
level                   -- Depth level (1=root)
is_group                -- TRUE = parent node, FALSE = leaf node
latitude                -- optional geo location
longitude               -- optional geo location
properties JSONB        -- Actual property values
state                   -- active / inactive

### Examples

| id | name           | parent    | type         | is_group |
| -- | -------------- | --------- | ------------ | -------- |
| 1  | Main Warehouse | NULL      | Warehouse    | TRUE     |
| 2  | Floor 1        | Warehouse | logical      | TRUE     |
| 3  | Shelf A        | Floor 1   | Shelf        | TRUE     |
| 4  | Bin A1         | Shelf A   | Bin          | FALSE    |
| 5  | Cold Room      | Warehouse | Cold Storage | FALSE    |

### Example (JSON Properties)

Cold Room
{
  "temperature": -5,
  "capacity": 2000
}

Transit
{
  "vehicle": "Truck-12",
  "driver": "Abel"
}

# 4. Outlet

id
name                    -- Outlet name (POS location)
entity_id               -- Tenant
admin_unit_id           -- Branch
default_location_id    -- Default stock location
state                   -- active / inactive

### Examples

| id | name            | default_location |
| -- | --------------- | ---------------- |
| 1  | Bole POS        | Main Warehouse   |
| 2  | Restaurant POS  | Kitchen Store    |
| 3  | Supermarket POS | Floor 1 Bin      |

# 5. StockBalance

id
entity_id               -- Tenant
location_id             -- FK → Location
product_variant_id      -- Product reference
quantity                -- Available quantity
reserved_quantity       -- Reserved quantity
avg_cost                -- Average cost

### Examples

| id | location  | product   | qty |
| -- | --------- | --------- | --- |
| 1  | Bin A1    | Coca Cola | 100 |
| 2  | Cold Room | Meat      | 50  |
| 3  | Transit   | Bread     | 30  |

# 6. StockMovement

id
from_location_id        -- Source location
to_location_id          -- Destination location
movement_type           -- sale | purchase | transfer | adjustment
reference_type          -- POS / Invoice / Transfer
reference_id            -- Source document ID
quantity                -- Quantity moved

### Examples

| id | from        | to          | type       |
| -- | ----------- | ----------- | ---------- |
| 1  | Bin A1      | Customer    | sale       |
| 2  | Warehouse A | Warehouse B | transfer   |
| 3  | Bin A1      | Wastage     | adjustment |



When to set is_stock_holder = true
  Use it for
    Bin
    Cold storage unit
    Transit
    Wastage
    Production input/output
    POS warehouse (if simplified)

  When to set false
  Use it for
    Warehouse (group)
    Floor
    Shelf
    Logical grouping nodes