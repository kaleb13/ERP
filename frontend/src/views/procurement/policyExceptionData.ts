import { ref } from 'vue';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';

// ─── Lookup Enums (Designer 1 - Procurement-v4.sql L146–149 & #6 ProcurementPolicyException) ───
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

export type ExceptionSourceKind = 'requisition' | 'rfq' | 'purchase_order';

export interface ProcurementPolicyExceptionRecord {
  id: number;
  uuid: string;
  exception_number: string;
  exception_type_lookup_value_id: PolicyExceptionType;
  source_kind: ExceptionSourceKind;
  purchase_requisition_id: number | null;
  rfq_id: number | null;
  purchase_order_id: number | null;
  source_document_number: string;
  source_document_title: string;
  requested_amount: number | null;
  available_amount: number | null;
  currency_id: string;
  justification: string;
  expires_at: string | null; // YYYY-MM-DD or null (single document only)
  supplier_id: string | null;
  budget_line_id: string | null;
  entity_id: string;
  requester_name: string;
  requester_role: string;
  requester_avatar: string;
  submitted_at: string;
  approved_at: string | null;
  decision_note: string;
  policy_exception_status_lookup_value_id: PolicyExceptionStatus;
  state: 'active' | 'inactive';
}

export const policyExceptionTypeOptions = [
  { value: 'over_budget', label: 'Over Budget Waiver' },
  { value: 'unplanned_purchase', label: 'Unplanned Purchase' },
  { value: 'threshold_override', label: 'Threshold Override' },
  { value: 'single_source', label: 'Single Source Justification' },
  { value: 'below_minimum_quotations', label: 'Below Minimum Quotations' },
  { value: 'sod_override', label: 'Segregation of Duties Override' },
  { value: 'unqualified_supplier', label: 'Unqualified Supplier Waiver' },
  { value: 'missing_document', label: 'Missing Document Waiver' },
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

export const exceptionSourceKindOptions = [
  { value: 'requisition', label: 'Purchase Requisition' },
  { value: 'rfq', label: 'RFQ / Tender' },
  { value: 'purchase_order', label: 'Purchase Order' }
];

export const getExceptionTypeLabel = (v: PolicyExceptionType) =>
  policyExceptionTypeOptions.find((o) => o.value === v)?.label ?? v;

export const getExceptionTypeColor = (v: PolicyExceptionType): BadgeColor => {
  switch (v) {
    case 'over_budget':
    case 'threshold_override':
    case 'missing_document':
      return 'warning';
    case 'unplanned_purchase':
    case 'single_source':
      return 'indigo';
    case 'below_minimum_quotations':
    case 'late_approval':
      return 'blue';
    case 'unqualified_supplier':
      return 'purple';
    case 'sod_override':
    case 'backdated_document':
      return 'error';
    default:
      return 'blue';
  }
};

export const getExceptionStatusLabel = (v: PolicyExceptionStatus) =>
  policyExceptionStatusOptions.find((o) => o.value === v)?.label ?? v;

export const getExceptionStatusColor = (v: PolicyExceptionStatus): BadgeColor => {
  switch (v) {
    case 'approved':
      return 'success';
    case 'submitted':
      return 'warning';
    case 'rejected':
    case 'cancelled':
      return 'error';
    case 'draft':
      return 'indigo';
    case 'expired':
    default:
      return 'gray';
  }
};

export const generateExceptionNumber = () => {
  const maxNum = policyExceptionsStore.value.reduce((acc, item) => {
    const m = item.exception_number.match(/(\d+)$/);
    return m ? Math.max(acc, Number(m[1])) : acc;
  }, 14);
  return `PEX-${String(maxNum + 1).padStart(4, '0')}`;
};

// ─── Seed Store Data (matching procurement-v4.sql #6 lines 2103–2107) ────────
export const policyExceptionsStore = ref<ProcurementPolicyExceptionRecord[]>([
  {
    id: 1,
    uuid: 'pex-1',
    exception_number: 'PEX-0012',
    exception_type_lookup_value_id: 'over_budget',
    source_kind: 'requisition',
    purchase_requisition_id: 4140,
    rfq_id: null,
    purchase_order_id: null,
    source_document_number: 'PR-4140',
    source_document_title: 'Hood Dishwashers',
    requested_amount: 900000,
    available_amount: 760000,
    currency_id: 'ETB',
    justification:
      'Vendor import quote reflects 18% FX revision since FY26 CapEx budget lock. Delaying replacement risks banquet kitchen downtime during December peak.',
    expires_at: null,
    supplier_id: 'SUP-503',
    budget_line_id: 'BL-6204',
    entity_id: 'ENT-SA',
    requester_name: 'Dawit Tadesse',
    requester_role: 'Chief Facility Engineer',
    requester_avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=160&h=160&fit=crop&crop=faces',
    submitted_at: '2026-11-23 11:20',
    approved_at: '2026-11-24 09:40',
    decision_note: 'FX variance verified against commercial invoice quotation; approved against Q4 CapEx reserve.',
    policy_exception_status_lookup_value_id: 'approved',
    state: 'active'
  },
  {
    id: 2,
    uuid: 'pex-2',
    exception_number: 'PEX-0013',
    exception_type_lookup_value_id: 'unplanned_purchase',
    source_kind: 'requisition',
    purchase_requisition_id: 4145,
    rfq_id: null,
    purchase_order_id: null,
    source_document_number: 'PR-4145',
    source_document_title: 'Chiller Compressor Service',
    requested_amount: 145000,
    available_amount: 195000,
    currency_id: 'ETB',
    justification:
      'Unplanned mechanical failure in Cold Room compressor bearing. Immediate overhaul required to protect ETB 1.2M perishable inventory.',
    expires_at: '2026-12-05',
    supplier_id: null,
    budget_line_id: 'BL-5420',
    entity_id: 'ENT-SA',
    requester_name: 'Dawit Tadesse',
    requester_role: 'Chief Facility Engineer',
    requester_avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=160&h=160&fit=crop&crop=faces',
    submitted_at: '2026-11-24 14:30',
    approved_at: null,
    decision_note: '',
    policy_exception_status_lookup_value_id: 'submitted',
    state: 'active'
  },
  {
    id: 3,
    uuid: 'pex-3',
    exception_number: 'PEX-0014',
    exception_type_lookup_value_id: 'below_minimum_quotations',
    source_kind: 'rfq',
    purchase_requisition_id: null,
    rfq_id: 2114,
    purchase_order_id: null,
    source_document_number: 'RFQ-2026-0114',
    source_document_title: 'Kitchen Hood Dishwashers',
    requested_amount: 900000,
    available_amount: 900000,
    currency_id: 'ETB',
    justification:
      'Only 2 of 3 invited OEM suppliers submitted compliant bids before closing; lowest evaluated quote matches engineering estimate.',
    expires_at: null,
    supplier_id: 'SUP-503',
    budget_line_id: 'BL-5101',
    entity_id: 'ENT-SA',
    requester_name: 'Hanna Girma',
    requester_role: 'Senior Procurement Buyer',
    requester_avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=160&h=160&fit=crop&crop=faces',
    submitted_at: '2026-08-08 16:00',
    approved_at: '2026-08-09 08:30',
    decision_note: 'Market benchmark confirmed; waiver granted for 2-quote evaluation.',
    policy_exception_status_lookup_value_id: 'approved',
    state: 'active'
  }
]);

export const getPolicyExceptionForRequisition = (prId: number) =>
  policyExceptionsStore.value.find(
    (e) => e.purchase_requisition_id === prId && e.state === 'active'
  ) ?? null;

export const getPolicyExceptionForRfq = (rfqId: number) =>
  policyExceptionsStore.value.find(
    (e) => e.rfq_id === rfqId && e.state === 'active'
  ) ?? null;
