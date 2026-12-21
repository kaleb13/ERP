import { ref } from 'vue';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';

// ─── Lookup Enums (procurement-v4.sql #0.4 & #4) ─────────────────────────────
export type RequisitionType = 'planning_need' | 'purchase';
export type RequisitionSource =
  | 'manual'
  | 'reorder'
  | 'mrp_suggestion'
  | 'plan'
  | 'project'
  | 'contract_renewal'
  | 'portal';
export type RequisitionUrgency = 'normal' | 'urgent' | 'emergency';
export type ProcurementOrigin = 'local' | 'foreign';
export type RequisitionStatus =
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'returned'
  | 'on_hold'
  | 'approved'
  | 'partially_converted'
  | 'converted'
  | 'rejected'
  | 'cancelled'
  | 'closed';
export type RequisitionLineStatus =
  | 'pending'
  | 'on_hold'
  | 'approved'
  | 'rejected'
  | 'converted'
  | 'cancelled';

export interface PurchaseRequisitionRecord {
  id: number;
  uuid: string;
  requisition_number: string;
  title: string;
  justification: string;
  required_date: string; // YYYY-MM-DD
  estimated_total: number;
  approved_total: number;
  submitted_at: string | null;
  approved_at: string | null;
  cancelled_at: string | null;
  assigned_at: string | null;
  assignment_note: string;
  source_reference: string | null;
  notes: string;
  type_lookup_value_id: RequisitionType;
  source_lookup_value_id: RequisitionSource;
  urgency_lookup_value_id: RequisitionUrgency;
  origin_lookup_value_id: ProcurementOrigin;
  procurement_unit_id: string | null;
  procurement_category_id: string;
  purchase_method_id: string | null;
  demand_consolidation_id: number | null;
  split_from_requisition_id: number | null;
  entity_id: string;
  organization_unit_id: string | null;
  requester_employee_id: string | null;
  assigned_buyer_employee_id: string | null;
  service_owner_employee_id: string | null;
  fiscal_year_id: string;
  delivery_location_id: string | null;
  currency_id: string;
  budget_commitment_id: string | null;
  document_id: string;
  requisition_status_lookup_value_id: RequisitionStatus;
  state: 'active' | 'inactive';
}

export interface PurchaseRequisitionLineRecord {
  id: number;
  uuid: string;
  purchase_requisition_id: number;
  line_number: number;
  product_id: string | null;
  description: string;
  specification: string;
  requested_quantity: number;
  approved_quantity: number | null;
  converted_quantity: number;
  cancelled_quantity: number;
  estimated_unit_price: number;
  estimated_amount: number;
  conversion_factor: number;
  requested_stock_quantity: number;
  required_date: string | null;
  on_hand_at_request: number | null;
  on_order_at_request: number | null;
  budget_available_at_request: number | null;
  service_period_from: string | null;
  service_period_to: string | null;
  procurement_category_id: string;
  procurement_plan_version_line_id: string | null;
  split_from_line_id: number | null;
  rfq_line_id: string | null;
  measurement_id: string | null;
  stock_measurement_id: string | null;
  location_id: string | null;
  budget_line_id: string | null;
  cost_center_dimension_id: string | null;
  project_dimension_id: string | null;
  asset_category_id: string | null;
  custodian_employee_id: string | null;
  suggested_supplier_id: string | null;
  requisition_line_status_lookup_value_id: RequisitionLineStatus;
  state: 'active' | 'inactive';
}

export interface PurchaseRequisitionStatusLogRecord {
  id: number;
  uuid: string;
  purchase_requisition_id: number;
  from_status_lookup_value_id: RequisitionStatus | null;
  to_status_lookup_value_id: RequisitionStatus;
  changed_by: string | null;
  changed_by_name: string;
  changed_at: string; // YYYY-MM-DD HH:mm
  reason: string;
}

// ─── Option Catalogs ─────────────────────────────────────────────────────────
export const requisitionTypeOptions = [
  { value: 'purchase', label: 'Purchase Request' },
  { value: 'planning_need', label: 'Annual Planning Need' }
];

export const requisitionSourceOptions = [
  { value: 'manual', label: 'Manual Entry' },
  { value: 'reorder', label: 'Reorder Alert' },
  { value: 'mrp_suggestion', label: 'MRP Suggestion' },
  { value: 'plan', label: 'Procurement Plan' },
  { value: 'project', label: 'Project Demand' },
  { value: 'contract_renewal', label: 'Contract Renewal' },
  { value: 'portal', label: 'Internal Portal' }
];

export const requisitionUrgencyOptions = [
  { value: 'normal', label: 'Normal' },
  { value: 'urgent', label: 'Urgent' },
  { value: 'emergency', label: 'Emergency' }
];

export const originOptions = [
  { value: 'local', label: 'Local' },
  { value: 'foreign', label: 'Foreign' }
];

export const requisitionStatusOptions = [
  { value: 'draft', label: 'Draft' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'under_review', label: 'Under Review' },
  { value: 'returned', label: 'Returned' },
  { value: 'on_hold', label: 'On Hold' },
  { value: 'approved', label: 'Approved' },
  { value: 'partially_converted', label: 'Partially Converted' },
  { value: 'converted', label: 'Converted' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'closed', label: 'Closed' }
];

export const departmentOptions = [
  { value: 'ORG-FB', label: 'Food & Beverage Operations' },
  { value: 'ORG-KITCHEN', label: 'Stockyard Restaurant & Kitchen' },
  { value: 'ORG-BAR', label: 'Pool Bar & Lounge' },
  { value: 'ORG-SPA', label: 'Le Spa & Wellness' },
  { value: 'ORG-ENG', label: 'Engineering & Maintenance' },
  { value: 'ORG-HK', label: 'Housekeeping & Laundry' },
  { value: 'ORG-IT', label: 'IT & Digital Systems' }
];

export const entityOptions = [
  { value: 'ENT-SE', label: 'Sheraton Ethiopia' },
  { value: 'ENT-SA', label: 'Sheraton Addis Branch' },
  { value: 'ENT-SR', label: 'Stockyard Restaurant' },
  { value: 'ENT-LS', label: 'Le Spa' }
];

export const procurementUnitOptions = [
  { value: 'CPU-01', label: 'Central Procurement Unit' },
  { value: 'BBD-02', label: 'Branch Buying Desk' }
];

export const categoryOptions = [
  { value: 'CAT-FB', label: 'Fresh Produce & F&B Consumables' },
  { value: 'CAT-CAPEX', label: 'Commercial Kitchen & Laundry CapEx' },
  { value: 'CAT-CHEM', label: 'Housekeeping & Laundry Chemicals' },
  { value: 'CAT-LINEN', label: 'Guestroom Linen & Textiles' },
  { value: 'CAT-IT', label: 'IT Hardware & Licenses' },
  { value: 'CAT-SVC', label: 'Facility Maintenance Services' }
];

export const purchaseMethodOptions = [
  { value: 'DIRECT', label: 'Direct Purchase' },
  { value: 'RFQ', label: 'Request for Quotation (RFQ)' },
  { value: 'RESTRICTED_TENDER', label: 'Restricted Tender' },
  { value: 'OPEN_TENDER', label: 'Open National Tender' },
  { value: 'FRAMEWORK', label: 'Framework Call-Off' }
];

export const buyerOptions = [
  { value: 'EMP-88', label: 'Hanna Girma' },
  { value: 'EMP-92', label: 'Abebe Kassa' },
  { value: 'EMP-95', label: 'Selamawit Bekele' }
];

export interface EmployeeProfileMeta {
  value: string;
  label: string;
  role: string;
  avatar: string;
}

export const employeeProfiles: EmployeeProfileMeta[] = [
  {
    value: 'EMP-88',
    label: 'Hanna Girma',
    role: 'Senior Procurement Buyer',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=160&h=160&fit=crop&crop=faces'
  },
  {
    value: 'EMP-90',
    label: 'Yonas Alemu',
    role: 'Director of F&B',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=160&h=160&fit=crop&crop=faces'
  },
  {
    value: 'EMP-91',
    label: 'Meseret Tadesse',
    role: 'F&B Storekeeper',
    avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=160&h=160&fit=crop&crop=faces'
  },
  {
    value: 'EMP-92',
    label: 'Abebe Kassa',
    role: 'Category Buyer',
    avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=160&h=160&fit=crop&crop=faces'
  },
  {
    value: 'EMP-104',
    label: 'Dawit Tadesse',
    role: 'Chief Facility Engineer',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=160&h=160&fit=crop&crop=faces'
  },
  {
    value: 'EMP-108',
    label: 'Tigist Hailu',
    role: 'Executive Housekeeper',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=160&h=160&fit=crop&crop=faces'
  }
];

export const employeeOptions = employeeProfiles.map(({ value, label }) => ({ value, label }));

export interface ProductCatalogEntry {
  value: string;
  label: string;
  description: string;
  category_id: string;
  uom: string;
  unit_price: number;
}

export const productCatalog: ProductCatalogEntry[] = [
  {
    value: 'PRD-TOMA',
    label: 'Fresh Tomato, Grade A (PRD-TOMA)',
    description: 'Fresh Tomato',
    category_id: 'CAT-FB',
    uom: 'kg',
    unit_price: 45
  },
  {
    value: 'PRD-HERB',
    label: 'Assorted Fresh Culinary Herbs (PRD-HERB)',
    description: 'Culinary Herbs',
    category_id: 'CAT-FB',
    uom: 'kg',
    unit_price: 150
  },
  {
    value: 'PRD-LD20',
    label: 'Industrial Laundry Detergent, 20 L Can (PRD-LD20)',
    description: 'Laundry Detergent (20 L)',
    category_id: 'CAT-CHEM',
    uom: 'can',
    unit_price: 640
  },
  {
    value: 'PRD-DW300',
    label: 'Commercial Hood Dishwasher — 380V 3-Phase (PRD-DW300)',
    description: 'Hood Dishwasher',
    category_id: 'CAT-CAPEX',
    uom: 'pcs',
    unit_price: 300000
  },
  {
    value: 'PRD-TWL600',
    label: 'Bath Towels, 600 GSM Cotton (PRD-TWL600)',
    description: 'Bath Towels',
    category_id: 'CAT-LINEN',
    uom: 'pcs',
    unit_price: 420
  },
  {
    value: 'PRD-LAPTOP',
    label: 'Enterprise Laptop Workstation (PRD-LAPTOP)',
    description: 'Business Laptop',
    category_id: 'CAT-IT',
    uom: 'pcs',
    unit_price: 85000
  },
  {
    value: 'PRD-PAPER',
    label: 'A4 Printing Paper 80gsm Carton (PRD-PAPER)',
    description: 'A4 Copy Paper',
    category_id: 'CAT-IT',
    uom: 'box',
    unit_price: 1650
  },
  {
    value: 'PRD-MIX40',
    label: 'Commercial Planetary Mixer 40L (PRD-MIX40)',
    description: 'Planetary Mixer (40 L)',
    category_id: 'CAT-CAPEX',
    uom: 'pcs',
    unit_price: 92000
  }
];

export const productOptions = [
  { value: '', label: 'Free-Text Item' },
  ...productCatalog.map(({ value, label }) => ({ value, label }))
];

export const fiscalYearOptions = [
  { value: 'FY-2026', label: 'FY 2026/27 (Jul 2026 – Jun 2027)' },
  { value: 'FY-2027', label: 'FY 2027/28 (Jul 2027 – Jun 2028)' }
];

export const locationOptions = [
  { value: 'LOC-40', label: 'Main Store' },
  { value: 'LOC-41', label: 'F&B Store' },
  { value: 'LOC-42', label: 'Cold Room' },
  { value: 'LOC-45', label: 'Engineering Workshop' }
];

export const currencyOptions = [
  { value: 'ETB', label: 'ETB — Ethiopian Birr' },
  { value: 'USD', label: 'USD — US Dollar' },
  { value: 'EUR', label: 'EUR — Euro' }
];

export const uomOptions = [
  { value: 'kg', label: 'kg' },
  { value: 'pcs', label: 'pcs' },
  { value: 'can', label: 'can (20 L)' },
  { value: 'box', label: 'box' },
  { value: 'lot', label: 'lot' },
  { value: 'month', label: 'month' }
];

export interface PlanLineCatalogEntry {
  value: string;
  label: string;
  planned_amount: number;
  used_amount: number;
  remaining_amount: number;
  planned_qty: number;
  used_qty: number;
  remaining_qty: number;
  uom: string;
  default_budget_line_id: string;
}

export const planLineCatalog: PlanLineCatalogEntry[] = [
  {
    value: 'PLN-L1',
    label: 'APP-2026-01 · Line 1 — Fresh Produce Pool',
    planned_amount: 744000,
    used_amount: 362080,
    remaining_amount: 381920,
    planned_qty: 12000,
    used_qty: 6200,
    remaining_qty: 5800,
    uom: 'kg',
    default_budget_line_id: 'BL-5101'
  },
  {
    value: 'PLN-L2',
    label: 'APP-2026-01 · Line 2 — Kitchen Dishwashers',
    planned_amount: 760000,
    used_amount: 0,
    remaining_amount: 760000,
    planned_qty: 3,
    used_qty: 0,
    remaining_qty: 3,
    uom: 'pcs',
    default_budget_line_id: 'BL-6204'
  },
  {
    value: 'PLN-L3',
    label: 'APP-2026-01 · Line 3 — Laundry Detergents',
    planned_amount: 192000,
    used_amount: 64000,
    remaining_amount: 128000,
    planned_qty: 300,
    used_qty: 100,
    remaining_qty: 200,
    uom: 'can',
    default_budget_line_id: 'BL-5310'
  },
  {
    value: 'PLN-L4',
    label: 'APP-2026-01 · Line 4 — HVAC Preventative Service',
    planned_amount: 360000,
    used_amount: 120000,
    remaining_amount: 240000,
    planned_qty: 12,
    used_qty: 4,
    remaining_qty: 8,
    uom: 'month',
    default_budget_line_id: 'BL-5420'
  },
  {
    value: 'PLN-L5',
    label: 'APP-2026-01 · Line 5 — Guestroom & Spa Linen',
    planned_amount: 252000,
    used_amount: 84000,
    remaining_amount: 168000,
    planned_qty: 600,
    used_qty: 200,
    remaining_qty: 400,
    uom: 'pcs',
    default_budget_line_id: 'BL-5325'
  }
];

export const planLineOptions = [
  { value: '', label: 'Unplanned (Requires Exception)' },
  ...planLineCatalog.map(({ value, label }) => ({ value, label }))
];

export interface BudgetLineCatalogEntry {
  value: string;
  label: string;
  allocated_amount: number;
  available_amount: number;
}

export const budgetLineCatalog: BudgetLineCatalogEntry[] = [
  { value: 'BL-5101', label: 'BL-5101 · F&B Direct Materials', allocated_amount: 1500000, available_amount: 420000 },
  { value: 'BL-6204', label: 'BL-6204 · Kitchen Capital Equipment', allocated_amount: 1200000, available_amount: 760000 },
  { value: 'BL-5310', label: 'BL-5310 · Housekeeping & Laundry Supplies', allocated_amount: 480000, available_amount: 280000 },
  { value: 'BL-5325', label: 'BL-5325 · Guestroom & Spa Textiles', allocated_amount: 500000, available_amount: 310000 },
  { value: 'BL-5420', label: 'BL-5420 · Engineering Maintenance', allocated_amount: 650000, available_amount: 195000 }
];

export const budgetLineOptions = budgetLineCatalog.map(({ value, label }) => ({ value, label }));

export const getPlanLineMeta = (planLineId: string | null | undefined): PlanLineCatalogEntry | null =>
  planLineId ? planLineCatalog.find((p) => p.value === planLineId) ?? null : null;

export const getBudgetLineMeta = (budgetLineId: string | null | undefined): BudgetLineCatalogEntry | null =>
  budgetLineId ? budgetLineCatalog.find((b) => b.value === budgetLineId) ?? null : null;

export const costCenterOptions = [
  { value: 'CC-FB01', label: 'CC-FB01 · Stockyard Restaurant' },
  { value: 'CC-FB02', label: 'CC-FB02 · Pool Bar & Lounge' },
  { value: 'CC-SPA1', label: 'CC-SPA1 · Le Spa Operations' },
  { value: 'CC-HK01', label: 'CC-HK01 · Housekeeping Operations' },
  { value: 'CC-ENG1', label: 'CC-ENG1 · Facility Engineering' }
];

export const projectOptions = [
  { value: '', label: 'No Project' },
  { value: 'PRJ-KITCH26', label: 'PRJ-KITCH26 · Kitchen Modernization' },
  { value: 'PRJ-LAUN26', label: 'PRJ-LAUN26 · Laundry Energy Upgrade' }
];

export const assetCategoryOptions = [
  { value: '', label: 'Not a Capital Asset' },
  { value: 'AST-KITCH', label: 'Commercial Kitchen Machinery' },
  { value: 'AST-LAUN', label: 'Industrial Laundry Systems' },
  { value: 'AST-IT', label: 'IT & Network Equipment' }
];

export const suggestedSupplierOptions = [
  { value: '', label: 'No Suggestion' },
  { value: 'SUP-501', label: 'Ethio Telecom' },
  { value: 'SUP-502', label: 'Shoa Supermarket' },
  { value: 'SUP-503', label: 'Siemens AG' },
  { value: 'SUP-540', label: 'Queens Supermarket' }
];

export const resolutionOptions = [
  { value: 'approved', label: 'Approve Requisition' },
  { value: 'returned', label: 'Return for Revision' },
  { value: 'on_hold', label: 'Place on Hold' },
  { value: 'rejected', label: 'Reject Requisition' }
];

// ─── Helper Formatters ───────────────────────────────────────────────────────
const findLabel = (opts: { value: string; label: string }[], value: string | null | undefined, fallback = '—') =>
  opts.find((o) => o.value === value)?.label ?? fallback;

export const getEmployeeProfile = (employeeId: string | null | undefined): EmployeeProfileMeta =>
  employeeProfiles.find((e) => e.value === employeeId) ?? {
    value: employeeId ?? '',
    label: 'Unassigned',
    role: 'Department Requester',
    avatar: ''
  };

export const getProductById = (productId: string | null | undefined) =>
  productCatalog.find((p) => p.value === productId) ?? null;

export const getRequisitionTypeLabel = (v: RequisitionType) => findLabel(requisitionTypeOptions, v, v);
export const getRequisitionSourceLabel = (v: RequisitionSource) => findLabel(requisitionSourceOptions, v, v);
export const getUrgencyLabel = (v: RequisitionUrgency) => findLabel(requisitionUrgencyOptions, v, v);
export const getOriginLabel = (v: ProcurementOrigin) => findLabel(originOptions, v, v);
export const getDepartmentLabel = (v: string | null) => findLabel(departmentOptions, v);
export const getEntityLabel = (v: string | null) => findLabel(entityOptions, v);
export const getUnitLabel = (v: string | null) => findLabel(procurementUnitOptions, v);
export const getCategoryLabel = (v: string | null) => findLabel(categoryOptions, v);
export const getMethodLabel = (v: string | null) => findLabel(purchaseMethodOptions, v, 'Pending Threshold');
export const getBuyerLabel = (v: string | null) => findLabel(buyerOptions, v, 'Unassigned');
export const getEmployeeLabel = (v: string | null) => findLabel(employeeOptions, v);
export const getLocationLabel = (v: string | null) => findLabel(locationOptions, v);
export const getFiscalYearLabel = (v: string | null) => findLabel(fiscalYearOptions, v);
export const getPlanLineLabel = (v: string | null) => (v ? findLabel(planLineOptions, v, v) : 'Unplanned');
export const getBudgetLineLabel = (v: string | null) => findLabel(budgetLineOptions, v);
export const getCostCenterLabel = (v: string | null) => findLabel(costCenterOptions, v);
export const getSuggestedSupplierLabel = (v: string | null) => findLabel(suggestedSupplierOptions, v, 'None');

export const getRequisitionStatusLabel = (v: RequisitionStatus) => findLabel(requisitionStatusOptions, v, v);

export const getRequisitionStatusColor = (v: RequisitionStatus): BadgeColor => {
  switch (v) {
    case 'approved':
    case 'converted':
      return 'success';
    case 'submitted':
    case 'under_review':
    case 'on_hold':
      return 'warning';
    case 'returned':
      return 'orange';
    case 'partially_converted':
      return 'blue';
    case 'rejected':
    case 'cancelled':
      return 'error';
    case 'draft':
      return 'indigo';
    case 'closed':
    default:
      return 'gray';
  }
};

export const getUrgencyBadgeColor = (v: RequisitionUrgency): BadgeColor => {
  if (v === 'emergency') return 'error';
  if (v === 'urgent') return 'warning';
  return 'blue';
};

export const getLineStatusLabel = (v: RequisitionLineStatus) => {
  const map: Record<RequisitionLineStatus, string> = {
    pending: 'Pending',
    on_hold: 'On Hold',
    approved: 'Approved',
    rejected: 'Rejected',
    converted: 'Converted',
    cancelled: 'Cancelled'
  };
  return map[v] || v;
};

export const getLineStatusColor = (v: RequisitionLineStatus): BadgeColor => {
  if (v === 'approved' || v === 'converted') return 'success';
  if (v === 'pending' || v === 'on_hold') return 'warning';
  if (v === 'rejected' || v === 'cancelled') return 'error';
  return 'gray';
};

export const formatMoney = (amount: number, currency = 'ETB') =>
  `${currency} ${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;

export const generateRequisitionNumber = () => {
  const maxNum = purchaseRequisitionsStore.value.reduce((acc, item) => {
    const m = item.requisition_number.match(/(\d+)$/);
    return m ? Math.max(acc, Number(m[1])) : acc;
  }, 4145);
  return `PR-${maxNum + 1}`;
};

// ─── Seed Store Data (matching procurement-v4.sql #4 examples) ───────────────
export const purchaseRequisitionsStore = ref<PurchaseRequisitionRecord[]>([
  {
    id: 4140,
    uuid: 'pr-4140',
    requisition_number: 'PR-4140',
    title: 'Hood Dishwashers',
    justification:
      'Two existing commercial hood dishwashers failed boiler pressure inspection. Replacement is required ahead of Q4 conference banquet bookings.',
    required_date: '2026-12-10',
    estimated_total: 900000,
    approved_total: 0,
    submitted_at: '2026-11-22 09:15',
    approved_at: null,
    cancelled_at: null,
    assigned_at: null,
    assignment_note: '',
    source_reference: 'CAPEX-2026-08',
    notes: 'Requires approved over-budget exception PEX-0012 before commitment.',
    type_lookup_value_id: 'purchase',
    source_lookup_value_id: 'project',
    urgency_lookup_value_id: 'urgent',
    origin_lookup_value_id: 'foreign',
    procurement_unit_id: 'CPU-01',
    procurement_category_id: 'CAT-CAPEX',
    purchase_method_id: 'OPEN_TENDER',
    demand_consolidation_id: null,
    split_from_requisition_id: null,
    entity_id: 'ENT-SA',
    organization_unit_id: 'ORG-ENG',
    requester_employee_id: 'EMP-104',
    assigned_buyer_employee_id: null,
    service_owner_employee_id: null,
    fiscal_year_id: 'FY-2026',
    delivery_location_id: 'LOC-45',
    currency_id: 'ETB',
    budget_commitment_id: null,
    document_id: 'DOC-PR-4140',
    requisition_status_lookup_value_id: 'under_review',
    state: 'active'
  },
  {
    id: 4142,
    uuid: 'pr-4142',
    requisition_number: 'PR-4142',
    title: 'Dec Laundry Detergents',
    justification:
      'Monthly replenishment for industrial washer-extractors based on projected 88% hotel occupancy.',
    required_date: '2026-12-05',
    estimated_total: 64000,
    approved_total: 64000,
    submitted_at: '2026-11-20 11:30',
    approved_at: '2026-11-21 15:10',
    cancelled_at: null,
    assigned_at: '2026-11-21 16:00',
    assignment_note: 'Consolidate with Housekeeping Q4 chemical call-off if possible.',
    source_reference: 'REORDER-HK-118',
    notes: '',
    type_lookup_value_id: 'purchase',
    source_lookup_value_id: 'reorder',
    urgency_lookup_value_id: 'normal',
    origin_lookup_value_id: 'local',
    procurement_unit_id: 'BBD-02',
    procurement_category_id: 'CAT-CHEM',
    purchase_method_id: 'RFQ',
    demand_consolidation_id: 701,
    split_from_requisition_id: null,
    entity_id: 'ENT-SA',
    organization_unit_id: 'ORG-HK',
    requester_employee_id: 'EMP-108',
    assigned_buyer_employee_id: 'EMP-88',
    service_owner_employee_id: null,
    fiscal_year_id: 'FY-2026',
    delivery_location_id: 'LOC-40',
    currency_id: 'ETB',
    budget_commitment_id: 'BCM-2026-441',
    document_id: 'DOC-PR-4142',
    requisition_status_lookup_value_id: 'approved',
    state: 'active'
  },
  {
    id: 4143,
    uuid: 'pr-4143',
    requisition_number: 'PR-4143',
    title: 'Week 48 Fresh Produce',
    justification: 'Weekly fresh grade-A tomato and culinary herbs for Stockyard Restaurant.',
    required_date: '2026-12-03',
    estimated_total: 27000,
    approved_total: 24750,
    submitted_at: '2026-11-21 08:20',
    approved_at: '2026-11-22 10:05',
    cancelled_at: null,
    assigned_at: '2026-11-22 10:40',
    assignment_note: 'Ready for Demand Consolidation.',
    source_reference: null,
    notes: '',
    type_lookup_value_id: 'purchase',
    source_lookup_value_id: 'manual',
    urgency_lookup_value_id: 'normal',
    origin_lookup_value_id: 'local',
    procurement_unit_id: 'BBD-02',
    procurement_category_id: 'CAT-FB',
    purchase_method_id: 'RFQ',
    demand_consolidation_id: null,
    split_from_requisition_id: null,
    entity_id: 'ENT-SR',
    organization_unit_id: 'ORG-KITCHEN',
    requester_employee_id: 'EMP-91',
    assigned_buyer_employee_id: 'EMP-88',
    service_owner_employee_id: null,
    fiscal_year_id: 'FY-2026',
    delivery_location_id: 'LOC-42',
    currency_id: 'ETB',
    budget_commitment_id: 'BCM-2026-445',
    document_id: 'DOC-PR-4143',
    requisition_status_lookup_value_id: 'approved',
    state: 'active'
  },
  {
    id: 4144,
    uuid: 'pr-4144',
    requisition_number: 'PR-4144',
    title: 'Dec Spa Bath Linen',
    justification: 'Replacement of worn 600 GSM bath towels ahead of holiday wellness bookings.',
    required_date: '2026-12-08',
    estimated_total: 84000,
    approved_total: 84000,
    submitted_at: '2026-11-21 13:10',
    approved_at: '2026-11-22 16:00',
    cancelled_at: null,
    assigned_at: '2026-11-23 09:00',
    assignment_note: 'Eligible for December consolidation or RFQ.',
    source_reference: null,
    notes: '',
    type_lookup_value_id: 'purchase',
    source_lookup_value_id: 'manual',
    urgency_lookup_value_id: 'normal',
    origin_lookup_value_id: 'local',
    procurement_unit_id: 'BBD-02',
    procurement_category_id: 'CAT-LINEN',
    purchase_method_id: 'RFQ',
    demand_consolidation_id: null,
    split_from_requisition_id: null,
    entity_id: 'ENT-LS',
    organization_unit_id: 'ORG-SPA',
    requester_employee_id: 'EMP-108',
    assigned_buyer_employee_id: 'EMP-92',
    service_owner_employee_id: null,
    fiscal_year_id: 'FY-2026',
    delivery_location_id: 'LOC-40',
    currency_id: 'ETB',
    budget_commitment_id: 'BCM-2026-448',
    document_id: 'DOC-PR-4144',
    requisition_status_lookup_value_id: 'approved',
    state: 'active'
  },
  {
    id: 4145,
    uuid: 'pr-4145',
    requisition_number: 'PR-4145',
    title: 'Chiller Compressor Service',
    justification: 'Unplanned compressor bearing wear detected during morning temperature check.',
    required_date: '2026-11-28',
    estimated_total: 145000,
    approved_total: 0,
    submitted_at: '2026-11-24 14:10',
    approved_at: null,
    cancelled_at: null,
    assigned_at: null,
    assignment_note: '',
    source_reference: null,
    notes: 'Unplanned maintenance — requires policy exception review.',
    type_lookup_value_id: 'purchase',
    source_lookup_value_id: 'manual',
    urgency_lookup_value_id: 'emergency',
    origin_lookup_value_id: 'local',
    procurement_unit_id: 'CPU-01',
    procurement_category_id: 'CAT-SVC',
    purchase_method_id: 'DIRECT',
    demand_consolidation_id: null,
    split_from_requisition_id: null,
    entity_id: 'ENT-SA',
    organization_unit_id: 'ORG-ENG',
    requester_employee_id: 'EMP-104',
    assigned_buyer_employee_id: null,
    service_owner_employee_id: 'EMP-104',
    fiscal_year_id: 'FY-2026',
    delivery_location_id: 'LOC-42',
    currency_id: 'ETB',
    budget_commitment_id: null,
    document_id: 'DOC-PR-4145',
    requisition_status_lookup_value_id: 'submitted',
    state: 'active'
  },
  {
    id: 4146,
    uuid: 'pr-4146',
    requisition_number: 'PR-4146',
    title: 'Exhaust Fan Motor',
    justification: 'Main kitchen hood exhaust motor failed unexpectedly; not included in the annual procurement plan.',
    required_date: '2026-12-08',
    estimated_total: 68000,
    approved_total: 0,
    submitted_at: '2026-12-02 09:30',
    approved_at: null,
    cancelled_at: null,
    assigned_at: null,
    assignment_note: '',
    source_reference: null,
    notes: 'Unplanned replacement — awaiting policy exception creation.',
    type_lookup_value_id: 'purchase',
    source_lookup_value_id: 'manual',
    urgency_lookup_value_id: 'urgent',
    origin_lookup_value_id: 'local',
    procurement_unit_id: 'CPU-01',
    procurement_category_id: 'CAT-SVC',
    purchase_method_id: 'DIRECT',
    demand_consolidation_id: null,
    split_from_requisition_id: null,
    entity_id: 'ENT-SA',
    organization_unit_id: 'ORG-ENG',
    requester_employee_id: 'EMP-104',
    assigned_buyer_employee_id: null,
    service_owner_employee_id: 'EMP-104',
    fiscal_year_id: 'FY-2026',
    delivery_location_id: 'LOC-42',
    currency_id: 'ETB',
    budget_commitment_id: null,
    document_id: 'DOC-PR-4146',
    requisition_status_lookup_value_id: 'submitted',
    state: 'active'
  },
  {
    id: 4090,
    uuid: 'pr-4090',
    requisition_number: 'PR-4090',
    title: 'F&B Annual Needs',
    justification: 'Department annual demand baseline submitted for Procurement Plan APP-2026-01.',
    required_date: '2026-07-01',
    estimated_total: 1086000,
    approved_total: 1086000,
    submitted_at: '2026-06-12 10:00',
    approved_at: '2026-06-18 16:45',
    cancelled_at: null,
    assigned_at: null,
    assignment_note: '',
    source_reference: 'PLAN-INPUT-FY26',
    notes: '',
    type_lookup_value_id: 'planning_need',
    source_lookup_value_id: 'plan',
    urgency_lookup_value_id: 'normal',
    origin_lookup_value_id: 'local',
    procurement_unit_id: 'CPU-01',
    procurement_category_id: 'CAT-FB',
    purchase_method_id: 'FRAMEWORK',
    demand_consolidation_id: null,
    split_from_requisition_id: null,
    entity_id: 'ENT-SE',
    organization_unit_id: 'ORG-FB',
    requester_employee_id: 'EMP-90',
    assigned_buyer_employee_id: 'EMP-88',
    service_owner_employee_id: null,
    fiscal_year_id: 'FY-2026',
    delivery_location_id: 'LOC-41',
    currency_id: 'ETB',
    budget_commitment_id: null,
    document_id: 'DOC-PR-4090',
    requisition_status_lookup_value_id: 'approved',
    state: 'active'
  },
  {
    id: 4092,
    uuid: 'pr-4092',
    requisition_number: 'PR-4092',
    title: 'IT Annual Hardware',
    justification: 'Annual IT workstation refresh and office paper baseline submitted for FY 2026/27 procurement planning.',
    required_date: '2026-07-01',
    estimated_total: 1317000,
    approved_total: 1317000,
    submitted_at: '2026-06-14 09:30',
    approved_at: '2026-06-19 11:20',
    cancelled_at: null,
    assigned_at: null,
    assignment_note: '',
    source_reference: 'PLAN-INPUT-IT-FY26',
    notes: '',
    type_lookup_value_id: 'planning_need',
    source_lookup_value_id: 'manual',
    urgency_lookup_value_id: 'normal',
    origin_lookup_value_id: 'local',
    procurement_unit_id: 'CPU-01',
    procurement_category_id: 'CAT-IT',
    purchase_method_id: 'RFQ',
    demand_consolidation_id: null,
    split_from_requisition_id: null,
    entity_id: 'ENT-SE',
    organization_unit_id: 'ORG-IT',
    requester_employee_id: 'EMP-92',
    assigned_buyer_employee_id: null,
    service_owner_employee_id: null,
    fiscal_year_id: 'FY-2026',
    delivery_location_id: 'LOC-40',
    currency_id: 'ETB',
    budget_commitment_id: null,
    document_id: 'DOC-PR-4092',
    requisition_status_lookup_value_id: 'approved',
    state: 'active'
  },
  {
    id: 4093,
    uuid: 'pr-4093',
    requisition_number: 'PR-4093',
    title: 'Engineering Equipment',
    justification: 'Approved department annual need for heavy-duty planetary mixers to be rolled into the FY 2026/27 plan.',
    required_date: '2026-07-15',
    estimated_total: 184000,
    approved_total: 184000,
    submitted_at: '2026-06-15 14:15',
    approved_at: '2026-06-20 10:05',
    cancelled_at: null,
    assigned_at: null,
    assignment_note: '',
    source_reference: 'PLAN-INPUT-ENG-FY26',
    notes: '',
    type_lookup_value_id: 'planning_need',
    source_lookup_value_id: 'manual',
    urgency_lookup_value_id: 'normal',
    origin_lookup_value_id: 'local',
    procurement_unit_id: 'CPU-01',
    procurement_category_id: 'CAT-CAPEX',
    purchase_method_id: 'RFQ',
    demand_consolidation_id: null,
    split_from_requisition_id: null,
    entity_id: 'ENT-SE',
    organization_unit_id: 'ORG-ENG',
    requester_employee_id: 'EMP-104',
    assigned_buyer_employee_id: null,
    service_owner_employee_id: null,
    fiscal_year_id: 'FY-2026',
    delivery_location_id: 'LOC-45',
    currency_id: 'ETB',
    budget_commitment_id: null,
    document_id: 'DOC-PR-4093',
    requisition_status_lookup_value_id: 'approved',
    state: 'active'
  },
  {
    id: 4101,
    uuid: 'pr-4101',
    requisition_number: 'PR-4101',
    title: 'Aug Stockyard Produce',
    justification: 'Consolidated produce order sourced through DC-2026-14.',
    required_date: '2026-08-12',
    estimated_total: 18000,
    approved_total: 18000,
    submitted_at: '2026-08-03 09:00',
    approved_at: '2026-08-04 14:20',
    cancelled_at: null,
    assigned_at: '2026-08-04 15:00',
    assignment_note: 'Sourced via DC-2026-14',
    source_reference: null,
    notes: '',
    type_lookup_value_id: 'purchase',
    source_lookup_value_id: 'manual',
    urgency_lookup_value_id: 'normal',
    origin_lookup_value_id: 'local',
    procurement_unit_id: 'BBD-02',
    procurement_category_id: 'CAT-FB',
    purchase_method_id: 'RFQ',
    demand_consolidation_id: 700,
    split_from_requisition_id: null,
    entity_id: 'ENT-SR',
    organization_unit_id: 'ORG-KITCHEN',
    requester_employee_id: 'EMP-91',
    assigned_buyer_employee_id: 'EMP-88',
    service_owner_employee_id: null,
    fiscal_year_id: 'FY-2026',
    delivery_location_id: 'LOC-41',
    currency_id: 'ETB',
    budget_commitment_id: 'BCM-2026-301',
    document_id: 'DOC-PR-4101',
    requisition_status_lookup_value_id: 'converted',
    state: 'active'
  },
  {
    id: 4104,
    uuid: 'pr-4104',
    requisition_number: 'PR-4104',
    title: 'Aug Pool Bar Produce',
    justification: 'Fresh produce replenishment for Pool Bar & Lounge kitchen.',
    required_date: '2026-08-13',
    estimated_total: 2700,
    approved_total: 2700,
    submitted_at: '2026-08-03 10:15',
    approved_at: '2026-08-04 14:25',
    cancelled_at: null,
    assigned_at: '2026-08-04 15:00',
    assignment_note: 'Sourced via DC-2026-14',
    source_reference: null,
    notes: '',
    type_lookup_value_id: 'purchase',
    source_lookup_value_id: 'manual',
    urgency_lookup_value_id: 'normal',
    origin_lookup_value_id: 'local',
    procurement_unit_id: 'BBD-02',
    procurement_category_id: 'CAT-FB',
    purchase_method_id: 'RFQ',
    demand_consolidation_id: 700,
    split_from_requisition_id: null,
    entity_id: 'ENT-SA',
    organization_unit_id: 'ORG-BAR',
    requester_employee_id: 'EMP-91',
    assigned_buyer_employee_id: 'EMP-88',
    service_owner_employee_id: null,
    fiscal_year_id: 'FY-2026',
    delivery_location_id: 'LOC-41',
    currency_id: 'ETB',
    budget_commitment_id: 'BCM-2026-302',
    document_id: 'DOC-PR-4104',
    requisition_status_lookup_value_id: 'converted',
    state: 'active'
  },
  {
    id: 4108,
    uuid: 'pr-4108',
    requisition_number: 'PR-4108',
    title: 'Aug Le Spa Produce',
    justification: 'Automated reorder trigger for Le Spa juice and salad bar.',
    required_date: '2026-08-13',
    estimated_total: 2250,
    approved_total: 1800,
    submitted_at: '2026-08-03 11:00',
    approved_at: '2026-08-04 14:30',
    cancelled_at: null,
    assigned_at: '2026-08-04 15:00',
    assignment_note: 'Approved quantity trimmed from 50 kg to 40 kg; sourced via DC-2026-14.',
    source_reference: 'REORDER-LS-042',
    notes: '',
    type_lookup_value_id: 'purchase',
    source_lookup_value_id: 'reorder',
    urgency_lookup_value_id: 'normal',
    origin_lookup_value_id: 'local',
    procurement_unit_id: 'BBD-02',
    procurement_category_id: 'CAT-FB',
    purchase_method_id: 'RFQ',
    demand_consolidation_id: 700,
    split_from_requisition_id: null,
    entity_id: 'ENT-LS',
    organization_unit_id: 'ORG-SPA',
    requester_employee_id: 'EMP-91',
    assigned_buyer_employee_id: 'EMP-88',
    service_owner_employee_id: null,
    fiscal_year_id: 'FY-2026',
    delivery_location_id: 'LOC-41',
    currency_id: 'ETB',
    budget_commitment_id: 'BCM-2026-303',
    document_id: 'DOC-PR-4108',
    requisition_status_lookup_value_id: 'converted',
    state: 'active'
  }
]);

export const purchaseRequisitionLinesStore = ref<PurchaseRequisitionLineRecord[]>([
  {
    id: 101,
    uuid: 'prl-101',
    purchase_requisition_id: 4140,
    line_number: 1,
    product_id: 'PRD-DW300',
    description: 'Hood Dishwasher',
    specification: 'Stainless steel 304 pass-through hood dishwasher, 60 racks/hr, integrated rinse booster pump.',
    requested_quantity: 3,
    approved_quantity: 3,
    converted_quantity: 0,
    cancelled_quantity: 0,
    estimated_unit_price: 300000,
    estimated_amount: 900000,
    conversion_factor: 1,
    requested_stock_quantity: 3,
    required_date: '2026-12-10',
    on_hand_at_request: 0,
    on_order_at_request: 0,
    budget_available_at_request: 760000,
    service_period_from: null,
    service_period_to: null,
    procurement_category_id: 'CAT-CAPEX',
    procurement_plan_version_line_id: 'PLN-L2',
    split_from_line_id: null,
    rfq_line_id: null,
    measurement_id: 'pcs',
    stock_measurement_id: 'pcs',
    location_id: 'LOC-45',
    budget_line_id: 'BL-6204',
    cost_center_dimension_id: 'CC-ENG1',
    project_dimension_id: 'PRJ-KITCH26',
    asset_category_id: 'AST-KITCH',
    custodian_employee_id: 'EMP-104',
    suggested_supplier_id: 'SUP-503',
    requisition_line_status_lookup_value_id: 'pending',
    state: 'active'
  },
  {
    id: 102,
    uuid: 'prl-102',
    purchase_requisition_id: 4142,
    line_number: 1,
    product_id: 'PRD-LD20',
    description: 'Laundry Detergent (20 L)',
    specification: 'Phosphate-free enzyme liquid detergent compatible with automated dosing pumps.',
    requested_quantity: 100,
    approved_quantity: 100,
    converted_quantity: 0,
    cancelled_quantity: 0,
    estimated_unit_price: 640,
    estimated_amount: 64000,
    conversion_factor: 1,
    requested_stock_quantity: 100,
    required_date: '2026-12-05',
    on_hand_at_request: 14,
    on_order_at_request: 0,
    budget_available_at_request: 280000,
    service_period_from: null,
    service_period_to: null,
    procurement_category_id: 'CAT-CHEM',
    procurement_plan_version_line_id: 'PLN-L3',
    split_from_line_id: null,
    rfq_line_id: null,
    measurement_id: 'can',
    stock_measurement_id: 'can',
    location_id: 'LOC-40',
    budget_line_id: 'BL-5310',
    cost_center_dimension_id: 'CC-HK01',
    project_dimension_id: null,
    asset_category_id: null,
    custodian_employee_id: null,
    suggested_supplier_id: 'SUP-540',
    requisition_line_status_lookup_value_id: 'approved',
    state: 'active'
  },
  {
    id: 103,
    uuid: 'prl-103',
    purchase_requisition_id: 4143,
    line_number: 1,
    product_id: 'PRD-TOMA',
    description: 'Fresh Tomato',
    specification: 'Firm ripe Roma tomatoes, washed and crated at 6–8°C.',
    requested_quantity: 500,
    approved_quantity: 450,
    converted_quantity: 0,
    cancelled_quantity: 0,
    estimated_unit_price: 45,
    estimated_amount: 22500,
    conversion_factor: 1,
    requested_stock_quantity: 500,
    required_date: '2026-12-03',
    on_hand_at_request: 35,
    on_order_at_request: 0,
    budget_available_at_request: 420000,
    service_period_from: null,
    service_period_to: null,
    procurement_category_id: 'CAT-FB',
    procurement_plan_version_line_id: 'PLN-L1',
    split_from_line_id: null,
    rfq_line_id: null,
    measurement_id: 'kg',
    stock_measurement_id: 'kg',
    location_id: 'LOC-42',
    budget_line_id: 'BL-5101',
    cost_center_dimension_id: 'CC-FB01',
    project_dimension_id: null,
    asset_category_id: null,
    custodian_employee_id: null,
    suggested_supplier_id: 'SUP-502',
    requisition_line_status_lookup_value_id: 'approved',
    state: 'active'
  },
  {
    id: 104,
    uuid: 'prl-104',
    purchase_requisition_id: 4143,
    line_number: 2,
    product_id: 'PRD-HERB',
    description: 'Culinary Herbs',
    specification: 'Basil, rosemary, and thyme bundles harvested within 24 hours.',
    requested_quantity: 30,
    approved_quantity: 30,
    converted_quantity: 0,
    cancelled_quantity: 0,
    estimated_unit_price: 150,
    estimated_amount: 4500,
    conversion_factor: 1,
    requested_stock_quantity: 30,
    required_date: '2026-12-03',
    on_hand_at_request: 4,
    on_order_at_request: 0,
    budget_available_at_request: 420000,
    service_period_from: null,
    service_period_to: null,
    procurement_category_id: 'CAT-FB',
    procurement_plan_version_line_id: 'PLN-L1',
    split_from_line_id: null,
    rfq_line_id: null,
    measurement_id: 'kg',
    stock_measurement_id: 'kg',
    location_id: 'LOC-42',
    budget_line_id: 'BL-5101',
    cost_center_dimension_id: 'CC-FB01',
    project_dimension_id: null,
    asset_category_id: null,
    custodian_employee_id: null,
    suggested_supplier_id: 'SUP-502',
    requisition_line_status_lookup_value_id: 'approved',
    state: 'active'
  },
  {
    id: 109,
    uuid: 'prl-109',
    purchase_requisition_id: 4144,
    line_number: 1,
    product_id: 'PRD-TWL600',
    description: 'Bath Towels',
    specification: '100% ring-spun Egyptian cotton, double-stitched hem, white hospitality grade.',
    requested_quantity: 200,
    approved_quantity: 200,
    converted_quantity: 0,
    cancelled_quantity: 0,
    estimated_unit_price: 420,
    estimated_amount: 84000,
    conversion_factor: 1,
    requested_stock_quantity: 200,
    required_date: '2026-12-08',
    on_hand_at_request: 28,
    on_order_at_request: 0,
    budget_available_at_request: 310000,
    service_period_from: null,
    service_period_to: null,
    procurement_category_id: 'CAT-LINEN',
    procurement_plan_version_line_id: 'PLN-L5',
    split_from_line_id: null,
    rfq_line_id: null,
    measurement_id: 'pcs',
    stock_measurement_id: 'pcs',
    location_id: 'LOC-40',
    budget_line_id: 'BL-5325',
    cost_center_dimension_id: 'CC-SPA1',
    project_dimension_id: null,
    asset_category_id: null,
    custodian_employee_id: null,
    suggested_supplier_id: null,
    requisition_line_status_lookup_value_id: 'approved',
    state: 'active'
  },
  {
    id: 106,
    uuid: 'prl-106',
    purchase_requisition_id: 4145,
    line_number: 1,
    product_id: null,
    description: 'Compressor Overhaul',
    specification: 'Replace main bearing assembly, pressure-test condenser lines, and recharge R404A refrigerant.',
    requested_quantity: 1,
    approved_quantity: null,
    converted_quantity: 0,
    cancelled_quantity: 0,
    estimated_unit_price: 145000,
    estimated_amount: 145000,
    conversion_factor: 1,
    requested_stock_quantity: 1,
    required_date: '2026-11-28',
    on_hand_at_request: null,
    on_order_at_request: null,
    budget_available_at_request: 195000,
    service_period_from: '2026-11-27',
    service_period_to: '2026-11-30',
    procurement_category_id: 'CAT-SVC',
    procurement_plan_version_line_id: null,
    split_from_line_id: null,
    rfq_line_id: null,
    measurement_id: 'lot',
    stock_measurement_id: 'lot',
    location_id: 'LOC-42',
    budget_line_id: 'BL-5420',
    cost_center_dimension_id: 'CC-ENG1',
    project_dimension_id: null,
    asset_category_id: null,
    custodian_employee_id: null,
    suggested_supplier_id: null,
    requisition_line_status_lookup_value_id: 'pending',
    state: 'active'
  },
  {
    id: 107,
    uuid: 'prl-107',
    purchase_requisition_id: 4146,
    line_number: 1,
    product_id: null,
    description: 'Hood Fan Motor 3kW',
    specification: '3-phase 3kW 400V IE3 centrifugal exhaust fan motor with thermal overload protection and mounting bracket.',
    requested_quantity: 1,
    approved_quantity: null,
    converted_quantity: 0,
    cancelled_quantity: 0,
    estimated_unit_price: 68000,
    estimated_amount: 68000,
    conversion_factor: 1,
    requested_stock_quantity: 1,
    required_date: '2026-12-08',
    on_hand_at_request: 0,
    on_order_at_request: 0,
    budget_available_at_request: 120000,
    service_period_from: null,
    service_period_to: null,
    procurement_category_id: 'CAT-SVC',
    procurement_plan_version_line_id: null,
    split_from_line_id: null,
    rfq_line_id: null,
    measurement_id: 'pcs',
    stock_measurement_id: 'pcs',
    location_id: 'LOC-42',
    budget_line_id: 'BL-5420',
    cost_center_dimension_id: 'CC-ENG1',
    project_dimension_id: null,
    asset_category_id: null,
    custodian_employee_id: null,
    suggested_supplier_id: null,
    requisition_line_status_lookup_value_id: 'pending',
    state: 'active'
  },
  {
    id: 110,
    uuid: 'prl-110',
    purchase_requisition_id: 4090,
    line_number: 1,
    product_id: 'PRD-TOMA',
    description: 'Fresh Tomato',
    specification: 'Annual F&B baseline demand feeding APP-2026-01.',
    requested_quantity: 24133,
    approved_quantity: 24133,
    converted_quantity: 0,
    cancelled_quantity: 0,
    estimated_unit_price: 45,
    estimated_amount: 1086000,
    conversion_factor: 1,
    requested_stock_quantity: 24133,
    required_date: '2026-07-01',
    on_hand_at_request: 120,
    on_order_at_request: 0,
    budget_available_at_request: 1500000,
    service_period_from: null,
    service_period_to: null,
    procurement_category_id: 'CAT-FB',
    procurement_plan_version_line_id: 'PLN-L1',
    split_from_line_id: null,
    rfq_line_id: null,
    measurement_id: 'kg',
    stock_measurement_id: 'kg',
    location_id: 'LOC-41',
    budget_line_id: 'BL-5101',
    cost_center_dimension_id: 'CC-FB01',
    project_dimension_id: null,
    asset_category_id: null,
    custodian_employee_id: null,
    suggested_supplier_id: 'SUP-501',
    requisition_line_status_lookup_value_id: 'approved',
    state: 'active'
  },
  {
    id: 112,
    uuid: 'prl-112',
    purchase_requisition_id: 4092,
    line_number: 1,
    product_id: 'PRD-LAPTOP',
    description: 'Business Laptop',
    specification: '14-inch business-grade laptop with 3-year on-site warranty for IT & Finance staff refresh.',
    requested_quantity: 12,
    approved_quantity: 12,
    converted_quantity: 0,
    cancelled_quantity: 0,
    estimated_unit_price: 85000,
    estimated_amount: 1020000,
    conversion_factor: 1,
    requested_stock_quantity: 12,
    required_date: '2026-07-01',
    on_hand_at_request: 2,
    on_order_at_request: 0,
    budget_available_at_request: 1850000,
    service_period_from: null,
    service_period_to: null,
    procurement_category_id: 'CAT-IT',
    procurement_plan_version_line_id: null,
    split_from_line_id: null,
    rfq_line_id: null,
    measurement_id: 'pcs',
    stock_measurement_id: 'pcs',
    location_id: 'LOC-40',
    budget_line_id: 'BL-5420',
    cost_center_dimension_id: 'CC-ENG1',
    project_dimension_id: null,
    asset_category_id: 'AST-IT',
    custodian_employee_id: null,
    suggested_supplier_id: null,
    requisition_line_status_lookup_value_id: 'approved',
    state: 'active'
  },
  {
    id: 113,
    uuid: 'prl-113',
    purchase_requisition_id: 4092,
    line_number: 2,
    product_id: 'PRD-PAPER',
    description: 'A4 Copy Paper',
    specification: 'High-brightness 80gsm white multipurpose copy paper, annual bulk supply.',
    requested_quantity: 180,
    approved_quantity: 180,
    converted_quantity: 0,
    cancelled_quantity: 0,
    estimated_unit_price: 1650,
    estimated_amount: 297000,
    conversion_factor: 1,
    requested_stock_quantity: 180,
    required_date: '2026-07-01',
    on_hand_at_request: 15,
    on_order_at_request: 0,
    budget_available_at_request: 1850000,
    service_period_from: null,
    service_period_to: null,
    procurement_category_id: 'CAT-IT',
    procurement_plan_version_line_id: null,
    split_from_line_id: null,
    rfq_line_id: null,
    measurement_id: 'box',
    stock_measurement_id: 'box',
    location_id: 'LOC-40',
    budget_line_id: 'BL-5420',
    cost_center_dimension_id: 'CC-ENG1',
    project_dimension_id: null,
    asset_category_id: null,
    custodian_employee_id: null,
    suggested_supplier_id: null,
    requisition_line_status_lookup_value_id: 'approved',
    state: 'active'
  },
  {
    id: 114,
    uuid: 'prl-114',
    purchase_requisition_id: 4093,
    line_number: 1,
    product_id: 'PRD-MIX40',
    description: 'Planetary Mixer (40 L)',
    specification: '3-speed floor-standing bakery planetary mixer with stainless steel bowl and safety guard.',
    requested_quantity: 2,
    approved_quantity: 2,
    converted_quantity: 0,
    cancelled_quantity: 0,
    estimated_unit_price: 92000,
    estimated_amount: 184000,
    conversion_factor: 1,
    requested_stock_quantity: 2,
    required_date: '2026-07-15',
    on_hand_at_request: 0,
    on_order_at_request: 0,
    budget_available_at_request: 950000,
    service_period_from: null,
    service_period_to: null,
    procurement_category_id: 'CAT-CAPEX',
    procurement_plan_version_line_id: null,
    split_from_line_id: null,
    rfq_line_id: null,
    measurement_id: 'pcs',
    stock_measurement_id: 'pcs',
    location_id: 'LOC-45',
    budget_line_id: 'BL-6204',
    cost_center_dimension_id: 'CC-ENG1',
    project_dimension_id: 'PRJ-KITCH26',
    asset_category_id: 'AST-KITCH',
    custodian_employee_id: 'EMP-104',
    suggested_supplier_id: 'SUP-503',
    requisition_line_status_lookup_value_id: 'approved',
    state: 'active'
  },
  {
    id: 105,
    uuid: 'prl-105',
    purchase_requisition_id: 4101,
    line_number: 1,
    product_id: 'PRD-TOMA',
    description: 'Fresh Tomato',
    specification: 'Standard Stockyard kitchen specification.',
    requested_quantity: 400,
    approved_quantity: 400,
    converted_quantity: 400,
    cancelled_quantity: 0,
    estimated_unit_price: 45,
    estimated_amount: 18000,
    conversion_factor: 1,
    requested_stock_quantity: 400,
    required_date: '2026-08-12',
    on_hand_at_request: 20,
    on_order_at_request: 0,
    budget_available_at_request: 600000,
    service_period_from: null,
    service_period_to: null,
    procurement_category_id: 'CAT-FB',
    procurement_plan_version_line_id: 'PLN-L1',
    split_from_line_id: null,
    rfq_line_id: 'RFQ-2120-L1',
    measurement_id: 'kg',
    stock_measurement_id: 'kg',
    location_id: 'LOC-41',
    budget_line_id: 'BL-5101',
    cost_center_dimension_id: 'CC-FB01',
    project_dimension_id: null,
    asset_category_id: null,
    custodian_employee_id: null,
    suggested_supplier_id: 'SUP-501',
    requisition_line_status_lookup_value_id: 'converted',
    state: 'active'
  },
  {
    id: 107,
    uuid: 'prl-107',
    purchase_requisition_id: 4104,
    line_number: 1,
    product_id: 'PRD-TOMA',
    description: 'Fresh Tomato',
    specification: 'Pool bar fresh garnish grade.',
    requested_quantity: 60,
    approved_quantity: 60,
    converted_quantity: 60,
    cancelled_quantity: 0,
    estimated_unit_price: 45,
    estimated_amount: 2700,
    conversion_factor: 1,
    requested_stock_quantity: 60,
    required_date: '2026-08-13',
    on_hand_at_request: 5,
    on_order_at_request: 0,
    budget_available_at_request: 600000,
    service_period_from: null,
    service_period_to: null,
    procurement_category_id: 'CAT-FB',
    procurement_plan_version_line_id: 'PLN-L1',
    split_from_line_id: null,
    rfq_line_id: 'RFQ-2120-L1',
    measurement_id: 'kg',
    stock_measurement_id: 'kg',
    location_id: 'LOC-41',
    budget_line_id: 'BL-5101',
    cost_center_dimension_id: 'CC-FB02',
    project_dimension_id: null,
    asset_category_id: null,
    custodian_employee_id: null,
    suggested_supplier_id: 'SUP-501',
    requisition_line_status_lookup_value_id: 'converted',
    state: 'active'
  },
  {
    id: 108,
    uuid: 'prl-108',
    purchase_requisition_id: 4108,
    line_number: 1,
    product_id: 'PRD-TOMA',
    description: 'Fresh Tomato',
    specification: 'Le Spa salad bar specification; approver reduced from 50 kg to 40 kg.',
    requested_quantity: 50,
    approved_quantity: 40,
    converted_quantity: 40,
    cancelled_quantity: 0,
    estimated_unit_price: 45,
    estimated_amount: 2250,
    conversion_factor: 1,
    requested_stock_quantity: 50,
    required_date: '2026-08-13',
    on_hand_at_request: 8,
    on_order_at_request: 0,
    budget_available_at_request: 600000,
    service_period_from: null,
    service_period_to: null,
    procurement_category_id: 'CAT-FB',
    procurement_plan_version_line_id: 'PLN-L1',
    split_from_line_id: null,
    rfq_line_id: 'RFQ-2120-L1',
    measurement_id: 'kg',
    stock_measurement_id: 'kg',
    location_id: 'LOC-41',
    budget_line_id: 'BL-5101',
    cost_center_dimension_id: 'CC-SPA1',
    project_dimension_id: null,
    asset_category_id: null,
    custodian_employee_id: null,
    suggested_supplier_id: 'SUP-501',
    requisition_line_status_lookup_value_id: 'converted',
    state: 'active'
  }
]);

export const purchaseRequisitionStatusLogsStore = ref<PurchaseRequisitionStatusLogRecord[]>([
  {
    id: 1,
    uuid: 'prsl-1',
    purchase_requisition_id: 4140,
    from_status_lookup_value_id: 'draft',
    to_status_lookup_value_id: 'submitted',
    changed_by: 'EMP-104',
    changed_by_name: 'Dawit Tadesse',
    changed_at: '2026-11-22 09:15',
    reason: 'Submitted for engineering CapEx replacement review.'
  },
  {
    id: 2,
    uuid: 'prsl-2',
    purchase_requisition_id: 4140,
    from_status_lookup_value_id: 'submitted',
    to_status_lookup_value_id: 'under_review',
    changed_by: 'EMP-90',
    changed_by_name: 'Yonas Alemu',
    changed_at: '2026-11-23 11:05',
    reason: 'Flagged ETB 140,000 over BL-6204 balance; awaiting Policy Exception PEX-0012.'
  },
  {
    id: 3,
    uuid: 'prsl-3',
    purchase_requisition_id: 4142,
    from_status_lookup_value_id: 'submitted',
    to_status_lookup_value_id: 'approved',
    changed_by: 'EMP-90',
    changed_by_name: 'Yonas Alemu',
    changed_at: '2026-11-21 15:10',
    reason: 'Within annual plan APP-2026-01 and BL-5310 budget.'
  },
  {
    id: 4,
    uuid: 'prsl-4',
    purchase_requisition_id: 4101,
    from_status_lookup_value_id: 'approved',
    to_status_lookup_value_id: 'converted',
    changed_by: 'EMP-88',
    changed_by_name: 'Hanna Girma',
    changed_at: '2026-08-05 10:30',
    reason: 'Sourced through Demand Consolidation DC-2026-14 into RFQ-2026-0120.'
  },
  {
    id: 5,
    uuid: 'prsl-5',
    purchase_requisition_id: 4108,
    from_status_lookup_value_id: 'submitted',
    to_status_lookup_value_id: 'returned',
    changed_by: 'EMP-90',
    changed_by_name: 'Yonas Alemu',
    changed_at: '2026-08-03 16:20',
    reason: 'Quantity exceeds usage; reduced to 40 kg upon resubmission.'
  },
  {
    id: 6,
    uuid: 'prsl-6',
    purchase_requisition_id: 4145,
    from_status_lookup_value_id: 'draft',
    to_status_lookup_value_id: 'submitted',
    changed_by: 'EMP-104',
    changed_by_name: 'Dawit Tadesse',
    changed_at: '2026-11-24 14:10',
    reason: 'Emergency cold room compressor repair submitted with unplanned waiver PEX-0013.'
  },
  {
    id: 7,
    uuid: 'prsl-7',
    purchase_requisition_id: 4146,
    from_status_lookup_value_id: 'draft',
    to_status_lookup_value_id: 'submitted',
    changed_by: 'EMP-104',
    changed_by_name: 'Dawit Tadesse',
    changed_at: '2026-12-02 09:30',
    reason: 'Unplanned kitchen exhaust motor replacement submitted; Policy Exception still required.'
  }
]);

// ─── Derived Queries (100% SQL-backed, zero stale flags) ─────────────────────
export const getRequisitionById = (prId: number) =>
  purchaseRequisitionsStore.value.find((r) => r.id === prId) ?? null;

export const getRequisitionLineById = (lineId: number) =>
  purchaseRequisitionLinesStore.value.find((l) => l.id === lineId) ?? null;

export const getRequisitionLines = (prId: number) =>
  purchaseRequisitionLinesStore.value
    .filter((l) => l.purchase_requisition_id === prId)
    .sort((a, b) => a.line_number - b.line_number);

export const getRequisitionLogs = (prId: number) =>
  purchaseRequisitionStatusLogsStore.value
    .filter((l) => l.purchase_requisition_id === prId)
    .sort((a, b) => b.changed_at.localeCompare(a.changed_at));

export const getLineOpenQuantity = (line: PurchaseRequisitionLineRecord) => {
  const approved = line.approved_quantity ?? 0;
  return Math.max(0, approved - line.converted_quantity - line.cancelled_quantity);
};

export const isRequisitionUnplanned = (prId: number) => {
  const pr = getRequisitionById(prId);
  if (pr?.type_lookup_value_id === 'planning_need') return false;
  return getRequisitionLines(prId).some((l) => !l.procurement_plan_version_line_id);
};

export const isRequisitionOverBudget = (prId: number) => {
  const pr = getRequisitionById(prId);
  if (pr?.type_lookup_value_id === 'planning_need') return false;
  const prLines = getRequisitionLines(prId);
  // Check individual line overflow
  if (prLines.some((l) => l.budget_available_at_request !== null && l.estimated_amount > l.budget_available_at_request)) {
    return true;
  }
  // Check combined multi-line spend against the same budget line
  const grouped = new Map<string, { total: number; available: number }>();
  for (const l of prLines) {
    if (!l.budget_line_id || l.budget_available_at_request === null) continue;
    const prev = grouped.get(l.budget_line_id);
    if (prev) {
      prev.total += l.estimated_amount;
      prev.available = Math.min(prev.available, l.budget_available_at_request);
    } else {
      grouped.set(l.budget_line_id, { total: l.estimated_amount, available: l.budget_available_at_request });
    }
  }
  return Array.from(grouped.values()).some((g) => g.total > g.available);
};

/** Returns purchase-type approved requisition lines that still have open quantity to source */
export const getOpenRequisitionLines = () =>
  purchaseRequisitionLinesStore.value.filter((l) => {
    const pr = getRequisitionById(l.purchase_requisition_id);
    if (
      !pr ||
      pr.type_lookup_value_id !== 'purchase' ||
      !['approved', 'partially_converted'].includes(pr.requisition_status_lookup_value_id)
    ) {
      return false;
    }
    return getLineOpenQuantity(l) > 0;
  });
