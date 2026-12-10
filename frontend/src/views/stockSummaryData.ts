import { ref } from 'vue';

export type ValuationPeriod = 'daily' | 'weekly' | 'monthly' | 'quarterly';
export type LedgerPeriod = 'live' | 'today' | 'week' | 'month';
export type OperationType = 'stock_in' | 'stock_out' | 'transfer' | 'adjustment';
export type StockStatusKey = 'healthy' | 'low_stock' | 'critical' | 'out_of_stock' | 'overstocked';

export interface CategoryValuation {
  key: string;
  label: string;
  value: number; // Base monthly/current stock value in ETB
}

export interface WarehouseInventoryState {
  id: string;
  code: string;
  name: string;
  region: string;
  totalProducts: number;
  totalQuantity: number;
  lowStockProducts: number;
  trendPct: number;
  statusCounts: Record<StockStatusKey, number>;
  categories: CategoryValuation[];
}

export interface InventoryAlertItem {
  id: string;
  title: string;
  sub: string;
  warehouseId: string;
  categoryKey: string;
  severity: 'error' | 'warning' | 'info';
  actionType?: 'reorder' | 'reconcile' | 'review';
  actionLabel?: string;
  affectedCount: number;
  resolved: boolean;
  createdAt: number;
  resolvedAt?: number;
}

export interface StockOperationLine {
  sku: string;
  itemName: string;
  qtyDelta: number;
  uom: string;
  unitCost: number;
  lineValue: number;
}

export interface StockLedgerEntry {
  id: string;
  docNumber: string;
  operationType: OperationType;
  actor: string;
  actionText: string;
  warehouseId: string;
  warehouseName: string;
  categoryKey: string;
  categoryLabel: string;
  qtyDelta: number;
  valueDelta: number;
  timestampMs: number;
  isoDate: string;
  referenceDoc: string;
  notes: string;
  lines: StockOperationLine[];
  isNew?: boolean;
}

export const STATUS_META: Array<{ key: StockStatusKey; label: string; color: string }> = [
  { key: 'healthy', label: 'Healthy', color: '#00bc7d' },
  { key: 'low_stock', label: 'Low Stock', color: '#ffb900' },
  { key: 'critical', label: 'Critical', color: '#fb2c36' },
  { key: 'out_of_stock', label: 'Out of Stock', color: '#525252' },
  { key: 'overstocked', label: 'Overstocked', color: '#2b7fff' }
];

export const PERIOD_MULTIPLIERS: Record<ValuationPeriod, { label: string; factor: number; trendDelta: number }> = {
  daily: { label: 'Daily', factor: 0.96, trendDelta: 1.8 },
  weekly: { label: 'Weekly', factor: 0.985, trendDelta: 4.6 },
  monthly: { label: 'Monthly', factor: 1, trendDelta: 12.3 },
  quarterly: { label: 'Quarterly', factor: 1.07, trendDelta: 18.9 }
};

const now = Date.now();
const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

function toIsoDate(ms: number): string {
  const d = new Date(ms);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

export const warehousesStore = ref<WarehouseInventoryState[]>([
  {
    id: 'wh-addis',
    code: 'WH-ADD-01',
    name: 'Addis Central Hub',
    region: 'Addis Ababa',
    totalProducts: 3420,
    totalQuantity: 61420,
    lowStockProducts: 4,
    trendPct: 14.2,
    statusCounts: {
      healthy: 2610,
      low_stock: 410,
      critical: 175,
      out_of_stock: 115,
      overstocked: 110
    },
    categories: [
      { key: 'electronics', label: 'Electronics', value: 1480000 },
      { key: 'apparel', label: 'Apparel', value: 940000 },
      { key: 'hardware', label: 'Hardware', value: 495000 },
      { key: 'stationery', label: 'Stationery', value: 1890322 },
      { key: 'other', label: 'Other', value: 615000 }
    ]
  },
  {
    id: 'wh-bole',
    code: 'WH-BOL-02',
    name: 'Bole Distribution Center',
    region: 'Addis Ababa',
    totalProducts: 2210,
    totalQuantity: 38910,
    lowStockProducts: 3,
    trendPct: 11.4,
    statusCounts: {
      healthy: 1640,
      low_stock: 295,
      critical: 122,
      out_of_stock: 88,
      overstocked: 65
    },
    categories: [
      { key: 'electronics', label: 'Electronics', value: 910000 },
      { key: 'apparel', label: 'Apparel', value: 785000 },
      { key: 'hardware', label: 'Hardware', value: 265000 },
      { key: 'stationery', label: 'Stationery', value: 1140000 },
      { key: 'other', label: 'Other', value: 410000 }
    ]
  },
  {
    id: 'wh-hawassa',
    code: 'WH-HAW-03',
    name: 'Hawassa Branch Store',
    region: 'Sidama',
    totalProducts: 1580,
    totalQuantity: 24650,
    lowStockProducts: 2,
    trendPct: 9.8,
    statusCounts: {
      healthy: 1190,
      low_stock: 235,
      critical: 120,
      out_of_stock: 112,
      overstocked: 85
    },
    categories: [
      { key: 'electronics', label: 'Electronics', value: 520000 },
      { key: 'apparel', label: 'Apparel', value: 490000 },
      { key: 'hardware', label: 'Hardware', value: 185000 },
      { key: 'stationery', label: 'Stationery', value: 695000 },
      { key: 'other', label: 'Other', value: 290000 }
    ]
  },
  {
    id: 'wh-adama',
    code: 'WH-ADA-04',
    name: 'Adama Logistics Depot',
    region: 'Oromia',
    totalProducts: 1222,
    totalQuantity: 17600,
    lowStockProducts: 1,
    trendPct: 13.1,
    statusCounts: {
      healthy: 960,
      low_stock: 180,
      critical: 95,
      out_of_stock: 85,
      overstocked: 60
    },
    categories: [
      { key: 'electronics', label: 'Electronics', value: 385000 },
      { key: 'apparel', label: 'Apparel', value: 270000 },
      { key: 'hardware', label: 'Hardware', value: 125000 },
      { key: 'stationery', label: 'Stationery', value: 410358 },
      { key: 'other', label: 'Other', value: 200000 }
    ]
  }
]);

export const alertsStore = ref<InventoryAlertItem[]>([
  {
    id: 'ALT-001',
    title: '10 products below reorder level',
    sub: 'Across 4 Warehouses · Automatic restock threshold breached',
    warehouseId: 'all',
    categoryKey: 'stationery',
    severity: 'warning',
    actionType: 'reorder',
    actionLabel: 'Reorder',
    affectedCount: 10,
    resolved: false,
    createdAt: now - 18 * 60 * 1000
  },
  {
    id: 'ALT-002',
    title: '3 batches near expiration',
    sub: 'Within 14 days · Addis Central Hub (Lot #B-2026-441)',
    warehouseId: 'wh-addis',
    categoryKey: 'other',
    severity: 'error',
    actionType: 'review',
    actionLabel: 'Review',
    affectedCount: 3,
    resolved: false,
    createdAt: now - 2 * HOUR
  },
  {
    id: 'ALT-003',
    title: '4 unresolved stock discrepancies',
    sub: 'Stock Reconciliation - STR-0021 · Bole Distribution Center',
    warehouseId: 'wh-bole',
    categoryKey: 'hardware',
    severity: 'info',
    actionType: 'reconcile',
    actionLabel: 'Reconcile',
    affectedCount: 4,
    resolved: false,
    createdAt: now - 5 * HOUR
  },
  {
    id: 'ALT-004',
    title: '2 electronics SKUs out of stock',
    sub: 'Hawassa Branch Store · Barcode Scanners & Thermal Printers',
    warehouseId: 'wh-hawassa',
    categoryKey: 'electronics',
    severity: 'error',
    actionType: 'reorder',
    actionLabel: 'Reorder',
    affectedCount: 2,
    resolved: false,
    createdAt: now - 9 * HOUR
  }
]);

export const ledgerStore = ref<StockLedgerEntry[]>([
  {
    id: 'LED-1004',
    docNumber: 'DEL-2026-0842',
    operationType: 'stock_out',
    actor: 'You',
    actionText: 'posted Stock Out Document',
    warehouseId: 'wh-addis',
    warehouseName: 'Addis Central Hub',
    categoryKey: 'stationery',
    categoryLabel: 'Stationery',
    qtyDelta: -240,
    valueDelta: -48600,
    timestampMs: now - 14 * 60 * 1000,
    isoDate: toIsoDate(now - 14 * 60 * 1000),
    referenceDoc: 'REQ-2026-0318',
    notes: 'Branch stationery replenishment dispatch to Corporate Operations.',
    lines: [
      { sku: 'STN-A4-80G', itemName: 'A4 Copy Paper 80gsm (Box)', qtyDelta: -180, uom: 'Box', unitCost: 220, lineValue: -39600 },
      { sku: 'STN-TNR-85A', itemName: 'LaserJet Black Toner Cartridge', qtyDelta: -60, uom: 'Unit', unitCost: 150, lineValue: -9000 }
    ]
  },
  {
    id: 'LED-1003',
    docNumber: 'GRN-2026-0519',
    operationType: 'stock_in',
    actor: 'Abebe Mola',
    actionText: 'confirmed Goods Receipt Note',
    warehouseId: 'wh-bole',
    warehouseName: 'Bole Distribution Center',
    categoryKey: 'electronics',
    categoryLabel: 'Electronics',
    qtyDelta: 85,
    valueDelta: 212500,
    timestampMs: now - 3 * HOUR,
    isoDate: toIsoDate(now - 3 * HOUR),
    referenceDoc: 'PO-2026-0455',
    notes: 'Accepted after QC inspection at Bole receiving bay.',
    lines: [
      { sku: 'ELC-UPS-1500', itemName: 'APC Smart-UPS 1500VA', qtyDelta: 35, uom: 'Unit', unitCost: 4500, lineValue: 157500 },
      { sku: 'ELC-SW-24P', itemName: '24-Port Gigabit Managed Switch', qtyDelta: 50, uom: 'Unit', unitCost: 1100, lineValue: 55000 }
    ]
  },
  {
    id: 'LED-1002',
    docNumber: 'TRF-2026-0211',
    operationType: 'transfer',
    actor: 'Selamawit Bekele',
    actionText: 'completed Inter-Warehouse Transfer',
    warehouseId: 'wh-hawassa',
    warehouseName: 'Hawassa Branch Store',
    categoryKey: 'apparel',
    categoryLabel: 'Apparel',
    qtyDelta: 160,
    valueDelta: 64000,
    timestampMs: now - 2 * DAY,
    isoDate: toIsoDate(now - 2 * DAY),
    referenceDoc: 'STR-2026-0112',
    notes: 'Quarterly uniform stock balancing from Addis Central Hub.',
    lines: [
      { sku: 'APR-UNI-M', itemName: 'Staff Safety Vest (High-Vis)', qtyDelta: 160, uom: 'Pcs', unitCost: 400, lineValue: 64000 }
    ]
  },
  {
    id: 'LED-1001',
    docNumber: 'ADJ-2026-0094',
    operationType: 'adjustment',
    actor: 'Abebe Mola',
    actionText: 'posted Stock Cycle Count Adjustment',
    warehouseId: 'wh-adama',
    warehouseName: 'Adama Logistics Depot',
    categoryKey: 'hardware',
    categoryLabel: 'Hardware',
    qtyDelta: -18,
    valueDelta: -14400,
    timestampMs: now - 5 * DAY,
    isoDate: toIsoDate(now - 5 * DAY),
    referenceDoc: 'STR-0021',
    notes: 'Variance reconciled against physical bin count.',
    lines: [
      { sku: 'HDW-DRL-18V', itemName: 'Cordless Hammer Drill Kit', qtyDelta: -18, uom: 'Kit', unitCost: 800, lineValue: -14400 }
    ]
  }
]);

// Realistic templates for simulated real-time warehouse stream movements
let liveSeq = 843;

const LIVE_EVENT_TEMPLATES: Array<{
  operationType: OperationType;
  actor: string;
  actionText: string;
  prefix: string;
  categoryKey: string;
  categoryLabel: string;
  sku: string;
  itemName: string;
  uom: string;
  unitCost: number;
  minQty: number;
  maxQty: number;
  sign: 1 | -1;
  refPrefix: string;
  notes: string;
}> = [
  {
    operationType: 'stock_in',
    actor: 'Dawit Tadesse',
    actionText: 'received Goods Receipt Note',
    prefix: 'GRN-2026-',
    categoryKey: 'electronics',
    categoryLabel: 'Electronics',
    sku: 'ELC-LPT-14P',
    itemName: 'Enterprise Laptop 14" Pro',
    uom: 'Unit',
    unitCost: 18500,
    minQty: 4,
    maxQty: 14,
    sign: 1,
    refPrefix: 'PO-2026-',
    notes: 'Verified against Purchase Order and posted to Inventory Ledger.'
  },
  {
    operationType: 'stock_out',
    actor: 'Hanna Girma',
    actionText: 'dispatched Stock Out Document',
    prefix: 'DEL-2026-',
    categoryKey: 'stationery',
    categoryLabel: 'Stationery',
    sku: 'STN-BND-A4',
    itemName: 'Archive Lever Arch File (Pack)',
    uom: 'Pack',
    unitCost: 640,
    minQty: 40,
    maxQty: 140,
    sign: -1,
    refPrefix: 'REQ-2026-',
    notes: 'Issued to requesting department against approved material requisition.'
  },
  {
    operationType: 'stock_in',
    actor: 'Yonas Kebede',
    actionText: 'confirmed Supplier Restock Receipt',
    prefix: 'GRN-2026-',
    categoryKey: 'hardware',
    categoryLabel: 'Hardware',
    sku: 'HDW-CBL-CAT6',
    itemName: 'CAT6A Shielded Cable Roll (305m)',
    uom: 'Roll',
    unitCost: 3400,
    minQty: 12,
    maxQty: 36,
    sign: 1,
    refPrefix: 'PO-2026-',
    notes: 'Direct bin put-away completed with zero receipt variance.'
  },
  {
    operationType: 'transfer',
    actor: 'Mekdes Alemu',
    actionText: 'completed Branch Stock Transfer',
    prefix: 'TRF-2026-',
    categoryKey: 'apparel',
    categoryLabel: 'Apparel',
    sku: 'APR-BOOT-42',
    itemName: 'Steel-Toe Warehouse Safety Boots',
    uom: 'Pair',
    unitCost: 1950,
    minQty: 18,
    maxQty: 55,
    sign: 1,
    refPrefix: 'STR-2026-',
    notes: 'Stock rebalanced from central reserve to regional floor.'
  },
  {
    operationType: 'stock_out',
    actor: 'Bereket Tesfaye',
    actionText: 'issued Warehouse Delivery Note',
    prefix: 'DEL-2026-',
    categoryKey: 'other',
    categoryLabel: 'Other',
    sku: 'OTH-CLN-20L',
    itemName: 'Industrial Sanitizer Drum (20L)',
    uom: 'Drum',
    unitCost: 1450,
    minQty: 15,
    maxQty: 50,
    sign: -1,
    refPrefix: 'REQ-2026-',
    notes: 'Dispatched via FIFO batch rule (Lot #B-2026-441).'
  }
];

let templateCursor = 0;

/**
 * Simulates an authentic live StockOperation event across a warehouse,
 * atomically updating stock quantity, category valuation, health counts,
 * and prepending an immutable StockLedger record.
 */
export function emitLiveStockMovement(preferredWarehouseId?: string): StockLedgerEntry {
  const tpl = LIVE_EVENT_TEMPLATES[templateCursor % LIVE_EVENT_TEMPLATES.length];
  templateCursor++;

  const whPool = warehousesStore.value;
  const targetWh =
    preferredWarehouseId && preferredWarehouseId !== 'all'
      ? whPool.find((w) => w.id === preferredWarehouseId) || whPool[0]
      : whPool[templateCursor % whPool.length];

  const qtyAbs = Math.floor(tpl.minQty + Math.random() * (tpl.maxQty - tpl.minQty + 1));
  const qtyDelta = qtyAbs * tpl.sign;
  const valueDelta = qtyDelta * tpl.unitCost;

  // 1. Update warehouse stock quantity
  targetWh.totalQuantity = Math.max(0, targetWh.totalQuantity + qtyDelta);

  // 2. Update category valuation
  const cat = targetWh.categories.find((c) => c.key === tpl.categoryKey);
  if (cat) {
    cat.value = Math.max(25000, cat.value + valueDelta);
  }

  // 3. Subtle status health shift
  if (tpl.sign > 0) {
    if (targetWh.statusCounts.low_stock > 10) {
      targetWh.statusCounts.low_stock -= 2;
      targetWh.statusCounts.healthy += 2;
    }
    targetWh.trendPct = Number(Math.min(28.5, targetWh.trendPct + 0.1).toFixed(1));
  } else {
    if (targetWh.statusCounts.healthy > 50) {
      targetWh.statusCounts.healthy -= 1;
      targetWh.statusCounts.low_stock += 1;
    }
    targetWh.trendPct = Number(Math.max(1.2, targetWh.trendPct - 0.1).toFixed(1));
  }

  // 4. Prepend immutable StockLedger entry
  liveSeq += 1;
  const ts = Date.now();
  const entry: StockLedgerEntry = {
    id: `LED-${liveSeq}`,
    docNumber: `${tpl.prefix}${String(liveSeq).padStart(4, '0')}`,
    operationType: tpl.operationType,
    actor: tpl.actor,
    actionText: tpl.actionText,
    warehouseId: targetWh.id,
    warehouseName: targetWh.name,
    categoryKey: tpl.categoryKey,
    categoryLabel: tpl.categoryLabel,
    qtyDelta,
    valueDelta,
    timestampMs: ts,
    isoDate: toIsoDate(ts),
    referenceDoc: `${tpl.refPrefix}${String(liveSeq - 400).padStart(4, '0')}`,
    notes: tpl.notes,
    lines: [
      {
        sku: tpl.sku,
        itemName: tpl.itemName,
        qtyDelta,
        uom: tpl.uom,
        unitCost: tpl.unitCost,
        lineValue: valueDelta
      }
    ],
    isNew: true
  };

  // Clear previous isNew flags and prepend
  ledgerStore.value.forEach((item) => {
    item.isNew = false;
  });
  ledgerStore.value.unshift(entry);
  if (ledgerStore.value.length > 30) {
    ledgerStore.value.pop();
  }

  return entry;
}

/**
 * Resolves an inventory alert by simulating an immediate restock / reconciliation
 * operation and recording the resulting StockLedger entry.
 */
export function resolveInventoryAlert(alertId: string): StockLedgerEntry | null {
  const alert = alertsStore.value.find((a) => a.id === alertId);
  if (!alert || alert.resolved) return null;

  alert.resolved = true;
  alert.resolvedAt = Date.now();

  const targetWh =
    alert.warehouseId !== 'all'
      ? warehousesStore.value.find((w) => w.id === alert.warehouseId) || warehousesStore.value[0]
      : warehousesStore.value[0];

  const isReorder = alert.actionType === 'reorder';
  const qtyDelta = isReorder ? alert.affectedCount * 35 : alert.affectedCount * 6;
  const unitCost = isReorder ? 1250 : 850;
  const valueDelta = qtyDelta * unitCost;

  targetWh.totalQuantity += qtyDelta;
  if (isReorder && targetWh.lowStockProducts > 0) {
    targetWh.lowStockProducts = Math.max(0, targetWh.lowStockProducts - Math.min(2, targetWh.lowStockProducts));
    const recover = Math.min(alert.affectedCount * 4, targetWh.statusCounts.low_stock);
    targetWh.statusCounts.low_stock -= recover;
    targetWh.statusCounts.healthy += recover;
  }

  const cat = targetWh.categories.find((c) => c.key === alert.categoryKey);
  if (cat) {
    cat.value += valueDelta;
  }

  liveSeq += 1;
  const ts = Date.now();
  const entry: StockLedgerEntry = {
    id: `LED-${liveSeq}`,
    docNumber: isReorder
      ? `GRN-2026-${String(liveSeq).padStart(4, '0')}`
      : `ADJ-2026-${String(liveSeq).padStart(4, '0')}`,
    operationType: isReorder ? 'stock_in' : 'adjustment',
    actor: 'You',
    actionText: isReorder
      ? 'triggered Reorder Restock Receipt'
      : alert.actionType === 'reconcile'
        ? 'reconciled Stock Discrepancy Adjustment'
        : 'reviewed Expiring Batch Clearance',
    warehouseId: targetWh.id,
    warehouseName: targetWh.name,
    categoryKey: alert.categoryKey,
    categoryLabel: cat?.label || 'General',
    qtyDelta,
    valueDelta,
    timestampMs: ts,
    isoDate: toIsoDate(ts),
    referenceDoc: alert.id,
    notes: `Actioned directly from Stock Summary alert: "${alert.title}".`,
    lines: [
      {
        sku: isReorder ? 'RST-AUTO-01' : 'REC-ADJ-02',
        itemName: isReorder ? `Restock Replenishment (${alert.affectedCount} SKUs)` : alert.title,
        qtyDelta,
        uom: 'Unit',
        unitCost,
        lineValue: valueDelta
      }
    ],
    isNew: true
  };

  ledgerStore.value.forEach((item) => {
    item.isNew = false;
  });
  ledgerStore.value.unshift(entry);

  return entry;
}

