import { ref } from 'vue';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import { suppliersStore, resolveSupplierRecord, getSupplierLogoUrl } from './supplierData';
import { procurementUnitsStore } from './procurementUnitData';
import { procurementCategoriesStore, type SpendClass } from './procurementCategoryData';
import { purchaseMethodsStore, thresholdBandsStore } from './procurementMethodData';

// ─── Enums & Schema Types (procurement-v4.sql lines 217–226 & 1762–1950) ───

export type PurchaseOrderStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'issued'
  | 'acknowledged'
  | 'partially_received'
  | 'fully_received'
  | 'partially_invoiced'
  | 'closed'
  | 'short_closed'
  | 'cancelled';

export type PurchaseOrderLineStatus =
  | 'open'
  | 'partially_received'
  | 'fully_received'
  | 'closed'
  | 'short_closed'
  | 'cancelled';

export type AgreementType =
  | 'quantity_contract'
  | 'value_contract'
  | 'call_off'
  | 'rate_contract';

export type AgreementStatus =
  | 'draft'
  | 'approved'
  | 'active'
  | 'suspended'
  | 'exhausted'
  | 'expired'
  | 'closed'
  | 'cancelled';

export type ProcurementOrigin = 'local' | 'foreign';
export type RowState = 'active' | 'inactive';

export type PoAmendmentType =
  | 'quantity'
  | 'price'
  | 'date'
  | 'specification'
  | 'supplier'
  | 'cancellation'
  | 'line_add'
  | 'line_remove';

export type PoAmendmentStatus =
  | 'draft'
  | 'submitted'
  | 'approved'
  | 'rejected'
  | 'applied'
  | 'cancelled';

export interface PurchaseOrderAmendmentRecord {
  id: number;
  purchase_order_id: number;
  amendment_number: number;
  amendment_type: PoAmendmentType;
  reason: string;
  before_snapshot: {
    revision_number: number;
    grand_total: number;
    promised_delivery_date: string | null;
    line_count: number;
  };
  total_before: number;
  total_after: number;
  variance_amount: number;
  variance_percent: number;
  requires_supplier_consent: boolean;
  supplier_consented_at: string | null;
  amended_at: string;
  effective_at: string | null;
  document_id: number | null;
  amended_by: string;
  revised_promised_date?: string | null;
  status: PoAmendmentStatus;
  state: RowState;
}

export interface PurchaseOrderStatusLogRecord {
  id: number;
  purchase_order_id: number;
  from_status: PurchaseOrderStatus | null;
  to_status: PurchaseOrderStatus;
  changed_at: string;
  changed_by: string;
  reason: string | null;
  category: 'lifecycle' | 'amendment' | 'event' | 'exception';
}

export interface PurchaseRequisitionSourceRecord {
  id: number;
  requisition_number: string;
  title: string;
  procurement_unit_id: number;
  unit_name: string;
  procurement_category_id: number;
  category_name: string;
  purchase_method_id?: number;
  requesting_organization_unit_id: number;
  delivery_location_id: number;
  currency_code: 'ETB' | 'USD' | 'EUR';
  required_date: string;
  lines: Array<{
    id: number;
    line_number: number;
    product_id: number | null;
    description: string;
    quantity: number;
    measurement_id: number;
    measurement_unit: string;
    estimated_unit_price: number;
    tax_rate_id: number;
    budget_line_code: string;
    cost_center_code: string;
  }>;
}

// ─── Purchase Order Line Interface (procurement-v4.sql lines 1904–1948) ───
export interface PurchaseOrderLineRecord {
  id: number;
  purchase_order_id: number;
  line_number: number;
  description: string;
  specification?: string;
  product_id: number | null;
  measurement_id?: number | null;
  measurement_unit: string;
  ordered_quantity: number;
  unit_price: number;
  discount_percent: number;
  discount_amount: number;
  pre_tax_amount: number;
  tax_rate_id?: number | null;
  tax_rate_percent: number;
  tax_amount: number;
  withholding_amount?: number;
  line_total: number;
  conversion_factor?: number;
  ordered_stock_quantity?: number;
  stock_measurement_id?: number | null;
  stock_measurement_unit?: string;
  received_quantity: number;
  accepted_quantity: number;
  rejected_quantity: number;
  returned_quantity?: number;
  invoiced_quantity: number;
  cancelled_quantity?: number;
  required_date: string | null;
  is_free_of_charge?: boolean;
  service_period_from?: string;
  service_period_to?: string;
  purchase_requisition_line_id?: number | null;
  award_recommendation_line_id?: number | null;
  framework_agreement_line_id?: number | null;
  contract_milestone_id?: number | null;
  procurement_category_id?: number | null;
  location_id?: number | null;
  budget_line_id?: number | null;
  cost_center_dimension_id?: number | null;
  project_dimension_id?: number | null;
  asset_category_id?: number | null;
  custodian_employee_id?: number | null;
  budget_line_code?: string;
  cost_center_code?: string;
  project_code?: string;
  asset_category_name?: string;
  custodian_employee_name?: string;
  status: PurchaseOrderLineStatus;
  state: RowState;
}

// ─── Purchase Order Header Interface ───
export interface DeliveryScheduleRecord {
  id: number;
  purchase_order_id: number;
  purchase_order_line_id: number;
  line_description?: string;
  instalment_number: number;
  scheduled_quantity: number;
  delivered_quantity: number;
  scheduled_date: string;
  revised_date?: string | null;
  revision_reason?: string | null;
  location_id?: number | null;
  location_name?: string;
  status: 'pending' | 'partially_delivered' | 'delivered' | 'overdue' | 'cancelled';
  state: RowState;
}

export interface PurchaseOrderEventRecord {
  id: number;
  purchase_order_id: number;
  purchase_order_line_id?: number | null;
  delivery_schedule_id?: number | null;
  purchase_order_amendment_id?: number | null;
  import_shipment_id?: number | null;
  supplier_user_id?: number | null;
  document_attachment_id?: number | null;
  document_attachment_name?: string | null;
  event_type:
    | 'query'
    | 'accepted'
    | 'accepted_with_changes'
    | 'rejected'
    | 'in_production'
    | 'ready_for_dispatch'
    | 'dispatched'
    | 'in_transit'
    | 'at_port'
    | 'under_customs'
    | 'arrived'
    | 'delayed'
    | 'other';
  event_at: string;
  location_text?: string | null;
  revised_expected_at?: string | null;
  comment?: string;
  follow_up_at?: string | null;
  reported_by?: string | null;
  state: RowState;
  event_lines?: PurchaseOrderEventLineRecord[];
}

export interface PurchaseOrderEventLineRecord {
  id: number;
  purchase_order_event_id: number;
  purchase_order_id: number;
  purchase_order_line_id: number;
  line_description?: string;
  proposed_quantity?: number | null;
  proposed_unit_price?: number | null;
  proposed_delivery_date?: string | null;
  proposed_terms?: string | null;
  status: 'submitted' | 'under_review' | 'applied' | 'rejected';
  state: RowState;
}

export type PolicyExceptionType =
  | 'over_budget'
  | 'unplanned_purchase'
  | 'threshold_override'
  | 'single_source'
  | 'below_minimum_quotations'
  | 'sod_override'
  | 'unqualified_supplier'
  | 'missing_document'
  | 'late_approval'
  | 'backdated_document';

export type PolicyExceptionStatus =
  | 'draft'
  | 'submitted'
  | 'approved'
  | 'rejected'
  | 'expired'
  | 'cancelled';

export interface ProcurementPolicyExceptionRecord {
  id: number;
  purchase_requisition_id?: number | null;
  rfq_id?: number | null;
  purchase_order_id: number;
  exception_number: string;
  exception_type: PolicyExceptionType;
  requested_amount?: number | null;
  available_amount?: number | null;
  justification: string;
  expires_at?: string | null;
  supplier_id?: number | null;
  supplier_name?: string | null;
  budget_line_id?: number | null;
  budget_line_code?: string | null;
  document_id?: number | null;
  document_files?: DocumentFileEntry[];
  rejection_reason?: string | null;
  status: PolicyExceptionStatus;
  state: RowState;
}

export interface PurchaseOrderRecord {
  id: number;
  uuid: string;
  order_number: string; // e.g. PO-2026-0455
  revision_number: number;
  order_basis?:
    | 'framework_agreement'
    | 'award_recommendation'
    | 'purchase_requisition'
    | 'replacement_cancelled_po'
    | 'direct_purchase';
  order_date: string; // YYYY-MM-DD
  expected_delivery_date: string | null;
  promised_delivery_date: string | null;
  supplier_id: number;
  supplier_name: string;
  supplier_code: string;
  procurement_unit_id: number;
  unit_name: string;
  entity_id?: number;
  entity_name?: string;
  procurement_category_id: number;
  category_name: string;
  purchase_method_id: number;
  purchase_method_name: string;
  framework_agreement_id: number | null;
  framework_agreement_number?: string;
  award_recommendation_id?: number | null;
  award_recommendation_number?: string;
  procurement_contract_id?: number | null;
  procurement_contract_number?: string;
  parent_purchase_order_id?: number | null;
  parent_purchase_order_number?: string;
  supplier_qualification_id?: number | null;
  budget_commitment_id?: string | null;
  supplier_prepayment_id?: string | null;
  withhold_rule_id?: number | null;
  withhold_rule_name?: string;
  origin: ProcurementOrigin;
  currency_id?: number;
  currency_code: 'ETB' | 'USD' | 'EUR';
  payment_term_id?: number | null;
  document_id?: number | null;
  approvals?: DocumentApprovalEntry[];
  incoterm?: string;
  freight_amount?: number;
  other_charges?: number;
  withholding_total?: number;
  exchange_rate?: number;
  subtotal: number;
  discount_total: number;
  tax_total: number;
  grand_total: number;
  advance_percent?: number;
  advance_amount?: number;
  requires_inspection: boolean;
  delivery_location_id: number | null;
  delivery_location_name?: string;
  delivery_address_snapshot?: string;
  requesting_organization_unit_id: number | null;
  requesting_department_name?: string;
  buyer_employee_id: number | null;
  buyer_name?: string;
  supplier_reference?: string;
  delivery_terms?: string;
  payment_terms_text?: string;
  warranty_terms?: string;
  issued_at?: string | null;
  acknowledged_at?: string | null;
  closed_at?: string | null;
  cancelled_at?: string | null;
  cancellation_reason?: string;
  notes?: string;
  status: PurchaseOrderStatus;
  state: RowState;
  lines: PurchaseOrderLineRecord[];
  delivery_schedules?: DeliveryScheduleRecord[];
  events?: PurchaseOrderEventRecord[];
  event_lines?: PurchaseOrderEventLineRecord[];
  policy_exceptions?: ProcurementPolicyExceptionRecord[];
}

// ─── Core DocumentApproval Trail (tied to FrameworkAgreement.document_id) ───
export interface DocumentApprovalEntry {
  id: number;
  document_id: number;
  step_order: number;
  step_name: string;
  approver_name: string;
  approver_role: string;
  decision: 'pending' | 'approved' | 'rejected' | 'returned';
  decided_at: string | null;
  remark: string | null;
}

// ─── Core Document Files & Signatures (tied to FrameworkAgreement.document_id) ───
export interface DocumentFileEntry {
  id: number;
  document_id: number;
  file_name: string;
  file_size: number;
  mime_type: string;
  uploaded_by: string;
  uploaded_at: string;
  data_url?: string | null;
}

export interface DocumentSignatureEntry {
  id: number;
  document_id: number;
  signer_name: string;
  signer_title: string;
  party: 'buyer' | 'supplier';
  status: 'signed' | 'pending';
  signed_at: string | null;
  remark?: string | null;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// ─── Reference Catalogues for Real FKs (procurement-v4.sql) ───
export interface CurrencyCatalogueItem {
  id: number;
  code: 'ETB' | 'USD' | 'EUR';
  label: string;
}

export interface PaymentTermCatalogueItem {
  id: number;
  code: string;
  label: string;
}

export interface MeasurementCatalogueItem {
  id: number;
  code: string;
  label: string;
}

export interface TaxRateCatalogueItem {
  id: number;
  code: string;
  label: string;
  percent: number;
}

export interface ProductCatalogueItem {
  id: number;
  code: string;
  name: string;
  default_measurement_id: number;
  default_tax_rate_id: number;
  default_unit_price: number;
}

export const currencyCatalogue: CurrencyCatalogueItem[] = [
  { id: 1, code: 'ETB', label: 'ETB — Ethiopian Birr' },
  { id: 2, code: 'USD', label: 'USD — US Dollar' },
  { id: 3, code: 'EUR', label: 'EUR — Euro' }
];

export const paymentTermCatalogue: PaymentTermCatalogueItem[] = [
  { id: 1, code: 'PREPAID', label: 'Prepaid (100% Advance)' },
  { id: 2, code: 'NET15', label: 'Net 15 Days' },
  { id: 3, code: 'NET30', label: 'Net 30 Days' },
  { id: 4, code: 'NET45', label: 'Net 45 Days' },
  { id: 5, code: 'NET60', label: 'Net 60 Days' },
  { id: 6, code: 'LC', label: 'Letter of Credit (L/C)' }
];

export const measurementCatalogue: MeasurementCatalogueItem[] = [
  { id: 1, code: 'loaf', label: 'Loaf (Baked Loaves)' },
  { id: 2, code: 'pack', label: 'Pack (Bundled Pack)' },
  { id: 3, code: 'kg', label: 'Kg (Kilograms)' },
  { id: 4, code: 'pcs', label: 'Pcs (Pieces)' },
  { id: 5, code: 'box', label: 'Box (Carton Box)' },
  { id: 6, code: 'month', label: 'Month (Monthly Billing)' },
  { id: 7, code: 'litres', label: 'Litres (Liquid Vol)' }
];

export const taxRateCatalogue: TaxRateCatalogueItem[] = [
  { id: 1, code: 'VAT-15', label: 'VAT 15%', percent: 15 },
  { id: 2, code: 'WHT-2', label: 'Withholding 2%', percent: 2 },
  { id: 3, code: 'EXEMPT-0', label: 'Tax Exempt (0%)', percent: 0 }
];

export const productCatalogue: ProductCatalogueItem[] = [
  { id: 101, code: 'PRD-BK-001', name: 'White Toast Loaf', default_measurement_id: 1, default_tax_rate_id: 1, default_unit_price: 32 },
  { id: 102, code: 'PRD-BK-002', name: 'Bread Roll Pack', default_measurement_id: 2, default_tax_rate_id: 1, default_unit_price: 12 },
  { id: 103, code: 'PRD-BK-003', name: 'Ciabatta Baguette', default_measurement_id: 1, default_tax_rate_id: 1, default_unit_price: 45 },
  { id: 104, code: 'PRD-BK-004', name: 'Commercial Bakery Flour', default_measurement_id: 2, default_tax_rate_id: 1, default_unit_price: 40 },
  { id: 201, code: 'PRD-CL-001', name: 'Kitchen Sanitization', default_measurement_id: 6, default_tax_rate_id: 1, default_unit_price: 88000 },
  { id: 202, code: 'PRD-CL-002', name: 'Floor Sanitizer 25L', default_measurement_id: 7, default_tax_rate_id: 1, default_unit_price: 145 },
  { id: 301, code: 'PRD-IT-001', name: '500 Mbps Fiber Link', default_measurement_id: 6, default_tax_rate_id: 1, default_unit_price: 185000 },
  { id: 401, code: 'PRD-PR-001', name: 'Fresh Roma Tomato', default_measurement_id: 3, default_tax_rate_id: 3, default_unit_price: 62 },
  { id: 402, code: 'PRD-PR-002', name: 'Red Bell Peppers', default_measurement_id: 3, default_tax_rate_id: 1, default_unit_price: 60 },
  { id: 403, code: 'PRD-PR-003', name: 'Salad Tomatoes', default_measurement_id: 3, default_tax_rate_id: 1, default_unit_price: 45 },
  { id: 501, code: 'PRD-ST-001', name: 'A4 Paper Carton', default_measurement_id: 5, default_tax_rate_id: 1, default_unit_price: 2450 },
  { id: 601, code: 'PRD-EQ-001', name: 'Commercial Dishwasher', default_measurement_id: 4, default_tax_rate_id: 1, default_unit_price: 283333.33 }
];

export function getCurrencyById(id?: number | null): CurrencyCatalogueItem {
  return currencyCatalogue.find((c) => c.id === id) ?? currencyCatalogue[0];
}

export function getCurrencyByCode(code?: string | null): CurrencyCatalogueItem {
  return currencyCatalogue.find((c) => c.code === code) ?? currencyCatalogue[0];
}

export function getPaymentTermById(id?: number | null): PaymentTermCatalogueItem | undefined {
  if (!id) return undefined;
  return paymentTermCatalogue.find((p) => p.id === id);
}

export function getMeasurementById(id?: number | null): MeasurementCatalogueItem | undefined {
  if (!id) return undefined;
  return measurementCatalogue.find((m) => m.id === id);
}

export function getMeasurementByCode(code?: string | null): MeasurementCatalogueItem | undefined {
  if (!code) return undefined;
  return measurementCatalogue.find((m) => m.code.toLowerCase() === code.toLowerCase());
}

export function getTaxRateById(id?: number | null): TaxRateCatalogueItem | undefined {
  if (!id) return undefined;
  return taxRateCatalogue.find((t) => t.id === id);
}

export function getProductById(id?: number | null): ProductCatalogueItem | undefined {
  if (!id) return undefined;
  return productCatalogue.find((p) => p.id === id);
}

// ─── PRMS01–03 Authoritative Store Selectors (Zero Data Redundancy) ───
export interface SupplierMetadataSummary {
  id: number;
  name: string;
  tin: string;
  vatNumber: string;
  origin: 'local' | 'foreign';
  logoUrl: string | null;
  eligibilityStatus: string;
}

const fallbackSupplierMeta: Record<number, Omit<SupplierMetadataSummary, 'id'>> = {
  501: { name: 'Ethio Telecom', tin: '0011223344', vatNumber: 'VAT-0044821', origin: 'local', logoUrl: null, eligibilityStatus: 'active' },
  512: { name: 'Ethio Telecom', tin: '0011223344', vatNumber: 'VAT-0044821', origin: 'local', logoUrl: null, eligibilityStatus: 'active' },
  502: { name: 'Shoa Supermarket', tin: '0022334455', vatNumber: 'VAT-0055102', origin: 'local', logoUrl: null, eligibilityStatus: 'active' },
  520: { name: 'Shoa Supermarket', tin: '0022334455', vatNumber: 'VAT-0055102', origin: 'local', logoUrl: null, eligibilityStatus: 'active' },
  503: { name: 'Siemens AG', tin: 'DE-812904411', vatNumber: 'DE812904411', origin: 'foreign', logoUrl: null, eligibilityStatus: 'active' },
  535: { name: 'Siemens AG', tin: 'DE-812904411', vatNumber: 'DE812904411', origin: 'foreign', logoUrl: null, eligibilityStatus: 'active' },
  540: { name: 'Queens Supermarket', tin: '0012345678', vatNumber: 'VAT-0044821', origin: 'local', logoUrl: null, eligibilityStatus: 'active' },
  530: { name: 'Queens Supermarket', tin: '0012345678', vatNumber: 'VAT-0044821', origin: 'local', logoUrl: null, eligibilityStatus: 'active' }
};

/** Returns ONLY qualified / active suppliers from PRMS01-03 suppliersStore */
export function getQualifiedSupplierOptions(): Array<{ value: string; label: string }> {
  return suppliersStore.value
    .filter((s) => s.eligibility_status === 'active' && s.qualification?.status === 'approved')
    .map((s) => ({
      value: String(s.id),
      label: `${s.legal_name} (${s.code})`
    }));
}

export function getSupplierMetadata(supplierId?: number | null, fallbackName?: string): SupplierMetadataSummary {
  const resolved = resolveSupplierRecord(supplierId, fallbackName);
  if (resolved) {
    return {
      id: resolved.id,
      name: resolved.legal_name,
      tin: resolved.tin,
      vatNumber: resolved.vat_registration_number,
      origin: resolved.origin,
      logoUrl: resolved.logo_url ?? null,
      eligibilityStatus: resolved.eligibility_status
    };
  }
  if (supplierId) {
    const fb = fallbackSupplierMeta[supplierId];
    if (fb) {
      return {
        id: supplierId,
        ...fb,
        name: fallbackName || fb.name,
        logoUrl: getSupplierLogoUrl(supplierId, fallbackName) ?? null
      };
    }
  }
  return {
    id: supplierId ?? 0,
    name: fallbackName || 'Selected Supplier',
    tin: '0004921840',
    vatNumber: 'VAT-ET-492184',
    origin: 'local',
    logoUrl: getSupplierLogoUrl(supplierId, fallbackName) ?? null,
    eligibilityStatus: 'active'
  };
}

/** Pulls active Procurement Units directly from PRMS01-01 procurementUnitsStore */
export function getProcurementUnitOptions(): Array<{ value: string; label: string }> {
  const fromStore = procurementUnitsStore.value
    .filter((u) => u.state === 'active')
    .map((u) => ({ value: String(u.id), label: `${u.name} (${u.code})` }));
  return fromStore.length > 0 ? fromStore : procurementUnitOptions;
}

/** Pulls active Procurement Categories directly from PRMS01-01 procurementCategoriesStore */
export function getProcurementCategoryOptions(): Array<{ value: string; label: string }> {
  const fromStore = procurementCategoriesStore.value
    .filter((c) => c.state === 'active')
    .map((c) => ({ value: String(c.id), label: `${c.name} (${c.code})` }));
  return fromStore.length > 0 ? fromStore : procurementCategoryOptions;
}

// ─── Framework Agreement Line Interface (procurement-v4.sql lines 1809–1825) ───
export interface FrameworkAgreementLineRecord {
  id: number;
  framework_agreement_id: number;
  line_number: number;
  description: string;
  agreed_unit_price: number;
  minimum_quantity: number | null;
  maximum_quantity: number | null;
  committed_quantity: number | null;
  consumed_quantity: number;
  lead_time_days: number | null;
  product_id: number | null;
  measurement_id: number | null;
  measurement_unit: string;
  tax_rate_id: number | null;
  tax_rate_percent?: number | null;
  state: RowState;
}

// ─── Framework Agreement Header Interface (procurement-v4.sql lines 1769–1799) ───
export interface FrameworkAgreementRecord {
  id: number;
  uuid: string;
  agreement_number: string; // e.g. FA-2026-007
  title: string;
  valid_from: string; // YYYY-MM-DD
  valid_to: string; // YYYY-MM-DD
  ceiling_amount: number | null;
  ceiling_quantity: number | null;
  minimum_call_off_amount: number | null;
  maximum_call_off_amount: number | null;
  price_revision_allowed: boolean;
  price_revision_note?: string | null;
  auto_renew: boolean;
  renewal_notice_days?: number | null;
  terms?: string | null;
  closed_at?: string | null;
  agreement_type: AgreementType;
  procurement_unit_id: number;
  unit_name: string;
  entity_id?: number;
  entity_name?: string;
  procurement_category_id: number;
  category_name: string;
  award_recommendation_id?: number | null;
  award_recommendation_number?: string | null;
  procurement_contract_id?: number | null;
  procurement_contract_number?: string | null;
  supplier_id: number;
  supplier_name: string;
  currency_id: number;
  currency_code: 'ETB' | 'USD' | 'EUR';
  payment_term_id?: number | null;
  document_id: number | null;
  status: AgreementStatus;
  state: RowState;
  approvals?: DocumentApprovalEntry[];
  document_files?: DocumentFileEntry[];
  document_signatures?: DocumentSignatureEntry[];
  lines: FrameworkAgreementLineRecord[];
}

// ─── Dynamic Agreement Utilization Engine (Computed from Child Call-Off POs) ───
export interface AgreementBreakdownRow {
  key: string;
  label: string;
  poCount: number;
  openPoCount: number;
  linesDrawn: number;
  consumedAmount: number;
  openPipelineAmount: number;
  consumedQty: number;
  sharePercent: number;
  ceilingPercent: number;
}

export interface AgreementLineUtilization {
  lineId: number;
  consumedQty: number;
  openPipelineQty: number;
  callOffPoCount: number;
  progressPercent: number | null;
}

export interface AgreementUtilizationSummary {
  callOffPos: PurchaseOrderRecord[];
  confirmedPos: PurchaseOrderRecord[];
  openPipelinePos: PurchaseOrderRecord[];
  consumedAmount: number;
  openPipelineAmount: number;
  remainingAmount: number | null;
  consumedQuantity: number;
  openPipelineQuantity: number;
  remainingQuantity: number | null;
  primaryPercent: number;
  openPipelinePercent: number;
  isNearExhaustion: boolean;
  isExhausted: boolean;
  termDaysTotal: number;
  termDaysElapsed: number;
  termDaysRemaining: number;
  termElapsedPercent: number;
  isTermExpired: boolean;
  lineStats: Record<number, AgreementLineUtilization>;
  activeLinesCount: number;
  breakdownByEntity: AgreementBreakdownRow[];
  breakdownByUnit: AgreementBreakdownRow[];
}

export function computeAgreementUtilization(
  agreement: FrameworkAgreementRecord,
  allPos: PurchaseOrderRecord[] = []
): AgreementUtilizationSummary {
  const linkedPos = allPos.filter(
    (po) => po.framework_agreement_id === agreement.id && po.status !== 'cancelled'
  );
  const openStatuses: PurchaseOrderStatus[] = ['draft', 'pending_approval'];
  const openPipelinePos = linkedPos.filter((po) => openStatuses.includes(po.status));
  const confirmedPos = linkedPos.filter((po) => !openStatuses.includes(po.status));

  const sumPoAmount = (pos: PurchaseOrderRecord[]) =>
    pos.reduce((acc, po) => acc + (Number(po.grand_total) || 0), 0);
  const sumPoQty = (pos: PurchaseOrderRecord[]) =>
    pos.reduce(
      (acc, po) => acc + po.lines.reduce((lAcc, l) => lAcc + (Number(l.ordered_quantity) || 0), 0),
      0
    );

  const poConsumedAmount = sumPoAmount(confirmedPos);
  const openPipelineAmount = sumPoAmount(openPipelinePos);
  const poConsumedQuantity = sumPoQty(confirmedPos);
  const openPipelineQuantity = sumPoQty(openPipelinePos);

  // Fallback to seeded line-level consumption when historical Call-Off POs predate the active store
  const lineSeededQty = agreement.lines.reduce((acc, l) => acc + (Number(l.consumed_quantity) || 0), 0);
  const lineSeededAmount = agreement.lines.reduce((acc, l) => {
    const qty = Number(l.consumed_quantity) || 0;
    const taxPct = Number(l.tax_rate_percent || 0);
    return acc + qty * (Number(l.agreed_unit_price) || 0) * (1 + taxPct / 100);
  }, 0);

  const consumedQuantity =
    poConsumedQuantity > 0
      ? poConsumedQuantity
      : agreement.status === 'exhausted' && agreement.ceiling_quantity !== null
        ? agreement.ceiling_quantity
        : lineSeededQty;

  const consumedAmount =
    poConsumedAmount > 0
      ? poConsumedAmount
      : agreement.status === 'exhausted' && agreement.ceiling_amount !== null
        ? agreement.ceiling_amount
        : Math.round(lineSeededAmount * 100) / 100;

  const remainingAmount =
    agreement.ceiling_amount !== null ? Math.max(0, agreement.ceiling_amount - consumedAmount) : null;
  const remainingQuantity =
    agreement.ceiling_quantity !== null ? Math.max(0, agreement.ceiling_quantity - consumedQuantity) : null;

  // Term Validity Timeline calculation
  const startMs = new Date(agreement.valid_from).getTime();
  const endMs = new Date(agreement.valid_to).getTime();
  const nowMs = Date.now();
  const dayMs = 86_400_000;
  const termDaysTotal = Math.max(1, Math.round((endMs - startMs) / dayMs));
  const termDaysElapsed = Math.max(0, Math.min(termDaysTotal, Math.round((nowMs - startMs) / dayMs)));
  const termDaysRemaining = Math.max(0, Math.ceil((endMs - nowMs) / dayMs));
  const termElapsedPercent = Math.min(100, Math.round((termDaysElapsed / termDaysTotal) * 1000) / 10);
  const isTermExpired = nowMs > endMs + dayMs;

  // Dynamic primary & pipeline percentage based on agreement_type
  let primaryPercent = 0;
  let openPipelinePercent = 0;
  if (agreement.agreement_type === 'quantity_contract' && agreement.ceiling_quantity && agreement.ceiling_quantity > 0) {
    primaryPercent = Math.min(100, Math.round((consumedQuantity / agreement.ceiling_quantity) * 1000) / 10);
    openPipelinePercent = Math.min(
      Math.max(0, 100 - primaryPercent),
      Math.round((openPipelineQuantity / agreement.ceiling_quantity) * 1000) / 10
    );
  } else if (agreement.ceiling_amount && agreement.ceiling_amount > 0 && agreement.agreement_type !== 'rate_contract') {
    primaryPercent = Math.min(100, Math.round((consumedAmount / agreement.ceiling_amount) * 1000) / 10);
    openPipelinePercent = Math.min(
      Math.max(0, 100 - primaryPercent),
      Math.round((openPipelineAmount / agreement.ceiling_amount) * 1000) / 10
    );
  } else {
    // rate_contract or uncapped -> tracks term validity timeline
    primaryPercent = termElapsedPercent;
    openPipelinePercent = 0;
  }

  const isExhausted =
    agreement.status === 'exhausted' ||
    (agreement.agreement_type === 'quantity_contract' &&
      agreement.ceiling_quantity !== null &&
      consumedQuantity >= agreement.ceiling_quantity) ||
    (agreement.agreement_type !== 'rate_contract' &&
      agreement.ceiling_amount !== null &&
      consumedAmount >= agreement.ceiling_amount);

  const isNearExhaustion =
    !isExhausted &&
    agreement.agreement_type !== 'rate_contract' &&
    primaryPercent >= 80;

  // Per-line dynamic utilization
  const lineStats: Record<number, AgreementLineUtilization> = {};
  let activeLinesCount = 0;
  for (const line of agreement.lines) {
    let lineConfirmedQty = 0;
    let lineOpenQty = 0;
    const poIds = new Set<number>();

    for (const po of linkedPos) {
      const isOpen = openStatuses.includes(po.status);
      for (const poLine of po.lines) {
        const matchesProduct =
          line.product_id !== null && poLine.product_id !== null && line.product_id === poLine.product_id;
        const matchesDesc =
          poLine.description.toLowerCase().includes(line.description.slice(0, 18).toLowerCase()) ||
          line.description.toLowerCase().includes(poLine.description.slice(0, 18).toLowerCase());
        const matchesSingleLine = agreement.lines.length === 1 && po.lines.length === 1;
        if (matchesProduct || matchesDesc || matchesSingleLine) {
          poIds.add(po.id);
          if (isOpen) lineOpenQty += Number(poLine.ordered_quantity) || 0;
          else lineConfirmedQty += Number(poLine.ordered_quantity) || 0;
        }
      }
    }

    const effectiveConsumed = lineConfirmedQty > 0 ? lineConfirmedQty : line.consumed_quantity;
    if (effectiveConsumed > 0 || poIds.size > 0) activeLinesCount++;
    const progressPercent =
      line.committed_quantity && line.committed_quantity > 0
        ? Math.min(100, Math.round((effectiveConsumed / line.committed_quantity) * 100))
        : null;

    lineStats[line.id] = {
      lineId: line.id,
      consumedQty: effectiveConsumed,
      openPipelineQty: lineOpenQty,
      callOffPoCount: poIds.size,
      progressPercent
    };
  }

  // Breakdown helpers (By Entity / Branch | By Buyer Unit)
  const buildBreakdown = (
    groupBy: (po: PurchaseOrderRecord) => { key: string; label: string }
  ): AgreementBreakdownRow[] => {
    const map = new Map<
      string,
      { label: string; poCount: number; openPoCount: number; linesDrawn: number; consumedAmount: number; openPipelineAmount: number; consumedQty: number }
    >();
    for (const po of linkedPos) {
      const { key, label } = groupBy(po);
      const curr = map.get(key) ?? {
        label,
        poCount: 0,
        openPoCount: 0,
        linesDrawn: 0,
        consumedAmount: 0,
        openPipelineAmount: 0,
        consumedQty: 0
      };
      const isOpen = openStatuses.includes(po.status);
      curr.poCount += 1;
      if (isOpen) {
        curr.openPoCount += 1;
        curr.openPipelineAmount += Number(po.grand_total) || 0;
      } else {
        curr.consumedAmount += Number(po.grand_total) || 0;
        curr.consumedQty += po.lines.reduce((s, l) => s + (Number(l.ordered_quantity) || 0), 0);
      }
      curr.linesDrawn += po.lines.length;
      map.set(key, curr);
    }

    const totalBase = Math.max(1, consumedAmount + openPipelineAmount);
    const ceilingBase =
      agreement.ceiling_amount && agreement.ceiling_amount > 0 ? agreement.ceiling_amount : totalBase;

    return Array.from(map.entries())
      .map(([key, v]) => ({
        key,
        label: v.label,
        poCount: v.poCount,
        openPoCount: v.openPoCount,
        linesDrawn: v.linesDrawn,
        consumedAmount: v.consumedAmount,
        openPipelineAmount: v.openPipelineAmount,
        consumedQty: v.consumedQty,
        sharePercent: Math.round(((v.consumedAmount + v.openPipelineAmount) / totalBase) * 100),
        ceilingPercent: Math.min(100, Math.round((v.consumedAmount / ceilingBase) * 1000) / 10)
      }))
      .sort((a, b) => b.consumedAmount - a.consumedAmount);
  };

  const breakdownByEntity = buildBreakdown((po) => ({
    key: `entity:${po.entity_id ?? po.requesting_organization_unit_id ?? 1}`,
    label: po.entity_name || po.requesting_department_name || 'Haleta Hospitality Group HQ'
  }));

  const breakdownByUnit = buildBreakdown((po) => ({
    key: `unit:${po.procurement_unit_id}`,
    label: po.unit_name || `Procurement Unit #${po.procurement_unit_id}`
  }));

  return {
    callOffPos: linkedPos,
    confirmedPos,
    openPipelinePos,
    consumedAmount,
    openPipelineAmount,
    remainingAmount,
    consumedQuantity,
    openPipelineQuantity,
    remainingQuantity,
    primaryPercent,
    openPipelinePercent,
    isNearExhaustion,
    isExhausted,
    termDaysTotal,
    termDaysElapsed,
    termDaysRemaining,
    termElapsedPercent,
    isTermExpired,
    lineStats,
    activeLinesCount,
    breakdownByEntity,
    breakdownByUnit
  };
}

// ─── Award Recommendation Interface (Schema: #5 Rfq, Tender & Award) ───
export interface AwardRecommendationRecord {
  id: number;
  recommendation_number: string; // e.g. AWD-2026-004
  title: string;
  rfq_id?: number;
  rfq_number?: string;
  supplier_id: number;
  supplier_name: string;
  procurement_category_id: number;
  category_name: string;
  procurement_unit_id: number;
  unit_name: string;
  purchase_method_id?: number;
  currency_code: 'USD' | 'ETB' | 'EUR';
  incoterm?: string;
  freight_amount?: number;
  exchange_rate?: number;
  subtotal: number;
  tax_amount: number;
  grand_total: number;
  advance_percent?: number;
  payment_terms: string;
  delivery_location_id?: number;
  lines: Array<{
    id: number;
    line_number: number;
    product_id?: number | null;
    measurement_id?: number | null;
    description: string;
    ordered_quantity: number;
    measurement_unit: string;
    unit_price: number;
    tax_rate_percent: number;
    line_total: number;
  }>;
}

// ─── Lookup Options (Schema Backed) ───

export const orderBasisOptions = [
  { value: 'direct_purchase', label: 'Direct Purchase' },
  { value: 'framework_agreement', label: 'Framework Agreement (Call-Off)' },
  { value: 'award_recommendation', label: 'Award Recommendation' },
  { value: 'purchase_requisition', label: 'Purchase Requisition (Direct Lines)' },
  { value: 'replacement_cancelled_po', label: 'Replacement for Cancelled PO' }
];

export interface WithholdRuleCatalogueItem {
  id: number;
  code: string;
  label: string;
  percent: number;
  minThresholdEtb: number;
}

export const withholdRuleCatalogue: WithholdRuleCatalogueItem[] = [
  { id: 1, code: 'WHT-2', label: 'WHT-2% — Standard Goods & Services (>10,000 ETB)', percent: 2, minThresholdEtb: 10000 },
  { id: 2, code: 'WHT-3', label: 'WHT-3% — Technical & Consultancy Services', percent: 3, minThresholdEtb: 0 },
  { id: 3, code: 'WHT-30', label: 'WHT-30% — Non-TIN Supplier Statutory Withholding', percent: 30, minThresholdEtb: 0 }
];

export function getWithholdRuleById(id?: number | null): WithholdRuleCatalogueItem | undefined {
  if (!id) return undefined;
  return withholdRuleCatalogue.find((w) => w.id === id);
}

/** Pulls active Purchase Methods directly from PRMS01-01 purchaseMethodsStore */
export function getPurchaseMethodOptions(): Array<{ value: string; label: string }> {
  const fromStore = purchaseMethodsStore.value
    .filter((m) => m.state === 'active')
    .map((m) => ({ value: String(m.id), label: `${m.name} (${m.code})` }));
  return fromStore.length > 0 ? fromStore : purchaseMethodOptions;
}

/** Returns ProcurementCategory metadata from PRMS01-01 procurementCategoriesStore */
export interface CategoryCascadeMetadata {
  id: number;
  name: string;
  class_code: SpendClass;
  requires_inspection: boolean;
  requires_contract: boolean;
  requires_budget_line: boolean;
}

export function getCategoryMetadata(categoryId?: number | null): CategoryCascadeMetadata | null {
  if (!categoryId) return null;
  const found = procurementCategoriesStore.value.find((c) => c.id === categoryId);
  if (found) {
    return {
      id: found.id,
      name: found.name,
      class_code: found.class_code,
      requires_inspection: found.requires_inspection,
      requires_contract: found.requires_contract,
      requires_budget_line: found.requires_budget_line
    };
  }
  return null;
}

/** Evaluates selected PurchaseMethod against PRMS01-01 PurchaseMethodThreshold bands */
export function checkMethodThresholdCompliance(
  methodId: number | null,
  amountEtb: number
): { compliant: boolean; warning: string | null } {
  if (!methodId || amountEtb <= 0) return { compliant: true, warning: null };
  const bands = thresholdBandsStore.value.filter(
    (b) => b.state === 'active' && b.purchase_method_id === methodId
  );
  if (bands.length === 0) return { compliant: true, warning: null };
  const fits = bands.some(
    (b) => amountEtb >= b.minimum_amount && (b.maximum_amount === null || amountEtb <= b.maximum_amount)
  );
  if (fits) return { compliant: true, warning: null };
  const sample = bands[0];
  const maxStr = sample.maximum_amount !== null ? `${sample.maximum_amount.toLocaleString('en-US')} ${sample.currency_code}` : 'Unlimited';
  return {
    compliant: false,
    warning: `${sample.method_name} threshold band is ${sample.minimum_amount.toLocaleString('en-US')} – ${maxStr}. Amounts outside this band require a Policy Exception waiver or another method.`
  };
}

/** Resolves the matching PurchaseMethod ID from PRMS01-01 PurchaseMethodThreshold bands for a given ETB amount */
export function resolvePurchaseMethodFromThreshold(amountEtb: number): number {
  const activeBands = thresholdBandsStore.value
    .filter((b) => b.state === 'active' && b.purchase_method_id !== 5)
    .sort((a, b) => {
      if (a.is_mandatory !== b.is_mandatory) return a.is_mandatory ? -1 : 1;
      return a.minimum_amount - b.minimum_amount;
    });
  const match = activeBands.find(
    (b) => amountEtb >= b.minimum_amount && (b.maximum_amount === null || amountEtb <= b.maximum_amount)
  );
  return match?.purchase_method_id ?? (amountEtb > 500000 ? 3 : amountEtb > 50000 ? 2 : 1);
}

/** Returns the active PRMS01-01 threshold ceiling (ETB) for a given purchase method, or null if unlimited/unbounded */
export function getMethodThresholdMaxAmount(purchaseMethodId?: number | null): number | null {
  if (!purchaseMethodId) return null;
  const band = thresholdBandsStore.value.find(
    (b) => b.state === 'active' && b.purchase_method_id === purchaseMethodId
  );
  return band?.maximum_amount ?? null;
}

export const approvedPurchaseRequisitionsForPo: PurchaseRequisitionSourceRecord[] = [
  {
    id: 4101,
    requisition_number: 'PR-2026-4101',
    title: 'Stockyard Produce & Dry Goods — Monthly Replenishment',
    procurement_unit_id: 1,
    unit_name: 'Central Procurement Directorate',
    procurement_category_id: 10,
    category_name: 'Food & Beverage Supplies',
    requesting_organization_unit_id: 12,
    delivery_location_id: 40,
    currency_code: 'ETB',
    required_date: '2026-12-18',
    lines: [
      {
        id: 41011,
        line_number: 1,
        product_id: 401,
        description: 'Fresh Roma Tomato',
        quantity: 400,
        measurement_id: 3,
        measurement_unit: 'kg',
        estimated_unit_price: 62,
        tax_rate_id: 3,
        budget_line_code: 'BL-2026-FB-01',
        cost_center_code: 'CC-120'
      },
      {
        id: 41012,
        line_number: 2,
        product_id: 103,
        description: 'Ciabatta Baguette',
        quantity: 600,
        measurement_id: 1,
        measurement_unit: 'loaf',
        estimated_unit_price: 45,
        tax_rate_id: 1,
        budget_line_code: 'BL-2026-FB-01',
        cost_center_code: 'CC-120'
      }
    ]
  },
  {
    id: 4142,
    requisition_number: 'PR-2026-4142',
    title: 'HQ Office Print Media & Stationery Batch',
    procurement_unit_id: 1,
    unit_name: 'Central Procurement Directorate',
    procurement_category_id: 50,
    category_name: 'Office Consumables',
    requesting_organization_unit_id: 20,
    delivery_location_id: 40,
    currency_code: 'ETB',
    required_date: '2026-12-22',
    lines: [
      {
        id: 41421,
        line_number: 1,
        product_id: 501,
        description: 'A4 Paper Carton',
        quantity: 40,
        measurement_id: 5,
        measurement_unit: 'box',
        estimated_unit_price: 2450,
        tax_rate_id: 1,
        budget_line_code: 'BL-2026-IT-03',
        cost_center_code: 'CC-200'
      }
    ]
  }
];

export const purchaseRequisitionLinkOptions = approvedPurchaseRequisitionsForPo.map((pr) => ({
  value: String(pr.id),
  label: `${pr.requisition_number} — ${pr.title} (${pr.lines.length} lines)`
}));

export const frameworkAgreementOptions = [
  { value: '800', label: 'FA-2026-007 — Commercial Bakery & Bread Provisions 2026/27' },
  { value: '801', label: 'FA-2026-008 — Hospitality Facility Deep Cleaning & Sanitation' },
  { value: '802', label: 'FA-2026-009 — Corporate Dedicated Data & Fiber Connectivity' },
  { value: '803', label: 'FA-2026-010 — Hospitality Hygiene & Sanitization Consumables' }
];

export const awardRecommendationOptions = [
  { value: '901', label: 'AWD-2026-004 — Enterprise Fiber Connectivity & Telecom Services (Ethio Telecom)' },
  { value: '902', label: 'AWD-2026-005 — Industrial Hood Dishwasher (Siemens AG)' }
];

export const incotermOptions = [
  { value: 'EXW', label: 'EXW — Ex Works' },
  { value: 'FOB', label: 'FOB — Free on Board' },
  { value: 'CIF', label: 'CIF — Cost, Insurance & Freight' },
  { value: 'DDP', label: 'DDP — Delivered Duty Paid' },
  { value: 'DAP', label: 'DAP — Delivered at Place' },
  { value: 'CFR', label: 'CFR — Cost and Freight' }
];

export const paymentTermOptions = [
  { value: 'Immediate', label: 'Immediate' },
  { value: 'Net 15', label: 'Net 15 Days' },
  { value: 'Net 30', label: 'Net 30 Days' },
  { value: 'Net 60', label: 'Net 60 Days' },
  { value: '50% Advance / 50% Delivery', label: '50% Advance / 50% Delivery' },
  { value: 'Letter of Credit (LC)', label: 'Letter of Credit (LC)' }
];

export const withholdRuleOptions = [
  { value: '1', label: 'WHT-2% — Standard Goods & Services (>10,000 ETB)' },
  { value: '2', label: 'WHT-3% — Technical & Consultancy Services' },
  { value: '3', label: 'WHT-30% — Non-TIN Supplier Statutory Withholding' }
];

export const procurementContractLinkOptions = [
  { value: '12', label: 'CT-2026-012 — Commercial Bakery & Provisions Annual Contract' },
  { value: '13', label: 'CT-2026-013 — Hospitality Sanitation & Facility SLA Contract' },
  { value: '14', label: 'CT-2026-014 — Commercial Kitchen Equipment Supply Contract' }
];

export interface BudgetLineCatalogueItem {
  id: number;
  code: string;
  label: string;
  available_amount: number; // Available balance in ETB
}

export const budgetLineCatalogue: BudgetLineCatalogueItem[] = [
  { id: 1, code: 'BL-2026-FB-01', label: 'BL-2026-FB-01 — Food & Beverage Direct Supplies', available_amount: 195000 },
  { id: 2, code: 'BL-2026-HK-02', label: 'BL-2026-HK-02 — Housekeeping & Sanitation Operations', available_amount: 450000 },
  { id: 3, code: 'BL-2026-IT-03', label: 'BL-2026-IT-03 — IT Infrastructure & Connectivity', available_amount: 760000 },
  { id: 4, code: 'BL-2026-CAP-04', label: 'BL-2026-CAP-04 — Commercial Kitchen Capital Assets', available_amount: 600000 }
];

export const budgetLineOptions = budgetLineCatalogue.map((b) => ({
  value: b.code,
  label: b.label
}));

export function getBudgetLineByCodeOrId(codeOrId?: string | number | null): BudgetLineCatalogueItem | undefined {
  if (codeOrId === null || codeOrId === undefined || codeOrId === '') return undefined;
  const raw = String(codeOrId).trim();
  return budgetLineCatalogue.find(
    (b) =>
      b.code === raw ||
      String(b.id) === raw ||
      b.label === raw ||
      raw.startsWith(b.code)
  );
}

// ─── Reactive PO Policy Evaluation Engine (procurement-v4.sql ProcurementPolicyException) ───
export interface PolicyBreachDetection {
  exception_type: PolicyExceptionType;
  title: string;
  description: string;
  requested_amount: number | null;
  available_amount: number | null;
  budget_line_id: number | null;
  budget_line_code: string | null;
  supplier_id: number | null;
}

export interface PolicyEvaluationInput {
  purchase_method_id?: number | null;
  supplier_id?: number | null;
  supplier_name?: string;
  currency_code?: string;
  exchange_rate?: number | null;
  grand_total: number;
  lines: Array<{
    budget_line_code?: string | null;
    budget_line_id?: number | null;
    line_total?: number | string | null;
  }>;
}

export function evaluatePurchaseOrderPolicyBreaches(input: PolicyEvaluationInput): PolicyBreachDetection[] {
  const breaches: PolicyBreachDetection[] = [];
  const currency = input.currency_code || 'ETB';
  const fx = currency === 'ETB' ? 1 : Number(input.exchange_rate) || (currency === 'EUR' ? 139.2 : 128.5);
  const grandTotal = Number(input.grand_total) || 0;
  const grandTotalEtb = Number((grandTotal * fx).toFixed(2));

  // 1. Budget Line Over-Budget Check (`over_budget`)
  const totalsByBudgetCode = new Map<string, number>();
  for (const line of input.lines || []) {
    const matched = getBudgetLineByCodeOrId(line.budget_line_code ?? line.budget_line_id);
    if (!matched) continue;
    const lineValEtb = (Number(line.line_total) || 0) * fx;
    totalsByBudgetCode.set(matched.code, (totalsByBudgetCode.get(matched.code) ?? 0) + lineValEtb);
  }
  for (const [code, requestedEtb] of totalsByBudgetCode.entries()) {
    const budget = getBudgetLineByCodeOrId(code);
    if (!budget) continue;
    if (requestedEtb > budget.available_amount) {
      breaches.push({
        exception_type: 'over_budget',
        title: `Over Budget (${budget.code})`,
        description: `Requested ${formatCurrency(requestedEtb, 'ETB')} vs. Available ${formatCurrency(budget.available_amount, 'ETB')}.`,
        requested_amount: Number(requestedEtb.toFixed(2)),
        available_amount: budget.available_amount,
        budget_line_id: budget.id,
        budget_line_code: budget.code,
        supplier_id: input.supplier_id ?? null
      });
    }
  }

  // 2. Unqualified / Suspended Supplier Check (`unqualified_supplier`)
  if (input.supplier_id) {
    const meta = getSupplierMetadata(input.supplier_id, input.supplier_name);
    if (meta.eligibilityStatus && meta.eligibilityStatus !== 'active') {
      breaches.push({
        exception_type: 'unqualified_supplier',
        title: 'Unqualified Supplier',
        description: `${meta.name} is "${meta.eligibilityStatus}" and requires a waiver.`,
        requested_amount: null,
        available_amount: null,
        budget_line_id: null,
        budget_line_code: null,
        supplier_id: input.supplier_id
      });
    }
  }

  // 3. Purchase Method Threshold Band Check (`threshold_override`)
  if (input.purchase_method_id && grandTotalEtb > 0) {
    const check = checkMethodThresholdCompliance(input.purchase_method_id, grandTotalEtb);
    if (!check.compliant && check.warning) {
      const band = thresholdBandsStore.value.find(
        (b) => b.state === 'active' && b.purchase_method_id === input.purchase_method_id
      );
      breaches.push({
        exception_type: 'threshold_override',
        title: 'Threshold Override',
        description: band?.maximum_amount
          ? `Order total ${formatCurrency(grandTotalEtb, 'ETB')} exceeds method limit (${formatCurrency(band.maximum_amount, 'ETB')}).`
          : check.warning,
        requested_amount: grandTotalEtb,
        available_amount: band?.maximum_amount ?? null,
        budget_line_id: null,
        budget_line_code: null,
        supplier_id: input.supplier_id ?? null
      });
    }
  }

  return breaches;
}

export function isPolicyExceptionActiveApproved(
  pex: ProcurementPolicyExceptionRecord,
  todayStr?: string
): boolean {
  if (pex.status !== 'approved' || pex.state !== 'active') return false;
  if (!pex.expires_at) return true;
  const today = todayStr || new Date().toISOString().slice(0, 10);
  return pex.expires_at >= today;
}

export function getBlockingPolicyBreachesForPo(
  po: PurchaseOrderRecord,
  todayStr?: string
): PolicyBreachDetection[] {
  const detected = evaluatePurchaseOrderPolicyBreaches({
    purchase_method_id: po.purchase_method_id,
    supplier_id: po.supplier_id,
    supplier_name: po.supplier_name,
    currency_code: po.currency_code,
    exchange_rate: po.exchange_rate,
    grand_total: po.grand_total,
    lines: po.lines || []
  });

  const existing = po.policy_exceptions || [];
  const blocking = detected.filter((breach) => {
    const hasApprovedWaiver = existing.some((pex) => {
      if (!isPolicyExceptionActiveApproved(pex, todayStr)) return false;
      if (pex.exception_type !== breach.exception_type) return false;
      if (breach.exception_type === 'over_budget' && breach.budget_line_id && pex.budget_line_id) {
        return pex.budget_line_id === breach.budget_line_id;
      }
      return true;
    });
    return !hasApprovedWaiver;
  });

  // Also flag any submitted/draft waiver explicitly attached to the PO that has not yet been approved
  for (const pex of existing) {
    if (pex.state !== 'active' || pex.status !== 'submitted') continue;
    const alreadyListed = blocking.some((b) => b.exception_type === pex.exception_type);
    const coveredByApproved = existing.some(
      (other) => other.exception_type === pex.exception_type && isPolicyExceptionActiveApproved(other, todayStr)
    );
    if (!alreadyListed && !coveredByApproved) {
      const label = policyExceptionTypeOptions.find((o) => o.value === pex.exception_type)?.label || pex.exception_type;
      blocking.push({
        exception_type: pex.exception_type,
        title: `${label} · ${pex.exception_number} Pending`,
        description: pex.requested_amount
          ? `Requested ${formatCurrency(pex.requested_amount, po.currency_code)}${pex.available_amount ? ` vs. Available ${formatCurrency(pex.available_amount, po.currency_code)}` : ''} — approve ${pex.exception_number} to proceed.`
          : `Approve ${pex.exception_number} to proceed.`,
        requested_amount: pex.requested_amount ?? null,
        available_amount: pex.available_amount ?? null,
        budget_line_id: pex.budget_line_id ?? null,
        budget_line_code: pex.budget_line_code ?? null,
        supplier_id: pex.supplier_id ?? po.supplier_id
      });
    }
  }

  return blocking;
}

export function getNextPolicyExceptionNumber(): string {
  let maxNum = 14;
  for (const po of purchaseOrdersStore.value) {
    for (const pex of po.policy_exceptions || []) {
      const m = pex.exception_number.match(/(\d+)$/);
      if (m) maxNum = Math.max(maxNum, Number(m[1]));
    }
  }
  return `PEX-${String(maxNum + 1).padStart(4, '0')}`;
}

export const costCenterOptions = [
  { value: 'CC-120', label: 'CC-120 — Culinary & Banqueting Operations' },
  { value: 'CC-140', label: 'CC-140 — Housekeeping & Facility Maintenance' },
  { value: 'CC-200', label: 'CC-200 — Corporate HQ Administration' },
  { value: 'CC-250', label: 'CC-250 — Engineering & Plant Services' }
];

export const projectDimensionOptions = [
  { value: 'PRJ-2026-BANQ', label: 'PRJ-2026-BANQ — Grand Ballroom Kitchen Upgrade' },
  { value: 'PRJ-2026-TWRB', label: 'PRJ-2026-TWRB — Tower B Renovation Phase II' },
  { value: 'PRJ-2026-NET', label: 'PRJ-2026-NET — Campus Fiber Modernization' }
];

export const assetCategoryOptions = [
  { value: 'Commercial Kitchen Machinery', label: 'Commercial Kitchen Machinery' },
  { value: 'Industrial Laundry Equipment', label: 'Industrial Laundry Equipment' },
  { value: 'IT Hardware & Networking', label: 'IT Hardware & Networking' },
  { value: 'Cold Chain & Refrigeration', label: 'Cold Chain & Refrigeration' }
];

export const contractMilestoneOptions = [
  { value: '1', label: 'MS-01 — Mobilization & Site Handover' },
  { value: '2', label: 'MS-02 — Delivery & Installation Verification' },
  { value: '3', label: 'MS-03 — Final Commissioning & Warranty Start' }
];

export const custodianEmployeeOptions = [
  { value: 'Hanna Girma', label: 'Hanna Girma (EMP-0088)' },
  { value: 'Yonas Alemu', label: 'Yonas Alemu (EMP-0090)' },
  { value: 'Abebe Kassa', label: 'Abebe Kassa (EMP-0092)' },
  { value: 'Meseret Tadesse', label: 'Meseret Tadesse (EMP-0091)' }
];

export const deliveryLocationAddressMap: Record<string, string> = {
  '40': 'Main Store 40, Central Receiving Dock B, Taitu Street, Addis Ababa',
  '41': 'F&B Store 41, Branch Dry Goods Bay 2, Taitu Street, Addis Ababa',
  '42': 'Cold Room 42, Perishables Chiller Wing, Taitu Street, Addis Ababa',
  '43': 'Housekeeping Central Store 43, Service Wing Gate C, Addis Ababa'
};

export const currencyOptions = [
  { value: 'ETB', label: 'ETB' },
  { value: 'USD', label: 'USD' },
  { value: 'EUR', label: 'EUR' }
];

export const supplierOptions = [
  { value: '501', label: 'Ethio Telecom' },
  { value: '502', label: 'Shoa Supermarket' },
  { value: '503', label: 'Siemens AG' },
  { value: '540', label: 'Queens Supermarket' }
];

export const agreementTypeOptions = [
  { value: 'rate_contract', label: 'Rate Contract' },
  { value: 'quantity_contract', label: 'Quantity Contract' },
  { value: 'value_contract', label: 'Value Contract' },
  { value: 'call_off', label: 'Call-Off Order' }
];

export const purchaseOrderStatusOptions = [
  { value: 'draft', label: 'Draft' },
  { value: 'pending_approval', label: 'Pending Approval' },
  { value: 'approved', label: 'Approved' },
  { value: 'issued', label: 'Issued to Supplier' },
  { value: 'acknowledged', label: 'Acknowledged' },
  { value: 'partially_received', label: 'Partially Received' },
  { value: 'fully_received', label: 'Fully Received' },
  { value: 'partially_invoiced', label: 'Partially Invoiced' },
  { value: 'closed', label: 'Closed' },
  { value: 'short_closed', label: 'Short Closed' },
  { value: 'cancelled', label: 'Cancelled' }
];

export const agreementStatusOptions = [
  { value: 'draft', label: 'Draft' },
  { value: 'approved', label: 'Approved' },
  { value: 'active', label: 'In Effect' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'exhausted', label: 'Exhausted' },
  { value: 'expired', label: 'Expired' },
  { value: 'closed', label: 'Closed' },
  { value: 'cancelled', label: 'Cancelled' }
];

export const originOptions = [
  { value: 'local', label: 'Local Sourcing' },
  { value: 'foreign', label: 'Foreign (Import Order)' }
];

export const procurementUnitOptions = [
  { value: '1', label: 'Central Procurement Directorate' },
  { value: '2', label: 'Branch Hotel Buying Desk' },
  { value: '3', label: 'IT & Infrastructure Procurement' },
  { value: '4', label: 'Food & Culinary Supply Desk' }
];

export const procurementCategoryOptions = [
  { value: '1', label: 'Kitchen & Culinary Consumables' },
  { value: '2', label: 'Commercial Kitchen Equipment' },
  { value: '3', label: 'Fresh Produce & Dairy' },
  { value: '4', label: 'Stationery & Office Supplies' },
  { value: '5', label: 'Cleaning & Chemical Supplies' },
  { value: '6', label: 'Facility Maintenance Services' }
];

export const purchaseMethodOptions = [
  { value: '1', label: 'Direct Purchase' },
  { value: '2', label: 'Proforma (RFQ)' },
  { value: '3', label: 'Open Competitive Tender' },
  { value: '4', label: 'Restricted (Closed) Tender' },
  { value: '5', label: 'Framework Agreement Call-Off' },
  { value: '6', label: 'Emergency Sourcing' }
];

export const deliveryLocationOptions = [
  { value: '40', label: 'Main Store 40' },
  { value: '41', label: 'F&B Store 41' },
  { value: '42', label: 'Cold Room 42' },
  { value: '43', label: 'Housekeeping Store 43' }
];

export const requestingDepartmentOptions = [
  { value: '12', label: 'Food & Beverage Catering (OU-12)' },
  { value: '14', label: 'Housekeeping & Facilities (OU-14)' },
  { value: '20', label: 'Corporate HQ Operations (OU-20)' },
  { value: '25', label: 'Finance & Logistics (OU-25)' }
];

export const buyerEmployeeOptions = [
  { value: '88', label: 'Hanna Girma (EMP-0088) • Senior Buyer' },
  { value: '90', label: 'Yonas Alemu (EMP-0090) • Procurement Approver' },
  { value: '92', label: 'Abebe Kassa (EMP-0092) • Import Specialist' }
];

export const measurementUnitOptions = [
  { value: 'loaf', label: 'Loaf (Baked Loaves)' },
  { value: 'kg', label: 'Kg (Kilograms)' },
  { value: 'pcs', label: 'Pcs (Pieces)' },
  { value: 'box', label: 'Box (Carton Box)' },
  { value: 'month', label: 'Month (Monthly Billing)' },
  { value: 'litres', label: 'Litres (Liquid Vol)' },
  { value: 'pack', label: 'Pack (Bundled Pack)' }
];

export const poAmendmentTypeOptions = [
  { value: 'quantity', label: 'Quantity Change' },
  { value: 'price', label: 'Unit Price Revision' },
  { value: 'date', label: 'Delivery Date Revision' },
  { value: 'specification', label: 'Specification Update' },
  { value: 'supplier', label: 'Supplier Change (Requires Cancel & Replace)' },
  { value: 'line_add', label: 'Add Order Line' },
  { value: 'line_remove', label: 'Remove Order Line' },
  { value: 'cancellation', label: 'Line / Order Cancellation' }
];

/** Recalculates PurchaseOrder header financial rollups from its active PurchaseOrderLine rows */
export function recalculatePurchaseOrderTotals(po: PurchaseOrderRecord): void {
  const activeLines = (po.lines || []).filter((l) => l.state !== 'inactive' && l.status !== 'cancelled');
  let subtotal = 0;
  let discountTotal = 0;
  let preTaxTotal = 0;
  let taxTotal = 0;

  for (const line of activeLines) {
    const qty = Number(line.ordered_quantity || 0);
    const price = line.is_free_of_charge ? 0 : Number(line.unit_price || 0);
    const gross = qty * price;
    const disc = line.is_free_of_charge ? 0 : Number(line.discount_amount || 0);
    const preTax = Math.max(0, gross - disc);
    const tax = line.is_free_of_charge ? 0 : Number(line.tax_amount || 0);
    subtotal += gross;
    discountTotal += disc;
    preTaxTotal += preTax;
    taxTotal += tax;
  }

  // Re-evaluate withholding per line & header when PO carries a withhold_rule_id
  const rule = po.withhold_rule_id ? getWithholdRuleById(po.withhold_rule_id) : undefined;
  let withholdingTotal = 0;
  if (rule) {
    const applies = po.currency_code !== 'ETB' || preTaxTotal >= rule.minThresholdEtb;
    for (const line of activeLines) {
      if (line.is_free_of_charge || !applies) {
        line.withholding_amount = 0;
      } else {
        const wht = Number((((Number(line.pre_tax_amount || 0)) * rule.percent) / 100).toFixed(2));
        line.withholding_amount = wht;
        withholdingTotal += wht;
      }
    }
  } else {
    withholdingTotal = activeLines.reduce((sum, l) => sum + Number(l.withholding_amount || 0), 0);
  }

  const freight = Number(po.freight_amount || 0);
  const other = Number(po.other_charges || 0);
  const grandTotal = Math.max(0, subtotal - discountTotal + taxTotal + freight + other);

  po.subtotal = Number(subtotal.toFixed(2));
  po.discount_total = Number(discountTotal.toFixed(2));
  po.tax_total = Number(taxTotal.toFixed(2));
  po.withholding_total = Number(withholdingTotal.toFixed(2));
  po.grand_total = Number(grandTotal.toFixed(2));
  if (po.advance_percent && po.advance_percent > 0) {
    po.advance_amount = Number(((po.grand_total * po.advance_percent) / 100).toFixed(2));
  }
}

export const deliveryScheduleStatusOptions = [
  { value: 'pending', label: 'Pending Delivery' },
  { value: 'partially_delivered', label: 'Partially Delivered' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'cancelled', label: 'Cancelled' }
];

export const poEventTypeOptions = [
  { value: 'accepted', label: 'Order Accepted (Clean)' },
  { value: 'accepted_with_changes', label: 'Accepted with Changes' },
  { value: 'query', label: 'Clarification Query' },
  { value: 'rejected', label: 'Order Rejected by Supplier' },
  { value: 'in_production', label: 'In Production / Manufacturing' },
  { value: 'ready_for_dispatch', label: 'Ready for Dispatch' },
  { value: 'dispatched', label: 'Goods Dispatched' },
  { value: 'in_transit', label: 'In Transit' },
  { value: 'at_port', label: 'At Port / Dry Port' },
  { value: 'under_customs', label: 'Under Customs Clearance' },
  { value: 'arrived', label: 'Arrived at Destination' },
  { value: 'delayed', label: 'Shipment Delayed' },
  { value: 'other', label: 'Other Milestone' }
];

export const policyExceptionTypeOptions = [
  { value: 'over_budget', label: 'Over Budget' },
  { value: 'unplanned_purchase', label: 'Unplanned Purchase' },
  { value: 'threshold_override', label: 'Threshold Override' },
  { value: 'single_source', label: 'Single Source' },
  { value: 'below_minimum_quotations', label: 'Below Minimum Quotations' },
  { value: 'sod_override', label: 'Segregation of Duties Override' },
  { value: 'unqualified_supplier', label: 'Unqualified Supplier' },
  { value: 'missing_document', label: 'Missing Document' },
  { value: 'late_approval', label: 'Late Approval' },
  { value: 'backdated_document', label: 'Backdated Document' }
];

export const policyExceptionStatusOptions = [
  { value: 'draft', label: 'Draft' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'expired', label: 'Expired' },
  { value: 'cancelled', label: 'Cancelled' }
];

// ─── Formatters & Semantic Badge Helpers (AGENTS.md & QMT Tokens) ───

export function formatCurrency(amount?: number | null, currency = 'ETB'): string {
  const n = Number(amount ?? 0);
  const safe = Number.isFinite(n) ? n : 0;
  return `${currency} ${safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

export function formatNumber(val?: number | null): string {
  const n = Number(val ?? 0);
  const safe = Number.isFinite(n) ? n : 0;
  return safe.toLocaleString('en-US');
}

export function formatDateMedium(dateStr?: string | null): string {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${d.getDate().toString().padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}`;
  } catch {
    return dateStr;
  }
}

export function formatCompactCurrency(val?: number | null, currency = 'ETB'): string {
  const n = Number(val ?? 0);
  const safe = Number.isFinite(n) ? n : 0;
  if (safe >= 1_000_000) {
    const m = (safe / 1_000_000).toFixed(1);
    return `${m.endsWith('.0') ? m.slice(0, -2) : m} M`;
  }
  if (safe >= 1_000) {
    const k = (safe / 1_000).toFixed(0);
    return `${k} K`;
  }
  return `${safe.toLocaleString('en-US')}`;
}

export function getPoStatusBadgeColor(status: PurchaseOrderStatus): BadgeColor {
  switch (status) {
    case 'issued':
      return 'success';
    case 'approved':
      return 'indigo';
    case 'acknowledged':
    case 'partially_received':
      return 'blue';
    case 'fully_received':
      return 'success';
    case 'pending_approval':
      return 'warning';
    case 'draft':
      return 'purple';
    case 'short_closed':
    case 'cancelled':
      return 'error';
    case 'closed':
      return 'indigo';
    case 'partially_invoiced':
      return 'blue';
    default:
      return 'primary';
  }
}

export function getPoStatusLabel(status: PurchaseOrderStatus): string {
  return purchaseOrderStatusOptions.find((o) => o.value === status)?.label ?? status;
}

export function getAgreementStatusBadgeColor(status: AgreementStatus): BadgeColor {
  switch (status) {
    case 'active':
      return 'success';
    case 'approved':
      return 'primary';
    case 'suspended':
      return 'warning';
    case 'exhausted':
      return 'orange';
    case 'closed':
      return 'indigo';
    case 'expired':
    case 'cancelled':
      return 'error';
    case 'draft':
      return 'purple';
    default:
      return 'primary';
  }
}

export function getAgreementStatusLabel(status: AgreementStatus): string {
  return agreementStatusOptions.find((o) => o.value === status)?.label ?? status;
}

// Active functional lookups MUST NOT use inactive gray (AGENTS.md rule)
export function getAgreementTypeBadgeColor(type: AgreementType): BadgeColor {
  switch (type) {
    case 'rate_contract':
      return 'indigo';
    case 'quantity_contract':
      return 'blue';
    case 'value_contract':
      return 'purple';
    case 'call_off':
      return 'primary';
    default:
      return 'blue';
  }
}

export function getAgreementTypeLabel(type: AgreementType): string {
  switch (type) {
    case 'rate_contract':
      return 'Rate Contract';
    case 'quantity_contract':
      return 'Quantity';
    case 'value_contract':
      return 'Value';
    case 'call_off':
      return 'Call-Off';
    default:
      return type;
  }
}

export function getOriginBadgeColor(origin: ProcurementOrigin): BadgeColor {
  return origin === 'foreign' ? 'purple' : 'blue';
}

// ─── Initial Seed Data (Directly Mirroring procurement-v4.sql lines 1803–1832 & 1895–1957) ───

export const initialFrameworkAgreements: FrameworkAgreementRecord[] = [
  {
    id: 800,
    uuid: 'fa-800-bakery',
    agreement_number: 'FA-2026-007',
    title: 'Bakery Supply 2026/27',
    agreement_type: 'quantity_contract',
    supplier_id: 501,
    supplier_name: 'Ethio Telecom',
    procurement_unit_id: 1,
    unit_name: 'Central Procurement Directorate',
    entity_id: 1,
    entity_name: 'Haleta Hospitality Group HQ',
    procurement_category_id: 10,
    category_name: 'Food & Beverage Supplies',
    valid_from: '2026-07-01',
    valid_to: '2027-06-30',
    ceiling_amount: 2500000,
    ceiling_quantity: 72000,
    minimum_call_off_amount: 25000,
    maximum_call_off_amount: 500000,
    currency_id: 1,
    currency_code: 'ETB',
    price_revision_allowed: false,
    price_revision_note: null,
    auto_renew: true,
    renewal_notice_days: 60,
    terms: 'Daily morning delivery to Central Store 40; payment within 30 days of accepted invoice.',
    closed_at: null,
    award_recommendation_id: 901,
    award_recommendation_number: 'AWD-2026-004',
    procurement_contract_id: 12,
    procurement_contract_number: 'CT-2026-012',
    payment_term_id: 3,
    document_id: 7001,
    status: 'active',
    state: 'active',
    approvals: [
      {
        id: 1,
        document_id: 7001,
        step_order: 1,
        step_name: 'Procurement Unit Review',
        approver_name: 'Yonas Alemu',
        approver_role: 'Unit Approver',
        decision: 'approved',
        decided_at: '2026-06-24 10:15',
        remark: 'Price book verified against AWD-2026-004 evaluation sheet.'
      },
      {
        id: 2,
        document_id: 7001,
        step_order: 2,
        step_name: 'Finance & Commercial Sign-Off',
        approver_name: 'Marta Tadesse',
        approver_role: 'Head of Procurement',
        decision: 'approved',
        decided_at: '2026-06-28 14:40',
        remark: 'Approved for FY 2026/27 multi-branch call-off releases.'
      }
    ],
    document_files: [
      {
        id: 9001,
        document_id: 7001,
        file_name: 'FA-2026-007_Signed_Framework_Agreement.pdf',
        file_size: 1488976,
        mime_type: 'application/pdf',
        uploaded_by: 'Yonas Alemu',
        uploaded_at: '2026-06-28 15:20'
      },
      {
        id: 9002,
        document_id: 7001,
        file_name: 'FA-2026-007_Bakery_Price_Book_Annex_A.pdf',
        file_size: 493568,
        mime_type: 'application/pdf',
        uploaded_by: 'Yonas Alemu',
        uploaded_at: '2026-06-28 15:22'
      }
    ],
    document_signatures: [
      {
        id: 9101,
        document_id: 7001,
        signer_name: 'Marta Tadesse',
        signer_title: 'Head of Procurement',
        party: 'buyer',
        status: 'signed',
        signed_at: '2026-06-28 15:10',
        remark: 'Countersigned on behalf of Haleta Hospitality Group HQ.'
      },
      {
        id: 9102,
        document_id: 7001,
        signer_name: 'Dawit Bekele',
        signer_title: 'Key Account Director',
        party: 'supplier',
        status: 'signed',
        signed_at: '2026-06-29 09:45',
        remark: 'Accepted fixed bakery unit rates for FY 2026/27.'
      }
    ],
    lines: [
      {
        id: 1,
        framework_agreement_id: 800,
        line_number: 1,
        description: 'White Toast Loaf',
        product_id: 101,
        measurement_id: 1,
        measurement_unit: 'loaf',
        agreed_unit_price: 32.0,
        minimum_quantity: 500,
        maximum_quantity: 60000,
        committed_quantity: 60000,
        consumed_quantity: 42000,
        lead_time_days: 1,
        tax_rate_id: 1,
        tax_rate_percent: 15,
        state: 'active'
      },
      {
        id: 2,
        framework_agreement_id: 800,
        line_number: 2,
        description: 'Bread Roll Pack',
        product_id: 102,
        measurement_id: 2,
        measurement_unit: 'pack',
        agreed_unit_price: 12.0,
        minimum_quantity: 100,
        maximum_quantity: 12000,
        committed_quantity: 12000,
        consumed_quantity: 4800,
        lead_time_days: 1,
        tax_rate_id: 1,
        tax_rate_percent: 15,
        state: 'active'
      }
    ]
  },
  {
    id: 801,
    uuid: 'fa-801-cleaning',
    agreement_number: 'FA-2026-008',
    title: 'Facility Cleaning SLA',
    agreement_type: 'rate_contract',
    supplier_id: 540,
    supplier_name: 'Queens Supermarket',
    procurement_unit_id: 2,
    unit_name: 'Branch Hotel Buying Desk',
    entity_id: 2,
    entity_name: 'Sheraton Ethiopia',
    procurement_category_id: 30,
    category_name: 'Cleaning Services',
    valid_from: '2026-07-01',
    valid_to: '2027-06-30',
    ceiling_amount: null,
    ceiling_quantity: null,
    minimum_call_off_amount: 80000,
    maximum_call_off_amount: 300000,
    currency_id: 1,
    currency_code: 'ETB',
    price_revision_allowed: true,
    price_revision_note: 'Annual CPI indexation capped at 8% upon 30 days written notice.',
    auto_renew: false,
    renewal_notice_days: null,
    terms: 'Monthly kitchen and duct maintenance with certified bio-safety standards.',
    closed_at: null,
    award_recommendation_id: null,
    award_recommendation_number: null,
    procurement_contract_id: null,
    procurement_contract_number: null,
    payment_term_id: 3,
    document_id: 7002,
    status: 'active',
    state: 'active',
    approvals: [
      {
        id: 3,
        document_id: 7002,
        step_order: 1,
        step_name: 'Procurement Unit Review',
        approver_name: 'Yonas Alemu',
        approver_role: 'Unit Approver',
        decision: 'approved',
        decided_at: '2026-06-25 09:30',
        remark: 'Rate card verified against SLA schedule.'
      }
    ],
    document_files: [
      {
        id: 9003,
        document_id: 7002,
        file_name: 'FA-2026-008_Cleaning_Rate_Agreement.pdf',
        file_size: 1237320,
        mime_type: 'application/pdf',
        uploaded_by: 'Selamawit Girma',
        uploaded_at: '2026-06-26 14:15'
      },
      {
        id: 9004,
        document_id: 7002,
        file_name: 'FA-2026-008_BioSafety_SLA_Schedule.pdf',
        file_size: 629760,
        mime_type: 'application/pdf',
        uploaded_by: 'Selamawit Girma',
        uploaded_at: '2026-06-26 14:17'
      }
    ],
    document_signatures: [
      {
        id: 9103,
        document_id: 7002,
        signer_name: 'Selamawit Girma',
        signer_title: 'Operations Procurement Lead',
        party: 'buyer',
        status: 'signed',
        signed_at: '2026-06-25 11:20',
        remark: 'Approved branch hotel sanitation rate schedule.'
      },
      {
        id: 9104,
        document_id: 7002,
        signer_name: 'Henok Tesfaye',
        signer_title: 'Managing Director',
        party: 'supplier',
        status: 'signed',
        signed_at: '2026-06-26 14:05',
        remark: 'Confirmed monthly SLA compliance and CPI indexation cap.'
      }
    ],
    lines: [
      {
        id: 3,
        framework_agreement_id: 801,
        line_number: 1,
        description: 'Kitchen Sanitization',
        product_id: 201,
        measurement_id: 6,
        measurement_unit: 'month',
        agreed_unit_price: 88000.0,
        minimum_quantity: 1,
        maximum_quantity: 12,
        committed_quantity: 12,
        consumed_quantity: 6,
        lead_time_days: 7,
        tax_rate_id: 1,
        tax_rate_percent: 15,
        state: 'active'
      }
    ]
  },
  {
    id: 802,
    uuid: 'fa-802-telecom',
    agreement_number: 'FA-2026-009',
    title: 'Corporate Fiber Link',
    agreement_type: 'value_contract',
    supplier_id: 501,
    supplier_name: 'Ethio Telecom',
    procurement_unit_id: 1,
    unit_name: 'Central Procurement Directorate',
    entity_id: 1,
    entity_name: 'Haleta Hospitality Group HQ',
    procurement_category_id: 50,
    category_name: 'Office Consumables',
    valid_from: '2026-09-01',
    valid_to: '2027-08-31',
    ceiling_amount: 3200000,
    ceiling_quantity: null,
    minimum_call_off_amount: 50000,
    maximum_call_off_amount: 1000000,
    currency_id: 1,
    currency_code: 'ETB',
    price_revision_allowed: false,
    price_revision_note: null,
    auto_renew: true,
    renewal_notice_days: 60,
    terms: 'SLA uptime guarantee 99.9% with 4-hour MTTR response.',
    closed_at: null,
    award_recommendation_id: null,
    award_recommendation_number: null,
    procurement_contract_id: null,
    procurement_contract_number: null,
    payment_term_id: 3,
    document_id: 7003,
    status: 'approved',
    state: 'active',
    approvals: [
      {
        id: 4,
        document_id: 7003,
        step_order: 1,
        step_name: 'Procurement Unit Review',
        approver_name: 'Yonas Alemu',
        approver_role: 'Unit Approver',
        decision: 'approved',
        decided_at: '2026-08-20 11:20',
        remark: 'Ready for activation on Sep 1.'
      }
    ],
    document_files: [
      {
        id: 9005,
        document_id: 7003,
        file_name: 'FA-2026-009_Dedicated_Fiber_Agreement.pdf',
        file_size: 962560,
        mime_type: 'application/pdf',
        uploaded_by: 'Yonas Alemu',
        uploaded_at: '2026-08-20 13:25'
      }
    ],
    document_signatures: [
      {
        id: 9105,
        document_id: 7003,
        signer_name: 'Marta Tadesse',
        signer_title: 'Head of Procurement',
        party: 'buyer',
        status: 'signed',
        signed_at: '2026-08-20 13:15',
        remark: 'Buyer execution completed; awaiting supplier countersignature.'
      },
      {
        id: 9106,
        document_id: 7003,
        signer_name: 'Dawit Bekele',
        signer_title: 'Enterprise Sales Director',
        party: 'supplier',
        status: 'pending',
        signed_at: null,
        remark: null
      }
    ],
    lines: [
      {
        id: 4,
        framework_agreement_id: 802,
        line_number: 1,
        description: '500 Mbps Fiber Link',
        product_id: 301,
        measurement_id: 6,
        measurement_unit: 'month',
        agreed_unit_price: 185000.0,
        minimum_quantity: 1,
        maximum_quantity: 12,
        committed_quantity: 12,
        consumed_quantity: 0,
        lead_time_days: 14,
        tax_rate_id: 1,
        tax_rate_percent: 15,
        state: 'active'
      }
    ]
  },
  {
    id: 803,
    uuid: 'fa-803-hygiene',
    agreement_number: 'FA-2026-010',
    title: 'Hygiene Consumables',
    agreement_type: 'value_contract',
    supplier_id: 503,
    supplier_name: 'Siemens AG',
    procurement_unit_id: 2,
    unit_name: 'Branch Hotel Buying Desk',
    entity_id: 2,
    entity_name: 'Sheraton Ethiopia',
    procurement_category_id: 30,
    category_name: 'Cleaning Services',
    valid_from: '2026-01-01',
    valid_to: '2026-12-31',
    ceiling_amount: 850000,
    ceiling_quantity: null,
    minimum_call_off_amount: 15000,
    maximum_call_off_amount: 200000,
    currency_id: 1,
    currency_code: 'ETB',
    price_revision_allowed: false,
    price_revision_note: null,
    auto_renew: false,
    renewal_notice_days: null,
    terms: 'Fixed unit pricing for bleach, floor detergent and hand sanitizers.',
    closed_at: null,
    award_recommendation_id: null,
    award_recommendation_number: null,
    procurement_contract_id: null,
    procurement_contract_number: null,
    payment_term_id: 3,
    document_id: 7004,
    status: 'exhausted',
    state: 'inactive',
    approvals: [
      {
        id: 5,
        document_id: 7004,
        step_order: 1,
        step_name: 'Procurement Unit Review',
        approver_name: 'Yonas Alemu',
        approver_role: 'Unit Approver',
        decision: 'approved',
        decided_at: '2025-12-22 16:10',
        remark: 'Approved for annual housekeeping replenishment.'
      }
    ],
    document_files: [
      {
        id: 9006,
        document_id: 7004,
        file_name: 'FA-2026-010_Hygiene_Supply_Framework.pdf',
        file_size: 896000,
        mime_type: 'application/pdf',
        uploaded_by: 'Yonas Alemu',
        uploaded_at: '2025-12-24 16:45'
      }
    ],
    document_signatures: [
      {
        id: 9107,
        document_id: 7004,
        signer_name: 'Yonas Alemu',
        signer_title: 'Procurement Unit Manager',
        party: 'buyer',
        status: 'signed',
        signed_at: '2025-12-23 10:00',
        remark: 'Signed for FY 2026 housekeeping consumables.'
      },
      {
        id: 9108,
        document_id: 7004,
        signer_name: 'Ahmed Nur',
        signer_title: 'Commercial Director',
        party: 'supplier',
        status: 'signed',
        signed_at: '2025-12-24 16:30',
        remark: 'Countersigned and archived.'
      }
    ],
    lines: [
      {
        id: 5,
        framework_agreement_id: 803,
        line_number: 1,
        description: 'Floor Sanitizer 25L',
        product_id: 202,
        measurement_id: 7,
        measurement_unit: 'litres',
        agreed_unit_price: 145.0,
        minimum_quantity: 50,
        maximum_quantity: 5000,
        committed_quantity: 5000,
        consumed_quantity: 5000,
        lead_time_days: 3,
        tax_rate_id: 1,
        tax_rate_percent: 15,
        state: 'active'
      }
    ]
  },
  {
    id: 804,
    uuid: 'fa-804-stationery-draft',
    agreement_number: 'FA-2026-011',
    title: 'Office Stationery',
    agreement_type: 'value_contract',
    supplier_id: 540,
    supplier_name: 'Queens Supermarket',
    procurement_unit_id: 1,
    unit_name: 'Central Procurement Directorate',
    entity_id: 1,
    entity_name: 'Haleta Hospitality Group HQ',
    procurement_category_id: 50,
    category_name: 'Office Consumables',
    valid_from: '2026-12-01',
    valid_to: '2027-11-30',
    ceiling_amount: 1200000,
    ceiling_quantity: null,
    minimum_call_off_amount: 10000,
    maximum_call_off_amount: 250000,
    currency_id: 1,
    currency_code: 'ETB',
    price_revision_allowed: true,
    price_revision_note: 'Quarterly paper pulp index review if variance exceeds 10%.',
    auto_renew: true,
    renewal_notice_days: 30,
    terms: '48-hour delivery to HQ and branch offices; defective cartons replaced free of charge.',
    closed_at: null,
    award_recommendation_id: null,
    award_recommendation_number: null,
    procurement_contract_id: null,
    procurement_contract_number: null,
    payment_term_id: 3,
    document_id: 7005,
    status: 'draft',
    state: 'active',
    approvals: [
      {
        id: 6,
        document_id: 7005,
        step_order: 1,
        step_name: 'Procurement Unit Review',
        approver_name: 'Yonas Alemu',
        approver_role: 'Unit Approver',
        decision: 'pending',
        decided_at: null,
        remark: null
      },
      {
        id: 7,
        document_id: 7005,
        step_order: 2,
        step_name: 'Head of Procurement Sign-Off',
        approver_name: 'Marta Tadesse',
        approver_role: 'Head of Procurement',
        decision: 'pending',
        decided_at: null,
        remark: null
      }
    ],
    document_files: [
      {
        id: 9007,
        document_id: 7005,
        file_name: 'FA-2026-011_Stationery_Price_Schedule_Draft.pdf',
        file_size: 319488,
        mime_type: 'application/pdf',
        uploaded_by: 'Yonas Alemu',
        uploaded_at: '2026-11-28 09:15'
      }
    ],
    document_signatures: [
      {
        id: 9109,
        document_id: 7005,
        signer_name: 'Marta Tadesse',
        signer_title: 'Head of Procurement',
        party: 'buyer',
        status: 'pending',
        signed_at: null,
        remark: null
      },
      {
        id: 9110,
        document_id: 7005,
        signer_name: 'Bereket Kassahun',
        signer_title: 'Corporate Sales Manager',
        party: 'supplier',
        status: 'pending',
        signed_at: null,
        remark: null
      }
    ],
    lines: [
      {
        id: 6,
        framework_agreement_id: 804,
        line_number: 1,
        description: 'A4 Paper Carton',
        product_id: 501,
        measurement_id: 5,
        measurement_unit: 'box',
        agreed_unit_price: 2450.0,
        minimum_quantity: 10,
        maximum_quantity: 400,
        committed_quantity: 400,
        consumed_quantity: 0,
        lead_time_days: 2,
        tax_rate_id: 1,
        tax_rate_percent: 15,
        state: 'active'
      }
    ]
  }
];

export const initialPurchaseOrders: PurchaseOrderRecord[] = [
  {
    id: 455,
    uuid: 'po-455-bakery-calloff',
    order_number: 'PO-2026-0455',
    revision_number: 0,
    order_date: '2026-07-12',
    expected_delivery_date: '2026-12-12',
    promised_delivery_date: '2026-12-12',
    supplier_id: 501,
    supplier_name: 'Ethio Telecom',
    supplier_code: 'SUP-501',
    procurement_unit_id: 1,
    unit_name: 'Central Procurement Directorate',
    entity_id: 1,
    entity_name: 'Haleta Hospitality Group HQ',
    procurement_category_id: 10,
    category_name: 'Food & Beverage Supplies',
    purchase_method_id: 5,
    purchase_method_name: 'Framework Agreement Call-Off',
    framework_agreement_id: 800,
    framework_agreement_number: 'FA-2026-007',
    procurement_contract_id: 12,
    procurement_contract_number: 'CT-2026-012',
    budget_commitment_id: 'BC-2026-0455',
    supplier_prepayment_id: null,
    withhold_rule_id: 1,
    withhold_rule_name: 'WHT-2% — Standard Goods & Services (>10,000 ETB)',
    origin: 'local',
    currency_code: 'ETB',
    other_charges: 0,
    withholding_total: 22080,
    subtotal: 1104000.0,
    discount_total: 0.0,
    tax_total: 165600.0,
    grand_total: 1269600.0,
    requires_inspection: true,
    delivery_location_id: 40,
    delivery_location_name: 'Main Store 40',
    delivery_address_snapshot: 'Main Store 40, Central Receiving Dock B, Taitu Street, Addis Ababa',
    requesting_organization_unit_id: 12,
    requesting_department_name: 'Food & Beverage Catering (OU-12)',
    buyer_employee_id: 88,
    buyer_name: 'Hanna Girma',
    supplier_reference: 'ABF-ORD-9844',
    delivery_terms: 'Direct delivery at loading bay door 2 between 05:00 and 06:30.',
    payment_terms_text: 'Net 30 days after GRN acceptance.',
    warranty_terms: 'Same-day replacement guaranteed for stale, underweight, or damaged bakery batches.',
    issued_at: '2026-07-14',
    acknowledged_at: '2026-07-15',
    closed_at: null,
    cancelled_at: null,
    notes: 'Primary Q1/Q2 call-off against Framework FA-2026-007 for HQ banqueting supply.',
    status: 'issued',
    state: 'active',
    lines: [
      {
        id: 101,
        purchase_order_id: 455,
        line_number: 1,
        description: 'White Toast Loaf',
        product_id: 101,
        measurement_unit: 'loaf',
        ordered_quantity: 34500,
        unit_price: 32.0,
        discount_percent: 0,
        discount_amount: 0,
        pre_tax_amount: 1104000.0,
        tax_rate_percent: 15,
        tax_amount: 165600.0,
        line_total: 1269600.0,
        received_quantity: 22000,
        accepted_quantity: 21800,
        rejected_quantity: 200,
        invoiced_quantity: 20000,
        required_date: '2026-12-12',
        status: 'partially_received',
        state: 'active'
      }
    ],
    delivery_schedules: [],
    events: [],
    event_lines: [],
    policy_exceptions: []
  },
  {
    id: 468,
    uuid: 'po-468-bakery-branch',
    order_number: 'PO-2026-0468',
    revision_number: 0,
    order_date: '2026-09-05',
    expected_delivery_date: '2026-12-20',
    promised_delivery_date: '2026-12-20',
    supplier_id: 501,
    supplier_name: 'Ethio Telecom',
    supplier_code: 'SUP-501',
    procurement_unit_id: 2,
    unit_name: 'Branch Hotel Buying Desk',
    entity_id: 2,
    entity_name: 'Sheraton Ethiopia',
    procurement_category_id: 10,
    category_name: 'Food & Beverage Supplies',
    purchase_method_id: 5,
    purchase_method_name: 'Framework Agreement Call-Off',
    framework_agreement_id: 800,
    framework_agreement_number: 'FA-2026-007',
    procurement_contract_id: 12,
    procurement_contract_number: 'CT-2026-012',
    budget_commitment_id: 'BC-2026-0468',
    supplier_prepayment_id: null,
    withhold_rule_id: 1,
    withhold_rule_name: 'WHT-2% — Standard Goods & Services (>10,000 ETB)',
    origin: 'local',
    currency_code: 'ETB',
    other_charges: 0,
    withholding_total: 5952,
    subtotal: 297600.0,
    discount_total: 0.0,
    tax_total: 44640.0,
    grand_total: 342240.0,
    requires_inspection: true,
    delivery_location_id: 41,
    delivery_location_name: 'F&B Store 41',
    delivery_address_snapshot: 'Sheraton Ethiopia Receiving Gate, Addis Ababa',
    requesting_organization_unit_id: 12,
    requesting_department_name: 'Food & Beverage Catering (OU-12)',
    buyer_employee_id: 88,
    buyer_name: 'Hanna Girma',
    supplier_reference: 'ABF-ORD-9910',
    delivery_terms: 'Daily morning branch drop-off.',
    payment_terms_text: 'Net 30 days.',
    warranty_terms: 'Same-day replacement.',
    issued_at: '2026-09-06',
    acknowledged_at: '2026-09-06',
    closed_at: null,
    cancelled_at: null,
    notes: 'Branch hotel call-off for loaves and artisan bread rolls.',
    status: 'acknowledged',
    state: 'active',
    lines: [
      {
        id: 4681,
        purchase_order_id: 468,
        line_number: 1,
        description: 'White Toast Loaf',
        product_id: 101,
        measurement_unit: 'loaf',
        ordered_quantity: 7500,
        unit_price: 32.0,
        discount_percent: 0,
        discount_amount: 0,
        pre_tax_amount: 240000.0,
        tax_rate_percent: 15,
        tax_amount: 36000.0,
        line_total: 276000.0,
        received_quantity: 4000,
        accepted_quantity: 4000,
        rejected_quantity: 0,
        invoiced_quantity: 4000,
        required_date: '2026-12-20',
        status: 'partially_received',
        state: 'active'
      },
      {
        id: 4682,
        purchase_order_id: 468,
        line_number: 2,
        description: 'Bread Roll Pack',
        product_id: 102,
        measurement_unit: 'pack',
        ordered_quantity: 4800,
        unit_price: 12.0,
        discount_percent: 0,
        discount_amount: 0,
        pre_tax_amount: 57600.0,
        tax_rate_percent: 15,
        tax_amount: 8640.0,
        line_total: 66240.0,
        received_quantity: 2400,
        accepted_quantity: 2400,
        rejected_quantity: 0,
        invoiced_quantity: 2400,
        required_date: '2026-12-20',
        status: 'partially_received',
        state: 'active'
      }
    ],
    delivery_schedules: [],
    events: [],
    event_lines: [],
    policy_exceptions: []
  },
  {
    id: 474,
    uuid: 'po-474-bakery-pipeline',
    order_number: 'PO-2026-0474',
    revision_number: 0,
    order_date: '2026-11-24',
    expected_delivery_date: '2027-01-15',
    promised_delivery_date: null,
    supplier_id: 501,
    supplier_name: 'Ethio Telecom',
    supplier_code: 'SUP-501',
    procurement_unit_id: 2,
    unit_name: 'Branch Hotel Buying Desk',
    entity_id: 3,
    entity_name: 'Sheraton Addis Branch',
    procurement_category_id: 10,
    category_name: 'Food & Beverage Supplies',
    purchase_method_id: 5,
    purchase_method_name: 'Framework Agreement Call-Off',
    framework_agreement_id: 800,
    framework_agreement_number: 'FA-2026-007',
    procurement_contract_id: 12,
    procurement_contract_number: 'CT-2026-012',
    budget_commitment_id: 'BC-2026-0474',
    supplier_prepayment_id: null,
    withhold_rule_id: 1,
    withhold_rule_name: 'WHT-2% — Standard Goods & Services (>10,000 ETB)',
    origin: 'local',
    currency_code: 'ETB',
    other_charges: 0,
    withholding_total: 4224,
    subtotal: 211200.0,
    discount_total: 0.0,
    tax_total: 31680.0,
    grand_total: 242880.0,
    requires_inspection: true,
    delivery_location_id: 41,
    delivery_location_name: 'F&B Store 41',
    delivery_address_snapshot: 'Sheraton Addis Branch Kitchen Dock',
    requesting_organization_unit_id: 12,
    requesting_department_name: 'Food & Beverage Catering (OU-12)',
    buyer_employee_id: 88,
    buyer_name: 'Hanna Girma',
    supplier_reference: '',
    delivery_terms: 'Scheduled December holiday surge release.',
    payment_terms_text: 'Net 30 days.',
    warranty_terms: 'Standard.',
    issued_at: null,
    acknowledged_at: null,
    closed_at: null,
    cancelled_at: null,
    notes: 'Pending approval holiday call-off release against FA-2026-007.',
    status: 'pending_approval',
    state: 'active',
    lines: [
      {
        id: 4741,
        purchase_order_id: 474,
        line_number: 1,
        description: 'White Toast Loaf',
        product_id: 101,
        measurement_unit: 'loaf',
        ordered_quantity: 6000,
        unit_price: 32.0,
        discount_percent: 0,
        discount_amount: 0,
        pre_tax_amount: 192000.0,
        tax_rate_percent: 15,
        tax_amount: 28800.0,
        line_total: 220800.0,
        received_quantity: 0,
        accepted_quantity: 0,
        rejected_quantity: 0,
        invoiced_quantity: 0,
        required_date: '2027-01-15',
        budget_line_id: 1,
        budget_line_code: 'BL-2026-FB-01',
        status: 'open',
        state: 'active'
      },
      {
        id: 4742,
        purchase_order_id: 474,
        line_number: 2,
        description: 'Bread Roll Pack',
        product_id: 102,
        measurement_unit: 'pack',
        ordered_quantity: 1600,
        unit_price: 12.0,
        discount_percent: 0,
        discount_amount: 0,
        pre_tax_amount: 19200.0,
        tax_rate_percent: 15,
        tax_amount: 2880.0,
        line_total: 22080.0,
        received_quantity: 0,
        accepted_quantity: 0,
        rejected_quantity: 0,
        invoiced_quantity: 0,
        required_date: '2027-01-15',
        budget_line_id: 1,
        budget_line_code: 'BL-2026-FB-01',
        status: 'open',
        state: 'active'
      }
    ],
    delivery_schedules: [],
    events: [],
    event_lines: [],
    policy_exceptions: [
      {
        id: 701,
        purchase_requisition_id: null,
        rfq_id: null,
        purchase_order_id: 474,
        exception_number: 'PEX-0012',
        exception_type: 'over_budget',
        requested_amount: 242880,
        available_amount: 195000,
        justification: 'December holiday banquet surge requires 47,880 ETB temporary F&B allocation top-up.',
        expires_at: '2027-01-31',
        supplier_id: 501,
        supplier_name: 'Ethio Telecom',
        budget_line_id: 1,
        budget_line_code: 'BL-2026-FB-01',
        document_id: 85012,
        document_files: [],
        status: 'submitted',
        state: 'active'
      }
    ]
  },
  {
    id: 501,
    uuid: 'po-501-machinery-washer',
    order_number: 'PO-2026-0501',
    revision_number: 1,
    order_date: '2026-09-15',
    expected_delivery_date: '2026-10-15',
    promised_delivery_date: '2026-10-20',
    supplier_id: 503,
    supplier_name: 'Siemens AG',
    supplier_code: 'SUP-503',
    procurement_unit_id: 2,
    unit_name: 'Branch Hotel Buying Desk',
    procurement_category_id: 2,
    category_name: 'Commercial Kitchen Equipment',
    purchase_method_id: 2,
    purchase_method_name: 'Proforma (RFQ)',
    framework_agreement_id: null,
    origin: 'foreign',
    currency_code: 'EUR',
    subtotal: 18700.0,
    discount_total: 0.0,
    tax_total: 0.0,
    grand_total: 18700.0,
    requires_inspection: true,
    delivery_location_id: 40,
    delivery_location_name: 'Main Store 40',
    requesting_organization_unit_id: 14,
    requesting_department_name: 'Housekeeping & Facilities (OU-14)',
    buyer_employee_id: 92,
    buyer_name: 'Abebe Kassa',
    supplier_reference: 'SIEM-DE-44912',
    delivery_terms: 'CIP Bole International Airport, freight prepaid.',
    payment_terms_text: '100% Irrevocable Letter of Credit against shipping documents.',
    notes: 'Revision 1: Extended delivery date to Oct 20 upon supplier freight schedule notice.',
    status: 'issued',
    state: 'active',
    lines: [
      {
        id: 201,
        purchase_order_id: 501,
        line_number: 1,
        description: 'Industrial Heavy Duty Washer-Extractor Motor Unit (45kg)',
        product_id: 201,
        measurement_unit: 'pcs',
        ordered_quantity: 3,
        unit_price: 4733.3333,
        discount_percent: 0,
        discount_amount: 0,
        pre_tax_amount: 14200.0,
        tax_rate_percent: 0,
        tax_amount: 0,
        line_total: 14200.0,
        received_quantity: 0,
        accepted_quantity: 0,
        rejected_quantity: 0,
        invoiced_quantity: 0,
        required_date: '2026-10-20',
        status: 'open',
        state: 'active'
      },
      {
        id: 202,
        purchase_order_id: 501,
        line_number: 2,
        description: 'Stainless Steel Drum Bearing Seal Assembly',
        product_id: 202,
        measurement_unit: 'pcs',
        ordered_quantity: 3,
        unit_price: 750.0,
        discount_percent: 0,
        discount_amount: 0,
        pre_tax_amount: 2250.0,
        tax_rate_percent: 0,
        tax_amount: 0,
        line_total: 2250.0,
        received_quantity: 0,
        accepted_quantity: 0,
        rejected_quantity: 0,
        invoiced_quantity: 0,
        required_date: '2026-10-20',
        status: 'open',
        state: 'active'
      },
      {
        id: 203,
        purchase_order_id: 501,
        line_number: 3,
        description: 'Frequency Inverter Drive Controller 15kW',
        product_id: 203,
        measurement_unit: 'pcs',
        ordered_quantity: 1,
        unit_price: 2250.0,
        discount_percent: 0,
        discount_amount: 0,
        pre_tax_amount: 2250.0,
        tax_rate_percent: 0,
        tax_amount: 0,
        line_total: 2250.0,
        received_quantity: 0,
        accepted_quantity: 0,
        rejected_quantity: 0,
        invoiced_quantity: 0,
        required_date: '2026-10-20',
        status: 'open',
        state: 'active'
      }
    ],
    delivery_schedules: [
      {
        id: 8,
        purchase_order_id: 501,
        purchase_order_line_id: 201,
        line_description: 'Industrial Heavy Duty Washer-Extractor Motor Unit (45kg)',
        instalment_number: 1,
        scheduled_quantity: 3,
        delivered_quantity: 0,
        scheduled_date: '2026-10-20',
        location_id: 40,
        location_name: 'Main Store 40',
        status: 'pending',
        state: 'active'
      }
    ],
    events: [
      {
        id: 1,
        purchase_order_id: 501,
        purchase_order_line_id: 201,
        event_type: 'query',
        event_at: '2026-08-27 10:00',
        location_text: 'Hamburg Siemens Logistics Hub',
        revised_expected_at: null,
        comment: 'Inquiry on 380V 3-phase power compatibility',
        follow_up_at: '2026-08-30',
        reported_by: 'Abebe Kassa',
        state: 'active'
      },
      {
        id: 3,
        purchase_order_id: 501,
        purchase_order_line_id: 201,
        event_type: 'dispatched',
        event_at: '2026-09-18 14:00',
        location_text: 'Hamburg Port Cargo terminal',
        revised_expected_at: '2026-10-20',
        comment: 'Vessel MSC Aurelia B/L #HAM-ADD-901',
        follow_up_at: '2026-10-10',
        reported_by: 'Abebe Kassa',
        state: 'active'
      }
    ],
    event_lines: [],
    policy_exceptions: []
  },
  {
    id: 520,
    uuid: 'po-520-produce',
    order_number: 'PO-2026-0520',
    revision_number: 1,
    order_date: '2026-08-01',
    expected_delivery_date: '2026-08-10',
    promised_delivery_date: '2026-08-12',
    supplier_id: 502,
    supplier_name: 'Shoa Supermarket',
    supplier_code: 'SUP-502',
    procurement_unit_id: 4,
    unit_name: 'Food & Culinary Supply Desk',
    procurement_category_id: 3,
    category_name: 'Fresh Produce & Dairy',
    purchase_method_id: 1,
    purchase_method_name: 'Direct Purchase',
    framework_agreement_id: null,
    origin: 'local',
    currency_code: 'ETB',
    subtotal: 31500.0,
    discount_total: 0.0,
    tax_total: 4725.0,
    grand_total: 36225.0,
    requires_inspection: true,
    delivery_location_id: 42,
    delivery_location_name: 'Cold Room 42',
    requesting_organization_unit_id: 12,
    requesting_department_name: 'Food & Beverage Catering (OU-12)',
    buyer_employee_id: 88,
    buyer_name: 'Hanna Girma',
    supplier_reference: 'AWASH-VEG-8821',
    delivery_terms: 'Refrigerated van delivery before 07:00.',
    payment_terms_text: 'Cash on delivery / Cheque against accepted goods receipt.',
    notes: 'Short closed with 10 kg shortfall within acceptable farm tolerance.',
    status: 'closed',
    state: 'active',
    lines: [
      {
        id: 301,
        purchase_order_id: 520,
        line_number: 1,
        description: 'Salad Tomatoes',
        product_id: 403,
        measurement_unit: 'kg',
        ordered_quantity: 500,
        unit_price: 45.0,
        discount_percent: 0,
        discount_amount: 0,
        pre_tax_amount: 22500.0,
        tax_rate_percent: 15.0,
        tax_amount: 3375.0,
        line_total: 25875.0,
        received_quantity: 490,
        accepted_quantity: 490,
        rejected_quantity: 0,
        invoiced_quantity: 490,
        required_date: '2026-08-12',
        status: 'short_closed',
        state: 'active'
      },
      {
        id: 302,
        purchase_order_id: 520,
        line_number: 2,
        description: 'Red Bell Peppers',
        product_id: 402,
        measurement_unit: 'kg',
        ordered_quantity: 150,
        unit_price: 60.0,
        discount_percent: 0,
        discount_amount: 0,
        pre_tax_amount: 9000.0,
        tax_rate_percent: 15.0,
        tax_amount: 1350.0,
        line_total: 10350.0,
        received_quantity: 150,
        accepted_quantity: 150,
        rejected_quantity: 0,
        invoiced_quantity: 150,
        required_date: '2026-08-12',
        status: 'fully_received',
        state: 'active'
      }
    ],
    delivery_schedules: [],
    events: [],
    event_lines: [],
    policy_exceptions: []
  },
  {
    id: 560,
    uuid: 'po-560-cleaning-calloff',
    order_number: 'PO-2026-0560',
    revision_number: 0,
    order_date: '2026-07-15',
    expected_delivery_date: '2027-06-30',
    promised_delivery_date: '2027-06-30',
    supplier_id: 540,
    supplier_name: 'Queens Supermarket',
    supplier_code: 'SUP-540',
    procurement_unit_id: 2,
    unit_name: 'Branch Hotel Buying Desk',
    procurement_category_id: 6,
    category_name: 'Facility Maintenance Services',
    purchase_method_id: 5,
    purchase_method_name: 'Framework Agreement Call-Off',
    framework_agreement_id: 801,
    framework_agreement_number: 'FA-2026-008',
    origin: 'local',
    currency_code: 'ETB',
    subtotal: 1296000.0,
    discount_total: 0.0,
    tax_total: 194400.0,
    grand_total: 1490400.0,
    requires_inspection: false,
    delivery_location_id: 40,
    delivery_location_name: 'Main Store 40',
    requesting_organization_unit_id: 14,
    requesting_department_name: 'Housekeeping & Facilities (OU-14)',
    buyer_employee_id: 88,
    buyer_name: 'Hanna Girma',
    supplier_reference: 'NCF-FA-CALL-01',
    delivery_terms: 'Monthly service acceptance sign-off by Executive Housekeeper.',
    payment_terms_text: 'Monthly payment 15 days following accepted service sheet.',
    notes: 'Annual blanket call-off for FY 2026/27 monthly sanitization sessions.',
    status: 'partially_received',
    state: 'active',
    lines: [
      {
        id: 401,
        purchase_order_id: 560,
        line_number: 1,
        description: 'Kitchen Sanitization',
        product_id: null,
        measurement_unit: 'month',
        ordered_quantity: 12,
        unit_price: 88000.0,
        discount_percent: 0,
        discount_amount: 0,
        pre_tax_amount: 1056000.0,
        tax_rate_percent: 15.0,
        tax_amount: 158400.0,
        line_total: 1214400.0,
        received_quantity: 5,
        accepted_quantity: 5,
        rejected_quantity: 0,
        invoiced_quantity: 5,
        required_date: '2027-06-30',
        status: 'partially_received',
        state: 'active'
      },
      {
        id: 402,
        purchase_order_id: 560,
        line_number: 2,
        description: 'Exhaust Canopy High-Pressure Steam Wash & Degrease',
        product_id: null,
        measurement_unit: 'month',
        ordered_quantity: 12,
        unit_price: 20000.0,
        discount_percent: 0,
        discount_amount: 0,
        pre_tax_amount: 240000.0,
        tax_rate_percent: 15.0,
        tax_amount: 36000.0,
        line_total: 276000.0,
        received_quantity: 5,
        accepted_quantity: 5,
        rejected_quantity: 0,
        invoiced_quantity: 5,
        required_date: '2027-06-30',
        status: 'partially_received',
        state: 'active'
      }
    ],
    delivery_schedules: [],
    events: [],
    event_lines: [],
    policy_exceptions: []
  },
  {
    id: 561,
    uuid: 'po-561-hygiene-supplies',
    order_number: 'PO-2026-0561',
    revision_number: 0,
    order_date: '2026-08-20',
    expected_delivery_date: '2026-09-05',
    promised_delivery_date: '2026-09-08',
    supplier_id: 503,
    supplier_name: 'Siemens AG',
    supplier_code: 'SUP-503',
    procurement_unit_id: 2,
    unit_name: 'Branch Hotel Buying Desk',
    procurement_category_id: 5,
    category_name: 'Cleaning & Chemical Supplies',
    purchase_method_id: 2,
    purchase_method_name: 'Proforma (RFQ)',
    framework_agreement_id: null,
    origin: 'local',
    currency_code: 'ETB',
    subtotal: 512000.0,
    discount_total: 0.0,
    tax_total: 76800.0,
    grand_total: 588800.0,
    requires_inspection: true,
    delivery_location_id: 43,
    delivery_location_name: 'Housekeeping Store 43',
    requesting_organization_unit_id: 14,
    requesting_department_name: 'Housekeeping & Facilities (OU-14)',
    buyer_employee_id: 88,
    buyer_name: 'Hanna Girma',
    supplier_reference: 'MCH-SO-2091',
    delivery_terms: 'Direct pallet drop at Housekeeping dock.',
    payment_terms_text: 'Net 30 days after GRN acceptance.',
    notes: 'Q3 housekeeping detergents and linen bleach order completed.',
    status: 'fully_received',
    state: 'active',
    lines: [
      {
        id: 501,
        purchase_order_id: 561,
        line_number: 1,
        description: 'Hospitality Laundry Detergent Powder (50kg Bag)',
        product_id: null,
        measurement_unit: 'box',
        ordered_quantity: 120,
        unit_price: 3500.0,
        discount_percent: 0,
        discount_amount: 0,
        pre_tax_amount: 420000.0,
        tax_rate_percent: 15.0,
        tax_amount: 63000.0,
        line_total: 483000.0,
        received_quantity: 120,
        accepted_quantity: 120,
        rejected_quantity: 0,
        invoiced_quantity: 120,
        required_date: '2026-09-08',
        status: 'fully_received',
        state: 'active'
      },
      {
        id: 502,
        purchase_order_id: 561,
        line_number: 2,
        description: 'Oxygen Bleach Sanitizing Powder (25kg Drum)',
        product_id: null,
        measurement_unit: 'box',
        ordered_quantity: 20,
        unit_price: 2800.0,
        discount_percent: 0,
        discount_amount: 0,
        pre_tax_amount: 56000.0,
        tax_rate_percent: 15.0,
        tax_amount: 8400.0,
        line_total: 64400.0,
        received_quantity: 20,
        accepted_quantity: 20,
        rejected_quantity: 0,
        invoiced_quantity: 20,
        required_date: '2026-09-08',
        status: 'fully_received',
        state: 'active'
      },
      {
        id: 503,
        purchase_order_id: 561,
        line_number: 3,
        description: 'Concentrated Fabric Conditioner (20L Jerrycan)',
        product_id: null,
        measurement_unit: 'litres',
        ordered_quantity: 20,
        unit_price: 1800.0,
        discount_percent: 0,
        discount_amount: 0,
        pre_tax_amount: 36000.0,
        tax_rate_percent: 15.0,
        tax_amount: 5400.0,
        line_total: 41400.0,
        received_quantity: 20,
        accepted_quantity: 20,
        rejected_quantity: 0,
        invoiced_quantity: 20,
        required_date: '2026-09-08',
        status: 'fully_received',
        state: 'active'
      }
    ],
    delivery_schedules: [],
    events: [],
    event_lines: [],
    policy_exceptions: []
  },
  {
    id: 562,
    uuid: 'po-562-spare-parts',
    order_number: 'PO-2026-0562',
    revision_number: 0,
    order_date: '2026-10-05',
    expected_delivery_date: '2026-11-20',
    promised_delivery_date: '2026-11-30',
    supplier_id: 503,
    supplier_name: 'Siemens AG',
    supplier_code: 'SUP-503',
    procurement_unit_id: 3,
    unit_name: 'IT & Infrastructure Procurement',
    procurement_category_id: 2,
    category_name: 'Commercial Kitchen Equipment',
    purchase_method_id: 1,
    purchase_method_name: 'Direct Purchase',
    framework_agreement_id: null,
    origin: 'foreign',
    currency_code: 'EUR',
    subtotal: 5150.0,
    discount_total: 0.0,
    tax_total: 0.0,
    grand_total: 5150.0,
    requires_inspection: true,
    delivery_location_id: 40,
    delivery_location_name: 'Main Store 40',
    requesting_organization_unit_id: 14,
    requesting_department_name: 'Housekeeping & Facilities (OU-14)',
    buyer_employee_id: 92,
    buyer_name: 'Abebe Kassa',
    supplier_reference: 'SIEM-SP-1092',
    delivery_terms: 'DHL Express courier door-to-door.',
    payment_terms_text: 'Advance wire transfer (100%).',
    notes: 'Urgent replacement thermostat switches and heating coils for laundry boilers.',
    status: 'pending_approval',
    state: 'active',
    lines: [
      {
        id: 601,
        purchase_order_id: 562,
        line_number: 1,
        description: 'Electronic Precision Thermostat Sensor Kit',
        product_id: null,
        measurement_unit: 'pcs',
        ordered_quantity: 5,
        unit_price: 730.0,
        discount_percent: 0,
        discount_amount: 0,
        pre_tax_amount: 3650.0,
        tax_rate_percent: 0,
        tax_amount: 0,
        line_total: 3650.0,
        received_quantity: 0,
        accepted_quantity: 0,
        rejected_quantity: 0,
        invoiced_quantity: 0,
        required_date: '2026-11-30',
        status: 'open',
        state: 'active'
      },
      {
        id: 602,
        purchase_order_id: 562,
        line_number: 2,
        description: 'Heating Element Coil Unit (380V/9kW)',
        product_id: null,
        measurement_unit: 'pcs',
        ordered_quantity: 2,
        unit_price: 750.0,
        discount_percent: 0,
        discount_amount: 0,
        pre_tax_amount: 1500.0,
        tax_rate_percent: 0,
        tax_amount: 0,
        line_total: 1500.0,
        received_quantity: 0,
        accepted_quantity: 0,
        rejected_quantity: 0,
        invoiced_quantity: 0,
        required_date: '2026-11-30',
        status: 'open',
        state: 'active'
      }
    ],
    delivery_schedules: [],
    events: [],
    event_lines: [],
    policy_exceptions: []
  },
  {
    id: 519,
    uuid: 'po-519-cancelled-linen',
    order_number: 'PO-2026-0519',
    revision_number: 0,
    order_basis: 'direct_purchase',
    order_date: '2026-08-18',
    expected_delivery_date: '2026-09-10',
    promised_delivery_date: null,
    supplier_id: 502,
    supplier_name: 'Shoa Supermarket',
    supplier_code: 'SUP-502',
    procurement_unit_id: 2,
    unit_name: 'Branch Hotel Buying Desk',
    entity_id: 2,
    entity_name: 'Sheraton Ethiopia',
    procurement_category_id: 50,
    category_name: 'Office Consumables',
    purchase_method_id: 2,
    purchase_method_name: 'Proforma (RFQ)',
    framework_agreement_id: null,
    origin: 'local',
    currency_id: 1,
    currency_code: 'ETB',
    payment_term_id: 3,
    document_id: 9519,
    subtotal: 98000.0,
    discount_total: 0,
    tax_total: 14700.0,
    grand_total: 112700.0,
    requires_inspection: false,
    delivery_location_id: 40,
    delivery_location_name: 'Main Store 40',
    requesting_organization_unit_id: 20,
    requesting_department_name: 'Corporate HQ Operations (OU-20)',
    buyer_employee_id: 88,
    buyer_name: 'Hanna Girma',
    issued_at: '2026-08-19',
    acknowledged_at: null,
    closed_at: null,
    cancelled_at: '2026-08-24',
    cancellation_reason: 'Supplier suspended prior to dispatch — requires replacement order with an active qualified supplier.',
    status: 'cancelled',
    state: 'inactive',
    lines: [
      {
        id: 5191,
        purchase_order_id: 519,
        line_number: 1,
        description: 'A4 Paper Carton',
        product_id: 501,
        measurement_id: 5,
        measurement_unit: 'box',
        ordered_quantity: 40,
        unit_price: 2450.0,
        discount_percent: 0,
        discount_amount: 0,
        pre_tax_amount: 98000.0,
        tax_rate_id: 1,
        tax_rate_percent: 15,
        tax_amount: 14700.0,
        line_total: 112700.0,
        received_quantity: 0,
        accepted_quantity: 0,
        rejected_quantity: 0,
        invoiced_quantity: 0,
        required_date: '2026-09-10',
        status: 'cancelled',
        state: 'active'
      }
    ],
    delivery_schedules: [],
    events: [],
    event_lines: [],
    policy_exceptions: []
  },
  {
    id: 563,
    uuid: 'po-563-draft-catering',
    order_number: 'PO-2026-0563',
    revision_number: 0,
    order_basis: 'direct_purchase',
    order_date: '2026-11-29',
    expected_delivery_date: '2026-12-15',
    promised_delivery_date: null,
    supplier_id: 501,
    supplier_name: 'Ethio Telecom',
    supplier_code: 'SUP-501',
    procurement_unit_id: 1,
    unit_name: 'Central Procurement Directorate',
    entity_id: 1,
    entity_name: 'Haleta Hospitality Group HQ',
    procurement_category_id: 10,
    category_name: 'Food & Beverage Supplies',
    purchase_method_id: 1,
    purchase_method_name: 'Direct Purchase',
    framework_agreement_id: null,
    withhold_rule_id: 1,
    withhold_rule_name: 'WHT-2% — Standard Goods & Services (>10,000 ETB)',
    origin: 'local',
    currency_id: 1,
    currency_code: 'ETB',
    payment_term_id: 3,
    document_id: 9563,
    subtotal: 24800.0,
    discount_total: 0,
    tax_total: 0,
    withholding_total: 496.0,
    grand_total: 24800.0,
    requires_inspection: true,
    delivery_location_id: 40,
    delivery_location_name: 'Main Store 40',
    requesting_organization_unit_id: 12,
    requesting_department_name: 'Food & Beverage Catering (OU-12)',
    buyer_employee_id: 88,
    buyer_name: 'Hanna Girma',
    issued_at: null,
    acknowledged_at: null,
    closed_at: null,
    cancelled_at: null,
    status: 'draft',
    state: 'active',
    lines: [
      {
        id: 5631,
        purchase_order_id: 563,
        line_number: 1,
        description: 'Fresh Roma Tomato',
        product_id: 401,
        measurement_id: 3,
        measurement_unit: 'kg',
        ordered_quantity: 400,
        unit_price: 62.0,
        discount_percent: 0,
        discount_amount: 0,
        pre_tax_amount: 24800.0,
        tax_rate_id: 3,
        tax_rate_percent: 0,
        tax_amount: 0,
        withholding_amount: 496.0,
        line_total: 24800.0,
        conversion_factor: 1,
        ordered_stock_quantity: 400,
        stock_measurement_id: 3,
        stock_measurement_unit: 'kg',
        received_quantity: 0,
        accepted_quantity: 0,
        rejected_quantity: 0,
        invoiced_quantity: 0,
        required_date: '2026-12-15',
        location_id: 40,
        budget_line_code: 'BL-2026-FB-01',
        cost_center_code: 'CC-120',
        status: 'open',
        state: 'active'
      }
    ],
    delivery_schedules: [],
    events: [],
    event_lines: [],
    policy_exceptions: [
      {
        id: 702,
        purchase_requisition_id: null,
        rfq_id: null,
        purchase_order_id: 563,
        exception_number: 'PEX-0013',
        exception_type: 'single_source',
        requested_amount: null,
        available_amount: null,
        justification: 'Sole approved distributor for specialty catering bakery provisions within 48h event deadline.',
        expires_at: '2026-12-31',
        supplier_id: 501,
        supplier_name: 'Ethio Telecom',
        budget_line_id: null,
        budget_line_code: null,
        document_id: 85013,
        document_files: [],
        status: 'submitted',
        state: 'active'
      },
      {
        id: 703,
        purchase_requisition_id: null,
        rfq_id: null,
        purchase_order_id: 563,
        exception_number: 'PEX-0014',
        exception_type: 'below_minimum_quotations',
        requested_amount: null,
        available_amount: null,
        justification: 'Only 2 responsive bids received after 10-day tender extension; directorate approved waiver.',
        expires_at: null,
        supplier_id: null,
        supplier_name: null,
        budget_line_id: null,
        budget_line_code: null,
        document_id: 85014,
        document_files: [],
        status: 'approved',
        state: 'active'
      }
    ]
  }
];

// ─── Initial Award Recommendations ───
export const initialAwardRecommendations: AwardRecommendationRecord[] = [
  {
    id: 901,
    recommendation_number: 'AWD-2026-004',
    title: 'Enterprise Fiber Connectivity & Telecom Services',
    rfq_id: 2120,
    rfq_number: 'RFQ-2026-0120',
    supplier_id: 501,
    supplier_name: 'Ethio Telecom',
    procurement_category_id: 50,
    category_name: 'Office Consumables',
    procurement_unit_id: 1,
    unit_name: 'Central Procurement Directorate',
    purchase_method_id: 2,
    currency_code: 'ETB',
    incoterm: 'DDP',
    freight_amount: 0,
    exchange_rate: 1.0,
    subtotal: 2220000.0,
    tax_amount: 333000.0,
    grand_total: 2553000.0,
    advance_percent: 0,
    payment_terms: 'Net 30',
    delivery_location_id: 40,
    lines: [
      {
        id: 1,
        line_number: 1,
        product_id: 301,
        measurement_id: 6,
        description: '500 Mbps Fiber Link',
        ordered_quantity: 12,
        measurement_unit: 'MONTH',
        unit_price: 185000.0,
        tax_rate_percent: 15.0,
        line_total: 2553000.0
      }
    ]
  },
  {
    id: 902,
    recommendation_number: 'AWD-2026-005',
    title: 'Industrial Hood Dishwasher Machinery',
    rfq_id: 2114,
    rfq_number: 'RFQ-2026-0114',
    supplier_id: 503,
    supplier_name: 'Siemens AG',
    procurement_category_id: 3,
    category_name: 'Catering & Kitchen Heavy Machinery',
    procurement_unit_id: 1,
    unit_name: 'Central Procurement Directorate',
    purchase_method_id: 3,
    currency_code: 'EUR',
    incoterm: 'CIF',
    freight_amount: 1500,
    exchange_rate: 139.20,
    subtotal: 850000.0,
    tax_amount: 127500.0,
    grand_total: 977500.0,
    advance_percent: 10,
    payment_terms: 'Letter of Credit (LC)',
    delivery_location_id: 40,
    lines: [
      {
        id: 2,
        line_number: 1,
        product_id: 601,
        measurement_id: 4,
        description: 'Commercial Dishwasher',
        ordered_quantity: 3,
        measurement_unit: 'pcs',
        unit_price: 283333.33,
        tax_rate_percent: 15.0,
        line_total: 977500.0
      }
    ]
  }
];

// ─── Shared PurchaseOrderAmendment & PurchaseOrderStatusLog Stores (procurement-v4.sql) ───
export const initialPoAmendments: PurchaseOrderAmendmentRecord[] = [
  {
    id: 3,
    purchase_order_id: 455,
    amendment_number: 1,
    amendment_type: 'quantity',
    reason: 'Proposed 6,000 loaf volume reduction — declined by supplier.',
    before_snapshot: {
      revision_number: 0,
      grand_total: 1269600,
      promised_delivery_date: '2026-12-12',
      line_count: 1
    },
    total_before: 1269600,
    total_after: 1048800,
    variance_amount: -220800,
    variance_percent: -17.39,
    requires_supplier_consent: true,
    supplier_consented_at: null,
    amended_at: '2026-07-08 11:15',
    effective_at: null,
    document_id: 84551,
    amended_by: 'Hanna Girma',
    status: 'rejected',
    state: 'active'
  },
  {
    id: 2,
    purchase_order_id: 501,
    amendment_number: 1,
    amendment_type: 'date',
    reason: 'Extended promised delivery date to Oct 20, 2026 per maritime freight notice.',
    before_snapshot: {
      revision_number: 0,
      grand_total: 18700,
      promised_delivery_date: '2026-10-15',
      line_count: 1
    },
    total_before: 18700,
    total_after: 18700,
    variance_amount: 0,
    variance_percent: 0,
    requires_supplier_consent: true,
    supplier_consented_at: '2026-09-22 14:30',
    amended_at: '2026-09-21 09:40',
    effective_at: '2026-09-22 14:30',
    document_id: 85011,
    amended_by: 'Abebe Kassa',
    revised_promised_date: '2026-10-20',
    status: 'applied',
    state: 'active'
  },
  {
    id: 1,
    purchase_order_id: 520,
    amendment_number: 1,
    amendment_type: 'line_add',
    reason: 'Supplier added 10 kg free-of-charge replacement produce line.',
    before_snapshot: {
      revision_number: 0,
      grand_total: 36225,
      promised_delivery_date: '2026-08-12',
      line_count: 1
    },
    total_before: 36225,
    total_after: 36225,
    variance_amount: 0,
    variance_percent: 0,
    requires_supplier_consent: true,
    supplier_consented_at: '2026-08-05 10:00',
    amended_at: '2026-08-04 16:00',
    effective_at: '2026-08-05 10:00',
    document_id: 85201,
    amended_by: 'Hanna Girma',
    status: 'applied',
    state: 'active'
  }
];

export const initialPoStatusLogs: PurchaseOrderStatusLogRecord[] = [
  {
    id: 3,
    purchase_order_id: 455,
    from_status: 'issued',
    to_status: 'partially_received',
    changed_at: '2026-08-03 07:30',
    changed_by: 'System (Goods Receipt)',
    reason: 'First bakery delivery instalment received at Central Store 40.',
    category: 'lifecycle'
  },
  {
    id: 2,
    purchase_order_id: 455,
    from_status: 'approved',
    to_status: 'issued',
    changed_at: '2026-07-14 09:20',
    changed_by: 'Hanna Girma',
    reason: 'Dispatched Call-Off PO-2026-0455 against Framework Agreement FA-2026-007.',
    category: 'lifecycle'
  },
  {
    id: 1,
    purchase_order_id: 455,
    from_status: 'pending_approval',
    to_status: 'approved',
    changed_at: '2026-07-12 15:45',
    changed_by: 'Yonas Alemu',
    reason: 'Call-off authorized under Framework Agreement FA-2026-007.',
    category: 'lifecycle'
  },
  {
    id: 12,
    purchase_order_id: 520,
    from_status: 'fully_received',
    to_status: 'closed',
    changed_at: '2026-08-14 14:10',
    changed_by: 'Yonas Alemu',
    reason: '10 kg shortfall accepted within farm tolerance and invoices matched.',
    category: 'lifecycle'
  },
  {
    id: 11,
    purchase_order_id: 520,
    from_status: 'approved',
    to_status: 'issued',
    changed_at: '2026-08-01 11:00',
    changed_by: 'Hanna Girma',
    reason: null,
    category: 'lifecycle'
  }
];

export const poAmendmentsStore = ref<PurchaseOrderAmendmentRecord[]>([...initialPoAmendments]);
export const poStatusLogsStore = ref<PurchaseOrderStatusLogRecord[]>([...initialPoStatusLogs]);

export function getPoAmendments(poId: number): PurchaseOrderAmendmentRecord[] {
  return poAmendmentsStore.value
    .filter((a) => a.purchase_order_id === poId)
    .sort((a, b) => b.amendment_number - a.amendment_number);
}

export function getPoStatusLogs(poId: number): PurchaseOrderStatusLogRecord[] {
  return poStatusLogsStore.value.filter((l) => l.purchase_order_id === poId);
}

export function appendPoStatusLog(entry: Omit<PurchaseOrderStatusLogRecord, 'id' | 'changed_at'> & { changed_at?: string }) {
  const nowStr = entry.changed_at ?? new Date().toISOString().slice(0, 16).replace('T', ' ');
  poStatusLogsStore.value.unshift({
    id: Date.now() + Math.floor(Math.random() * 1000),
    changed_at: nowStr,
    purchase_order_id: entry.purchase_order_id,
    from_status: entry.from_status,
    to_status: entry.to_status,
    changed_by: entry.changed_by,
    reason: entry.reason,
    category: entry.category
  });
}

// ─── Reactive Shared Stores ───
export const purchaseOrdersStore = ref<PurchaseOrderRecord[]>([...initialPurchaseOrders]);
export const frameworkAgreementsStore = ref<FrameworkAgreementRecord[]>([...initialFrameworkAgreements]);
export const awardRecommendationsStore = ref<AwardRecommendationRecord[]>([...initialAwardRecommendations]);
