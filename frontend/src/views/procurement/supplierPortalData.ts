import { ref, computed, watch } from 'vue';
import { suppliersStore } from './supplierData';
import { activePortalSupplierId as sourcingPortalSupplierCode } from './sourcingData';

/**
 * Unified Supplier Portal Store
 * Schema coverage across procurement-v4.sql:
 * - #3 SupplierRegistration / Qualification / User / ChangeRequest / Verification
 * - #5 RFQ / BidSubmission / SupplierQuotation / Clarification (linked live via sourcingData.ts)
 * - #6 PurchaseOrder / PurchaseOrderEvent / FrameworkAgreement
 * - #7 DeliveryNotice / GoodsReceipt / GoodsInspection / ServiceAcceptance / SupplierReturn
 * - #8 SupplierInvoiceReference / InvoiceMatch / MatchException / ApHandover
 * - #9 ProcurementContract / ContractMilestone / SupplierGuarantee / SupplierClaim
 * - #10 ImportShipment / ImportDocument
 * - #11 SupplierScorecard / SupplierImprovementAction (linked live via supplierPerformanceData.ts)
 */

export type PortalNotifCategory =
  | 'invitation'
  | 'addendum'
  | 'clarification'
  | 'po'
  | 'delivery'
  | 'invoice'
  | 'return'
  | 'claim'
  | 'guarantee'
  | 'performance'
  | 'verification';

export type PortalDetailKind =
  | 'po'
  | 'notice'
  | 'return'
  | 'receipt'
  | 'shipment'
  | 'invoice'
  | 'contract'
  | 'framework'
  | 'guarantee'
  | 'claim'
  | 'request'
  | 'action';

export interface PortalNotification {
  id: number;
  supplier_id: number;
  title: string;
  message: string;
  category: PortalNotifCategory;
  timestamp: string;
  unread: boolean;
  targetRoute: string;
  openKind?: PortalDetailKind;
  openId?: number;
}

// #3 Verification Progress (SupplierRegistration + SupplierQualification)
export type VerificationStage =
  | 'application'
  | 'contact_otp'
  | 'compliance_review'
  | 'verified'
  | 'renewal_due'
  | 'returned';

export interface SupplierVerificationRecord {
  supplier_id: number;
  registration_number: string;
  stage: VerificationStage;
  email_verified_at: string | null;
  phone_verified_at: string | null;
  submitted_at: string;
  reviewed_by: string | null;
  officer_note: string;
  renewal_due_date: string | null;
}

// #6 PurchaseOrder + PurchaseOrderEvent
export type PortalPoStatus = 'issued' | 'acknowledged' | 'change_requested' | 'in_delivery' | 'completed';

export interface PortalPurchaseOrder {
  id: number;
  po_number: string;
  supplier_id: number;
  title: string;
  issued_at: string;
  expected_delivery_date: string;
  total_amount: number;
  currency_id: string;
  delivery_location: string;
  lines_count: number;
  received_pct: number;
  status: PortalPoStatus;
  supplier_promised_date: string | null;
  supplier_note: string;
}

// #6 FrameworkAgreement & FrameworkAgreementLine (procurement-v4.sql L1769–1833)
export type FrameworkAgreementType = 'quantity_contract' | 'rate_contract' | 'value_contract';

export interface PortalFrameworkAgreementLine {
  line_number: number;
  description: string;
  agreed_unit_price: number;
  minimum_quantity: number | null;
  maximum_quantity: number | null;
  committed_quantity: number | null;
  consumed_quantity: number;
  lead_time_days: number | null;
  measurement_id: string;
}

export interface PortalFrameworkAgreement {
  id: number;
  agreement_number: string;
  supplier_id: number;
  title: string;
  agreement_type: FrameworkAgreementType;
  valid_from: string;
  valid_to: string;
  ceiling_amount: number;
  ceiling_quantity: number | null;
  utilized_amount: number;
  minimum_call_off_amount: number | null;
  maximum_call_off_amount: number | null;
  price_revision_allowed: boolean;
  price_revision_note: string;
  auto_renew: boolean;
  renewal_notice_days: number | null;
  terms: string;
  procurement_unit: string;
  procurement_category: string;
  payment_term: string;
  award_recommendation_ref: string | null;
  contract_ref: string | null;
  currency_id: string;
  status: 'active' | 'expiring_soon' | 'exhausted';
  lines: PortalFrameworkAgreementLine[];
}

// #7 DeliveryNotice (ASN)
export interface SupplierDeliveryNotice {
  id: number;
  notice_number: string;
  supplier_id: number;
  purchase_order_number: string;
  dispatch_date: string;
  expected_arrival_date: string;
  carrier_vehicle: string;
  waybill_reference: string;
  items_summary: string;
  dispatched_qty: number;
  uom: string;
  status: 'draft' | 'dispatched' | 'in_transit' | 'received';
  // DeliveryNotice (#7) extended columns
  supplier_notice_number?: string;
  driver_name?: string;
  driver_phone?: string;
  notes?: string;
  lines?: DeliveryNoticeLineRow[];
}

// #7 DeliveryNoticeLine — announced quantity per purchase order line
export interface DeliveryNoticeLineRow {
  po_line_id: number;
  description: string;
  announced_qty: number;
  batch_number: string;
  expiry_date: string | null;
  uom: string;
}

// #6 PurchaseOrderLine (supplier-visible view)
export interface PortalPoLine {
  id: number;
  line_number: number;
  description: string;
  ordered_qty: number;
  delivered_qty: number;
  uom: string;
}

// #7 GoodsReceipt / GoodsInspection / ServiceAcceptance
export interface PortalReceiptInspection {
  id: number;
  ref_number: string;
  kind: 'GRN' | 'Service Acceptance';
  supplier_id: number;
  purchase_order_number: string;
  received_at: string;
  summary: string;
  delivered_qty: number;
  received_qty: number;
  accepted_qty: number;
  uom: string;
  verdict: 'passed' | 'concession' | 'partial_reject' | 'pending';
  note: string;
}

// #7 SupplierReturn (RTV)
export interface SupplierReturnRecord {
  id: number;
  return_number: string;
  supplier_id: number;
  purchase_order_number: string;
  grn_number: string;
  return_date: string;
  reason: string;
  returned_qty: number;
  uom: string;
  return_value: number;
  currency_id: string;
  credit_note_ref: string | null;
  status: 'issued' | 'picked_up' | 'credited' | 'disputed';
}

// #8 SupplierInvoiceReference + InvoiceMatch + MatchException + ApHandover
export interface PortalSupplierInvoice {
  id: number;
  reference_number?: string;
  invoice_number: string;
  supplier_id: number;
  purchase_order_number: string;
  invoice_type?: 'standard' | 'credit_note' | 'debit_note' | 'advance';
  fiscal_invoice_number?: string;
  invoice_date: string;
  due_date: string;
  subtotal?: number;
  vat_amount?: number;
  withholding_amount?: number;
  amount: number;
  currency_id: string;
  attachment_ref?: string;
  notes?: string;
  // Buyer / system-computed matching fields (read-only on the supplier portal)
  match_type: '2-Way' | '3-Way';
  match_verdict: 'pending_match' | 'matched' | 'exception_hold';
  exception_note: string;
  ap_handover_ref: string | null;
  payment_status: 'under_review' | 'on_hold' | 'handed_over' | 'paid';
}

// #9 ProcurementContract + Lines + Milestones + Amendments + Clauses + Signatories
export type ContractTypeKey = 'supply' | 'service' | 'maintenance' | 'works';

export interface PortalContractLine {
  line_number: number;
  description: string;
  contracted_quantity: number | null;
  unit_price: number | null;
  line_value: number;
  consumed_quantity: number;
  consumed_value: number;
  lead_time_days: number | null;
  measurement_id: string;
}

export interface PortalContractMilestone {
  id: number;
  milestone_number?: number;
  title: string;
  deliverable?: string;
  due_date: string;
  revised_date?: string | null;
  actual_date?: string | null;
  amount: number;
  accepted_value?: number;
  invoiced_value?: number;
  penalty_applied?: number;
  is_payment_trigger?: boolean;
  status: 'upcoming' | 'ready_for_acceptance' | 'accepted' | 'invoiced';
}

export interface PortalContractAmendment {
  amendment_number: number;
  amendment_type: 'value' | 'duration' | 'scope' | 'milestone' | 'terms';
  reason: string;
  value_before: number;
  value_after: number;
  effective_from: string;
  signed_at: string | null;
  status: 'signed' | 'pending_signature';
}

export interface PortalContractClause {
  clause_number: string;
  title: string;
  body: string;
  is_modified: boolean;
}

export interface PortalContractSignatory {
  side: 'supplier' | 'witness';
  signer_name: string;
  signer_title: string;
  signature_method: 'portal_acceptance' | 'wet_ink' | 'digital_certificate';
  signed_at: string | null;
  signature_reference: string;
}

export interface PortalContract {
  id: number;
  contract_number: string;
  supplier_id: number;
  title: string;
  contract_type: ContractTypeKey;
  signed_at: string | null;
  start_date: string;
  end_date: string;
  total_value: number;
  advance_percent: number | null;
  advance_amount: number;
  retention_percent: number | null;
  defect_liability_days: number | null;
  defect_liability_ends_at: string | null;
  auto_renew: boolean;
  renewal_notice_days: number | null;
  termination_notice_days: number | null;
  procurement_unit: string;
  procurement_category: string;
  award_recommendation_ref: string | null;
  parent_contract_ref: string | null;
  supplier_contact: string;
  payment_term: string;
  contract_owner: string;
  currency_id: string;
  status: 'active' | 'expiring_soon' | 'pending_signature';
  lines: PortalContractLine[];
  milestones: PortalContractMilestone[];
  amendments: PortalContractAmendment[];
  clauses: PortalContractClause[];
  signatories: PortalContractSignatory[];
}

// #9 SupplierGuarantee
export interface PortalGuarantee {
  id: number;
  guarantee_number: string;
  supplier_id: number;
  guarantee_type: 'Performance Bond' | 'Advance Payment' | 'Bid Security' | 'Retention';
  issuing_bank: string;
  reference_doc: string;
  amount: number;
  currency_id: string;
  valid_to: string;
  status: 'active' | 'expiring_soon' | 'released';
}

// #9 SupplierClaim
export interface PortalClaim {
  id: number;
  claim_number: string;
  supplier_id: number;
  source_ref: string;
  raised_at: string;
  reason: string;
  claimed_amount: number;
  agreed_amount: number | null;
  recovered_amount: number;
  currency_id: string;
  status: 'open' | 'under_review' | 'agreed' | 'disputed' | 'settled';
  supplier_response: string;
}

// #10 ImportShipment + ImportDocument
export interface PortalImportDocument {
  id: number;
  doc_type: string;
  reference: string;
  scan_uploaded: boolean;
  original_received: boolean;
  courier_tracking: string;
}

export interface PortalImportShipment {
  id: number;
  shipment_number: string;
  supplier_id: number;
  lc_reference: string;
  po_numbers: string;
  incoterm: string;
  port_of_loading: string;
  port_of_discharge: string;
  eta_date: string;
  vessel_ref: string;
  status: 'booked' | 'in_transit' | 'at_port' | 'customs_cleared';
  documents: PortalImportDocument[];
}

export const portalUserProfile = {
  name: 'Abebe Kebede',
  email: 'portal@haletaerp.et',
  role: 'Supplier Portal Manager'
};

// Parse initial ID from sourcingData's active supplier code ('SUP-503' -> 503) so both start synced
const findSupplierByCode = (code: string) =>
  suppliersStore.value.find((s) => s.code === code) ?? suppliersStore.value[0];

export const activePortalSupplierId = ref<number>(
  findSupplierByCode(sourcingPortalSupplierCode.value)?.id ?? 501
);

export const linkedPortalSuppliers = computed(() => suppliersStore.value);

export const activePortalSupplier = computed(
  () =>
    suppliersStore.value.find((s) => s.id === activePortalSupplierId.value) ??
    suppliersStore.value[0]
);

// Two-way reactive sync between numeric supplier ID & 'SUP-XXX' code in sourcingData.ts
watch(activePortalSupplierId, (nextId) => {
  const match = suppliersStore.value.find((s) => s.id === Number(nextId));
  if (match && sourcingPortalSupplierCode.value !== match.code) {
    sourcingPortalSupplierCode.value = match.code;
  }
});

watch(sourcingPortalSupplierCode, (nextCode) => {
  const match = suppliersStore.value.find((s) => s.code === nextCode);
  if (match && activePortalSupplierId.value !== match.id) {
    activePortalSupplierId.value = match.id;
  }
});

export function setActivePortalSupplierByCode(code: string): void {
  const match = suppliersStore.value.find((s) => s.code === code);
  if (match) {
    activePortalSupplierId.value = match.id;
    sourcingPortalSupplierCode.value = match.code;
  }
}

export function setActivePortalSupplierById(id: number): void {
  const match = suppliersStore.value.find((s) => s.id === Number(id));
  if (match) {
    activePortalSupplierId.value = match.id;
    sourcingPortalSupplierCode.value = match.code;
  }
}

// ─── #3 Verification Progress Store ──────────────────────────────────────────
export const supplierVerificationStore = ref<SupplierVerificationRecord[]>([
  {
    supplier_id: 501,
    registration_number: 'SREG-041',
    stage: 'verified',
    email_verified_at: '2026-06-18',
    phone_verified_at: '2026-06-18',
    submitted_at: '2026-06-18',
    reviewed_by: 'Yonas Alemu',
    officer_note: 'All mandatory legal, tax, and telecom licenses verified.',
    renewal_due_date: '2027-06-30'
  },
  {
    supplier_id: 502,
    registration_number: 'SREG-042',
    stage: 'renewal_due',
    email_verified_at: '2026-06-21',
    phone_verified_at: '2026-06-21',
    submitted_at: '2026-06-20',
    reviewed_by: 'Hanna Girma',
    officer_note: 'Annual Food Safety & Tax Clearance renewal due within 30 days.',
    renewal_due_date: '2026-12-31'
  },
  {
    supplier_id: 503,
    registration_number: 'SREG-044',
    stage: 'verified',
    email_verified_at: '2026-07-02',
    phone_verified_at: '2026-07-03',
    submitted_at: '2026-07-01',
    reviewed_by: 'Dawit Mekonnen',
    officer_note: 'Foreign OEM ISO & VAT registration verified for CAPEX imports.',
    renewal_due_date: '2027-06-30'
  },
  {
    supplier_id: 540,
    registration_number: 'SREG-045',
    stage: 'returned',
    email_verified_at: '2026-07-04',
    phone_verified_at: '2026-07-04',
    submitted_at: '2026-07-04',
    reviewed_by: 'Marta Tadesse',
    officer_note: 'Tax Clearance expired on Sep 30, 2026 — upload renewed certificate.',
    renewal_due_date: '2026-09-30'
  }
]);

export function getVerificationRecord(supplierId: number): SupplierVerificationRecord {
  const existing = supplierVerificationStore.value.find((v) => v.supplier_id === supplierId);
  if (existing) return existing;
  const fallback: SupplierVerificationRecord = {
    supplier_id: supplierId,
    registration_number: `SREG-${supplierId}`,
    stage: 'verified',
    email_verified_at: '2026-07-01',
    phone_verified_at: '2026-07-01',
    submitted_at: '2026-07-01',
    reviewed_by: 'Procurement Desk',
    officer_note: '',
    renewal_due_date: null
  };
  supplierVerificationStore.value.push(fallback);
  return fallback;
}

// ─── #6 Purchase Orders & Framework Agreements ───────────────────────────────
export const portalPurchaseOrdersStore = ref<PortalPurchaseOrder[]>([
  {
    id: 1,
    po_number: 'PO-2026-0184',
    supplier_id: 501,
    title: 'Core Network Switches & Fiber Panels',
    issued_at: '2026-11-26',
    expected_delivery_date: '2026-12-06',
    total_amount: 428000,
    currency_id: 'ETB',
    delivery_location: 'Sheraton Addis — IT Store',
    lines_count: 3,
    received_pct: 40,
    status: 'in_delivery',
    supplier_promised_date: '2026-12-05',
    supplier_note: 'Batch 1 dispatched under DN-2026-0041.'
  },
  {
    id: 2,
    po_number: 'PO-2026-0198',
    supplier_id: 502,
    title: 'Weekly Chilled Dairy & Kitchen Supply',
    issued_at: '2026-12-01',
    expected_delivery_date: '2026-12-05',
    total_amount: 164500,
    currency_id: 'ETB',
    delivery_location: 'Main Cold Store — Dock B',
    lines_count: 6,
    received_pct: 0,
    status: 'issued',
    supplier_promised_date: null,
    supplier_note: ''
  },
  {
    id: 3,
    po_number: 'PO-2026-0205',
    supplier_id: 503,
    title: 'Commercial Dishwashers & Spare Kits',
    issued_at: '2026-11-12',
    expected_delivery_date: '2026-12-20',
    total_amount: 14200,
    currency_id: 'EUR',
    delivery_location: 'Djibouti Port → Addis Bonded Store',
    lines_count: 2,
    received_pct: 0,
    status: 'acknowledged',
    supplier_promised_date: '2026-12-18',
    supplier_note: 'Loaded on MSC vessel under LC-CBE-2026-089.'
  },
  {
    id: 4,
    po_number: 'PO-2026-0191',
    supplier_id: 540,
    title: 'Q4 Office Stationery & Copy Paper',
    issued_at: '2026-11-20',
    expected_delivery_date: '2026-11-28',
    total_amount: 92400,
    currency_id: 'ETB',
    delivery_location: 'Admin General Store',
    lines_count: 4,
    received_pct: 80,
    status: 'in_delivery',
    supplier_promised_date: '2026-11-28',
    supplier_note: '8 damaged cartons returned under SRN-2026-0014.'
  }
]);

export const portalFrameworksStore = ref<PortalFrameworkAgreement[]>([
  {
    id: 1,
    agreement_number: 'FWA-2026-004',
    supplier_id: 502,
    title: 'Annual Fresh Dairy Rate Agreement',
    agreement_type: 'rate_contract',
    valid_from: '2026-07-01',
    valid_to: '2027-06-30',
    ceiling_amount: 3200000,
    ceiling_quantity: null,
    utilized_amount: 1480000,
    minimum_call_off_amount: 25000,
    maximum_call_off_amount: 350000,
    price_revision_allowed: true,
    price_revision_note: 'Quarterly review capped at 5 percent against local dairy index.',
    auto_renew: false,
    renewal_notice_days: 45,
    terms: 'Cold-chain delivery below 6°C to Main Cold Store Dock B before 07:00 AM. Rejected lots credited within 5 business days.',
    procurement_unit: 'Branch Buying Desk',
    procurement_category: 'Food & Beverage',
    payment_term: 'Net 15 Days',
    award_recommendation_ref: 'AWD-2026-0018',
    contract_ref: null,
    currency_id: 'ETB',
    status: 'active',
    lines: [
      { line_number: 1, description: 'Fresh Cream Chilled', agreed_unit_price: 420, minimum_quantity: 50, maximum_quantity: 500, committed_quantity: 2400, consumed_quantity: 1120, lead_time_days: 1, measurement_id: 'kg' },
      { line_number: 2, description: 'Unsalted Butter 250g', agreed_unit_price: 680, minimum_quantity: 20, maximum_quantity: 300, committed_quantity: 1800, consumed_quantity: 860, lead_time_days: 1, measurement_id: 'kg' }
    ]
  }
]);

// ─── #7 Delivery Notices, Receipts/Inspection & Supplier Returns ─────────────
export const deliveryNoticesStore = ref<SupplierDeliveryNotice[]>([
  {
    id: 1,
    notice_number: 'DN-2026-0041',
    supplier_id: 501,
    purchase_order_number: 'PO-2026-0184',
    dispatch_date: '2026-12-01',
    expected_arrival_date: '2026-12-05',
    carrier_vehicle: 'ISUZU FSR · Plate AA-3-84210',
    waybill_reference: 'WB-ET-99214',
    items_summary: 'Fiber Patch Panels & Managed Switches',
    dispatched_qty: 24,
    uom: 'pcs',
    status: 'in_transit'
  },
  {
    id: 2,
    notice_number: 'DN-2026-0042',
    supplier_id: 501,
    purchase_order_number: 'PO-2026-0172',
    dispatch_date: '2026-11-24',
    expected_arrival_date: '2026-11-25',
    carrier_vehicle: 'Company Van · Plate AA-2-41008',
    waybill_reference: 'WB-ET-98810',
    items_summary: 'Cat6A Shielded Cabling Drums (305m)',
    dispatched_qty: 12,
    uom: 'rolls',
    status: 'received'
  },
  {
    id: 3,
    notice_number: 'DN-2026-0045',
    supplier_id: 502,
    purchase_order_number: 'PO-2026-0198',
    dispatch_date: '2026-12-02',
    expected_arrival_date: '2026-12-04',
    carrier_vehicle: 'Cold-Chain Truck #4',
    waybill_reference: 'WB-SH-10442',
    items_summary: 'Grade-A Dairy & Kitchen Consumables',
    dispatched_qty: 180,
    uom: 'kg',
    status: 'dispatched'
  },
  {
    id: 4,
    notice_number: 'DN-2026-0048',
    supplier_id: 503,
    purchase_order_number: 'PO-2026-0205',
    dispatch_date: '2026-11-29',
    expected_arrival_date: '2026-12-18',
    carrier_vehicle: 'MSC Container #7812',
    waybill_reference: 'BL-DE-44102',
    items_summary: 'Commercial Dishwashers (Spare Kit)',
    dispatched_qty: 3,
    uom: 'sets',
    status: 'in_transit'
  }
]);

export const portalReceiptsStore = ref<PortalReceiptInspection[]>([
  {
    id: 1,
    ref_number: 'GRN-2026-0304',
    kind: 'GRN',
    supplier_id: 501,
    purchase_order_number: 'PO-2026-0172',
    received_at: '2026-11-25',
    summary: 'Cat6A Shielded Cabling Drums (305m)',
    delivered_qty: 12,
    received_qty: 12,
    accepted_qty: 12,
    uom: 'rolls',
    verdict: 'passed',
    note: 'Continuity and jacket gauge checks passed.'
  },
  {
    id: 2,
    ref_number: 'SAC-2026-0019',
    kind: 'Service Acceptance',
    supplier_id: 501,
    purchase_order_number: 'PO-2026-0160',
    received_at: '2026-11-28',
    summary: 'Monthly Redundant Fiber SLA (99.95% uptime)',
    delivered_qty: 1,
    received_qty: 1,
    accepted_qty: 1,
    uom: 'month',
    verdict: 'passed',
    note: 'Zero SLA penalty; signed by IT Manager.'
  },
  {
    id: 3,
    ref_number: 'GRN-2026-0309',
    kind: 'GRN',
    supplier_id: 502,
    purchase_order_number: 'PO-2026-0189',
    received_at: '2026-11-29',
    summary: 'Chilled Cream & Butter Lots',
    delivered_qty: 120,
    received_qty: 114,
    accepted_qty: 108,
    uom: 'kg',
    verdict: 'partial_reject',
    note: '6 kg short-counted at gate; 6 kg warm above 6°C rejected.'
  },
  {
    id: 4,
    ref_number: 'GRN-2026-0311',
    kind: 'GRN',
    supplier_id: 540,
    purchase_order_number: 'PO-2026-0191',
    received_at: '2026-11-29',
    summary: 'A4 Printing Paper 80gsm Cartons',
    delivered_qty: 40,
    received_qty: 40,
    accepted_qty: 32,
    uom: 'cartons',
    verdict: 'partial_reject',
    note: '8 water-damaged cartons routed to RTV SRN-2026-0014.'
  }
]);

export const supplierReturnsStore = ref<SupplierReturnRecord[]>([
  {
    id: 1,
    return_number: 'SRN-2026-0012',
    supplier_id: 501,
    purchase_order_number: 'PO-2026-0155',
    grn_number: 'GRN-2026-0288',
    return_date: '2026-11-18',
    reason: '2 defective PoE power adapters failed incoming bench inspection.',
    returned_qty: 2,
    uom: 'pcs',
    return_value: 24500,
    currency_id: 'ETB',
    credit_note_ref: 'CN-2026-0049',
    status: 'credited'
  },
  {
    id: 2,
    return_number: 'SRN-2026-0014',
    supplier_id: 540,
    purchase_order_number: 'PO-2026-0191',
    grn_number: 'GRN-2026-0311',
    return_date: '2026-11-30',
    reason: 'Water-damaged outer packaging on 8 cartons during transit.',
    returned_qty: 8,
    uom: 'cartons',
    return_value: 18400,
    currency_id: 'ETB',
    credit_note_ref: null,
    status: 'issued'
  }
]);

// ─── #8 Invoices, Matching & AP Handover ─────────────────────────────────────
export const portalInvoicesStore = ref<PortalSupplierInvoice[]>([
  {
    id: 1,
    invoice_number: 'INV-ET-2026-4410',
    supplier_id: 501,
    purchase_order_number: 'PO-2026-0172',
    invoice_date: '2026-11-26',
    due_date: '2026-12-26',
    amount: 214000,
    currency_id: 'ETB',
    match_type: '3-Way',
    match_verdict: 'matched',
    exception_note: '',
    ap_handover_ref: 'APH-2026-0318',
    payment_status: 'handed_over'
  },
  {
    id: 2,
    invoice_number: 'INV-SH-2026-1182',
    supplier_id: 502,
    purchase_order_number: 'PO-2026-0189',
    invoice_date: '2026-11-30',
    due_date: '2026-12-15',
    amount: 96000,
    currency_id: 'ETB',
    match_type: '3-Way',
    match_verdict: 'exception_hold',
    exception_note: 'Billed 120 kg vs 108 kg accepted on GRN-2026-0309 (12 kg variance).',
    ap_handover_ref: null,
    payment_status: 'on_hold'
  },
  {
    id: 3,
    invoice_number: 'INV-SIE-90841',
    supplier_id: 503,
    purchase_order_number: 'PO-2026-0205',
    invoice_date: '2026-11-29',
    due_date: '2026-12-29',
    amount: 14200,
    currency_id: 'EUR',
    match_type: '3-Way',
    match_verdict: 'pending_match',
    exception_note: 'Awaiting customs clearance & port receipt.',
    ap_handover_ref: null,
    payment_status: 'under_review'
  }
]);

// ─── #9 Contracts, Guarantees & Claims ───────────────────────────────────────
export const portalContractsStore = ref<PortalContract[]>([
  {
    id: 1,
    contract_number: 'CON-2026-0011',
    supplier_id: 501,
    title: 'Enterprise Fiber Backbone Contract',
    contract_type: 'service',
    signed_at: '2026-06-24',
    start_date: '2026-07-01',
    end_date: '2027-06-30',
    total_value: 2400000,
    advance_percent: 15,
    advance_amount: 360000,
    retention_percent: 5,
    defect_liability_days: 180,
    defect_liability_ends_at: '2027-12-27',
    auto_renew: true,
    renewal_notice_days: 60,
    termination_notice_days: 30,
    procurement_unit: 'Central Procurement Unit',
    procurement_category: 'IT & Telecom Services',
    award_recommendation_ref: 'AWD-2026-0011',
    parent_contract_ref: 'CON-2025-0008',
    supplier_contact: 'Abebe Kebede',
    payment_term: 'Net 30 Days',
    contract_owner: 'Samuel Tesfaye',
    currency_id: 'ETB',
    status: 'active',
    lines: [
      { line_number: 1, description: 'Redundant 10 Gbps Fiber Link', contracted_quantity: 12, unit_price: 125000, line_value: 1500000, consumed_quantity: 5, consumed_value: 625000, lead_time_days: 7, measurement_id: 'month' },
      { line_number: 2, description: 'Core Switching Commissioning', contracted_quantity: 1, unit_price: 900000, line_value: 900000, consumed_quantity: 1, consumed_value: 800000, lead_time_days: 21, measurement_id: 'lot' }
    ],
    milestones: [
      { id: 1, milestone_number: 1, title: 'Core Switching Commissioning', deliverable: 'Signed FAT & handover report', due_date: '2026-09-15', actual_date: '2026-09-12', amount: 800000, accepted_value: 800000, invoiced_value: 800000, penalty_applied: 0, is_payment_trigger: true, status: 'invoiced' },
      { id: 2, milestone_number: 2, title: 'Secondary Failover Cutover', deliverable: 'Dual-path failover test certificate', due_date: '2026-12-20', actual_date: null, amount: 600000, accepted_value: 0, invoiced_value: 0, penalty_applied: 0, is_payment_trigger: true, status: 'upcoming' }
    ],
    amendments: [
      { amendment_number: 1, amendment_type: 'scope', reason: 'Added backup BGP routing failover for Server Room Annex.', value_before: 2250000, value_after: 2400000, effective_from: '2026-09-01', signed_at: '2026-08-29', status: 'signed' }
    ],
    clauses: [
      { clause_number: '5.1', title: 'Service Availability SLA', body: 'Monthly backbone availability must remain at or above 99.95 percent measured 24/7.', is_modified: true },
      { clause_number: '7.2', title: 'Liquidated Damages', body: 'Outages above the monthly allowance deduct 1.5 percent of monthly fee per continuous hour.', is_modified: false },
      { clause_number: '11.1', title: 'Retention Release', body: 'Five percent retention releases after the 180-day defect liability period clears.', is_modified: false }
    ],
    signatories: [
      { side: 'supplier', signer_name: 'Abebe Kebede', signer_title: 'Enterprise Accounts Director', signature_method: 'portal_acceptance', signed_at: '2026-06-23', signature_reference: 'SIG-ET-8841' },
      { side: 'witness', signer_name: 'Tigist Hailu', signer_title: 'Legal Counsel', signature_method: 'wet_ink', signed_at: '2026-06-24', signature_reference: 'WIT-SA-2204' }
    ]
  },
  {
    id: 2,
    contract_number: 'CON-2026-0018',
    supplier_id: 503,
    title: 'Commercial Dishwashers Contract',
    contract_type: 'supply',
    signed_at: '2026-09-26',
    start_date: '2026-10-01',
    end_date: '2027-09-30',
    total_value: 14200,
    advance_percent: 30,
    advance_amount: 4260,
    retention_percent: 5,
    defect_liability_days: 365,
    defect_liability_ends_at: '2028-01-15',
    auto_renew: false,
    renewal_notice_days: 60,
    termination_notice_days: 45,
    procurement_unit: 'Central Procurement Unit',
    procurement_category: 'Capital Equipment',
    award_recommendation_ref: 'AWD-2026-0014',
    parent_contract_ref: null,
    supplier_contact: 'Lukas Weber',
    payment_term: 'Irrevocable L/C at Sight',
    contract_owner: 'Dawit Mekonnen',
    currency_id: 'EUR',
    status: 'active',
    lines: [
      { line_number: 1, description: 'Commercial Hood Dishwasher 380V', contracted_quantity: 3, unit_price: 4733.33, line_value: 14200, consumed_quantity: 0, consumed_value: 0, lead_time_days: 55, measurement_id: 'pcs' }
    ],
    milestones: [
      { id: 3, milestone_number: 1, title: 'FOB Shipment Dispatch', deliverable: 'Clean 3/3 Bill of Lading', due_date: '2026-11-30', actual_date: '2026-11-28', amount: 9940, accepted_value: 9940, invoiced_value: 0, penalty_applied: 0, is_payment_trigger: true, status: 'accepted' },
      { id: 4, milestone_number: 2, title: 'On-Site Installation', deliverable: 'Signed commissioning & training log', due_date: '2027-01-15', actual_date: null, amount: 4260, accepted_value: 0, invoiced_value: 0, penalty_applied: 0, is_payment_trigger: true, status: 'upcoming' }
    ],
    amendments: [],
    clauses: [
      { clause_number: '7.1', title: 'Liquidated Damages for Delay', body: '0.5 percent of undelivered equipment value per completed week of delay, capped at 10 percent.', is_modified: true },
      { clause_number: '9.1', title: 'Force Majeure', body: 'Standard ICC force majeure clause with 14-day written notice.', is_modified: false }
    ],
    signatories: [
      { side: 'supplier', signer_name: 'Lukas Weber', signer_title: 'Export Sales Manager', signature_method: 'portal_acceptance', signed_at: '2026-09-25', signature_reference: 'SIG-DE-4410' },
      { side: 'witness', signer_name: 'Hanna Tesfaye', signer_title: 'Contract Officer', signature_method: 'wet_ink', signed_at: '2026-09-26', signature_reference: 'WIT-SA-2291' }
    ]
  }
]);

export const portalGuaranteesStore = ref<PortalGuarantee[]>([
  {
    id: 1,
    guarantee_number: 'BG-2026-014',
    supplier_id: 501,
    guarantee_type: 'Performance Bond',
    issuing_bank: 'Commercial Bank of Ethiopia',
    reference_doc: 'CON-2026-0011',
    amount: 240000,
    currency_id: 'ETB',
    valid_to: '2027-07-31',
    status: 'active'
  },
  {
    id: 2,
    guarantee_number: 'BG-2026-021',
    supplier_id: 503,
    guarantee_type: 'Performance Bond',
    issuing_bank: 'Deutsche Bank AG (via CBE)',
    reference_doc: 'CON-2026-0018',
    amount: 1420,
    currency_id: 'EUR',
    valid_to: '2026-12-28',
    status: 'expiring_soon'
  }
]);

export const portalClaimsStore = ref<PortalClaim[]>([
  {
    id: 1,
    claim_number: 'CLM-2026-0005',
    supplier_id: 502,
    source_ref: 'GRN-2026-0309 / PO-2026-0189',
    raised_at: '2026-11-30',
    reason: 'Cold-chain temperature breach above 6°C on chilled dairy lot + 6 kg short delivery.',
    claimed_amount: 19200,
    agreed_amount: null,
    recovered_amount: 0,
    currency_id: 'ETB',
    status: 'open',
    supplier_response: ''
  }
]);

// ─── #10 Import Shipments & Customs Documents ────────────────────────────────
export const portalImportShipmentsStore = ref<PortalImportShipment[]>([
  {
    id: 1,
    shipment_number: 'IMP-2026-0018',
    supplier_id: 503,
    lc_reference: 'LC-CBE-2026-089',
    po_numbers: 'PO-2026-0205',
    incoterm: 'FOB Hamburg',
    port_of_loading: 'Hamburg (DEHAM)',
    port_of_discharge: 'Djibouti (DJJIB)',
    eta_date: '2026-12-18',
    vessel_ref: 'MSC Europa · B/L DE-44102',
    status: 'in_transit',
    documents: [
      { id: 1, doc_type: 'Original Bill of Lading (3/3)', reference: 'BL-DE-44102', scan_uploaded: true, original_received: false, courier_tracking: 'DHL 7782-1044' },
      { id: 2, doc_type: 'Commercial Invoice (Chambered)', reference: 'INV-SIE-90841', scan_uploaded: true, original_received: true, courier_tracking: 'DHL 7782-1044' },
      { id: 3, doc_type: 'Packing List', reference: 'PKL-SIE-90841', scan_uploaded: true, original_received: true, courier_tracking: 'DHL 7782-1044' },
      { id: 4, doc_type: 'Certificate of Origin (EUR.1)', reference: 'COO-DE-55210', scan_uploaded: false, original_received: false, courier_tracking: '' }
    ]
  }
]);

// ─── Cross-Cutting Notifications Store ───────────────────────────────────────
export const portalNotificationsStore = ref<PortalNotification[]>([
  {
    id: 1,
    supplier_id: 501,
    title: 'New RFQ Invitation',
    message: 'Invited to quote on RFQ-2026-0141 for Branch Wi-Fi 6 Access Points. Closes Dec 22, 2026.',
    category: 'invitation',
    timestamp: 'Dec 2, 2026',
    unread: true,
    targetRoute: '/procurement/supplier-portal/501/tenders/2141'
  },
  {
    id: 18,
    supplier_id: 501,
    title: 'Addendum Published for RFQ-2026-0141',
    message: 'Addendum #1 clarifies PoE+ mounting brackets and 3-year OEM warranty for Branch Wi-Fi 6 Access Points.',
    category: 'addendum',
    timestamp: 'Dec 3, 2026',
    unread: false,
    targetRoute: '/procurement/supplier-portal/501/tenders/2141?view=clarifications'
  },
  {
    id: 2,
    supplier_id: 501,
    title: 'Invoice Handed Over to AP',
    message: 'INV-ET-2026-4410 passed buyer matching against GRN-2026-0304 (ETB 214,000.00). Ref APH-2026-0318.',
    category: 'invoice',
    timestamp: 'Dec 1, 2026',
    unread: false,
    targetRoute: '/procurement/supplier-portal/501?tab=invoices&sub=invoices',
    openKind: 'invoice',
    openId: 1
  },
  {
    id: 3,
    supplier_id: 502,
    title: 'PO Awaiting Acknowledgement',
    message: 'Confirm delivery date for PO-2026-0198 weekly chilled dairy supply (ETB 164,500.00).',
    category: 'po',
    timestamp: 'Dec 2, 2026',
    unread: true,
    targetRoute: '/procurement/supplier-portal/502?tab=deliveries&sub=orders',
    openKind: 'po',
    openId: 2
  },
  {
    id: 4,
    supplier_id: 502,
    title: 'Invoice Match Exception',
    message: 'INV-SH-2026-1182 has a 12 kg variance between invoiced qty (120 kg) and accepted GRN qty (108 kg).',
    category: 'invoice',
    timestamp: 'Dec 1, 2026',
    unread: true,
    targetRoute: '/procurement/supplier-portal/502?tab=invoices&sub=invoices',
    openKind: 'invoice',
    openId: 2
  },
  {
    id: 5,
    supplier_id: 502,
    title: 'Scorecard Published',
    message: 'SCARD-2026-0002 Q1 evaluation (58.2 / 100 Needs Improvement) and improvement actions published.',
    category: 'performance',
    timestamp: 'Nov 30, 2026',
    unread: false,
    targetRoute: '/procurement/supplier-portal/502?tab=overview'
  },
  {
    id: 6,
    supplier_id: 503,
    title: 'New Addendum Published',
    message: 'RFQ-2026-0114 Addendum #1 extended closing deadline and clarified power specs.',
    category: 'addendum',
    timestamp: 'Dec 1, 2026',
    unread: false,
    targetRoute: '/procurement/supplier-portal/503/tenders/2114?view=clarifications'
  },
  {
    id: 7,
    supplier_id: 503,
    title: 'Performance Bond Expiring Soon',
    message: 'BG-2026-021 (EUR 1,420.00) expires Dec 28, 2026. Submit extension notice if commissioning extends.',
    category: 'guarantee',
    timestamp: 'Nov 29, 2026',
    unread: true,
    targetRoute: '/procurement/supplier-portal/503?tab=invoices&sub=contracts',
    openKind: 'guarantee',
    openId: 2
  },
  {
    id: 8,
    supplier_id: 540,
    title: 'Supplier Return Issued',
    message: 'SRN-2026-0014 returns 8 water-damaged cartons (ETB 18,400.00) against GRN-2026-0311. Credit note needed.',
    category: 'return',
    timestamp: 'Nov 30, 2026',
    unread: true,
    targetRoute: '/procurement/supplier-portal/540?tab=deliveries&sub=returns',
    openKind: 'return',
    openId: 2
  },
  {
    id: 9,
    supplier_id: 540,
    title: 'Document Renewal Requested',
    message: 'Tax Clearance expired Sep 30, 2026. Upload a renewed certificate in Details.',
    category: 'verification',
    timestamp: 'Nov 28, 2026',
    unread: true,
    targetRoute: '/procurement/supplier-portal/540?tab=details',
    openKind: 'request',
    openId: 6
  }
]);

export function getUnreadCountForSupplier(supplierId: number): number {
  return portalNotificationsStore.value.filter((n) => n.supplier_id === supplierId && n.unread).length;
}

export function getVerificationBadgeMeta(stage: VerificationStage): { label: string; color: 'success' | 'warning' | 'error' | 'blue' | 'indigo' } {
  switch (stage) {
    case 'verified':
      return { label: 'Verified', color: 'success' };
    case 'contact_otp':
      return { label: 'Pending OTP', color: 'warning' };
    case 'compliance_review':
      return { label: 'Under Review', color: 'indigo' };
    case 'renewal_due':
      return { label: 'Renewal Due', color: 'warning' };
    case 'returned':
      return { label: 'Action Needed', color: 'error' };
    default:
      return { label: 'Application', color: 'blue' };
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// #6 Purchase Order Lines (supplier-visible) — drives Delivery Notice creation
// ═════════════════════════════════════════════════════════════════════════════
const poLinesByNumber: Record<string, PortalPoLine[]> = {
  'PO-2026-0184': [
    { id: 1841, line_number: 1, description: 'Managed Gigabit Switch 24-Port', ordered_qty: 12, delivered_qty: 6, uom: 'pcs' },
    { id: 1842, line_number: 2, description: 'Fiber Patch Panel 48-Port', ordered_qty: 18, delivered_qty: 6, uom: 'pcs' },
    { id: 1843, line_number: 3, description: 'LC-LC Duplex Patch Cord 3m', ordered_qty: 120, delivered_qty: 40, uom: 'pcs' }
  ],
  'PO-2026-0198': [
    { id: 1981, line_number: 1, description: 'Fresh Cream (Chilled)', ordered_qty: 120, delivered_qty: 0, uom: 'kg' },
    { id: 1982, line_number: 2, description: 'Butter 250g Blocks', ordered_qty: 80, delivered_qty: 0, uom: 'kg' },
    { id: 1983, line_number: 3, description: 'Mozzarella Cheese', ordered_qty: 60, delivered_qty: 0, uom: 'kg' }
  ],
  'PO-2026-0205': [
    { id: 2051, line_number: 1, description: 'Commercial Dishwasher Spare Kit', ordered_qty: 3, delivered_qty: 0, uom: 'sets' },
    { id: 2052, line_number: 2, description: 'Rinse Aid Dosing Pump', ordered_qty: 6, delivered_qty: 0, uom: 'pcs' }
  ],
  'PO-2026-0191': [
    { id: 1911, line_number: 1, description: 'A4 Printing Paper 80gsm', ordered_qty: 40, delivered_qty: 32, uom: 'cartons' },
    { id: 1912, line_number: 2, description: 'Stapler Pins (Box of 5000)', ordered_qty: 30, delivered_qty: 30, uom: 'boxes' }
  ],
  'PO-2026-0211': [
    { id: 2111, line_number: 1, description: 'Kraft Takeaway Box 1000ml', ordered_qty: 80, delivered_qty: 0, uom: 'packs' },
    { id: 2112, line_number: 2, description: 'Biodegradable Cup 12oz', ordered_qty: 60, delivered_qty: 0, uom: 'packs' }
  ],
  'PO-2026-0214': [
    { id: 2141, line_number: 1, description: 'Outdoor Telecom Cabinet IP65', ordered_qty: 10, delivered_qty: 0, uom: 'pcs' },
    { id: 2142, line_number: 2, description: 'Rack UPS 3kVA', ordered_qty: 6, delivered_qty: 0, uom: 'pcs' }
  ],
  'PO-2026-0172': [
    { id: 1721, line_number: 1, description: 'Cat6A Shielded Cable Drum 305m', ordered_qty: 12, delivered_qty: 12, uom: 'rolls' }
  ]
};

export function getPoLines(poNumber: string): PortalPoLine[] {
  return poLinesByNumber[poNumber] ?? [];
}

// ═════════════════════════════════════════════════════════════════════════════
// #3/#5/#9 Document Requests raised by the buyer — the supplier replies here
// ═════════════════════════════════════════════════════════════════════════════
export interface PortalDocumentRequest {
  id: number;
  supplier_id: number;
  title: string;
  reason: string;
  related_ref: string;
  requested_by: string;
  requested_at: string;
  due_date: string;
  status: 'requested' | 'submitted' | 'accepted' | 'returned';
  response_note: string;
  attachment_ref: string;
  officer_remark: string;
}

export const portalDocumentRequestsStore = ref<PortalDocumentRequest[]>([
  {
    id: 3,
    supplier_id: 501,
    title: 'ISO 9001 Certificate (2026 Audit)',
    reason: 'Annual qualification file refresh.',
    related_ref: 'SREG-041',
    requested_by: 'Yonas Alemu',
    requested_at: '2026-11-20',
    due_date: '2026-11-30',
    status: 'accepted',
    response_note: 'Surveillance audit passed, certificate attached.',
    attachment_ref: 'ISO9001-ET-2026.pdf',
    officer_remark: 'Verified against issuer registry.'
  },
  {
    id: 4,
    supplier_id: 503,
    title: 'Bank Guarantee Extension Letter',
    reason: 'BG-2026-021 expires Dec 28, 2026 while commissioning continues.',
    related_ref: 'BG-2026-021',
    requested_by: 'Dawit Mekonnen',
    requested_at: '2026-11-29',
    due_date: '2026-12-15',
    status: 'requested',
    response_note: '',
    attachment_ref: '',
    officer_remark: ''
  },
  {
    id: 5,
    supplier_id: 502,
    title: 'Cold-Chain Temperature Log (Nov 29 Delivery)',
    reason: 'Evidence required to resolve claim CLM-2026-0005.',
    related_ref: 'CLM-2026-0005',
    requested_by: 'Hanna Girma',
    requested_at: '2026-11-30',
    due_date: '2026-12-08',
    status: 'returned',
    response_note: 'Logger export attached.',
    attachment_ref: 'logger-nov29.csv',
    officer_remark: 'Please attach the signed PDF report instead of the raw CSV.'
  },
  {
    id: 6,
    supplier_id: 540,
    title: 'Renewed Tax Clearance Certificate',
    reason: 'Certificate expired Sep 30, 2026.',
    related_ref: 'SREG-045',
    requested_by: 'Marta Tadesse',
    requested_at: '2026-11-28',
    due_date: '2026-12-10',
    status: 'requested',
    response_note: '',
    attachment_ref: '',
    officer_remark: ''
  }
]);

// ═════════════════════════════════════════════════════════════════════════════
// Balanced history & schema enrichment across the 4 canonical suppliers
// (Avoids crowding every alert/exception onto Ethio Telecom 501)
// ═════════════════════════════════════════════════════════════════════════════
portalPurchaseOrdersStore.value.push({
  id: 7,
  po_number: 'PO-2026-0172',
  supplier_id: 501,
  title: 'Cat6A Shielded Cabling',
  issued_at: '2026-11-10',
  expected_delivery_date: '2026-11-25',
  total_amount: 214000,
  currency_id: 'ETB',
  delivery_location: 'Sheraton Addis — IT Store',
  lines_count: 1,
  received_pct: 100,
  status: 'completed',
  supplier_promised_date: '2026-11-24',
  supplier_note: 'Delivered under DN-2026-0042.'
});

portalFrameworksStore.value.push({
  id: 3,
  agreement_number: 'FWA-2026-006',
  supplier_id: 501,
  title: 'Annual Network Equipment Agreement',
  agreement_type: 'value_contract',
  valid_from: '2026-07-01',
  valid_to: '2027-06-30',
  ceiling_amount: 5000000,
  ceiling_quantity: null,
  utilized_amount: 3150000,
  minimum_call_off_amount: 50000,
  maximum_call_off_amount: 1200000,
  price_revision_allowed: true,
  price_revision_note: 'Semi-annual FX adjustment when ETB/USD shifts more than 4 percent.',
  auto_renew: true,
  renewal_notice_days: 60,
  terms: 'DDP Sheraton Addis IT Store with 24-month OEM hardware replacement warranty. Call-off POs fulfilled within 10 business days.',
  procurement_unit: 'Central Procurement Unit',
  procurement_category: 'IT & Network Hardware',
  payment_term: 'Net 30 Days',
  award_recommendation_ref: 'AWD-2026-0006',
  contract_ref: 'CON-2026-0011',
  currency_id: 'ETB',
  status: 'active',
  lines: [
    { line_number: 1, description: 'Managed Gigabit Switch 24-Port', agreed_unit_price: 22500, minimum_quantity: 2, maximum_quantity: 50, committed_quantity: 80, consumed_quantity: 48, lead_time_days: 10, measurement_id: 'pcs' },
    { line_number: 2, description: 'Fiber Patch Panel 48-Port', agreed_unit_price: 8800, minimum_quantity: 4, maximum_quantity: 60, committed_quantity: 100, consumed_quantity: 64, lead_time_days: 7, measurement_id: 'pcs' },
    { line_number: 3, description: 'LC-LC Duplex Patch Cord 3m', agreed_unit_price: 420, minimum_quantity: 20, maximum_quantity: 500, committed_quantity: 600, consumed_quantity: 380, lead_time_days: 3, measurement_id: 'pcs' }
  ]
});

portalGuaranteesStore.value.push({
  id: 3,
  guarantee_number: 'BG-2026-018',
  supplier_id: 501,
  guarantee_type: 'Retention',
  issuing_bank: 'Dashen Bank',
  reference_doc: 'CON-2026-0011',
  amount: 120000,
  currency_id: 'ETB',
  valid_to: '2027-09-30',
  status: 'active'
});

portalInvoicesStore.value.push({
  id: 6,
  invoice_number: 'INV-ET-2026-4301',
  supplier_id: 501,
  purchase_order_number: 'PO-2026-0172',
  invoice_date: '2026-11-12',
  due_date: '2026-12-12',
  amount: 214000,
  currency_id: 'ETB',
  match_type: '3-Way',
  match_verdict: 'matched',
  exception_note: '',
  ap_handover_ref: 'APH-2026-0301',
  payment_status: 'paid'
});

// Enrich existing Delivery Notices with schema fields and announced lines
const enrichNotice = (noticeNumber: string, patch: Partial<SupplierDeliveryNotice>) => {
  const target = deliveryNoticesStore.value.find((d) => d.notice_number === noticeNumber);
  if (target) Object.assign(target, patch);
};

enrichNotice('DN-2026-0041', {
  supplier_notice_number: 'ET-DSP-5521',
  driver_name: 'Tesfaye Alemu',
  driver_phone: '+251 91 220 1844',
  notes: 'Batch 1 of 2. Call the driver 30 minutes before arrival.',
  lines: [
    { po_line_id: 1841, description: 'Managed Gigabit Switch 24-Port', announced_qty: 6, batch_number: 'B-1201', expiry_date: null, uom: 'pcs' },
    { po_line_id: 1842, description: 'Fiber Patch Panel 48-Port', announced_qty: 6, batch_number: 'B-1202', expiry_date: null, uom: 'pcs' },
    { po_line_id: 1843, description: 'LC-LC Duplex Patch Cord 3m', announced_qty: 40, batch_number: 'B-1203', expiry_date: null, uom: 'pcs' }
  ]
});
enrichNotice('DN-2026-0042', {
  supplier_notice_number: 'ET-DSP-5489',
  driver_name: 'Girma Wolde',
  driver_phone: '+251 91 774 2209',
  notes: '',
  lines: [
    { po_line_id: 1721, description: 'Cat6A Shielded Cable Drum 305m', announced_qty: 12, batch_number: 'B-1188', expiry_date: null, uom: 'rolls' }
  ]
});
enrichNotice('DN-2026-0045', {
  supplier_notice_number: 'SH-DSP-10442',
  driver_name: 'Mulugeta Hailu',
  driver_phone: '+251 92 331 0087',
  notes: 'Cold-chain truck, temperature log attached on arrival.',
  lines: [
    { po_line_id: 1981, description: 'Fresh Cream (Chilled)', announced_qty: 120, batch_number: 'CR-1202', expiry_date: '2026-12-16', uom: 'kg' },
    { po_line_id: 1982, description: 'Butter 250g Blocks', announced_qty: 60, batch_number: 'BT-1202', expiry_date: '2027-01-20', uom: 'kg' }
  ]
});

// Enrich SupplierInvoiceReference rows with schema fields (fiscal receipt, tax breakdown, attachment)
const enrichInvoice = (invoiceNumber: string, patch: Partial<PortalSupplierInvoice>) => {
  const target = portalInvoicesStore.value.find((i) => i.invoice_number === invoiceNumber);
  if (target) Object.assign(target, patch);
};
enrichInvoice('INV-ET-2026-4410', {
  reference_number: 'SIR-2026-0410',
  invoice_type: 'standard',
  fiscal_invoice_number: 'FS-0084122',
  subtotal: 186086.96,
  vat_amount: 27913.04,
  withholding_amount: 3721.74,
  attachment_ref: 'INV-ET-2026-4410.pdf'
});
enrichInvoice('INV-ET-2026-4301', {
  reference_number: 'SIR-2026-0301',
  invoice_type: 'standard',
  fiscal_invoice_number: 'FS-0083804',
  subtotal: 186086.96,
  vat_amount: 27913.04,
  withholding_amount: 3721.74,
  attachment_ref: 'INV-ET-2026-4301.pdf'
});
enrichInvoice('INV-SH-2026-1182', {
  reference_number: 'SIR-2026-0421',
  invoice_type: 'standard',
  fiscal_invoice_number: 'FS-0041902',
  subtotal: 83478.26,
  vat_amount: 12521.74,
  withholding_amount: 1669.57,
  attachment_ref: 'INV-SH-2026-1182.pdf'
});
enrichInvoice('INV-SIE-90841', {
  reference_number: 'SIR-2026-0419',
  invoice_type: 'standard',
  subtotal: 14200,
  vat_amount: 0,
  withholding_amount: 0,
  attachment_ref: 'INV-SIE-90841-chambered.pdf'
});
