import { ref } from 'vue';
import type { BadgeColor } from '../../components/BaseBadge.vue';
import type { UploadedDocumentFile } from '../../components/FormFileUpload.vue';
import {
  purchaseOrdersStore,
  frameworkAgreementsStore,
  awardRecommendationOptions,
  getSupplierMetadata,
  getQualifiedSupplierOptions,
  currencyCatalogue,
  paymentTermCatalogue,
  measurementCatalogue,
  taxRateCatalogue,
  productCatalogue,
  buyerEmployeeOptions
} from './purchaseOrderData';
import { procurementCategoriesStore } from './procurementCategoryData';
import { procurementUnitsStore } from './procurementUnitData';
import { suppliersStore } from './supplierData';
import {
  goodsReceiptsStore,
  goodsInspectionsStore,
  serviceAcceptancesStore,
  supplierReturnsStore,
  stripRichHtml
} from './goodsReceiptData';
import { supplierInvoicesStore } from './invoiceMatchingData';

export {
  getSupplierMetadata,
  currencyCatalogue,
  paymentTermCatalogue,
  measurementCatalogue,
  taxRateCatalogue,
  productCatalogue,
  buyerEmployeeOptions,
  stripRichHtml
};

// ─── PRMS01-09 / -10 Authoritative Lookup Types (procurement-v4.sql #0.9, Lines 273–294) ───

export type ContractType =
  | 'supply'
  | 'service'
  | 'works'
  | 'consultancy'
  | 'maintenance'
  | 'lease'
  | 'framework';

export type ContractStatus =
  | 'draft'
  | 'under_negotiation'
  | 'pending_signature'
  | 'active'
  | 'suspended'
  | 'expired'
  | 'terminated'
  | 'closed'
  | 'cancelled';

export type ContractTerminationReason =
  | 'non_compliance'
  | 'non_performance'
  | 'mutual_agreement'
  | 'convenience'
  | 'force_majeure'
  | 'insolvency'
  | 'fraud';

export type ContractMilestoneStatus =
  | 'pending'
  | 'in_progress'
  | 'delivered'
  | 'accepted'
  | 'rejected'
  | 'overdue'
  | 'cancelled';

export type ContractAmendmentType =
  | 'value'
  | 'scope'
  | 'duration'
  | 'price'
  | 'milestone'
  | 'termination'
  | 'renewal'
  | 'party';

export type ContractAmendmentStatus =
  | 'draft'
  | 'submitted'
  | 'approved'
  | 'signed'
  | 'rejected'
  | 'cancelled';

export type ClauseType =
  | 'general'
  | 'scope'
  | 'payment'
  | 'delivery'
  | 'penalty'
  | 'warranty'
  | 'dispute_resolution'
  | 'force_majeure'
  | 'termination'
  | 'confidentiality'
  | 'special';

export type SignatorySide = 'supplier' | 'witness';
export type SignatureMethod =
  | 'wet_ink'
  | 'digital_certificate'
  | 'otp_confirmation'
  | 'portal_acceptance';

export type GuaranteeType =
  | 'bid_bond'
  | 'performance_bond'
  | 'advance_payment_guarantee'
  | 'retention'
  | 'warranty'
  | 'customs_bond'
  | 'parent_guarantee';

export type GuaranteeStatus =
  | 'pending'
  | 'active'
  | 'expiring'
  | 'expired'
  | 'partially_released'
  | 'released'
  | 'forfeited'
  | 'extended'
  | 'cancelled';

export type SupplierClaimType =
  | 'warranty'
  | 'quality'
  | 'shortage'
  | 'damage'
  | 'late_delivery'
  | 'non_performance'
  | 'price_dispute'
  | 'invoice_dispute'
  | 'service_failure';

export type ClaimRecoveryMethod =
  | 'credit_note'
  | 'replacement'
  | 'repair'
  | 'cash_refund'
  | 'payment_deduction'
  | 'bond_forfeiture'
  | 'write_off';

export type SupplierClaimStatus =
  | 'draft'
  | 'raised'
  | 'acknowledged'
  | 'under_review'
  | 'disputed'
  | 'agreed'
  | 'partially_recovered'
  | 'recovered'
  | 'rejected'
  | 'written_off'
  | 'closed';

export type RowState = 'active' | 'inactive';

export interface WorkflowApprovalEntry {
  step_order: number;
  step_name: string;
  approver_name: string;
  approver_role: string;
  status: 'pending' | 'approved' | 'rejected' | 'returned';
  decided_at?: string;
  comment?: string;
}

// ─── Date & Currency Helpers ───

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysIso(isoDate: string, days: number): string {
  if (!isoDate || !Number.isFinite(days)) return '';
  const dt = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return '';
  dt.setDate(dt.getDate() + Math.round(days));
  return dt.toISOString().slice(0, 10);
}

export function formatDisplayDate(iso?: string | null): string {
  if (!iso) return '—';
  const clean = iso.slice(0, 10);
  const dt = new Date(`${clean}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatCurrency(amount: number | null | undefined, currencyCode = 'ETB'): string {
  const num = Number(amount ?? 0);
  const safe = Number.isFinite(num) ? num : 0;
  return `${currencyCode} ${safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

export function formatNumber(val: number | null | undefined): string {
  const num = Number(val ?? 0);
  const safe = Number.isFinite(num) ? num : 0;
  return safe.toLocaleString('en-US');
}

// ─── Entity Interfaces Aligned 1:1 with procurement-v4.sql (Lines 2744–3059) ───

export interface ProcurementClauseRecord {
  id: number;
  uuid?: string;
  code: string;
  title: string;
  body: string;
  is_mandatory: boolean;
  version_number: number;
  effective_from: string;
  effective_to: string | null;
  display_order: number;
  clause_type: ClauseType;
  contract_type: ContractType | null;
  procurement_category_id: number | null;
  procurement_category_name?: string | null;
  entity_id?: number;
  state: RowState;
}

export interface ProcurementContractClauseRecord {
  id: number;
  uuid?: string;
  clause_number: string;
  title: string;
  body: string;
  is_modified: boolean;
  display_order: number;
  procurement_clause_id: number | null;
  procurement_clause_code?: string | null;
  contract_amendment_id: number | null;
  state: RowState;
}

export interface ProcurementContractSignatoryRecord {
  id: number;
  uuid?: string;
  signing_order: number;
  signer_name: string;
  signer_title: string | null;
  is_required: boolean;
  signed_at: string | null;
  signature_reference: string | null;
  side: SignatorySide;
  signature_method: SignatureMethod | null;
  contract_amendment_id: number | null;
  supplier_user_id: number | null;
  document_attachment_id: number | null;
  state: RowState;
}

export interface ProcurementContractLineRecord {
  id: number;
  uuid?: string;
  line_number: number;
  description: string;
  contracted_quantity: number | null;
  unit_price: number | null;
  line_value: number;
  consumed_quantity: number;
  consumed_value: number;
  lead_time_days: number | null;
  procurement_category_id: number | null;
  product_id: number | null;
  measurement_id: number | null;
  measurement_unit: string;
  tax_rate_id: number | null;
  tax_rate_percent?: number;
  state: RowState;
}

export interface ContractMilestoneRecord {
  id: number;
  uuid?: string;
  milestone_number: number;
  name: string;
  description: string | null;
  deliverable: string;
  planned_date: string;
  revised_date: string | null;
  actual_date: string | null;
  milestone_value: number;
  accepted_value: number;
  invoiced_value: number;
  penalty_applied: number;
  is_payment_trigger: boolean;
  procurement_contract_line_id: number | null;
  status: ContractMilestoneStatus;
  state: RowState;
}

export interface ContractAmendmentRecord {
  id: number;
  uuid?: string;
  amendment_number: number;
  reason: string;
  before_snapshot: {
    contract_value: number;
    effective_to: string;
    line_count: number;
  };
  value_before: number;
  value_after: number;
  effective_from: string;
  signed_at: string | null;
  amendment_type: ContractAmendmentType;
  document_id: number | null;
  amended_by: string;
  status: ContractAmendmentStatus;
  state: RowState;
}

export interface ProcurementContractRecord {
  id: number;
  uuid: string;
  contract_number: string;
  title: string;
  signed_at: string | null;
  effective_from: string;
  effective_to: string;
  contract_value: number;
  advance_percent: number | null;
  advance_amount: number;
  retention_percent: number | null;
  defect_liability_days: number | null;
  defect_liability_ends_at: string | null;
  auto_renew: boolean;
  renewal_notice_days: number | null;
  renewal_notified_at: string | null;
  termination_notice_days: number | null;
  terminated_at: string | null;
  termination_reason: string | null;
  closed_at: string | null;
  contract_type: ContractType;
  termination_reason_lookup_value_id: ContractTerminationReason | null;
  procurement_unit_id: number;
  procurement_unit_name: string;
  procurement_category_id: number;
  procurement_category_name: string;
  award_recommendation_id: number | null;
  award_recommendation_number?: string | null;
  parent_contract_id: number | null;
  parent_contract_number?: string | null;
  entity_id?: number;
  supplier_id: number;
  supplier_name: string;
  supplier_contact_party_id: number | null;
  supplier_contact_name?: string | null;
  currency_id: number;
  currency_code: string;
  payment_term_id: number | null;
  payment_term_name?: string | null;
  contract_owner_employee_id: number;
  contract_owner_name: string;
  document_id: number | null;
  status: ContractStatus;
  state: RowState;
  lines: ProcurementContractLineRecord[];
  milestones: ContractMilestoneRecord[];
  amendments: ContractAmendmentRecord[];
  clauses: ProcurementContractClauseRecord[];
  signatories: ProcurementContractSignatoryRecord[];
  approvals: WorkflowApprovalEntry[];
}

export interface SupplierGuaranteeRecord {
  id: number;
  uuid: string;
  guarantee_number: string;
  bank_reference: string;
  issuer_name: string | null;
  guarantee_amount: number;
  guarantee_percent: number | null;
  issued_at: string;
  valid_from: string;
  valid_to: string;
  claim_deadline: string | null;
  extension_count: number;
  released_amount: number;
  release_condition: string;
  released_at: string | null;
  release_reason: string | null;
  forfeited_amount: number;
  forfeited_at: string | null;
  forfeiture_reason: string | null;
  warranty_start_at: string | null;
  warranty_end_at: string | null;
  guarantee_type: GuaranteeType;
  procurement_contract_id: number | null;
  procurement_contract_number?: string | null;
  purchase_order_id: number | null;
  purchase_order_number?: string | null;
  framework_agreement_id: number | null;
  framework_agreement_number?: string | null;
  bid_submission_id: number | null;
  bid_submission_number?: string | null;
  entity_id?: number;
  supplier_id: number;
  supplier_name: string;
  currency_id: number;
  currency_code: string;
  bank_guarantee_id: number | null; // Read-only Accounting XFK
  document_id: number | null;
  document_files?: UploadedDocumentFile[];
  released_by: string | null;
  status: GuaranteeStatus;
  state: RowState;
  approvals: WorkflowApprovalEntry[];
  extension_history?: Array<{
    extended_at: string;
    previous_valid_to: string;
    new_valid_to: string;
    new_claim_deadline: string | null;
    actor: string;
  }>;
}

export interface SupplierClaimLineRecord {
  id: number;
  uuid?: string;
  line_number: number;
  description: string;
  claimed_quantity: number | null;
  claimed_amount: number;
  agreed_quantity: number | null;
  agreed_amount: number;
  supplier_claim_id: number;
  purchase_order_line_id: number | null;
  goods_receipt_line_id: number | null;
  product_id: number | null;
  measurement_id: number | null;
  measurement_unit?: string;
  state: RowState;
}

export interface SupplierClaimRecord {
  id: number;
  uuid: string;
  claim_number: string;
  recovered_amount: number;
  raised_at: string;
  response_due_at: string | null;
  supplier_responded_at: string | null;
  supplier_response: string | null;
  resolved_at: string | null;
  dispute_note: string | null;
  escalation_level: 0 | 1 | 2 | 3;
  description: string;
  resolution_note: string | null;
  claim_type: SupplierClaimType;
  recovery_method: ClaimRecoveryMethod | null;
  purchase_order_id: number | null;
  purchase_order_number?: string | null;
  goods_receipt_id: number | null;
  goods_receipt_number?: string | null;
  goods_inspection_id: number | null;
  goods_inspection_number?: string | null;
  procurement_contract_id: number | null;
  procurement_contract_number?: string | null;
  supplier_guarantee_id: number | null;
  supplier_guarantee_number?: string | null;
  supplier_return_id: number | null;
  supplier_return_number?: string | null;
  supplier_invoice_reference_id: number | null;
  supplier_invoice_number?: string | null;
  entity_id?: number;
  supplier_id: number;
  supplier_name: string;
  currency_id: number;
  currency_code: string;
  supplier_debit_note_id: number | null; // Read-only Accounting XFK
  document_id: number | null;
  document_files?: UploadedDocumentFile[];
  raised_by: string;
  status: SupplierClaimStatus;
  state: RowState;
  lines: SupplierClaimLineRecord[];
  approvals: WorkflowApprovalEntry[];
}

// ─── Authoritative v4 Dropdown Options ───

export const contractTypeOptions: Array<{ value: ContractType; label: string }> = [
  { value: 'supply', label: 'Supply Contract' },
  { value: 'service', label: 'Service Contract' },
  { value: 'works', label: 'Works Contract' },
  { value: 'consultancy', label: 'Consultancy' },
  { value: 'maintenance', label: 'Maintenance' },
  { value: 'lease', label: 'Lease Agreement' },
  { value: 'framework', label: 'Framework Contract' }
];

export const contractStatusOptions: Array<{ value: ContractStatus; label: string }> = [
  { value: 'draft', label: 'Draft' },
  { value: 'under_negotiation', label: 'Under Negotiation' },
  { value: 'pending_signature', label: 'Pending Signature' },
  { value: 'active', label: 'In Effect' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'expired', label: 'Expired' },
  { value: 'terminated', label: 'Terminated' },
  { value: 'closed', label: 'Closed' },
  { value: 'cancelled', label: 'Cancelled' }
];

export const contractTerminationReasonOptions: Array<{ value: ContractTerminationReason; label: string }> = [
  { value: 'non_compliance', label: 'Non-Compliance' },
  { value: 'non_performance', label: 'Non-Performance' },
  { value: 'mutual_agreement', label: 'Mutual Agreement' },
  { value: 'convenience', label: 'Termination for Convenience' },
  { value: 'force_majeure', label: 'Force Majeure' },
  { value: 'insolvency', label: 'Supplier Insolvency' },
  { value: 'fraud', label: 'Fraud / Misconduct' }
];

export const contractMilestoneStatusOptions: Array<{ value: ContractMilestoneStatus; label: string }> = [
  { value: 'pending', label: 'Pending' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'cancelled', label: 'Cancelled' }
];

export const contractAmendmentTypeOptions: Array<{ value: ContractAmendmentType; label: string }> = [
  { value: 'value', label: 'Contract Value' },
  { value: 'scope', label: 'Scope Change' },
  { value: 'duration', label: 'Duration Extension' },
  { value: 'price', label: 'Unit Price Revision' },
  { value: 'milestone', label: 'Milestone Schedule' },
  { value: 'termination', label: 'Early Termination' },
  { value: 'renewal', label: 'Contract Renewal' },
  { value: 'party', label: 'Party / Novation' }
];

export const contractAmendmentStatusOptions: Array<{ value: ContractAmendmentStatus; label: string }> = [
  { value: 'draft', label: 'Draft' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'approved', label: 'Approved' },
  { value: 'signed', label: 'Signed' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' }
];

export const clauseTypeOptions: Array<{ value: ClauseType; label: string }> = [
  { value: 'general', label: 'General Terms' },
  { value: 'scope', label: 'Scope of Supply / Service' },
  { value: 'payment', label: 'Payment Terms' },
  { value: 'delivery', label: 'Delivery & Lead Time' },
  { value: 'penalty', label: 'Liquidated Damages / Penalty' },
  { value: 'warranty', label: 'Warranty & Defect Liability' },
  { value: 'dispute_resolution', label: 'Dispute Resolution' },
  { value: 'force_majeure', label: 'Force Majeure' },
  { value: 'termination', label: 'Termination Conditions' },
  { value: 'confidentiality', label: 'Confidentiality' },
  { value: 'special', label: 'Special Condition' }
];

export const signatorySideOptions: Array<{ value: SignatorySide; label: string }> = [
  { value: 'supplier', label: 'Supplier Signatory' },
  { value: 'witness', label: 'Witness' }
];

export const signatureMethodOptions: Array<{ value: SignatureMethod; label: string }> = [
  { value: 'wet_ink', label: 'Wet Ink Signature' },
  { value: 'digital_certificate', label: 'Digital Certificate' },
  { value: 'otp_confirmation', label: 'OTP Confirmation' },
  { value: 'portal_acceptance', label: 'Portal Acceptance' }
];

export const guaranteeTypeOptions: Array<{ value: GuaranteeType; label: string }> = [
  { value: 'bid_bond', label: 'Bid Bond' },
  { value: 'performance_bond', label: 'Performance Bond' },
  { value: 'advance_payment_guarantee', label: 'Advance Payment Guarantee' },
  { value: 'retention', label: 'Retention Guarantee' },
  { value: 'warranty', label: 'Warranty Guarantee' },
  { value: 'customs_bond', label: 'Customs Bond' },
  { value: 'parent_guarantee', label: 'Parent Company Guarantee' }
];

export const guaranteeStatusOptions: Array<{ value: GuaranteeStatus; label: string }> = [
  { value: 'pending', label: 'Pending Verification' },
  { value: 'active', label: 'In Force' },
  { value: 'expiring', label: 'Expiring Soon' },
  { value: 'expired', label: 'Expired' },
  { value: 'partially_released', label: 'Partially Released' },
  { value: 'released', label: 'Released' },
  { value: 'forfeited', label: 'Forfeited' },
  { value: 'extended', label: 'Extended' },
  { value: 'cancelled', label: 'Cancelled' }
];

export const supplierClaimTypeOptions: Array<{ value: SupplierClaimType; label: string }> = [
  { value: 'warranty', label: 'Warranty Claim' },
  { value: 'quality', label: 'Quality Defect' },
  { value: 'shortage', label: 'Quantity Shortage' },
  { value: 'damage', label: 'Transit / Handling Damage' },
  { value: 'late_delivery', label: 'Late Delivery / LDs' },
  { value: 'non_performance', label: 'Non-Performance' },
  { value: 'price_dispute', label: 'Price Dispute' },
  { value: 'invoice_dispute', label: 'Invoice Dispute' },
  { value: 'service_failure', label: 'Service SLA Failure' }
];

export const claimRecoveryMethodOptions: Array<{ value: ClaimRecoveryMethod; label: string }> = [
  { value: 'credit_note', label: 'Supplier Credit Note' },
  { value: 'replacement', label: 'Free Replacement' },
  { value: 'repair', label: 'Supplier Repair / Rework' },
  { value: 'cash_refund', label: 'Cash / Bank Refund' },
  { value: 'payment_deduction', label: 'Deduction from Payable' },
  { value: 'bond_forfeiture', label: 'Bond / Guarantee Forfeiture' },
  { value: 'write_off', label: 'Approved Write-Off' }
];

export const supplierClaimStatusOptions: Array<{ value: SupplierClaimStatus; label: string }> = [
  { value: 'draft', label: 'Draft' },
  { value: 'raised', label: 'Raised' },
  { value: 'acknowledged', label: 'Acknowledged' },
  { value: 'under_review', label: 'Under Review' },
  { value: 'disputed', label: 'Disputed' },
  { value: 'agreed', label: 'Agreed' },
  { value: 'partially_recovered', label: 'Partially Recovered' },
  { value: 'recovered', label: 'Recovered' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'written_off', label: 'Written Off' },
  { value: 'closed', label: 'Closed' }
];

export const escalationLevelOptions: Array<{ value: number; label: string }> = [
  { value: 0, label: 'Level 0 — Buyer / Officer' },
  { value: 1, label: 'Level 1 — Procurement Manager' },
  { value: 2, label: 'Level 2 — Legal Counsel' },
  { value: 3, label: 'Level 3 — External Arbitration' }
];

// Backwards-compatible category options for ProcurementClauseCreate.vue
export const procurementCategoryOptions = procurementCategoriesStore.value.map((c) => ({
  value: String(c.id),
  label: c.name
}));

export const businessContractOwnerOptions = [
  { value: '102', label: 'Dawit Bekele (EMP-0102) • Operations Director' },
  { value: '104', label: 'Tigist Haile (EMP-0104) • Facilities & Services Head' },
  { value: '106', label: 'Selamawit Tadesse (EMP-0106) • IT & Systems Manager' },
  { value: '108', label: 'Bereket Tesfaye (EMP-0108) • Engineering & Projects Lead' }
];

export interface SupplierContactPartyOption {
  value: string;
  label: string;
  supplier_id: number;
  contact_name: string;
  contact_title: string;
}

export const supplierContactPartyOptions: SupplierContactPartyOption[] = [
  {
    value: '701',
    label: 'Klaus Berger — Export Sales Director (Siemens Industrial)',
    supplier_id: 503,
    contact_name: 'Klaus Berger',
    contact_title: 'Export Sales Director'
  },
  {
    value: '702',
    label: 'Dawit Alemu — Managing Director (National Cleaning)',
    supplier_id: 530,
    contact_name: 'Dawit Alemu',
    contact_title: 'Managing Director'
  },
  {
    value: '703',
    label: 'Meron Girma — Enterprise Account Manager (Ethio Telecom)',
    supplier_id: 501,
    contact_name: 'Meron Girma',
    contact_title: 'Enterprise Account Manager'
  },
  {
    value: '704',
    label: 'Hanna Tesfaye — Commercial Lead (Awash Fresh Produce)',
    supplier_id: 520,
    contact_name: 'Hanna Tesfaye',
    contact_title: 'Commercial Lead'
  },
  {
    value: '705',
    label: 'Yonas Bekele — Operations Director (Mohamed Chemical & Hygiene)',
    supplier_id: 535,
    contact_name: 'Yonas Bekele',
    contact_title: 'Operations Director'
  }
];

export function getSupplierContactsForSupplier(
  supplierId: number | string | null | undefined
): SupplierContactPartyOption[] {
  const numId = supplierId ? Number(supplierId) : null;
  if (!numId) return [];
  return supplierContactPartyOptions.filter((c) => c.supplier_id === numId);
}

export const bidSubmissionOptions = [
  {
    value: '1',
    label: 'BID-2026-001 — Siemens Industrial Systems GmbH (RFQ-2026-041)',
    supplier_id: 503,
    currency_id: 1
  },
  {
    value: '2',
    label: 'BID-2026-002 — National Cleaning & Facility Services (RFP-2026-019)',
    supplier_id: 530,
    currency_id: 1
  },
  {
    value: '3',
    label: 'BID-2026-003 — Ethio Telecom (RFQ-2026-052)',
    supplier_id: 501,
    currency_id: 1
  }
];

// ─── Live Dynamic Selectors (Zero Static Mocks; Safe Lazy Store Reads) ───

export function getLiveProcurementUnitOptions(): Array<{ value: string; label: string }> {
  return procurementUnitsStore.value
    .filter((u) => u.state === 'active')
    .map((u) => ({ value: String(u.id), label: u.name }));
}

export function getLiveProcurementCategoryOptions(): Array<{ value: string; label: string }> {
  return procurementCategoriesStore.value
    .filter((c) => c.state === 'active')
    .map((c) => ({ value: String(c.id), label: c.name }));
}

export function getLiveSupplierOptions(): Array<{ value: string; label: string }> {
  return getQualifiedSupplierOptions();
}

export function getLiveCurrencyOptions(): Array<{ value: string; label: string; code: string }> {
  return currencyCatalogue.map((c) => ({ value: String(c.id), label: c.label, code: c.code }));
}

export function getLivePaymentTermOptions(): Array<{ value: string; label: string }> {
  return paymentTermCatalogue.map((t) => ({ value: String(t.id), label: t.label }));
}

export function getLiveMeasurementOptions(): Array<{ value: string; label: string; code: string }> {
  return measurementCatalogue.map((m) => ({ value: String(m.id), label: `${m.code} (${m.label})`, code: m.code }));
}

export function getLiveTaxRateOptions(): Array<{ value: string; label: string; percent: number }> {
  return taxRateCatalogue.map((t) => ({ value: String(t.id), label: t.label, percent: t.percent }));
}

export function getLiveProductOptions(): Array<{ value: string; label: string }> {
  return [
    { value: '', label: 'None (Text Description Only)' },
    ...productCatalogue.map((p) => ({ value: String(p.id), label: `${p.code} — ${p.name}` }))
  ];
}

export function getLiveAwardRecommendationOptions() {
  return awardRecommendationOptions;
}

export interface AwardPrefillLine {
  product_id: string;
  description: string;
  contracted_quantity: number;
  measurement_id: string;
  measurement_unit: string;
  unit_price: number;
  line_value: number;
  tax_rate_id: string;
  lead_time_days: number | null;
}

export interface AwardPrefillMetadata {
  award_number: string;
  title: string;
  contract_type: ContractType;
  supplier_id: string;
  procurement_unit_id: string;
  procurement_category_id: string;
  currency_id: string;
  lines: AwardPrefillLine[];
}

export function getAwardRecommendationPrefill(awardId: string | number): AwardPrefillMetadata | null {
  const numId = Number(awardId);
  if (!numId) return null;
  const opt = awardRecommendationOptions.find((o) => Number(o.value) === numId);
  const awardNumber = opt ? opt.label.split(' — ')[0].trim() : `AWD-${numId}`;

  // Authoritative catalog awards (100% aligned with SUP-501 Ethio Telecom & SUP-503 Siemens AG)
  if (numId === 901) {
    return {
      award_number: awardNumber,
      title: 'Enterprise Fiber Connectivity & Telecom Services',
      contract_type: 'service',
      supplier_id: '501',
      procurement_unit_id: '1',
      procurement_category_id: '50',
      currency_id: '1',
      lines: [
        {
          product_id: '301',
          description: 'Dedicated Fiber Internet Access 500 Mbps Bandwidth',
          contracted_quantity: 12,
          measurement_id: '6',
          measurement_unit: 'MONTH',
          unit_price: 185000,
          line_value: 2220000,
          tax_rate_id: '1',
          lead_time_days: 14
        }
      ]
    };
  }
  if (numId === 902) {
    return {
      award_number: awardNumber,
      title: 'Industrial Hood Dishwasher Supply & Commissioning',
      contract_type: 'supply',
      supplier_id: '503',
      procurement_unit_id: '2',
      procurement_category_id: '20',
      currency_id: '3',
      lines: [
        {
          product_id: '601',
          description: 'Industrial Hood Dishwasher + Site Installation & Testing',
          contracted_quantity: 3,
          measurement_id: '4',
          measurement_unit: 'PCS',
          unit_price: 4733.33,
          line_value: 14199.99,
          tax_rate_id: '2',
          lead_time_days: 55
        }
      ]
    };
  }

  // Fallback: hydrate from linked Purchase Order when available
  const linkedPo = purchaseOrdersStore.value.find((po) => po.award_recommendation_id === numId);
  if (linkedPo) {
    const matchedCurrency = currencyCatalogue.find((c) => c.code === linkedPo.currency_code);
    const poLines: AwardPrefillLine[] = (linkedPo.lines || []).map((l) => {
      const m = measurementCatalogue.find(
        (x) => String(x.id) === String(l.measurement_id) || x.code === l.measurement_unit
      );
      const qty = Number(l.ordered_quantity || 1);
      const price = Number(l.unit_price || 0);
      return {
        product_id: l.product_id ? String(l.product_id) : '',
        description: l.description,
        contracted_quantity: qty,
        measurement_id: m ? String(m.id) : '1',
        measurement_unit: m?.code || l.measurement_unit || 'PCS',
        unit_price: price,
        line_value: Number((qty * price).toFixed(2)),
        tax_rate_id: l.tax_rate_id ? String(l.tax_rate_id) : '1',
        lead_time_days: null
      };
    });
    return {
      award_number: awardNumber,
      title: opt?.label.split(' — ')[1]?.split(' (')[0]?.trim() || `Supply Agreement (${awardNumber})`,
      contract_type: 'supply',
      supplier_id: String(linkedPo.supplier_id),
      procurement_unit_id: String(linkedPo.procurement_unit_id || 2),
      procurement_category_id: String(linkedPo.procurement_category_id || 20),
      currency_id: String(matchedCurrency?.id || 1),
      lines: poLines
    };
  }

  const firstUnit = procurementUnitsStore.value.find((u) => u.state === 'active');
  const firstCat = procurementCategoriesStore.value.find((c) => c.state === 'active');
  return {
    award_number: awardNumber,
    title: opt?.label.split(' — ')[1]?.split(' (')[0]?.trim() || `Procurement Contract (${awardNumber})`,
    contract_type: 'supply',
    supplier_id: '503',
    procurement_unit_id: String(firstUnit?.id ?? 2),
    procurement_category_id: String(firstCat?.id ?? 20),
    currency_id: '1',
    lines: []
  };
}

// ─── Clause Immutability, Placeholders & Mandatory Scope Helpers (procurement-v4.sql:2744, 2749, 2750) ───

export const CLAUSE_PLACEHOLDER_REFERENCE = [
  '{supplier_name}',
  '{contract_value}',
  '{currency}',
  '{effective_from}',
  '{effective_to}',
  '{retention_percent}',
  '{defect_liability_days}',
  '{termination_notice_days}'
] as const;

export interface ClausePlaceholderContext {
  supplier_name?: string;
  contract_value?: string | number;
  currency?: string;
  effective_from?: string;
  effective_to?: string;
  retention_percent?: string | number;
  defect_liability_days?: string | number;
  termination_notice_days?: string | number;
}

export function resolveClausePlaceholders(
  template: string,
  ctx: ClausePlaceholderContext
): string {
  if (!template) return '';
  const map: Record<string, string> = {
    supplier_name: (ctx.supplier_name || '').trim(),
    contract_value:
      ctx.contract_value !== undefined && ctx.contract_value !== null && Number(ctx.contract_value) > 0
        ? Number(ctx.contract_value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
        : '',
    currency: (ctx.currency || '').trim(),
    effective_from: ctx.effective_from ? formatDisplayDate(ctx.effective_from) : '',
    effective_to: ctx.effective_to ? formatDisplayDate(ctx.effective_to) : '',
    retention_percent:
      ctx.retention_percent !== undefined && ctx.retention_percent !== null && Number(ctx.retention_percent) > 0
        ? `${ctx.retention_percent}%`
        : '',
    defect_liability_days:
      ctx.defect_liability_days !== undefined && ctx.defect_liability_days !== null && Number(ctx.defect_liability_days) > 0
        ? `${ctx.defect_liability_days} days`
        : '',
    termination_notice_days:
      ctx.termination_notice_days !== undefined && ctx.termination_notice_days !== null && Number(ctx.termination_notice_days) > 0
        ? `${ctx.termination_notice_days} days`
        : ''
  };

  return template.replace(/\{([a-z_]+)\}/g, (match, key: string) => {
    const val = map[key];
    return val ? val : match;
  });
}

export function extractUnresolvedPlaceholders(text: string): string[] {
  if (!text) return [];
  const matches = text.match(/\{[a-z_]+\}/g) || [];
  return Array.from(new Set(matches));
}

export function getContractsUsingClause(clauseId: number): ProcurementContractRecord[] {
  return procurementContractsStore.value.filter((ct) =>
    (ct.clauses || []).some((cl) => cl.procurement_clause_id === clauseId)
  );
}

export function isClauseVersionUsed(clauseId: number): boolean {
  return getContractsUsingClause(clauseId).length > 0;
}

export function getMatchingMandatoryClauses(
  contractType: ContractType,
  categoryId?: number | string | null,
  asOfDate: string = todayIso()
): ProcurementClauseRecord[] {
  const numCat = categoryId !== undefined && categoryId !== null && String(categoryId) !== ''
    ? Number(categoryId)
    : null;
  const matching = procurementClausesStore.value.filter((cl) => {
    if (cl.state !== 'active' || !cl.is_mandatory) return false;
    // Enforce effective_from / effective_to date window (procurement-v4.sql:2752-2753)
    if (cl.effective_from && cl.effective_from > asOfDate) return false;
    if (cl.effective_to && cl.effective_to < asOfDate) return false;
    const typeOk = cl.contract_type === null || cl.contract_type === contractType;
    const catOk = cl.procurement_category_id === null || (numCat !== null && cl.procurement_category_id === numCat);
    return typeOk && catOk;
  });

  // Deduplicate by clause code keeping the highest active version_number
  const latestByCode = new Map<string, ProcurementClauseRecord>();
  for (const cl of matching) {
    const key = cl.code.toUpperCase();
    const prev = latestByCode.get(key);
    if (!prev || cl.version_number > prev.version_number) {
      latestByCode.set(key, cl);
    }
  }

  return Array.from(latestByCode.values()).sort((a, b) => a.display_order - b.display_order);
}

export function getLivePurchaseOrderOptions(): Array<{ value: string; label: string }> {
  return purchaseOrdersStore.value
    .filter((po) => po.state === 'active' && po.status !== 'cancelled')
    .map((po) => ({
      value: String(po.id),
      label: `${po.order_number} — ${po.supplier_name} (${formatCurrency(po.grand_total, po.currency_code)})`
    }));
}

export function getLiveFrameworkAgreementOptions(): Array<{ value: string; label: string }> {
  return frameworkAgreementsStore.value
    .filter((fa) => fa.state === 'active')
    .map((fa) => ({
      value: String(fa.id),
      label: `${fa.agreement_number} — ${fa.supplier_name}`
    }));
}

export function getLiveGoodsReceiptOptions(): Array<{ value: string; label: string }> {
  return goodsReceiptsStore.value
    .filter((g) => g.state === 'active' && g.status !== 'cancelled')
    .map((g) => ({
      value: String(g.id),
      label: `${g.receipt_number} — ${g.supplier_name} (${g.purchase_order_number})`
    }));
}

export function getLiveGoodsInspectionOptions(): Array<{ value: string; label: string }> {
  return goodsInspectionsStore.value
    .filter((i) => i.state === 'active' && i.status !== 'cancelled')
    .map((i) => ({
      value: String(i.id),
      label: `${i.inspection_number} — ${i.supplier_name} (${i.goods_receipt_number})`
    }));
}

export function getLiveSupplierReturnOptions(): Array<{ value: string; label: string }> {
  return supplierReturnsStore.value
    .filter((r) => r.state === 'active' && r.status !== 'cancelled')
    .map((r) => ({
      value: String(r.id),
      label: `${r.return_number} — ${r.supplier_name} (${r.goods_receipt_number})`
    }));
}

export function getLiveSupplierInvoiceOptions(): Array<{ value: string; label: string }> {
  return supplierInvoicesStore.value
    .filter((i) => i.state === 'active' && i.status !== 'cancelled')
    .map((i) => ({
      value: String(i.id),
      label: `${i.supplier_invoice_number} — ${i.supplier_name} (${formatCurrency(i.grand_total, i.currency_code)})`
    }));
}

export function getLiveActiveGuaranteesForSupplier(supplierId?: number | null): Array<{ value: string; label: string }> {
  return supplierGuaranteesStore.value
    .filter(
      (g) =>
        g.state === 'active' &&
        ['active', 'extended', 'expiring', 'partially_released'].includes(g.status) &&
        (!supplierId || g.supplier_id === supplierId)
    )
    .map((g) => ({
      value: String(g.id),
      label: `${g.guarantee_number} (${g.bank_reference}) — ${formatCurrency(g.guarantee_amount - g.released_amount - g.forfeited_amount, g.currency_code)} available`
    }));
}

export interface SupplierProfileMeta {
  supplier_id: number;
  name: string;
  tin: string;
  vatNumber: string;
  logoUrl?: string;
}

export function getSupplierProfile(supplierId: number | string | null | undefined): SupplierProfileMeta {
  const numId = supplierId ? Number(supplierId) : null;
  const meta = getSupplierMetadata(numId);
  const sup = numId ? suppliersStore.value.find((s) => s.id === numId) : null;
  return {
    supplier_id: numId || 0,
    name: sup?.trade_name || sup?.legal_name || meta.name,
    tin: sup?.tin || meta.tin || '—',
    vatNumber: sup?.vat_registration_number || meta.vatNumber || '—',
    logoUrl: meta.logoUrl
  };
}

// ─── Derived Financial & Variance Calculators (procurement-v4.sql) ───

export function getContractCurrentValue(c: ProcurementContractRecord): number {
  const signedAmendments = (c.amendments || [])
    .filter((a) => a.status === 'signed' && a.state === 'active')
    .sort((a, b) => b.amendment_number - a.amendment_number);
  return signedAmendments.length > 0 ? signedAmendments[0].value_after : c.contract_value;
}

export function getContractConsumedValue(c: ProcurementContractRecord): number {
  return Number((c.lines || []).reduce((sum, l) => sum + Number(l.consumed_value || 0), 0).toFixed(2));
}

export function getContractRetentionHeld(c: ProcurementContractRecord): number {
  const srns = serviceAcceptancesStore.value.filter(
    (s) => s.procurement_contract_id === c.id && s.status === 'approved' && s.state === 'active'
  );
  const fromSrn = srns.reduce((sum, s) => sum + Number(s.retention_amount || 0), 0);
  if (fromSrn > 0) return Number(fromSrn.toFixed(2));
  if (c.retention_percent && c.retention_percent > 0) {
    return Number(((getContractConsumedValue(c) * c.retention_percent) / 100).toFixed(2));
  }
  return 0;
}

export function getAmendmentCumulativeVariancePercent(
  originalContractValue: number,
  valueAfter: number
): number {
  if (!originalContractValue || originalContractValue <= 0) return 0;
  return Number((((valueAfter - originalContractValue) / originalContractValue) * 100).toFixed(2));
}

export function getClaimTotalAmount(claim: Pick<SupplierClaimRecord, 'lines'>): number {
  return Number((claim.lines || []).reduce((sum, l) => sum + Number(l.claimed_amount || 0), 0).toFixed(2));
}

export function getClaimAgreedAmount(claim: Pick<SupplierClaimRecord, 'lines'>): number {
  return Number((claim.lines || []).reduce((sum, l) => sum + Number(l.agreed_amount || 0), 0).toFixed(2));
}

export function getGuaranteeRemainingAmount(g: Pick<SupplierGuaranteeRecord, 'guarantee_amount' | 'released_amount' | 'forfeited_amount'>): number {
  return Number(Math.max(0, g.guarantee_amount - g.released_amount - g.forfeited_amount).toFixed(2));
}

// ─── Formatting & Semantic Badge Mappers ───

export function formatContractTypeLabel(v: ContractType): string {
  return contractTypeOptions.find((o) => o.value === v)?.label || v;
}

export function formatContractStatusLabel(v: ContractStatus): string {
  return contractStatusOptions.find((o) => o.value === v)?.label || v.replace(/_/g, ' ');
}

export function formatTerminationReasonLabel(v?: ContractTerminationReason | null): string {
  if (!v) return '—';
  return contractTerminationReasonOptions.find((o) => o.value === v)?.label || v.replace(/_/g, ' ');
}

export function formatMilestoneStatusLabel(v: ContractMilestoneStatus): string {
  return contractMilestoneStatusOptions.find((o) => o.value === v)?.label || v.replace(/_/g, ' ');
}

export function formatAmendmentTypeLabel(v: ContractAmendmentType): string {
  return contractAmendmentTypeOptions.find((o) => o.value === v)?.label || v;
}

export function formatAmendmentStatusLabel(v: ContractAmendmentStatus): string {
  return contractAmendmentStatusOptions.find((o) => o.value === v)?.label || v;
}

export function formatClauseTypeLabel(v: ClauseType): string {
  return clauseTypeOptions.find((o) => o.value === v)?.label || v;
}

export function formatSignatureMethodLabel(v?: SignatureMethod | null): string {
  if (!v) return '—';
  return signatureMethodOptions.find((o) => o.value === v)?.label || v.replace(/_/g, ' ');
}

export function formatGuaranteeTypeLabel(v: GuaranteeType): string {
  return guaranteeTypeOptions.find((o) => o.value === v)?.label || v.replace(/_/g, ' ');
}

export function formatGuaranteeStatusLabel(v: GuaranteeStatus): string {
  return guaranteeStatusOptions.find((o) => o.value === v)?.label || v.replace(/_/g, ' ');
}

export function formatClaimTypeLabel(v: SupplierClaimType): string {
  return supplierClaimTypeOptions.find((o) => o.value === v)?.label || v.replace(/_/g, ' ');
}

export function formatRecoveryMethodLabel(v?: ClaimRecoveryMethod | null): string {
  if (!v) return '—';
  return claimRecoveryMethodOptions.find((o) => o.value === v)?.label || v.replace(/_/g, ' ');
}

export function formatClaimStatusLabel(v: SupplierClaimStatus): string {
  return supplierClaimStatusOptions.find((o) => o.value === v)?.label || v.replace(/_/g, ' ');
}

export function formatEscalationLabel(level: number): string {
  return escalationLevelOptions.find((o) => o.value === level)?.label || `Level ${level}`;
}

export function getContractStatusBadgeColor(status: ContractStatus): BadgeColor {
  switch (status) {
    case 'active':
    case 'closed':
      return 'success';
    case 'pending_signature':
    case 'under_negotiation':
      return 'indigo';
    case 'draft':
      return 'blue';
    case 'suspended':
    case 'expired':
      return 'warning';
    case 'terminated':
    case 'cancelled':
      return 'error';
    default:
      return 'blue';
  }
}

export function getMilestoneStatusBadgeColor(status: ContractMilestoneStatus): BadgeColor {
  switch (status) {
    case 'accepted':
      return 'success';
    case 'delivered':
    case 'in_progress':
      return 'indigo';
    case 'pending':
      return 'blue';
    case 'overdue':
      return 'warning';
    case 'rejected':
    case 'cancelled':
      return 'error';
    default:
      return 'blue';
  }
}

export function getAmendmentStatusBadgeColor(status: ContractAmendmentStatus): BadgeColor {
  switch (status) {
    case 'signed':
    case 'approved':
      return 'success';
    case 'submitted':
      return 'indigo';
    case 'draft':
      return 'blue';
    case 'rejected':
    case 'cancelled':
      return 'error';
    default:
      return 'blue';
  }
}

export function getGuaranteeStatusBadgeColor(status: GuaranteeStatus): BadgeColor {
  switch (status) {
    case 'active':
    case 'released':
      return 'success';
    case 'extended':
    case 'partially_released':
      return 'indigo';
    case 'pending':
      return 'blue';
    case 'expiring':
    case 'expired':
      return 'warning';
    case 'forfeited':
    case 'cancelled':
      return 'error';
    default:
      return 'blue';
  }
}

export function getClaimStatusBadgeColor(status: SupplierClaimStatus): BadgeColor {
  switch (status) {
    case 'recovered':
    case 'closed':
      return 'success';
    case 'agreed':
    case 'partially_recovered':
      return 'indigo';
    case 'draft':
    case 'raised':
    case 'acknowledged':
      return 'blue';
    case 'under_review':
    case 'written_off':
      return 'warning';
    case 'disputed':
    case 'rejected':
      return 'error';
    default:
      return 'blue';
  }
}

// ─── Seed Data Reconciled 1:1 with procurement-v4.sql Examples ───

export const procurementClausesStore = ref<ProcurementClauseRecord[]>([
  {
    id: 1,
    uuid: 'clause-uuid-1',
    code: 'LD-DELAY',
    title: 'Liquidated Damages for Late Delivery',
    body: 'For each week of unexcused delay beyond the agreed delivery schedule, {supplier_name} shall pay liquidated damages equal to 0.5% of the delayed portion up to a maximum cap of 10% of the contract value ({currency} {contract_value}).',
    is_mandatory: true,
    version_number: 1,
    effective_from: '2026-01-01',
    effective_to: null,
    display_order: 1,
    clause_type: 'penalty',
    contract_type: 'supply',
    procurement_category_id: null,
    procurement_category_name: 'All Categories',
    entity_id: 2,
    state: 'active'
  },
  {
    id: 2,
    uuid: 'clause-uuid-2',
    code: 'FM-STD',
    title: 'Force Majeure',
    body: 'During the validity window ({effective_from} to {effective_to}), neither party nor {supplier_name} shall be liable for failure to perform obligations caused by events beyond reasonable control, provided written notice is served within 7 calendar days.',
    is_mandatory: true,
    version_number: 1,
    effective_from: '2026-01-01',
    effective_to: null,
    display_order: 2,
    clause_type: 'force_majeure',
    contract_type: null,
    procurement_category_id: null,
    procurement_category_name: 'All Categories',
    entity_id: 2,
    state: 'active'
  },
  {
    id: 3,
    uuid: 'clause-uuid-3',
    code: 'DISPUTE-ARB',
    title: 'Arbitration Under Ethiopian Law',
    body: 'Any dispute arising out of or in connection with this Agreement shall be settled amicably within 30 days, failing which it shall be referred to arbitration in Addis Ababa under Ethiopian law.',
    is_mandatory: true,
    version_number: 2,
    effective_from: '2026-01-01',
    effective_to: null,
    display_order: 3,
    clause_type: 'dispute_resolution',
    contract_type: null,
    procurement_category_id: null,
    procurement_category_name: 'All Categories',
    entity_id: 2,
    state: 'active'
  }
]);

export const procurementContractsStore = ref<ProcurementContractRecord[]>([
  {
    id: 900,
    uuid: 'ct-uuid-900',
    contract_number: 'CT-2026-012',
    title: 'Hood Dishwasher Supply & Setup',
    signed_at: '2026-08-26',
    effective_from: '2026-08-26',
    effective_to: '2027-08-25',
    contract_value: 14200.0,
    advance_percent: 30,
    advance_amount: 4260.0,
    retention_percent: 5,
    defect_liability_days: 365,
    defect_liability_ends_at: '2028-08-24',
    auto_renew: false,
    renewal_notice_days: null,
    renewal_notified_at: null,
    termination_notice_days: 30,
    terminated_at: null,
    termination_reason: null,
    closed_at: null,
    contract_type: 'supply',
    termination_reason_lookup_value_id: null,
    procurement_unit_id: 2,
    procurement_unit_name: 'Capital Equipment & Projects Unit',
    procurement_category_id: 20,
    procurement_category_name: 'Kitchen Equipment',
    award_recommendation_id: 1,
    award_recommendation_number: 'AWD-2026-001',
    parent_contract_id: null,
    entity_id: 2,
    supplier_id: 503,
    supplier_name: 'Siemens Industrial Systems GmbH',
    supplier_contact_party_id: 701,
    supplier_contact_name: 'Klaus Berger',
    currency_id: 3,
    currency_code: 'EUR',
    payment_term_id: 6,
    payment_term_name: 'Letter of Credit (L/C)',
    contract_owner_employee_id: 102,
    contract_owner_name: 'Dawit Bekele',
    document_id: 9600,
    status: 'active',
    state: 'active',
    lines: [
      {
        id: 1,
        line_number: 1,
        description: 'Hood Dishwasher + Commissioning',
        contracted_quantity: 3,
        unit_price: 4733.3333,
        line_value: 14200.0,
        consumed_quantity: 0,
        consumed_value: 0,
        lead_time_days: 55,
        procurement_category_id: 20,
        product_id: 601,
        measurement_id: 4,
        measurement_unit: 'PCS',
        tax_rate_id: 2,
        tax_rate_percent: 0,
        state: 'active'
      }
    ],
    milestones: [
      {
        id: 1,
        milestone_number: 1,
        name: 'Delivery to Site',
        description: 'CIF Djibouti & inland delivery to Addis Ababa central warehouse.',
        deliverable: 'Delivery to site',
        planned_date: '2026-10-20',
        revised_date: null,
        actual_date: null,
        milestone_value: 9940.0,
        accepted_value: 0,
        invoiced_value: 0,
        penalty_applied: 0,
        is_payment_trigger: true,
        procurement_contract_line_id: 1,
        status: 'pending',
        state: 'active'
      },
      {
        id: 2,
        milestone_number: 2,
        name: 'Installation & Testing',
        description: 'Mechanical & electrical installation with commissioning sign-off.',
        deliverable: 'Installation + testing',
        planned_date: '2026-11-10',
        revised_date: null,
        actual_date: null,
        milestone_value: 3550.0,
        accepted_value: 0,
        invoiced_value: 0,
        penalty_applied: 0,
        is_payment_trigger: true,
        procurement_contract_line_id: 1,
        status: 'pending',
        state: 'active'
      },
      {
        id: 3,
        milestone_number: 3,
        name: 'Final Acceptance & Retention Release',
        description: 'Defect liability clearance after 12 months operation.',
        deliverable: 'Final acceptance',
        planned_date: '2027-08-25',
        revised_date: null,
        actual_date: null,
        milestone_value: 710.0,
        accepted_value: 0,
        invoiced_value: 0,
        penalty_applied: 0,
        is_payment_trigger: true,
        procurement_contract_line_id: 1,
        status: 'pending',
        state: 'active'
      }
    ],
    amendments: [
      {
        id: 2,
        amendment_number: 1,
        reason: 'Aligned delivery milestone date with vessel sailing schedule.',
        before_snapshot: { contract_value: 14200.0, effective_to: '2027-08-25', line_count: 1 },
        value_before: 14200.0,
        value_after: 14200.0,
        effective_from: '2026-10-15',
        signed_at: '2026-10-14',
        amendment_type: 'milestone',
        document_id: 9610,
        amended_by: 'Dawit Bekele',
        status: 'signed',
        state: 'active'
      }
    ],
    clauses: [
      {
        id: 1,
        clause_number: '7.1',
        title: 'Liquidated Damages for Late Delivery',
        body: 'Negotiated liquidated damages at 0.5% per week capped at 10% of contract value.',
        is_modified: true,
        display_order: 1,
        procurement_clause_id: 1,
        procurement_clause_code: 'LD-DELAY',
        contract_amendment_id: null,
        state: 'active'
      },
      {
        id: 2,
        clause_number: '9.1',
        title: 'Force Majeure',
        body: 'Standard force majeure clause with 7-day written notice.',
        is_modified: false,
        display_order: 2,
        procurement_clause_id: 2,
        procurement_clause_code: 'FM-STD',
        contract_amendment_id: null,
        state: 'active'
      },
      {
        id: 3,
        clause_number: '12',
        title: 'Operator Training on Site',
        body: 'Supplier engineer shall train 6 kitchen technicians during commissioning.',
        is_modified: false,
        display_order: 3,
        procurement_clause_id: null,
        procurement_clause_code: null,
        contract_amendment_id: null,
        state: 'active'
      }
    ],
    signatories: [
      {
        id: 1,
        signing_order: 1,
        signer_name: 'Klaus Berger',
        signer_title: 'Export Sales Director',
        is_required: true,
        signed_at: '2026-08-25T16:40:00',
        signature_reference: 'PORTAL-SIG-8821',
        side: 'supplier',
        signature_method: 'portal_acceptance',
        contract_amendment_id: null,
        supplier_user_id: 503,
        document_attachment_id: 9601,
        state: 'active'
      },
      {
        id: 2,
        signing_order: 2,
        signer_name: 'Hanna Tesfaye',
        signer_title: 'Legal Witness',
        is_required: true,
        signed_at: '2026-08-26T10:15:00',
        signature_reference: 'WET-INK-2026-900',
        side: 'witness',
        signature_method: 'wet_ink',
        contract_amendment_id: null,
        supplier_user_id: null,
        document_attachment_id: 9602,
        state: 'active'
      }
    ],
    approvals: [
      {
        step_order: 1,
        step_name: 'Legal & Commercial Clause Review',
        approver_name: 'Hanna Tesfaye',
        approver_role: 'Legal Counsel',
        status: 'approved',
        decided_at: '2026-08-24 14:20',
        comment: 'Liquidated damages and arbitration clauses verified.'
      },
      {
        step_order: 2,
        step_name: 'Procurement Director Execution Sign-Off',
        approver_name: 'Dawit Bekele',
        approver_role: 'Procurement Director',
        status: 'approved',
        decided_at: '2026-08-26 11:00',
        comment: 'All required signatories executed; contract placed in effect.'
      }
    ]
  },
  {
    id: 901,
    uuid: 'ct-uuid-901',
    contract_number: 'CT-2026-013',
    title: 'Annual Kitchen Sanitization Service',
    signed_at: '2026-06-28',
    effective_from: '2026-07-01',
    effective_to: '2027-06-30',
    contract_value: 1056000.0,
    advance_percent: null,
    advance_amount: 0,
    retention_percent: 5,
    defect_liability_days: 90,
    defect_liability_ends_at: '2027-09-28',
    auto_renew: true,
    renewal_notice_days: 60,
    renewal_notified_at: null,
    termination_notice_days: 30,
    terminated_at: null,
    termination_reason: null,
    closed_at: null,
    contract_type: 'maintenance',
    termination_reason_lookup_value_id: null,
    procurement_unit_id: 2,
    procurement_unit_name: 'Facility & Services Buying Unit',
    procurement_category_id: 30,
    procurement_category_name: 'Cleaning Services',
    award_recommendation_id: null,
    parent_contract_id: null,
    entity_id: 2,
    supplier_id: 530,
    supplier_name: 'National Cleaning & Facility Services',
    supplier_contact_party_id: 702,
    supplier_contact_name: 'Dawit Alemu',
    currency_id: 1,
    currency_code: 'ETB',
    payment_term_id: 3,
    payment_term_name: 'Net 30 Days',
    contract_owner_employee_id: 104,
    contract_owner_name: 'Tigist Haile',
    document_id: 9603,
    status: 'active',
    state: 'active',
    lines: [
      {
        id: 2,
        line_number: 1,
        description: 'Monthly Kitchen Sanitization',
        contracted_quantity: 12,
        unit_price: 88000.0,
        line_value: 1056000.0,
        consumed_quantity: 2,
        consumed_value: 176000.0,
        lead_time_days: null,
        procurement_category_id: 30,
        product_id: 201,
        measurement_id: 6,
        measurement_unit: 'MONTH',
        tax_rate_id: 1,
        tax_rate_percent: 15,
        state: 'active'
      }
    ],
    milestones: [
      {
        id: 4,
        milestone_number: 1,
        name: 'Q1 Kitchen Sanitization Audit',
        description: 'Third-party hygiene verification for Q1.',
        deliverable: 'Q1 hygiene clearance certificate',
        planned_date: '2026-09-30',
        revised_date: null,
        actual_date: '2026-09-29',
        milestone_value: 264000.0,
        accepted_value: 176000.0,
        invoiced_value: 98900.0,
        penalty_applied: 0,
        is_payment_trigger: true,
        procurement_contract_line_id: 2,
        status: 'accepted',
        state: 'active'
      }
    ],
    amendments: [
      {
        id: 1,
        amendment_number: 1,
        reason: 'Added 1-month transitional extension covering peak banquet season.',
        before_snapshot: { contract_value: 1056000.0, effective_to: '2027-06-30', line_count: 1 },
        value_before: 1056000.0,
        value_after: 1144000.0,
        effective_from: '2027-07-01',
        signed_at: '2026-09-10',
        amendment_type: 'duration',
        document_id: 9611,
        amended_by: 'Tigist Haile',
        status: 'signed',
        state: 'active'
      }
    ],
    clauses: [
      {
        id: 4,
        clause_number: '11.1',
        title: 'Arbitration Under Ethiopian Law',
        body: 'Standard arbitration clause in Addis Ababa.',
        is_modified: false,
        display_order: 1,
        procurement_clause_id: 3,
        procurement_clause_code: 'DISPUTE-ARB',
        contract_amendment_id: null,
        state: 'active'
      },
      {
        id: 5,
        clause_number: '14.1',
        title: 'Peak Banquet Season 1-Month Extension Addendum',
        body: 'Extends monthly kitchen sanitization services through July 2027 at the existing monthly rate of ETB 88,000.00.',
        is_modified: true,
        display_order: 2,
        procurement_clause_id: null,
        procurement_clause_code: null,
        contract_amendment_id: 1,
        state: 'active'
      }
    ],
    signatories: [
      {
        id: 3,
        signing_order: 1,
        signer_name: 'Dawit Alemu',
        signer_title: 'Managing Director',
        is_required: true,
        signed_at: '2026-06-28T11:00:00',
        signature_reference: 'WET-INK-2026-901',
        side: 'supplier',
        signature_method: 'wet_ink',
        contract_amendment_id: null,
        supplier_user_id: 530,
        document_attachment_id: 9604,
        state: 'active'
      }
    ],
    approvals: [
      {
        step_order: 1,
        step_name: 'Procurement Director Execution Sign-Off',
        approver_name: 'Dawit Bekele',
        approver_role: 'Procurement Director',
        status: 'approved',
        decided_at: '2026-06-28 15:00',
        comment: 'Executed and active.'
      }
    ]
  },
  {
    id: 902,
    uuid: 'ct-uuid-902',
    contract_number: 'CT-2026-005',
    title: 'Commercial Linen & Laundry Service',
    signed_at: '2026-02-26',
    effective_from: '2026-03-01',
    effective_to: '2027-02-28',
    contract_value: 420000.0,
    advance_percent: null,
    advance_amount: 0,
    retention_percent: null,
    defect_liability_days: null,
    defect_liability_ends_at: null,
    auto_renew: false,
    renewal_notice_days: null,
    renewal_notified_at: null,
    termination_notice_days: 30,
    terminated_at: '2026-09-01',
    termination_reason: 'Repeated SLA breaches on linen turnaround times.',
    closed_at: null,
    contract_type: 'service',
    termination_reason_lookup_value_id: 'non_performance',
    procurement_unit_id: 2,
    procurement_unit_name: 'Facility & Services Buying Unit',
    procurement_category_id: 31,
    procurement_category_name: 'Linen & Laundry Services',
    award_recommendation_id: null,
    parent_contract_id: null,
    entity_id: 2,
    supplier_id: 535,
    supplier_name: 'Mohamed Chemical & Hygiene Products',
    supplier_contact_party_id: null,
    supplier_contact_name: 'Operations Desk',
    currency_id: 1,
    currency_code: 'ETB',
    payment_term_id: 3,
    payment_term_name: 'Net 30 Days',
    contract_owner_employee_id: 104,
    contract_owner_name: 'Tigist Haile',
    document_id: 9605,
    status: 'terminated',
    state: 'active',
    lines: [
      {
        id: 3,
        line_number: 1,
        description: 'Monthly Linen & Laundry Processing',
        contracted_quantity: 12,
        unit_price: 35000.0,
        line_value: 420000.0,
        consumed_quantity: 6,
        consumed_value: 210000.0,
        lead_time_days: null,
        procurement_category_id: 31,
        product_id: null,
        measurement_id: 6,
        measurement_unit: 'MONTH',
        tax_rate_id: 1,
        tax_rate_percent: 15,
        state: 'active'
      }
    ],
    milestones: [],
    amendments: [
      {
        id: 3,
        amendment_number: 1,
        reason: 'Early termination settlement capping contract value at 6 completed months.',
        before_snapshot: { contract_value: 420000.0, effective_to: '2027-02-28', line_count: 1 },
        value_before: 420000.0,
        value_after: 210000.0,
        effective_from: '2026-09-01',
        signed_at: '2026-09-01',
        amendment_type: 'termination',
        document_id: 9612,
        amended_by: 'Dawit Bekele',
        status: 'signed',
        state: 'active'
      }
    ],
    clauses: [],
    signatories: [],
    approvals: [
      {
        step_order: 1,
        step_name: 'Contract Termination Authorization',
        approver_name: 'Dawit Bekele',
        approver_role: 'Procurement Director',
        status: 'approved',
        decided_at: '2026-09-01 10:00',
        comment: 'Terminated for non-performance.'
      }
    ]
  }
]);

export const supplierGuaranteesStore = ref<SupplierGuaranteeRecord[]>([
  {
    id: 1,
    uuid: 'sg-uuid-1',
    guarantee_number: 'BG-2026-001',
    bank_reference: 'CBE/BG/99120',
    issuer_name: 'Commercial Bank of Ethiopia',
    guarantee_amount: 18000.0,
    guarantee_percent: 2,
    issued_at: '2026-08-01',
    valid_from: '2026-08-01',
    valid_to: '2026-11-18',
    claim_deadline: '2026-12-03',
    extension_count: 0,
    released_amount: 18000.0,
    release_condition: 'Release upon contract award and submission of Performance Bond.',
    released_at: '2026-08-27T11:00:00',
    release_reason: 'Contract CT-2026-012 awarded and performance bond CBE/BG/99340 received.',
    forfeited_amount: 0,
    forfeited_at: null,
    forfeiture_reason: null,
    warranty_start_at: null,
    warranty_end_at: null,
    guarantee_type: 'bid_bond',
    procurement_contract_id: null,
    purchase_order_id: null,
    framework_agreement_id: null,
    bid_submission_id: 1,
    bid_submission_number: 'BID-2026-001',
    entity_id: 2,
    supplier_id: 503,
    supplier_name: 'Siemens Industrial Systems GmbH',
    currency_id: 1,
    currency_code: 'ETB',
    bank_guarantee_id: 81001,
    document_id: 9701,
    document_files: [
      {
        id: 9701,
        document_id: 9701,
        file_name: 'CBE_BG_99120_Bid_Bond_Siemens.pdf',
        file_size: 284160,
        mime_type: 'application/pdf',
        uploaded_by: 'Abebe Kebede',
        uploaded_at: '2026-08-01 10:12'
      }
    ],
    released_by: 'Dawit Bekele',
    status: 'released',
    state: 'active',
    approvals: [
      {
        step_order: 1,
        step_name: 'Bank Guarantee Verification',
        approver_name: 'Tigist Haile',
        approver_role: 'Finance Treasury Officer',
        status: 'approved',
        decided_at: '2026-08-02 09:30',
        comment: 'CBE original bond authenticated.'
      }
    ]
  },
  {
    id: 2,
    uuid: 'sg-uuid-2',
    guarantee_number: 'BG-2026-002',
    bank_reference: 'CBE/BG/99340',
    issuer_name: 'Commercial Bank of Ethiopia',
    guarantee_amount: 1420.0,
    guarantee_percent: 10,
    issued_at: '2026-08-26',
    valid_from: '2026-08-26',
    valid_to: '2027-09-25',
    claim_deadline: '2027-10-25',
    extension_count: 0,
    released_amount: 0,
    release_condition: 'Full commissioning and 30 days defect-free operation of all 3 dishwashers under CT-2026-012.',
    released_at: null,
    release_reason: null,
    forfeited_amount: 0,
    forfeited_at: null,
    forfeiture_reason: null,
    warranty_start_at: null,
    warranty_end_at: null,
    guarantee_type: 'performance_bond',
    procurement_contract_id: 900,
    procurement_contract_number: 'CT-2026-012',
    purchase_order_id: null,
    framework_agreement_id: null,
    bid_submission_id: null,
    entity_id: 2,
    supplier_id: 503,
    supplier_name: 'Siemens Industrial Systems GmbH',
    currency_id: 3,
    currency_code: 'EUR',
    bank_guarantee_id: 81002,
    document_id: 9702,
    document_files: [
      {
        id: 9702,
        document_id: 9702,
        file_name: 'CBE_BG_99340_Performance_Bond_CT-2026-012.pdf',
        file_size: 319488,
        mime_type: 'application/pdf',
        uploaded_by: 'Abebe Kebede',
        uploaded_at: '2026-08-26 14:20'
      }
    ],
    released_by: null,
    status: 'active',
    state: 'active',
    approvals: [
      {
        step_order: 1,
        step_name: 'Bank Guarantee Verification',
        approver_name: 'Tigist Haile',
        approver_role: 'Finance Treasury Officer',
        status: 'approved',
        decided_at: '2026-08-27 10:15',
        comment: '10% performance bond verified against CT-2026-012.'
      }
    ]
  },
  {
    id: 3,
    uuid: 'sg-uuid-3',
    guarantee_number: 'BG-2026-003',
    bank_reference: 'AIB/AP/5521',
    issuer_name: 'Awash International Bank',
    guarantee_amount: 4260.0,
    guarantee_percent: 30,
    issued_at: '2026-08-27',
    valid_from: '2026-08-27',
    valid_to: '2026-12-31',
    claim_deadline: '2027-01-15',
    extension_count: 0,
    released_amount: 0,
    release_condition: 'Full settlement of 30% advance payment upon delivery and acceptance of equipment.',
    released_at: null,
    release_reason: null,
    forfeited_amount: 0,
    forfeited_at: null,
    forfeiture_reason: null,
    warranty_start_at: null,
    warranty_end_at: null,
    guarantee_type: 'advance_payment_guarantee',
    procurement_contract_id: 900,
    procurement_contract_number: 'CT-2026-012',
    purchase_order_id: null,
    framework_agreement_id: null,
    bid_submission_id: null,
    entity_id: 2,
    supplier_id: 503,
    supplier_name: 'Siemens Industrial Systems GmbH',
    currency_id: 3,
    currency_code: 'EUR',
    bank_guarantee_id: 81003,
    document_id: 9703,
    document_files: [
      {
        id: 9703,
        document_id: 9703,
        file_name: 'AIB_AP_5521_Advance_Payment_Guarantee.pdf',
        file_size: 268288,
        mime_type: 'application/pdf',
        uploaded_by: 'Abebe Kebede',
        uploaded_at: '2026-08-27 11:05'
      }
    ],
    released_by: null,
    status: 'active',
    state: 'active',
    approvals: [
      {
        step_order: 1,
        step_name: 'Bank Guarantee Verification',
        approver_name: 'Tigist Haile',
        approver_role: 'Finance Treasury Officer',
        status: 'approved',
        decided_at: '2026-08-28 09:00',
        comment: 'Advance payment guarantee verified.'
      }
    ]
  }
]);

export const supplierClaimsStore = ref<SupplierClaimRecord[]>([
  {
    id: 1,
    uuid: 'clm-uuid-1',
    claim_number: 'CLM-2026-18',
    recovered_amount: 1600.0,
    raised_at: '2026-08-05T10:15:00',
    response_due_at: '2026-08-12',
    supplier_responded_at: '2026-08-08T14:00:00',
    supplier_response: 'Accepted responsibility for 50 stale loaves on GRN-9912; issuing credit note.',
    resolved_at: '2026-08-09T16:30:00',
    dispute_note: null,
    escalation_level: 0,
    description: 'Quality rejection of 50 stale white toast loaves identified during gate receipt GRN-9912.',
    resolution_note: 'Recovered via Supplier Credit Note CN-0342.',
    claim_type: 'quality',
    recovery_method: 'credit_note',
    purchase_order_id: 455,
    purchase_order_number: 'PO-2026-0455',
    goods_receipt_id: 1,
    goods_receipt_number: 'GRN-9912',
    goods_inspection_id: null,
    procurement_contract_id: null,
    supplier_guarantee_id: null,
    supplier_return_id: null,
    supplier_invoice_reference_id: 7781,
    supplier_invoice_number: 'INV-7781',
    entity_id: 2,
    supplier_id: 501,
    supplier_name: 'Ethio Telecom',
    currency_id: 1,
    currency_code: 'ETB',
    supplier_debit_note_id: 44101,
    document_id: 9801,
    document_files: [
      {
        id: 9801,
        document_id: 9801,
        file_name: 'CLM-2026-18_Quality_Rejection_GRN-9912_Evidence.pdf',
        file_size: 412672,
        mime_type: 'application/pdf',
        uploaded_by: 'Abebe Kebede',
        uploaded_at: '2026-08-05 10:15'
      }
    ],
    raised_by: 'Abebe Kebede',
    status: 'recovered',
    state: 'active',
    lines: [
      {
        id: 1,
        line_number: 1,
        description: 'Stale loaves rejected on GRN-9912',
        claimed_quantity: 50,
        claimed_amount: 1600.0,
        agreed_quantity: 50,
        agreed_amount: 1600.0,
        supplier_claim_id: 1,
        purchase_order_line_id: 101,
        goods_receipt_line_id: 1,
        product_id: 101,
        measurement_id: 1,
        measurement_unit: 'PCS',
        state: 'active'
      }
    ],
    approvals: [
      {
        step_order: 1,
        step_name: 'Claim Verification & Dispatch',
        approver_name: 'Abebe Kebede',
        approver_role: 'Procurement Officer',
        status: 'approved',
        decided_at: '2026-08-05 10:30',
        comment: 'Issued to supplier with GRN-9912 evidence.'
      }
    ]
  },
  {
    id: 2,
    uuid: 'clm-uuid-2',
    claim_number: 'CLM-2026-22',
    recovered_amount: 8000.0,
    raised_at: '2026-08-22T09:00:00',
    response_due_at: '2026-08-29',
    supplier_responded_at: '2026-08-27T11:20:00',
    supplier_response: 'Agreed to ETB 8,000 liquidated damages deduction for two late instalments.',
    resolved_at: '2026-09-02T13:10:00',
    dispute_note: null,
    escalation_level: 1,
    description: 'Liquidated damages claim for 2 late bakery delivery instalments under PO-2026-0455.',
    resolution_note: 'Deducted ETB 8,000 from August payable run.',
    claim_type: 'late_delivery',
    recovery_method: 'payment_deduction',
    purchase_order_id: 455,
    purchase_order_number: 'PO-2026-0455',
    goods_receipt_id: null,
    goods_inspection_id: null,
    procurement_contract_id: null,
    supplier_guarantee_id: null,
    supplier_return_id: null,
    supplier_invoice_reference_id: null,
    entity_id: 2,
    supplier_id: 501,
    supplier_name: 'Ethio Telecom',
    currency_id: 1,
    currency_code: 'ETB',
    supplier_debit_note_id: 44112,
    document_id: 9802,
    document_files: [
      {
        id: 9802,
        document_id: 9802,
        file_name: 'CLM-2026-22_LD_Calculation_Sheet_PO-0455.pdf',
        file_size: 198400,
        mime_type: 'application/pdf',
        uploaded_by: 'Abebe Kebede',
        uploaded_at: '2026-08-22 09:05'
      }
    ],
    raised_by: 'Abebe Kebede',
    status: 'recovered',
    state: 'active',
    lines: [
      {
        id: 2,
        line_number: 1,
        description: '2 late delivery instalments — Liquidated Damages',
        claimed_quantity: null,
        claimed_amount: 24000.0,
        agreed_quantity: null,
        agreed_amount: 8000.0,
        supplier_claim_id: 2,
        purchase_order_line_id: 101,
        goods_receipt_line_id: null,
        product_id: null,
        measurement_id: null,
        state: 'active'
      }
    ],
    approvals: [
      {
        step_order: 1,
        step_name: 'Procurement Manager Settlement Approval',
        approver_name: 'Dawit Bekele',
        approver_role: 'Procurement Manager',
        status: 'approved',
        decided_at: '2026-08-28 16:00',
        comment: 'Approved ETB 8,000 negotiated settlement.'
      }
    ]
  },
  {
    id: 3,
    uuid: 'clm-uuid-3',
    claim_number: 'CLM-2026-25',
    recovered_amount: 0,
    raised_at: '2026-09-12T11:45:00',
    response_due_at: '2026-09-19',
    supplier_responded_at: null,
    supplier_response: null,
    resolved_at: null,
    dispute_note: null,
    escalation_level: 0,
    description: 'Third-party hood grease re-cleaning cost incurred after failed kitchen hygiene audit under CT-2026-013.',
    resolution_note: null,
    claim_type: 'service_failure',
    recovery_method: null,
    purchase_order_id: 560,
    purchase_order_number: 'PO-2026-0560',
    goods_receipt_id: null,
    goods_inspection_id: null,
    procurement_contract_id: 901,
    procurement_contract_number: 'CT-2026-013',
    supplier_guarantee_id: null,
    supplier_return_id: null,
    supplier_invoice_reference_id: null,
    entity_id: 2,
    supplier_id: 530,
    supplier_name: 'National Cleaning & Facility Services',
    currency_id: 1,
    currency_code: 'ETB',
    supplier_debit_note_id: null,
    document_id: 9803,
    document_files: [
      {
        id: 9803,
        document_id: 9803,
        file_name: 'CLM-2026-25_Hygiene_Audit_ReClean_Invoice.pdf',
        file_size: 356352,
        mime_type: 'application/pdf',
        uploaded_by: 'Tigist Haile',
        uploaded_at: '2026-09-12 11:45'
      }
    ],
    raised_by: 'Tigist Haile',
    status: 'raised',
    state: 'active',
    lines: [
      {
        id: 3,
        line_number: 1,
        description: 'Third-party hood re-clean cost reimbursement',
        claimed_quantity: null,
        claimed_amount: 14000.0,
        agreed_quantity: null,
        agreed_amount: 0,
        supplier_claim_id: 3,
        purchase_order_line_id: 301,
        goods_receipt_line_id: null,
        product_id: null,
        measurement_id: null,
        state: 'active'
      }
    ],
    approvals: [
      {
        step_order: 1,
        step_name: 'Claim Review & Supplier Dispatch',
        approver_name: 'Tigist Haile',
        approver_role: 'Contract Owner',
        status: 'pending',
        comment: 'Awaiting supplier acknowledgment and settlement proposal.'
      }
    ]
  }
]);

// ─── Workflow & Guardrail Actions (Pattern A + procurement-v4.sql) ───

export function decideContractApproval(
  contractId: number,
  decision: 'approved' | 'rejected' | 'returned',
  remark: string,
  actor = 'Dawit Bekele'
): { ok: boolean; error?: string } {
  const c = procurementContractsStore.value.find((r) => r.id === contractId);
  if (!c) return { ok: false, error: 'Contract not found.' };
  if (c.state !== 'active') {
    return { ok: false, error: `Inactive contract ${c.contract_number} cannot be approved or modified.` };
  }
  if (!['draft', 'under_negotiation', 'pending_signature'].includes(c.status)) {
    return {
      ok: false,
      error: `Contract in "${formatContractStatusLabel(c.status)}" status is already finalized and cannot be decided via approval workflow.`
    };
  }

  const trimmedRemark = remark.trim();
  if ((decision === 'rejected' || decision === 'returned') && !trimmedRemark) {
    return {
      ok: false,
      error: decision === 'rejected'
        ? 'A mandatory cancellation reason is required.'
        : 'A return reason is required when returning for commercial negotiation.'
    };
  }

  const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 16);

  if (decision === 'approved') {
    if (c.status === 'pending_signature') {
      const unsignedRequired = (c.signatories || []).filter((s) => s.state === 'active' && s.is_required && !s.signed_at);
      if (unsignedRequired.length > 0) {
        return {
          ok: false,
          error: `Cannot activate contract while ${unsignedRequired.length} required signatory(ies) remain unsigned.`
        };
      }
      c.status = 'active';
      c.signed_at = todayIso();
    } else if (c.status === 'draft' || c.status === 'under_negotiation') {
      c.status = 'pending_signature';
    }
  } else if (decision === 'rejected') {
    c.status = 'cancelled';
  } else {
    c.status = 'under_negotiation';
  }

  // Update the active pending/returned workflow step in place instead of leaving stale pending steps behind
  const targetStep =
    (c.approvals || []).find((a) => a.status === 'pending') ||
    (c.approvals || []).find((a) => a.status === 'returned');

  if (targetStep) {
    targetStep.status = decision;
    targetStep.decided_at = nowStr;
    targetStep.approver_name = actor;
    targetStep.comment = trimmedRemark || `Approved (${formatContractStatusLabel(c.status)}).`;
  } else {
    c.approvals.push({
      step_order: c.approvals.length + 1,
      step_name: decision === 'approved' ? `Workflow Approved (${formatContractStatusLabel(c.status)})` : `Workflow ${decision}`,
      approver_name: actor,
      approver_role: 'Procurement Director',
      status: decision,
      decided_at: nowStr,
      comment: trimmedRemark || `Decision recorded: ${decision}.`
    });
  }

  // If moving into pending_signature and no next pending step exists, queue Execution Sign-Off
  if (decision === 'approved' && c.status === 'pending_signature' && !c.approvals.some((a) => a.status === 'pending')) {
    c.approvals.push({
      step_order: c.approvals.length + 1,
      step_name: 'Procurement Director Execution Sign-Off',
      approver_name: 'Dawit Bekele',
      approver_role: 'Procurement Director',
      status: 'pending'
    });
  }

  return { ok: true };
}

export function createContractAmendment(params: {
  contractId: number;
  amendmentType: ContractAmendmentType;
  valueAfter: number;
  effectiveFrom: string;
  reason: string;
  actor?: string;
  clauseChange?: {
    clause_number: string;
    title: string;
    body: string;
  } | null;
}): { ok: boolean; amendment?: ContractAmendmentRecord; error?: string } {
  const c = procurementContractsStore.value.find((r) => r.id === params.contractId);
  if (!c) return { ok: false, error: 'Contract not found.' };
  if (c.state !== 'active') {
    return { ok: false, error: 'Cannot raise an amendment on an inactive contract.' };
  }
  if (c.status !== 'active') {
    return { ok: false, error: 'Amendments can only be raised on contracts currently In Effect.' };
  }
  const hasPendingAmendment = (c.amendments || []).some(
    (a) => a.state === 'active' && a.status === 'submitted'
  );
  if (hasPendingAmendment) {
    return {
      ok: false,
      error: 'An amendment is already submitted and awaiting approval on this contract. Approve or reject it before raising another.'
    };
  }
  if (!Number.isFinite(params.valueAfter) || params.valueAfter < 0) {
    return { ok: false, error: 'Value after amendment must be 0 or greater.' };
  }
  if (!params.reason.trim()) return { ok: false, error: 'Amendment reason is required.' };
  if (!params.effectiveFrom) return { ok: false, error: 'Effective date is required.' };

  const currentVal = getContractCurrentValue(c);
  const nextNum = (c.amendments || []).reduce((m, a) => Math.max(m, a.amendment_number), 0) + 1;
  const nextId =
    procurementContractsStore.value.flatMap((x) => x.amendments).reduce((m, a) => Math.max(m, a.id), 0) + 1;

  const am: ContractAmendmentRecord = {
    id: nextId,
    uuid: `cta-uuid-${nextId}`,
    amendment_number: nextNum,
    reason: params.reason.trim(),
    before_snapshot: {
      contract_value: currentVal,
      effective_to: c.effective_to,
      line_count: c.lines.length
    },
    value_before: currentVal,
    value_after: Number(params.valueAfter),
    effective_from: params.effectiveFrom,
    signed_at: null,
    amendment_type: params.amendmentType,
    document_id: 9650 + nextId,
    amended_by: params.actor || 'Dawit Bekele',
    status: 'submitted',
    state: 'active'
  };

  c.amendments.unshift(am);

  if (params.clauseChange && params.clauseChange.title.trim() && params.clauseChange.body.trim()) {
    const nextClauseId =
      procurementContractsStore.value.flatMap((x) => x.clauses).reduce((m, cl) => Math.max(m, cl.id), 0) + 1;
    c.clauses.push({
      id: nextClauseId,
      clause_number: params.clauseChange.clause_number.trim() || `${c.clauses.length + 1}.1`,
      title: params.clauseChange.title.trim(),
      body: params.clauseChange.body.trim(),
      is_modified: true,
      display_order: c.clauses.length + 1,
      procurement_clause_id: null,
      procurement_clause_code: null,
      contract_amendment_id: am.id,
      state: 'active'
    });
  }

  return { ok: true, amendment: am };
}

export function approveAndSignAmendment(
  contractId: number,
  amendmentId: number,
  approve: boolean
): { ok: boolean; error?: string } {
  const c = procurementContractsStore.value.find((r) => r.id === contractId);
  if (!c) return { ok: false, error: 'Contract not found.' };
  if (c.state !== 'active' || c.status !== 'active') {
    return { ok: false, error: 'Amendments can only be decided while the contract is active and In Effect.' };
  }
  const am = c.amendments.find((a) => a.id === amendmentId);
  if (!am) return { ok: false, error: 'Amendment not found.' };
  if (am.status !== 'submitted') {
    return { ok: false, error: `Amendment #${am.amendment_number} is already ${formatAmendmentStatusLabel(am.status)}.` };
  }
  if (approve) {
    am.status = 'signed';
    am.signed_at = todayIso();
  } else {
    am.status = 'rejected';
  }
  return { ok: true };
}

export function terminateProcurementContract(
  contractId: number,
  reasonType: ContractTerminationReason,
  reasonDetail: string,
  actor = 'Dawit Bekele'
): { ok: boolean; error?: string } {
  const c = procurementContractsStore.value.find((r) => r.id === contractId);
  if (!c) return { ok: false, error: 'Contract not found.' };
  if (c.state !== 'active') {
    return { ok: false, error: 'Cannot terminate an inactive contract.' };
  }
  if (!['active', 'suspended'].includes(c.status)) {
    return { ok: false, error: `Contracts in "${formatContractStatusLabel(c.status)}" status cannot be terminated.` };
  }
  if (!reasonType) return { ok: false, error: 'Statutory termination reason is required.' };
  if (!reasonDetail.trim()) return { ok: false, error: 'Termination justification detail is required.' };

  c.termination_reason_lookup_value_id = reasonType;
  c.termination_reason = reasonDetail.trim();
  c.terminated_at = todayIso();
  c.status = 'terminated';
  c.approvals.push({
    step_order: c.approvals.length + 1,
    step_name: 'Contract Terminated',
    approver_name: actor,
    approver_role: 'Procurement Director',
    status: 'rejected',
    decided_at: new Date().toISOString().replace('T', ' ').slice(0, 16),
    comment: `${formatTerminationReasonLabel(reasonType)}: ${reasonDetail.trim()}`
  });
  return { ok: true };
}

export function generateNextGuaranteeNumber(): string {
  const year = new Date().getFullYear();
  let maxSeq = 0;
  for (const g of supplierGuaranteesStore.value) {
    const match = g.guarantee_number.match(/(\d+)$/);
    if (match) {
      const seq = Number(match[1]);
      if (Number.isFinite(seq) && seq > maxSeq) maxSeq = seq;
    }
  }
  return `BG-${year}-${String(maxSeq + 1).padStart(3, '0')}`;
}

export function decideGuaranteeApproval(
  guaranteeId: number,
  decision: 'approved' | 'rejected' | 'returned',
  remark: string,
  actor = 'Tigist Haile'
): { ok: boolean; error?: string } {
  const g = supplierGuaranteesStore.value.find((r) => r.id === guaranteeId);
  if (!g) return { ok: false, error: 'Guarantee not found.' };
  if (g.state !== 'active') {
    return { ok: false, error: 'Inactive guarantees cannot be verified or approved.' };
  }
  if (g.status !== 'pending') {
    return { ok: false, error: 'Only pending guarantees can be verified via approval workflow.' };
  }
  if ((decision === 'returned' || decision === 'rejected') && !remark.trim()) {
    return {
      ok: false,
      error:
        decision === 'returned'
          ? 'Please enter a remark explaining what needs re-verification.'
          : 'Please enter a reason before rejecting and cancelling this guarantee.'
    };
  }
  const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 16);
  if (decision === 'approved') {
    g.status = 'active';
  } else if (decision === 'rejected') {
    g.status = 'cancelled';
  }

  const pendingStep = g.approvals.find((a) => a.status === 'pending');
  if (decision === 'returned') {
    g.approvals.push({
      step_order: g.approvals.length + 1,
      step_name: 'Bank Re-check Requested',
      approver_name: actor,
      approver_role: 'Finance Treasury Officer',
      status: 'returned',
      decided_at: nowStr,
      comment: remark.trim()
    });
  } else if (pendingStep) {
    pendingStep.status = decision;
    pendingStep.approver_name = actor;
    pendingStep.decided_at = nowStr;
    pendingStep.comment =
      remark.trim() ||
      (decision === 'approved'
        ? 'Guarantee authenticated with issuing bank and placed In Force.'
        : 'Instrument cancelled during verification.');
  } else {
    g.approvals.push({
      step_order: g.approvals.length + 1,
      step_name:
        decision === 'approved'
          ? 'Guarantee Authenticated & Placed In Force'
          : 'Instrument Cancelled',
      approver_name: actor,
      approver_role: 'Finance Treasury Officer',
      status: decision,
      decided_at: nowStr,
      comment: remark.trim() || `Marked ${decision}.`
    });
  }
  return { ok: true };
}

export function extendSupplierGuarantee(
  guaranteeId: number,
  newValidTo: string,
  newClaimDeadline: string | null,
  actor = 'Dawit Bekele'
): { ok: boolean; error?: string } {
  const g = supplierGuaranteesStore.value.find((r) => r.id === guaranteeId);
  if (!g) return { ok: false, error: 'Guarantee not found.' };
  if (g.state !== 'active') {
    return { ok: false, error: 'Inactive guarantees cannot be extended.' };
  }
  if (!['active', 'expiring', 'extended', 'partially_released'].includes(g.status)) {
    return { ok: false, error: 'Only active or expiring guarantees can be extended.' };
  }
  if (!newValidTo || newValidTo <= g.valid_to) {
    return { ok: false, error: 'New validity end date must be strictly after the current Valid To date.' };
  }
  if (newClaimDeadline && newClaimDeadline < newValidTo) {
    return { ok: false, error: 'Claim deadline must be on or after the new Valid To date.' };
  }
  const previousValidTo = g.valid_to;
  g.valid_to = newValidTo;
  if (newClaimDeadline) g.claim_deadline = newClaimDeadline;
  g.extension_count += 1;
  g.status = 'extended';
  if (!g.extension_history) g.extension_history = [];
  g.extension_history.unshift({
    extended_at: new Date().toISOString().replace('T', ' ').slice(0, 16),
    previous_valid_to: previousValidTo,
    new_valid_to: newValidTo,
    new_claim_deadline: newClaimDeadline,
    actor
  });
  return { ok: true };
}

export function releaseSupplierGuarantee(params: {
  guaranteeId: number;
  releaseAmount: number;
  releaseReason: string;
  releaseConditionVerified: boolean;
  actor?: string;
}): { ok: boolean; error?: string } {
  const g = supplierGuaranteesStore.value.find((r) => r.id === params.guaranteeId);
  if (!g) return { ok: false, error: 'Guarantee not found.' };
  if (g.state !== 'active') {
    return { ok: false, error: 'Inactive guarantees cannot be released.' };
  }
  if (!['active', 'expiring', 'extended', 'partially_released'].includes(g.status)) {
    return { ok: false, error: 'Only in-force guarantees can be released.' };
  }

  // procurement-v4.sql:2984 CHECK: not released while securing contract is active and release_condition is unmet
  if (g.procurement_contract_id) {
    const linkedContract = procurementContractsStore.value.find((c) => c.id === g.procurement_contract_id);
    if (linkedContract && linkedContract.status === 'active' && !params.releaseConditionVerified) {
      return {
        ok: false,
        error: `Blocked: Securing contract ${linkedContract.contract_number} is still In Effect and release condition is unmet.`
      };
    }
  }

  const remaining = getGuaranteeRemainingAmount(g);
  if (!params.releaseAmount || params.releaseAmount <= 0 || params.releaseAmount > remaining + 0.001) {
    return {
      ok: false,
      error: `Release amount must be between 0.01 and remaining balance ${formatCurrency(remaining, g.currency_code)}.`
    };
  }
  if (!params.releaseReason.trim()) {
    return { ok: false, error: 'Release justification reason is required.' };
  }

  g.released_amount = Number((g.released_amount + params.releaseAmount).toFixed(2));
  g.released_at = new Date().toISOString().slice(0, 19);
  g.release_reason = params.releaseReason.trim();
  g.released_by = params.actor || 'Dawit Bekele';
  g.status = getGuaranteeRemainingAmount(g) <= 0.001 ? 'released' : 'partially_released';
  return { ok: true };
}

export function forfeitSupplierGuarantee(params: {
  guaranteeId: number;
  forfeitAmount: number;
  forfeitureReason: string;
}): { ok: boolean; error?: string } {
  const g = supplierGuaranteesStore.value.find((r) => r.id === params.guaranteeId);
  if (!g) return { ok: false, error: 'Guarantee not found.' };
  if (g.state !== 'active') {
    return { ok: false, error: 'Inactive guarantees cannot be forfeited.' };
  }
  if (!['active', 'expiring', 'extended', 'partially_released'].includes(g.status)) {
    return { ok: false, error: 'Only in-force guarantees can be forfeited.' };
  }
  const remaining = getGuaranteeRemainingAmount(g);
  if (!params.forfeitAmount || params.forfeitAmount <= 0 || params.forfeitAmount > remaining + 0.001) {
    return { ok: false, error: `Forfeiture amount cannot exceed remaining balance ${formatCurrency(remaining, g.currency_code)}.` };
  }
  if (!params.forfeitureReason.trim()) {
    return { ok: false, error: 'Forfeiture justification reason is required.' };
  }
  g.forfeited_amount = Number((g.forfeited_amount + params.forfeitAmount).toFixed(2));
  g.forfeited_at = new Date().toISOString().slice(0, 19);
  g.forfeiture_reason = params.forfeitureReason.trim();
  g.status = 'forfeited';
  return { ok: true };
}

export function generateNextClaimNumber(): string {
  const year = new Date().getFullYear();
  let maxSeq = 0;
  for (const c of supplierClaimsStore.value) {
    const match = c.claim_number.match(/(\d+)$/);
    if (match) {
      const seq = Number(match[1]);
      if (Number.isFinite(seq) && seq > maxSeq) maxSeq = seq;
    }
  }
  return `CLM-${year}-${String(maxSeq + 1).padStart(2, '0')}`;
}

export function decideClaimApproval(
  claimId: number,
  decision: 'approved' | 'rejected' | 'returned',
  remark: string,
  actor = 'Dawit Bekele'
): { ok: boolean; error?: string } {
  const clm = supplierClaimsStore.value.find((r) => r.id === claimId);
  if (!clm) return { ok: false, error: 'Supplier claim not found.' };
  if (clm.state !== 'active') {
    return { ok: false, error: 'Inactive supplier claims cannot be processed in workflow.' };
  }
  if (!['draft', 'raised', 'acknowledged'].includes(clm.status)) {
    return { ok: false, error: 'This claim is past initial approval review. Use Negotiation or Recovery actions.' };
  }
  if ((decision === 'returned' || decision === 'rejected') && !remark.trim()) {
    return {
      ok: false,
      error:
        decision === 'returned'
          ? 'Please enter a remark explaining what needs review.'
          : 'Please enter a mandatory reason before rejecting this claim.'
    };
  }
  const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 16);

  if (decision === 'approved') {
    if (clm.status === 'draft') clm.status = 'raised';
    else if (clm.status === 'raised') clm.status = 'acknowledged';
    else if (clm.status === 'acknowledged') clm.status = 'under_review';
  } else if (decision === 'rejected') {
    clm.status = 'rejected';
    clm.resolved_at = new Date().toISOString().slice(0, 19);
  } else {
    clm.status = 'under_review';
  }

  const pendingStep = clm.approvals.find((a) => a.status === 'pending');
  if (pendingStep && decision !== 'returned') {
    pendingStep.status = decision;
    pendingStep.step_name = `Claim ${formatClaimStatusLabel(clm.status)}`;
    pendingStep.approver_name = actor;
    pendingStep.decided_at = nowStr;
    pendingStep.comment = remark.trim() || `Updated to ${formatClaimStatusLabel(clm.status)}.`;
  } else {
    clm.approvals.push({
      step_order: clm.approvals.length + 1,
      step_name:
        decision === 'returned'
          ? 'Returned for Claim Evidence Review'
          : `Claim ${formatClaimStatusLabel(clm.status)}`,
      approver_name: actor,
      approver_role: 'Procurement Manager',
      status: decision,
      decided_at: nowStr,
      comment: remark.trim() || `Updated to ${formatClaimStatusLabel(clm.status)}.`
    });
  }
  return { ok: true };
}

export function logSupplierClaimNegotiation(params: {
  claimId: number;
  agreedAmount: number;
  supplierResponse: string;
  markDisputed?: boolean;
  disputeNote?: string;
  escalationLevel?: 0 | 1 | 2 | 3;
}): { ok: boolean; error?: string } {
  const clm = supplierClaimsStore.value.find((r) => r.id === params.claimId);
  if (!clm) return { ok: false, error: 'Claim not found.' };
  if (clm.state !== 'active') {
    return { ok: false, error: 'Inactive claims cannot be negotiated.' };
  }
  if (!['raised', 'acknowledged', 'under_review', 'disputed', 'agreed'].includes(clm.status)) {
    return { ok: false, error: 'Only open claims can record supplier negotiations.' };
  }
  if (!params.supplierResponse.trim()) {
    return { ok: false, error: 'Supplier response summary is required.' };
  }
  const totalClaimed = getClaimTotalAmount(clm);
  if (!Number.isFinite(params.agreedAmount) || params.agreedAmount < 0 || params.agreedAmount > totalClaimed + 0.001) {
    return {
      ok: false,
      error: `Agreed amount must be between 0 and total claimed amount (${formatCurrency(totalClaimed, clm.currency_code)}).`
    };
  }
  if (params.markDisputed && !(params.disputeNote || '').trim()) {
    return { ok: false, error: 'Dispute note is required when flagging a claim as Disputed.' };
  }

  clm.supplier_responded_at = new Date().toISOString().slice(0, 19);
  clm.supplier_response = params.supplierResponse.trim() || null;
  if (params.escalationLevel !== undefined) clm.escalation_level = params.escalationLevel;

  // Distribute agreed_amount proportionally across lines (since v4 sums agreed_amount from lines)
  if (clm.lines.length > 0 && totalClaimed > 0) {
    let remaining = Number(params.agreedAmount.toFixed(2));
    clm.lines.forEach((line, idx) => {
      if (idx === clm.lines.length - 1) {
        line.agreed_amount = Number(Math.max(0, remaining).toFixed(2));
      } else {
        const share = Number(((line.claimed_amount / totalClaimed) * params.agreedAmount).toFixed(2));
        line.agreed_amount = share;
        remaining -= share;
      }
      if (line.claimed_quantity && line.claimed_amount > 0) {
        line.agreed_quantity = Number(((line.agreed_amount / line.claimed_amount) * line.claimed_quantity).toFixed(2));
      }
    });
  }

  if (params.markDisputed) {
    clm.status = 'disputed';
    clm.dispute_note = (params.disputeNote || '').trim();
  } else {
    clm.dispute_note = null;
    clm.status = params.agreedAmount > 0 ? 'agreed' : 'under_review';
  }
  return { ok: true };
}

export function recordSupplierClaimRecovery(params: {
  claimId: number;
  recoveryAmount: number;
  recoveryMethod: ClaimRecoveryMethod;
  resolutionNote: string;
  supplierGuaranteeId?: number | null;
}): { ok: boolean; error?: string } {
  const clm = supplierClaimsStore.value.find((r) => r.id === params.claimId);
  if (!clm) return { ok: false, error: 'Claim not found.' };
  if (clm.state !== 'active') {
    return { ok: false, error: 'Inactive claims cannot record financial recovery.' };
  }
  if (!['agreed', 'partially_recovered', 'under_review', 'disputed'].includes(clm.status)) {
    return { ok: false, error: 'This claim cannot record recovery in its current status.' };
  }
  const agreedTotal = getClaimAgreedAmount(clm);
  if (params.recoveryMethod !== 'write_off' && agreedTotal <= 0) {
    return { ok: false, error: 'Log supplier negotiation & agreed amount before recording recovery.' };
  }
  if (!params.resolutionNote.trim()) {
    return { ok: false, error: 'Resolution note is required.' };
  }
  if (params.recoveryMethod === 'bond_forfeiture' && !params.supplierGuaranteeId) {
    return { ok: false, error: 'Bond forfeiture requires selecting an active Supplier Guarantee.' };
  }

  if (params.recoveryMethod === 'write_off') {
    clm.recovery_method = 'write_off';
    clm.resolution_note = params.resolutionNote.trim();
    clm.resolved_at = new Date().toISOString().slice(0, 19);
    clm.status = 'written_off';
    return { ok: true };
  }

  const remainingAgreed = Number(Math.max(0, agreedTotal - clm.recovered_amount).toFixed(2));
  if (!Number.isFinite(params.recoveryAmount) || params.recoveryAmount <= 0 || params.recoveryAmount > remainingAgreed + 0.001) {
    return {
      ok: false,
      error: `Recovery amount must be > 0 and cannot exceed remaining agreed balance (${formatCurrency(remainingAgreed, clm.currency_code)}).`
    };
  }

  if (params.recoveryMethod === 'bond_forfeiture' && params.supplierGuaranteeId) {
    const bondRes = forfeitSupplierGuarantee({
      guaranteeId: params.supplierGuaranteeId,
      forfeitAmount: params.recoveryAmount,
      forfeitureReason: `Called for Supplier Claim ${clm.claim_number}: ${params.resolutionNote.trim()}`
    });
    if (!bondRes.ok) {
      return { ok: false, error: bondRes.error || 'Could not call linked Supplier Guarantee bond.' };
    }
    clm.supplier_guarantee_id = params.supplierGuaranteeId;
    const g = supplierGuaranteesStore.value.find((x) => x.id === params.supplierGuaranteeId);
    clm.supplier_guarantee_number = g?.guarantee_number || null;
  }

  clm.recovered_amount = Number((clm.recovered_amount + params.recoveryAmount).toFixed(2));
  clm.recovery_method = params.recoveryMethod;
  clm.resolution_note = params.resolutionNote.trim();

  if (clm.recovered_amount >= agreedTotal - 0.001) {
    clm.status = 'recovered';
    clm.resolved_at = new Date().toISOString().slice(0, 19);
  } else {
    clm.status = 'partially_recovered';
  }
  return { ok: true };
}
