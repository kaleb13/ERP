import { ref } from 'vue';
import type { BadgeColor } from '../../components/BaseBadge.vue';
import type { UploadedDocumentFile } from '../../components/FormFileUpload.vue';
import {
  purchaseOrdersStore,
  poAmendmentsStore,
  getSupplierMetadata,
  getQualifiedSupplierOptions,
  currencyCatalogue,
  getCurrencyById,
  getCurrencyByCode,
  paymentTermCatalogue,
  getPaymentTermById,
  measurementCatalogue,
  getMeasurementById,
  getMeasurementByCode,
  taxRateCatalogue,
  getTaxRateById,
  productCatalogue,
  getProductById,
  withholdRuleCatalogue,
  getWithholdRuleById,
  type PurchaseOrderRecord,
  type DocumentApprovalEntry
} from './purchaseOrderData';
import {
  goodsReceiptsStore,
  goodsInspectionsStore,
  serviceAcceptancesStore,
  findContractForPurchaseOrder,
  stripRichHtml
} from './goodsReceiptData';
import {
  matchingToleranceRulesStore,
  type MatchingToleranceRuleRecord
} from './matchingToleranceRuleData';
import { procurementCategoriesStore } from './procurementCategoryData';
import { suppliersStore } from './supplierData';
import { procurementContractsStore } from './contractGuaranteeClaimData';

export {
  getSupplierMetadata,
  currencyCatalogue,
  paymentTermCatalogue,
  measurementCatalogue,
  taxRateCatalogue,
  productCatalogue,
  withholdRuleCatalogue,
  stripRichHtml,
  type DocumentApprovalEntry
};

// ─── PRMS01-08 Authoritative Lookup Types (procurement-v4.sql #0.1 & #0.8) ───

export type SupplierInvoiceType = 'standard' | 'credit_note' | 'debit_note' | 'advance' | 'final';
export type SubmissionChannel = 'internal' | 'supplier_portal';
export type SupplierInvoiceStatus =
  | 'received'
  | 'under_matching'
  | 'matched'
  | 'exception'
  | 'approved'
  | 'handed_over'
  | 'returned_to_supplier'
  | 'rejected'
  | 'cancelled';

export type MatchType = 'two_way' | 'three_way' | 'four_way';
export type MatchResult = 'matched' | 'within_tolerance' | 'exception' | 'failed';
export type MatchLineResult =
  | 'matched'
  | 'within_tolerance'
  | 'price_exception'
  | 'quantity_exception'
  | 'both_exception'
  | 'no_receipt'
  | 'no_po_line';
export type MatchStatus = 'draft' | 'completed' | 'approved' | 'rejected' | 'cancelled';

export type MatchExceptionType =
  | 'price_variance'
  | 'quantity_variance'
  | 'no_receipt'
  | 'no_po'
  | 'duplicate_invoice'
  | 'tax_mismatch'
  | 'unit_mismatch'
  | 'supplier_mismatch'
  | 'expired_po'
  | 'over_invoiced'
  | 'currency_mismatch';

export type MatchExceptionSeverity = 'info' | 'warning' | 'blocking';
export type MatchExceptionResolution =
  | 'accept_variance'
  | 'request_credit_note'
  | 'return_invoice'
  | 'amend_po'
  | 'adjust_receipt'
  | 'partial_payment'
  | 'write_off';
export type MatchExceptionStatus =
  | 'open'
  | 'under_review'
  | 'pending_approval'
  | 'resolved'
  | 'escalated'
  | 'waived'
  | 'cancelled';

export type ApHandoverStatus =
  | 'prepared'
  | 'submitted'
  | 'accepted'
  | 'rejected'
  | 'posted'
  | 'paid'
  | 'partially_paid'
  | 'cancelled';

export interface WorkflowApprovalEntry {
  step_order: number;
  step_name: string;
  approver_name: string;
  approver_role: string;
  status: 'pending' | 'approved' | 'rejected' | 'returned';
  decided_at?: string;
  comment?: string;
}

export type RowState = 'active' | 'inactive';

export interface SupplierMasterProfile {
  id: number;
  supplier_id?: number;
  supplier_code?: string;
  supplier_name: string;
  origin?: 'local' | 'foreign';
  tin?: string | null;
  master_tin?: string | null;
  vat_number?: string | null;
  master_vat_number?: string | null;
  is_vat_registered: boolean;
  city?: string;
  email?: string;
}

// ─── 6 Entity Interfaces Aligned 1:1 with procurement-v4.sql (Lines 2531–2733) ───

export interface SupplierInvoiceReferenceLineRecord {
  id: number;
  uuid?: string;
  line_number: number;
  description: string;
  invoiced_quantity: number;
  unit_price: number;
  discount_amount: number;
  tax_amount: number;
  line_total: number;
  matched_quantity: number; // System-updated read-only
  supplier_invoice_reference_id: number;
  purchase_order_line_id: number | null;
  goods_receipt_line_id?: number | null;
  service_acceptance_line_id?: number | null;
  product_id: number | null;
  measurement_id: number | null;
  tax_rate_id: number | null;
  state: RowState;

  // Joined display helpers (non-persisted)
  measurement_unit: string;
  tax_rate_percent: number;
}

export interface SupplierInvoiceAuditEntry {
  id: string;
  title: string;
  description: string;
  actor: string;
  timestamp: string;
  category: string;
  badgeLabel?: string;
  badgeColor?: BadgeColor;
}

export interface SupplierInvoiceReferenceRecord {
  id: number;
  uuid?: string;
  reference_number: string;
  supplier_invoice_number: string;
  supplier_invoice_date: string;
  fiscal_invoice_number?: string | null;
  fiscal_machine_number?: string | null;
  received_at: string;
  due_date?: string | null;
  subtotal: number;
  discount_total: number;
  vat_amount: number;
  excise_amount: number;
  withholding_amount: number;
  freight_amount: number;
  other_charges: number;
  grand_total: number;
  exchange_rate?: number | null;
  supplier_tin?: string | null;
  supplier_vat_number?: string | null;
  is_vat_registered_claimed: boolean;
  notes?: string | null;
  invoice_type: SupplierInvoiceType; // invoice_type_lookup_value_id
  channel: SubmissionChannel; // channel_lookup_value_id
  purchase_order_id: number | null;
  procurement_contract_id?: number | null;
  original_invoice_id?: number | null;
  original_invoice_number?: string | null;
  duplicate_of_id?: number | null;
  submitted_by_supplier_user_id?: number | null;
  entity_id?: number;
  supplier_id: number;
  currency_id: number;
  payment_term_id?: number | null;
  withhold_rule_id?: number | null;
  document_id?: number | null;
  document_files?: UploadedDocumentFile[];
  attachment_name?: string | null;
  attachment_size?: string | null;
  attachment_mime?: string | null;
  attachment_data_url?: string | null;
  registered_by: string;
  status: SupplierInvoiceStatus; // supplier_invoice_status_lookup_value_id
  state: RowState;
  return_reason?: string | null;
  cancellation_reason?: string | null;
  audit_history?: SupplierInvoiceAuditEntry[];

  // Source receipt traceability (accepted GRN(s) / approved Service Acceptance(s))
  source_receipt_type?: 'goods_receipt' | 'service_acceptance' | 'direct_po' | 'non_po' | 'adjustment_note';
  goods_receipt_ids?: number[];
  goods_receipt_numbers?: string[];
  service_acceptance_ids?: number[];
  service_acceptance_numbers?: string[];

  // Joined display helpers (non-persisted)
  purchase_order_number?: string | null;
  procurement_contract_number?: string | null;
  duplicate_of_number?: string | null;
  supplier_name: string;
  currency_code: string;
  payment_term_name?: string | null;
  withhold_rule_name?: string | null;
  lines: SupplierInvoiceReferenceLineRecord[];
}

export interface InvoiceMatchLineRecord {
  id: number;
  uuid?: string;
  ordered_quantity: number;
  received_quantity: number;
  accepted_quantity: number;
  invoiced_quantity: number;
  previously_invoiced_quantity: number;
  po_unit_price: number;
  invoice_unit_price: number;
  result: MatchLineResult; // result_lookup_value_id
  invoice_match_id: number;
  supplier_invoice_reference_line_id: number;
  purchase_order_line_id: number | null;
  goods_receipt_line_id?: number | null;
  service_acceptance_line_id?: number | null;
  state: RowState;

  // Derived / joined display helpers (not persisted columns in v4)
  goods_receipt_number?: string | null;
  service_acceptance_number?: string | null;
  description: string;
  unit: string;
  price_variance: number;
  price_variance_percent: number;
  quantity_variance: number;
  quantity_variance_percent: number;
  line_variance_amount: number;
}

export interface ToleranceSnapshot {
  rule_id: number | null;
  rule_name: string;
  match_type: MatchType;
  price_variance_percent_cap: number;
  price_variance_amount_cap: number;
  quantity_variance_percent_cap: number;
  total_variance_amount_cap: number;
  auto_match_enabled: boolean;
  exception_action: string;
}

export interface InvoiceMatchRecord {
  id: number;
  uuid?: string;
  match_number: string;
  matched_at: string;
  is_automatic: boolean;
  po_amount: number;
  received_amount: number;
  invoiced_amount: number;
  price_variance_amount: number;
  quantity_variance_amount: number;
  total_variance_amount: number;
  notes?: string | null;
  match_type: MatchType; // match_type_lookup_value_id
  result: MatchResult; // result_lookup_value_id
  supplier_invoice_reference_id: number;
  matching_tolerance_rule_id: number | null;
  entity_id?: number;
  document_id?: number | null;
  matched_by?: string | null;
  status: MatchStatus; // match_status_lookup_value_id
  state: RowState;

  // Derived / joined display helpers & workflow trail
  supplier_invoice_number: string;
  reference_number: string;
  supplier_id: number;
  supplier_name: string;
  purchase_order_id?: number | null;
  purchase_order_number?: string | null;
  matching_tolerance_rule_name?: string | null;
  total_variance_percent: number;
  tolerance_snapshot: ToleranceSnapshot;
  superseded_by_match_id?: number | null;
  lines: InvoiceMatchLineRecord[];
  approvals: WorkflowApprovalEntry[];
}

export interface MatchExceptionRecord {
  id: number;
  uuid?: string;
  variance_amount?: number | null;
  variance_percent?: number | null;
  description: string;
  resolution_note?: string | null;
  raised_at: string;
  resolved_at?: string | null;
  exception_type: MatchExceptionType; // exception_type_lookup_value_id
  severity: MatchExceptionSeverity; // severity_lookup_value_id
  resolution?: MatchExceptionResolution | null; // resolution_lookup_value_id
  invoice_match_id: number;
  invoice_match_line_id?: number | null;
  purchase_order_amendment_id?: number | null;
  resolved_by?: string | null;
  status: MatchExceptionStatus; // match_exception_status_lookup_value_id
  state: RowState;

  // Joined display helpers (non-persisted)
  match_number: string;
  supplier_invoice_reference_id: number;
  supplier_invoice_number: string;
  line_description?: string | null;
  purchase_order_amendment_number?: string | null;
}

export interface EvidenceDocumentRef {
  id: number;
  number: string;
}

export interface EvidencePacketSnapshot {
  po_number: string | null;
  receipt_numbers: string[];
  receipts: EvidenceDocumentRef[];
  inspection_numbers: string[];
  inspections: EvidenceDocumentRef[];
  service_acceptance_numbers: string[];
  service_acceptances: EvidenceDocumentRef[];
  invoice_number: string;
  fiscal_invoice_number: string | null;
  match_number: string;
  match_type: MatchType;
  document_id: number | null;
  resolved_exceptions: Array<{
    id: number;
    type: MatchExceptionType;
    severity: MatchExceptionSeverity;
    resolution: MatchExceptionResolution | null;
    status: MatchExceptionStatus;
    note: string | null;
  }>;
}

export interface ApHandoverRecord {
  id: number;
  uuid?: string;
  handover_number: string;
  handed_over_at: string;
  payable_amount: number;
  withholding_amount: number;
  retention_amount: number;
  due_date?: string | null;
  is_evidence_complete: boolean;
  posted_at?: string | null; // AMS read-back only
  paid_at?: string | null; // AMS read-back only
  rejection_reason?: string | null; // AMS read-back only (shown strictly when status === 'rejected')
  notes?: string | null;
  supplier_invoice_reference_id: number; // UNIQUE per v4 schema
  invoice_match_id: number;
  entity_id?: number;
  ap_invoice_id?: number | null; // AMS read-back only
  ap_invoice_match_id?: number | null; // AMS read-back only
  payment_request_id?: number | null; // AMS read-back only
  withholding_tax_transaction_id?: number | null; // AMS read-back only
  supplier_payment_id?: number | null; // AMS read-back only
  document_id?: number | null;
  handed_over_by: string;
  status: ApHandoverStatus; // ap_handover_status_lookup_value_id
  state: RowState;

  // Derived / joined display helpers & workflow trail
  supplier_invoice_number: string;
  reference_number: string;
  match_number: string;
  supplier_id: number;
  supplier_name: string;
  purchase_order_id?: number | null;
  purchase_order_number?: string | null;
  currency_code: string;
  approvals: WorkflowApprovalEntry[];
}

// ─── Authoritative v4 Dropdown Options ───

export const invoiceTypeOptions: Array<{ value: SupplierInvoiceType; label: string }> = [
  { value: 'standard', label: 'Standard Invoice' },
  { value: 'credit_note', label: 'Credit Note' },
  { value: 'debit_note', label: 'Debit Note' },
  { value: 'advance', label: 'Advance Invoice' },
  { value: 'final', label: 'Final Invoice' }
];

export const submissionChannelOptions: Array<{ value: SubmissionChannel; label: string }> = [
  { value: 'internal', label: 'Internal Staff Entry' },
  { value: 'supplier_portal', label: 'Supplier Portal' }
];

export const invoiceStatusOptions: Array<{ value: SupplierInvoiceStatus; label: string }> = [
  { value: 'received', label: 'Received' },
  { value: 'under_matching', label: 'Under Matching' },
  { value: 'matched', label: 'Matched' },
  { value: 'exception', label: 'Exception' },
  { value: 'approved', label: 'Approved' },
  { value: 'handed_over', label: 'Handed Over' },
  { value: 'returned_to_supplier', label: 'Returned to Supplier' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' }
];

export const matchTypeOptions: Array<{ value: MatchType; label: string }> = [
  { value: 'two_way', label: '2-Way Match (PO ↔ Invoice)' },
  { value: 'three_way', label: '3-Way Match (PO ↔ Receipt ↔ Invoice)' },
  { value: 'four_way', label: '4-Way Match (PO ↔ Receipt ↔ QC ↔ Invoice)' }
];

export const matchResultOptions: Array<{ value: MatchResult; label: string }> = [
  { value: 'matched', label: 'Matched' },
  { value: 'within_tolerance', label: 'Within Tolerance' },
  { value: 'exception', label: 'Exception' },
  { value: 'failed', label: 'Failed' }
];

export const matchStatusOptions: Array<{ value: MatchStatus; label: string }> = [
  { value: 'draft', label: 'Draft' },
  { value: 'completed', label: 'Completed' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' }
];

export const exceptionTypeOptions: Array<{ value: MatchExceptionType; label: string }> = [
  { value: 'price_variance', label: 'Price Variance' },
  { value: 'quantity_variance', label: 'Quantity Variance' },
  { value: 'no_receipt', label: 'No Receipt / Acceptance' },
  { value: 'no_po', label: 'Non-PO Invoice' },
  { value: 'duplicate_invoice', label: 'Duplicate Invoice' },
  { value: 'tax_mismatch', label: 'Tax / VAT Mismatch' },
  { value: 'unit_mismatch', label: 'Unit Mismatch' },
  { value: 'supplier_mismatch', label: 'Supplier Mismatch' },
  { value: 'expired_po', label: 'Expired PO' },
  { value: 'over_invoiced', label: 'Over-Invoiced (Cumulative)' },
  { value: 'currency_mismatch', label: 'Currency Mismatch' }
];

export const exceptionSeverityOptions: Array<{ value: MatchExceptionSeverity; label: string }> = [
  { value: 'blocking', label: 'Blocking' },
  { value: 'warning', label: 'Warning' },
  { value: 'info', label: 'Info' }
];

export const exceptionResolutionOptions: Array<{ value: MatchExceptionResolution; label: string }> = [
  { value: 'accept_variance', label: 'Accept Variance (Route for Approval)' },
  { value: 'request_credit_note', label: 'Request Credit Note from Supplier' },
  { value: 'return_invoice', label: 'Return Invoice to Supplier' },
  { value: 'amend_po', label: 'Amend Purchase Order (Link Amendment)' },
  { value: 'adjust_receipt', label: 'Adjust Goods Receipt / Acceptance' },
  { value: 'partial_payment', label: 'Approve Partial Payment' },
  { value: 'write_off', label: 'Write Off Immaterial Variance' }
];

export const exceptionStatusOptions: Array<{ value: MatchExceptionStatus; label: string }> = [
  { value: 'open', label: 'Open' },
  { value: 'under_review', label: 'Under Review' },
  { value: 'pending_approval', label: 'Pending Approval' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'escalated', label: 'Escalated' },
  { value: 'waived', label: 'Waived' },
  { value: 'cancelled', label: 'Cancelled' }
];

export const apHandoverStatusOptions: Array<{ value: ApHandoverStatus; label: string }> = [
  { value: 'prepared', label: 'Prepared' },
  { value: 'submitted', label: 'Submitted to AP' },
  { value: 'accepted', label: 'Accepted by AP' },
  { value: 'rejected', label: 'Rejected by AP' },
  { value: 'posted', label: 'Posted in AP' },
  { value: 'partially_paid', label: 'Partially Paid' },
  { value: 'paid', label: 'Paid' },
  { value: 'cancelled', label: 'Cancelled' }
];

// ─── Live Dynamic Selectors (Zero Redundant Static Mocks) ───

function getPaymentTermDays(code?: string | null): number {
  switch (code) {
    case 'PREPAID':
      return 0;
    case 'NET15':
      return 15;
    case 'NET30':
      return 30;
    case 'NET45':
      return 45;
    case 'NET60':
      return 60;
    default:
      return 30;
  }
}

export function getCurrencySelectOptions(): Array<{ value: string; label: string; code: string }> {
  return currencyCatalogue.map((c) => ({
    value: String(c.id),
    label: c.label,
    code: c.code
  }));
}

export function getPaymentTermSelectOptions(): Array<{ value: string; label: string; days: number }> {
  return paymentTermCatalogue.map((t) => ({
    value: String(t.id),
    label: t.label,
    days: getPaymentTermDays(t.code)
  }));
}

export function getWithholdRuleSelectOptions(): Array<{ value: string; label: string; percent: number }> {
  return [
    { value: '', label: 'None (No Withholding Tax)', percent: 0 },
    ...withholdRuleCatalogue.map((w) => ({
      value: String(w.id),
      label: w.label,
      percent: w.percent
    }))
  ];
}

export function getMeasurementSelectOptions(): Array<{ value: string; label: string; code: string }> {
  return measurementCatalogue.map((m) => ({
    value: String(m.id),
    label: `${m.code} (${m.label})`,
    code: m.code
  }));
}

export function getTaxRateSelectOptions(): Array<{ value: string; label: string; percent: number }> {
  return taxRateCatalogue.map((t) => ({
    value: String(t.id),
    label: t.label,
    percent: t.percent
  }));
}

export function getProductSelectOptions(): Array<{ value: string; label: string }> {
  return productCatalogue.map((p) => ({
    value: String(p.id),
    label: `${p.code} — ${p.name}`
  }));
}

export function getSupplierSelectOptions(): Array<{ value: string; label: string }> {
  const byId = new Map<string, { value: string; label: string }>();
  for (const opt of getQualifiedSupplierOptions()) {
    byId.set(opt.value, opt);
  }
  const addIfMissing = (id?: number | null, fallbackName?: string | null) => {
    if (!id) return;
    const key = String(id);
    if (byId.has(key)) return;
    const master = getSupplierMasterRecord(id);
    const labelName = master?.name || fallbackName || `Supplier #${id}`;
    byId.set(key, { value: key, label: `${labelName} (SUP-${id})` });
  };
  for (const po of purchaseOrdersStore.value) addIfMissing(po.supplier_id, po.supplier_name);
  for (const grn of goodsReceiptsStore.value) addIfMissing(grn.supplier_id, grn.supplier_name);
  for (const srn of serviceAcceptancesStore.value) addIfMissing(srn.supplier_id, srn.supplier_name);
  for (const inv of supplierInvoicesStore.value) addIfMissing(inv.supplier_id, inv.supplier_name);
  return Array.from(byId.values());
}

export function getBillablePoOptions(): Array<{ value: string; label: string; po: PurchaseOrderRecord }> {
  return purchaseOrdersStore.value
    .filter((po) => po.state === 'active' && !['draft', 'cancelled'].includes(po.status))
    .map((po) => ({
      value: String(po.id),
      label: `${po.order_number} — ${po.supplier_name} (${po.currency_code} ${po.grand_total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})`,
      po
    }));
}

export function getContractSelectOptions(supplierId?: number | null): Array<{ value: string; label: string }> {
  const list = procurementContractsStore.value.filter(
    (c) => c.state === 'active' && (!supplierId || c.supplier_id === supplierId)
  );
  return [
    { value: '', label: 'None (No Contract Linked)' },
    ...list.map((c) => ({
      value: String(c.id),
      label: `${c.contract_number} — ${c.title}`
    }))
  ];
}

export function getPoAmendmentOptions(purchaseOrderId?: number | null): Array<{ value: string; label: string; amendment_number: string }> {
  const list = purchaseOrderId
    ? poAmendmentsStore.value.filter((am) => am.purchase_order_id === purchaseOrderId)
    : poAmendmentsStore.value;
  return list.map((am) => {
    const po = purchaseOrdersStore.value.find((p) => p.id === am.purchase_order_id);
    const code = `${po?.order_number || `PO-${am.purchase_order_id}`}-AMD-${am.amendment_number}`;
    return {
      value: String(am.id),
      label: `${code} — ${am.reason} (${am.amendment_type})`,
      amendment_number: code
    };
  });
}

export function computeWithholdingAmount(subtotal: number, withholdRuleId?: number | null): number {
  const rule = getWithholdRuleById(withholdRuleId);
  if (!rule) return 0;
  if (subtotal < rule.minThresholdEtb) return 0;
  return Number(((subtotal * rule.percent) / 100).toFixed(2));
}

export function computeInvoicePayableAmount(inv: Pick<SupplierInvoiceReferenceRecord, 'grand_total' | 'withholding_amount'>): number {
  return Number(Math.max(0, (inv.grand_total || 0) - (inv.withholding_amount || 0)).toFixed(2));
}

export function computeApNetPayable(h: Pick<ApHandoverRecord, 'payable_amount' | 'withholding_amount' | 'retention_amount'>): number {
  return Number(Math.max(0, (h.payable_amount || 0) - (h.withholding_amount || 0) - (h.retention_amount || 0)).toFixed(2));
}

export function getSupplierMasterRecord(supplierId?: number | null) {
  if (!supplierId) return null;
  const sup = suppliersStore.value.find((s) => s.id === supplierId);
  const meta = getSupplierMetadata(supplierId);
  const vatNum = sup?.vat_registration_number || meta.vatNumber || null;
  return {
    id: supplierId,
    name: sup?.trade_name || sup?.legal_name || meta.name,
    tin: sup?.tin || meta.tin || null,
    vat_number: vatNum,
    is_vat_registered: Boolean(vatNum),
    logoUrl: meta.logoUrl,
    city: 'Addis Ababa',
    email: ''
  };
}

// ─── Upstream Auto-Fill Helpers ───

export function computeDueDateFromTerm(invoiceDate: string, paymentTermId?: number | null): string {
  const base = invoiceDate || new Date().toISOString().slice(0, 10);
  const term = getPaymentTermById(paymentTermId);
  const days = getPaymentTermDays(term?.code);
  const dt = new Date(`${base}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return base;
  dt.setDate(dt.getDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function resolveUpstreamPoDefaults(poId: number | null) {
  if (!poId) return null;
  const po = purchaseOrdersStore.value.find((p) => p.id === poId);
  if (!po) return null;
  const sup = getSupplierMasterRecord(po.supplier_id);
  const contract = findContractForPurchaseOrder(po);
  const currency = getCurrencyById(po.currency_id) || getCurrencyByCode(po.currency_code);
  const paymentTerm = getPaymentTermById(po.payment_term_id) || paymentTermCatalogue[2];
  const withholdRule = getWithholdRuleById(po.withhold_rule_id) || null;
  const billableLines = (po.lines || []).filter((l) => !l.is_free_of_charge && l.state === 'active');

  return {
    po,
    supplier: sup,
    contract_id: contract?.id ?? null,
    contract_number: contract?.contract_number ?? null,
    currency_id: currency.id,
    currency_code: currency.code,
    exchange_rate: currency.code === 'ETB' ? null : po.exchange_rate || 135.5,
    payment_term_id: paymentTerm?.id ?? 3,
    payment_term_name: paymentTerm?.label ?? 'Net 30 Days',
    withhold_rule_id: withholdRule?.id ?? null,
    withhold_rule_name: withholdRule?.label ?? null,
    billableLines
  };
}

// ─── Duplicate Detection Helpers (procurement-v4.sql:2558, 2571) ───

export function findExactDuplicateInvoice(
  supplierId: number | null,
  supplierInvoiceNumber: string,
  excludeId?: number | null
): SupplierInvoiceReferenceRecord | null {
  const cleanNum = (supplierInvoiceNumber || '').trim().toLowerCase();
  if (!supplierId || !cleanNum) return null;
  return (
    supplierInvoicesStore.value.find(
      (inv) =>
        inv.id !== excludeId &&
        inv.state === 'active' &&
        !['cancelled', 'rejected', 'returned_to_supplier'].includes(inv.status) &&
        inv.supplier_id === supplierId &&
        inv.supplier_invoice_number.trim().toLowerCase() === cleanNum
    ) || null
  );
}

export function findSuspectedDuplicateInvoice(
  supplierId: number | null,
  grandTotal: number,
  invoiceDate: string,
  excludeId?: number | null
): SupplierInvoiceReferenceRecord | null {
  if (!supplierId || !invoiceDate || grandTotal <= 0) return null;
  return (
    supplierInvoicesStore.value.find(
      (inv) =>
        inv.id !== excludeId &&
        inv.state === 'active' &&
        !['cancelled', 'rejected', 'returned_to_supplier'].includes(inv.status) &&
        inv.supplier_id === supplierId &&
        inv.supplier_invoice_date === invoiceDate &&
        Math.abs(inv.grand_total - grandTotal) < 0.01
    ) || null
  );
}

// ─── Live Matching Policy & Cross-Module Receipt Resolvers ───

export function deriveMatchTypeForInvoice(inv: SupplierInvoiceReferenceRecord): MatchType {
  if (inv.invoice_type === 'advance') return 'two_way';
  if (!inv.purchase_order_id) return 'three_way';
  const po = purchaseOrdersStore.value.find((p) => p.id === inv.purchase_order_id);
  if (!po) return 'three_way';
  const cat = procurementCategoriesStore.value.find((c) => c.id === po.procurement_category_id);
  if (!cat) return 'three_way';
  if (cat.receipt_mode === 'service_acceptance' || cat.class_code === 'service') return 'two_way';
  if (cat.requires_inspection) return 'four_way';
  return 'three_way';
}

export function resolveActiveMatchingToleranceRule(
  inv: SupplierInvoiceReferenceRecord,
  matchType: MatchType
): MatchingToleranceRuleRecord | null {
  const po = inv.purchase_order_id
    ? purchaseOrdersStore.value.find((p) => p.id === inv.purchase_order_id)
    : null;
  const catId = po?.procurement_category_id ?? null;
  const today = new Date().toISOString().slice(0, 10);

  const candidates = matchingToleranceRulesStore.value
    .filter((r) => {
      if (r.state !== 'active') return false;
      if (r.effective_from && r.effective_from > today) return false;
      if (r.effective_to && r.effective_to < today) return false;
      if (r.supplier_id !== null && r.supplier_id !== inv.supplier_id) return false;
      if (r.procurement_category_id !== null && r.procurement_category_id !== catId) return false;
      return true;
    })
    .sort((a, b) => {
      // Exact match_type first, then specificity (supplier > category > global), then lowest priority
      const typeScoreA = a.match_type_lookup_value_id === matchType ? 0 : 1;
      const typeScoreB = b.match_type_lookup_value_id === matchType ? 0 : 1;
      if (typeScoreA !== typeScoreB) return typeScoreA - typeScoreB;
      const specA = a.supplier_id ? 0 : a.procurement_category_id ? 1 : 2;
      const specB = b.supplier_id ? 0 : b.procurement_category_id ? 1 : 2;
      if (specA !== specB) return specA - specB;
      return a.priority - b.priority;
    });

  return candidates[0] || matchingToleranceRulesStore.value[0] || null;
}

export function formatToleranceRuleLabel(rule: MatchingToleranceRuleRecord | null): string {
  if (!rule) return 'Strict Zero-Variance Default';
  const scope = rule.supplier_name
    ? `Supplier: ${rule.supplier_name}`
    : rule.category_name
      ? `Category: ${rule.category_name}`
      : 'Entity Default';
  return `Rule #${rule.id} (${scope} · ±${rule.price_variance_percent}% / ${formatCurrency(rule.price_variance_amount, 'ETB')})`;
}

export function getPreviouslyInvoicedQuantity(poLineId: number | null, excludeInvoiceId?: number | null): number {
  if (!poLineId) return 0;
  let total = 0;
  for (const inv of supplierInvoicesStore.value) {
    if (inv.id === excludeInvoiceId) continue;
    if (inv.state !== 'active') continue;
    if (['cancelled', 'rejected', 'returned_to_supplier'].includes(inv.status)) continue;
    if (inv.invoice_type === 'credit_note') continue;
    for (const line of inv.lines) {
      if (line.purchase_order_line_id === poLineId) {
        total += Number(line.invoiced_quantity || 0);
      }
    }
  }
  return Number(total.toFixed(4));
}

export function getAcceptedReceiptContextForPoLine(
  poLineId: number | null,
  poId: number | null,
  preferredGrnIds?: number[],
  preferredSrnIds?: number[]
): {
  receivedQty: number;
  acceptedQty: number;
  goodsReceiptLineId: number | null;
  goodsReceiptNumber: string | null;
  serviceAcceptanceLineId: number | null;
  serviceAcceptanceNumber: string | null;
} {
  if (!poLineId && !poId) {
    return {
      receivedQty: 0,
      acceptedQty: 0,
      goodsReceiptLineId: null,
      goodsReceiptNumber: null,
      serviceAcceptanceLineId: null,
      serviceAcceptanceNumber: null
    };
  }

  let receivedQty = 0;
  let acceptedQty = 0;
  let grnLineId: number | null = null;
  let grnNumber: string | null = null;

  const grnScope =
    preferredGrnIds && preferredGrnIds.length > 0
      ? goodsReceiptsStore.value.filter((g) => preferredGrnIds.includes(g.id))
      : goodsReceiptsStore.value;

  for (const grn of grnScope) {
    if (grn.state !== 'active' || ['cancelled', 'rejected'].includes(grn.status)) continue;
    if (poId && grn.purchase_order_id !== poId) continue;
    for (const l of grn.lines) {
      if (poLineId && l.purchase_order_line_id !== poLineId) continue;
      receivedQty += Number(l.received_quantity || 0);
      acceptedQty += Number(l.accepted_quantity || 0);
      if (!grnLineId) {
        grnLineId = l.id;
        grnNumber = grn.receipt_number;
      }
    }
  }

  let srnLineId: number | null = null;
  let srnNumber: string | null = null;
  const srnScope =
    preferredSrnIds && preferredSrnIds.length > 0
      ? serviceAcceptancesStore.value.filter((s) => preferredSrnIds.includes(s.id))
      : serviceAcceptancesStore.value;

  for (const srn of srnScope) {
    if (srn.state !== 'active' || !['approved'].includes(srn.status)) continue;
    if (poId && srn.purchase_order_id !== poId) continue;
    for (const l of srn.lines) {
      if (poLineId && l.purchase_order_line_id && l.purchase_order_line_id !== poLineId) continue;
      receivedQty += Number(l.accepted_quantity || 0);
      acceptedQty += Number(l.accepted_quantity || 0);
      if (!srnLineId) {
        srnLineId = l.id;
        srnNumber = srn.acceptance_number;
      }
    }
  }

  return {
    receivedQty: Number(receivedQty.toFixed(4)),
    acceptedQty: Number(acceptedQty.toFixed(4)),
    goodsReceiptLineId: grnLineId,
    goodsReceiptNumber: grnNumber,
    serviceAcceptanceLineId: srnLineId,
    serviceAcceptanceNumber: srnNumber
  };
}

export function deriveRetentionForInvoice(inv: SupplierInvoiceReferenceRecord): number {
  if (!inv.purchase_order_id) return 0;
  // First check approved ServiceAcceptances linked to this PO
  const srns = serviceAcceptancesStore.value.filter(
    (s) => s.purchase_order_id === inv.purchase_order_id && s.status === 'approved' && s.state === 'active'
  );
  const srnRetention = srns.reduce((sum, s) => sum + Number(s.retention_amount || 0), 0);
  if (srnRetention > 0) return Number(srnRetention.toFixed(2));

  // Otherwise derive from linked ProcurementContract.retention_percent
  if (inv.procurement_contract_id) {
    const contract = procurementContractsStore.value.find((c) => c.id === inv.procurement_contract_id);
    if (contract?.retention_percent && contract.retention_percent > 0) {
      return Number(((inv.subtotal * contract.retention_percent) / 100).toFixed(2));
    }
  }
  return 0;
}

export function writeBackInvoicedToPo(poId: number | null | undefined) {
  if (!poId) return;
  const po = purchaseOrdersStore.value.find((p) => p.id === poId);
  if (!po) return;
  for (const poLine of po.lines) {
    let invoicedQty = 0;
    for (const inv of supplierInvoicesStore.value) {
      if (inv.state !== 'active') continue;
      if (['cancelled', 'rejected', 'returned_to_supplier'].includes(inv.status)) continue;
      if (inv.invoice_type === 'credit_note') continue;
      for (const invLine of inv.lines) {
        if (invLine.purchase_order_line_id === poLine.id) {
          invoicedQty += Number(invLine.matched_quantity || invLine.invoiced_quantity || 0);
        }
      }
    }
    poLine.invoiced_quantity = Number(invoicedQty.toFixed(4));
  }
}

// ─── Priority 1: Accepted GRN & Approved Service Acceptance Invoice Sourcing Helpers ───

export interface BillableReceiptLineSummary {
  source_type: 'goods_receipt' | 'service_acceptance';
  source_id: number;
  source_number: string;
  source_line_id: number;
  purchase_order_id: number;
  purchase_order_line_id: number;
  product_id: number | null;
  description: string;
  measurement_id: number;
  measurement_unit: string;
  unit_price: number;
  tax_rate_id: number;
  tax_rate_percent: number;
  accepted_quantity: number;
  previously_invoiced_quantity: number;
  remaining_billable_quantity: number;
}

export function getPreviouslyInvoicedQtyForPoLine(
  poLineId: number | null | undefined,
  excludeInvoiceId: number | null = null
): number {
  if (!poLineId) return 0;
  let total = 0;
  for (const inv of supplierInvoicesStore.value) {
    if (inv.state !== 'active') continue;
    if (excludeInvoiceId && inv.id === excludeInvoiceId) continue;
    if (['cancelled', 'rejected', 'returned_to_supplier'].includes(inv.status)) continue;
    if (inv.invoice_type === 'credit_note') continue;
    for (const line of inv.lines) {
      if (line.purchase_order_line_id === poLineId) {
        total += Number(line.invoiced_quantity || 0);
      }
    }
  }
  return Number(total.toFixed(4));
}

export function getPreviouslyInvoicedQtyForGrnLine(
  grnId: number,
  grnLineId: number,
  poLineId: number,
  excludeInvoiceId: number | null = null
): number {
  let total = 0;
  for (const inv of supplierInvoicesStore.value) {
    if (inv.state !== 'active') continue;
    if (excludeInvoiceId && inv.id === excludeInvoiceId) continue;
    if (['cancelled', 'rejected', 'returned_to_supplier'].includes(inv.status)) continue;
    if (inv.invoice_type === 'credit_note') continue;

    const invTargetsThisGrn = Boolean(inv.goods_receipt_ids?.includes(grnId));
    const hasAnyGrnTag = (inv.goods_receipt_ids?.length ?? 0) > 0;
    for (const line of inv.lines) {
      if (line.goods_receipt_line_id === grnLineId) {
        total += Number(line.invoiced_quantity || 0);
      } else if (
        !line.goods_receipt_line_id &&
        invTargetsThisGrn &&
        poLineId &&
        line.purchase_order_line_id === poLineId
      ) {
        total += Number(line.invoiced_quantity || 0);
      } else if (
        !line.goods_receipt_line_id &&
        !hasAnyGrnTag &&
        poLineId &&
        line.purchase_order_line_id === poLineId
      ) {
        // Legacy un-tagged GRN invoice fallback: only count if this is the first active accepted GRN for that PO line
        const firstGrnForPoLine = goodsReceiptsStore.value.find(
          (g) =>
            g.state === 'active' &&
            ['accepted', 'partially_accepted', 'posted'].includes(g.status) &&
            g.lines.some((gl) => gl.state === 'active' && gl.purchase_order_line_id === poLineId && gl.accepted_quantity > 0)
        );
        if (firstGrnForPoLine?.id === grnId) {
          total += Number(line.invoiced_quantity || 0);
        }
      }
    }
  }
  return Number(total.toFixed(4));
}

export function getRemainingBillableForGrn(
  grnId: number,
  excludeInvoiceId: number | null = null
) {
  const grn = goodsReceiptsStore.value.find((g) => g.id === grnId && g.state === 'active');
  if (!grn || !['accepted', 'partially_accepted', 'posted'].includes(grn.status)) {
    return null;
  }
  const po = purchaseOrdersStore.value.find((p) => p.id === grn.purchase_order_id);
  const billableLines: BillableReceiptLineSummary[] = [];
  let totalAcceptedQty = 0;
  let totalRemainingQty = 0;

  for (const gl of grn.lines) {
    if (gl.state !== 'active') continue;
    const accepted = Number(gl.accepted_quantity || 0);
    if (accepted <= 0) continue;
    const poLine = po?.lines.find((pl) => pl.id === gl.purchase_order_line_id);
    if (poLine?.is_free_of_charge) continue;

    // Track previously invoiced qty per GoodsReceiptLine so multiple accepted GRNs on the same PO line don't lock each other out
    const prevInvoiced = getPreviouslyInvoicedQtyForGrnLine(
      grn.id,
      gl.id,
      gl.purchase_order_line_id,
      excludeInvoiceId
    );
    const remaining = Number(Math.max(0, accepted - prevInvoiced).toFixed(4));
    totalAcceptedQty += accepted;
    totalRemainingQty += remaining;

    if (remaining > 0) {
      const taxRec =
        (poLine?.tax_rate_id ? getTaxRateById(poLine.tax_rate_id) : undefined) ||
        taxRateCatalogue.find((t) => t.percent === (poLine?.tax_rate_percent ?? 15)) ||
        taxRateCatalogue[0];
      const measRec =
        (gl.measurement_id ? getMeasurementById(gl.measurement_id) : undefined) ||
        (gl.unit ? getMeasurementByCode(gl.unit) : undefined) ||
        (poLine?.measurement_id ? getMeasurementById(poLine.measurement_id) : undefined) ||
        (poLine?.measurement_unit ? getMeasurementByCode(poLine.measurement_unit) : undefined) ||
        measurementCatalogue[0];
      const resolvedUnitPrice = Number(gl.unit_price || poLine?.unit_price || 0);
      billableLines.push({
        source_type: 'goods_receipt',
        source_id: grn.id,
        source_number: grn.receipt_number,
        source_line_id: gl.id,
        purchase_order_id: grn.purchase_order_id,
        purchase_order_line_id: gl.purchase_order_line_id,
        product_id: poLine?.product_id ?? null,
        description: gl.po_line_description || poLine?.description || `Line #${gl.line_number}`,
        measurement_id: measRec?.id ?? 1,
        measurement_unit: (gl.unit || poLine?.measurement_unit || measRec?.code || 'PCS').toUpperCase(),
        unit_price: resolvedUnitPrice,
        tax_rate_id: taxRec?.id ?? 1,
        tax_rate_percent: Number(taxRec?.percent ?? 15),
        accepted_quantity: accepted,
        previously_invoiced_quantity: prevInvoiced,
        remaining_billable_quantity: remaining
      });
    }
  }

  return {
    grn,
    po: po || null,
    totalAcceptedQty: Number(totalAcceptedQty.toFixed(4)),
    totalRemainingQty: Number(totalRemainingQty.toFixed(4)),
    billableLines
  };
}

export function getPreviouslyInvoicedQtyForSrnLine(
  srnId: number,
  srnLineId: number,
  poLineId: number,
  excludeInvoiceId: number | null = null
): number {
  let total = 0;
  for (const inv of supplierInvoicesStore.value) {
    if (inv.state !== 'active') continue;
    if (excludeInvoiceId && inv.id === excludeInvoiceId) continue;
    if (['cancelled', 'rejected', 'returned_to_supplier'].includes(inv.status)) continue;
    if (inv.invoice_type === 'credit_note') continue;

    const invTargetsThisSrn = Boolean(inv.service_acceptance_ids?.includes(srnId));
    for (const line of inv.lines) {
      if (line.service_acceptance_line_id === srnLineId) {
        total += Number(line.invoiced_quantity || 0);
      } else if (
        !line.service_acceptance_line_id &&
        invTargetsThisSrn &&
        poLineId &&
        line.purchase_order_line_id === poLineId
      ) {
        total += Number(line.invoiced_quantity || 0);
      }
    }
  }
  return Number(total.toFixed(4));
}

export function getRemainingBillableForSrn(
  srnId: number,
  excludeInvoiceId: number | null = null
) {
  const srn = serviceAcceptancesStore.value.find((s) => s.id === srnId && s.state === 'active');
  if (!srn || srn.status !== 'approved') {
    return null;
  }
  const po = purchaseOrdersStore.value.find((p) => p.id === srn.purchase_order_id);
  const billableLines: BillableReceiptLineSummary[] = [];
  let totalCertifiedQty = 0;
  let totalRemainingQty = 0;
  let totalRemainingValue = 0;

  for (const sl of srn.lines) {
    if (sl.state !== 'active') continue;
    const rawQty = Number(sl.accepted_quantity || 0);
    const grossLine = Number(sl.accepted_amount || 0);
    const netLine = Math.max(0, grossLine - Number(sl.deduction_amount || 0));
    // Support milestone / percentage-only lines (accepted_quantity null/0 with accepted_amount > 0)
    const certified = rawQty > 0 ? rawQty : netLine > 0 || grossLine > 0 ? 1 : 0;
    if (certified <= 0) continue;

    const poLine = po?.lines.find((pl) => pl.id === sl.purchase_order_line_id);
    if (poLine?.is_free_of_charge) continue;

    // Track previously invoiced qty per ServiceAcceptanceLine so periodic SRNs on the same PO line don't lock each other out
    const prevInvoiced = getPreviouslyInvoicedQtyForSrnLine(
      srn.id,
      sl.id,
      sl.purchase_order_line_id,
      excludeInvoiceId
    );
    const remaining = Number(Math.max(0, certified - prevInvoiced).toFixed(4));
    // SLA penalties are applied at acceptance (procurement-v4.sql), so invoice unit price reflects net certified value
    const unitPrice = Number(
      (netLine > 0
        ? netLine / certified
        : poLine?.unit_price || (grossLine > 0 ? grossLine / certified : 0)
      ).toFixed(2)
    );
    totalCertifiedQty += certified;
    totalRemainingQty += remaining;
    totalRemainingValue += remaining * unitPrice;

    if (remaining > 0) {
      const taxRec =
        (poLine?.tax_rate_id ? getTaxRateById(poLine.tax_rate_id) : undefined) ||
        taxRateCatalogue.find((t) => t.percent === (poLine?.tax_rate_percent ?? 15)) ||
        taxRateCatalogue[0];
      const measRec =
        (poLine?.measurement_id ? getMeasurementById(poLine.measurement_id) : undefined) ||
        (poLine?.measurement_unit ? getMeasurementByCode(poLine.measurement_unit) : undefined) ||
        measurementCatalogue[0];
      billableLines.push({
        source_type: 'service_acceptance',
        source_id: srn.id,
        source_number: srn.acceptance_number,
        source_line_id: sl.id,
        purchase_order_id: srn.purchase_order_id,
        purchase_order_line_id: sl.purchase_order_line_id,
        product_id: poLine?.product_id ?? null,
        description: sl.description || poLine?.description || `Service Line #${sl.line_number}`,
        measurement_id: measRec?.id ?? 1,
        measurement_unit:
          rawQty > 0
            ? poLine?.measurement_unit || sl.unit || measRec?.code || 'SRV'
            : sl.contract_milestone_id
              ? 'MILESTONE'
              : sl.unit || 'SRV',
        unit_price: unitPrice,
        tax_rate_id: taxRec?.id ?? 1,
        tax_rate_percent: Number(taxRec?.percent ?? 15),
        accepted_quantity: certified,
        previously_invoiced_quantity: prevInvoiced,
        remaining_billable_quantity: remaining
      });
    }
  }

  return {
    srn,
    po: po || null,
    totalCertifiedQty: Number(totalCertifiedQty.toFixed(4)),
    totalRemainingQty: Number(totalRemainingQty.toFixed(4)),
    totalRemainingValue: Number(totalRemainingValue.toFixed(2)),
    billableLines
  };
}

export function getBillableGrnOptions(
  poIdFilter: number | null = null,
  excludeInvoiceId: number | null = null
) {
  return goodsReceiptsStore.value
    .filter((g) => {
      if (g.state !== 'active') return false;
      if (!['accepted', 'partially_accepted', 'posted'].includes(g.status)) return false;
      if (poIdFilter && g.purchase_order_id !== poIdFilter) return false;
      return true;
    })
    .map((g) => {
      const rem = getRemainingBillableForGrn(g.id, excludeInvoiceId);
      if (!rem || rem.totalRemainingQty <= 0) return null;
      return {
        value: String(g.id),
        poId: g.purchase_order_id,
        poNumber: g.purchase_order_number,
        supplierName: g.supplier_name,
        remainingQty: rem.totalRemainingQty,
        label: `${g.receipt_number} — ${g.purchase_order_number} · ${g.supplier_name} (${rem.totalRemainingQty} remaining)`
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));
}

export function getBillableSrnOptions(
  poIdFilter: number | null = null,
  excludeInvoiceId: number | null = null
) {
  return serviceAcceptancesStore.value
    .filter((s) => {
      if (s.state !== 'active' || s.status !== 'approved') return false;
      if (poIdFilter && s.purchase_order_id !== poIdFilter) return false;
      return true;
    })
    .map((s) => {
      const rem = getRemainingBillableForSrn(s.id, excludeInvoiceId);
      if (!rem || rem.totalRemainingQty <= 0) return null;
      return {
        value: String(s.id),
        poId: s.purchase_order_id,
        poNumber: s.purchase_order_number,
        supplierName: s.supplier_name,
        remainingQty: rem.totalRemainingQty,
        label: `${s.acceptance_number} — ${s.purchase_order_number} · ${s.supplier_name} (${formatCurrency(rem.totalRemainingValue, rem.po?.currency_code || 'ETB')} remaining)`
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));
}

export function resolveUpstreamReceiptsDefaults(params: {
  grnIds?: number[];
  srnIds?: number[];
  excludeInvoiceId?: number | null;
}) {
  const grnIds = params.grnIds || [];
  const srnIds = params.srnIds || [];
  const excludeId = params.excludeInvoiceId ?? null;

  const grnSummaries = grnIds
    .map((id) => getRemainingBillableForGrn(id, excludeId))
    .filter((x): x is NonNullable<typeof x> => Boolean(x));
  const srnSummaries = srnIds
    .map((id) => getRemainingBillableForSrn(id, excludeId))
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const firstPoId = grnSummaries[0]?.grn.purchase_order_id ?? srnSummaries[0]?.srn.purchase_order_id ?? null;
  if (!firstPoId) return null;

  const poDefaults = resolveUpstreamPoDefaults(firstPoId);
  if (!poDefaults) return null;

  // Consolidate billable lines by purchase_order_line_id across multi-GRN or multi-SRN selections
  const byPoLine = new Map<number, BillableReceiptLineSummary>();
  const allLines = [
    ...grnSummaries.flatMap((g) => g.billableLines),
    ...srnSummaries.flatMap((s) => s.billableLines)
  ];

  for (const item of allLines) {
    if (item.purchase_order_id !== firstPoId) continue;
    const existing = byPoLine.get(item.purchase_order_line_id);
    if (existing) {
      existing.accepted_quantity = Number((existing.accepted_quantity + item.accepted_quantity).toFixed(4));
      existing.previously_invoiced_quantity = Number(
        (existing.previously_invoiced_quantity + item.previously_invoiced_quantity).toFixed(4)
      );
      existing.remaining_billable_quantity = Number(
        (existing.remaining_billable_quantity + item.remaining_billable_quantity).toFixed(4)
      );
      if (!existing.source_number.includes(item.source_number)) {
        existing.source_number = `${existing.source_number}, ${item.source_number}`;
      }
    } else {
      byPoLine.set(item.purchase_order_line_id, { ...item });
    }
  }

  return {
    ...poDefaults,
    grnIds: grnSummaries.map((g) => g.grn.id),
    grnNumbers: grnSummaries.map((g) => g.grn.receipt_number),
    srnIds: srnSummaries.map((s) => s.srn.id),
    srnNumbers: srnSummaries.map((s) => s.srn.acceptance_number),
    receiptBillableLines: Array.from(byPoLine.values()).filter((l) => l.remaining_billable_quantity > 0)
  };
}

// ─── Formatting & QMT Semantic Badge Mappers (procurement-v4.sql) ───

export function formatCurrency(amount: number | null | undefined, currencyCode = 'ETB'): string {
  const num = Number(amount || 0);
  return `${currencyCode} ${num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

export function formatInvoiceTypeLabel(type: SupplierInvoiceType): string {
  return invoiceTypeOptions.find((o) => o.value === type)?.label || type.replace(/_/g, ' ');
}

export function formatInvoiceStatusLabel(status: SupplierInvoiceStatus): string {
  return invoiceStatusOptions.find((o) => o.value === status)?.label || status.replace(/_/g, ' ');
}

export function formatChannelLabel(channel: SubmissionChannel): string {
  return channel === 'supplier_portal' ? 'Supplier Portal' : 'Internal Staff Entry';
}

export function formatMatchTypeLabel(type: MatchType): string {
  switch (type) {
    case 'two_way':
      return '2-Way Match';
    case 'three_way':
      return '3-Way Match';
    case 'four_way':
      return '4-Way Match';
    default:
      return type;
  }
}

export function formatMatchResultLabel(res: MatchResult | MatchLineResult): string {
  const map: Record<string, string> = {
    matched: 'Matched',
    within_tolerance: 'Within Tolerance',
    exception: 'Exception',
    failed: 'Failed',
    price_exception: 'Price Exception',
    quantity_exception: 'Quantity Exception',
    both_exception: 'Price & Qty Exception',
    no_receipt: 'No Receipt',
    no_po_line: 'No PO Line'
  };
  return map[res] || res.replace(/_/g, ' ');
}

export function formatMatchStatusLabel(status: MatchStatus): string {
  return matchStatusOptions.find((o) => o.value === status)?.label || status.replace(/_/g, ' ');
}

export function formatExceptionTypeLabel(type: MatchExceptionType): string {
  return exceptionTypeOptions.find((o) => o.value === type)?.label || type.replace(/_/g, ' ');
}

export function formatExceptionSeverityLabel(sev: MatchExceptionSeverity): string {
  return exceptionSeverityOptions.find((o) => o.value === sev)?.label || sev;
}

export function formatExceptionStatusLabel(status: MatchExceptionStatus): string {
  return exceptionStatusOptions.find((o) => o.value === status)?.label || status.replace(/_/g, ' ');
}

export function formatExceptionResolutionLabel(res?: MatchExceptionResolution | null): string {
  if (!res) return '—';
  return exceptionResolutionOptions.find((o) => o.value === res)?.label || res.replace(/_/g, ' ');
}

export function formatApHandoverStatusLabel(status: ApHandoverStatus): string {
  return apHandoverStatusOptions.find((o) => o.value === status)?.label || status.replace(/_/g, ' ');
}

export function getInvoiceStatusBadgeColor(status: SupplierInvoiceStatus): BadgeColor {
  switch (status) {
    case 'matched':
    case 'approved':
    case 'handed_over':
      return 'success';
    case 'under_matching':
      return 'indigo';
    case 'received':
      return 'blue';
    case 'exception':
    case 'returned_to_supplier':
      return 'warning';
    case 'rejected':
    case 'cancelled':
      return 'error';
    default:
      return 'blue';
  }
}

export function getInvoiceTypeBadgeColor(type: SupplierInvoiceType): BadgeColor {
  switch (type) {
    case 'standard':
      return 'blue';
    case 'credit_note':
      return 'purple';
    case 'debit_note':
      return 'warning';
    case 'advance':
      return 'indigo';
    case 'final':
      return 'success';
    default:
      return 'blue';
  }
}

export function getMatchTypeBadgeColor(type: MatchType): BadgeColor {
  switch (type) {
    case 'two_way':
      return 'blue';
    case 'three_way':
      return 'indigo';
    case 'four_way':
      return 'purple';
    default:
      return 'blue';
  }
}

export function getMatchResultBadgeColor(result: MatchResult | MatchLineResult): BadgeColor {
  switch (result) {
    case 'matched':
      return 'success';
    case 'within_tolerance':
      return 'blue';
    case 'exception':
    case 'price_exception':
    case 'quantity_exception':
    case 'both_exception':
      return 'warning';
    case 'failed':
    case 'no_receipt':
    case 'no_po_line':
      return 'error';
    default:
      return 'warning';
  }
}

export function getMatchStatusBadgeColor(status: MatchStatus): BadgeColor {
  switch (status) {
    case 'completed':
    case 'approved':
      return 'success';
    case 'draft':
      return 'blue';
    case 'rejected':
    case 'cancelled':
      return 'error';
    default:
      return 'blue';
  }
}

export function getExceptionSeverityBadgeColor(sev: MatchExceptionSeverity): BadgeColor {
  switch (sev) {
    case 'blocking':
      return 'error';
    case 'warning':
      return 'warning';
    case 'info':
      return 'blue';
    default:
      return 'blue';
  }
}

export function getExceptionStatusBadgeColor(status: MatchExceptionStatus): BadgeColor {
  switch (status) {
    case 'resolved':
      return 'success';
    case 'waived':
      return 'purple';
    case 'open':
    case 'escalated':
      return 'error';
    case 'under_review':
    case 'pending_approval':
      return 'warning';
    case 'cancelled':
      return 'error';
    default:
      return 'warning';
  }
}

export function getApHandoverStatusBadgeColor(status: ApHandoverStatus): BadgeColor {
  switch (status) {
    case 'paid':
      return 'success';
    case 'posted':
      return 'indigo';
    case 'partially_paid':
      return 'purple';
    case 'accepted':
      return 'primary';
    case 'submitted':
      return 'blue';
    case 'prepared':
      return 'warning';
    case 'rejected':
    case 'cancelled':
      return 'error';
    default:
      return 'blue';
  }
}

// ─── Seed Data Reconciled Strictly to procurement-v4.sql & PRMS01–07 Stores ───

export const supplierInvoicesStore = ref<SupplierInvoiceReferenceRecord[]>([
  {
    id: 7781,
    uuid: 'sir-uuid-7781',
    reference_number: 'SIR-2026-7781',
    supplier_invoice_number: 'INV-7781',
    supplier_invoice_date: '2026-08-04',
    fiscal_invoice_number: 'FS-0084122',
    fiscal_machine_number: 'ERC-99104-A',
    received_at: '2026-08-04T14:20:00',
    due_date: '2026-09-03',
    subtotal: 37513.0,
    discount_total: 0,
    vat_amount: 0,
    excise_amount: 0,
    withholding_amount: 0,
    freight_amount: 0,
    other_charges: 0,
    grand_total: 37513.0,
    exchange_rate: null,
    supplier_tin: '0011223344',
    supplier_vat_number: 'VAT-0044821',
    is_vat_registered_claimed: true,
    notes: 'Delivered against PO-2026-0455. Unit price billed at ETB 32.50 vs PO ETB 32.00; resolved via Credit Note CN-0342.',
    invoice_type: 'standard',
    channel: 'internal',
    source_receipt_type: 'goods_receipt',
    goods_receipt_ids: [9912],
    goods_receipt_numbers: ['GRN-9912'],
    purchase_order_id: 455,
    purchase_order_number: 'PO-2026-0455',
    procurement_contract_id: null,
    procurement_contract_number: null,
    duplicate_of_id: null,
    submitted_by_supplier_user_id: null,
    entity_id: 2,
    supplier_id: 501,
    supplier_name: 'Ethio Telecom',
    currency_id: 1,
    currency_code: 'ETB',
    payment_term_id: 3,
    payment_term_name: 'Net 30 Days',
    withhold_rule_id: null,
    withhold_rule_name: null,
    document_id: 8801,
    document_files: [
      {
        id: 88011,
        document_id: 8801,
        file_name: 'INV-7781-scanned-fiscal-invoice.pdf',
        file_size: 428600,
        mime_type: 'application/pdf',
        uploaded_by: 'Abebe Kebede',
        uploaded_at: '2026-08-04 14:20',
        data_url: null
      }
    ],
    attachment_name: 'INV-7781-scanned-fiscal-invoice.pdf',
    attachment_size: '418.6 KB',
    attachment_mime: 'application/pdf',
    registered_by: 'Abebe Kebede',
    status: 'handed_over',
    state: 'active',
    lines: [
      {
        id: 1,
        uuid: 'sirl-uuid-1',
        line_number: 1,
        description: 'Enriched White Toast Loaf (800g)',
        invoiced_quantity: 1154,
        unit_price: 32.5,
        discount_amount: 0,
        tax_amount: 0,
        line_total: 37513.0,
        matched_quantity: 1104,
        supplier_invoice_reference_id: 7781,
        purchase_order_line_id: 101,
        goods_receipt_line_id: 1,
        product_id: 101,
        measurement_id: 1,
        measurement_unit: 'PCS',
        tax_rate_id: 2,
        tax_rate_percent: 0,
        state: 'active'
      }
    ]
  },
  {
    id: 7782,
    uuid: 'sir-uuid-7782',
    reference_number: 'SIR-2026-7782',
    supplier_invoice_number: 'CN-0342',
    supplier_invoice_date: '2026-08-09',
    fiscal_invoice_number: 'FS-0084390',
    fiscal_machine_number: 'ERC-99104-A',
    received_at: '2026-08-09T10:15:00',
    due_date: '2026-09-08',
    subtotal: 577.0,
    discount_total: 0,
    vat_amount: 0,
    excise_amount: 0,
    withholding_amount: 0,
    freight_amount: 0,
    other_charges: 0,
    grand_total: 577.0,
    exchange_rate: null,
    supplier_tin: '0011223344',
    supplier_vat_number: 'VAT-0044821',
    is_vat_registered_claimed: true,
    notes: 'Supplier credit note settling ETB 0.50/loaf unit price overcharge on INV-7781.',
    invoice_type: 'credit_note',
    channel: 'supplier_portal',
    source_receipt_type: 'adjustment_note',
    original_invoice_id: 7781,
    original_invoice_number: 'INV-7781',
    purchase_order_id: 455,
    purchase_order_number: 'PO-2026-0455',
    procurement_contract_id: null,
    procurement_contract_number: null,
    duplicate_of_id: null,
    submitted_by_supplier_user_id: 412,
    entity_id: 2,
    supplier_id: 501,
    supplier_name: 'Ethio Telecom',
    currency_id: 1,
    currency_code: 'ETB',
    payment_term_id: 3,
    payment_term_name: 'Net 30 Days',
    withhold_rule_id: null,
    withhold_rule_name: null,
    document_id: 8802,
    registered_by: 'Supplier Portal',
    status: 'handed_over',
    state: 'active',
    lines: [
      {
        id: 3,
        uuid: 'sirl-uuid-3',
        line_number: 1,
        description: 'Price adjustment credit on Enriched White Toast Loaf (800g)',
        invoiced_quantity: 1154,
        unit_price: 0.5,
        discount_amount: 0,
        tax_amount: 0,
        line_total: 577.0,
        matched_quantity: 1154,
        supplier_invoice_reference_id: 7782,
        purchase_order_line_id: 101,
        product_id: 101,
        measurement_id: 1,
        measurement_unit: 'PCS',
        tax_rate_id: 2,
        tax_rate_percent: 0,
        state: 'active'
      }
    ]
  },
  {
    id: 7790,
    uuid: 'sir-uuid-7790',
    reference_number: 'SIR-2026-7790',
    supplier_invoice_number: 'INV-7790',
    supplier_invoice_date: '2026-08-13',
    fiscal_invoice_number: 'FS-0091204',
    fiscal_machine_number: 'ERC-77210-B',
    received_at: '2026-08-13T11:30:00',
    due_date: '2026-09-12',
    subtotal: 22050.0,
    discount_total: 0,
    vat_amount: 0,
    excise_amount: 0,
    withholding_amount: 441.0,
    freight_amount: 0,
    other_charges: 0,
    grand_total: 22050.0,
    exchange_rate: null,
    supplier_tin: '0099112233',
    supplier_vat_number: 'VAT-0099112',
    is_vat_registered_claimed: true,
    notes: 'Clean 3-way auto-matched invoice for fresh produce delivery.',
    invoice_type: 'standard',
    channel: 'internal',
    source_receipt_type: 'goods_receipt',
    goods_receipt_ids: [9938],
    goods_receipt_numbers: ['GRN-9938'],
    purchase_order_id: 520,
    purchase_order_number: 'PO-2026-0520',
    procurement_contract_id: null,
    procurement_contract_number: null,
    duplicate_of_id: null,
    submitted_by_supplier_user_id: null,
    entity_id: 2,
    supplier_id: 520,
    supplier_name: 'Awash Fresh Produce Agro-Industry',
    currency_id: 1,
    currency_code: 'ETB',
    payment_term_id: 3,
    payment_term_name: 'Net 30 Days',
    withhold_rule_id: 1,
    withhold_rule_name: 'WHT-2% — Standard Goods & Services (>10,000 ETB)',
    document_id: 8810,
    registered_by: 'Tigist Haile',
    status: 'handed_over',
    state: 'active',
    lines: [
      {
        id: 2,
        uuid: 'sirl-uuid-2',
        line_number: 1,
        description: 'Fresh Vine-Ripened Grade A Salad Tomatoes',
        invoiced_quantity: 490,
        unit_price: 45.0,
        discount_amount: 0,
        tax_amount: 0,
        line_total: 22050.0,
        matched_quantity: 490,
        supplier_invoice_reference_id: 7790,
        purchase_order_line_id: 301,
        goods_receipt_line_id: 99381,
        product_id: 403,
        measurement_id: 3,
        measurement_unit: 'KG',
        tax_rate_id: 2,
        tax_rate_percent: 0,
        state: 'active'
      }
    ]
  },
  {
    id: 7801,
    uuid: 'sir-uuid-7801',
    reference_number: 'SIR-2026-7801',
    supplier_invoice_number: 'INV-2231',
    supplier_invoice_date: '2026-09-02',
    fiscal_invoice_number: 'FS-0104481',
    fiscal_machine_number: 'ERC-55190-C',
    received_at: '2026-09-02T09:10:00',
    due_date: '2026-10-02',
    subtotal: 86000.0,
    discount_total: 0,
    vat_amount: 12900.0,
    excise_amount: 0,
    withholding_amount: 1720.0,
    freight_amount: 0,
    other_charges: 0,
    grand_total: 98900.0,
    exchange_rate: null,
    supplier_tin: '0077889900',
    supplier_vat_number: 'VAT-0077889',
    is_vat_registered_claimed: true,
    notes: 'Monthly kitchen sanitization service certified under SRN-2026-6 (2,000 ETB SLA penalty deducted at acceptance).',
    invoice_type: 'standard',
    channel: 'supplier_portal',
    source_receipt_type: 'service_acceptance',
    service_acceptance_ids: [610],
    service_acceptance_numbers: ['SRN-2026-6'],
    purchase_order_id: 560,
    purchase_order_number: 'PO-2026-0560',
    procurement_contract_id: 901,
    procurement_contract_number: 'CT-2026-013',
    duplicate_of_id: null,
    submitted_by_supplier_user_id: 530,
    entity_id: 2,
    supplier_id: 530,
    supplier_name: 'National Cleaning & Facility Services',
    currency_id: 1,
    currency_code: 'ETB',
    payment_term_id: 3,
    payment_term_name: 'Net 30 Days',
    withhold_rule_id: 1,
    withhold_rule_name: 'WHT-2% — Standard Goods & Services (>10,000 ETB)',
    document_id: 8820,
    registered_by: 'Supplier Portal',
    status: 'handed_over',
    state: 'active',
    lines: [
      {
        id: 4,
        uuid: 'sirl-uuid-4',
        line_number: 1,
        description: 'Comprehensive Kitchen Sanitization & Grease Extraction (August 2026)',
        invoiced_quantity: 1,
        unit_price: 86000.0,
        discount_amount: 0,
        tax_amount: 12900.0,
        line_total: 98900.0,
        matched_quantity: 1,
        supplier_invoice_reference_id: 7801,
        purchase_order_line_id: 401,
        service_acceptance_line_id: 1,
        product_id: 201,
        measurement_id: 6,
        measurement_unit: 'MONTH',
        tax_rate_id: 1,
        tax_rate_percent: 15,
        state: 'active'
      }
    ]
  },
  {
    id: 7815,
    uuid: 'sir-uuid-7815',
    reference_number: 'SIR-2026-7815',
    supplier_invoice_number: 'INV-8840',
    supplier_invoice_date: '2026-10-18',
    fiscal_invoice_number: 'FS-0119022',
    fiscal_machine_number: 'ERC-88201-D',
    received_at: '2026-10-18T15:05:00',
    due_date: '2026-11-17',
    subtotal: 37200.0,
    discount_total: 0,
    vat_amount: 5580.0,
    excise_amount: 0,
    withholding_amount: 744.0,
    freight_amount: 0,
    other_charges: 0,
    grand_total: 42780.0,
    exchange_rate: null,
    supplier_tin: '0055667788',
    supplier_vat_number: 'VAT-0055667',
    is_vat_registered_claimed: true,
    notes: 'Hygiene supplies invoice under exception review (price & quantity variance against GRN).',
    invoice_type: 'standard',
    channel: 'internal',
    purchase_order_id: 561,
    purchase_order_number: 'PO-2026-0561',
    procurement_contract_id: null,
    procurement_contract_number: null,
    duplicate_of_id: null,
    submitted_by_supplier_user_id: null,
    entity_id: 2,
    supplier_id: 535,
    supplier_name: 'Mohamed Chemical & Hygiene Products',
    currency_id: 1,
    currency_code: 'ETB',
    payment_term_id: 3,
    payment_term_name: 'Net 30 Days',
    withhold_rule_id: 1,
    withhold_rule_name: 'WHT-2% — Standard Goods & Services (>10,000 ETB)',
    document_id: 8830,
    registered_by: 'Abebe Kebede',
    status: 'exception',
    state: 'active',
    lines: [
      {
        id: 5,
        uuid: 'sirl-uuid-5',
        line_number: 1,
        description: 'Industrial Floor Sanitizer Concentrated (25L Drum)',
        invoiced_quantity: 240,
        unit_price: 155.0,
        discount_amount: 0,
        tax_amount: 5580.0,
        line_total: 42780.0,
        matched_quantity: 0,
        supplier_invoice_reference_id: 7815,
        purchase_order_line_id: 501,
        product_id: 202,
        measurement_id: 7,
        measurement_unit: 'DRUM',
        tax_rate_id: 1,
        tax_rate_percent: 15,
        state: 'active'
      }
    ]
  },
  {
    id: 7820,
    uuid: 'sir-uuid-7820',
    reference_number: 'SIR-2026-7820',
    supplier_invoice_number: 'INV-9012',
    supplier_invoice_date: '2026-11-26',
    fiscal_invoice_number: 'FS-0124405',
    fiscal_machine_number: 'ERC-99104-A',
    received_at: '2026-11-26T10:00:00',
    due_date: '2026-12-26',
    subtotal: 16000.0,
    discount_total: 0,
    vat_amount: 2400.0,
    excise_amount: 0,
    withholding_amount: 320.0,
    freight_amount: 0,
    other_charges: 0,
    grand_total: 18400.0,
    exchange_rate: null,
    supplier_tin: '0011223344',
    supplier_vat_number: 'VAT-0044821',
    is_vat_registered_claimed: true,
    notes: 'Freshly registered invoice awaiting 3-way matching.',
    invoice_type: 'standard',
    channel: 'internal',
    source_receipt_type: 'goods_receipt',
    goods_receipt_ids: [9970],
    goods_receipt_numbers: ['GRN-9970'],
    purchase_order_id: 468,
    purchase_order_number: 'PO-2026-0468',
    procurement_contract_id: null,
    procurement_contract_number: null,
    duplicate_of_id: null,
    submitted_by_supplier_user_id: null,
    entity_id: 2,
    supplier_id: 501,
    supplier_name: 'Ethio Telecom',
    currency_id: 1,
    currency_code: 'ETB',
    payment_term_id: 3,
    payment_term_name: 'Net 30 Days',
    withhold_rule_id: 1,
    withhold_rule_name: 'WHT-2% — Standard Goods & Services (>10,000 ETB)',
    document_id: 8840,
    registered_by: 'Tigist Haile',
    status: 'received',
    state: 'active',
    lines: [
      {
        id: 6,
        uuid: 'sirl-uuid-6',
        line_number: 1,
        description: 'Enriched White Toast Loaf (800g)',
        invoiced_quantity: 500,
        unit_price: 32.0,
        discount_amount: 0,
        tax_amount: 2400.0,
        line_total: 18400.0,
        matched_quantity: 0,
        supplier_invoice_reference_id: 7820,
        purchase_order_line_id: 4681,
        product_id: 101,
        measurement_id: 1,
        measurement_unit: 'PCS',
        tax_rate_id: 1,
        tax_rate_percent: 15,
        state: 'active'
      }
    ]
  }
]);

export const invoiceMatchesStore = ref<InvoiceMatchRecord[]>([
  {
    id: 1,
    uuid: 'im-uuid-1',
    match_number: 'MT-2026-88',
    matched_at: '2026-08-05T09:40:00',
    is_automatic: false,
    po_amount: 36928.0,
    received_amount: 35328.0,
    invoiced_amount: 37513.0,
    price_variance_amount: 577.0,
    quantity_variance_amount: 1600.0,
    total_variance_amount: 2185.0,
    total_variance_percent: 5.92,
    notes: 'Price and quantity variance resolved via Credit Note CN-0342 and approved for AP handover.',
    match_type: 'three_way',
    result: 'exception',
    supplier_invoice_reference_id: 7781,
    supplier_invoice_number: 'INV-7781',
    reference_number: 'SIR-2026-7781',
    supplier_id: 501,
    supplier_name: 'Ethio Telecom',
    purchase_order_id: 455,
    purchase_order_number: 'PO-2026-0455',
    matching_tolerance_rule_id: 1,
    matching_tolerance_rule_name: 'Rule #1 (Entity Default · ±2% / ETB 500.00)',
    entity_id: 2,
    document_id: 9101,
    matched_by: 'Abebe Kebede',
    status: 'approved',
    state: 'active',
    tolerance_snapshot: {
      rule_id: 1,
      rule_name: 'Rule #1 (Entity Default)',
      match_type: 'three_way',
      price_variance_percent_cap: 2.0,
      price_variance_amount_cap: 500.0,
      quantity_variance_percent_cap: 0.0,
      total_variance_amount_cap: 2000.0,
      auto_match_enabled: true,
      exception_action: 'require_approval'
    },
    lines: [
      {
        id: 1,
        uuid: 'iml-uuid-1',
        ordered_quantity: 60000,
        received_quantity: 11350,
        accepted_quantity: 11350,
        invoiced_quantity: 1154,
        previously_invoiced_quantity: 10246,
        po_unit_price: 32.0,
        invoice_unit_price: 32.5,
        result: 'both_exception',
        invoice_match_id: 1,
        supplier_invoice_reference_line_id: 1,
        purchase_order_line_id: 101,
        goods_receipt_line_id: 1,
        goods_receipt_number: 'GRN-9912',
        service_acceptance_line_id: null,
        service_acceptance_number: null,
        description: 'Enriched White Toast Loaf (800g)',
        unit: 'PCS',
        price_variance: 577.0,
        price_variance_percent: 1.56,
        quantity_variance: 50,
        quantity_variance_percent: 4.53,
        line_variance_amount: 2177.0,
        state: 'active'
      }
    ],
    approvals: [
      {
        step_order: 1,
        step_name: 'Invoice Verification & Exception Resolution',
        approver_name: 'Abebe Kebede',
        approver_role: 'Procurement AP Officer',
        status: 'approved',
        decided_at: '2026-08-09 11:20',
        comment: 'Supplier Credit Note CN-0342 received covering price/quantity variance.'
      },
      {
        step_order: 2,
        step_name: 'Finance Controller Match Sign-Off',
        approver_name: 'Dawit Bekele',
        approver_role: 'Procurement Finance Controller',
        status: 'approved',
        decided_at: '2026-08-10 09:05',
        comment: 'Approved for AP Handover at net accepted value ETB 35,336.00.'
      }
    ]
  },
  {
    id: 2,
    uuid: 'im-uuid-2',
    match_number: 'MT-2026-95',
    matched_at: '2026-08-13T11:32:00',
    is_automatic: true,
    po_amount: 22050.0,
    received_amount: 22050.0,
    invoiced_amount: 22050.0,
    price_variance_amount: 0,
    quantity_variance_amount: 0,
    total_variance_amount: 0,
    total_variance_percent: 0,
    notes: 'Auto-matched cleanly within zero variance under Rule #1.',
    match_type: 'three_way',
    result: 'matched',
    supplier_invoice_reference_id: 7790,
    supplier_invoice_number: 'INV-7790',
    reference_number: 'SIR-2026-7790',
    supplier_id: 520,
    supplier_name: 'Awash Fresh Produce Agro-Industry',
    purchase_order_id: 520,
    purchase_order_number: 'PO-2026-0520',
    matching_tolerance_rule_id: 1,
    matching_tolerance_rule_name: 'Rule #1 (Entity Default · ±2% / ETB 500.00)',
    entity_id: 2,
    document_id: null,
    matched_by: null,
    status: 'completed',
    state: 'active',
    tolerance_snapshot: {
      rule_id: 1,
      rule_name: 'Rule #1 (Entity Default)',
      match_type: 'three_way',
      price_variance_percent_cap: 2.0,
      price_variance_amount_cap: 500.0,
      quantity_variance_percent_cap: 0.0,
      total_variance_amount_cap: 2000.0,
      auto_match_enabled: true,
      exception_action: 'require_approval'
    },
    lines: [
      {
        id: 2,
        uuid: 'iml-uuid-2',
        ordered_quantity: 500,
        received_quantity: 490,
        accepted_quantity: 490,
        invoiced_quantity: 490,
        previously_invoiced_quantity: 0,
        po_unit_price: 45.0,
        invoice_unit_price: 45.0,
        result: 'matched',
        invoice_match_id: 2,
        supplier_invoice_reference_line_id: 2,
        purchase_order_line_id: 301,
        goods_receipt_line_id: 2,
        goods_receipt_number: 'GRN-9940',
        service_acceptance_line_id: null,
        service_acceptance_number: null,
        description: 'Fresh Vine-Ripened Grade A Salad Tomatoes',
        unit: 'KG',
        price_variance: 0,
        price_variance_percent: 0,
        quantity_variance: 0,
        quantity_variance_percent: 0,
        line_variance_amount: 0,
        state: 'active'
      }
    ],
    approvals: [
      {
        step_order: 1,
        step_name: 'Automatic Tolerance Verification',
        approver_name: 'System Matching Engine',
        approver_role: 'Auto-Match Policy (Rule #1)',
        status: 'approved',
        decided_at: '2026-08-13 11:32',
        comment: 'Zero price and quantity variance; automatically cleared.'
      }
    ]
  },
  {
    id: 3,
    uuid: 'im-uuid-3',
    match_number: 'MT-2026-97',
    matched_at: '2026-09-02T09:15:00',
    is_automatic: true,
    po_amount: 88000.0,
    received_amount: 86000.0,
    invoiced_amount: 86000.0,
    price_variance_amount: 0,
    quantity_variance_amount: 0,
    total_variance_amount: 0,
    total_variance_percent: 0,
    notes: '2-Way service match cleared against approved SRN-2026-6.',
    match_type: 'two_way',
    result: 'matched',
    supplier_invoice_reference_id: 7801,
    supplier_invoice_number: 'INV-2231',
    reference_number: 'SIR-2026-7801',
    supplier_id: 530,
    supplier_name: 'National Cleaning & Facility Services',
    purchase_order_id: 560,
    purchase_order_number: 'PO-2026-0560',
    matching_tolerance_rule_id: 2,
    matching_tolerance_rule_name: 'Rule #2 (Services 2-Way)',
    entity_id: 2,
    document_id: null,
    matched_by: null,
    status: 'completed',
    state: 'active',
    tolerance_snapshot: {
      rule_id: 2,
      rule_name: 'Rule #2 (Services 2-Way)',
      match_type: 'two_way',
      price_variance_percent_cap: 0.0,
      price_variance_amount_cap: 0.0,
      quantity_variance_percent_cap: 0.0,
      total_variance_amount_cap: 0.0,
      auto_match_enabled: true,
      exception_action: 'block'
    },
    lines: [
      {
        id: 3,
        uuid: 'iml-uuid-3',
        ordered_quantity: 12,
        received_quantity: 2,
        accepted_quantity: 2,
        invoiced_quantity: 1,
        previously_invoiced_quantity: 1,
        po_unit_price: 88000.0,
        invoice_unit_price: 86000.0,
        result: 'matched',
        invoice_match_id: 3,
        supplier_invoice_reference_line_id: 4,
        purchase_order_line_id: 401,
        goods_receipt_line_id: null,
        goods_receipt_number: null,
        service_acceptance_line_id: 1,
        service_acceptance_number: 'SRN-2026-6',
        description: 'Comprehensive Kitchen Sanitization & Grease Extraction (Monthly)',
        unit: 'MONTH',
        price_variance: -2000.0,
        price_variance_percent: -2.27,
        quantity_variance: 0,
        quantity_variance_percent: 0,
        line_variance_amount: 0,
        state: 'active'
      }
    ],
    approvals: [
      {
        step_order: 1,
        step_name: 'Automatic Service Acceptance Match',
        approver_name: 'System Matching Engine',
        approver_role: 'Auto-Match Policy',
        status: 'approved',
        decided_at: '2026-09-02 09:15',
        comment: 'Matched against SRN-2026-6 net certified service value.'
      }
    ]
  },
  {
    id: 4,
    uuid: 'im-uuid-4',
    match_number: 'MT-2026-104',
    matched_at: '2026-10-18T15:30:00',
    is_automatic: false,
    po_amount: 34800.0,
    received_amount: 31900.0,
    invoiced_amount: 37200.0,
    price_variance_amount: 2400.0,
    quantity_variance_amount: 2900.0,
    total_variance_amount: 5300.0,
    total_variance_percent: 15.23,
    notes: 'Blocking price (+ETB 10/drum) and quantity (+20 drums over accepted) exceptions raised.',
    match_type: 'three_way',
    result: 'exception',
    supplier_invoice_reference_id: 7815,
    supplier_invoice_number: 'INV-8840',
    reference_number: 'SIR-2026-7815',
    supplier_id: 535,
    supplier_name: 'Mohamed Chemical & Hygiene Products',
    purchase_order_id: 561,
    purchase_order_number: 'PO-2026-0561',
    matching_tolerance_rule_id: 1,
    matching_tolerance_rule_name: 'Rule #1 (Entity Default · ±2% / ETB 500.00)',
    entity_id: 2,
    document_id: 9104,
    matched_by: 'Abebe Kebede',
    status: 'draft',
    state: 'active',
    tolerance_snapshot: {
      rule_id: 1,
      rule_name: 'Rule #1 (Entity Default)',
      match_type: 'three_way',
      price_variance_percent_cap: 2.0,
      price_variance_amount_cap: 500.0,
      quantity_variance_percent_cap: 0.0,
      total_variance_amount_cap: 2000.0,
      auto_match_enabled: true,
      exception_action: 'require_approval'
    },
    lines: [
      {
        id: 4,
        uuid: 'iml-uuid-4',
        ordered_quantity: 240,
        received_quantity: 220,
        accepted_quantity: 220,
        invoiced_quantity: 240,
        previously_invoiced_quantity: 0,
        po_unit_price: 145.0,
        invoice_unit_price: 155.0,
        result: 'both_exception',
        invoice_match_id: 4,
        supplier_invoice_reference_line_id: 5,
        purchase_order_line_id: 501,
        goods_receipt_line_id: 4,
        goods_receipt_number: 'GRN-9961',
        service_acceptance_line_id: null,
        service_acceptance_number: null,
        description: 'Industrial Floor Sanitizer Concentrated (25L Drum)',
        unit: 'DRUM',
        price_variance: 2400.0,
        price_variance_percent: 6.9,
        quantity_variance: 20,
        quantity_variance_percent: 9.09,
        line_variance_amount: 5300.0,
        state: 'active'
      }
    ],
    approvals: [
      {
        step_order: 1,
        step_name: 'Exception Resolution & Variance Review',
        approver_name: 'Abebe Kebede',
        approver_role: 'Procurement AP Officer',
        status: 'pending',
        comment: 'Resolve or waive blocking exceptions before submitting for Finance Controller approval.'
      },
      {
        step_order: 2,
        step_name: 'Finance Controller Match Sign-Off',
        approver_name: 'Dawit Bekele',
        approver_role: 'Procurement Finance Controller',
        status: 'pending'
      }
    ]
  }
]);

export const matchExceptionsStore = ref<MatchExceptionRecord[]>([
  {
    id: 1,
    uuid: 'me-uuid-1',
    variance_amount: 577.0,
    variance_percent: 1.56,
    description: 'Unit price billed at ETB 32.50 vs PO ETB 32.00 across 1,154 loaves (+ETB 577.00 exceeds ETB 500.00 cap).',
    resolution_note: 'Settled by Supplier Credit Note CN-0342 for ETB 577.00.',
    raised_at: '2026-08-05T09:40:00',
    resolved_at: '2026-08-09T11:15:00',
    exception_type: 'price_variance',
    severity: 'blocking',
    resolution: 'request_credit_note',
    invoice_match_id: 1,
    invoice_match_line_id: 1,
    purchase_order_amendment_id: null,
    resolved_by: 'Abebe Kebede',
    status: 'resolved',
    state: 'active',
    match_number: 'MT-2026-88',
    supplier_invoice_reference_id: 7781,
    supplier_invoice_number: 'INV-7781',
    line_description: 'Enriched White Toast Loaf (800g)'
  },
  {
    id: 2,
    uuid: 'me-uuid-2',
    variance_amount: 8.0,
    variance_percent: 0.02,
    description: 'Header tax rounding difference of ETB 8.00 on INV-7781.',
    resolution_note: 'Immaterial rounding variance accepted under Rule #1.',
    raised_at: '2026-08-05T09:40:00',
    resolved_at: '2026-08-09T11:18:00',
    exception_type: 'tax_mismatch',
    severity: 'info',
    resolution: 'accept_variance',
    invoice_match_id: 1,
    invoice_match_line_id: null,
    purchase_order_amendment_id: null,
    resolved_by: 'Abebe Kebede',
    status: 'resolved',
    state: 'active',
    match_number: 'MT-2026-88',
    supplier_invoice_reference_id: 7781,
    supplier_invoice_number: 'INV-7781',
    line_description: null
  },
  {
    id: 3,
    uuid: 'me-uuid-3',
    variance_amount: null,
    variance_percent: null,
    description: 'Potential duplicate invoice alert reviewed against same-day bakery deliveries.',
    resolution_note: 'Verified distinct fiscal receipt FS-0084122 and separate delivery note; waived.',
    raised_at: '2026-08-05T09:40:00',
    resolved_at: '2026-08-09T11:19:00',
    exception_type: 'duplicate_invoice',
    severity: 'warning',
    resolution: null,
    invoice_match_id: 1,
    invoice_match_line_id: null,
    purchase_order_amendment_id: null,
    resolved_by: 'Abebe Kebede',
    status: 'waived',
    state: 'active',
    match_number: 'MT-2026-88',
    supplier_invoice_reference_id: 7781,
    supplier_invoice_number: 'INV-7781',
    line_description: null
  },
  {
    id: 4,
    uuid: 'me-uuid-4',
    variance_amount: 1600.0,
    variance_percent: 4.53,
    description: 'Cumulative invoiced quantity (11,400) exceeds accepted quantity (11,350) by 50 loaves (+ETB 1,600.00).',
    resolution_note: 'Adjusted payable release to accepted quantity (1,104 loaves) pending supplier credit note.',
    raised_at: '2026-08-05T09:40:00',
    resolved_at: '2026-08-09T11:20:00',
    exception_type: 'quantity_variance',
    severity: 'blocking',
    resolution: 'request_credit_note',
    invoice_match_id: 1,
    invoice_match_line_id: 1,
    purchase_order_amendment_id: null,
    resolved_by: 'Abebe Kebede',
    status: 'resolved',
    state: 'active',
    match_number: 'MT-2026-88',
    supplier_invoice_reference_id: 7781,
    supplier_invoice_number: 'INV-7781',
    line_description: 'Enriched White Toast Loaf (800g)'
  },
  {
    id: 5,
    uuid: 'me-uuid-5',
    variance_amount: 2400.0,
    variance_percent: 6.9,
    description: 'Invoice unit price ETB 155.00 exceeds PO unit price ETB 145.00 by +6.90% (+ETB 2,400.00 > ETB 500.00 cap).',
    resolution_note: null,
    raised_at: '2026-10-18T15:30:00',
    resolved_at: null,
    exception_type: 'price_variance',
    severity: 'blocking',
    resolution: null,
    invoice_match_id: 4,
    invoice_match_line_id: 4,
    purchase_order_amendment_id: null,
    resolved_by: null,
    status: 'open',
    state: 'active',
    match_number: 'MT-2026-104',
    supplier_invoice_reference_id: 7815,
    supplier_invoice_number: 'INV-8840',
    line_description: 'Industrial Floor Sanitizer Concentrated (25L Drum)'
  },
  {
    id: 6,
    uuid: 'me-uuid-6',
    variance_amount: 2900.0,
    variance_percent: 9.09,
    description: 'Invoiced quantity (240 drums) exceeds GRN-9961 accepted quantity (220 drums) by 20 drums (+ETB 2,900.00).',
    resolution_note: null,
    raised_at: '2026-10-18T15:30:00',
    resolved_at: null,
    exception_type: 'quantity_variance',
    severity: 'blocking',
    resolution: null,
    invoice_match_id: 4,
    invoice_match_line_id: 4,
    purchase_order_amendment_id: null,
    resolved_by: null,
    status: 'open',
    state: 'active',
    match_number: 'MT-2026-104',
    supplier_invoice_reference_id: 7815,
    supplier_invoice_number: 'INV-8840',
    line_description: 'Industrial Floor Sanitizer Concentrated (25L Drum)'
  }
]);

export const apHandoversStore = ref<ApHandoverRecord[]>([
  {
    id: 1,
    uuid: 'aph-uuid-1',
    handover_number: 'APH-2026-71',
    handed_over_at: '2026-08-13T16:10:00',
    payable_amount: 22050.0,
    withholding_amount: 441.0,
    retention_amount: 0,
    due_date: '2026-09-12',
    is_evidence_complete: true,
    posted_at: '2026-08-14T10:12:00',
    paid_at: '2026-09-12T14:40:00',
    rejection_reason: null,
    notes: 'Auto-matched 3-way invoice; complete evidence pack released to Accounting.',
    supplier_invoice_reference_id: 7790,
    invoice_match_id: 2,
    entity_id: 2,
    ap_invoice_id: 91204,
    ap_invoice_match_id: 50120,
    payment_request_id: 70412,
    withholding_tax_transaction_id: 41008,
    supplier_payment_id: 62091,
    document_id: 9501,
    handed_over_by: 'Tigist Haile',
    status: 'paid',
    state: 'active',
    supplier_invoice_number: 'INV-7790',
    reference_number: 'SIR-2026-7790',
    match_number: 'MT-2026-95',
    supplier_id: 520,
    supplier_name: 'Awash Fresh Produce Agro-Industry',
    purchase_order_id: 520,
    purchase_order_number: 'PO-2026-0520',
    currency_code: 'ETB',
    approvals: [
      {
        step_order: 1,
        step_name: 'Procurement Evidence Pack Sign-Off',
        approver_name: 'Tigist Haile',
        approver_role: 'Procurement AP Officer',
        status: 'approved',
        decided_at: '2026-08-13 16:10',
        comment: 'Complete PO + GRN + Invoice + Match pack released to AP.'
      },
      {
        step_order: 2,
        step_name: 'Accounting AP Posting & Settlement (AMS Sync)',
        approver_name: 'Accounting Payable Sync',
        approver_role: 'AMS Read-Back',
        status: 'approved',
        decided_at: '2026-09-12 14:40',
        comment: 'Posted as AP-91204 and settled via Payment #62091.'
      }
    ]
  },
  {
    id: 2,
    uuid: 'aph-uuid-2',
    handover_number: 'APH-2026-72',
    handed_over_at: '2026-08-14T11:05:00',
    payable_amount: 35336.0,
    withholding_amount: 0,
    retention_amount: 0,
    due_date: '2026-09-03',
    is_evidence_complete: true,
    posted_at: '2026-08-15T09:20:00',
    paid_at: null,
    rejection_reason: null,
    notes: 'Released after Credit Note CN-0342 resolved MT-2026-88 exceptions.',
    supplier_invoice_reference_id: 7781,
    invoice_match_id: 1,
    entity_id: 2,
    ap_invoice_id: 91217,
    ap_invoice_match_id: 50135,
    payment_request_id: 70428,
    withholding_tax_transaction_id: null,
    supplier_payment_id: null,
    document_id: 9502,
    handed_over_by: 'Abebe Kebede',
    status: 'posted',
    state: 'active',
    supplier_invoice_number: 'INV-7781',
    reference_number: 'SIR-2026-7781',
    match_number: 'MT-2026-88',
    supplier_id: 501,
    supplier_name: 'Ethio Telecom',
    purchase_order_id: 455,
    purchase_order_number: 'PO-2026-0455',
    currency_code: 'ETB',
    approvals: [
      {
        step_order: 1,
        step_name: 'Procurement Evidence Pack Sign-Off',
        approver_name: 'Abebe Kebede',
        approver_role: 'Procurement AP Officer',
        status: 'approved',
        decided_at: '2026-08-14 11:05',
        comment: 'All 4 match exceptions cleared; released to Accounting.'
      },
      {
        step_order: 2,
        step_name: 'Accounting AP Posting (AMS Sync)',
        approver_name: 'Accounting Payable Sync',
        approver_role: 'AMS Read-Back',
        status: 'approved',
        decided_at: '2026-08-15 09:20',
        comment: 'Posted as AP-91217; awaiting payment run.'
      }
    ]
  },
  {
    id: 3,
    uuid: 'aph-uuid-3',
    handover_number: 'APH-2026-80',
    handed_over_at: '2026-09-03T08:50:00',
    payable_amount: 98900.0,
    withholding_amount: 1720.0,
    retention_amount: 4300.0,
    due_date: '2026-10-02',
    is_evidence_complete: true,
    posted_at: '2026-09-04T15:10:00',
    paid_at: null,
    rejection_reason: null,
    notes: '2-Way service invoice with 5% contract retention under CT-2026-013.',
    supplier_invoice_reference_id: 7801,
    invoice_match_id: 3,
    entity_id: 2,
    ap_invoice_id: 91260,
    ap_invoice_match_id: 50188,
    payment_request_id: 70495,
    withholding_tax_transaction_id: 41054,
    supplier_payment_id: null,
    document_id: 9503,
    handed_over_by: 'Tigist Haile',
    status: 'posted',
    state: 'active',
    supplier_invoice_number: 'INV-2231',
    reference_number: 'SIR-2026-7801',
    match_number: 'MT-2026-97',
    supplier_id: 530,
    supplier_name: 'National Cleaning & Facility Services',
    purchase_order_id: 560,
    purchase_order_number: 'PO-2026-0560',
    currency_code: 'ETB',
    approvals: [
      {
        step_order: 1,
        step_name: 'Procurement Evidence Pack Sign-Off',
        approver_name: 'Tigist Haile',
        approver_role: 'Procurement AP Officer',
        status: 'approved',
        decided_at: '2026-09-03 08:50',
        comment: 'SRN-2026-6 attached; SLA deduction reconciled per CT-2026-013.'
      },
      {
        step_order: 2,
        step_name: 'Accounting AP Posting (AMS Sync)',
        approver_name: 'Accounting Payable Sync',
        approver_role: 'AMS Read-Back',
        status: 'approved',
        decided_at: '2026-09-04 15:10',
        comment: 'Posted as AP-91260 with WHT receipt #41054.'
      }
    ]
  }
]);

// ─── Evidence Packet Assembler (Dynamic from Live Stores) ───

export function assembleEvidenceSnapshot(
  inv: SupplierInvoiceReferenceRecord,
  match: InvoiceMatchRecord
): EvidencePacketSnapshot {
  const receiptMap = new Map<string, EvidenceDocumentRef>();
  const srnMap = new Map<string, EvidenceDocumentRef>();
  const inspectionMap = new Map<string, EvidenceDocumentRef>();

  const scopedGrnIds = new Set<number>(inv.goods_receipt_ids ?? []);
  const scopedSrnIds = new Set<number>(inv.service_acceptance_ids ?? []);
  const lineGrnNumbers = new Set<string>();
  const lineSrnNumbers = new Set<string>();

  for (const l of match.lines) {
    if (l.goods_receipt_number) lineGrnNumbers.add(l.goods_receipt_number);
    if (l.service_acceptance_number) lineSrnNumbers.add(l.service_acceptance_number);
  }

  const activeGrns = goodsReceiptsStore.value.filter(
    (g) => g.state === 'active' && !['cancelled', 'rejected'].includes(g.status)
  );
  const activeSrns = serviceAcceptancesStore.value.filter(
    (s) => s.state === 'active' && s.status === 'approved'
  );

  // Scope GRNs strictly to invoice/match references when present; fall back to PO-wide GRNs only if unreferenced.
  const hasExplicitGrnScope = scopedGrnIds.size > 0 || lineGrnNumbers.size > 0;
  const matchedGrns = hasExplicitGrnScope
    ? activeGrns.filter((g) => scopedGrnIds.has(g.id) || lineGrnNumbers.has(g.receipt_number))
    : inv.purchase_order_id && match.match_type !== 'two_way'
      ? activeGrns.filter((g) => g.purchase_order_id === inv.purchase_order_id)
      : [];

  for (const g of matchedGrns) {
    receiptMap.set(g.receipt_number, { id: g.id, number: g.receipt_number });
    const insps = goodsInspectionsStore.value.filter(
      (i) => i.goods_receipt_id === g.id && i.status === 'approved' && i.state === 'active'
    );
    for (const insp of insps) {
      inspectionMap.set(insp.inspection_number, { id: insp.id, number: insp.inspection_number });
    }
  }
  // Preserve any line-referenced GRN number even if not found in store
  for (const num of lineGrnNumbers) {
    if (!receiptMap.has(num)) {
      const found = goodsReceiptsStore.value.find((g) => g.receipt_number === num);
      receiptMap.set(num, { id: found?.id ?? 0, number: num });
    }
  }

  // Scope SRNs strictly to invoice/match references when present; fall back to PO-wide SRNs only for 2-way or unreferenced service POs.
  const hasExplicitSrnScope = scopedSrnIds.size > 0 || lineSrnNumbers.size > 0;
  const matchedSrns = hasExplicitSrnScope
    ? activeSrns.filter((s) => scopedSrnIds.has(s.id) || lineSrnNumbers.has(s.acceptance_number))
    : inv.purchase_order_id && (match.match_type === 'two_way' || matchedGrns.length === 0)
      ? activeSrns.filter((s) => s.purchase_order_id === inv.purchase_order_id)
      : [];

  for (const s of matchedSrns) {
    srnMap.set(s.acceptance_number, { id: s.id, number: s.acceptance_number });
  }
  for (const num of lineSrnNumbers) {
    if (!srnMap.has(num)) {
      const found = serviceAcceptancesStore.value.find((s) => s.acceptance_number === num);
      srnMap.set(num, { id: found?.id ?? 0, number: num });
    }
  }

  const exceptions = matchExceptionsStore.value
    .filter((ex) => ex.invoice_match_id === match.id && ex.state === 'active')
    .map((ex) => ({
      id: ex.id,
      type: ex.exception_type,
      severity: ex.severity,
      resolution: ex.resolution ?? null,
      status: ex.status,
      note: ex.resolution_note ?? null
    }));

  const receipts = Array.from(receiptMap.values());
  const inspections = Array.from(inspectionMap.values());
  const serviceAcceptances = Array.from(srnMap.values());

  return {
    po_number: inv.purchase_order_number || null,
    receipt_numbers: receipts.map((r) => r.number),
    receipts,
    inspection_numbers: inspections.map((i) => i.number),
    inspections,
    service_acceptance_numbers: serviceAcceptances.map((s) => s.number),
    service_acceptances: serviceAcceptances,
    invoice_number: inv.supplier_invoice_number,
    fiscal_invoice_number: inv.fiscal_invoice_number || null,
    match_number: match.match_number,
    match_type: match.match_type,
    document_id: inv.document_id ?? match.document_id ?? null,
    resolved_exceptions: exceptions
  };
}

export function evaluateEvidenceCompleteness(
  inv: SupplierInvoiceReferenceRecord,
  match: InvoiceMatchRecord
): boolean {
  const snap = assembleEvidenceSnapshot(inv, match);
  const hasPo = Boolean(inv.purchase_order_id);
  const hasReceiptOrSrn =
    match.match_type === 'two_way'
      ? snap.service_acceptance_numbers.length > 0 || hasPo
      : snap.receipt_numbers.length > 0;
  const hasQcIfRequired = match.match_type !== 'four_way' || snap.inspection_numbers.length > 0;
  const hasInvoiceDoc = Boolean(inv.document_id && inv.supplier_tin);
  const noOpenBlocking = !hasUnresolvedBlockingExceptions(match.id);
  return hasPo && hasReceiptOrSrn && hasQcIfRequired && hasInvoiceDoc && noOpenBlocking;
}

// ─── Blocking Exception Helpers ───

const OPEN_BLOCKING_ACTION_STATUSES: MatchExceptionStatus[] = [
  'open',
  'under_review',
  'escalated'
];

const UNRESOLVED_BLOCKING_STATUSES: MatchExceptionStatus[] = [
  'open',
  'under_review',
  'pending_approval',
  'escalated'
];

export function getMatchExceptionsForMatch(matchId: number): MatchExceptionRecord[] {
  return matchExceptionsStore.value.filter((ex) => ex.invoice_match_id === matchId && ex.state === 'active');
}

export function hasUnresolvedBlockingExceptions(matchId: number): boolean {
  return matchExceptionsStore.value.some(
    (ex) =>
      ex.invoice_match_id === matchId &&
      ex.state === 'active' &&
      ex.severity === 'blocking' &&
      UNRESOLVED_BLOCKING_STATUSES.includes(ex.status)
  );
}

export function getUnresolvedBlockingCount(matchId: number): number {
  return matchExceptionsStore.value.filter(
    (ex) =>
      ex.invoice_match_id === matchId &&
      ex.state === 'active' &&
      ex.severity === 'blocking' &&
      UNRESOLVED_BLOCKING_STATUSES.includes(ex.status)
  ).length;
}

export function getOpenBlockingCount(matchId: number): number {
  return matchExceptionsStore.value.filter(
    (ex) =>
      ex.invoice_match_id === matchId &&
      ex.state === 'active' &&
      ex.severity === 'blocking' &&
      OPEN_BLOCKING_ACTION_STATUSES.includes(ex.status)
  ).length;
}

export function getPendingApprovalBlockingCount(matchId: number): number {
  return matchExceptionsStore.value.filter(
    (ex) =>
      ex.invoice_match_id === matchId &&
      ex.state === 'active' &&
      ex.severity === 'blocking' &&
      ex.status === 'pending_approval'
  ).length;
}

// ─── Core v4 Invoice Matching Engine ───

export function executeInvoiceMatchEngine(params: {
  invoiceId: number;
  matchTypeOverride?: MatchType | null;
  matchedBy?: string;
  notes?: string;
}): { match: InvoiceMatchRecord; exceptions: MatchExceptionRecord[] } | { error: string } {
  const inv = supplierInvoicesStore.value.find((i) => i.id === params.invoiceId);
  if (!inv) return { error: 'Supplier invoice not found.' };
  if (['cancelled', 'rejected', 'handed_over', 'returned_to_supplier'].includes(inv.status)) {
    return { error: `Cannot run matching on an invoice in "${formatInvoiceStatusLabel(inv.status)}" status.` };
  }

  const po = inv.purchase_order_id
    ? purchaseOrdersStore.value.find((p) => p.id === inv.purchase_order_id) || null
    : null;
  const matchType: MatchType = params.matchTypeOverride || deriveMatchTypeForInvoice(inv);
  const rule = resolveActiveMatchingToleranceRule(inv, matchType);

  const pricePctCap = rule ? rule.price_variance_percent : 0;
  const priceAmtCap = rule ? rule.price_variance_amount : 0;
  const qtyPctCap = rule ? rule.quantity_variance_percent : 0;
  const totalAmtCap = rule ? rule.total_variance_amount : 0;
  const autoMatchEnabled = rule ? rule.auto_match_enabled : false;

  const nextMatchId = invoiceMatchesStore.value.reduce((m, r) => Math.max(m, r.id), 0) + 1;
  const matchNumber = `MT-2026-${String(100 + nextMatchId).padStart(3, '0')}`;
  const nowIso = new Date().toISOString().slice(0, 19);

  // Mark any prior active match runs for this invoice as cancelled AND cancel their open exceptions
  const supersededMatchIds = new Set<number>();
  for (const prev of invoiceMatchesStore.value) {
    if (prev.supplier_invoice_reference_id === inv.id && prev.status !== 'cancelled') {
      prev.superseded_by_match_id = nextMatchId;
      prev.status = 'cancelled';
      supersededMatchIds.add(prev.id);
    }
  }
  if (supersededMatchIds.size > 0) {
    for (const ex of matchExceptionsStore.value) {
      if (
        supersededMatchIds.has(ex.invoice_match_id) &&
        !['resolved', 'waived', 'cancelled'].includes(ex.status)
      ) {
        ex.status = 'cancelled';
      }
    }
  }

  const newLines: InvoiceMatchLineRecord[] = [];
  const newExceptions: MatchExceptionRecord[] = [];
  let nextLineId =
    invoiceMatchesStore.value.flatMap((m) => m.lines).reduce((max, l) => Math.max(max, l.id), 0) + 1;
  let nextExId = matchExceptionsStore.value.reduce((max, e) => Math.max(max, e.id), 0) + 1;

  const pushEx = (ex: Omit<MatchExceptionRecord, 'id' | 'uuid' | 'raised_at' | 'resolved_at' | 'resolution' | 'resolved_by' | 'purchase_order_amendment_id' | 'resolution_note' | 'state' | 'match_number' | 'supplier_invoice_reference_id' | 'supplier_invoice_number'>) => {
    const rec: MatchExceptionRecord = {
      id: nextExId++,
      uuid: `me-uuid-${nextExId}`,
      raised_at: nowIso,
      resolved_at: null,
      resolution: null,
      resolved_by: null,
      purchase_order_amendment_id: null,
      resolution_note: null,
      state: 'active',
      match_number: matchNumber,
      supplier_invoice_reference_id: inv.id,
      supplier_invoice_number: inv.supplier_invoice_number,
      ...ex
    };
    newExceptions.push(rec);
  };

  // Header-level checks
  if (!po) {
    pushEx({
      exception_type: 'no_po',
      severity: 'blocking',
      status: 'open',
      invoice_match_id: nextMatchId,
      invoice_match_line_id: null,
      variance_amount: inv.grand_total,
      variance_percent: 100,
      description: 'Non-PO invoice has no linked Purchase Order. Requires policy exception approval or return.',
      line_description: null
    });
  } else {
    if (po.supplier_id !== inv.supplier_id) {
      pushEx({
        exception_type: 'supplier_mismatch',
        severity: 'blocking',
        status: 'open',
        invoice_match_id: nextMatchId,
        invoice_match_line_id: null,
        variance_amount: null,
        variance_percent: null,
        description: `Invoice supplier (${inv.supplier_name}) differs from PO supplier (${po.supplier_name}).`,
        line_description: null
      });
    }
    if (po.currency_code !== inv.currency_code) {
      pushEx({
        exception_type: 'currency_mismatch',
        severity: 'blocking',
        status: 'open',
        invoice_match_id: nextMatchId,
        invoice_match_line_id: null,
        variance_amount: null,
        variance_percent: null,
        description: `Invoice currency (${inv.currency_code}) does not match PO currency (${po.currency_code}).`,
        line_description: null
      });
    }
    if (po.status === 'cancelled') {
      pushEx({
        exception_type: 'expired_po',
        severity: 'blocking',
        status: 'open',
        invoice_match_id: nextMatchId,
        invoice_match_line_id: null,
        variance_amount: inv.grand_total,
        variance_percent: null,
        description: `Linked Purchase Order ${po.order_number} is cancelled and cannot accept supplier invoices.`,
        line_description: null
      });
    } else if (po.status === 'closed') {
      pushEx({
        exception_type: 'expired_po',
        severity: 'warning',
        status: 'open',
        invoice_match_id: nextMatchId,
        invoice_match_line_id: null,
        variance_amount: null,
        variance_percent: null,
        description: `Linked Purchase Order ${po.order_number} is already closed; verify late-arriving invoice eligibility.`,
        line_description: null
      });
    }
  }

  if (inv.duplicate_of_id) {
    pushEx({
      exception_type: 'duplicate_invoice',
      severity: 'warning',
      status: 'open',
      invoice_match_id: nextMatchId,
      invoice_match_line_id: null,
      variance_amount: inv.grand_total,
      variance_percent: null,
      description: `Suspected duplicate of ${inv.duplicate_of_number || `Invoice #${inv.duplicate_of_id}`} (same supplier, date, and amount).`,
      line_description: null
    });
  }

  const supMaster = getSupplierMasterRecord(inv.supplier_id);
  if (supMaster?.tin && inv.supplier_tin && supMaster.tin !== inv.supplier_tin) {
    pushEx({
      exception_type: 'tax_mismatch',
      severity: 'warning',
      status: 'open',
      invoice_match_id: nextMatchId,
      invoice_match_line_id: null,
      variance_amount: null,
      variance_percent: null,
      description: `Printed TIN (${inv.supplier_tin}) differs from master supplier TIN (${supMaster.tin}).`,
      line_description: null
    });
  }
  if (inv.is_vat_registered_claimed && supMaster && !supMaster.is_vat_registered) {
    pushEx({
      exception_type: 'tax_mismatch',
      severity: 'blocking',
      status: 'open',
      invoice_match_id: nextMatchId,
      invoice_match_line_id: null,
      variance_amount: inv.vat_amount,
      variance_percent: null,
      description: 'Invoice claims VAT registration, but supplier master record is not VAT-registered.',
      line_description: null
    });
  }

  let poAmountTotal = 0;
  let receivedAmountTotal = 0;
  let invoicedAmountTotal = 0;
  let priceVarTotal = 0;
  let qtyVarTotal = 0;
  let anyWithinTolerance = false;
  let anyLineException = false;
  let anyLineFailed = false;

  const fxRateToEtb = inv.currency_code !== 'ETB' && inv.exchange_rate && Number(inv.exchange_rate) > 0
    ? Number(inv.exchange_rate)
    : 1;

  for (const invLine of inv.lines) {
    const poLine = po?.lines.find((l) => l.id === invLine.purchase_order_line_id) || null;
    // Skip free-of-charge PO lines per procurement-v4.sql
    if (poLine?.is_free_of_charge) continue;

    const lineId = nextLineId++;
    const orderedQty = poLine ? Number(poLine.ordered_quantity) : 0;
    const poUnitPrice = poLine ? Number(poLine.unit_price) : 0;
    const invQty = Number(invLine.invoiced_quantity || 0);
    const invPrice = Number(invLine.unit_price || 0);
    const prevInvoiced = getPreviouslyInvoicedQuantity(invLine.purchase_order_line_id, inv.id);

    const receiptCtx = getAcceptedReceiptContextForPoLine(
      invLine.purchase_order_line_id,
      inv.purchase_order_id,
      inv.goods_receipt_ids,
      inv.service_acceptance_ids
    );
    const receivedQty = receiptCtx.receivedQty;
    const acceptedQty = matchType === 'two_way' && receiptCtx.acceptedQty === 0 && poLine
      ? orderedQty
      : receiptCtx.acceptedQty;

    const linePoAmount = invQty * poUnitPrice;
    const billableBasisQty = Math.max(0, acceptedQty - prevInvoiced);
    const lineReceivedAmount = Math.min(invQty, billableBasisQty) * poUnitPrice;
    const lineInvoicedAmount = invQty * invPrice;

    poAmountTotal += linePoAmount;
    receivedAmountTotal += lineReceivedAmount;
    invoicedAmountTotal += lineInvoicedAmount;

    const priceVarAmt = Number(((invPrice - poUnitPrice) * invQty).toFixed(2));
    const priceVarPct = poUnitPrice > 0 ? Number((((invPrice - poUnitPrice) / poUnitPrice) * 100).toFixed(2)) : 0;
    const cumulativeInvoiced = prevInvoiced + invQty;
    const qtyDiff = Number((cumulativeInvoiced - acceptedQty).toFixed(4));
    const qtyVarAmt = Number((Math.max(0, qtyDiff) * poUnitPrice).toFixed(2));
    const qtyVarPct = acceptedQty > 0 ? Number(((Math.max(0, qtyDiff) / acceptedQty) * 100).toFixed(2)) : (invQty > 0 ? 100 : 0);

    priceVarTotal += priceVarAmt;
    qtyVarTotal += qtyVarAmt;

    // Lower of % cap vs absolute amount cap (converted from ETB to invoice currency) governs (procurement-v4.sql)
    const allowedPricePctAmt = Math.abs(linePoAmount) * (pricePctCap / 100);
    const priceAmtCapInInvCurrency = priceAmtCap > 0 ? priceAmtCap / fxRateToEtb : 0;
    const effectivePriceCapAmt =
      priceAmtCapInInvCurrency > 0 ? Math.min(allowedPricePctAmt, priceAmtCapInInvCurrency) : allowedPricePctAmt;
    const priceExceeded = Math.abs(priceVarAmt) > effectivePriceCapAmt + 0.001;
    const qtyExceeded = qtyDiff > 0 && qtyVarPct > qtyPctCap + 0.001;
    const overOrdered = poLine ? cumulativeInvoiced > orderedQty + 0.0001 : false;

    if (
      poLine &&
      invLine.measurement_unit &&
      poLine.measurement_unit &&
      invLine.measurement_unit.trim().toLowerCase() !== poLine.measurement_unit.trim().toLowerCase()
    ) {
      pushEx({
        exception_type: 'unit_mismatch',
        severity: 'warning',
        status: 'open',
        invoice_match_id: nextMatchId,
        invoice_match_line_id: lineId,
        variance_amount: null,
        variance_percent: null,
        description: `Invoice line billed in "${invLine.measurement_unit}" while PO line #${poLine.line_number} uses "${poLine.measurement_unit}".`,
        line_description: invLine.description
      });
    }

    let lineResult: MatchLineResult = 'matched';
    if (!poLine) {
      lineResult = 'no_po_line';
      anyLineFailed = true;
      pushEx({
        exception_type: 'no_po',
        severity: 'blocking',
        status: 'open',
        invoice_match_id: nextMatchId,
        invoice_match_line_id: lineId,
        variance_amount: lineInvoicedAmount,
        variance_percent: 100,
        description: `Line #${invLine.line_number} (${invLine.description}) is not linked to any PO line.`,
        line_description: invLine.description
      });
    } else if (matchType !== 'two_way' && acceptedQty <= 0) {
      lineResult = 'no_receipt';
      anyLineFailed = true;
      pushEx({
        exception_type: 'no_receipt',
        severity: 'blocking',
        status: 'open',
        invoice_match_id: nextMatchId,
        invoice_match_line_id: lineId,
        variance_amount: lineInvoicedAmount,
        variance_percent: 100,
        description: `No accepted Goods Receipt found for "${invLine.description}" (PO line #${poLine.line_number}).`,
        line_description: invLine.description
      });
    } else if (priceExceeded && qtyExceeded) {
      lineResult = 'both_exception';
      anyLineException = true;
    } else if (priceExceeded) {
      lineResult = 'price_exception';
      anyLineException = true;
    } else if (qtyExceeded) {
      lineResult = 'quantity_exception';
      anyLineException = true;
    } else if (Math.abs(priceVarAmt) > 0.001 || qtyDiff > 0) {
      lineResult = 'within_tolerance';
      anyWithinTolerance = true;
    }

    if (poLine && priceExceeded) {
      pushEx({
        exception_type: 'price_variance',
        severity: 'blocking',
        status: 'open',
        invoice_match_id: nextMatchId,
        invoice_match_line_id: lineId,
        variance_amount: priceVarAmt,
        variance_percent: priceVarPct,
        description: `Unit price ${inv.currency_code} ${invPrice.toFixed(2)} vs PO ${inv.currency_code} ${poUnitPrice.toFixed(2)} (${priceVarPct > 0 ? '+' : ''}${priceVarPct}%, ${formatCurrency(priceVarAmt, inv.currency_code)} exceeds cap ${formatCurrency(effectivePriceCapAmt, inv.currency_code)}).`,
        line_description: invLine.description
      });
    }

    if (poLine && qtyExceeded && acceptedQty > 0) {
      pushEx({
        exception_type: overOrdered ? 'over_invoiced' : 'quantity_variance',
        severity: 'blocking',
        status: 'open',
        invoice_match_id: nextMatchId,
        invoice_match_line_id: lineId,
        variance_amount: qtyVarAmt,
        variance_percent: qtyVarPct,
        description: `Cumulative invoiced (${cumulativeInvoiced} ${invLine.measurement_unit}) exceeds accepted quantity (${acceptedQty} ${invLine.measurement_unit}) by ${qtyDiff} (+${formatCurrency(qtyVarAmt, inv.currency_code)}).`,
        line_description: invLine.description
      });
    }

    newLines.push({
      id: lineId,
      uuid: `iml-uuid-${lineId}`,
      ordered_quantity: orderedQty,
      received_quantity: receivedQty,
      accepted_quantity: acceptedQty,
      invoiced_quantity: invQty,
      previously_invoiced_quantity: prevInvoiced,
      po_unit_price: poUnitPrice,
      invoice_unit_price: invPrice,
      result: lineResult,
      invoice_match_id: nextMatchId,
      supplier_invoice_reference_line_id: invLine.id,
      purchase_order_line_id: invLine.purchase_order_line_id,
      goods_receipt_line_id: receiptCtx.goodsReceiptLineId,
      goods_receipt_number: receiptCtx.goodsReceiptNumber,
      service_acceptance_line_id: receiptCtx.serviceAcceptanceLineId,
      service_acceptance_number: receiptCtx.serviceAcceptanceNumber,
      description: invLine.description,
      unit: invLine.measurement_unit,
      price_variance: priceVarAmt,
      price_variance_percent: priceVarPct,
      quantity_variance: Math.max(0, qtyDiff),
      quantity_variance_percent: qtyVarPct,
      line_variance_amount: Number((priceVarAmt + qtyVarAmt).toFixed(2)),
      state: 'active'
    });
  }

  const totalVarAmt = Number((priceVarTotal + qtyVarTotal).toFixed(2));
  const totalVarPct = poAmountTotal > 0 ? Number(((totalVarAmt / poAmountTotal) * 100).toFixed(2)) : 0;

  const totalAmtCapInInvCurrency = totalAmtCap > 0 ? totalAmtCap / fxRateToEtb : 0;
  if (Math.abs(totalVarAmt) > totalAmtCapInInvCurrency + 0.001 && !newExceptions.some((e) => e.severity === 'blocking')) {
    anyLineException = true;
    pushEx({
      exception_type: 'price_variance',
      severity: 'blocking',
      status: 'open',
      invoice_match_id: nextMatchId,
      invoice_match_line_id: null,
      variance_amount: totalVarAmt,
      variance_percent: totalVarPct,
      description: `Total invoice variance ${formatCurrency(totalVarAmt, inv.currency_code)} exceeds rule cap ${formatCurrency(totalAmtCapInInvCurrency, inv.currency_code)}.`,
      line_description: null
    });
  }

  const hasBlocking = newExceptions.some((e) => e.severity === 'blocking');
  const matchResult: MatchResult = anyLineFailed
    ? 'failed'
    : hasBlocking || anyLineException
      ? 'exception'
      : anyWithinTolerance
        ? 'within_tolerance'
        : 'matched';

  const isAutomatic = autoMatchEnabled && !hasBlocking && (matchResult === 'matched' || matchResult === 'within_tolerance');
  const matchStatus: MatchStatus = isAutomatic
    ? 'completed'
    : hasBlocking
      ? 'draft'
      : 'completed';

  const matchRecord: InvoiceMatchRecord = {
    id: nextMatchId,
    uuid: `im-uuid-${nextMatchId}`,
    match_number: matchNumber,
    matched_at: nowIso,
    is_automatic: isAutomatic,
    po_amount: Number(poAmountTotal.toFixed(2)),
    received_amount: Number(receivedAmountTotal.toFixed(2)),
    invoiced_amount: Number(invoicedAmountTotal.toFixed(2)),
    price_variance_amount: Number(priceVarTotal.toFixed(2)),
    quantity_variance_amount: Number(qtyVarTotal.toFixed(2)),
    total_variance_amount: totalVarAmt,
    total_variance_percent: totalVarPct,
    notes: params.notes || (isAutomatic ? 'Automatically cleared within tolerance band.' : 'Requires exception review.'),
    match_type: matchType,
    result: matchResult,
    supplier_invoice_reference_id: inv.id,
    supplier_invoice_number: inv.supplier_invoice_number,
    reference_number: inv.reference_number,
    supplier_id: inv.supplier_id,
    supplier_name: inv.supplier_name,
    purchase_order_id: inv.purchase_order_id,
    purchase_order_number: inv.purchase_order_number || null,
    matching_tolerance_rule_id: rule?.id ?? null,
    matching_tolerance_rule_name: formatToleranceRuleLabel(rule),
    entity_id: inv.entity_id ?? 2,
    document_id: hasBlocking ? 9100 + nextMatchId : null,
    matched_by: isAutomatic ? null : params.matchedBy || 'Abebe Kebede',
    status: matchStatus,
    state: 'active',
    tolerance_snapshot: {
      rule_id: rule?.id ?? null,
      rule_name: formatToleranceRuleLabel(rule),
      match_type: matchType,
      price_variance_percent_cap: pricePctCap,
      price_variance_amount_cap: priceAmtCap,
      quantity_variance_percent_cap: qtyPctCap,
      total_variance_amount_cap: totalAmtCap,
      auto_match_enabled: autoMatchEnabled,
      exception_action: rule?.exception_action_lookup_value_id || 'block'
    },
    lines: newLines,
    approvals: isAutomatic
      ? [
          {
            step_order: 1,
            step_name: 'Automatic Tolerance Verification',
            approver_name: 'System Matching Engine',
            approver_role: formatToleranceRuleLabel(rule),
            status: 'approved',
            decided_at: nowIso.replace('T', ' ').slice(0, 16),
            comment: 'All lines passed within configured tolerance caps.'
          }
        ]
      : [
          {
            step_order: 1,
            step_name: 'Exception Resolution & Variance Review',
            approver_name: params.matchedBy || 'Abebe Kebede',
            approver_role: 'Procurement AP Officer',
            status: hasBlocking ? 'pending' : 'approved',
            decided_at: hasBlocking ? undefined : nowIso.replace('T', ' ').slice(0, 16),
            comment: hasBlocking ? 'Blocking exceptions must be resolved or routed for variance approval.' : 'Verified cleanly.'
          },
          {
            step_order: 2,
            step_name: 'Finance Controller Match Sign-Off',
            approver_name: 'Dawit Bekele',
            approver_role: 'Procurement Finance Controller',
            status: hasBlocking ? 'pending' : 'approved',
            decided_at: hasBlocking ? undefined : nowIso.replace('T', ' ').slice(0, 16)
          }
        ]
  };

  invoiceMatchesStore.value.unshift(matchRecord);
  for (const ex of newExceptions) {
    matchExceptionsStore.value.unshift(ex);
  }

  // Update parent SupplierInvoiceReference status & line matched_quantity
  if (matchStatus === 'completed') {
    inv.status = 'matched';
    for (const ml of newLines) {
      const invLine = inv.lines.find((l) => l.id === ml.supplier_invoice_reference_line_id);
      if (invLine) invLine.matched_quantity = ml.invoiced_quantity;
    }
    writeBackInvoicedToPo(inv.purchase_order_id);
  } else {
    inv.status = 'exception';
  }

  return { match: matchRecord, exceptions: newExceptions };
}

// ─── Supplier Invoice Lifecycle Transitions (Persisted Audit + PO Write-Back) ───

export function returnSupplierInvoice(params: {
  invoiceId: number;
  reason: string;
  actor?: string;
}): { invoice: SupplierInvoiceReferenceRecord } | { error: string } {
  const inv = supplierInvoicesStore.value.find((i) => i.id === params.invoiceId);
  if (!inv) return { error: 'Supplier invoice not found.' };
  const trimmedReason = (params.reason || '').trim();
  if (!trimmedReason) return { error: 'A return reason is required before returning an invoice to the supplier.' };
  if (!['received', 'exception', 'under_matching', 'matched'].includes(inv.status)) {
    return { error: `Invoices in "${formatInvoiceStatusLabel(inv.status)}" status cannot be returned to supplier.` };
  }
  const activeHandover = apHandoversStore.value.find(
    (h) => h.supplier_invoice_reference_id === inv.id && h.state === 'active' && h.status !== 'cancelled'
  );
  if (activeHandover) {
    return { error: `Cannot return invoice: active AP Handover ${activeHandover.handover_number} already exists.` };
  }

  // Cancel any non-cancelled match runs & open exceptions tied to this invoice
  for (const m of invoiceMatchesStore.value) {
    if (m.supplier_invoice_reference_id === inv.id && m.status !== 'cancelled') {
      m.status = 'cancelled';
    }
  }
  for (const ex of matchExceptionsStore.value) {
    if (ex.supplier_invoice_reference_id === inv.id && !['resolved', 'waived', 'cancelled'].includes(ex.status)) {
      ex.status = 'cancelled';
    }
  }
  for (const l of inv.lines) {
    l.matched_quantity = 0;
  }

  inv.status = 'returned_to_supplier';
  inv.return_reason = trimmedReason;
  if (!inv.audit_history) inv.audit_history = [];
  inv.audit_history.unshift({
    id: `inv-return-${Date.now()}`,
    title: 'Invoice Returned to Supplier',
    description: `${inv.supplier_invoice_number} returned to ${inv.supplier_name}. Reason: ${trimmedReason}`,
    actor: params.actor || 'Abebe Kebede',
    timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16),
    category: 'registration',
    badgeLabel: 'Returned',
    badgeColor: 'warning'
  });

  writeBackInvoicedToPo(inv.purchase_order_id);
  return { invoice: inv };
}

export function cancelSupplierInvoice(params: {
  invoiceId: number;
  reason: string;
  actor?: string;
}): { invoice: SupplierInvoiceReferenceRecord } | { error: string } {
  const inv = supplierInvoicesStore.value.find((i) => i.id === params.invoiceId);
  if (!inv) return { error: 'Supplier invoice not found.' };
  const trimmedReason = (params.reason || '').trim();
  if (!trimmedReason) return { error: 'A cancellation reason is required.' };
  if (['handed_over', 'cancelled', 'rejected'].includes(inv.status)) {
    return { error: `Invoices in "${formatInvoiceStatusLabel(inv.status)}" status cannot be cancelled.` };
  }
  const activeHandover = apHandoversStore.value.find(
    (h) => h.supplier_invoice_reference_id === inv.id && h.state === 'active' && h.status !== 'cancelled'
  );
  if (activeHandover) {
    return { error: `Cannot cancel invoice: active AP Handover ${activeHandover.handover_number} must be cancelled first.` };
  }

  for (const m of invoiceMatchesStore.value) {
    if (m.supplier_invoice_reference_id === inv.id && m.status !== 'cancelled') {
      m.status = 'cancelled';
    }
  }
  for (const ex of matchExceptionsStore.value) {
    if (ex.supplier_invoice_reference_id === inv.id && !['resolved', 'waived', 'cancelled'].includes(ex.status)) {
      ex.status = 'cancelled';
    }
  }
  for (const l of inv.lines) {
    l.matched_quantity = 0;
  }

  inv.status = 'cancelled';
  inv.cancellation_reason = trimmedReason;
  if (!inv.audit_history) inv.audit_history = [];
  inv.audit_history.unshift({
    id: `inv-cancel-${Date.now()}`,
    title: 'Invoice Reference Cancelled',
    description: `${inv.supplier_invoice_number} cancelled. Reason: ${trimmedReason}`,
    actor: params.actor || 'Abebe Kebede',
    timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16),
    category: 'registration',
    badgeLabel: 'Cancelled',
    badgeColor: 'error'
  });

  writeBackInvoicedToPo(inv.purchase_order_id);
  return { invoice: inv };
}

// ─── Match Exception Resolution Action (No Separate Workflow; Rides Parent InvoiceMatch) ───

export function resolveMatchExceptionAction(params: {
  exceptionId: number;
  resolution: MatchExceptionResolution;
  resolutionNote: string;
  purchaseOrderAmendmentId?: number | null;
  waiveInstead?: boolean;
  actor?: string;
}): { ok: boolean; error?: string } {
  const ex = matchExceptionsStore.value.find((e) => e.id === params.exceptionId);
  if (!ex) return { ok: false, error: 'Match exception not found.' };
  if (['resolved', 'waived', 'cancelled'].includes(ex.status)) {
    return { ok: false, error: `Exception #${ex.id} is already "${formatExceptionStatusLabel(ex.status)}".` };
  }

  const parentMatch = invoiceMatchesStore.value.find((m) => m.id === ex.invoice_match_id);
  if (parentMatch && ['cancelled', 'rejected', 'approved'].includes(parentMatch.status)) {
    return {
      ok: false,
      error: `Cannot update exceptions on match ${parentMatch.match_number} in "${formatMatchStatusLabel(parentMatch.status)}" status.`
    };
  }

  const note = (params.resolutionNote || '').trim();
  if (!note) return { ok: false, error: 'A resolution justification note is required.' };

  if (!params.waiveInstead && params.resolution === 'amend_po') {
    if (!params.purchaseOrderAmendmentId) {
      return { ok: false, error: 'Selecting "Amend PO" requires linking a Purchase Order Amendment.' };
    }
    const validAm = getPoAmendmentOptions(parentMatch?.purchase_order_id ?? null).find(
      (a) => Number(a.value) === params.purchaseOrderAmendmentId
    );
    if (!validAm) {
      return { ok: false, error: 'Selected Purchase Order Amendment does not belong to the matched PO.' };
    }
  }

  const nowIso = new Date().toISOString().slice(0, 19);
  const actor = params.actor || 'Abebe Kebede';

  ex.resolution = params.waiveInstead ? null : params.resolution;
  ex.resolution_note = note;
  ex.resolved_at = nowIso;
  ex.resolved_by = actor;

  if (!params.waiveInstead && params.resolution === 'amend_po' && params.purchaseOrderAmendmentId) {
    ex.purchase_order_amendment_id = params.purchaseOrderAmendmentId;
    const amOpt = getPoAmendmentOptions(parentMatch?.purchase_order_id ?? null).find(
      (a) => Number(a.value) === params.purchaseOrderAmendmentId
    );
    ex.purchase_order_amendment_number = amOpt?.amendment_number || `AMD-${params.purchaseOrderAmendmentId}`;
  } else {
    ex.purchase_order_amendment_id = null;
    ex.purchase_order_amendment_number = null;
  }

  if (params.waiveInstead) {
    ex.status = 'waived';
  } else if (params.resolution === 'accept_variance' || params.resolution === 'write_off') {
    // Variance acceptance rides the parent InvoiceMatch.document_id approval rail
    ex.status = 'pending_approval';
  } else {
    ex.status = 'resolved';
  }

  // If resolution is return_invoice, delegate full return workflow to returnSupplierInvoice()
  if (!params.waiveInstead && params.resolution === 'return_invoice' && parentMatch) {
    const ret = returnSupplierInvoice({
      invoiceId: parentMatch.supplier_invoice_reference_id,
      reason: `Returned via Match ${parentMatch.match_number} Exception #${ex.id}: ${note}`,
      actor
    });
    if ('error' in ret) {
      return { ok: false, error: ret.error };
    }
  }

  return { ok: true };
}

// ─── Delete Draft / Rejected Match Run & Restore Orphaned Invoice Status ───

export function deleteInvoiceMatchRun(matchId: number): { ok: boolean; error?: string } {
  const m = invoiceMatchesStore.value.find((x) => x.id === matchId);
  if (!m) return { ok: false, error: 'Invoice match run not found.' };
  const hasHandover = apHandoversStore.value.some(
    (h) => h.invoice_match_id === m.id && h.status !== 'cancelled'
  );
  if (hasHandover || ['completed', 'approved'].includes(m.status)) {
    return { ok: false, error: `Match ${m.match_number} is locked and cannot be deleted.` };
  }

  const invId = m.supplier_invoice_reference_id;
  invoiceMatchesStore.value = invoiceMatchesStore.value.filter((x) => x.id !== m.id);
  matchExceptionsStore.value = matchExceptionsStore.value.filter((e) => e.invoice_match_id !== m.id);

  const inv = supplierInvoicesStore.value.find((i) => i.id === invId);
  if (inv && ['exception', 'under_matching'].includes(inv.status)) {
    const remainingActive = invoiceMatchesStore.value.some(
      (other) => other.supplier_invoice_reference_id === invId && other.status !== 'cancelled'
    );
    if (!remainingActive) {
      inv.status = 'received';
    }
  }
  return { ok: true };
}

// ─── Pattern A DocumentApproval Decision on InvoiceMatch ───

export function decideInvoiceMatchApproval(
  matchId: number,
  decision: 'approved' | 'rejected' | 'returned',
  remark: string,
  actor = 'Dawit Bekele'
): { ok: boolean; error?: string } {
  const match = invoiceMatchesStore.value.find((m) => m.id === matchId);
  if (!match) return { ok: false, error: 'Invoice match not found.' };

  const inv = supplierInvoicesStore.value.find((i) => i.id === match.supplier_invoice_reference_id);
  const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');

  if (decision === 'approved') {
    // Block approval if any blocking exception is still completely open/escalated
    const openBlockers = matchExceptionsStore.value.filter(
      (ex) =>
        ex.invoice_match_id === match.id &&
        ex.state === 'active' &&
        ex.severity === 'blocking' &&
        (ex.status === 'open' || ex.status === 'under_review' || ex.status === 'escalated')
    );
    if (openBlockers.length > 0) {
      return {
        ok: false,
        error: `Cannot approve match while ${openBlockers.length} blocking exception(s) remain unresolved.`
      };
    }

    // Clear pending_approval exceptions on parent approval
    for (const ex of matchExceptionsStore.value) {
      if (ex.invoice_match_id === match.id && ex.status === 'pending_approval') {
        ex.status = 'resolved';
        ex.resolved_at = new Date().toISOString().slice(0, 19);
        ex.resolved_by = actor;
      }
    }

    match.status = 'approved';
    if (inv) {
      inv.status = 'approved';
      for (const ml of match.lines) {
        const invLine = inv.lines.find((l) => l.id === ml.supplier_invoice_reference_line_id);
        if (invLine) invLine.matched_quantity = Math.min(ml.invoiced_quantity, ml.accepted_quantity || ml.invoiced_quantity);
      }
      writeBackInvoicedToPo(inv.purchase_order_id);
    }

    // Complete all pending approval steps cleanly on final variance sign-off
    for (const step of match.approvals) {
      if (step.status === 'pending' || step.status === 'returned') {
        step.status = 'approved';
        step.decided_at = nowStr;
        step.approver_name = actor;
        step.comment = remark || 'Variance approved and cleared for AP Handover.';
      }
    }
  } else if (decision === 'rejected') {
    match.status = 'rejected';
    for (const ex of matchExceptionsStore.value) {
      if (ex.invoice_match_id === match.id && !['resolved', 'waived', 'cancelled'].includes(ex.status)) {
        ex.status = 'cancelled';
      }
    }
    if (inv) {
      inv.status = 'rejected';
      for (const l of inv.lines) l.matched_quantity = 0;
      writeBackInvoicedToPo(inv.purchase_order_id);
    }
    for (const step of match.approvals) {
      if (step.status === 'pending' || step.status === 'returned') {
        step.status = 'rejected';
        step.decided_at = nowStr;
        step.approver_name = actor;
        step.comment = remark || 'Match and invoice rejected.';
        break;
      }
    }
  } else {
    // returned for rework: reopen pending_approval exceptions so AP Officer can revise resolutions
    match.status = 'draft';
    if (inv) inv.status = 'exception';
    for (const ex of matchExceptionsStore.value) {
      if (ex.invoice_match_id === match.id && ex.status === 'pending_approval') {
        ex.status = 'under_review';
      }
    }
    const targetStep = match.approvals.find((s) => s.status === 'pending') || match.approvals[0];
    if (targetStep) {
      targetStep.status = 'returned';
      targetStep.decided_at = nowStr;
      targetStep.approver_name = actor;
      targetStep.comment = remark || 'Returned for exception rework.';
    }
  }

  return { ok: true };
}

// ─── AP Handover Queueing & Pattern A Release (Strict AMS Boundary) ───

export function getEligibleMatchesForHandover(): InvoiceMatchRecord[] {
  return invoiceMatchesStore.value.filter((m) => {
    if (m.state !== 'active') return false;
    if (m.superseded_by_match_id) return false;
    if (!['completed', 'approved'].includes(m.status)) return false;
    if (hasUnresolvedBlockingExceptions(m.id)) return false;

    const inv = supplierInvoicesStore.value.find((i) => i.id === m.supplier_invoice_reference_id);
    if (!inv || inv.state !== 'active') return false;
    if (['cancelled', 'returned_to_supplier', 'handed_over', 'paid'].includes(inv.status)) return false;

    const hasExisting = apHandoversStore.value.some(
      (h) =>
        (h.supplier_invoice_reference_id === inv.id || h.invoice_match_id === m.id) &&
        h.status !== 'cancelled'
    );
    return !hasExisting;
  });
}

export function queueApHandoverFromMatch(
  matchId: number,
  handedOverBy = 'Abebe Kebede',
  notes?: string
): { handover?: ApHandoverRecord; error?: string } {
  const match = invoiceMatchesStore.value.find((m) => m.id === matchId);
  if (!match) return { error: 'Invoice match record not found.' };
  if (match.state !== 'active') {
    return { error: `Match ${match.match_number} is inactive and cannot generate an AP Handover.` };
  }
  if (match.superseded_by_match_id) {
    return { error: `Match ${match.match_number} has been superseded by a newer match run.` };
  }
  if (!['completed', 'approved'].includes(match.status)) {
    return { error: `Match ${match.match_number} must be Completed or Approved before preparing an AP Handover.` };
  }
  if (hasUnresolvedBlockingExceptions(match.id)) {
    return { error: 'Cannot create AP Handover while blocking Match Exceptions remain unresolved.' };
  }

  const inv = supplierInvoicesStore.value.find((i) => i.id === match.supplier_invoice_reference_id);
  if (!inv) return { error: 'Linked supplier invoice not found.' };
  if (inv.state !== 'active') {
    return { error: `Invoice ${inv.supplier_invoice_number} is inactive and cannot be handed over to AP.` };
  }
  if (['cancelled', 'returned_to_supplier', 'handed_over', 'paid'].includes(inv.status)) {
    return { error: `Invoice ${inv.supplier_invoice_number} in "${formatInvoiceStatusLabel(inv.status)}" status cannot be queued for AP Handover.` };
  }

  // Enforce UNIQUE (supplier_invoice_reference_id) per procurement-v4.sql:2724
  const existing = apHandoversStore.value.find(
    (h) => h.supplier_invoice_reference_id === inv.id && h.status !== 'cancelled'
  );
  if (existing) {
    return { error: `Invoice ${inv.supplier_invoice_number} already has AP Handover ${existing.handover_number}.` };
  }

  const nextId = apHandoversStore.value.reduce((max, h) => Math.max(max, h.id), 0) + 1;
  const maxSeq = apHandoversStore.value.reduce((max, h) => {
    const mSeq = h.handover_number.match(/(\d+)$/);
    return mSeq ? Math.max(max, Number(mSeq[1])) : max;
  }, 80);
  const handoverNumber = `APH-2026-${String(maxSeq + 1).padStart(2, '0')}`;
  const nowIso = new Date().toISOString().slice(0, 19);
  const retention = deriveRetentionForInvoice(inv);
  const isComplete = evaluateEvidenceCompleteness(inv, match);

  const rec: ApHandoverRecord = {
    id: nextId,
    uuid: `aph-uuid-${nextId}`,
    handover_number: handoverNumber,
    handed_over_at: nowIso,
    payable_amount: inv.grand_total,
    withholding_amount: inv.withholding_amount,
    retention_amount: retention,
    due_date: inv.due_date || null,
    is_evidence_complete: isComplete,
    posted_at: null,
    paid_at: null,
    rejection_reason: null,
    notes: notes || `Prepared from ${match.match_number} for AP release.`,
    supplier_invoice_reference_id: inv.id,
    invoice_match_id: match.id,
    entity_id: inv.entity_id ?? 2,
    ap_invoice_id: null,
    ap_invoice_match_id: null,
    payment_request_id: null,
    withholding_tax_transaction_id: null,
    supplier_payment_id: null,
    document_id: 9500 + nextId,
    handed_over_by: handedOverBy,
    status: 'prepared',
    state: 'active',
    supplier_invoice_number: inv.supplier_invoice_number,
    reference_number: inv.reference_number,
    match_number: match.match_number,
    supplier_id: inv.supplier_id,
    supplier_name: inv.supplier_name,
    purchase_order_id: inv.purchase_order_id,
    purchase_order_number: inv.purchase_order_number || null,
    currency_code: inv.currency_code,
    approvals: [
      {
        step_order: 1,
        step_name: 'Procurement Evidence Pack Sign-Off',
        approver_name: handedOverBy,
        approver_role: 'Procurement AP Officer',
        status: 'pending',
        comment: 'Verify evidence manifest and release handover pack to Accounting (AMS).'
      },
      {
        step_order: 2,
        step_name: 'Accounting AP Posting & Payment (AMS Sync)',
        approver_name: 'Accounting Payable Sync',
        approver_role: 'AMS Read-Back',
        status: 'pending',
        comment: 'Read-back columns (ap_invoice_id, posted_at, paid_at) populate automatically from Accounting.'
      }
    ]
  };

  apHandoversStore.value.unshift(rec);
  return { handover: rec };
}

export function decideApHandoverRelease(
  handoverId: number,
  decision: 'approved' | 'rejected' | 'returned',
  remark: string,
  actor = 'Dawit Bekele'
): { ok: boolean; error?: string } {
  const h = apHandoversStore.value.find((r) => r.id === handoverId);
  if (!h) return { ok: false, error: 'AP Handover not found.' };
  if (h.state !== 'active') {
    return { ok: false, error: `Inactive handover ${h.handover_number} cannot be released or modified.` };
  }
  if (!['prepared', 'rejected'].includes(h.status)) {
    return { ok: false, error: `Handover in "${formatApHandoverStatusLabel(h.status)}" status cannot be modified by Procurement.` };
  }

  const trimmedRemark = remark.trim();
  if ((decision === 'rejected' || decision === 'returned') && !trimmedRemark) {
    return {
      ok: false,
      error: decision === 'rejected'
        ? 'A mandatory cancellation reason is required to cancel this handover pack.'
        : 'A return reason is required when keeping the handover pack in Prepared for review.'
    };
  }

  const nowIso = new Date().toISOString().slice(0, 19);
  const nowStr = nowIso.replace('T', ' ').slice(0, 16);

  if (decision === 'approved') {
    if (hasUnresolvedBlockingExceptions(h.invoice_match_id)) {
      return { ok: false, error: 'Cannot release to Accounting while blocking Match Exceptions remain unresolved.' };
    }
    const inv = supplierInvoicesStore.value.find((i) => i.id === h.supplier_invoice_reference_id);
    if (!inv || inv.state !== 'active' || ['cancelled', 'returned_to_supplier'].includes(inv.status)) {
      return { ok: false, error: 'Linked supplier invoice is inactive, cancelled, or returned to supplier.' };
    }
    const match = invoiceMatchesStore.value.find((m) => m.id === h.invoice_match_id);
    if (!match || match.state !== 'active' || match.superseded_by_match_id) {
      return { ok: false, error: 'Linked invoice match run is inactive or has been superseded.' };
    }
    h.is_evidence_complete = evaluateEvidenceCompleteness(inv, match);
    if (!h.is_evidence_complete) {
      return {
        ok: false,
        error: 'Cannot release to Accounting (AMS): required evidence artifacts (PO, receipt/acceptance, QC inspection, invoice document, or supplier TIN) are incomplete.'
      };
    }
    h.status = 'submitted';
    h.handed_over_at = nowIso;
    h.handed_over_by = actor;
    h.rejection_reason = null; // Clear prior AMS rejection on resubmission
    inv.status = 'handed_over';
    writeBackInvoicedToPo(inv.purchase_order_id);
  } else if (decision === 'rejected') {
    h.status = 'cancelled';
  } else {
    h.status = 'prepared';
  }

  const step1 = h.approvals[0];
  if (step1) {
    step1.status = decision === 'approved' ? 'approved' : decision === 'rejected' ? 'rejected' : 'returned';
    step1.decided_at = nowStr;
    step1.approver_name = actor;
    step1.comment = trimmedRemark || (decision === 'approved' ? 'Released to Accounting (AMS).' : `Marked ${decision}.`);
  }

  return { ok: true };
}
