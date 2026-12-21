import { ref } from 'vue';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import {
  getRequisitionById,
  getRequisitionLineById,
  getOpenRequisitionLines,
  getLineOpenQuantity,
  getDepartmentLabel,
  type PurchaseRequisitionLineRecord,
  type PurchaseRequisitionRecord
} from './purchaseRequisitionData';

// ─── Lookup Enums (procurement-v4.sql #0.4 & #4) ─────────────────────────────
export type ConsolidationBasis =
  | 'by_category'
  | 'by_product'
  | 'by_supplier'
  | 'by_location'
  | 'by_period';
export type ConsolidationStatus = 'draft' | 'confirmed' | 'converted' | 'cancelled';

export interface DemandConsolidationRecord {
  id: number;
  uuid: string;
  code: string;
  name: string;
  window_from: string; // YYYY-MM-DD
  window_to: string; // YYYY-MM-DD
  notes: string;
  basis_lookup_value_id: ConsolidationBasis;
  procurement_unit_id: string;
  procurement_category_id: string | null;
  entity_id: string;
  currency_id: string;
  consolidation_status_lookup_value_id: ConsolidationStatus;
  converted_rfq_number: string | null;
  converted_po_number?: string | null;
  state: 'active' | 'inactive';
}

/**
 * Exact 1:1 schema representation of DemandConsolidationLine (procurement-v4.sql #4):
 * Only links demand_consolidation_id -> purchase_requisition_line_id with
 * consolidated_quantity, excluded_at, exclusion_reason, and state.
 * Item description, PR number, department, UOM, required date, and price are joined live.
 */
export interface DemandConsolidationLineRecord {
  id: number;
  uuid: string;
  demand_consolidation_id: number;
  purchase_requisition_line_id: number;
  consolidated_quantity: number;
  excluded_at: string | null;
  exclusion_reason: string;
  state: 'active' | 'inactive';
}

export interface ResolvedConsolidationLine {
  line: DemandConsolidationLineRecord;
  prLine: PurchaseRequisitionLineRecord | null;
  requisition: PurchaseRequisitionRecord | null;
  requisition_number: string;
  department_name: string;
  item_description: string;
  uom: string;
  required_date: string;
  unit_price_estimate: number;
  open_quantity: number;
  estimated_amount: number;
}

export const consolidationBasisOptions = [
  { value: 'by_product', label: 'By Product' },
  { value: 'by_category', label: 'By Category' },
  { value: 'by_supplier', label: 'By Suggested Supplier' },
  { value: 'by_location', label: 'By Delivery Location' },
  { value: 'by_period', label: 'By Required Period' }
];

export const consolidationStatusOptions = [
  { value: 'draft', label: 'Draft' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'converted', label: 'Converted' },
  { value: 'cancelled', label: 'Cancelled' }
];

export const getBasisLabel = (v: ConsolidationBasis) =>
  consolidationBasisOptions.find((o) => o.value === v)?.label ?? v;

export const getConsolidationStatusLabel = (v: ConsolidationStatus) =>
  consolidationStatusOptions.find((o) => o.value === v)?.label ?? v;

export const getConsolidationStatusColor = (v: ConsolidationStatus): BadgeColor => {
  switch (v) {
    case 'converted':
      return 'success';
    case 'confirmed':
      return 'primary';
    case 'draft':
      return 'indigo';
    case 'cancelled':
      return 'error';
    default:
      return 'gray';
  }
};

export const generateConsolidationCode = () => {
  const maxNum = demandConsolidationsStore.value.reduce((acc, item) => {
    const m = item.code.match(/(\d+)$/);
    return m ? Math.max(acc, Number(m[1])) : acc;
  }, 16);
  return `DC-2026-${maxNum + 1}`;
};

// ─── Seed Store Data (matching procurement-v4.sql #4 lines 1082-1086 & 1230-1235)
export const demandConsolidationsStore = ref<DemandConsolidationRecord[]>([
  {
    id: 700,
    uuid: 'dc-700',
    code: 'DC-2026-14',
    name: 'Aug Produce Pool',
    window_from: '2026-08-12',
    window_to: '2026-08-13',
    notes: 'Combined Stockyard, Pool Bar, and Le Spa grade-A produce demand for single RFQ.',
    basis_lookup_value_id: 'by_product',
    procurement_unit_id: 'BBD-02',
    procurement_category_id: 'CAT-FB',
    entity_id: 'ENT-SA',
    currency_id: 'ETB',
    consolidation_status_lookup_value_id: 'converted',
    converted_rfq_number: 'RFQ-2026-0114',
    state: 'active'
  },
  {
    id: 701,
    uuid: 'dc-701',
    code: 'DC-2026-15',
    name: 'Dec F&B Replenishment',
    window_from: '2026-12-03',
    window_to: '2026-12-05',
    notes: 'Draft worksheet gathering approved Week 48 F&B and Laundry lines prior to RFQ release.',
    basis_lookup_value_id: 'by_category',
    procurement_unit_id: 'BBD-02',
    procurement_category_id: null,
    entity_id: 'ENT-SA',
    currency_id: 'ETB',
    consolidation_status_lookup_value_id: 'draft',
    converted_rfq_number: null,
    state: 'active'
  },
  {
    id: 702,
    uuid: 'dc-702',
    code: 'DC-2026-16',
    name: 'Q3 Maintenance Batch',
    window_from: '2026-08-24',
    window_to: '2026-08-28',
    notes: 'Cancelled — lines re-routed to existing framework agreement.',
    basis_lookup_value_id: 'by_category',
    procurement_unit_id: 'CPU-01',
    procurement_category_id: 'CAT-SVC',
    entity_id: 'ENT-SE',
    currency_id: 'ETB',
    consolidation_status_lookup_value_id: 'cancelled',
    converted_rfq_number: null,
    state: 'inactive'
  }
]);

export const demandConsolidationLinesStore = ref<DemandConsolidationLineRecord[]>([
  {
    id: 1,
    uuid: 'dcl-1',
    demand_consolidation_id: 700,
    purchase_requisition_line_id: 105, // PR-4101 · Fresh Tomato (400 kg)
    consolidated_quantity: 400,
    excluded_at: null,
    exclusion_reason: '',
    state: 'active'
  },
  {
    id: 2,
    uuid: 'dcl-2',
    demand_consolidation_id: 700,
    purchase_requisition_line_id: 107, // PR-4104 · Fresh Tomato (60 kg)
    consolidated_quantity: 60,
    excluded_at: null,
    exclusion_reason: '',
    state: 'active'
  },
  {
    id: 3,
    uuid: 'dcl-3',
    demand_consolidation_id: 700,
    purchase_requisition_line_id: 108, // PR-4108 · Fresh Tomato (40 kg)
    consolidated_quantity: 40,
    excluded_at: null,
    exclusion_reason: '',
    state: 'active'
  },
  {
    id: 4,
    uuid: 'dcl-4',
    demand_consolidation_id: 701,
    purchase_requisition_line_id: 102, // PR-4142 · Laundry Detergent (100 can)
    consolidated_quantity: 100,
    excluded_at: null,
    exclusion_reason: '',
    state: 'active'
  },
  {
    id: 5,
    uuid: 'dcl-5',
    demand_consolidation_id: 701,
    purchase_requisition_line_id: 103, // PR-4143 · Fresh Tomato (450 kg)
    consolidated_quantity: 450,
    excluded_at: null,
    exclusion_reason: '',
    state: 'active'
  }
]);

// ─── Relational Joins & Constraints ──────────────────────────────────────────
export const resolveConsolidationLine = (
  line: DemandConsolidationLineRecord
): ResolvedConsolidationLine => {
  const prLine = getRequisitionLineById(line.purchase_requisition_line_id);
  const requisition = prLine ? getRequisitionById(prLine.purchase_requisition_id) : null;
  const unitPrice = prLine?.estimated_unit_price ?? 0;
  return {
    line,
    prLine,
    requisition,
    requisition_number: requisition?.requisition_number ?? `PRL-${line.purchase_requisition_line_id}`,
    department_name: getDepartmentLabel(requisition?.organization_unit_id ?? null),
    item_description: prLine?.description ?? 'Requisition Line',
    uom: prLine?.measurement_id ?? 'pcs',
    required_date: prLine?.required_date ?? requisition?.required_date ?? '',
    unit_price_estimate: unitPrice,
    open_quantity: prLine ? getLineOpenQuantity(prLine) : line.consolidated_quantity,
    estimated_amount: line.consolidated_quantity * unitPrice
  };
};

export const getConsolidationLines = (dcId: number) =>
  demandConsolidationLinesStore.value.filter((l) => l.demand_consolidation_id === dcId);

export const getResolvedConsolidationLines = (dcId: number) =>
  getConsolidationLines(dcId).map(resolveConsolidationLine);

export const getActiveConsolidationLineCount = (dcId: number) =>
  getConsolidationLines(dcId).filter((l) => !l.excluded_at).length;

export const getConsolidationEstimatedTotal = (dcId: number) =>
  getResolvedConsolidationLines(dcId)
    .filter((r) => !r.line.excluded_at)
    .reduce((sum, r) => sum + r.estimated_amount, 0);

/**
 * Enforces SQL constraint:
 * UNIQUE (purchase_requisition_line_id) WHERE excluded_at IS NULL
 * Returns open approved PurchaseRequisitionLine records available to add to a worksheet.
 */
export const getConsolidatableRequisitionLines = (excludeConsolidationId?: number | null) => {
  const lockedPrLineIds = new Set(
    demandConsolidationLinesStore.value
      .filter((dcl) => {
        if (dcl.excluded_at !== null) return false;
        if (excludeConsolidationId && dcl.demand_consolidation_id === excludeConsolidationId) {
          return false;
        }
        const ws = demandConsolidationsStore.value.find((w) => w.id === dcl.demand_consolidation_id);
        return ws ? ws.consolidation_status_lookup_value_id !== 'cancelled' : false;
      })
      .map((dcl) => dcl.purchase_requisition_line_id)
  );

  return getOpenRequisitionLines().filter((prLine) => !lockedPrLineIds.has(prLine.id));
};
