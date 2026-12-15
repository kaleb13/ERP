import { ref } from 'vue';
import type { BadgeColor } from '../../components/BaseBadge.vue';
import {
  purchaseOrdersStore,
  getSupplierMetadata,
  measurementCatalogue,
  buyerEmployeeOptions,
  deliveryLocationOptions,
  appendPoStatusLog,
  formatFileSize,
  type DocumentApprovalEntry,
  type DocumentFileEntry,
  type PurchaseOrderRecord,
  type PurchaseOrderLineRecord
} from './purchaseOrderData';
import { suppliersStore } from './supplierData';
import { procurementCategoriesStore } from './procurementCategoryData';
import {
  receiptToleranceRulesStore,
  type ReceiptToleranceRuleRecord
} from './receiptToleranceRuleData';
import {
  procurementContractsStore,
  supplierClaimsStore
} from './contractGuaranteeClaimData';
import { importShipmentsStore, type ImportShipmentRecord } from './importShipmentData';
import {
  coreCommitteeOptions,
  committeeMandatesStore,
  type ProcurementCommitteeMandateRecord
} from './procurementCommitteeMandateData';

export {
  getSupplierMetadata,
  buyerEmployeeOptions,
  coreCommitteeOptions,
  formatFileSize,
  type DocumentApprovalEntry,
  type DocumentFileEntry
};

/** Formats an ISO date or timestamp string into `YYYY-MM-DDTHH:mm` for `<FormInput type="datetime-local">` */
export function toDateTimeLocalInput(iso?: string | null): string {
  if (!iso) return '';
  const trimmed = String(iso).trim();
  if (!trimmed) return '';
  if (trimmed.length === 10 && /^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return `${trimmed}T08:00`;
  }
  const normalized = trimmed.replace(' ', 'T');
  return normalized.slice(0, 16);
}

/** Returns current local date-time formatted as `YYYY-MM-DDTHH:mm` */
export function nowDateTimeLocal(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

// ─── Enums & Schema Types (procurement-v4.sql lines 234–251 & 2110–2520) ───

export type DeliveryNoticeStatus =
  | 'announced'
  | 'in_transit'
  | 'arrived'
  | 'receiving'
  | 'received'
  | 'partially_received'
  | 'cancelled'
  | 'no_show';

export type GoodsReceiptStatus =
  | 'draft'
  | 'received'
  | 'pending_inspection'
  | 'inspected'
  | 'accepted'
  | 'partially_accepted'
  | 'posted'
  | 'rejected'
  | 'cancelled';

export type GoodsReceiptLineStatus =
  | 'received'
  | 'quarantined'
  | 'accepted'
  | 'rejected'
  | 'partially_accepted'
  | 'returned';

export type ReceiptToleranceResult =
  | 'within'
  | 'over'
  | 'under'
  | 'over_approved'
  | 'under_closed';

export type ReceiptRejectionReason =
  | 'damaged'
  | 'defective'
  | 'poor_quality'
  | 'expired'
  | 'spec_mismatch'
  | 'short'
  | 'wrong_item'
  | 'missing_document';

export type InspectionType = 'visual' | 'sampling' | 'full' | 'lab_test' | 'third_party';

export type InspectionResult = 'passed' | 'failed' | 'conditional';

export type InspectionDisposition =
  | 'accept'
  | 'return'
  | 'rework'
  | 'scrap'
  | 'accept_with_concession';

export type InspectionStatus =
  | 'draft'
  | 'submitted'
  | 'approved'
  | 'rejected'
  | 'cancelled';

export type ServiceAcceptanceType =
  | 'full'
  | 'milestone'
  | 'periodic'
  | 'partial'
  | 'final';

export type ServiceAcceptanceStatus =
  | 'draft'
  | 'submitted'
  | 'approved'
  | 'returned'
  | 'rejected'
  | 'cancelled';

export type SupplierReturnType =
  | 'quality'
  | 'over_delivery'
  | 'wrong_item'
  | 'damaged'
  | 'expired'
  | 'recall'
  | 'receipt_reversal';

export type SupplierReturnStatus =
  | 'draft'
  | 'approved'
  | 'dispatched'
  | 'acknowledged'
  | 'replaced'
  | 'credited'
  | 'closed'
  | 'cancelled';

export type RowState = 'active' | 'inactive';

// ─── Measurement Catalogue (PRMS01–06 + QC Instrumentation Units for XFK Measurement) ───

export interface InspectionMeasurementOption {
  id: number;
  code: string;
  symbol: string;
  label: string;
}

export const inspectionMeasurementCatalogue: InspectionMeasurementOption[] = [
  ...measurementCatalogue.map((m) => ({
    id: m.id,
    code: m.code,
    symbol: m.code,
    label: m.label
  })),
  { id: 101, code: 'celsius', symbol: '°C', label: 'Celsius (°C)' },
  { id: 102, code: 'volt', symbol: 'V', label: 'Volt (V)' },
  { id: 103, code: 'gb', symbol: 'GB', label: 'Gigabyte (GB)' },
  { id: 104, code: 'gsm', symbol: 'GSM', label: 'Grams per sq. meter (GSM)' },
  { id: 105, code: 'mm', symbol: 'mm', label: 'Millimetre (mm)' },
  { id: 106, code: 'bar', symbol: 'bar', label: 'Pressure (bar)' },
  { id: 107, code: 'percent', symbol: '%', label: 'Percentage (%)' },
  { id: 108, code: 'ph', symbol: 'pH', label: 'Acidity / Alkalinity (pH)' }
];

export const inspectionMeasurementSelectOptions = inspectionMeasurementCatalogue.map((m) => ({
  value: String(m.id),
  label: m.label
}));

export function getInspectionMeasurementById(id?: number | null): InspectionMeasurementOption | undefined {
  if (!id) return undefined;
  return inspectionMeasurementCatalogue.find((m) => m.id === id);
}

export function getInspectionMeasurementByCode(code?: string | null): InspectionMeasurementOption | undefined {
  if (!code) return undefined;
  const norm = code.trim().toLowerCase();
  return inspectionMeasurementCatalogue.find(
    (m) => m.code.toLowerCase() === norm || m.symbol.toLowerCase() === norm
  );
}

// ─── Interfaces (Strict 1:1 Parity with procurement-v4.sql Section #7) ───

export interface DeliveryNoticeLineRecord {
  id: number;
  delivery_notice_id: number;
  purchase_order_line_id: number;
  po_line_description?: string;
  delivery_schedule_id?: number | null;
  announced_quantity: number;
  unit: string;
  batch_number?: string | null;
  expiry_date?: string | null;
  state: RowState;
}

export interface DeliveryNoticeRecord {
  id: number;
  notice_number: string;
  supplier_notice_number?: string | null;
  expected_at: string;
  dispatched_at?: string | null;
  vehicle_plate?: string | null;
  driver_name?: string | null;
  driver_phone?: string | null;
  waybill_number?: string | null;
  notes?: string | null;
  purchase_order_id: number;
  purchase_order_number: string;
  import_shipment_id?: number | null;
  supplier_user_id?: number | null;
  document_id?: number | null;
  document_files?: DocumentFileEntry[];
  supplier_id: number;
  supplier_name: string;
  location_id: number;
  location_name: string;
  receiving_officer_employee_id?: number | null;
  receiving_officer_name?: string | null;
  inspector_employee_id?: number | null;
  inspector_name?: string | null;
  gate_pass_id?: number | null;
  gate_pass_number?: string | null;
  status: DeliveryNoticeStatus;
  lines?: DeliveryNoticeLineRecord[];
  state: RowState;
}

export interface GoodsReceiptLineRecord {
  id: number;
  uuid?: string;
  goods_receipt_id: number;
  line_number: number;
  purchase_order_line_id: number;
  po_line_description: string;
  sku?: string;
  ordered_quantity?: number;
  measurement_id?: number | null;
  unit: string;
  stock_measurement_id?: number | null;
  stock_unit?: string | null;
  conversion_factor?: number;
  delivered_quantity: number;
  received_quantity: number;
  accepted_quantity: number;
  rejected_quantity: number;
  quarantined_quantity: number;
  returned_quantity: number;
  unit_price: number;
  tolerance_result_lookup_value_id?: ReceiptToleranceResult;
  tolerance_result: ReceiptToleranceResult;
  rejection_reason_lookup_value_id?: ReceiptRejectionReason | null;
  /** SQL `rejection_reason` jsonb nullable — receiver's free-text words on a rejection */
  rejection_reason?: string | null;
  quarantine_location_id?: number | null;
  quarantine_location_name?: string | null;
  product_batch_id?: number | string | null;
  delivery_schedule_id?: number | null;
  delivery_notice_line_id?: number | null;
  receipt_tolerance_rule_id?: number | null;
  manufacture_date?: string | null;
  expiry_date?: string | null;
  batch_number?: string | null;
  serial_numbers?: string[] | null;
  storage_note?: string | null;
  location_id: number;
  location_name: string;
  goods_receipt_line_status_lookup_value_id?: GoodsReceiptLineStatus;
  status: GoodsReceiptLineStatus;
  state: RowState;
}

export interface GoodsReceiptStatusLogRecord {
  id: number;
  uuid?: string;
  goods_receipt_id: number;
  from_status_lookup_value_id?: GoodsReceiptStatus | null;
  from_status: GoodsReceiptStatus | null;
  to_status_lookup_value_id?: GoodsReceiptStatus;
  to_status: GoodsReceiptStatus;
  changed_at: string;
  changed_by?: string | null;
  reason?: string | null;
}

export interface GoodsReceiptRecord {
  id: number;
  uuid?: string;
  entity_id?: number;
  receipt_number: string;
  received_at: string;
  supplier_delivery_note?: string | null;
  supplier_delivery_date?: string | null;
  waybill_number?: string | null;
  vehicle_plate?: string | null;
  driver_name?: string | null;
  days_variance: number;
  tolerance_exception_note?: string | null;
  posted_at?: string | null;
  stock_operation_id?: number | null;
  notes?: string | null;
  purchase_order_id: number;
  purchase_order_number: string;
  supplier_id: number;
  supplier_name: string;
  delivery_notice_id?: number | null;
  delivery_notice_number?: string | null;
  import_shipment_id?: number | null;
  import_shipment_number?: string | null;
  location_id: number;
  location_name: string;
  gate_pass_id?: number | null;
  gate_pass_number?: string | null;
  document_id?: number | null;
  document_files?: DocumentFileEntry[];
  received_by?: number | null;
  received_by_name?: string | null;
  goods_receipt_status_lookup_value_id?: GoodsReceiptStatus;
  status: GoodsReceiptStatus;
  approvals?: DocumentApprovalEntry[];
  lines: GoodsReceiptLineRecord[];
  status_logs?: GoodsReceiptStatusLogRecord[];
  state: RowState;
}

export interface GoodsInspectionResultRecord {
  id: number;
  uuid?: string;
  goods_inspection_line_id: number;
  inspection_checklist_item_id?: number | null;
  checklist_item_code: string;
  checklist_item_description: string;
  inspection_method?: string | null;
  expected_result?: string | null;
  is_mandatory?: boolean;
  requires_measurement?: boolean;
  measurement_id?: number | null;
  measured_value?: number | null;
  min_value?: number | null;
  max_value?: number | null;
  measurement_unit?: string | null;
  finding?: string | null;
  result: InspectionResult;
  inspected_by?: string | null;
  state: RowState;
}

export interface GoodsInspectionLineRecord {
  id: number;
  uuid?: string;
  goods_inspection_id: number;
  goods_receipt_line_id: number;
  item_description: string;
  inspected_quantity: number;
  passed_quantity: number;
  failed_quantity: number;
  concession_percent?: number | null;
  concession_amount: number;
  inspector_comment?: string | null;
  result: InspectionResult;
  disposition: InspectionDisposition;
  checklist_results?: GoodsInspectionResultRecord[];
  state: RowState;
}

export interface InspectionAttendanceRecord {
  id: number;
  uuid?: string;
  goods_inspection_id: number;
  committee_member_id?: number | null;
  employee_id?: number | null;
  supplier_id?: number | null;
  attendee_name: string;
  role:
  | 'chair'
  | 'member'
  | 'secretary'
  | 'technical_expert'
  | 'observer'
  | 'auditor'
  | 'bidder_representative';
  is_present: boolean;
  signed_at?: string | null;
  remark?: string | null;
}

export interface InspectionStatusLogRecord {
  id: number;
  from_status: InspectionStatus | null;
  to_status: InspectionStatus;
  changed_at: string;
  changed_by?: string | null;
  reason?: string | null;
}

export interface GoodsInspectionRecord {
  id: number;
  uuid?: string;
  entity_id?: number;
  document_id?: number | null;
  document_files?: DocumentFileEntry[];
  inspection_number: string;
  inspected_at: string;
  goods_receipt_id: number;
  goods_receipt_number: string;
  purchase_order_id?: number;
  purchase_order_number: string;
  supplier_id?: number;
  supplier_name: string;
  inspection_checklist_id?: number | null;
  checklist_name?: string | null;
  committee_id?: number | null;
  committee_name?: string | null;
  inspection_type: InspectionType;
  sample_size?: number | null;
  sample_basis?: string | null;
  conditional_note?: string | null;
  summary_note?: string | null;
  inspected_by?: string | null;
  inspector_name?: string | null;
  certificate_reference?: string | null;
  overall_result: InspectionResult;
  status: InspectionStatus;
  approvals?: DocumentApprovalEntry[];
  status_logs?: InspectionStatusLogRecord[];
  lines: GoodsInspectionLineRecord[];
  attendance?: InspectionAttendanceRecord[];
  state: RowState;
}

export interface ServiceAcceptanceLineRecord {
  id: number;
  uuid?: string;
  service_acceptance_id: number;
  line_number: number;
  description: string;
  accepted_quantity?: number | null;
  accepted_percent?: number | null;
  accepted_amount: number;
  deduction_amount: number;
  deduction_reason?: string | null;
  purchase_order_line_id: number;
  contract_milestone_id?: number | null;
  contract_milestone_label?: string | null;
  supplier_price_list_item_id?: number | null;
  supplier_price_list_item_label?: string | null;
  unit?: string | null;
  state: RowState;
}

export interface ServiceAcceptanceStatusLogRecord {
  id: number;
  from_status: ServiceAcceptanceStatus | null;
  to_status: ServiceAcceptanceStatus;
  changed_at: string;
  changed_by?: string | null;
  reason?: string | null;
}

export interface ServiceAcceptanceRecord {
  id: number;
  uuid?: string;
  entity_id?: number;
  document_id?: number | null;
  document_files?: DocumentFileEntry[];
  acceptance_number: string;
  purchase_order_id: number;
  purchase_order_number: string;
  supplier_id?: number;
  supplier_name: string;
  procurement_contract_id?: number | null;
  procurement_contract_number?: string | null;
  service_period_from: string;
  service_period_to: string;
  accepted_at?: string | null;
  deliverable_description: string;
  completion_evidence: string;
  performance_note?: string | null;
  is_final_acceptance: boolean;
  acceptance_type: ServiceAcceptanceType;
  service_owner_employee_id: number;
  service_owner_name: string;
  status: ServiceAcceptanceStatus;
  approvals?: DocumentApprovalEntry[];
  status_logs?: ServiceAcceptanceStatusLogRecord[];
  lines: ServiceAcceptanceLineRecord[];
  total_accepted_amount: number;
  total_deduction_amount: number;
  retention_percent?: number;
  retention_amount?: number;
  net_amount: number;
  state: RowState;
}

export interface SupplierReturnLineRecord {
  id: number;
  uuid?: string;
  supplier_return_id: number;
  goods_receipt_line_id: number;
  line_number: number;
  item_description: string;
  returned_quantity: number;
  unit: string;
  conversion_factor?: number;
  unit_price: number;
  replaced_quantity: number;
  credited_amount: number;
  product_batch_id?: number | string | null;
  batch_number?: string | null;
  reason: string;
  state: RowState;
}

export interface SupplierReturnStatusLogRecord {
  id: number;
  from_status: SupplierReturnStatus | null;
  to_status: SupplierReturnStatus;
  changed_at: string;
  changed_by?: string | null;
  reason?: string | null;
}

export interface SupplierReturnRecord {
  id: number;
  uuid?: string;
  entity_id?: number;
  document_id?: number | null;
  document_files?: DocumentFileEntry[];
  return_number: string;
  returned_at: string;
  goods_receipt_id: number;
  goods_receipt_number: string;
  goods_inspection_id?: number | null;
  goods_inspection_number?: string | null;
  supplier_claim_id?: number | null;
  supplier_claim_number?: string | null;
  gate_pass_id?: string | null;
  gate_pass_number?: string | null;
  purchase_order_id?: number;
  purchase_order_number: string;
  supplier_id?: number;
  supplier_name: string;
  location_id: number;
  location_name: string;
  return_type: SupplierReturnType;
  reason: string;
  replacement_due_date?: string | null;
  expects_credit_note: boolean;
  supplier_acknowledged_at?: string | null;
  posted_at?: string | null;
  stock_operation_id?: number | null;
  supplier_debit_note_id?: number | null;
  status: SupplierReturnStatus;
  approvals?: DocumentApprovalEntry[];
  status_logs?: SupplierReturnStatusLogRecord[];
  lines: SupplierReturnLineRecord[];
  total_return_value: number;
  state: RowState;
}

export interface InspectionChecklistItemRecord {
  id: number;
  uuid?: string;
  inspection_checklist_id?: number;
  line_number: number;
  item_code: string;
  description: string;
  inspection_method?: string | null;
  expected_result?: string | null;
  is_mandatory: boolean;
  /** SQL `measurement_id` XFK Measurement nullable; NULL = yes/no check */
  measurement_id?: number | null;
  requires_measurement?: boolean;
  minimum_value?: number | null;
  maximum_value?: number | null;
  allowed_result?: InspectionResult | null;
  measurement_unit?: string | null;
  state: RowState;
}

export interface InspectionChecklistRecord {
  id: number;
  uuid?: string;
  entity_id?: number;
  code: string;
  name: string;
  description?: string | null;
  is_mandatory: boolean;
  version_number: number;
  effective_from: string;
  effective_to?: string | null;
  /** SQL `inspection_type_lookup_value_id` is nullable */
  inspection_type: InspectionType | null;
  procurement_category_id?: number | null;
  procurement_category_name?: string | null;
  items: InspectionChecklistItemRecord[];
  state: RowState;
}

// ─── Formatters & Badge Color Helpers ───

export const stripRichHtml = (html?: string | null): string => {
  if (!html) return '';
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
};

export const formatCurrency = (amount?: number | null, currency: string = 'ETB'): string => {
  const n = Number(amount ?? 0);
  const safe = Number.isFinite(n) ? n : 0;
  return (
    `${currency} ` +
    new Intl.NumberFormat('en-US', {
      style: 'decimal',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(safe)
  );
};

export const formatNumber = (val?: number | null): string => {
  const n = Number(val ?? 0);
  const safe = Number.isFinite(n) ? n : 0;
  return safe.toLocaleString('en-US');
};

export const formatDateMedium = (dateStr?: string | null): string => {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  } catch {
    return dateStr;
  }
};

export const formatDateTime = (dateStr?: string | null): string => {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return dateStr;
  }
};

export const getReceiptStatusBadgeColor = (status: GoodsReceiptStatus): BadgeColor => {
  switch (status) {
    case 'posted':
    case 'accepted':
      return 'success';
    case 'partially_accepted':
    case 'inspected':
      return 'blue';
    case 'pending_inspection':
    case 'received':
    case 'draft':
      return 'warning';
    case 'rejected':
    case 'cancelled':
      return 'error';
    default:
      return 'blue';
  }
};

export const getToleranceBadgeColor = (tol: ReceiptToleranceResult): BadgeColor => {
  switch (tol) {
    case 'within':
      return 'success';
    case 'over_approved':
    case 'under_closed':
      return 'blue';
    case 'over':
    case 'under':
      return 'warning';
    default:
      return 'blue';
  }
};

export const getNoticeStatusBadgeColor = (status: DeliveryNoticeStatus): BadgeColor => {
  switch (status) {
    case 'received':
      return 'success';
    case 'receiving':
    case 'partially_received':
      return 'blue';
    case 'arrived':
      return 'indigo';
    case 'in_transit':
    case 'announced':
      return 'warning';
    case 'cancelled':
    case 'no_show':
      return 'error';
    default:
      return 'blue';
  }
};

export const getInspectionResultBadgeColor = (res: InspectionResult): BadgeColor => {
  switch (res) {
    case 'passed':
      return 'success';
    case 'conditional':
      return 'warning';
    case 'failed':
      return 'error';
    default:
      return 'blue';
  }
};

export const getInspectionStatusBadgeColor = (status: InspectionStatus): BadgeColor => {
  switch (status) {
    case 'approved':
      return 'success';
    case 'submitted':
      return 'blue';
    case 'draft':
      return 'warning';
    case 'rejected':
    case 'cancelled':
      return 'error';
    default:
      return 'blue';
  }
};

export const getServiceAcceptanceBadgeColor = (status: ServiceAcceptanceStatus): BadgeColor => {
  switch (status) {
    case 'approved':
      return 'success';
    case 'submitted':
      return 'blue';
    case 'draft':
    case 'returned':
      return 'warning';
    case 'rejected':
    case 'cancelled':
      return 'error';
    default:
      return 'blue';
  }
};

export const getReturnStatusBadgeColor = (status: SupplierReturnStatus): BadgeColor => {
  switch (status) {
    case 'credited':
    case 'closed':
    case 'replaced':
      return 'success';
    case 'acknowledged':
    case 'dispatched':
      return 'blue';
    case 'approved':
      return 'indigo';
    case 'draft':
      return 'warning';
    case 'cancelled':
      return 'error';
    default:
      return 'blue';
  }
};

// ─── Select Options (Strict SQL Lookup Enums) ───

export const rejectionReasonOptions: Array<{ value: ReceiptRejectionReason; label: string }> = [
  { value: 'damaged', label: 'Damaged in Transit' },
  { value: 'defective', label: 'Defective / QC Failed' },
  { value: 'poor_quality', label: 'Poor Quality' },
  { value: 'expired', label: 'Expired / Short Shelf Life' },
  { value: 'spec_mismatch', label: 'Spec Mismatch' },
  { value: 'short', label: 'Quantity Shortage' },
  { value: 'wrong_item', label: 'Wrong Item' },
  { value: 'missing_document', label: 'Missing Certificate' }
];

export const quarantineLocationOptions = [
  { value: '42', label: 'Cold Quarantine 42' },
  { value: '43', label: 'Holding Bay 43' },
  { value: '45', label: 'Gate Quarantine 45' },
  { value: '46', label: 'Perishables Cooler 46' }
];

export const receiptStatusOptions = [
  { value: '', label: 'All Statuses' },
  { value: 'posted', label: 'Posted to Inventory' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'partially_accepted', label: 'Partially Accepted' },
  { value: 'inspected', label: 'Inspected' },
  { value: 'pending_inspection', label: 'Pending Inspection' },
  { value: 'received', label: 'Received at Gate' },
  { value: 'draft', label: 'Draft' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' }
];

export const noticeStatusOptions = [
  { value: '', label: 'All Notice Statuses' },
  { value: 'announced', label: 'Announced' },
  { value: 'in_transit', label: 'In Transit' },
  { value: 'arrived', label: 'Arrived at Gate' },
  { value: 'receiving', label: 'Receiving in Progress' },
  { value: 'received', label: 'Received' },
  { value: 'partially_received', label: 'Partially Received' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'no_show', label: 'No-Show' }
];

export const inspectionResultOptions = [
  { value: '', label: 'All Results' },
  { value: 'passed', label: 'Passed' },
  { value: 'conditional', label: 'Conditional Pass' },
  { value: 'failed', label: 'Failed' }
];

export const allowedInspectionResultOptions = [
  { value: 'passed', label: 'Passed' },
  { value: 'conditional', label: 'Conditional Pass' },
  { value: 'failed', label: 'Failed' }
];

export const inspectionTypeOptions: Array<{ value: InspectionType; label: string }> = [
  { value: 'visual', label: 'Visual Check' },
  { value: 'sampling', label: 'Sampling (AQL)' },
  { value: 'full', label: 'Full 100% Inspection' },
  { value: 'lab_test', label: 'Laboratory Test' },
  { value: 'third_party', label: 'Third-Party Inspection' }
];

export const inspectionMethodOptions: Array<{ value: string; label: string }> = [
  { value: 'Visual organoleptic check', label: 'Visual organoleptic check' },
  { value: 'Visual dock check', label: 'Visual dock check' },
  { value: 'Packaging & seal integrity check', label: 'Packaging & seal integrity check' },
  { value: 'Barcode / label & expiry verification', label: 'Barcode / label & expiry verification' },
  { value: 'Calibrated digital probe thermometer', label: 'Calibrated digital probe thermometer' },
  { value: 'Calibrated digital scale / weight check', label: 'Calibrated digital scale / weight check' },
  { value: 'Calibrated swatch scale', label: 'Calibrated swatch scale' },
  { value: 'Dimensional / caliper measurement', label: 'Dimensional / caliper measurement' },
  { value: 'Multimeter measurement at terminal block', label: 'Multimeter measurement at terminal block' },
  { value: 'Pressurized rinse cycle visual check', label: 'Pressurized rinse cycle visual check' },
  { value: 'Functional operation & load test', label: 'Functional operation & load test' },
  { value: 'Laboratory sample assay / COA check', label: 'Laboratory sample assay / COA check' }
];

export const dispositionOptions: Array<{ value: InspectionDisposition; label: string }> = [
  { value: 'accept', label: 'Accept into Stock' },
  { value: 'return', label: 'Return to Vendor (RTV)' },
  { value: 'rework', label: 'Rework by Supplier' },
  { value: 'scrap', label: 'Scrap on Site' },
  { value: 'accept_with_concession', label: 'Accept with Concession (Price Cut)' }
];

export const serviceAcceptanceTypeOptions: Array<{ value: ServiceAcceptanceType; label: string }> = [
  { value: 'periodic', label: 'Periodic (Monthly/Weekly)' },
  { value: 'milestone', label: 'Milestone Progress' },
  { value: 'full', label: 'Full Service Complete' },
  { value: 'partial', label: 'Partial Service' },
  { value: 'final', label: 'Final Acceptance (Starts Warranty)' }
];

export const serviceOwnerSelectOptions: Array<{ value: string; label: string }> = [
  ...buyerEmployeeOptions,
  { value: '92', label: 'Abebe Kassa (Facilities Lead)' },
  { value: '94', label: 'Bereket Tesfaye (IT Infrastructure Lead)' },
  { value: '95', label: 'Tadesse Bekele (Chief Security Officer)' }
];

export const serviceUnitOptions: Array<{ value: string; label: string }> = [
  { value: 'month', label: 'Month' },
  { value: 'hour', label: 'Hour' },
  { value: 'day', label: 'Day' },
  { value: 'visit', label: 'Visit / Call-Out' },
  { value: 'milestone', label: 'Milestone' },
  { value: 'job', label: 'Lump Sum / Job' },
  { value: 'SRV', label: 'Service Unit (SRV)' }
];

export const supplierReturnTypeOptions: Array<{ value: SupplierReturnType; label: string }> = [
  { value: 'quality', label: 'Quality Rejection' },
  { value: 'over_delivery', label: 'Over-Delivery Excess' },
  { value: 'wrong_item', label: 'Wrong Item Delivered' },
  { value: 'damaged', label: 'Damaged in Transit' },
  { value: 'expired', label: 'Expired / Near Expiry' },
  { value: 'recall', label: 'Supplier Recall' },
  { value: 'receipt_reversal', label: 'Receipt Reversal' }
];

export const storeLocationOptions = [
  ...deliveryLocationOptions,
  { value: '44', label: 'Linen Store 44' }
];

export const procurementCategoryOptions = procurementCategoriesStore.value.map((c) => ({
  value: String(c.id),
  label: `${c.name} (${c.code})`
}));

/** Preserved for backwards compatibility with DeliveryNotice* (out of scope for Section #7) */
export const samplePoOptions = [
  { value: '455', label: 'PO-2026-0455 (Ethio Telecom / Bakery Call-Off)' },
  { value: '468', label: 'PO-2026-0468 (Ethio Telecom / Branch Bakery Call-Off)' },
  { value: '501', label: 'PO-2026-0501 (Siemens Industrial Systems GmbH — Import Machinery)' },
  { value: '520', label: 'PO-2026-0520 (Awash Fresh Produce Agro-Industry)' },
  { value: '560', label: 'PO-2026-0560 (National Cleaning & Facility Services)' },
  { value: '561', label: 'PO-2026-0561 (Mohamed Chemical & Hygiene Products)' }
];

// ─── Authoritative Dynamic PRMS01–06 Cross-Module Selectors ───

export function isServiceCategory(categoryId?: number | null, categoryName?: string | null): boolean {
  if (categoryId) {
    const cat = procurementCategoriesStore.value.find((c) => c.id === categoryId);
    if (cat) {
      return cat.receipt_mode === 'service_acceptance' || cat.class_code === 'service' || cat.class_code === 'project';
    }
  }
  const name = (categoryName || '').toLowerCase();
  return name.includes('service') || name.includes('maintenance') || name.includes('renovation') || name.includes('laundry');
}

export function getPurchaseOrderById(poId?: number | null): PurchaseOrderRecord | null {
  if (!poId) return null;
  return purchaseOrdersStore.value.find((p) => p.id === poId) ?? null;
}

/**
 * Receivable GOODS Purchase Orders (status in issued | acknowledged | partially_received
 * and receipt_mode !== 'service_acceptance'). Optionally includes `includePoId` for edit mode.
 */
export function getReceivableGoodsPoOptions(includePoId?: number | null): Array<{ value: string; label: string }> {
  const receivableStatuses = new Set(['issued', 'acknowledged', 'partially_received']);
  return purchaseOrdersStore.value
    .filter((po) => {
      if (includePoId && po.id === includePoId) return true;
      if (po.state !== 'active') return false;
      if (!receivableStatuses.has(po.status)) return false;
      return !isServiceCategory(po.procurement_category_id, po.category_name);
    })
    .map((po) => ({
      value: String(po.id),
      label: `${po.order_number} — ${po.supplier_name} (${po.category_name})`
    }));
}

export const ELIGIBLE_GRN_NOTICE_STATUSES: DeliveryNoticeStatus[] = [
  'announced',
  'in_transit',
  'arrived',
  'receiving',
  'partially_received'
];

export function getDeliveryNoticeById(noticeId?: number | string | null): DeliveryNoticeRecord | null {
  if (noticeId === null || noticeId === undefined || noticeId === '') return null;
  const num = Number(noticeId);
  return deliveryNoticesStore.value.find((n) => n.id === num) ?? null;
}

/**
 * Eligible Delivery Notices (ASN) that can populate a Goods Receipt.
 * When `purchaseOrderId` is provided (and `includeAllEligible` is false), filters strictly to that PO.
 */
export function getEligibleDeliveryNoticeOptions(options?: {
  purchaseOrderId?: number | null;
  includeNoticeId?: number | null;
  filterByPo?: boolean;
}): Array<{ value: string; label: string }> {
  const eligible = new Set<DeliveryNoticeStatus>(ELIGIBLE_GRN_NOTICE_STATUSES);
  const poId = options?.purchaseOrderId ?? null;
  const includeId = options?.includeNoticeId ?? null;
  const filterByPo = Boolean(options?.filterByPo && poId);

  const formatNoticeStatus = (st: DeliveryNoticeStatus) =>
    st
      .split('_')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');

  const rows = deliveryNoticesStore.value.filter((n) => {
    if (includeId && n.id === includeId) return true;
    if (n.state !== 'active') return false;
    if (!eligible.has(n.status)) return false;
    if (filterByPo && n.purchase_order_id !== poId) return false;
    return true;
  });

  return [
    { value: '', label: 'None (Direct from PO)' },
    ...rows.map((n) => ({
      value: String(n.id),
      label: `${n.notice_number} — ${n.purchase_order_number} · ${n.supplier_name} (${formatNoticeStatus(n.status)})`
    }))
  ];
}

/**
 * Service Purchase Orders eligible for Service Acceptance (category receipt_mode === 'service_acceptance'
 * and status in issued | acknowledged | partially_received). Optionally includes `includePoId` for edit mode.
 */
export function getServicePoOptions(includePoId?: number | null): Array<{ value: string; label: string }> {
  const acceptableStatuses = new Set(['issued', 'acknowledged', 'partially_received', 'fully_received']);
  return purchaseOrdersStore.value
    .filter((po) => {
      if (includePoId && po.id === includePoId) return true;
      if (po.state !== 'active') return false;
      if (!acceptableStatuses.has(po.status)) return false;
      return isServiceCategory(po.procurement_category_id, po.category_name);
    })
    .map((po) => ({
      value: String(po.id),
      label: `${po.order_number} — ${po.supplier_name} (${po.category_name})`
    }));
}

export function getProcurementCategoryOptionsForGrn(): Array<{ value: string; label: string }> {
  return procurementCategoriesStore.value
    .filter((c) => c.state === 'active')
    .map((c) => ({
      value: String(c.id),
      label: `${c.name} (${c.code})`
    }));
}

export function getSupplierPriceListItemOptions(supplierId?: number | null): Array<{ value: string; label: string; unit_price: number; measurement: string; product_name: string }> {
  if (!supplierId) return [];
  const matchingSuppliers = suppliersStore.value.filter((s) => s.id === supplierId);

  return matchingSuppliers.flatMap((s) =>
    (s.price_lists || [])
      .filter((pl) => pl.status === 'active')
      .flatMap((pl) =>
        pl.items
          .filter((item) => item.is_available)
          .map((item) => ({
            value: String(item.id),
            label: `${item.supplier_item_code} — ${item.product_name} (${formatCurrency(item.unit_price, pl.currency_id)}/${item.measurement_id})`,
            unit_price: item.unit_price,
            measurement: item.measurement_id,
            product_name: item.product_name
          }))
      )
  );
}

export function getContractMilestoneOptions(contractId?: number | null): Array<{ value: string; label: string; milestone_value: number; milestone_percent: number | null }> {
  if (!contractId) return [];
  const contracts = procurementContractsStore.value.filter((c) => c.id === contractId);

  return contracts.flatMap((c) =>
    c.milestones
      .filter((m) => m.state === 'active' && m.status !== 'cancelled')
      .map((m) => ({
        value: String(m.id),
        label: `${c.contract_number} · M${m.milestone_number}: ${m.name} (${formatCurrency(m.milestone_value, c.currency_code)})`,
        milestone_value: m.milestone_value,
        milestone_percent: c.contract_value > 0 ? Number(((m.milestone_value / c.contract_value) * 100).toFixed(2)) : null
      }))
  );
}

export function getRemainingServicePoLineQty(
  poId: number,
  poLineId: number,
  excludeAcceptanceId?: number | null
): number {
  const po = purchaseOrdersStore.value.find((p) => p.id === poId);
  const poLine = po?.lines.find((pl) => pl.id === poLineId);
  if (!poLine) return 0;

  const priorOnOtherAcceptances = serviceAcceptancesStore.value
    .filter(
      (a) =>
        a.id !== excludeAcceptanceId &&
        a.purchase_order_id === poId &&
        a.state === 'active' &&
        !['rejected', 'cancelled'].includes(a.status)
    )
    .flatMap((a) => a.lines)
    .filter((l) => l.purchase_order_line_id === poLineId && l.state === 'active')
    .reduce((sum, l) => sum + Number(l.accepted_quantity || 0), 0);

  const alreadyConsumed = Math.max(Number(poLine.accepted_quantity || 0), priorOnOtherAcceptances);
  return Number(Math.max(0, Number(poLine.ordered_quantity || 0) - alreadyConsumed).toFixed(4));
}

export function validateServiceAcceptanceForSubmission(rec: ServiceAcceptanceRecord): string | null {
  if (!rec.purchase_order_id) return 'Select a Service Purchase Order before submitting.';
  if (!rec.service_owner_employee_id) return 'Assign a Certifying Service Owner before submitting.';
  if (!rec.service_period_from || !rec.service_period_to) {
    return 'Complete both Service Period From and Service Period To dates before submitting.';
  }
  if (rec.service_period_to < rec.service_period_from) {
    return 'Service Period To must be on or after Service Period From.';
  }
  const deliverable = stripRichHtml(rec.deliverable_description);
  if (!deliverable || deliverable === 'Pending deliverable scope entry.') {
    return 'Enter Deliverable Scope Delivered before submitting for approval.';
  }
  const evidence = stripRichHtml(rec.completion_evidence);
  if (!evidence || evidence === 'Pending completion evidence.') {
    return 'Enter Completion Evidence before submitting for approval.';
  }
  if (!rec.lines || rec.lines.length === 0) {
    return 'Add at least one certified service line before submitting.';
  }
  for (let i = 0; i < rec.lines.length; i++) {
    const l = rec.lines[i];
    const gross = Number(l.accepted_amount || 0);
    const ded = Number(l.deduction_amount || 0);
    if (!l.purchase_order_line_id) {
      return `Line #${i + 1}: select a Source PO Line.`;
    }
    if (!l.description?.trim()) {
      return `Line #${i + 1}: deliverable description is required.`;
    }
    if (gross <= 0) {
      return `Line #${i + 1}: Gross Accepted Amount must be greater than 0.`;
    }
    if (l.accepted_percent !== null && l.accepted_percent !== undefined) {
      const pct = Number(l.accepted_percent);
      if (pct < 0 || pct > 100) {
        return `Line #${i + 1}: Completion Percent must be between 0 and 100%.`;
      }
    }
    if (ded < 0 || ded > gross) {
      return `Line #${i + 1}: SLA Deduction cannot exceed Gross Accepted Amount.`;
    }
    if (ded > 0 && !l.deduction_reason?.trim()) {
      return `Line #${i + 1}: enter an SLA Deduction Reason before submitting.`;
    }
    if (rec.acceptance_type === 'milestone' && rec.procurement_contract_id && !l.contract_milestone_id) {
      return `Line #${i + 1}: link a Contract Milestone for Milestone Acceptance.`;
    }
  }
  return null;
}

export function findContractForPurchaseOrder(po?: PurchaseOrderRecord | null) {
  if (!po) return null;
  if (po.procurement_contract_id) {
    const byId = procurementContractsStore.value.find(
      (c) => c.id === po.procurement_contract_id || c.contract_number === po.procurement_contract_number
    );
    if (byId) return byId;
  }
  return (
    procurementContractsStore.value.find(
      (c) => c.supplier_id === po.supplier_id && c.status === 'active'
    ) ?? null
  );
}

export function getSupplierClaimOptions(supplierId?: number | null): Array<{ value: string; label: string; claim_number: string }> {
  const filtered = supplierId
    ? supplierClaimsStore.value.filter((clm) => clm.supplier_id === supplierId && clm.state === 'active')
    : supplierClaimsStore.value.filter((clm) => clm.state === 'active');
  const source = filtered.length > 0 ? filtered : supplierClaimsStore.value.filter((c) => c.state === 'active');
  return source.map((clm) => ({
    value: String(clm.id),
    label: `${clm.claim_number} — ${clm.supplier_name} (${clm.claim_type.replace(/_/g, ' ')})`,
    claim_number: clm.claim_number
  }));
}

export function findImportShipmentForPo(poId?: number | null): ImportShipmentRecord | null {
  if (!poId) return null;
  return (
    importShipmentsStore.value.find((s) =>
      s.orders.some((o) => o.purchase_order_id === poId)
    ) ?? null
  );
}

export function getImportShipmentById(id?: number | null): ImportShipmentRecord | null {
  if (!id) return null;
  return importShipmentsStore.value.find((s) => s.id === id) ?? null;
}

export function getImportShipmentOptionsForPo(
  poId?: number | null
): Array<{ value: string; label: string }> {
  const active = importShipmentsStore.value.filter(
    (s) => s.state === 'active' && s.status !== 'cancelled'
  );
  const matched = poId
    ? active.filter((s) => s.orders.some((o) => o.purchase_order_id === poId))
    : [];
  const source = matched.length > 0 ? matched : active;
  return [
    { value: '', label: 'None / Direct Inland Leg' },
    ...source.map((s) => ({
      value: String(s.id),
      label: `${s.shipment_number} — ${s.supplier_name} (${s.shipment_mode.toUpperCase()})`
    }))
  ];
}

export interface ReceivingStaffMember {
  id: number;
  name: string;
  role: string;
}

export const receivingStaffCatalogue: ReceivingStaffMember[] = [
  { id: 91, name: 'Meseret Tadesse', role: 'Receiving Dock Officer' },
  { id: 92, name: 'Abebe Kassa', role: 'Import & Gate Officer' },
  { id: 90, name: 'Yonas Alemu', role: 'Quality Inspection Lead' },
  { id: 95, name: 'Almaz Mengistu', role: 'Warehouse Supervisor' },
  { id: 88, name: 'Hanna Girma', role: 'Senior Buyer' }
];

export const receivingStaffOptions = receivingStaffCatalogue.map((emp) => ({
  value: String(emp.id),
  label: `${emp.name} — ${emp.role}`
}));

export interface InspectionEmployeeEntry {
  id: number;
  name: string;
  roleTitle: string;
}

export const inspectionEmployeeDirectory: InspectionEmployeeEntry[] = [
  { id: 91, name: 'Meseret Tadesse', roleTitle: 'Receiving QA Officer' },
  { id: 90, name: 'Yonas Alemu', roleTitle: 'Quality Inspection Lead' },
  { id: 92, name: 'Abebe Kassa', roleTitle: 'Import & Gate Officer' },
  { id: 95, name: 'Almaz Mengistu', roleTitle: 'Warehouse Supervisor' },
  { id: 88, name: 'Hanna Girma', roleTitle: 'Senior Buyer' },
  { id: 101, name: 'Dawit Mekonnen', roleTitle: 'Receiving Panel Chair' },
  { id: 102, name: 'Amanuel Tesfaye', roleTitle: 'Tender Committee Chair' },
  { id: 103, name: 'Dr. Selamawit Bekele', roleTitle: 'Technical Evaluation Chair' },
  { id: 104, name: 'Bereket Alemu', roleTitle: 'Financial Evaluation Chair' },
  { id: 105, name: 'Mekdes Tadesse', roleTitle: 'Contract Negotiation Chair' },
  { id: 106, name: 'Tadesse Hailu', roleTitle: 'Food Safety & Lab Specialist' },
  { id: 107, name: 'Tigist Worku', roleTitle: 'Internal Auditor' }
];

export const inspectionEmployeeSelectOptions = inspectionEmployeeDirectory.map((emp) => ({
  value: String(emp.id),
  label: `${emp.name} (${emp.roleTitle})`
}));

export function getInspectionEmployeeById(
  id?: number | string | null
): InspectionEmployeeEntry | null {
  if (id === null || id === undefined || id === '') return null;
  const num = Number(id);
  return inspectionEmployeeDirectory.find((e) => e.id === num) ?? null;
}

export function getInspectionEmployeeByName(name?: string | null): InspectionEmployeeEntry | null {
  if (!name) return null;
  const norm = name.trim().toLowerCase();
  return inspectionEmployeeDirectory.find((e) => e.name.toLowerCase() === norm) ?? null;
}

export interface CommitteeMemberSeat {
  committee_member_id: number;
  committee_id: number;
  employee_id: number;
  attendee_name: string;
  role: InspectionAttendanceRecord['role'];
}

export const committeeMemberRoster: CommitteeMemberSeat[] = [
  // COM-TND-031 Tender Committee
  { committee_member_id: 3101, committee_id: 31, employee_id: 102, attendee_name: 'Amanuel Tesfaye', role: 'chair' },
  { committee_member_id: 3102, committee_id: 31, employee_id: 88, attendee_name: 'Hanna Girma', role: 'secretary' },
  { committee_member_id: 3103, committee_id: 31, employee_id: 107, attendee_name: 'Tigist Worku', role: 'auditor' },
  // COM-TEC-032 Technical Panel
  { committee_member_id: 3201, committee_id: 32, employee_id: 103, attendee_name: 'Dr. Selamawit Bekele', role: 'chair' },
  { committee_member_id: 3202, committee_id: 32, employee_id: 90, attendee_name: 'Yonas Alemu', role: 'technical_expert' },
  { committee_member_id: 3203, committee_id: 32, employee_id: 106, attendee_name: 'Tadesse Hailu', role: 'member' },
  // COM-RCV-033 Receiving Panel
  { committee_member_id: 3301, committee_id: 33, employee_id: 101, attendee_name: 'Dawit Mekonnen', role: 'chair' },
  { committee_member_id: 3302, committee_id: 33, employee_id: 91, attendee_name: 'Meseret Tadesse', role: 'member' },
  { committee_member_id: 3303, committee_id: 33, employee_id: 90, attendee_name: 'Yonas Alemu', role: 'technical_expert' },
  { committee_member_id: 3304, committee_id: 33, employee_id: 95, attendee_name: 'Almaz Mengistu', role: 'secretary' },
  // COM-MGT-034 Management Committee
  { committee_member_id: 3401, committee_id: 34, employee_id: 88, attendee_name: 'Hanna Girma', role: 'chair' },
  { committee_member_id: 3402, committee_id: 34, employee_id: 104, attendee_name: 'Bereket Alemu', role: 'member' },
  { committee_member_id: 3403, committee_id: 34, employee_id: 107, attendee_name: 'Tigist Worku', role: 'auditor' },
  // COM-FIN-035 Financial Evaluation Board
  { committee_member_id: 3501, committee_id: 35, employee_id: 104, attendee_name: 'Bereket Alemu', role: 'chair' },
  { committee_member_id: 3502, committee_id: 35, employee_id: 107, attendee_name: 'Tigist Worku', role: 'auditor' },
  { committee_member_id: 3503, committee_id: 35, employee_id: 95, attendee_name: 'Almaz Mengistu', role: 'member' },
  // COM-CNT-036 Contract Negotiation Committee
  { committee_member_id: 3601, committee_id: 36, employee_id: 105, attendee_name: 'Mekdes Tadesse', role: 'chair' },
  { committee_member_id: 3602, committee_id: 36, employee_id: 88, attendee_name: 'Hanna Girma', role: 'member' },
  { committee_member_id: 3603, committee_id: 36, employee_id: 92, attendee_name: 'Abebe Kassa', role: 'secretary' }
];

export function getCommitteeMembersByCommitteeId(committeeId?: number | string | null): CommitteeMemberSeat[] {
  if (!committeeId) return [];
  const num = Number(committeeId);
  return committeeMemberRoster.filter((m) => m.committee_id === num);
}

export const samplingBasisOptions = [
  { value: 'AQL 1.0 Tightened Inspection', label: 'AQL 1.0 Tightened Inspection' },
  { value: 'AQL 2.5 Normal Inspection', label: 'AQL 2.5 Normal Inspection' },
  { value: 'AQL 4.0 Reduced Inspection', label: 'AQL 4.0 Reduced Inspection' },
  { value: 'ISO 2859-1 General Level II', label: 'ISO 2859-1 General Level II' },
  { value: 'ANSI/ASQ Z1.4 Lot Sampling', label: 'ANSI/ASQ Z1.4 Lot Sampling' },
  { value: 'Random Stratified Sample', label: 'Random Stratified Sample' }
];

export function getSupplierSelectOptions(): Array<{ value: string; label: string }> {
  return suppliersStore.value.map((s) => ({
    value: String(s.id),
    label: s.trade_name || s.legal_name
  }));
}

export interface InventoryGatePassRecord {
  id: number;
  gate_pass_number: string; // e.g., GP-2026-1201
  direction: 'inbound' | 'outbound';
  source_type: 'delivery_notice' | 'goods_receipt' | 'supplier_return';
  source_id: number;
  source_number: string;
  issued_at: string;
  location_id: number;
  location_name: string;
  vehicle_plate?: string | null;
  driver_name?: string | null;
  waybill_number?: string | null;
  supplier_name: string;
  authorized_lines_count: number;
  authorized_quantity: number;
  authorized_by: string;
}

export const inventoryGatePassesStore = ref<InventoryGatePassRecord[]>([
  {
    id: 1042,
    gate_pass_number: 'GP-2026-1042',
    direction: 'inbound',
    source_type: 'goods_receipt',
    source_id: 9912,
    source_number: 'GRN-9912',
    issued_at: '2026-08-03T07:15:00',
    location_id: 41,
    location_name: 'F&B Store 41',
    vehicle_plate: '3-A12345',
    driver_name: 'Dawit Mengistu',
    waybill_number: 'WB-9901',
    supplier_name: 'Ethio Telecom',
    authorized_lines_count: 1,
    authorized_quantity: 1154,
    authorized_by: 'Meseret Tadesse'
  },
  {
    id: 1088,
    gate_pass_number: 'GP-2026-1088',
    direction: 'inbound',
    source_type: 'goods_receipt',
    source_id: 9940,
    source_number: 'GRN-9940',
    issued_at: '2026-08-12T08:00:00',
    location_id: 42,
    location_name: 'Cold Room 42',
    vehicle_plate: '3-A88710',
    driver_name: 'Tadesse Bekele',
    waybill_number: 'WB-9930',
    supplier_name: 'Awash Produce PLC',
    authorized_lines_count: 2,
    authorized_quantity: 500,
    authorized_by: 'Meseret Tadesse'
  },
  {
    id: 1092,
    gate_pass_number: 'GP-2026-1092',
    direction: 'inbound',
    source_type: 'delivery_notice',
    source_id: 1,
    source_number: 'DN-0311',
    issued_at: '2026-08-10T07:00:00',
    location_id: 41,
    location_name: 'F&B Store 41',
    vehicle_plate: '3-A12345',
    driver_name: 'Dawit Mengistu',
    waybill_number: 'WB-9950',
    supplier_name: 'Ethio Telecom',
    authorized_lines_count: 1,
    authorized_quantity: 1154,
    authorized_by: 'Meseret Tadesse'
  },
  {
    id: 1150,
    gate_pass_number: 'GP-2026-1150',
    direction: 'inbound',
    source_type: 'goods_receipt',
    source_id: 9965,
    source_number: 'GRN-9965',
    issued_at: '2026-10-24T09:00:00',
    location_id: 40,
    location_name: 'Main Store 40',
    vehicle_plate: '3-B99112',
    driver_name: 'Abebe Kebede',
    waybill_number: 'DJIB-ADD-441',
    supplier_name: 'Siemens AG',
    authorized_lines_count: 1,
    authorized_quantity: 3,
    authorized_by: 'Abebe Kassa'
  },
  {
    id: 41,
    gate_pass_number: 'GP-2026-0041',
    direction: 'outbound',
    source_type: 'supplier_return',
    source_id: 880,
    source_number: 'RTV-2026-9',
    issued_at: '2026-08-04T09:30:00',
    location_id: 41,
    location_name: 'F&B Store 41',
    supplier_name: 'Ethio Telecom',
    authorized_lines_count: 1,
    authorized_quantity: 50,
    authorized_by: 'Yonas Alemu'
  },
  {
    id: 52,
    gate_pass_number: 'GP-2026-0052',
    direction: 'outbound',
    source_type: 'supplier_return',
    source_id: 881,
    source_number: 'RTV-2026-10',
    issued_at: '2026-08-12T14:20:00',
    location_id: 41,
    location_name: 'F&B Store 41',
    supplier_name: 'Ethio Telecom',
    authorized_lines_count: 1,
    authorized_quantity: 20,
    authorized_by: 'Yonas Alemu'
  },
  {
    id: 60,
    gate_pass_number: 'GP-2026-0060',
    direction: 'outbound',
    source_type: 'supplier_return',
    source_id: 882,
    source_number: 'RTV-2026-11',
    issued_at: '2026-08-14T11:30:00',
    location_id: 41,
    location_name: 'F&B Store 41',
    supplier_name: 'Ethio Telecom',
    authorized_lines_count: 1,
    authorized_quantity: 30,
    authorized_by: 'Yonas Alemu'
  }
]);

export function generateInventoryGatePass(params: {
  direction: 'inbound' | 'outbound';
  source_type: 'delivery_notice' | 'goods_receipt' | 'supplier_return';
  source_id: number;
  source_number: string;
  location_id: number;
  location_name: string;
  supplier_name: string;
  vehicle_plate?: string | null;
  driver_name?: string | null;
  waybill_number?: string | null;
  authorized_lines_count: number;
  authorized_quantity: number;
  authorized_by: string;
}): InventoryGatePassRecord {
  const maxId = inventoryGatePassesStore.value.reduce((acc, g) => Math.max(acc, g.id), 1200);
  const nextId = maxId + 1;
  const year = new Date().getFullYear();
  const gatePassNumber = `GP-${year}-${String(nextId).padStart(4, '0')}`;
  const record: InventoryGatePassRecord = {
    id: nextId,
    gate_pass_number: gatePassNumber,
    direction: params.direction,
    source_type: params.source_type,
    source_id: params.source_id,
    source_number: params.source_number,
    issued_at: new Date().toISOString(),
    location_id: params.location_id,
    location_name: params.location_name,
    vehicle_plate: params.vehicle_plate ?? null,
    driver_name: params.driver_name ?? null,
    waybill_number: params.waybill_number ?? null,
    supplier_name: params.supplier_name,
    authorized_lines_count: params.authorized_lines_count,
    authorized_quantity: params.authorized_quantity,
    authorized_by: params.authorized_by
  };
  inventoryGatePassesStore.value.unshift(record);
  return record;
}

export function formatGatePassReference(
  gatePassNumber?: string | null,
  gatePassId?: number | string | null
): string | null {
  if (gatePassNumber) return gatePassNumber;
  if (gatePassId === null || gatePassId === undefined || gatePassId === '') return null;
  if (typeof gatePassId === 'string') {
    if (gatePassId.startsWith('GP-')) return gatePassId;
    const matched = inventoryGatePassesStore.value.find((g) => String(g.id) === gatePassId);
    return matched?.gate_pass_number ?? `GP-2026-${gatePassId.padStart(4, '0')}`;
  }
  const matched = inventoryGatePassesStore.value.find((g) => g.id === gatePassId);
  return matched?.gate_pass_number ?? `GP-2026-${String(gatePassId).padStart(4, '0')}`;
}

export function getReceivingStaffById(id?: number | string | null): ReceivingStaffMember | null {
  if (id === null || id === undefined || id === '') return null;
  const num = Number(id);
  return receivingStaffCatalogue.find((e) => e.id === num) ?? null;
}

export function getCommitteeMandateForInspection(
  committeeId?: number | null
): ProcurementCommitteeMandateRecord | null {
  if (!committeeId) return null;
  return (
    committeeMandatesStore.value.find(
      (m) => m.committee_id === committeeId && m.purpose === 'inspection' && m.state === 'active'
    ) ??
    committeeMandatesStore.value.find(
      (m) => m.committee_id === committeeId && m.state === 'active'
    ) ??
    null
  );
}

// ─── Receipt Tolerance Rule Engine (PRMS01-01 ReceiptToleranceRule) ───

export function findMatchingReceiptToleranceRule(
  categoryId?: number | null,
  supplierId?: number | null,
  productId?: number | null
): ReceiptToleranceRuleRecord | null {
  const today = new Date().toISOString().slice(0, 10);
  const candidates = receiptToleranceRulesStore.value.filter((r) => {
    if (r.state !== 'active') return false;
    if (r.effective_from && r.effective_from > today) return false;
    if (r.effective_to && r.effective_to < today) return false;
    const prodOk = r.product_id === null || (productId != null && r.product_id === productId);
    const suppOk = r.supplier_id === null || (supplierId != null && r.supplier_id === supplierId);
    const catOk = r.procurement_category_id === null || (categoryId != null && r.procurement_category_id === categoryId);
    return prodOk && suppOk && catOk;
  });

  if (candidates.length === 0) return null;
  // Lowest priority wins (SQL comment: priority smallint -- lowest wins on a tie), then highest specificity
  return [...candidates].sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    const specA = (a.product_id ? 4 : 0) + (a.supplier_id ? 2 : 0) + (a.procurement_category_id ? 1 : 0);
    const specB = (b.product_id ? 4 : 0) + (b.supplier_id ? 2 : 0) + (b.procurement_category_id ? 1 : 0);
    return specB - specA;
  })[0];
}

export interface ReceiptToleranceEvaluation {
  ruleId: number | null;
  varianceQty: number;
  variancePercent: number;
  toleranceResult: ReceiptToleranceResult;
  isOutOfTolerance: boolean;
  requiresApproval: boolean;
  isBlocked: boolean;
  isEarly: boolean;
  isLate: boolean;
  summary: string;
}

export function evaluateReceiptTolerance(
  rule: ReceiptToleranceRuleRecord | null,
  orderedQty: number,
  receivedQty: number,
  daysVariance: number = 0
): ReceiptToleranceEvaluation {
  const base = Number(orderedQty || 0);
  const rec = Number(receivedQty || 0);
  const varianceQty = rec - base;
  const variancePercent = base > 0 ? Number(((Math.abs(varianceQty) / base) * 100).toFixed(2)) : 0;

  const maxOver = rule ? Number(rule.over_receipt_percent || 0) : 0;
  const maxUnder = rule ? Number(rule.under_receipt_percent || 0) : 0;
  const earlyGrace = rule ? Number(rule.early_delivery_days || 0) : 0;
  const lateGrace = rule ? Number(rule.late_delivery_days || 0) : 0;

  const isEarly = daysVariance < 0 && Math.abs(daysVariance) > earlyGrace;
  const isLate = daysVariance > 0 && daysVariance > lateGrace;

  let toleranceResult: ReceiptToleranceResult = 'within';
  let isOutOfTolerance = false;
  let requiresApproval = false;
  let isBlocked = false;
  let summary = 'Within tolerance';

  if (base > 0 && rec > base) {
    if (variancePercent <= maxOver) {
      toleranceResult = 'within';
      summary = `Overage +${variancePercent}% within +${maxOver}% policy limit`;
    } else {
      toleranceResult = 'over';
      isOutOfTolerance = true;
      const action = rule?.over_action_lookup_value_id ?? 'require_approval';
      isBlocked = action === 'block';
      requiresApproval = action === 'require_approval' || action === 'block';
      summary = `Over-receipt +${variancePercent}% exceeds +${maxOver}% limit (${action.replace(/_/g, ' ')})`;
    }
  } else if (base > 0 && rec < base) {
    if (variancePercent <= maxUnder) {
      const underAction = rule?.under_action_lookup_value_id ?? 'keep_open';
      toleranceResult = underAction === 'auto_close' ? 'under_closed' : 'within';
      summary =
        underAction === 'auto_close'
          ? `Shortfall -${variancePercent}% within -${maxUnder}% (auto-closes line)`
          : `Shortfall -${variancePercent}% within -${maxUnder}% policy limit`;
    } else {
      toleranceResult = 'under';
      isOutOfTolerance = true;
      const underAction = rule?.under_action_lookup_value_id ?? 'warn';
      isBlocked = underAction === 'block';
      requiresApproval = underAction === 'require_approval' || underAction === 'block';
      summary = `Shortfall -${variancePercent}% exceeds -${maxUnder}% limit (${underAction.replace(/_/g, ' ')})`;
    }
  }

  if (isEarly || isLate) {
    isOutOfTolerance = true;
    requiresApproval = true;
    summary = isLate
      ? `${summary}; arrived ${daysVariance}d late (grace ${lateGrace}d)`
      : `${summary}; arrived ${Math.abs(daysVariance)}d early (grace ${earlyGrace}d)`;
  }

  return {
    ruleId: rule?.id ?? null,
    varianceQty,
    variancePercent,
    toleranceResult,
    isOutOfTolerance,
    requiresApproval,
    isBlocked,
    isEarly,
    isLate,
    summary
  };
}

export function computeDaysVariance(receivedAt?: string | null, promisedDate?: string | null): number {
  if (!receivedAt || !promisedDate) return 0;
  const recDay = new Date(receivedAt.slice(0, 10) + 'T00:00:00');
  const dueDay = new Date(promisedDate.slice(0, 10) + 'T00:00:00');
  if (Number.isNaN(recDay.getTime()) || Number.isNaN(dueDay.getTime())) return 0;
  return Math.round((recDay.getTime() - dueDay.getTime()) / (1000 * 60 * 60 * 24));
}

// ─── Checklist Helpers ───

export function isChecklistInUse(checklistId: number): boolean {
  return goodsInspectionsStore.value.some((i) => i.inspection_checklist_id === checklistId);
}

export function findMatchingChecklistForCategory(categoryId?: number | null): InspectionChecklistRecord | null {
  const today = new Date().toISOString().slice(0, 10);
  const activeCurrent = inspectionChecklistsStore.value.filter(
    (c) =>
      c.state === 'active' &&
      (!c.effective_from || c.effective_from <= today) &&
      (!c.effective_to || c.effective_to >= today)
  );
  if (categoryId) {
    const exact = activeCurrent
      .filter((c) => c.procurement_category_id === categoryId)
      .sort((a, b) => b.version_number - a.version_number)[0];
    if (exact) return exact;
  }
  return (
    activeCurrent
      .filter((c) => c.procurement_category_id === null)
      .sort((a, b) => b.version_number - a.version_number)[0] ?? null
  );
}

export function formatInspectionTypeLabel(t?: InspectionType | null): string {
  if (!t) return 'Any Methodology';
  return inspectionTypeOptions.find((o) => o.value === t)?.label ?? t;
}

export function generateNextChecklistCode(): string {
  const year = new Date().getFullYear();
  const prefix = `CHK-${year}-`;
  let maxSeq = inspectionChecklistsStore.value.length;
  for (const c of inspectionChecklistsStore.value) {
    const match = c.code.match(/^CHK-\d{4}-(\d+)$/i);
    if (match) {
      const n = Number(match[1]);
      if (!Number.isNaN(n) && n > maxSeq) maxSeq = n;
    }
  }
  let candidate = `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
  const existingCodes = new Set(inspectionChecklistsStore.value.map((c) => c.code.toUpperCase()));
  while (existingCodes.has(candidate.toUpperCase())) {
    maxSeq += 1;
    candidate = `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
  }
  return candidate;
}

export function formatChecklistItemCode(index: number): string {
  return `CHK-${String(index + 1).padStart(2, '0')}`;
}

// ─── Cross-Module Lifecycle Propagators (Inspection -> GRN -> PO -> RTV) ───

export function applyApprovedInspectionToGrn(inspection: GoodsInspectionRecord): void {
  const grn = goodsReceiptsStore.value.find((g) => g.id === inspection.goods_receipt_id);
  if (!grn || grn.status === 'posted' || grn.status === 'cancelled') return;

  inspection.lines.forEach((il) => {
    const grnLine = grn.lines.find((gl) => gl.id === il.goods_receipt_line_id);
    if (!grnLine) return;

    const received = Number(grnLine.received_quantity || 0);
    const inspected = Number(il.inspected_quantity || 0);
    const passed = Number(il.passed_quantity || 0);
    const failed = Number(il.failed_quantity || 0);

    if (il.disposition === 'accept_with_concession') {
      // Conceded goods are accepted into stock with an agreed price cut
      grnLine.accepted_quantity =
        inspection.inspection_type === 'sampling' && received > inspected
          ? received
          : Math.min(received, passed + failed);
      grnLine.rejected_quantity = 0;
      grnLine.quarantined_quantity = Math.max(0, received - grnLine.accepted_quantity);
    } else if (il.disposition === 'rework') {
      // Units sent for rework remain quarantined (not rejected/returned) until re-verified
      grnLine.accepted_quantity = Math.min(received, passed);
      grnLine.rejected_quantity = 0;
      grnLine.quarantined_quantity = Math.max(0, received - grnLine.accepted_quantity);
    } else if (
      il.disposition === 'accept' &&
      inspection.inspection_type === 'sampling' &&
      failed === 0 &&
      passed >= inspected &&
      inspected > 0
    ) {
      // Passing AQL sample clears the entire received lot into accepted stock
      grnLine.accepted_quantity = received;
      grnLine.rejected_quantity = 0;
      grnLine.quarantined_quantity = 0;
    } else {
      // Standard accept / return / scrap verdict
      grnLine.accepted_quantity = Math.min(received, passed);
      grnLine.rejected_quantity = Math.min(Math.max(0, received - grnLine.accepted_quantity), failed);
      grnLine.quarantined_quantity = Math.max(0, received - grnLine.accepted_quantity - grnLine.rejected_quantity);
    }

    if (grnLine.rejected_quantity > 0) {
      if (il.inspector_comment && !grnLine.rejection_reason) {
        grnLine.rejection_reason = il.inspector_comment;
      }
      if (!grnLine.rejection_reason_lookup_value_id) {
        grnLine.rejection_reason_lookup_value_id = 'defective';
      }
    }

    grnLine.status =
      grnLine.quarantined_quantity > 0
        ? 'quarantined'
        : grnLine.rejected_quantity > 0 && grnLine.accepted_quantity > 0
          ? 'partially_accepted'
          : grnLine.rejected_quantity > 0 && grnLine.accepted_quantity === 0
            ? 'rejected'
            : 'accepted';
  });

  const prevStatus = grn.status;
  grn.status = 'inspected';
  if (!grn.status_logs) grn.status_logs = [];
  grn.status_logs.push({
    id: Date.now() + Math.floor(Math.random() * 100),
    goods_receipt_id: grn.id,
    from_status: prevStatus,
    to_status: 'inspected',
    changed_at: new Date().toISOString(),
    changed_by: inspection.inspected_by || 'Quality Inspection',
    reason: `${inspection.inspection_number} approved (${inspection.overall_result}); accepted/quarantined/rejected splits propagated to GRN lines.`
  });
}

export function promoteOverToleranceLines(grn: GoodsReceiptRecord): number {
  if (!stripRichHtml(grn.tolerance_exception_note)) return 0;
  let promoted = 0;
  grn.lines.forEach((line) => {
    if (line.tolerance_result === 'over') {
      line.tolerance_result = 'over_approved';
      line.tolerance_result_lookup_value_id = 'over_approved';
      promoted += 1;
    }
  });
  return promoted;
}

export function applyPostedGrnToPo(grn: GoodsReceiptRecord): void {
  const po = purchaseOrdersStore.value.find((p) => p.id === grn.purchase_order_id);
  if (!po) return;

  const prevPoStatus = po.status;
  grn.lines.forEach((gl) => {
    const poLine: PurchaseOrderLineRecord | undefined =
      po.lines.find((pl) => pl.id === gl.purchase_order_line_id) ??
      po.lines.find((pl) => pl.line_number === gl.line_number);
    if (!poLine) return;

    poLine.received_quantity = Number(poLine.received_quantity || 0) + Number(gl.received_quantity || 0);
    poLine.accepted_quantity = Number(poLine.accepted_quantity || 0) + Number(gl.accepted_quantity || 0);
    poLine.rejected_quantity = Number(poLine.rejected_quantity || 0) + Number(gl.rejected_quantity || 0);
    if (poLine.accepted_quantity >= poLine.ordered_quantity) {
      poLine.status = 'fully_received';
    } else if (gl.tolerance_result === 'under_closed') {
      poLine.status = 'short_closed';
    } else if (poLine.received_quantity > 0) {
      poLine.status = 'partially_received';
    }

    if (gl.delivery_schedule_id && po.delivery_schedules) {
      const sched = po.delivery_schedules.find((ds) => ds.id === gl.delivery_schedule_id);
      if (sched) {
        sched.delivered_quantity = Number(sched.delivered_quantity || 0) + Number(gl.received_quantity || 0);
        sched.status =
          sched.delivered_quantity >= sched.scheduled_quantity ? 'delivered' : 'partially_delivered';
      }
    }
  });

  const allDone = po.lines.every(
    (pl) => pl.status === 'fully_received' || pl.status === 'short_closed' || pl.accepted_quantity >= pl.ordered_quantity
  );
  if (po.status !== 'closed' && po.status !== 'cancelled') {
    po.status = allDone ? 'fully_received' : 'partially_received';
  }

  if (prevPoStatus !== po.status) {
    appendPoStatusLog({
      purchase_order_id: po.id,
      from_status: prevPoStatus,
      to_status: po.status,
      changed_by: 'System (Goods Receipt)',
      reason: `Posted ${grn.receipt_number} (StockOperation #${grn.stock_operation_id}) rolled up received/accepted counts.`,
      category: 'lifecycle'
    });
  }

  if (grn.delivery_notice_id) {
    const notice = deliveryNoticesStore.value.find((n) => n.id === grn.delivery_notice_id);
    if (notice && notice.status !== 'cancelled') {
      notice.status = 'received';
    }
  }
}

export function applyApprovedServiceAcceptanceToPo(acceptance: ServiceAcceptanceRecord): void {
  const po = purchaseOrdersStore.value.find((p) => p.id === acceptance.purchase_order_id);
  const contract = acceptance.procurement_contract_id
    ? procurementContractsStore.value.find((c) => c.id === acceptance.procurement_contract_id)
    : null;
  const acceptedDateIso = (acceptance.accepted_at || new Date().toISOString()).slice(0, 10);

  acceptance.lines.forEach((sl) => {
    // 1. Sync linked ContractMilestone (if present)
    if (sl.contract_milestone_id) {
      const targetContract =
        contract ??
        procurementContractsStore.value.find((c) =>
          c.milestones.some((m) => m.id === sl.contract_milestone_id)
        );
      const ms = targetContract?.milestones.find((m) => m.id === sl.contract_milestone_id);
      if (ms && ms.state === 'active' && ms.status !== 'cancelled') {
        ms.accepted_value = Number(
          (Number(ms.accepted_value || 0) + Number(sl.accepted_amount || 0)).toFixed(2)
        );
        ms.penalty_applied = Number(
          (Number(ms.penalty_applied || 0) + Number(sl.deduction_amount || 0)).toFixed(2)
        );
        ms.actual_date = acceptedDateIso;
        const pctDone = Number(sl.accepted_percent || 0);
        if (
          acceptance.is_final_acceptance ||
          pctDone >= 100 ||
          (ms.milestone_value > 0 && ms.accepted_value >= ms.milestone_value)
        ) {
          ms.status = 'accepted';
        } else if (ms.status === 'pending' || ms.status === 'delivered') {
          ms.status = 'in_progress';
        }
      }
    }

    // 2. Sync PurchaseOrderLine quantities and fulfillment status
    if (!po) return;
    const poLine: PurchaseOrderLineRecord | undefined =
      po.lines.find((pl) => pl.id === sl.purchase_order_line_id) ??
      po.lines.find((pl) => pl.line_number === sl.line_number);
    if (!poLine) return;

    let qty = Number(sl.accepted_quantity ?? 0);
    // Support percentage-only / milestone-only lines where accepted_quantity is null
    if (qty <= 0 && Number(sl.accepted_percent || 0) > 0 && Number(poLine.ordered_quantity || 0) > 0) {
      qty = Number(((Number(poLine.ordered_quantity) * Number(sl.accepted_percent)) / 100).toFixed(4));
    } else if (qty <= 0 && Number(sl.accepted_amount || 0) > 0 && Number(poLine.unit_price || 0) > 0) {
      qty = Number((Number(sl.accepted_amount) / Number(poLine.unit_price)).toFixed(4));
    }

    if (qty > 0) {
      poLine.received_quantity = Number((Number(poLine.received_quantity || 0) + qty).toFixed(4));
      poLine.accepted_quantity = Number((Number(poLine.accepted_quantity || 0) + qty).toFixed(4));
    }

    if (acceptance.is_final_acceptance || poLine.accepted_quantity >= poLine.ordered_quantity) {
      poLine.status = 'fully_received';
    } else if (poLine.accepted_quantity > 0 || Number(sl.accepted_amount || 0) > 0) {
      poLine.status = 'partially_received';
    }
  });

  if (!po) return;
  const prevPoStatus = po.status;

  const allDone =
    acceptance.is_final_acceptance ||
    po.lines.every(
      (pl) =>
        pl.status === 'fully_received' ||
        pl.status === 'short_closed' ||
        pl.accepted_quantity >= pl.ordered_quantity
    );
  if (po.status !== 'closed' && po.status !== 'cancelled') {
    po.status = allDone ? 'fully_received' : 'partially_received';
  }

  appendPoStatusLog({
    purchase_order_id: po.id,
    from_status: prevPoStatus,
    to_status: po.status,
    changed_by: acceptance.service_owner_name || 'Service Acceptance',
    reason: acceptance.is_final_acceptance
      ? `Final acceptance ${acceptance.acceptance_number} approved; service line closed and defect-liability clock started.`
      : `Approved ${acceptance.acceptance_number} (${formatCurrency(acceptance.net_amount, po.currency_code)} net certified) for AP matching.`,
    category: 'lifecycle'
  });
}

export function getAvailableReturnableQty(
  grnLine: GoodsReceiptLineRecord,
  excludeRtvId?: number | null
): number {
  const priorOnOtherRtvs = supplierReturnsStore.value
    .filter((r) => r.status !== 'cancelled' && r.id !== excludeRtvId)
    .flatMap((r) => r.lines)
    .filter((rl) => rl.goods_receipt_line_id === grnLine.id)
    .reduce((sum, rl) => sum + Number(rl.returned_quantity || 0), 0);
  return Math.max(0, Number(grnLine.received_quantity || 0) - priorOnOtherRtvs);
}

export function applyPostedReturnToGrnAndPo(rtv: SupplierReturnRecord): void {
  const grn = goodsReceiptsStore.value.find((g) => g.id === rtv.goods_receipt_id);
  if (grn) {
    rtv.lines.forEach((rl) => {
      const gl = grn.lines.find((line) => line.id === rl.goods_receipt_line_id);
      if (!gl) return;
      const totalReturnedForLine = supplierReturnsStore.value
        .filter((r) => r.status !== 'cancelled' && r.posted_at)
        .flatMap((r) => r.lines)
        .filter((item) => item.goods_receipt_line_id === gl.id)
        .reduce((sum, item) => sum + Number(item.returned_quantity || 0), 0);
      gl.returned_quantity = Math.min(Number(gl.received_quantity || 0), totalReturnedForLine);
      if (gl.returned_quantity >= gl.received_quantity && gl.received_quantity > 0) {
        gl.status = 'returned';
      }
    });
  }

  const po = purchaseOrdersStore.value.find(
    (p) => p.id === (rtv.purchase_order_id ?? grn?.purchase_order_id)
  );
  if (po && rtv.return_type === 'receipt_reversal') {
    rtv.lines.forEach((rl) => {
      const gl = grn?.lines.find((line) => line.id === rl.goods_receipt_line_id);
      if (!gl) return;
      const poLine = po.lines.find((pl) => pl.id === gl.purchase_order_line_id);
      if (poLine) {
        poLine.accepted_quantity = Math.max(0, Number(poLine.accepted_quantity || 0) - Number(rl.returned_quantity || 0));
      }
    });
  }
}

// ─── Reactive Data Stores (Aligned with procurement-v4.sql & PRMS01–06 Stores) ───

export const goodsReceiptsStore = ref<GoodsReceiptRecord[]>([
  {
    id: 9912,
    uuid: 'grn-uuid-9912',
    entity_id: 1,
    document_id: 79912,
    document_files: [
      {
        id: 99121,
        document_id: 79912,
        file_name: 'signed-delivery-note-DN-77412.pdf',
        file_size: 248320,
        mime_type: 'application/pdf',
        uploaded_by: 'Meseret Tadesse',
        uploaded_at: '2026-08-03 07:20',
        data_url: null
      }
    ],
    receipt_number: 'GRN-9912',
    received_at: '2026-08-03T07:15:00',
    supplier_delivery_note: 'DN-77412',
    supplier_delivery_date: '2026-08-03',
    waybill_number: 'WB-9901',
    vehicle_plate: '3-A12345',
    driver_name: 'Dawit Mengistu',
    days_variance: 0,
    posted_at: '2026-08-03T11:40:00',
    stock_operation_id: 33401,
    notes: 'Counted at gate by Meseret. 50 loaves stale, verified under INS-2026-6.',
    purchase_order_id: 455,
    purchase_order_number: 'PO-2026-0455',
    supplier_id: 501,
    supplier_name: 'Ethio Telecom',
    location_id: 41,
    location_name: 'F&B Store 41',
    gate_pass_id: 1042,
    gate_pass_number: 'GP-2026-1042',
    received_by: 91,
    received_by_name: 'Meseret Tadesse',
    status: 'posted',
    state: 'active',
    approvals: [
      {
        id: 7101,
        document_id: 79912,
        step_order: 1,
        step_name: 'Gate Entry & Count Verification',
        approver_name: 'Meseret Tadesse',
        approver_role: 'Receiving Dock Officer',
        decision: 'approved',
        decided_at: '2026-08-03 07:45',
        remark: 'Counted 1,154 loaves at Dock B.'
      },
      {
        id: 7102,
        document_id: 79912,
        step_order: 2,
        step_name: 'Quality Inspection Clearance',
        approver_name: 'Yonas Alemu',
        approver_role: 'QA Committee Chair',
        decision: 'approved',
        decided_at: '2026-08-03 09:20',
        remark: 'INS-2026-6 approved: 1,104 accepted, 50 rejected to RTV-2026-9.'
      },
      {
        id: 7103,
        document_id: 79912,
        step_order: 3,
        step_name: 'Inventory Ledger Posting',
        approver_name: 'Almaz Mengistu',
        approver_role: 'Warehouse Supervisor',
        decision: 'approved',
        decided_at: '2026-08-03 11:40',
        remark: 'Posted StockOperation #33401 (Batch BAT-0803).'
      }
    ],
    lines: [
      {
        id: 1,
        goods_receipt_id: 9912,
        line_number: 1,
        purchase_order_line_id: 101,
        po_line_description: 'White Toast Loaf',
        sku: 'PRD-BK-001',
        ordered_quantity: 1154,
        measurement_id: 1,
        unit: 'loaf',
        stock_measurement_id: 1,
        stock_unit: 'loaf',
        conversion_factor: 1,
        delivered_quantity: 1154,
        received_quantity: 1154,
        accepted_quantity: 1104,
        rejected_quantity: 50,
        quarantined_quantity: 0,
        returned_quantity: 50,
        unit_price: 32.0,
        tolerance_result: 'within',
        rejection_reason_lookup_value_id: 'poor_quality',
        rejection_reason: '50 loaves stale on arrival; crust hard, returned under RTV-2026-9',
        receipt_tolerance_rule_id: 2,
        manufacture_date: '2026-08-03',
        expiry_date: '2026-08-06',
        batch_number: 'B-0803',
        product_batch_id: 'BAT-0803',
        location_id: 41,
        location_name: 'F&B Store 41',
        status: 'partially_accepted',
        state: 'active'
      }
    ],
    status_logs: [
      { id: 1, goods_receipt_id: 9912, from_status: null, to_status: 'draft', changed_at: '2026-08-03T07:15:00', changed_by: 'Meseret Tadesse', reason: 'Unloaded at gate' },
      { id: 2, goods_receipt_id: 9912, from_status: 'draft', to_status: 'received', changed_at: '2026-08-03T07:45:00', changed_by: 'Meseret Tadesse', reason: 'Counted: 1,154 received' },
      { id: 3, goods_receipt_id: 9912, from_status: 'received', to_status: 'partially_accepted', changed_at: '2026-08-03T09:20:00', changed_by: 'Quality Inspection', reason: 'INS-2026-6 rejected 50 loaves' },
      { id: 4, goods_receipt_id: 9912, from_status: 'partially_accepted', to_status: 'posted', changed_at: '2026-08-03T11:40:00', changed_by: 'Inventory System', reason: 'Stock Operation 33401 posted 1,104 loaves' }
    ]
  },
  {
    id: 9940,
    uuid: 'grn-uuid-9940',
    entity_id: 1,
    document_id: 79940,
    receipt_number: 'GRN-9940',
    received_at: '2026-08-12T08:30:00',
    supplier_delivery_note: 'DN-77590',
    supplier_delivery_date: '2026-08-12',
    waybill_number: 'WB-9944',
    vehicle_plate: '3-B77821',
    driver_name: 'Kassahun Tilahun',
    days_variance: 0,
    posted_at: '2026-08-12T14:15:00',
    stock_operation_id: 33455,
    notes: 'Perishables tolerance applied: 490 kg counted against 500 kg ordered. Under-closed.',
    purchase_order_id: 520,
    purchase_order_number: 'PO-2026-0520',
    supplier_id: 520,
    supplier_name: 'Awash Produce PLC',
    location_id: 42,
    location_name: 'Cold Room 42',
    gate_pass_id: 1088,
    gate_pass_number: 'GP-2026-1088',
    received_by: 91,
    received_by_name: 'Meseret Tadesse',
    status: 'posted',
    state: 'active',
    approvals: [
      {
        id: 7201,
        document_id: 79940,
        step_order: 1,
        step_name: 'Gate Entry & Count Verification',
        approver_name: 'Meseret Tadesse',
        approver_role: 'Receiving Dock Officer',
        decision: 'approved',
        decided_at: '2026-08-12 08:45',
        remark: '490 kg tomatoes & 150 kg peppers counted at Cold Room 42.'
      },
      {
        id: 7202,
        document_id: 79940,
        step_order: 2,
        step_name: 'Quality Inspection Clearance',
        approver_name: 'Yonas Alemu',
        approver_role: 'QA Committee Chair',
        decision: 'approved',
        decided_at: '2026-08-12 10:15',
        remark: 'INS-2026-4 passed at 6.5°C; 2% shortfall under-closed per tolerance rule.'
      },
      {
        id: 7203,
        document_id: 79940,
        step_order: 3,
        step_name: 'Inventory Ledger Posting',
        approver_name: 'Almaz Mengistu',
        approver_role: 'Warehouse Supervisor',
        decision: 'approved',
        decided_at: '2026-08-12 14:15',
        remark: 'Posted StockOperation #33455.'
      }
    ],
    lines: [
      {
        id: 2,
        goods_receipt_id: 9940,
        line_number: 1,
        purchase_order_line_id: 301,
        po_line_description: 'Salad Tomatoes',
        sku: 'SKU-TOM-A',
        ordered_quantity: 500,
        measurement_id: 3,
        unit: 'kg',
        stock_measurement_id: 3,
        stock_unit: 'kg',
        conversion_factor: 1,
        delivered_quantity: 500,
        received_quantity: 490,
        accepted_quantity: 490,
        rejected_quantity: 0,
        quarantined_quantity: 0,
        returned_quantity: 0,
        unit_price: 45.0,
        tolerance_result: 'under_closed',
        receipt_tolerance_rule_id: 2,
        manufacture_date: '2026-08-11',
        expiry_date: '2026-08-20',
        batch_number: 'TOM-2608',
        product_batch_id: 'BAT-2608',
        storage_note: 'Chilled at 6°C; 10 kg shortfall inside perishable tolerance',
        location_id: 42,
        location_name: 'Cold Room 42',
        status: 'accepted',
        state: 'active'
      },
      {
        id: 3,
        goods_receipt_id: 9940,
        line_number: 2,
        purchase_order_line_id: 302,
        po_line_description: 'Red Bell Peppers',
        sku: 'SKU-PEP-01',
        ordered_quantity: 150,
        measurement_id: 3,
        unit: 'kg',
        stock_measurement_id: 3,
        stock_unit: 'kg',
        conversion_factor: 1,
        delivered_quantity: 150,
        received_quantity: 150,
        accepted_quantity: 150,
        rejected_quantity: 0,
        quarantined_quantity: 0,
        returned_quantity: 0,
        unit_price: 60.0,
        tolerance_result: 'within',
        receipt_tolerance_rule_id: 2,
        manufacture_date: '2026-08-11',
        expiry_date: '2026-08-25',
        batch_number: 'PEP-0811',
        product_batch_id: 'BAT-0811',
        location_id: 42,
        location_name: 'Cold Room 42',
        status: 'accepted',
        state: 'active'
      }
    ],
    status_logs: [
      { id: 5, goods_receipt_id: 9940, from_status: null, to_status: 'received', changed_at: '2026-08-12T08:30:00', changed_by: 'Meseret Tadesse', reason: 'Counted at gate' },
      { id: 6, goods_receipt_id: 9940, from_status: 'received', to_status: 'accepted', changed_at: '2026-08-12T10:15:00', changed_by: 'Yonas Alemu', reason: 'Perishables tolerance accepted short' },
      { id: 7, goods_receipt_id: 9940, from_status: 'accepted', to_status: 'posted', changed_at: '2026-08-12T14:15:00', changed_by: 'Inventory System', reason: 'Stock Operation 33455 posted' }
    ]
  },
  {
    id: 9958,
    uuid: 'grn-uuid-9958',
    entity_id: 1,
    document_id: 79958,
    receipt_number: 'GRN-9958',
    received_at: '2026-08-12T09:10:00',
    supplier_delivery_note: 'DN-77655',
    supplier_delivery_date: '2026-08-12',
    waybill_number: 'WB-9950',
    vehicle_plate: '3-A12345',
    driver_name: 'Dawit Mengistu',
    days_variance: 2,
    delivery_notice_id: 1,
    delivery_notice_number: 'DN-0311',
    tolerance_exception_note: 'Arrived 2 days late due to regional highway checkpoint; approved by Procurement Head.',
    posted_at: '2026-08-12T16:00:00',
    stock_operation_id: 33470,
    notes: 'Fulfils DN-0311 instalment 6. 20 loaves crushed in transport rejected.',
    purchase_order_id: 455,
    purchase_order_number: 'PO-2026-0455',
    supplier_id: 501,
    supplier_name: 'Ethio Telecom',
    location_id: 41,
    location_name: 'F&B Store 41',
    gate_pass_id: 1092,
    gate_pass_number: 'GP-2026-1092',
    received_by: 91,
    received_by_name: 'Meseret Tadesse',
    status: 'posted',
    state: 'active',
    approvals: [
      {
        id: 7301,
        document_id: 79958,
        step_order: 1,
        step_name: 'Gate Entry & Count Verification',
        approver_name: 'Meseret Tadesse',
        approver_role: 'Receiving Dock Officer',
        decision: 'approved',
        decided_at: '2026-08-12 09:30',
        remark: 'Counted 1,154 loaves (+2d late variance noted).'
      },
      {
        id: 7302,
        document_id: 79958,
        step_order: 2,
        step_name: 'Quality Inspection Clearance',
        approver_name: 'Yonas Alemu',
        approver_role: 'QA Committee Chair',
        decision: 'approved',
        decided_at: '2026-08-12 11:45',
        remark: 'INS-2026-9 approved: 20 crushed loaves routed to RTV-2026-10.'
      },
      {
        id: 7303,
        document_id: 79958,
        step_order: 3,
        step_name: 'Inventory Ledger Posting',
        approver_name: 'Almaz Mengistu',
        approver_role: 'Warehouse Supervisor',
        decision: 'approved',
        decided_at: '2026-08-12 16:00',
        remark: 'StockOperation #33470 posted.'
      }
    ],
    lines: [
      {
        id: 4,
        goods_receipt_id: 9958,
        line_number: 1,
        purchase_order_line_id: 101,
        po_line_description: 'White Toast Loaf',
        sku: 'PRD-BK-001',
        ordered_quantity: 1154,
        measurement_id: 1,
        unit: 'loaf',
        stock_measurement_id: 1,
        stock_unit: 'loaf',
        conversion_factor: 1,
        delivered_quantity: 1154,
        received_quantity: 1154,
        accepted_quantity: 1134,
        rejected_quantity: 20,
        quarantined_quantity: 0,
        returned_quantity: 50,
        unit_price: 32.0,
        tolerance_result: 'within',
        rejection_reason_lookup_value_id: 'damaged',
        rejection_reason: '20 crates bottom crushed; return RTV-2026-10 raised',
        receipt_tolerance_rule_id: 2,
        delivery_schedule_id: 6,
        delivery_notice_line_id: 1,
        manufacture_date: '2026-08-12',
        expiry_date: '2026-08-15',
        batch_number: 'B-0812',
        product_batch_id: 'BAT-0812',
        location_id: 41,
        location_name: 'F&B Store 41',
        status: 'partially_accepted',
        state: 'active'
      }
    ],
    status_logs: [
      { id: 9, goods_receipt_id: 9958, from_status: null, to_status: 'received', changed_at: '2026-08-12T09:10:00', changed_by: 'Meseret Tadesse', reason: 'Arrived under DN-0311 (+2d late)' },
      { id: 10, goods_receipt_id: 9958, from_status: 'received', to_status: 'inspected', changed_at: '2026-08-12T11:45:00', changed_by: 'Yonas Alemu', reason: 'INS-2026-9 approved (20 crushed loaves rejected)' },
      { id: 11, goods_receipt_id: 9958, from_status: 'inspected', to_status: 'posted', changed_at: '2026-08-12T16:00:00', changed_by: 'Inventory System', reason: 'StockOperation #33470 posted' }
    ]
  },
  {
    id: 9965,
    uuid: 'grn-uuid-9965',
    entity_id: 1,
    document_id: 79965,
    receipt_number: 'GRN-9965',
    received_at: '2026-10-24T09:00:00',
    supplier_delivery_note: 'SIEM-EU-8820',
    supplier_delivery_date: '2026-10-24',
    waybill_number: 'DJIB-ADD-441',
    vehicle_plate: '3-B99112',
    driver_name: 'Abebe Kebede',
    days_variance: 4,
    delivery_notice_id: 3,
    delivery_notice_number: 'DN-0320',
    import_shipment_id: 1,
    import_shipment_number: 'IMP-2026-031',
    tolerance_exception_note: 'Inland customs release from Djibouti corridor delayed arrival by 4 days.',
    posted_at: null,
    stock_operation_id: null,
    notes: 'Imported commercial machinery under IMP-2026-031. Awaiting full technical QA approval.',
    purchase_order_id: 501,
    purchase_order_number: 'PO-2026-0501',
    supplier_id: 503,
    supplier_name: 'Siemens AG',
    location_id: 40,
    location_name: 'Main Store 40',
    gate_pass_id: 1150,
    gate_pass_number: 'GP-2026-1150',
    received_by: 92,
    received_by_name: 'Abebe Kassa',
    status: 'pending_inspection',
    state: 'active',
    approvals: [
      {
        id: 7401,
        document_id: 79965,
        step_order: 1,
        step_name: 'Gate Entry & Count Verification',
        approver_name: 'Abebe Kassa',
        approver_role: 'Receiving Dock Officer',
        decision: 'approved',
        decided_at: '2026-10-24 09:30',
        remark: '3 washer-extractor units unloaded under IMP-2026-031; held in quarantine.'
      },
      {
        id: 7402,
        document_id: 79965,
        step_order: 2,
        step_name: 'Quality Inspection Clearance',
        approver_name: 'Yonas Alemu',
        approver_role: 'QA Committee Chair',
        decision: 'pending',
        decided_at: null,
        remark: null
      },
      {
        id: 7403,
        document_id: 79965,
        step_order: 3,
        step_name: 'Inventory Ledger Posting',
        approver_name: 'Almaz Mengistu',
        approver_role: 'Warehouse Supervisor',
        decision: 'pending',
        decided_at: null,
        remark: null
      }
    ],
    lines: [
      {
        id: 5,
        goods_receipt_id: 9965,
        line_number: 1,
        purchase_order_line_id: 201,
        po_line_description: 'Washer-Extractor Motor',
        sku: 'SKU-WE45-SM',
        ordered_quantity: 3,
        measurement_id: 4,
        unit: 'pcs',
        stock_measurement_id: 4,
        stock_unit: 'pcs',
        conversion_factor: 1,
        delivered_quantity: 3,
        received_quantity: 3,
        accepted_quantity: 0,
        rejected_quantity: 0,
        quarantined_quantity: 3,
        returned_quantity: 0,
        unit_price: 4733.3333,
        tolerance_result: 'within',
        receipt_tolerance_rule_id: 1,
        delivery_schedule_id: 8,
        delivery_notice_line_id: 3,
        quarantine_location_id: 43,
        quarantine_location_name: 'Holding Bay 43',
        storage_note: 'Held in Engineering Holding Bay 43 until 380V 3-phase electrical QC passes',
        batch_number: 'SM-WE45-2026',
        serial_numbers: ['SN-880011', 'SN-880012', 'SN-880013'],
        location_id: 40,
        location_name: 'Main Store 40',
        status: 'quarantined',
        state: 'active'
      }
    ],
    status_logs: [
      { id: 12, goods_receipt_id: 9965, from_status: null, to_status: 'received', changed_at: '2026-10-24T09:00:00', changed_by: 'Abebe Kassa', reason: 'Unloaded import leg under IMP-2026-031' },
      { id: 13, goods_receipt_id: 9965, from_status: 'received', to_status: 'pending_inspection', changed_at: '2026-10-24T09:30:00', changed_by: 'Abebe Kassa', reason: 'PO requires mandatory technical QC prior to stock release' }
    ]
  },
  {
    id: 9970,
    uuid: 'grn-uuid-9970',
    entity_id: 2,
    document_id: 79970,
    receipt_number: 'GRN-9970',
    received_at: '2026-11-20T08:15:00',
    supplier_delivery_note: 'DN-88120',
    supplier_delivery_date: '2026-11-20',
    waybill_number: 'WB-9988',
    vehicle_plate: '3-B77821',
    driver_name: 'Kassahun Tilahun',
    days_variance: 0,
    delivery_notice_id: null,
    delivery_notice_number: null,
    posted_at: null,
    stock_operation_id: null,
    notes: 'Gate intake logged today. Ready for physical dock count and QC clearance.',
    purchase_order_id: 468,
    purchase_order_number: 'PO-2026-0468',
    supplier_id: 501,
    supplier_name: 'Ethio Telecom',
    location_id: 41,
    location_name: 'F&B Store 41',
    gate_pass_id: null,
    gate_pass_number: null,
    received_by: 91,
    received_by_name: 'Meseret Tadesse',
    status: 'draft',
    state: 'active',
    approvals: [
      {
        id: 7501,
        document_id: 79970,
        step_order: 1,
        step_name: 'Gate Entry & Count Verification',
        approver_name: 'Meseret Tadesse',
        approver_role: 'Receiving Dock Officer',
        decision: 'pending',
        decided_at: null,
        remark: null
      },
      {
        id: 7502,
        document_id: 79970,
        step_order: 2,
        step_name: 'Quality Inspection Clearance',
        approver_name: 'Yonas Alemu',
        approver_role: 'QA Committee Chair',
        decision: 'pending',
        decided_at: null,
        remark: null
      },
      {
        id: 7503,
        document_id: 79970,
        step_order: 3,
        step_name: 'Inventory Ledger Posting',
        approver_name: 'Almaz Mengistu',
        approver_role: 'Warehouse Supervisor',
        decision: 'pending',
        decided_at: null,
        remark: null
      }
    ],
    lines: [
      {
        id: 6,
        goods_receipt_id: 9970,
        line_number: 1,
        purchase_order_line_id: 4681,
        po_line_description: 'White Toast Loaf',
        sku: 'PRD-BK-001',
        ordered_quantity: 500,
        measurement_id: 1,
        unit: 'loaf',
        stock_measurement_id: 1,
        stock_unit: 'loaf',
        conversion_factor: 1,
        delivered_quantity: 500,
        received_quantity: 500,
        accepted_quantity: 0,
        rejected_quantity: 20,
        quarantined_quantity: 480,
        returned_quantity: 0,
        unit_price: 32.0,
        tolerance_result: 'within',
        rejection_reason_lookup_value_id: 'damaged',
        rejection_reason: '20 loaves crushed in bottom crates during transport',
        quarantine_location_id: 46,
        quarantine_location_name: 'Perishables Cooler 46',
        receipt_tolerance_rule_id: 2,
        manufacture_date: '2026-11-19',
        expiry_date: '2026-11-23',
        batch_number: 'BK-2611',
        location_id: 41,
        location_name: 'F&B Store 41',
        status: 'quarantined',
        state: 'active'
      },
      {
        id: 7,
        goods_receipt_id: 9970,
        line_number: 2,
        purchase_order_line_id: 4682,
        po_line_description: 'Bread Roll Pack',
        sku: 'PRD-BK-002',
        ordered_quantity: 200,
        measurement_id: 2,
        unit: 'pack',
        stock_measurement_id: 1,
        stock_unit: 'pcs',
        conversion_factor: 10,
        delivered_quantity: 200,
        received_quantity: 200,
        accepted_quantity: 0,
        rejected_quantity: 0,
        quarantined_quantity: 200,
        returned_quantity: 0,
        unit_price: 12.0,
        tolerance_result: 'within',
        quarantine_location_id: 46,
        quarantine_location_name: 'Perishables Cooler 46',
        receipt_tolerance_rule_id: 2,
        manufacture_date: '2026-11-19',
        expiry_date: '2026-11-24',
        batch_number: 'ROLL-1119',
        location_id: 41,
        location_name: 'F&B Store 41',
        status: 'quarantined',
        state: 'active'
      }
    ],
    status_logs: [
      { id: 8, goods_receipt_id: 9970, from_status: null, to_status: 'draft', changed_at: '2026-11-20T08:15:00', changed_by: 'Meseret Tadesse', reason: 'Gate pass logged at Branch F&B dock' }
    ]
  }
]);

export const deliveryNoticesStore = ref<DeliveryNoticeRecord[]>([
  {
    id: 1,
    notice_number: 'DN-0311',
    supplier_notice_number: 'DISP-4401',
    expected_at: '2026-08-10T07:00:00',
    dispatched_at: '2026-08-10T05:30:00',
    vehicle_plate: '3-A12345',
    driver_name: 'Dawit Mengistu',
    driver_phone: '+251 911 234567',
    waybill_number: 'WB-9950',
    purchase_order_id: 455,
    purchase_order_number: 'PO-2026-0455',
    import_shipment_id: null,
    supplier_user_id: null,
    supplier_id: 501,
    supplier_name: 'Ethio Telecom',
    location_id: 41,
    location_name: 'F&B Store 41',
    receiving_officer_employee_id: 91,
    receiving_officer_name: 'Meseret Tadesse',
    inspector_employee_id: 90,
    inspector_name: 'Yonas Alemu',
    gate_pass_id: 1092,
    gate_pass_number: 'GP-2026-1092',
    document_id: 78311,
    document_files: [
      {
        id: 783111,
        document_id: 78311,
        file_name: 'carrier-waybill-WB-9950.pdf',
        file_size: 186400,
        mime_type: 'application/pdf',
        uploaded_by: 'Meseret Tadesse',
        uploaded_at: '2026-08-10 05:35',
        data_url: null
      }
    ],
    status: 'received',
    state: 'active',
    lines: [
      {
        id: 1,
        delivery_notice_id: 1,
        purchase_order_line_id: 101,
        po_line_description: 'White Toast Loaf',
        delivery_schedule_id: 6,
        announced_quantity: 1154,
        unit: 'loaf',
        batch_number: 'B-0810',
        expiry_date: '2026-08-13',
        state: 'active'
      }
    ]
  },
  {
    id: 2,
    notice_number: 'DN-0312',
    supplier_notice_number: 'DISP-4420',
    expected_at: '2026-08-17T07:00:00',
    dispatched_at: null,
    vehicle_plate: '3-A12345',
    driver_name: 'Dawit Mengistu',
    driver_phone: '+251 911 234567',
    waybill_number: 'WB-2026-442',
    notes: 'Submitted via Supplier Portal. Refrigerated bakery van scheduled for 07:00 AM receiving dock window.',
    purchase_order_id: 455,
    purchase_order_number: 'PO-2026-0455',
    import_shipment_id: null,
    supplier_user_id: 601,
    supplier_id: 501,
    supplier_name: 'Ethio Telecom',
    location_id: 41,
    location_name: 'F&B Store 41',
    receiving_officer_employee_id: null,
    receiving_officer_name: null,
    inspector_employee_id: null,
    inspector_name: null,
    document_id: 78312,
    status: 'announced',
    state: 'active',
    lines: [
      {
        id: 2,
        delivery_notice_id: 2,
        purchase_order_line_id: 101,
        po_line_description: 'White Toast Loaf',
        announced_quantity: 1154,
        unit: 'loaf',
        batch_number: 'B-0817',
        expiry_date: '2026-08-20',
        state: 'active'
      }
    ]
  },
  {
    id: 3,
    notice_number: 'DN-0320',
    supplier_notice_number: 'EXP-SM-09',
    expected_at: '2026-10-24T08:00:00',
    dispatched_at: '2026-10-23T16:00:00',
    vehicle_plate: '3-B99112',
    driver_name: 'Abebe Kebede',
    driver_phone: '+251 922 887766',
    waybill_number: 'DJIB-ADD-441',
    purchase_order_id: 501,
    purchase_order_number: 'PO-2026-0501',
    import_shipment_id: 31,
    supplier_user_id: null,
    supplier_id: 503,
    supplier_name: 'Siemens AG',
    location_id: 40,
    location_name: 'Main Store 40',
    receiving_officer_employee_id: 92,
    receiving_officer_name: 'Abebe Kassa',
    inspector_employee_id: 90,
    inspector_name: 'Yonas Alemu',
    document_id: 78320,
    status: 'in_transit',
    state: 'active',
    lines: [
      {
        id: 3,
        delivery_notice_id: 3,
        purchase_order_line_id: 201,
        po_line_description: 'Washer-Extractor Motor',
        delivery_schedule_id: 8,
        announced_quantity: 3,
        unit: 'pcs',
        state: 'active'
      }
    ]
  },
  {
    id: 4,
    notice_number: 'DN-0321',
    supplier_notice_number: 'PORTAL-ASN-884',
    expected_at: '2026-12-18T08:30:00',
    dispatched_at: null,
    vehicle_plate: '3-C44810',
    driver_name: 'Bereket Hailu',
    driver_phone: '+251 911 654321',
    waybill_number: 'WB-2026-884',
    notes: 'Submitted via Supplier Portal for branch call-off PO-2026-0468. Sealed crates require cold-storage offload.',
    purchase_order_id: 468,
    purchase_order_number: 'PO-2026-0468',
    import_shipment_id: null,
    supplier_user_id: 604,
    supplier_id: 501,
    supplier_name: 'Ethio Telecom',
    location_id: 41,
    location_name: 'F&B Store 41',
    receiving_officer_employee_id: null,
    receiving_officer_name: null,
    inspector_employee_id: null,
    inspector_name: null,
    document_id: 78321,
    status: 'announced',
    state: 'active',
    lines: [
      {
        id: 4,
        delivery_notice_id: 4,
        purchase_order_line_id: 4681,
        po_line_description: 'White Toast Loaf',
        announced_quantity: 1200,
        unit: 'loaf',
        batch_number: 'B-1218A',
        expiry_date: '2026-12-22',
        state: 'active'
      },
      {
        id: 5,
        delivery_notice_id: 4,
        purchase_order_line_id: 4682,
        po_line_description: 'Bread Roll Pack',
        announced_quantity: 800,
        unit: 'pack',
        batch_number: 'B-1218B',
        expiry_date: '2026-12-21',
        state: 'active'
      }
    ]
  }
]);

export const inspectionChecklistsStore = ref<InspectionChecklistRecord[]>([
  {
    id: 1,
    uuid: 'chk-uuid-001',
    entity_id: 2,
    code: 'PERISH_QC',
    name: 'Perishable Produce QC',
    description: 'Mandatory arrival inspection for fresh vegetables, fruits and bakery products.',
    is_mandatory: true,
    version_number: 1,
    effective_from: '2026-01-01',
    effective_to: null,
    inspection_type: 'sampling',
    procurement_category_id: 11,
    procurement_category_name: 'Perishables (FB-PERISH)',
    state: 'active',
    items: [
      {
        id: 1,
        inspection_checklist_id: 1,
        line_number: 1,
        item_code: 'FRESH',
        description: 'No mould, rot, insect damage or staleness',
        inspection_method: 'Visual organoleptic check',
        expected_result: 'Clean, intact, fresh aroma',
        is_mandatory: true,
        measurement_id: null,
        requires_measurement: false,
        minimum_value: null,
        maximum_value: null,
        allowed_result: 'passed',
        measurement_unit: null,
        state: 'active'
      },
      {
        id: 2,
        inspection_checklist_id: 1,
        line_number: 2,
        item_code: 'TEMP',
        description: 'Core product temperature on vehicle arrival',
        inspection_method: 'Calibrated digital probe thermometer',
        expected_result: 'Between 2°C and 8°C',
        is_mandatory: true,
        measurement_id: 101,
        requires_measurement: true,
        minimum_value: 2,
        maximum_value: 8,
        allowed_result: null,
        measurement_unit: '°C',
        state: 'active'
      }
    ]
  },
  {
    id: 2,
    uuid: 'chk-uuid-002',
    entity_id: 2,
    code: 'DISHWASH_QC',
    name: 'Commercial Dishwasher QC',
    description: 'Electrical and hydraulic verification for industrial warewashing & laundry appliances.',
    is_mandatory: true,
    version_number: 2,
    effective_from: '2026-06-01',
    effective_to: null,
    inspection_type: 'full',
    procurement_category_id: 20,
    procurement_category_name: 'Kitchen Equipment (CAPEX-KIT)',
    state: 'active',
    items: [
      {
        id: 3,
        inspection_checklist_id: 2,
        line_number: 1,
        item_code: 'VOLTAGE',
        description: 'Operates stably on 380V 3-phase commercial line',
        inspection_method: 'Multimeter measurement at terminal block',
        expected_result: '370V to 400V 50Hz',
        is_mandatory: true,
        measurement_id: 102,
        requires_measurement: true,
        minimum_value: 370,
        maximum_value: 400,
        allowed_result: null,
        measurement_unit: 'V',
        state: 'active'
      },
      {
        id: 4,
        inspection_checklist_id: 2,
        line_number: 2,
        item_code: 'SEAL',
        description: 'Door gasket & wash-arm leak test',
        inspection_method: 'Pressurized rinse cycle visual check',
        expected_result: 'Zero water leakage around gasket',
        is_mandatory: true,
        measurement_id: null,
        requires_measurement: false,
        minimum_value: null,
        maximum_value: null,
        allowed_result: 'passed',
        measurement_unit: null,
        state: 'active'
      }
    ]
  },
  {
    id: 3,
    uuid: 'chk-uuid-003',
    entity_id: 2,
    code: 'OFFICE_VIS',
    name: 'Office Supplies Check',
    description: 'Advisory packaging, carton count, and paper weight verification for office consumables.',
    is_mandatory: false,
    version_number: 1,
    effective_from: '2026-01-01',
    effective_to: null,
    inspection_type: 'visual',
    procurement_category_id: 50,
    procurement_category_name: 'Office Consumables (OFFICE)',
    state: 'active',
    items: [
      {
        id: 5,
        inspection_checklist_id: 3,
        line_number: 1,
        item_code: 'PACKAGING',
        description: 'Cartons dry, sealed, and undamaged',
        inspection_method: 'Visual dock check',
        expected_result: 'Intact moisture-free cartons',
        is_mandatory: true,
        measurement_id: null,
        requires_measurement: false,
        minimum_value: null,
        maximum_value: null,
        allowed_result: 'passed',
        measurement_unit: null,
        state: 'active'
      },
      {
        id: 6,
        inspection_checklist_id: 3,
        line_number: 2,
        item_code: 'GSM',
        description: 'Paper weight specification (GSM)',
        inspection_method: 'Calibrated swatch scale',
        expected_result: '78 to 82 GSM for standard 80gsm paper',
        is_mandatory: false,
        measurement_id: 104,
        requires_measurement: true,
        minimum_value: 78,
        maximum_value: 82,
        allowed_result: null,
        measurement_unit: 'GSM',
        state: 'active'
      }
    ]
  }
]);

export const goodsInspectionsStore = ref<GoodsInspectionRecord[]>([
  {
    id: 1,
    uuid: 'ins-uuid-001',
    entity_id: 1,
    document_id: 81001,
    document_files: [
      {
        id: 810011,
        document_id: 81001,
        file_name: 'lab-temp-certificate-LAB-26-880.pdf',
        file_size: 312400,
        mime_type: 'application/pdf',
        uploaded_by: 'Meseret Tadesse',
        uploaded_at: '2026-08-12 10:02',
        data_url: null
      }
    ],
    inspection_number: 'INS-2026-4',
    inspected_at: '2026-08-12T10:00:00',
    goods_receipt_id: 9940,
    goods_receipt_number: 'GRN-9940',
    purchase_order_id: 520,
    purchase_order_number: 'PO-2026-0520',
    supplier_id: 520,
    supplier_name: 'Awash Produce PLC',
    inspection_checklist_id: 1,
    checklist_name: 'Perishable Produce QC',
    committee_id: 33,
    committee_name: 'Receiving Panel (COM-RCV-033)',
    inspection_type: 'sampling',
    sample_size: 50,
    sample_basis: 'AQL 2.5 Normal Inspection',
    inspected_by: 'Meseret Tadesse',
    summary_note: 'Tomatoes tested at core temperature 6.5°C; skin firmness and freshness passed.',
    certificate_reference: 'LAB-26-880',
    overall_result: 'passed',
    status: 'approved',
    state: 'active',
    approvals: [
      {
        id: 8101,
        document_id: 81001,
        step_order: 1,
        step_name: 'Inspection Submission',
        approver_name: 'Meseret Tadesse',
        approver_role: 'Receiving Inspector',
        decision: 'approved',
        decided_at: '2026-08-12 10:05',
        remark: 'Sampling AQL 2.5 completed.'
      },
      {
        id: 8102,
        document_id: 81001,
        step_order: 2,
        step_name: 'Receiving Panel QA Approval',
        approver_name: 'Dawit Mekonnen',
        approver_role: 'Receiving Panel Chair',
        decision: 'approved',
        decided_at: '2026-08-12 10:20',
        remark: 'Quorum met (2/2 signed); approved for Cold Room 42 posting.'
      }
    ],
    status_logs: [
      { id: 1, from_status: null, to_status: 'draft', changed_at: '2026-08-12T09:40:00', changed_by: 'Meseret Tadesse', reason: 'Inspection initiated for GRN-9940' },
      { id: 2, from_status: 'draft', to_status: 'submitted', changed_at: '2026-08-12T10:05:00', changed_by: 'Meseret Tadesse', reason: 'Checklist readings recorded' },
      { id: 3, from_status: 'submitted', to_status: 'approved', changed_at: '2026-08-12T10:20:00', changed_by: 'Dawit Mekonnen', reason: 'Receiving Panel quorum verified and approved' }
    ],
    lines: [
      {
        id: 1,
        goods_inspection_id: 1,
        goods_receipt_line_id: 2,
        item_description: 'Salad Tomatoes',
        inspected_quantity: 490,
        passed_quantity: 490,
        failed_quantity: 0,
        concession_percent: null,
        concession_amount: 0,
        result: 'passed',
        disposition: 'accept',
        checklist_results: [
          {
            id: 1,
            goods_inspection_line_id: 1,
            inspection_checklist_item_id: 1,
            checklist_item_code: 'FRESH',
            checklist_item_description: 'No mould, rot, insect damage or staleness',
            inspection_method: 'Visual organoleptic check',
            expected_result: 'Clean, intact, fresh aroma',
            is_mandatory: true,
            requires_measurement: false,
            result: 'passed',
            finding: 'Firm skin, zero mould',
            inspected_by: 'Meseret Tadesse',
            state: 'active'
          },
          {
            id: 2,
            goods_inspection_line_id: 1,
            inspection_checklist_item_id: 2,
            checklist_item_code: 'TEMP',
            checklist_item_description: 'Core product temperature on vehicle arrival',
            inspection_method: 'Calibrated digital probe thermometer',
            expected_result: 'Between 2°C and 8°C',
            is_mandatory: true,
            requires_measurement: true,
            measurement_id: 101,
            measured_value: 6.5,
            min_value: 2,
            max_value: 8,
            measurement_unit: '°C',
            result: 'passed',
            inspected_by: 'Meseret Tadesse',
            state: 'active'
          }
        ],
        state: 'active'
      },
      {
        id: 2,
        goods_inspection_id: 1,
        goods_receipt_line_id: 3,
        item_description: 'Red Bell Peppers',
        inspected_quantity: 150,
        passed_quantity: 150,
        failed_quantity: 0,
        concession_percent: null,
        concession_amount: 0,
        result: 'passed',
        disposition: 'accept',
        checklist_results: [
          {
            id: 10,
            goods_inspection_line_id: 2,
            inspection_checklist_item_id: 1,
            checklist_item_code: 'FRESH',
            checklist_item_description: 'No mould, rot, insect damage or staleness',
            inspection_method: 'Visual organoleptic check',
            expected_result: 'Clean, intact, fresh aroma',
            is_mandatory: true,
            requires_measurement: false,
            result: 'passed',
            finding: 'Crisp peppers, uniform Grade 1 color',
            inspected_by: 'Meseret Tadesse',
            state: 'active'
          }
        ],
        state: 'active'
      }
    ],
    attendance: [
      { id: 1, goods_inspection_id: 1, attendee_name: 'Dawit Mekonnen', role: 'chair', is_present: true, signed_at: '2026-08-12T10:15:00' },
      { id: 2, goods_inspection_id: 1, attendee_name: 'Meseret Tadesse', role: 'member', is_present: true, signed_at: '2026-08-12T10:16:00' }
    ]
  },
  {
    id: 3,
    uuid: 'ins-uuid-003',
    entity_id: 1,
    document_id: 81003,
    document_files: [
      {
        id: 810031,
        document_id: 81003,
        file_name: 'bakery-freshness-defect-photos.pdf',
        file_size: 845120,
        mime_type: 'application/pdf',
        uploaded_by: 'Meseret Tadesse',
        uploaded_at: '2026-08-03 08:25',
        data_url: null
      }
    ],
    inspection_number: 'INS-2026-6',
    inspected_at: '2026-08-03T08:00:00',
    goods_receipt_id: 9912,
    goods_receipt_number: 'GRN-9912',
    purchase_order_id: 455,
    purchase_order_number: 'PO-2026-0455',
    supplier_id: 501,
    supplier_name: 'Ethio Telecom',
    inspection_checklist_id: 1,
    checklist_name: 'Perishable Produce QC',
    committee_id: null,
    committee_name: null,
    inspection_type: 'visual',
    inspected_by: 'Meseret Tadesse',
    summary_note: 'Visual check found 50 stale loaves; crumb dry and crust hardened. Disposition is return.',
    overall_result: 'failed',
    status: 'approved',
    state: 'active',
    approvals: [
      {
        id: 8301,
        document_id: 81003,
        step_order: 1,
        step_name: 'Inspection Submission',
        approver_name: 'Meseret Tadesse',
        approver_role: 'Receiving Inspector',
        decision: 'approved',
        decided_at: '2026-08-03 08:30',
        remark: 'Logged 50 stale loaves for vendor return.'
      },
      {
        id: 8302,
        document_id: 81003,
        step_order: 2,
        step_name: 'QA Disposition Sign-Off',
        approver_name: 'Yonas Alemu',
        approver_role: 'QA Manager',
        decision: 'approved',
        decided_at: '2026-08-03 09:05',
        remark: 'Confirmed partial acceptance (1,104) & RTV-2026-9 (50).'
      }
    ],
    status_logs: [
      { id: 4, from_status: null, to_status: 'submitted', changed_at: '2026-08-03T08:30:00', changed_by: 'Meseret Tadesse', reason: 'Visual check failed on 50 loaves' },
      { id: 5, from_status: 'submitted', to_status: 'approved', changed_at: '2026-08-03T09:05:00', changed_by: 'Yonas Alemu', reason: 'Approved partial return disposition' }
    ],
    lines: [
      {
        id: 3,
        goods_inspection_id: 3,
        goods_receipt_line_id: 1,
        item_description: 'White Toast Loaf',
        inspected_quantity: 1154,
        passed_quantity: 1104,
        failed_quantity: 50,
        concession_percent: null,
        concession_amount: 0,
        result: 'failed',
        disposition: 'return',
        inspector_comment: '50 loaves failed freshness check; return RTV-2026-9 issued',
        checklist_results: [
          {
            id: 3,
            goods_inspection_line_id: 3,
            inspection_checklist_item_id: 1,
            checklist_item_code: 'FRESH',
            checklist_item_description: 'No mould, rot, insect damage or staleness',
            inspection_method: 'Visual organoleptic check',
            expected_result: 'Clean, intact, fresh aroma',
            is_mandatory: true,
            requires_measurement: false,
            result: 'failed',
            finding: '50 loaves stale, hard crust',
            inspected_by: 'Meseret Tadesse',
            state: 'active'
          }
        ],
        state: 'active'
      }
    ],
    attendance: [
      { id: 3, goods_inspection_id: 3, attendee_name: 'Meseret Tadesse', role: 'chair', is_present: true, signed_at: '2026-08-03T08:40:00', remark: 'Confirmed stale batch B-0803' }
    ]
  },
  {
    id: 4,
    uuid: 'ins-uuid-004',
    entity_id: 1,
    document_id: 81004,
    inspection_number: 'INS-2026-7',
    inspected_at: '2026-10-24T11:30:00',
    goods_receipt_id: 9965,
    goods_receipt_number: 'GRN-9965',
    purchase_order_id: 501,
    purchase_order_number: 'PO-2026-0501',
    supplier_id: 503,
    supplier_name: 'Siemens AG',
    inspection_checklist_id: 2,
    checklist_name: 'Commercial Dishwasher QC',
    committee_id: 33,
    committee_name: 'Receiving Panel (COM-RCV-033)',
    inspection_type: 'third_party',
    inspected_by: 'Abebe Kassa',
    inspector_name: 'SGS Ethiopia Technical Services',
    certificate_reference: 'SGS-ET-2026-4410',
    conditional_note: 'Unit SN-880013 had minor door gasket scuff; supplier agreed to 5% commercial concession and spare gasket delivery.',
    summary_note: '380V 3-phase voltage test passed at 382V across all 3 units. Minor cosmetic gasket mark on 1 unit accepted with 5% concession.',
    overall_result: 'conditional',
    status: 'submitted',
    state: 'active',
    approvals: [
      {
        id: 8401,
        document_id: 81004,
        step_order: 1,
        step_name: 'Inspection Submission',
        approver_name: 'Abebe Kassa',
        approver_role: 'Technical Inspector',
        decision: 'approved',
        decided_at: '2026-10-24 12:10',
        remark: 'SGS certificate SGS-ET-2026-4410 attached.'
      },
      {
        id: 8402,
        document_id: 81004,
        step_order: 2,
        step_name: 'Receiving Panel QA Approval',
        approver_name: 'Dawit Mekonnen',
        approver_role: 'Receiving Panel Chair',
        decision: 'pending',
        decided_at: null,
        remark: null
      }
    ],
    status_logs: [
      { id: 6, from_status: null, to_status: 'draft', changed_at: '2026-10-24T11:30:00', changed_by: 'Abebe Kassa', reason: 'Third-party electrical test initiated' },
      { id: 7, from_status: 'draft', to_status: 'submitted', changed_at: '2026-10-24T12:10:00', changed_by: 'Abebe Kassa', reason: 'Submitted for Receiving Panel sign-off with 5% concession' }
    ],
    lines: [
      {
        id: 4,
        goods_inspection_id: 4,
        goods_receipt_line_id: 5,
        item_description: 'Washer-Extractor Motor',
        inspected_quantity: 3,
        passed_quantity: 3,
        failed_quantity: 0,
        concession_percent: 5,
        concession_amount: 710,
        result: 'conditional',
        disposition: 'accept_with_concession',
        inspector_comment: 'Electrical tests passed; 5% concession agreed on unit #3 cosmetic scuff',
        checklist_results: [
          {
            id: 4,
            goods_inspection_line_id: 4,
            inspection_checklist_item_id: 3,
            checklist_item_code: 'VOLTAGE',
            checklist_item_description: 'Operates stably on 380V 3-phase commercial line',
            inspection_method: 'Multimeter measurement at terminal block',
            expected_result: '370V to 400V 50Hz',
            is_mandatory: true,
            requires_measurement: true,
            measurement_id: 102,
            measured_value: 382,
            min_value: 370,
            max_value: 400,
            measurement_unit: 'V',
            result: 'passed',
            finding: '382V stable across all phases',
            inspected_by: 'SGS Ethiopia Technical Services',
            state: 'active'
          },
          {
            id: 5,
            goods_inspection_line_id: 4,
            inspection_checklist_item_id: 4,
            checklist_item_code: 'SEAL',
            checklist_item_description: 'Door gasket & wash-arm leak test',
            inspection_method: 'Pressurized rinse cycle visual check',
            expected_result: 'Zero water leakage around gasket',
            is_mandatory: true,
            requires_measurement: false,
            result: 'conditional',
            finding: 'No leak, minor scuff on unit SN-880013 gasket',
            inspected_by: 'Abebe Kassa',
            state: 'active'
          }
        ],
        state: 'active'
      }
    ],
    attendance: [
      { id: 4, goods_inspection_id: 4, attendee_name: 'Abebe Kassa', role: 'technical_expert', is_present: true, signed_at: '2026-10-24T12:00:00', remark: 'Verified 380V load test' },
      { id: 5, goods_inspection_id: 4, attendee_name: 'Dawit Mekonnen', role: 'chair', is_present: true, signed_at: '2026-10-24T12:05:00', remark: 'Reviewed concession terms' },
      { id: 6, goods_inspection_id: 4, attendee_name: 'Yonas Alemu', role: 'member', is_present: false, signed_at: null, remark: 'On branch site audit' }
    ]
  },
  {
    id: 5,
    uuid: 'ins-uuid-005',
    entity_id: 2,
    document_id: 81005,
    inspection_number: 'INS-2026-8',
    inspected_at: '2026-11-20T09:15:00',
    goods_receipt_id: 9970,
    goods_receipt_number: 'GRN-9970',
    purchase_order_id: 468,
    purchase_order_number: 'PO-2026-0468',
    supplier_id: 501,
    supplier_name: 'Ethio Telecom',
    inspection_checklist_id: 1,
    checklist_name: 'Perishable Produce QC',
    committee_id: 33,
    committee_name: 'Receiving Panel (COM-RCV-033)',
    inspection_type: 'sampling',
    sample_size: 40,
    sample_basis: 'AQL 2.5 Normal Inspection',
    inspected_by: 'Meseret Tadesse',
    summary_note: 'Draft arrival sampling logged for GRN-9970. 20 crushed loaves isolated for RTV review.',
    overall_result: 'failed',
    status: 'draft',
    state: 'active',
    approvals: [
      {
        id: 8501,
        document_id: 81005,
        step_order: 1,
        step_name: 'Inspection Submission',
        approver_name: 'Meseret Tadesse',
        approver_role: 'Receiving Inspector',
        decision: 'pending',
        decided_at: null,
        remark: null
      },
      {
        id: 8502,
        document_id: 81005,
        step_order: 2,
        step_name: 'Receiving Panel QA Approval',
        approver_name: 'Dawit Mekonnen',
        approver_role: 'Receiving Panel Chair',
        decision: 'pending',
        decided_at: null,
        remark: null
      }
    ],
    status_logs: [
      { id: 8, from_status: null, to_status: 'draft', changed_at: '2026-11-20T09:15:00', changed_by: 'Meseret Tadesse', reason: 'Draft dock sampling logged' }
    ],
    lines: [
      {
        id: 5,
        goods_inspection_id: 5,
        goods_receipt_line_id: 6,
        item_description: 'White Toast Loaf',
        inspected_quantity: 500,
        passed_quantity: 480,
        failed_quantity: 20,
        concession_percent: null,
        concession_amount: 0,
        result: 'failed',
        disposition: 'return',
        inspector_comment: '20 loaves crushed in bottom crates during transport',
        checklist_results: [
          {
            id: 6,
            goods_inspection_line_id: 5,
            inspection_checklist_item_id: 1,
            checklist_item_code: 'FRESH',
            checklist_item_description: 'No mould, rot, insect damage or staleness',
            inspection_method: 'Visual organoleptic check',
            expected_result: 'Clean, intact, fresh aroma',
            is_mandatory: true,
            requires_measurement: false,
            result: 'failed',
            finding: '20 loaves crushed in bottom crates',
            inspected_by: 'Meseret Tadesse',
            state: 'active'
          },
          {
            id: 7,
            goods_inspection_line_id: 5,
            inspection_checklist_item_id: 2,
            checklist_item_code: 'TEMP',
            checklist_item_description: 'Core product temperature on vehicle arrival',
            inspection_method: 'Calibrated digital probe thermometer',
            expected_result: 'Between 2°C and 8°C',
            is_mandatory: true,
            requires_measurement: true,
            measurement_id: 101,
            measured_value: 5.8,
            min_value: 2,
            max_value: 8,
            measurement_unit: '°C',
            result: 'passed',
            finding: '5.8°C within cold-chain spec',
            inspected_by: 'Meseret Tadesse',
            state: 'active'
          }
        ],
        state: 'active'
      },
      {
        id: 6,
        goods_inspection_id: 5,
        goods_receipt_line_id: 7,
        item_description: 'Bread Roll Pack',
        inspected_quantity: 200,
        passed_quantity: 200,
        failed_quantity: 0,
        concession_percent: null,
        concession_amount: 0,
        result: 'passed',
        disposition: 'accept',
        inspector_comment: 'All 200 packs intact with valid bake date',
        checklist_results: [
          {
            id: 8,
            goods_inspection_line_id: 6,
            inspection_checklist_item_id: 1,
            checklist_item_code: 'FRESH',
            checklist_item_description: 'No mould, rot, insect damage or staleness',
            inspection_method: 'Visual organoleptic check',
            expected_result: 'Clean, intact, fresh aroma',
            is_mandatory: true,
            requires_measurement: false,
            result: 'passed',
            finding: 'All packs intact',
            inspected_by: 'Meseret Tadesse',
            state: 'active'
          }
        ],
        state: 'active'
      }
    ],
    attendance: [
      { id: 7, goods_inspection_id: 5, attendee_name: 'Meseret Tadesse', role: 'member', is_present: true, signed_at: '2026-11-20T09:20:00', remark: 'Dock receiving check completed' },
      { id: 8, goods_inspection_id: 5, attendee_name: 'Dawit Mekonnen', role: 'chair', is_present: true, signed_at: null, remark: 'Awaiting submission' }
    ]
  },
  {
    id: 6,
    uuid: 'ins-uuid-006',
    entity_id: 1,
    document_id: 81006,
    inspection_number: 'INS-2026-9',
    inspected_at: '2026-08-12T11:20:00',
    goods_receipt_id: 9958,
    goods_receipt_number: 'GRN-9958',
    purchase_order_id: 455,
    purchase_order_number: 'PO-2026-0455',
    supplier_id: 501,
    supplier_name: 'Ethio Telecom',
    inspection_checklist_id: 1,
    checklist_name: 'Perishable Produce QC',
    committee_id: 33,
    committee_name: 'Receiving Panel (COM-RCV-033)',
    inspection_type: 'visual',
    inspected_by: 'Meseret Tadesse',
    summary_note: '20 loaves crushed in bottom crates during delayed transit; routed to RTV-2026-10 for supplier replacement.',
    overall_result: 'failed',
    status: 'approved',
    state: 'active',
    approvals: [
      {
        id: 8601,
        document_id: 81006,
        step_order: 1,
        step_name: 'Inspection Submission',
        approver_name: 'Meseret Tadesse',
        approver_role: 'Receiving Inspector',
        decision: 'approved',
        decided_at: '2026-08-12 11:25',
        remark: 'Crushed transit crates logged.'
      },
      {
        id: 8602,
        document_id: 81006,
        step_order: 2,
        step_name: 'Receiving Panel QA Approval',
        approver_name: 'Dawit Mekonnen',
        approver_role: 'Receiving Panel Chair',
        decision: 'approved',
        decided_at: '2026-08-12 11:45',
        remark: 'Approved partial return RTV-2026-10.'
      }
    ],
    status_logs: [
      { id: 9, from_status: null, to_status: 'approved', changed_at: '2026-08-12T11:45:00', changed_by: 'Dawit Mekonnen', reason: 'Approved with 20 loaves returned' }
    ],
    lines: [
      {
        id: 7,
        goods_inspection_id: 6,
        goods_receipt_line_id: 4,
        item_description: 'White Toast Loaf',
        inspected_quantity: 1154,
        passed_quantity: 1134,
        failed_quantity: 20,
        concession_percent: null,
        concession_amount: 0,
        result: 'failed',
        disposition: 'return',
        inspector_comment: '20 loaves crushed in transit; RTV-2026-10 issued',
        checklist_results: [
          {
            id: 9,
            goods_inspection_line_id: 7,
            inspection_checklist_item_id: 1,
            checklist_item_code: 'FRESH',
            checklist_item_description: 'No mould, rot, insect damage or staleness',
            inspection_method: 'Visual organoleptic check',
            expected_result: 'Clean, intact, fresh aroma',
            is_mandatory: true,
            requires_measurement: false,
            result: 'failed',
            finding: '20 loaves crushed in transit',
            inspected_by: 'Meseret Tadesse',
            state: 'active'
          }
        ],
        state: 'active'
      }
    ],
    attendance: [
      { id: 9, goods_inspection_id: 6, attendee_name: 'Dawit Mekonnen', role: 'chair', is_present: true, signed_at: '2026-08-12T11:45:00' },
      { id: 10, goods_inspection_id: 6, attendee_name: 'Meseret Tadesse', role: 'member', is_present: true, signed_at: '2026-08-12T11:40:00' }
    ]
  }
]);

export const serviceAcceptancesStore = ref<ServiceAcceptanceRecord[]>([
  {
    id: 610,
    uuid: 'srn-uuid-610',
    entity_id: 2,
    document_id: 8610,
    document_files: [
      {
        id: 861001,
        document_id: 8610,
        file_name: 'august-kitchen-sanitization-attendance-log.pdf',
        file_size: 428600,
        mime_type: 'application/pdf',
        uploaded_by: 'Hanna Girma',
        uploaded_at: '2026-09-01 16:15',
        data_url: null
      },
      {
        id: 861002,
        document_id: 8610,
        file_name: 'sla-deduction-notice-2days-ballroom.pdf',
        file_size: 184200,
        mime_type: 'application/pdf',
        uploaded_by: 'Hanna Girma',
        uploaded_at: '2026-09-01 16:18',
        data_url: null
      }
    ],
    acceptance_number: 'SRN-2026-6',
    purchase_order_id: 560,
    purchase_order_number: 'PO-2026-0560',
    supplier_id: 530,
    supplier_name: 'National Cleaning PLC',
    procurement_contract_id: 901,
    procurement_contract_number: 'CT-2026-013',
    service_period_from: '2026-08-01',
    service_period_to: '2026-08-31',
    accepted_at: '2026-09-02T10:00:00',
    deliverable_description: 'Daily hotel kitchen sanitization, grease extraction, and exhaust canopy wash for August 2026.',
    completion_evidence: 'Daily attendance logs, supervisor shift inspection checklists, hygiene audit sheets.',
    performance_note: 'SLA penalty applied: 2 days missed afternoon cover deducted at 2,000 ETB.',
    is_final_acceptance: false,
    acceptance_type: 'periodic',
    service_owner_employee_id: 88,
    service_owner_name: 'Hanna Girma',
    status: 'approved',
    total_accepted_amount: 88000,
    total_deduction_amount: 2000,
    retention_percent: 0,
    retention_amount: 0,
    net_amount: 86000,
    state: 'active',
    approvals: [
      {
        id: 86101,
        document_id: 8610,
        step_order: 1,
        step_name: 'Service Owner Verification',
        approver_name: 'Hanna Girma',
        approver_role: 'Executive Housekeeper',
        decision: 'approved',
        decided_at: '2026-09-01 16:20',
        remark: 'Verified attendance sheets and applied 2,000 ETB SLA deduction.'
      },
      {
        id: 86102,
        document_id: 8610,
        step_order: 2,
        step_name: 'Operations Head Acceptance Sign-Off',
        approver_name: 'Selamawit Bekele',
        approver_role: 'Head of Operations',
        decision: 'approved',
        decided_at: '2026-09-02 10:00',
        remark: 'Approved for 3-way AP invoice matching.'
      }
    ],
    status_logs: [
      { id: 1, from_status: null, to_status: 'draft', changed_at: '2026-09-01T14:00:00', changed_by: 'Hanna Girma', reason: 'August service sheet drafted' },
      { id: 2, from_status: 'draft', to_status: 'submitted', changed_at: '2026-09-01T16:20:00', changed_by: 'Hanna Girma', reason: 'Submitted with 2,000 ETB SLA penalty' },
      { id: 3, from_status: 'submitted', to_status: 'approved', changed_at: '2026-09-02T10:00:00', changed_by: 'Selamawit Bekele', reason: 'Signed and approved' }
    ],
    lines: [
      {
        id: 1,
        service_acceptance_id: 610,
        line_number: 1,
        purchase_order_line_id: 401,
        description: 'Kitchen Sanitization (Aug 2026)',
        accepted_quantity: 1,
        accepted_percent: null,
        unit: 'month',
        accepted_amount: 88000,
        deduction_amount: 2000,
        deduction_reason: '2 days missed afternoon cover in Grand Ballroom kitchen',
        state: 'active'
      }
    ]
  },
  {
    id: 611,
    uuid: 'srn-uuid-611',
    entity_id: 2,
    document_id: 8611,
    document_files: [
      {
        id: 861101,
        document_id: 8611,
        file_name: 'exhaust-canopy-thermal-clearance-cert.pdf',
        file_size: 512400,
        mime_type: 'application/pdf',
        uploaded_by: 'Hanna Girma',
        uploaded_at: '2026-09-02 15:05',
        data_url: null
      }
    ],
    acceptance_number: 'SRN-2026-7',
    purchase_order_id: 560,
    purchase_order_number: 'PO-2026-0560',
    supplier_id: 530,
    supplier_name: 'National Cleaning PLC',
    procurement_contract_id: 901,
    procurement_contract_number: 'CT-2026-013',
    service_period_from: '2026-08-01',
    service_period_to: '2026-08-31',
    accepted_at: '2026-09-03T14:30:00',
    deliverable_description: 'Final exhaust canopy degreasing & deep-cleaning handover for Q1 cycle.',
    completion_evidence: 'Post-cleaning thermal grease inspection photos and safety clearance certificate.',
    performance_note: 'Final acceptance closes PO line and starts defect liability period.',
    is_final_acceptance: true,
    acceptance_type: 'final',
    service_owner_employee_id: 88,
    service_owner_name: 'Hanna Girma',
    status: 'approved',
    total_accepted_amount: 20000,
    total_deduction_amount: 0,
    retention_percent: 0,
    retention_amount: 0,
    net_amount: 20000,
    state: 'active',
    approvals: [
      {
        id: 86111,
        document_id: 8611,
        step_order: 1,
        step_name: 'Service Owner Verification',
        approver_name: 'Hanna Girma',
        approver_role: 'Executive Housekeeper',
        decision: 'approved',
        decided_at: '2026-09-02 15:10',
        remark: 'All exhaust canopies passed inspection.'
      },
      {
        id: 86112,
        document_id: 8611,
        step_order: 2,
        step_name: 'Operations Head Acceptance Sign-Off',
        approver_name: 'Selamawit Bekele',
        approver_role: 'Head of Operations',
        decision: 'approved',
        decided_at: '2026-09-03 14:30',
        remark: 'Final acceptance signed; warranty clock active.'
      }
    ],
    status_logs: [
      { id: 4, from_status: null, to_status: 'submitted', changed_at: '2026-09-02T15:10:00', changed_by: 'Hanna Girma', reason: 'Final service handover submitted' },
      { id: 5, from_status: 'submitted', to_status: 'approved', changed_at: '2026-09-03T14:30:00', changed_by: 'Selamawit Bekele', reason: 'Final acceptance signed' }
    ],
    lines: [
      {
        id: 2,
        service_acceptance_id: 611,
        line_number: 1,
        purchase_order_line_id: 402,
        description: 'Exhaust Canopy Wash (Final)',
        accepted_quantity: 1,
        accepted_percent: 100,
        unit: 'month',
        accepted_amount: 20000,
        deduction_amount: 0,
        state: 'active'
      }
    ]
  },
  {
    id: 612,
    uuid: 'srn-uuid-612',
    entity_id: 2,
    document_id: 8612,
    document_files: [
      {
        id: 861201,
        document_id: 8612,
        file_name: 'september-shift-hygiene-audit.pdf',
        file_size: 294800,
        mime_type: 'application/pdf',
        uploaded_by: 'Hanna Girma',
        uploaded_at: '2026-10-02 10:55',
        data_url: null
      }
    ],
    acceptance_number: 'SRN-2026-8',
    purchase_order_id: 560,
    purchase_order_number: 'PO-2026-0560',
    supplier_id: 530,
    supplier_name: 'National Cleaning PLC',
    procurement_contract_id: 901,
    procurement_contract_number: 'CT-2026-013',
    service_period_from: '2026-09-01',
    service_period_to: '2026-09-30',
    accepted_at: null,
    deliverable_description: 'Daily kitchen sanitization and exhaust wash cover for September 2026.',
    completion_evidence: 'Timesheets verified by shift manager and facility hygiene checklist.',
    performance_note: null,
    is_final_acceptance: false,
    acceptance_type: 'periodic',
    service_owner_employee_id: 88,
    service_owner_name: 'Hanna Girma',
    status: 'submitted',
    total_accepted_amount: 108000,
    total_deduction_amount: 0,
    retention_percent: 0,
    retention_amount: 0,
    net_amount: 108000,
    state: 'active',
    approvals: [
      {
        id: 86121,
        document_id: 8612,
        step_order: 1,
        step_name: 'Service Owner Verification',
        approver_name: 'Hanna Girma',
        approver_role: 'Executive Housekeeper',
        decision: 'approved',
        decided_at: '2026-10-02 11:00',
        remark: 'September shift sheets verified 100%.'
      },
      {
        id: 86122,
        document_id: 8612,
        step_order: 2,
        step_name: 'Operations Head Acceptance Sign-Off',
        approver_name: 'Selamawit Bekele',
        approver_role: 'Head of Operations',
        decision: 'pending',
        decided_at: null,
        remark: null
      }
    ],
    status_logs: [
      { id: 6, from_status: null, to_status: 'draft', changed_at: '2026-10-02T09:15:00', changed_by: 'Hanna Girma', reason: 'Drafted September periodic sheet' },
      { id: 7, from_status: 'draft', to_status: 'submitted', changed_at: '2026-10-02T11:00:00', changed_by: 'Hanna Girma', reason: 'Submitted for Operations Head approval' }
    ],
    lines: [
      {
        id: 3,
        service_acceptance_id: 612,
        line_number: 1,
        purchase_order_line_id: 401,
        description: 'Kitchen Sanitization (Sep 2026)',
        accepted_quantity: 1,
        unit: 'month',
        accepted_amount: 88000,
        deduction_amount: 0,
        state: 'active'
      },
      {
        id: 4,
        service_acceptance_id: 612,
        line_number: 2,
        purchase_order_line_id: 402,
        description: 'Exhaust Canopy Wash (Sep 2026)',
        accepted_quantity: 1,
        unit: 'month',
        accepted_amount: 20000,
        deduction_amount: 0,
        state: 'active'
      }
    ]
  },
  {
    id: 613,
    uuid: 'srn-uuid-613',
    entity_id: 1,
    document_id: 8613,
    acceptance_number: 'SRN-2026-9',
    purchase_order_id: 560,
    purchase_order_number: 'PO-2026-0560',
    supplier_id: 530,
    supplier_name: 'National Cleaning PLC',
    procurement_contract_id: 901,
    procurement_contract_number: 'CT-2026-013',
    service_period_from: '2026-10-01',
    service_period_to: '2026-10-20',
    accepted_at: null,
    deliverable_description: 'Milestone quarterly preventive maintenance inspection and grease-trap calibration.',
    completion_evidence: 'Quarterly engineering audit checklist and flow calibration log.',
    performance_note: 'Draft prepared pending facilities manager walkthrough.',
    is_final_acceptance: false,
    acceptance_type: 'milestone',
    service_owner_employee_id: 92,
    service_owner_name: 'Abebe Kassa',
    status: 'draft',
    total_accepted_amount: 88000,
    total_deduction_amount: 0,
    retention_percent: 5,
    retention_amount: 4400,
    net_amount: 83600,
    state: 'active',
    approvals: [
      {
        id: 86131,
        document_id: 8613,
        step_order: 1,
        step_name: 'Service Owner Verification',
        approver_name: 'Abebe Kassa',
        approver_role: 'Facilities Lead',
        decision: 'pending',
        decided_at: null,
        remark: null
      },
      {
        id: 86132,
        document_id: 8613,
        step_order: 2,
        step_name: 'Operations Head Acceptance Sign-Off',
        approver_name: 'Selamawit Bekele',
        approver_role: 'Head of Operations',
        decision: 'pending',
        decided_at: null,
        remark: null
      }
    ],
    status_logs: [
      { id: 8, from_status: null, to_status: 'draft', changed_at: '2026-10-21T09:45:00', changed_by: 'Abebe Kassa', reason: 'Draft milestone acceptance created' }
    ],
    lines: [
      {
        id: 5,
        service_acceptance_id: 613,
        line_number: 1,
        purchase_order_line_id: 401,
        contract_milestone_id: 4,
        contract_milestone_label: 'CT-2026-013 · M1: Q1 Preventive Maintenance Audit',
        description: 'Preventive Kitchen Audit (Q1)',
        accepted_quantity: 1,
        accepted_percent: 100,
        unit: 'month',
        accepted_amount: 88000,
        deduction_amount: 0,
        state: 'active'
      }
    ]
  },
  {
    id: 614,
    uuid: 'srn-uuid-614',
    entity_id: 2,
    document_id: 8614,
    document_files: [
      {
        id: 861401,
        document_id: 8614,
        file_name: 'october-night-shift-biometric-log.pdf',
        file_size: 318400,
        mime_type: 'application/pdf',
        uploaded_by: 'Hanna Girma',
        uploaded_at: '2026-11-01 10:12',
        data_url: null
      }
    ],
    acceptance_number: 'SRN-2026-10',
    purchase_order_id: 560,
    purchase_order_number: 'PO-2026-0560',
    supplier_id: 530,
    supplier_name: 'National Cleaning PLC',
    procurement_contract_id: 901,
    procurement_contract_number: 'CT-2026-013',
    service_period_from: '2026-10-01',
    service_period_to: '2026-10-31',
    accepted_at: null,
    deliverable_description: 'Partial October sanitation coverage with SLA shortfall under review.',
    completion_evidence: 'Biometric crew check-in logs and night shift incident sheets.',
    performance_note: 'Returned for vendor acknowledgement of 4,500 ETB SLA penalty for 3 uncovered night shifts.',
    is_final_acceptance: false,
    acceptance_type: 'partial',
    service_owner_employee_id: 88,
    service_owner_name: 'Hanna Girma',
    status: 'returned',
    total_accepted_amount: 88000,
    total_deduction_amount: 4500,
    retention_percent: 0,
    retention_amount: 0,
    net_amount: 83500,
    state: 'active',
    approvals: [
      {
        id: 86141,
        document_id: 8614,
        step_order: 1,
        step_name: 'Service Owner Verification',
        approver_name: 'Hanna Girma',
        approver_role: 'Executive Housekeeper',
        decision: 'approved',
        decided_at: '2026-11-01 10:15',
        remark: 'Logged 3 uncovered night shifts.'
      },
      {
        id: 86142,
        document_id: 8614,
        step_order: 2,
        step_name: 'Operations Head Acceptance Sign-Off',
        approver_name: 'Selamawit Bekele',
        approver_role: 'Head of Operations',
        decision: 'returned',
        decided_at: '2026-11-02 15:10',
        remark: 'Attach signed supplier acknowledgement for 4,500 ETB penalty before approval.'
      }
    ],
    status_logs: [
      { id: 9, from_status: null, to_status: 'submitted', changed_at: '2026-11-01T10:15:00', changed_by: 'Hanna Girma', reason: 'Submitted October partial acceptance' },
      { id: 10, from_status: 'submitted', to_status: 'returned', changed_at: '2026-11-02T15:10:00', changed_by: 'Selamawit Bekele', reason: 'Returned for vendor SLA penalty acknowledgement' }
    ],
    lines: [
      {
        id: 6,
        service_acceptance_id: 614,
        line_number: 1,
        purchase_order_line_id: 401,
        description: 'Kitchen Sanitization (Oct Partial)',
        accepted_quantity: 0.9,
        accepted_percent: 90,
        unit: 'month',
        accepted_amount: 88000,
        deduction_amount: 4500,
        deduction_reason: '3 uncovered night sanitation shifts (1,500 ETB/shift SLA penalty)',
        state: 'active'
      }
    ]
  }
]);

export const supplierReturnsStore = ref<SupplierReturnRecord[]>([
  {
    id: 880,
    uuid: 'rtv-uuid-880',
    entity_id: 1,
    document_id: 8880,
    document_files: [
      {
        id: 888001,
        document_id: 8880,
        file_name: 'signed-return-note-RTV-2026-9.pdf',
        file_size: 276400,
        mime_type: 'application/pdf',
        uploaded_by: 'Meseret Tadesse',
        uploaded_at: '2026-08-04 09:20',
        data_url: null
      },
      {
        id: 888002,
        document_id: 8880,
        file_name: 'stale-loaf-defect-photos-INS-2026-6.jpg',
        file_size: 614800,
        mime_type: 'image/jpeg',
        uploaded_by: 'Meseret Tadesse',
        uploaded_at: '2026-08-04 09:22',
        data_url: null
      }
    ],
    return_number: 'RTV-2026-9',
    returned_at: '2026-08-04T09:00:00',
    goods_receipt_id: 9912,
    goods_receipt_number: 'GRN-9912',
    goods_inspection_id: 3,
    goods_inspection_number: 'INS-2026-6',
    supplier_claim_id: 1,
    supplier_claim_number: 'CLM-2026-18',
    gate_pass_id: 'GP-2026-0041',
    gate_pass_number: 'GP-2026-0041',
    purchase_order_id: 455,
    purchase_order_number: 'PO-2026-0455',
    supplier_id: 501,
    supplier_name: 'Ethio Telecom',
    location_id: 41,
    location_name: 'F&B Store 41',
    return_type: 'quality',
    reason: '50 loaves stale on delivery (dry crust, crumb hardened). Rejected in INS-2026-6.',
    replacement_due_date: null,
    expects_credit_note: true,
    supplier_acknowledged_at: '2026-08-04T10:30:00',
    posted_at: '2026-08-04T12:00:00',
    stock_operation_id: 33501,
    supplier_debit_note_id: 5521,
    status: 'credited',
    total_return_value: 1600.0,
    state: 'active',
    approvals: [
      {
        id: 8801,
        document_id: 8880,
        step_order: 1,
        step_name: 'Return Authorization',
        approver_name: 'Yonas Alemu',
        approver_role: 'Procurement Supervisor',
        decision: 'approved',
        decided_at: '2026-08-04 09:30',
        remark: 'Authorized quality return per INS-2026-6.'
      },
      {
        id: 8802,
        document_id: 8880,
        step_order: 2,
        step_name: 'PURCHASE_RETURN Dispatch & Gate Exit',
        approver_name: 'Almaz Mengistu',
        approver_role: 'Warehouse Supervisor',
        decision: 'approved',
        decided_at: '2026-08-04 12:00',
        remark: 'Posted StockOperation #33501; Gate Pass GP-OUT-2026-041.'
      }
    ],
    status_logs: [
      { id: 1, from_status: null, to_status: 'draft', changed_at: '2026-08-04T09:00:00', changed_by: 'Meseret Tadesse', reason: 'Drafted RTV against INS-2026-6' },
      { id: 2, from_status: 'draft', to_status: 'approved', changed_at: '2026-08-04T09:30:00', changed_by: 'Yonas Alemu', reason: 'Approved return authorization' },
      { id: 3, from_status: 'approved', to_status: 'dispatched', changed_at: '2026-08-04T12:00:00', changed_by: 'Almaz Mengistu', reason: 'Posted PURCHASE_RETURN StockOperation #33501' },
      { id: 4, from_status: 'dispatched', to_status: 'credited', changed_at: '2026-08-04T15:00:00', changed_by: 'Finance AP', reason: 'Supplier Debit Note #5521 settled 1,600.00 ETB' }
    ],
    lines: [
      {
        id: 1,
        supplier_return_id: 880,
        goods_receipt_line_id: 1,
        line_number: 1,
        item_description: 'White Toast Loaf',
        returned_quantity: 50,
        unit: 'loaf',
        conversion_factor: 1,
        unit_price: 32.0,
        replaced_quantity: 0,
        credited_amount: 1600.0,
        product_batch_id: 'BAT-0803',
        batch_number: 'B-0803',
        reason: 'Stale on arrival',
        state: 'active'
      }
    ]
  },
  {
    id: 881,
    uuid: 'rtv-uuid-881',
    entity_id: 1,
    document_id: 8881,
    document_files: [
      {
        id: 888101,
        document_id: 8881,
        file_name: 'crushed-crates-handover-slip-GP-2026-0052.pdf',
        file_size: 318900,
        mime_type: 'application/pdf',
        uploaded_by: 'Almaz Mengistu',
        uploaded_at: '2026-08-12 16:25',
        data_url: null
      }
    ],
    return_number: 'RTV-2026-10',
    returned_at: '2026-08-12T14:00:00',
    goods_receipt_id: 9958,
    goods_receipt_number: 'GRN-9958',
    goods_inspection_id: 6,
    goods_inspection_number: 'INS-2026-9',
    supplier_claim_id: null,
    supplier_claim_number: null,
    gate_pass_id: 'GP-2026-0052',
    gate_pass_number: 'GP-2026-0052',
    purchase_order_id: 455,
    purchase_order_number: 'PO-2026-0455',
    supplier_id: 501,
    supplier_name: 'Ethio Telecom',
    location_id: 41,
    location_name: 'F&B Store 41',
    return_type: 'damaged',
    reason: '20 crates bottom crushed during transit over bad road. Supplier agreed to replacement.',
    replacement_due_date: '2026-08-15',
    expects_credit_note: false,
    supplier_acknowledged_at: '2026-08-12T15:00:00',
    posted_at: '2026-08-12T16:30:00',
    stock_operation_id: 33520,
    supplier_debit_note_id: null,
    status: 'replaced',
    total_return_value: 640.0,
    state: 'active',
    approvals: [
      {
        id: 8811,
        document_id: 8881,
        step_order: 1,
        step_name: 'Return Authorization',
        approver_name: 'Yonas Alemu',
        approver_role: 'Procurement Supervisor',
        decision: 'approved',
        decided_at: '2026-08-12 14:20',
        remark: 'Approved replacement return.'
      },
      {
        id: 8812,
        document_id: 8881,
        step_order: 2,
        step_name: 'PURCHASE_RETURN Dispatch & Gate Exit',
        approver_name: 'Almaz Mengistu',
        approver_role: 'Warehouse Supervisor',
        decision: 'approved',
        decided_at: '2026-08-12 16:30',
        remark: 'Dispatched via GP-OUT-2026-052; replacement delivered.'
      }
    ],
    status_logs: [
      { id: 5, from_status: null, to_status: 'approved', changed_at: '2026-08-12T14:20:00', changed_by: 'Yonas Alemu', reason: 'Approved damaged crates return' },
      { id: 6, from_status: 'approved', to_status: 'dispatched', changed_at: '2026-08-12T16:30:00', changed_by: 'Almaz Mengistu', reason: 'Posted PURCHASE_RETURN StockOperation #33520' },
      { id: 7, from_status: 'dispatched', to_status: 'replaced', changed_at: '2026-08-14T08:00:00', changed_by: 'Meseret Tadesse', reason: 'Supplier delivered 20 replacement loaves' }
    ],
    lines: [
      {
        id: 2,
        supplier_return_id: 881,
        goods_receipt_line_id: 4,
        line_number: 1,
        item_description: 'White Toast Loaf',
        returned_quantity: 20,
        unit: 'loaf',
        conversion_factor: 1,
        unit_price: 32.0,
        replaced_quantity: 20,
        credited_amount: 0,
        product_batch_id: 'BAT-0812',
        batch_number: 'B-0812',
        reason: 'Crushed crates in transit',
        state: 'active'
      }
    ]
  },
  {
    id: 882,
    uuid: 'rtv-uuid-882',
    entity_id: 1,
    document_id: 8882,
    document_files: [
      {
        id: 888201,
        document_id: 8882,
        file_name: 'supplier-recall-notice-lot-F-0812.pdf',
        file_size: 204500,
        mime_type: 'application/pdf',
        uploaded_by: 'Meseret Tadesse',
        uploaded_at: '2026-08-14 11:05',
        data_url: null
      }
    ],
    return_number: 'RTV-2026-11',
    returned_at: '2026-08-14T11:00:00',
    goods_receipt_id: 9958,
    goods_receipt_number: 'GRN-9958',
    goods_inspection_id: null,
    goods_inspection_number: null,
    supplier_claim_id: null,
    supplier_claim_number: null,
    gate_pass_id: 'GP-2026-0060',
    gate_pass_number: 'GP-2026-0060',
    purchase_order_id: 455,
    purchase_order_number: 'PO-2026-0455',
    supplier_id: 501,
    supplier_name: 'Ethio Telecom',
    location_id: 41,
    location_name: 'F&B Store 41',
    return_type: 'recall',
    reason: 'Supplier voluntary lot recall for flour lot F-0812; awaiting supplier handover confirmation.',
    replacement_due_date: '2026-08-20',
    expects_credit_note: false,
    supplier_acknowledged_at: null,
    posted_at: '2026-08-14T13:10:00',
    stock_operation_id: 33545,
    supplier_debit_note_id: null,
    status: 'dispatched',
    total_return_value: 960.0,
    state: 'active',
    approvals: [
      {
        id: 8821,
        document_id: 8882,
        step_order: 1,
        step_name: 'Return Authorization',
        approver_name: 'Yonas Alemu',
        approver_role: 'Procurement Supervisor',
        decision: 'approved',
        decided_at: '2026-08-14 11:30',
        remark: 'Recall notice verified and approved.'
      },
      {
        id: 8822,
        document_id: 8882,
        step_order: 2,
        step_name: 'PURCHASE_RETURN Dispatch & Gate Exit',
        approver_name: 'Almaz Mengistu',
        approver_role: 'Warehouse Supervisor',
        decision: 'approved',
        decided_at: '2026-08-14 13:10',
        remark: 'Dispatched via GP-OUT-2026-060; StockOperation #33545 posted.'
      }
    ],
    status_logs: [
      { id: 8, from_status: null, to_status: 'approved', changed_at: '2026-08-14T11:30:00', changed_by: 'Yonas Alemu', reason: 'Supplier recall approved' },
      { id: 9, from_status: 'approved', to_status: 'dispatched', changed_at: '2026-08-14T13:10:00', changed_by: 'Almaz Mengistu', reason: 'Posted PURCHASE_RETURN StockOperation #33545' }
    ],
    lines: [
      {
        id: 3,
        supplier_return_id: 882,
        goods_receipt_line_id: 4,
        line_number: 1,
        item_description: 'White Toast Loaf',
        returned_quantity: 30,
        unit: 'loaf',
        conversion_factor: 1,
        unit_price: 32.0,
        replaced_quantity: 0,
        credited_amount: 0,
        product_batch_id: 'BAT-0812',
        batch_number: 'B-0812',
        reason: 'Supplier recall, flour lot F-0812',
        state: 'active'
      }
    ]
  }
]);
