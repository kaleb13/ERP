import { ref } from 'vue';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import { formatDisplayDate } from '../../utils/dateFormat';
import ethioTelecomLogo from '../../assets/Ethiotelecom.png';
import shoaLogo from '../../assets/Shoa.png';
import siemensLogo from '../../assets/Siemens.png';
import queensLogo from '../../assets/Queens.png';
import {
  purchaseRequisitionsStore,
  purchaseRequisitionLinesStore,
  purchaseRequisitionStatusLogsStore,
  getRequisitionLineById,
  getLineOpenQuantity
} from './purchaseRequisitionData';
import {
  demandConsolidationsStore,
  demandConsolidationLinesStore
} from './demandConsolidationData';

// ─── Authoritative Lookup Enums (procurement-v4.sql #0.5) ────────────────────
export type EvaluationCriterionType =
  | 'technical'
  | 'financial'
  | 'commercial'
  | 'compliance'
  | 'delivery'
  | 'esg';

export type EvaluationScoringMethod = 'manual' | 'lowest_price' | 'ratio' | 'pass_fail';

export type RfqStatus =
  | 'draft'
  | 'approved'
  | 'issued'
  | 'open'
  | 'closed'
  | 'under_evaluation'
  | 'awarded'
  | 'cancelled'
  | 'failed';

export type RfqLineStatus = 'open' | 'awarded' | 'partially_awarded' | 'cancelled' | 'failed';

export type TenderPublicationChannel =
  | 'supplier_portal'
  | 'company_website'
  | 'newspaper'
  | 'ppa_portal'
  | 'notice_board'
  | 'radio'
  | 'television'
  | 'email_broadcast';

export type RfqInvitationMethod = 'portal' | 'email' | 'letter' | 'walk_in';

export type RfqSupplierStatus =
  | 'invited'
  | 'acknowledged'
  | 'declined'
  | 'responded'
  | 'disqualified'
  | 'no_response';

export type BidEnvelopeType = 'single' | 'technical' | 'financial';

export type BidSubmissionStatus =
  | 'received'
  | 'opened'
  | 'withdrawn'
  | 'rejected_late'
  | 'rejected_at_opening'
  | 'disqualified';

export type BidOpeningStatus = 'draft' | 'finalised' | 'corrected';

export type QuotationStatus =
  | 'received'
  | 'under_evaluation'
  | 'non_responsive'
  | 'shortlisted'
  | 'negotiating'
  | 'awarded'
  | 'partially_awarded'
  | 'rejected'
  | 'superseded'
  | 'expired';

export type Incoterm = 'exw' | 'fob' | 'cfr' | 'cif' | 'dap' | 'ddp';

export type EvaluationStage = 'preliminary' | 'technical' | 'financial' | 'combined';

export type EvaluationStatus = 'draft' | 'submitted' | 'approved' | 'returned' | 'cancelled';

export type AwardBasis =
  | 'lowest_evaluated'
  | 'best_value'
  | 'single_source'
  | 'emergency'
  | 'framework_call_off'
  | 'direct_exception';

export type AwardStatus =
  | 'draft'
  | 'submitted'
  | 'approved'
  | 'returned'
  | 'rejected'
  | 'converted'
  | 'cancelled';

export type DocumentReviewResult = 'pending' | 'compliant' | 'non_compliant' | 'returned' | 'waived';

export type SupplierDocumentType =
  | 'trade_license'
  | 'business_registration'
  | 'tin_certificate'
  | 'vat_certificate'
  | 'tax_clearance'
  | 'ppa_registration'
  | 'professional_license'
  | 'bank_statement'
  | 'audited_financials'
  | 'experience_letter'
  | 'iso_certificate'
  | 'manufacturer_authorization'
  | 'power_of_attorney'
  | 'technical_proposal'
  | 'financial_proposal'
  | 'other';

// ─── 1. EvaluationCriterion [DIST][INH] ──────────────────────────────────────
export interface EvaluationCriterionRecord {
  id: number;
  uuid: string;
  code: string;
  name: string;
  description: string;
  weight_percent: number;
  maximum_score: number;
  minimum_pass_score: number | null;
  is_knockout: boolean;
  display_order: number;
  criterion_type_lookup_value_id: EvaluationCriterionType;
  scoring_method_lookup_value_id: EvaluationScoringMethod;
  procurement_category_id: string | null;
  entity_id: string;
  state: 'active' | 'inactive';
}

// ─── 2. Rfq [DIST] ───────────────────────────────────────────────────────────
export interface RfqRecord {
  id: number;
  uuid: string;
  rfq_number: string;
  title: string;
  scope_description: string;
  contact_information: string;
  publish_at: string | null; // YYYY-MM-DD
  issued_at: string | null;
  closing_at: string; // YYYY-MM-DD
  clarification_deadline_at: string | null;
  validity_days: number;
  estimated_value: number;
  minimum_quotations: number;
  allows_partial_bid: boolean;
  allows_alternative_offer: boolean;
  is_public: boolean;
  delivery_terms: string;
  payment_terms_text: string;
  quotations_finalized_at: string | null;
  below_minimum_reason: string;
  cancelled_at: string | null;
  notes: string;
  procurement_unit_id: string;
  procurement_category_id: string;
  purchase_method_id: string;
  demand_consolidation_id: number | null;
  reissued_from_rfq_id: number | null;
  entity_id: string;
  currency_id: string;
  delivery_location_id: string | null;
  payment_term_id: string | null;
  buyer_employee_id: string;
  document_id: string;
  rfq_status_lookup_value_id: RfqStatus;
  state: 'active' | 'inactive';
}

// ─── 3. RfqTenderDetail [LINE] (1:1 sidecar) ─────────────────────────────────
export interface RfqTenderDetailRecord {
  id: number;
  uuid: string;
  rfq_id: number;
  is_sealed: boolean;
  is_two_envelope: boolean;
  opening_at: string; // YYYY-MM-DD HH:mm
  opening_location: string;
  bid_bond_required: boolean;
  bid_bond_percent: number | null;
  bid_bond_amount: number | null;
  bid_bond_validity_days: number | null;
  performance_bond_percent: number | null;
  document_fee: number | null;
  eligibility_criteria: string;
  state: 'active' | 'inactive';
}

// ─── 4. RfqEvaluationCriterion [LINE] ────────────────────────────────────────
export interface RfqEvaluationCriterionRecord {
  id: number;
  uuid: string;
  rfq_id: number;
  evaluation_criterion_id: number;
  weight_percent: number;
  maximum_score: number;
  minimum_pass_score: number | null;
  is_knockout: boolean;
  display_order: number;
  state: 'active' | 'inactive';
}

// ─── 5. RfqLine [LINE] ───────────────────────────────────────────────────────
export interface RfqLineRecord {
  id: number;
  uuid: string;
  rfq_id: number;
  line_number: number;
  product_id: string | null;
  description: string;
  specification: string;
  quantity: number;
  estimated_unit_price: number | null;
  estimated_amount: number | null;
  required_date: string | null;
  allows_partial_quantity: boolean;
  procurement_category_id: string | null;
  procurement_plan_version_line_id: string | null;
  measurement_id: string | null;
  rfq_line_status_lookup_value_id: RfqLineStatus;
  state: 'active' | 'inactive';
}

// ─── 6. RfqSupplier [LINE] ───────────────────────────────────────────────────
export interface RfqSupplierRecord {
  id: number;
  uuid: string;
  rfq_id: number;
  supplier_id: string;
  contact_party_id: string | null;
  supplier_qualification_id: string | null;
  invitation_method_lookup_value_id: RfqInvitationMethod;
  invited_at: string | null;
  acknowledged_at: string | null;
  responded_at: string | null;
  declined_at: string | null;
  decline_reason: string;
  qualification_verified_at: string | null;
  document_fee_reference: string | null;
  outcome_notified_at: string | null;
  rfq_supplier_status_lookup_value_id: RfqSupplierStatus;
  state: 'active' | 'inactive';
}

// ─── 7. RfqPublication [LINE] ────────────────────────────────────────────────
export interface RfqPublicationRecord {
  id: number;
  uuid: string;
  rfq_id: number;
  channel_lookup_value_id: TenderPublicationChannel;
  announcement_text: string;
  publication_reference: string | null;
  scheduled_at: string | null;
  published_at: string | null;
  withdrawn_at: string | null;
  advertisement_cost: number | null;
  document_id: string | null;
  published_by: string | null;
  state: 'active' | 'inactive';
}

// ─── 8. RfqRequiredDocument [LINE] ───────────────────────────────────────────
export interface RfqRequiredDocumentRecord {
  id: number;
  uuid: string;
  rfq_id: number;
  document_type_lookup_value_id: SupplierDocumentType;
  envelope_type_lookup_value_id: BidEnvelopeType | null;
  description: string;
  is_mandatory: boolean;
  is_knockout: boolean;
  display_order: number;
  state: 'active' | 'inactive';
}

// ─── 9. RfqSupplierDocument [LINE] ───────────────────────────────────────────
export interface RfqSupplierDocumentRecord {
  id: number;
  uuid: string;
  rfq_supplier_id: number;
  rfq_required_document_id: number;
  submitted_at: string | null;
  review_result_lookup_value_id: DocumentReviewResult;
  remark: string;
  document_attachment_id: string | null;
  checked_by: string | null;
  state: 'active' | 'inactive';
}

// ─── 10. RfqClarification [LINE] ─────────────────────────────────────────────
export interface RfqClarificationRecord {
  id: number;
  uuid: string;
  rfq_id: number;
  sequence_number: number;
  rfq_supplier_id: number | null;
  rfq_line_id: number | null;
  question: string;
  answer: string;
  is_published: boolean;
  is_addendum: boolean;
  asked_at: string;
  answered_at: string | null;
  published_at: string | null;
  document_attachment_id: string | null;
  answered_by: string | null;
  state: 'active' | 'inactive';
}

// ─── 11. BidSubmission [LINE] ────────────────────────────────────────────────
export interface BidSubmissionRecord {
  id: number;
  uuid: string;
  rfq_id: number;
  rfq_supplier_id: number;
  bid_opening_id: number | null;
  submission_number: string;
  envelope_type_lookup_value_id: BidEnvelopeType;
  received_at: string;
  late_acceptance_reason: string;
  envelope_seal_reference: string | null;
  read_out_amount: number | null;
  currency_id: string | null;
  read_out_discount: string;
  withdrawn_at: string | null;
  withdrawal_reason: string;
  document_id: string | null;
  received_by: string;
  bid_submission_status_lookup_value_id: BidSubmissionStatus;
  state: 'active' | 'inactive';
}

// ─── 12. BidOpening [LINE] ───────────────────────────────────────────────────
export interface BidOpeningRecord {
  id: number;
  uuid: string;
  rfq_id: number;
  opening_number: string;
  envelope_type_lookup_value_id: BidEnvelopeType;
  opened_at: string;
  opening_location: string;
  minutes: string;
  finalised_at: string | null;
  correction_of_id: number | null;
  correction_reason: string;
  committee_id: string;
  document_id: string;
  bid_opening_status_lookup_value_id: BidOpeningStatus;
  state: 'active' | 'inactive';
}

// ─── 12B. ProcurementCommitteeAttendance [DIST] (procurement-v4.sql Lines 2491–2520) ──
export type CommitteeAttendeeRole =
  | 'chair'
  | 'member'
  | 'secretary'
  | 'auditor'
  | 'bidder_representative';

export interface CommitteeAttendanceRecord {
  id: number;
  uuid: string;
  bid_opening_id: number;
  employee_id: string | null;
  attendee_name: string;
  attendee_role_lookup_value_id: CommitteeAttendeeRole;
  is_present: boolean;
  signed_at: string | null;
  remark: string;
  supplier_id: string | null;
  state: 'active' | 'inactive';
}

// ─── 13. SupplierQuotation [DIST] & SupplierQuotationLine [LINE] ─────────────
export interface SupplierQuotationRecord {
  id: number;
  uuid: string;
  quotation_number: string;
  supplier_reference: string | null;
  quoted_at: string; // YYYY-MM-DD
  valid_until: string; // YYYY-MM-DD
  subtotal: number;
  discount_total: number;
  tax_total: number;
  freight_amount: number;
  other_charges: number;
  grand_total: number;
  evaluated_total: number | null;
  lead_time_days: number | null;
  delivery_terms: string;
  payment_terms_text: string;
  warranty_terms: string;
  port_of_loading: string;
  port_of_discharge: string;
  carrier_name: string;
  revision_number: number;
  is_alternative_offer: boolean;
  non_responsive_reason: string;
  total_score: number | null;
  rank: number | null;
  notes: string;
  rfq_id: number;
  rfq_supplier_id: number;
  bid_submission_id: number | null;
  revised_from_id: number | null;
  entity_id: string;
  currency_id: string;
  payment_term_id: string | null;
  incoterm_lookup_value_id: Incoterm | null;
  document_id: string;
  quotation_status_lookup_value_id: QuotationStatus;
  state: 'active' | 'inactive';
}

export interface SupplierQuotationLineRecord {
  id: number;
  uuid: string;
  supplier_quotation_id: number;
  rfq_line_id: number;
  line_number: number;
  supplier_item_code: string | null;
  description: string;
  quoted_quantity: number;
  unit_price: number;
  discount_percent: number;
  discount_amount: number;
  tax_amount: number;
  line_total: number;
  lead_time_days: number | null;
  is_alternative: boolean;
  meets_specification: boolean | null;
  deviation_note: string;
  product_id: string | null;
  measurement_id: string | null;
  tax_rate_id: string | null;
  brand_offered_id: string | null;
  country_of_origin_id: string | null;
  state: 'active' | 'inactive';
}

// ─── 14. QuotationEvaluation [LINE] & QuotationEvaluationScore [LINE] ────────
export interface QuotationEvaluationRecord {
  id: number;
  uuid: string;
  rfq_id: number;
  evaluation_number: string;
  stage_lookup_value_id: EvaluationStage;
  evaluated_at: string;
  methodology_note: string;
  finalised_at: string | null;
  bid_opening_id: number | null;
  committee_id: string | null;
  document_id: string;
  evaluated_by: string;
  evaluation_status_lookup_value_id: EvaluationStatus;
  state: 'active' | 'inactive';
}

export interface QuotationEvaluationScoreRecord {
  id: number;
  uuid: string;
  quotation_evaluation_id: number;
  supplier_quotation_id: number;
  rfq_evaluation_criterion_id: number;
  raw_score: number;
  is_pass: boolean | null;
  remark: string;
  scored_by: string;
  state: 'active' | 'inactive';
}

// ─── 15. AwardRecommendation [DIST] & AwardRecommendationLine [LINE] ─────────
export interface AwardRecommendationRecord {
  id: number;
  uuid: string;
  recommendation_number: string;
  justification: string;
  negotiation_note: string;
  negotiated_at: string | null;
  recommended_at: string; // YYYY-MM-DD
  approved_at: string | null;
  award_basis_lookup_value_id: AwardBasis;
  rfq_id: number;
  quotation_evaluation_id: number;
  entity_id: string;
  currency_id: string;
  committee_id: string | null;
  document_id: string;
  award_status_lookup_value_id: AwardStatus;
  state: 'active' | 'inactive';
}

export interface AwardRecommendationLineRecord {
  id: number;
  uuid: string;
  award_recommendation_id: number;
  supplier_quotation_line_id: number;
  awarded_quantity: number;
  awarded_unit_price: number;
  awarded_amount: number;
  converted_quantity: number;
  state: 'active' | 'inactive';
}

// ─── Activity Audit Entry (UI Timeline backed by document lifecycle timestamps)
export interface SourcingActivityEntry {
  id: number;
  entityType: 'rfq' | 'award';
  entityId: number;
  actor: string;
  action: string;
  timestamp: string;
  linkLabel?: string;
  linkTo?: string;
}

// ─── Reference Catalogs & Lookup Option Lists ────────────────────────────────
export const sourcingSupplierOptions = [
  { value: 'SUP-501', label: 'Ethio Telecom', contact: 'Abebe Kebede', email: 'enterprise@ethiotelecom.et', qualId: 'SQUAL-2026-0600', logo_url: ethioTelecomLogo },
  { value: 'SUP-502', label: 'Shoa Supermarket', contact: 'Yonas Tadesse', email: 'wholesale@shoasupermarket.example', qualId: 'SQUAL-2026-0601', logo_url: shoaLogo },
  { value: 'SUP-503', label: 'Siemens AG', contact: 'Lukas Weber', email: 'export@siemens.example', qualId: 'SQUAL-2026-0602', logo_url: siemensLogo },
  { value: 'SUP-540', label: 'Queens Supermarket', contact: 'Lemlem Haile', email: 'corporate@queenssupermarket.example', qualId: 'SQUAL-2026-0603', logo_url: queensLogo }
];

export const sourcingCommitteeOptions = [
  { value: 'COM-31', label: 'Tender Opening Committee (COM-TND-031)' },
  { value: 'COM-32', label: 'Technical & Financial Evaluation Committee (COM-EVL-032)' },
  { value: 'COM-33', label: 'Executive Award Review Committee (COM-AWD-033)' }
];

export const paymentTermOptions = [
  { value: 'NET-15', label: 'Net 15 Days' },
  { value: 'NET-30', label: 'Net 30 Days' },
  { value: 'NET-45', label: 'Net 45 Days' },
  { value: 'LC-SIGHT', label: 'Irrevocable L/C at Sight' },
  { value: 'ADV-30-70', label: '30% Advance / 70% on Delivery' }
];

export const taxRateOptions = [
  { value: '', label: 'Tax Exempt (0%)' },
  { value: 'VAT-15', label: 'Standard VAT (15%)', rate: 0.15 },
  { value: 'TOT-2', label: 'Turnover Tax (2%)', rate: 0.02 },
  { value: 'ZERO', label: 'Zero-Rated Export (0%)', rate: 0 }
];

export const brandOptions = [
  { value: '', label: 'Unbranded / Local' },
  { value: 'BRD-WIN', label: 'Winterhalter' },
  { value: 'BRD-ELM', label: 'Elmi Olindo' },
  { value: 'BRD-DIV', label: 'Diversey' },
  { value: 'BRD-ECO', label: 'Ecolab' },
  { value: 'BRD-MIE', label: 'Miele Professional' },
  { value: 'BRD-ELX', label: 'Electrolux Professional' }
];

export const countryOptions = [
  { value: 'ET', label: 'Ethiopia' },
  { value: 'DE', label: 'Germany' },
  { value: 'IT', label: 'Italy' },
  { value: 'KE', label: 'Kenya' },
  { value: 'EG', label: 'Egypt' },
  { value: 'AE', label: 'United Arab Emirates' },
  { value: 'CN', label: 'China' }
];

export const criterionTypeOptions: { value: EvaluationCriterionType; label: string; color: BadgeColor }[] = [
  { value: 'technical', label: 'Technical', color: 'indigo' },
  { value: 'financial', label: 'Financial', color: 'primary' },
  { value: 'commercial', label: 'Commercial', color: 'blue' },
  { value: 'compliance', label: 'Compliance', color: 'purple' },
  { value: 'delivery', label: 'Delivery', color: 'success' },
  { value: 'esg', label: 'ESG', color: 'warning' }
];

export const scoringMethodOptions: { value: EvaluationScoringMethod; label: string; color: BadgeColor }[] = [
  { value: 'manual', label: 'Manual Panel Score', color: 'indigo' },
  { value: 'lowest_price', label: 'Lowest Price Formula', color: 'primary' },
  { value: 'ratio', label: 'Proportional Ratio', color: 'blue' },
  { value: 'pass_fail', label: 'Pass / Fail', color: 'purple' }
];

export const rfqStatusOptions: { value: RfqStatus; label: string; color: BadgeColor }[] = [
  { value: 'draft', label: 'Draft', color: 'warning' },
  { value: 'approved', label: 'Approved', color: 'blue' },
  { value: 'issued', label: 'Issued', color: 'primary' },
  { value: 'open', label: 'Open', color: 'indigo' },
  { value: 'closed', label: 'Closed', color: 'purple' },
  { value: 'under_evaluation', label: 'Under Evaluation', color: 'warning' },
  { value: 'awarded', label: 'Awarded', color: 'success' },
  { value: 'cancelled', label: 'Cancelled', color: 'error' },
  { value: 'failed', label: 'Failed', color: 'error' }
];

export const rfqLineStatusOptions: { value: RfqLineStatus; label: string; color: BadgeColor }[] = [
  { value: 'open', label: 'Open', color: 'blue' },
  { value: 'partially_awarded', label: 'Partially Awarded', color: 'warning' },
  { value: 'awarded', label: 'Awarded', color: 'success' },
  { value: 'cancelled', label: 'Cancelled', color: 'error' },
  { value: 'failed', label: 'Failed', color: 'error' }
];

export const publicationChannelOptions: { value: TenderPublicationChannel; label: string }[] = [
  { value: 'supplier_portal', label: 'Supplier Portal' },
  { value: 'company_website', label: 'Company Website' },
  { value: 'newspaper', label: 'National Newspaper' },
  { value: 'ppa_portal', label: 'PPA Tender Portal' },
  { value: 'notice_board', label: 'Notice Board' },
  { value: 'email_broadcast', label: 'Email Broadcast' },
  { value: 'radio', label: 'Radio Broadcast' },
  { value: 'television', label: 'Television Notice' }
];

export const invitationMethodOptions: { value: RfqInvitationMethod; label: string }[] = [
  { value: 'portal', label: 'Supplier Portal' },
  { value: 'email', label: 'Email' },
  { value: 'letter', label: 'Official Letter' },
  { value: 'walk_in', label: 'Walk-In Collection' }
];

export const rfqSupplierStatusOptions: { value: RfqSupplierStatus; label: string; color: BadgeColor }[] = [
  { value: 'invited', label: 'Invited', color: 'blue' },
  { value: 'acknowledged', label: 'Acknowledged', color: 'primary' },
  { value: 'responded', label: 'Responded', color: 'success' },
  { value: 'declined', label: 'Declined', color: 'warning' },
  { value: 'disqualified', label: 'Disqualified', color: 'error' },
  { value: 'no_response', label: 'No Response', color: 'warning' }
];

export const bidEnvelopeTypeOptions: { value: BidEnvelopeType; label: string; color: BadgeColor }[] = [
  { value: 'single', label: 'Single Envelope', color: 'blue' },
  { value: 'technical', label: 'Technical Envelope', color: 'indigo' },
  { value: 'financial', label: 'Financial Envelope', color: 'primary' }
];

export const bidSubmissionStatusOptions: { value: BidSubmissionStatus; label: string; color: BadgeColor }[] = [
  { value: 'received', label: 'Received (Sealed)', color: 'primary' },
  { value: 'opened', label: 'Opened', color: 'success' },
  { value: 'withdrawn', label: 'Withdrawn', color: 'warning' },
  { value: 'rejected_late', label: 'Rejected Late', color: 'error' },
  { value: 'rejected_at_opening', label: 'Rejected at Opening', color: 'error' },
  { value: 'disqualified', label: 'Disqualified', color: 'error' }
];

export const bidOpeningStatusOptions: { value: BidOpeningStatus; label: string; color: BadgeColor }[] = [
  { value: 'draft', label: 'Draft Minutes', color: 'warning' },
  { value: 'finalised', label: 'Finalised (Locked)', color: 'success' },
  { value: 'corrected', label: 'Corrected', color: 'indigo' }
];

export const quotationStatusOptions: { value: QuotationStatus; label: string; color: BadgeColor }[] = [
  { value: 'received', label: 'Received', color: 'blue' },
  { value: 'under_evaluation', label: 'Under Evaluation', color: 'indigo' },
  { value: 'shortlisted', label: 'Shortlisted', color: 'primary' },
  { value: 'negotiating', label: 'Negotiating', color: 'purple' },
  { value: 'awarded', label: 'Awarded', color: 'success' },
  { value: 'partially_awarded', label: 'Partially Awarded', color: 'success' },
  { value: 'non_responsive', label: 'Non-Responsive', color: 'error' },
  { value: 'rejected', label: 'Rejected', color: 'error' },
  { value: 'superseded', label: 'Superseded', color: 'warning' },
  { value: 'expired', label: 'Expired', color: 'warning' }
];

export const incotermOptions: { value: Incoterm; label: string }[] = [
  { value: 'ddp', label: 'DDP — Delivered Duty Paid' },
  { value: 'dap', label: 'DAP — Delivered at Place' },
  { value: 'cif', label: 'CIF — Cost, Insurance & Freight' },
  { value: 'cfr', label: 'CFR — Cost and Freight' },
  { value: 'fob', label: 'FOB — Free on Board' },
  { value: 'exw', label: 'EXW — Ex Works' }
];

export const evaluationStageOptions: { value: EvaluationStage; label: string; color: BadgeColor }[] = [
  { value: 'preliminary', label: 'Preliminary', color: 'blue' },
  { value: 'technical', label: 'Technical', color: 'indigo' },
  { value: 'financial', label: 'Financial', color: 'primary' },
  { value: 'combined', label: 'Combined', color: 'purple' }
];

export const evaluationStatusOptions: { value: EvaluationStatus; label: string; color: BadgeColor }[] = [
  { value: 'draft', label: 'Draft', color: 'warning' },
  { value: 'submitted', label: 'Submitted', color: 'blue' },
  { value: 'approved', label: 'Approved', color: 'success' },
  { value: 'returned', label: 'Returned', color: 'warning' },
  { value: 'cancelled', label: 'Cancelled', color: 'error' }
];

export const awardBasisOptions: { value: AwardBasis; label: string; color: BadgeColor }[] = [
  { value: 'lowest_evaluated', label: 'Lowest Evaluated', color: 'blue' },
  { value: 'best_value', label: 'Best Value (Weighted)', color: 'indigo' },
  { value: 'single_source', label: 'Single Source', color: 'purple' },
  { value: 'emergency', label: 'Emergency', color: 'error' },
  { value: 'framework_call_off', label: 'Framework Call-Off', color: 'primary' },
  { value: 'direct_exception', label: 'Direct Exception', color: 'warning' }
];

export const awardStatusOptions: { value: AwardStatus; label: string; color: BadgeColor }[] = [
  { value: 'draft', label: 'Draft', color: 'warning' },
  { value: 'submitted', label: 'Submitted', color: 'blue' },
  { value: 'approved', label: 'Approved', color: 'success' },
  { value: 'returned', label: 'Returned', color: 'warning' },
  { value: 'rejected', label: 'Rejected', color: 'error' },
  { value: 'converted', label: 'Converted to PO', color: 'primary' },
  { value: 'cancelled', label: 'Cancelled', color: 'error' }
];

export const requiredDocumentTypeOptions: { value: SupplierDocumentType; label: string }[] = [
  { value: 'trade_license', label: 'Renewed Trade License' },
  { value: 'tax_clearance', label: 'Tax Clearance Certificate' },
  { value: 'tin_certificate', label: 'TIN Registration Certificate' },
  { value: 'vat_certificate', label: 'VAT Registration Certificate' },
  { value: 'ppa_registration', label: 'PPA Supplier Registration' },
  { value: 'manufacturer_authorization', label: 'Manufacturer Authorization Letter' },
  { value: 'audited_financials', label: 'Audited Financial Statements' },
  { value: 'experience_letter', label: 'Prior Experience Letters' },
  { value: 'iso_certificate', label: 'ISO Quality Certificate' },
  { value: 'technical_proposal', label: 'Signed Technical Proposal' },
  { value: 'financial_proposal', label: 'Signed Financial Proposal' },
  { value: 'power_of_attorney', label: 'Power of Attorney' }
];

export const documentReviewResultOptions: { value: DocumentReviewResult; label: string; color: BadgeColor }[] = [
  { value: 'pending', label: 'Pending Check', color: 'warning' },
  { value: 'compliant', label: 'Compliant', color: 'success' },
  { value: 'non_compliant', label: 'Non-Compliant', color: 'error' },
  { value: 'returned', label: 'Returned', color: 'warning' },
  { value: 'waived', label: 'Waived', color: 'purple' }
];

// ─── Reactive Stores (Seeded directly from procurement-v4.sql #5 examples) ───
export const evaluationCriteriaStore = ref<EvaluationCriterionRecord[]>([
  {
    id: 1,
    uuid: 'ec-001',
    code: 'TECH-SPEC',
    name: 'Technical Specification Compliance',
    description: 'Measures conformity with engineering specifications, duty cycle capacity, electrical standards, and spare parts availability.',
    weight_percent: 40,
    maximum_score: 100,
    minimum_pass_score: 60,
    is_knockout: true,
    display_order: 1,
    criterion_type_lookup_value_id: 'technical',
    scoring_method_lookup_value_id: 'manual',
    procurement_category_id: null,
    entity_id: 'ENT-SE',
    state: 'active'
  },
  {
    id: 2,
    uuid: 'ec-002',
    code: 'PRICE',
    name: 'Evaluated Landed Cost',
    description: 'Automated lowest-price formula over normalized ETB landed cost including freight, duties, and unconditional discounts.',
    weight_percent: 40,
    maximum_score: 100,
    minimum_pass_score: null,
    is_knockout: false,
    display_order: 2,
    criterion_type_lookup_value_id: 'financial',
    scoring_method_lookup_value_id: 'lowest_price',
    procurement_category_id: null,
    entity_id: 'ENT-SE',
    state: 'active'
  },
  {
    id: 3,
    uuid: 'ec-003',
    code: 'DELIVERY',
    name: 'Delivery Schedule & Lead Time',
    description: 'Evaluates committed lead time against required delivery window and local buffer stock capacity.',
    weight_percent: 10,
    maximum_score: 100,
    minimum_pass_score: null,
    is_knockout: false,
    display_order: 3,
    criterion_type_lookup_value_id: 'delivery',
    scoring_method_lookup_value_id: 'ratio',
    procurement_category_id: null,
    entity_id: 'ENT-SE',
    state: 'active'
  },
  {
    id: 4,
    uuid: 'ec-004',
    code: 'WARRANTY',
    name: 'Warranty & After-Sales Support',
    description: 'Assesses OEM warranty duration, certified local technician coverage, and preventative maintenance commitment.',
    weight_percent: 10,
    maximum_score: 100,
    minimum_pass_score: null,
    is_knockout: false,
    display_order: 4,
    criterion_type_lookup_value_id: 'commercial',
    scoring_method_lookup_value_id: 'manual',
    procurement_category_id: 'CAT-CAPEX',
    entity_id: 'ENT-SE',
    state: 'active'
  },
  {
    id: 5,
    uuid: 'ec-005',
    code: 'COMP-DOC',
    name: 'Statutory Eligibility & Licensing',
    description: 'Mandatory pass/fail verification of valid trade license, tax clearance, and PPA registration.',
    weight_percent: 0,
    maximum_score: 100,
    minimum_pass_score: 100,
    is_knockout: true,
    display_order: 5,
    criterion_type_lookup_value_id: 'compliance',
    scoring_method_lookup_value_id: 'pass_fail',
    procurement_category_id: null,
    entity_id: 'ENT-SE',
    state: 'active'
  }
]);

export const rfqsStore = ref<RfqRecord[]>([
  {
    id: 2140,
    uuid: 'rfq-2140',
    rfq_number: 'RFQ-2026-0140',
    title: 'Lobby Espresso Machines',
    scope_description: 'Supply, installation, water-filtration hookup, and barista calibration for 2 dual-group commercial espresso machines and 2 precision conical burr coffee grinders for the Main Lobby Lounge.',
    contact_information: 'Central Procurement Unit · Hanna Girma · procurement@sheratonaddis.et · +251 11 517 1717',
    publish_at: '2026-11-30',
    issued_at: null,
    closing_at: '2026-12-15',
    clarification_deadline_at: '2026-12-10',
    validity_days: 60,
    estimated_value: 680000,
    minimum_quotations: 2,
    allows_partial_bid: false,
    allows_alternative_offer: false,
    is_public: true,
    delivery_terms: 'DDP Sheraton Addis Main Store including on-site installation and commissioning.',
    payment_terms_text: 'Net 30 Days after commissioning sign-off.',
    quotations_finalized_at: null,
    below_minimum_reason: '',
    cancelled_at: null,
    notes: 'Full Step 1–5 walkthrough tender pre-populated with RFQ lines, 100% evaluation criteria, required documents, and RFQ suppliers.',
    procurement_unit_id: 'CPU-01',
    procurement_category_id: 'CAT-CAPEX',
    purchase_method_id: 'RESTRICTED_TENDER',
    demand_consolidation_id: null,
    reissued_from_rfq_id: null,
    entity_id: 'ENT-SA',
    currency_id: 'ETB',
    delivery_location_id: 'LOC-45',
    payment_term_id: 'NET-30',
    buyer_employee_id: 'EMP-92',
    document_id: 'DOC-RFQ-2026-0140',
    rfq_status_lookup_value_id: 'draft',
    state: 'active'
  },
  {
    id: 2114,
    uuid: 'rfq-2114',
    rfq_number: 'RFQ-2026-0114',
    title: 'Kitchen Hood Dishwashers',
    scope_description: 'Supply, commissioning, and operator training for 3 heavy-duty 380V 3-phase commercial hood dishwashers with integrated chemical dosing pumps for Sheraton Addis main banquet kitchen.',
    contact_information: 'Central Procurement Unit · Hanna Girma · procurement@sheratonaddis.et · +251 11 517 1717',
    publish_at: '2026-08-04',
    issued_at: '2026-08-05',
    closing_at: '2026-08-19',
    clarification_deadline_at: '2026-08-14',
    validity_days: 60,
    estimated_value: 900000,
    minimum_quotations: 3,
    allows_partial_bid: false,
    allows_alternative_offer: false,
    is_public: true,
    delivery_terms: 'DDP Sheraton Addis Main Store (or FOB European port for foreign OEM bidders; evaluated on landed ETB basis).',
    payment_terms_text: 'Irrevocable L/C at Sight for foreign suppliers; Net 30 Days after commissioning acceptance for local suppliers.',
    quotations_finalized_at: '2026-08-19 17:00',
    below_minimum_reason: '',
    cancelled_at: null,
    notes: 'Two-envelope national & international open tender approved by Tender Committee COM-TND-031.',
    procurement_unit_id: 'CPU-01',
    procurement_category_id: 'CAT-CAPEX',
    purchase_method_id: 'OPEN_TENDER',
    demand_consolidation_id: null,
    reissued_from_rfq_id: null,
    entity_id: 'ENT-SA',
    currency_id: 'ETB',
    delivery_location_id: 'LOC-40',
    payment_term_id: 'LC-SIGHT',
    buyer_employee_id: 'EMP-88',
    document_id: 'DOC-RFQ-2026-0114',
    rfq_status_lookup_value_id: 'awarded',
    state: 'active'
  },
  {
    id: 2126,
    uuid: 'rfq-2126',
    rfq_number: 'RFQ-2026-0126',
    title: 'Q3 Laundry Chemicals',
    scope_description: 'Supply of 100 cans (20 L each) of high-alkali industrial laundry detergent compatible with automated dosing units across Housekeeping and Le Spa.',
    contact_information: 'Branch Buying Desk · Hanna Girma · procurement@sheratonaddis.et',
    publish_at: '2026-09-02',
    issued_at: '2026-09-02',
    closing_at: '2026-09-12',
    clarification_deadline_at: '2026-09-09',
    validity_days: 30,
    estimated_value: 64000,
    minimum_quotations: 3,
    allows_partial_bid: true,
    allows_alternative_offer: false,
    is_public: false,
    delivery_terms: 'DDP Main Store with Material Safety Data Sheets (MSDS) attached.',
    payment_terms_text: 'Net 30 Days after goods receipt acceptance.',
    quotations_finalized_at: '2026-09-12 17:00',
    below_minimum_reason: '',
    cancelled_at: null,
    notes: 'Partial quantity bids permitted to split supply across qualified chemical distributors.',
    procurement_unit_id: 'BBD-02',
    procurement_category_id: 'CAT-CHEM',
    purchase_method_id: 'RFQ',
    demand_consolidation_id: 701,
    reissued_from_rfq_id: null,
    entity_id: 'ENT-SA',
    currency_id: 'ETB',
    delivery_location_id: 'LOC-40',
    payment_term_id: 'NET-30',
    buyer_employee_id: 'EMP-88',
    document_id: 'DOC-RFQ-2026-0126',
    rfq_status_lookup_value_id: 'under_evaluation',
    state: 'active'
  },
  {
    id: 2141,
    uuid: 'rfq-2141',
    rfq_number: 'RFQ-2026-0141',
    title: 'Branch Wi-Fi 6 Access Points',
    scope_description: 'Supply and delivery of 24 enterprise indoor Wi-Fi 6 ceiling access points with PoE+ injectors and mounting brackets for Sheraton Addis guest wing floors 3 to 6.',
    contact_information: 'Central Procurement Unit · Hanna Girma · procurement@sheratonaddis.et',
    publish_at: '2026-12-02',
    issued_at: '2026-12-02',
    closing_at: '2026-12-22',
    clarification_deadline_at: '2026-12-17',
    validity_days: 45,
    estimated_value: 540000,
    minimum_quotations: 2,
    allows_partial_bid: false,
    allows_alternative_offer: true,
    is_public: false,
    delivery_terms: 'DDP Sheraton Addis IT Store with 3-year OEM warranty and serial manifest.',
    payment_terms_text: 'Net 30 Days after goods receipt and hardware inspection.',
    quotations_finalized_at: null,
    below_minimum_reason: '',
    cancelled_at: null,
    notes: 'Direct quotation RFQ issued to pre-qualified telecom & IT hardware suppliers.',
    procurement_unit_id: 'CPU-01',
    procurement_category_id: 'CAT-CAPEX',
    purchase_method_id: 'RFQ',
    demand_consolidation_id: null,
    reissued_from_rfq_id: null,
    entity_id: 'ENT-SA',
    currency_id: 'ETB',
    delivery_location_id: 'LOC-45',
    payment_term_id: 'NET-30',
    buyer_employee_id: 'EMP-88',
    document_id: 'DOC-RFQ-2026-0141',
    rfq_status_lookup_value_id: 'issued',
    state: 'active'
  },
  {
    id: 2142,
    uuid: 'rfq-2142',
    rfq_number: 'RFQ-2026-0142',
    title: 'Data Center UPS Batteries',
    scope_description: 'Supply and replacement of 16 sealed maintenance-free VRLA 12V 9Ah battery modules for primary server room online UPS racks.',
    contact_information: 'Central Procurement Unit · Marta Tadesse · it.proc@sheratonaddis.et',
    publish_at: '2026-11-29',
    issued_at: '2026-11-29',
    closing_at: '2026-12-10',
    clarification_deadline_at: '2026-12-08',
    validity_days: 30,
    estimated_value: 288000,
    minimum_quotations: 2,
    allows_partial_bid: true,
    allows_alternative_offer: true,
    is_public: false,
    delivery_terms: 'DDP Server Room Annex with manufacturing date within last 6 months.',
    payment_terms_text: 'Net 30 Days after delivery acceptance.',
    quotations_finalized_at: null,
    below_minimum_reason: '',
    cancelled_at: null,
    notes: 'Open RFQ awaiting supplier quotation submission.',
    procurement_unit_id: 'CPU-01',
    procurement_category_id: 'CAT-CAPEX',
    purchase_method_id: 'RFQ',
    demand_consolidation_id: null,
    reissued_from_rfq_id: null,
    entity_id: 'ENT-SA',
    currency_id: 'ETB',
    delivery_location_id: 'LOC-45',
    payment_term_id: 'NET-30',
    buyer_employee_id: 'EMP-92',
    document_id: 'DOC-RFQ-2026-0142',
    rfq_status_lookup_value_id: 'open',
    state: 'active'
  }
]);

export const rfqTenderDetailsStore = ref<RfqTenderDetailRecord[]>([
  {
    id: 1,
    uuid: 'rtd-1',
    rfq_id: 2114,
    is_sealed: true,
    is_two_envelope: true,
    opening_at: '2026-08-20 10:00',
    opening_location: 'Sheraton Addis — Procurement Boardroom B',
    bid_bond_required: true,
    bid_bond_percent: 2,
    bid_bond_amount: 18000,
    bid_bond_validity_days: 90,
    performance_bond_percent: 10,
    document_fee: 300,
    eligibility_criteria: 'Authorized commercial kitchen OEM or sole distributor with minimum 3 years hospitality installation track record and valid Ethiopian tax clearance (or home-country equivalent).',
    state: 'active'
  },
  {
    id: 2,
    uuid: 'rtd-2',
    rfq_id: 2130,
    is_sealed: true,
    is_two_envelope: true,
    opening_at: '2026-10-31 10:00',
    opening_location: 'Sheraton Addis — Procurement Boardroom B',
    bid_bond_required: true,
    bid_bond_percent: 2,
    bid_bond_amount: 48000,
    bid_bond_validity_days: 120,
    performance_bond_percent: 10,
    document_fee: 500,
    eligibility_criteria: 'ISO 9001 certified industrial laundry manufacturer or authorized regional partner with certified steam-rigging engineers in Ethiopia.',
    state: 'active'
  },
  {
    id: 3,
    uuid: 'rtd-3',
    rfq_id: 2131,
    is_sealed: true,
    is_two_envelope: false,
    opening_at: '2026-11-21 10:00',
    opening_location: 'Sheraton Addis — Conference Room C',
    bid_bond_required: false,
    bid_bond_percent: null,
    bid_bond_amount: null,
    bid_bond_validity_days: null,
    performance_bond_percent: null,
    document_fee: null,
    eligibility_criteria: 'Pre-qualified industrial cleaning service providers holding valid occupational safety insurance and NFPA-96 hood cleaning certification.',
    state: 'active'
  },
  {
    id: 4,
    uuid: 'rtd-4',
    rfq_id: 2140,
    is_sealed: true,
    is_two_envelope: true,
    opening_at: '2026-12-16 10:00',
    opening_location: 'Sheraton Addis — Procurement Boardroom A',
    bid_bond_required: true,
    bid_bond_percent: 2,
    bid_bond_amount: 13600,
    bid_bond_validity_days: 90,
    performance_bond_percent: 10,
    document_fee: 300,
    eligibility_criteria: 'Authorized commercial coffee equipment distributor with certified local service technicians and valid Ethiopian trade license.',
    state: 'active'
  }
]);

export const rfqEvaluationCriteriaStore = ref<RfqEvaluationCriterionRecord[]>([
  { id: 1, uuid: 'rec-1', rfq_id: 2114, evaluation_criterion_id: 1, weight_percent: 40, maximum_score: 100, minimum_pass_score: 60, is_knockout: true, display_order: 1, state: 'active' },
  { id: 2, uuid: 'rec-2', rfq_id: 2114, evaluation_criterion_id: 2, weight_percent: 40, maximum_score: 100, minimum_pass_score: null, is_knockout: false, display_order: 2, state: 'active' },
  { id: 3, uuid: 'rec-3', rfq_id: 2114, evaluation_criterion_id: 3, weight_percent: 10, maximum_score: 100, minimum_pass_score: null, is_knockout: false, display_order: 3, state: 'active' },
  { id: 4, uuid: 'rec-4', rfq_id: 2114, evaluation_criterion_id: 4, weight_percent: 10, maximum_score: 100, minimum_pass_score: null, is_knockout: false, display_order: 4, state: 'active' },
  { id: 5, uuid: 'rec-5', rfq_id: 2130, evaluation_criterion_id: 1, weight_percent: 45, maximum_score: 100, minimum_pass_score: 65, is_knockout: true, display_order: 1, state: 'active' },
  { id: 6, uuid: 'rec-6', rfq_id: 2130, evaluation_criterion_id: 2, weight_percent: 35, maximum_score: 100, minimum_pass_score: null, is_knockout: false, display_order: 2, state: 'active' },
  { id: 7, uuid: 'rec-7', rfq_id: 2130, evaluation_criterion_id: 3, weight_percent: 10, maximum_score: 100, minimum_pass_score: null, is_knockout: false, display_order: 3, state: 'active' },
  { id: 8, uuid: 'rec-8', rfq_id: 2130, evaluation_criterion_id: 4, weight_percent: 10, maximum_score: 100, minimum_pass_score: null, is_knockout: false, display_order: 4, state: 'active' },
  { id: 9, uuid: 'rec-9', rfq_id: 2126, evaluation_criterion_id: 2, weight_percent: 70, maximum_score: 100, minimum_pass_score: null, is_knockout: false, display_order: 1, state: 'active' },
  { id: 10, uuid: 'rec-10', rfq_id: 2126, evaluation_criterion_id: 3, weight_percent: 30, maximum_score: 100, minimum_pass_score: null, is_knockout: false, display_order: 2, state: 'active' },
  { id: 11, uuid: 'rec-11', rfq_id: 2140, evaluation_criterion_id: 1, weight_percent: 40, maximum_score: 100, minimum_pass_score: 60, is_knockout: true, display_order: 1, state: 'active' },
  { id: 12, uuid: 'rec-12', rfq_id: 2140, evaluation_criterion_id: 2, weight_percent: 40, maximum_score: 100, minimum_pass_score: null, is_knockout: false, display_order: 2, state: 'active' },
  { id: 13, uuid: 'rec-13', rfq_id: 2140, evaluation_criterion_id: 3, weight_percent: 20, maximum_score: 100, minimum_pass_score: null, is_knockout: false, display_order: 3, state: 'active' },
  { id: 14, uuid: 'rec-14', rfq_id: 2131, evaluation_criterion_id: 1, weight_percent: 40, maximum_score: 100, minimum_pass_score: 60, is_knockout: true, display_order: 1, state: 'active' },
  { id: 15, uuid: 'rec-15', rfq_id: 2131, evaluation_criterion_id: 2, weight_percent: 45, maximum_score: 100, minimum_pass_score: null, is_knockout: false, display_order: 2, state: 'active' },
  { id: 16, uuid: 'rec-16', rfq_id: 2131, evaluation_criterion_id: 3, weight_percent: 15, maximum_score: 100, minimum_pass_score: null, is_knockout: false, display_order: 3, state: 'active' },
  { id: 17, uuid: 'rec-17', rfq_id: 2141, evaluation_criterion_id: 1, weight_percent: 40, maximum_score: 100, minimum_pass_score: 65, is_knockout: true, display_order: 1, state: 'active' },
  { id: 18, uuid: 'rec-18', rfq_id: 2141, evaluation_criterion_id: 2, weight_percent: 45, maximum_score: 100, minimum_pass_score: null, is_knockout: false, display_order: 2, state: 'active' },
  { id: 19, uuid: 'rec-19', rfq_id: 2141, evaluation_criterion_id: 3, weight_percent: 15, maximum_score: 100, minimum_pass_score: null, is_knockout: false, display_order: 3, state: 'active' },
  { id: 20, uuid: 'rec-20', rfq_id: 2142, evaluation_criterion_id: 2, weight_percent: 65, maximum_score: 100, minimum_pass_score: null, is_knockout: false, display_order: 1, state: 'active' },
  { id: 21, uuid: 'rec-21', rfq_id: 2142, evaluation_criterion_id: 3, weight_percent: 35, maximum_score: 100, minimum_pass_score: null, is_knockout: false, display_order: 2, state: 'active' }
]);

export const rfqLinesStore = ref<RfqLineRecord[]>([
  {
    id: 1,
    uuid: 'rfql-1',
    rfq_id: 2114,
    line_number: 1,
    product_id: 'PRD-DW300',
    description: 'Hood Dishwasher',
    specification: 'Stainless steel AISI 304, 60 racks/hr minimum, integrated rinse booster, detergent & rinse-aid dosing pumps.',
    quantity: 3,
    estimated_unit_price: 300000,
    estimated_amount: 900000,
    required_date: '2026-09-15',
    allows_partial_quantity: false,
    procurement_category_id: 'CAT-CAPEX',
    procurement_plan_version_line_id: 'PLN-L2',
    measurement_id: 'pcs',
    rfq_line_status_lookup_value_id: 'awarded',
    state: 'active'
  },
  {
    id: 2,
    uuid: 'rfql-2',
    rfq_id: 2120,
    line_number: 1,
    product_id: 'PRD-TOMA',
    description: 'Fresh Tomato',
    specification: 'Firm ripe Roma/Salad grade, crate packed, morning harvest, < 2% bruising.',
    quantity: 500,
    estimated_unit_price: 45,
    estimated_amount: 22500,
    required_date: '2026-08-12',
    allows_partial_quantity: false,
    procurement_category_id: 'CAT-FB',
    procurement_plan_version_line_id: 'PLN-L1',
    measurement_id: 'kg',
    rfq_line_status_lookup_value_id: 'awarded',
    state: 'active'
  },
  {
    id: 3,
    uuid: 'rfql-3',
    rfq_id: 2130,
    line_number: 1,
    product_id: null,
    description: 'Washer-Extractor (30 kg)',
    specification: 'High-spin freestanding 30 kg drum, G-factor >= 350, dual steam/electric heating, programmable microprocessor.',
    quantity: 2,
    estimated_unit_price: 1200000,
    estimated_amount: 2400000,
    required_date: '2026-12-20',
    allows_partial_quantity: false,
    procurement_category_id: 'CAT-CAPEX',
    procurement_plan_version_line_id: 'PLN-L2',
    measurement_id: 'pcs',
    rfq_line_status_lookup_value_id: 'open',
    state: 'active'
  },
  {
    id: 4,
    uuid: 'rfql-4',
    rfq_id: 2126,
    line_number: 1,
    product_id: 'PRD-LD20',
    description: 'Laundry Detergent (20 L)',
    specification: 'Heavy-duty enzymatic liquid detergent, pH 10.5–11.5, biodegradable surfactant blend, sealed 20 L jerrycan.',
    quantity: 100,
    estimated_unit_price: 640,
    estimated_amount: 64000,
    required_date: '2026-09-25',
    allows_partial_quantity: true,
    procurement_category_id: 'CAT-CHEM',
    procurement_plan_version_line_id: 'PLN-L3',
    measurement_id: 'can',
    rfq_line_status_lookup_value_id: 'open',
    state: 'active'
  },
  {
    id: 5,
    uuid: 'rfql-5',
    rfq_id: 2131,
    line_number: 1,
    product_id: null,
    description: 'Exhaust Hood Cleaning',
    specification: 'Full caustic degreasing of canopies, baffle filters, plenum, risers, and rooftop extraction fans with before/after photo report.',
    quantity: 4,
    estimated_unit_price: 45000,
    estimated_amount: 180000,
    required_date: '2026-12-01',
    allows_partial_quantity: false,
    procurement_category_id: 'CAT-SVC',
    procurement_plan_version_line_id: 'PLN-L4',
    measurement_id: 'lot',
    rfq_line_status_lookup_value_id: 'open',
    state: 'active'
  },
  {
    id: 6,
    uuid: 'rfql-6',
    rfq_id: 2140,
    line_number: 1,
    product_id: null,
    description: '2-Group Espresso Machine',
    specification: 'Dual boiler 11 L stainless steel, rotary pump, dual steam wands, programmable volumetric dosing, 220–240V.',
    quantity: 2,
    estimated_unit_price: 280000,
    estimated_amount: 560000,
    required_date: '2027-01-15',
    allows_partial_quantity: false,
    procurement_category_id: 'CAT-CAPEX',
    procurement_plan_version_line_id: 'PLN-L2',
    measurement_id: 'pcs',
    rfq_line_status_lookup_value_id: 'open',
    state: 'active'
  },
  {
    id: 7,
    uuid: 'rfql-7',
    rfq_id: 2140,
    line_number: 2,
    product_id: null,
    description: 'Burr Coffee Grinder',
    specification: '68 mm hardened steel conical burrs, stepless micrometric grind adjustment, 1.5 kg hopper, digital timer.',
    quantity: 2,
    estimated_unit_price: 60000,
    estimated_amount: 120000,
    required_date: '2027-01-15',
    allows_partial_quantity: false,
    procurement_category_id: 'CAT-CAPEX',
    procurement_plan_version_line_id: 'PLN-L2',
    measurement_id: 'pcs',
    rfq_line_status_lookup_value_id: 'open',
    state: 'active'
  },
  {
    id: 1411,
    uuid: 'rfql-1411',
    rfq_id: 2141,
    line_number: 1,
    product_id: 'PRD-AP6',
    description: 'Enterprise Wi-Fi 6 Ceiling Access Point',
    specification: 'Dual-band 802.11ax 4x4 MU-MIMO, 2.5G PoE+ uplink, centralized controller support, 3-year OEM warranty.',
    quantity: 24,
    estimated_unit_price: 19500,
    estimated_amount: 468000,
    required_date: '2027-01-12',
    allows_partial_quantity: false,
    procurement_category_id: 'CAT-CAPEX',
    procurement_plan_version_line_id: 'PLN-L2',
    measurement_id: 'pcs',
    rfq_line_status_lookup_value_id: 'open',
    state: 'active'
  },
  {
    id: 1412,
    uuid: 'rfql-1412',
    rfq_id: 2141,
    line_number: 2,
    product_id: 'PRD-POE30',
    description: 'PoE+ Injector & Ceiling Mount Kit',
    specification: '802.3at 30W gigabit injector paired with universal T-bar suspended ceiling mounting bracket.',
    quantity: 24,
    estimated_unit_price: 3000,
    estimated_amount: 72000,
    required_date: '2027-01-12',
    allows_partial_quantity: false,
    procurement_category_id: 'CAT-CAPEX',
    procurement_plan_version_line_id: 'PLN-L2',
    measurement_id: 'sets',
    rfq_line_status_lookup_value_id: 'open',
    state: 'active'
  },
  {
    id: 1421,
    uuid: 'rfql-1421',
    rfq_id: 2142,
    line_number: 1,
    product_id: 'PRD-BAT12',
    description: 'VRLA 12V 9Ah UPS Battery Module',
    specification: 'Sealed AGM lead-acid, F2 6.35 mm faston terminals, fresh batch manufactured within 6 months.',
    quantity: 16,
    estimated_unit_price: 15000,
    estimated_amount: 240000,
    required_date: '2026-12-20',
    allows_partial_quantity: true,
    procurement_category_id: 'CAT-CAPEX',
    procurement_plan_version_line_id: 'PLN-L2',
    measurement_id: 'pcs',
    rfq_line_status_lookup_value_id: 'open',
    state: 'active'
  },
  {
    id: 1422,
    uuid: 'rfql-1422',
    rfq_id: 2142,
    line_number: 2,
    product_id: null,
    description: 'Spent Battery Safe Disposal Service',
    specification: 'Collection, certified transport, and environmental recycling certificate for 16 replaced battery units.',
    quantity: 1,
    estimated_unit_price: 48000,
    estimated_amount: 48000,
    required_date: '2026-12-22',
    allows_partial_quantity: false,
    procurement_category_id: 'CAT-SVC',
    procurement_plan_version_line_id: 'PLN-L2',
    measurement_id: 'lot',
    rfq_line_status_lookup_value_id: 'open',
    state: 'active'
  }
]);

export const rfqSuppliersStore = ref<RfqSupplierRecord[]>([
  { id: 1, uuid: 'rs-1', rfq_id: 2114, supplier_id: 'SUP-501', contact_party_id: 'Abebe Kebede', supplier_qualification_id: 'SQUAL-2026-0600', invitation_method_lookup_value_id: 'email', invited_at: '2026-08-05', acknowledged_at: '2026-08-06', responded_at: null, declined_at: '2026-08-07', decline_reason: 'Heavy commercial dishwashers outside current import quota.', qualification_verified_at: '2026-08-05', document_fee_reference: null, outcome_notified_at: null, rfq_supplier_status_lookup_value_id: 'declined', state: 'active' },
  { id: 2, uuid: 'rs-2', rfq_id: 2114, supplier_id: 'SUP-503', contact_party_id: 'Lukas Weber', supplier_qualification_id: 'SQUAL-2026-0602', invitation_method_lookup_value_id: 'portal', invited_at: '2026-08-05', acknowledged_at: '2026-08-05', responded_at: '2026-08-18', declined_at: null, decline_reason: '', qualification_verified_at: '2026-08-05', document_fee_reference: 'RCPT-2026-881', outcome_notified_at: '2026-08-27', rfq_supplier_status_lookup_value_id: 'responded', state: 'active' },
  { id: 3, uuid: 'rs-3', rfq_id: 2114, supplier_id: 'SUP-540', contact_party_id: 'Lemlem Haile', supplier_qualification_id: 'SQUAL-2026-0603', invitation_method_lookup_value_id: 'portal', invited_at: '2026-08-05', acknowledged_at: '2026-08-06', responded_at: '2026-08-18', declined_at: null, decline_reason: '', qualification_verified_at: '2026-08-05', document_fee_reference: 'RCPT-2026-884', outcome_notified_at: '2026-08-27', rfq_supplier_status_lookup_value_id: 'responded', state: 'active' },
  { id: 4, uuid: 'rs-4', rfq_id: 2114, supplier_id: 'SUP-502', contact_party_id: 'Yonas Tadesse', supplier_qualification_id: 'SQUAL-2026-0601', invitation_method_lookup_value_id: 'letter', invited_at: '2026-08-05', acknowledged_at: '2026-08-06', responded_at: '2026-08-19', declined_at: null, decline_reason: '', qualification_verified_at: '2026-08-05', document_fee_reference: 'RCPT-2026-890', outcome_notified_at: '2026-08-27', rfq_supplier_status_lookup_value_id: 'disqualified', state: 'active' },
  { id: 5, uuid: 'rs-5', rfq_id: 2120, supplier_id: 'SUP-501', contact_party_id: 'Abebe Kebede', supplier_qualification_id: 'SQUAL-2026-0600', invitation_method_lookup_value_id: 'portal', invited_at: '2026-08-03', acknowledged_at: '2026-08-03', responded_at: '2026-08-07', declined_at: null, decline_reason: '', qualification_verified_at: '2026-08-03', document_fee_reference: null, outcome_notified_at: '2026-08-10', rfq_supplier_status_lookup_value_id: 'responded', state: 'active' },
  { id: 6, uuid: 'rs-6', rfq_id: 2126, supplier_id: 'SUP-501', contact_party_id: 'Abebe Kebede', supplier_qualification_id: 'SQUAL-2026-0600', invitation_method_lookup_value_id: 'email', invited_at: '2026-09-02', acknowledged_at: '2026-09-03', responded_at: '2026-09-10', declined_at: null, decline_reason: '', qualification_verified_at: '2026-09-02', document_fee_reference: null, outcome_notified_at: null, rfq_supplier_status_lookup_value_id: 'responded', state: 'active' },
  { id: 7, uuid: 'rs-7', rfq_id: 2126, supplier_id: 'SUP-540', contact_party_id: 'Lemlem Haile', supplier_qualification_id: 'SQUAL-2026-0603', invitation_method_lookup_value_id: 'portal', invited_at: '2026-09-02', acknowledged_at: '2026-09-02', responded_at: '2026-09-11', declined_at: null, decline_reason: '', qualification_verified_at: '2026-09-02', document_fee_reference: null, outcome_notified_at: null, rfq_supplier_status_lookup_value_id: 'responded', state: 'active' },
  { id: 8, uuid: 'rs-8', rfq_id: 2126, supplier_id: 'SUP-502', contact_party_id: 'Yonas Tadesse', supplier_qualification_id: 'SQUAL-2026-0601', invitation_method_lookup_value_id: 'portal', invited_at: '2026-09-02', acknowledged_at: '2026-09-03', responded_at: '2026-09-11', declined_at: null, decline_reason: '', qualification_verified_at: '2026-09-02', document_fee_reference: null, outcome_notified_at: null, rfq_supplier_status_lookup_value_id: 'responded', state: 'active' },
  { id: 14, uuid: 'rs-14', rfq_id: 2130, supplier_id: 'SUP-501', contact_party_id: 'Abebe Kebede', supplier_qualification_id: 'SQUAL-2026-0600', invitation_method_lookup_value_id: 'portal', invited_at: '2026-08-05', acknowledged_at: '2026-08-06', responded_at: '2026-08-18', declined_at: null, decline_reason: '', qualification_verified_at: '2026-08-05', document_fee_reference: 'RCP-2026-0412', outcome_notified_at: null, rfq_supplier_status_lookup_value_id: 'responded', state: 'active' },
  { id: 9, uuid: 'rs-9', rfq_id: 2130, supplier_id: 'SUP-503', contact_party_id: 'Lukas Weber', supplier_qualification_id: 'SQUAL-2026-0602', invitation_method_lookup_value_id: 'portal', invited_at: '2026-08-05', acknowledged_at: '2026-08-06', responded_at: '2026-08-19', declined_at: null, decline_reason: '', qualification_verified_at: '2026-08-05', document_fee_reference: 'RCP-2026-0419', outcome_notified_at: null, rfq_supplier_status_lookup_value_id: 'responded', state: 'active' },
  { id: 15, uuid: 'rs-15', rfq_id: 2130, supplier_id: 'SUP-540', contact_party_id: 'Lemlem Haile', supplier_qualification_id: 'SQUAL-2026-0603', invitation_method_lookup_value_id: 'email', invited_at: '2026-08-05', acknowledged_at: null, responded_at: null, declined_at: null, decline_reason: '', qualification_verified_at: '2026-08-05', document_fee_reference: null, outcome_notified_at: null, rfq_supplier_status_lookup_value_id: 'invited', state: 'active' },
  { id: 10, uuid: 'rs-10', rfq_id: 2131, supplier_id: 'SUP-501', contact_party_id: 'Abebe Kebede', supplier_qualification_id: 'SQUAL-2026-0600', invitation_method_lookup_value_id: 'portal', invited_at: '2026-11-28', acknowledged_at: '2026-11-29', responded_at: '2026-12-01', declined_at: null, decline_reason: '', qualification_verified_at: '2026-11-28', document_fee_reference: null, outcome_notified_at: null, rfq_supplier_status_lookup_value_id: 'responded', state: 'active' },
  { id: 16, uuid: 'rs-16', rfq_id: 2131, supplier_id: 'SUP-503', contact_party_id: 'Lukas Weber', supplier_qualification_id: 'SQUAL-2026-0602', invitation_method_lookup_value_id: 'portal', invited_at: '2026-11-28', acknowledged_at: '2026-11-29', responded_at: '2026-12-02', declined_at: null, decline_reason: '', qualification_verified_at: '2026-11-28', document_fee_reference: null, outcome_notified_at: null, rfq_supplier_status_lookup_value_id: 'responded', state: 'active' },
  { id: 17, uuid: 'rs-17', rfq_id: 2131, supplier_id: 'SUP-540', contact_party_id: 'Lemlem Haile', supplier_qualification_id: 'SQUAL-2026-0603', invitation_method_lookup_value_id: 'email', invited_at: '2026-11-28', acknowledged_at: null, responded_at: null, declined_at: null, decline_reason: '', qualification_verified_at: '2026-11-28', document_fee_reference: null, outcome_notified_at: null, rfq_supplier_status_lookup_value_id: 'invited', state: 'active' },
  { id: 11, uuid: 'rs-11', rfq_id: 2140, supplier_id: 'SUP-501', contact_party_id: 'Abebe Kebede', supplier_qualification_id: 'SQUAL-2026-0600', invitation_method_lookup_value_id: 'portal', invited_at: null, acknowledged_at: null, responded_at: null, declined_at: null, decline_reason: '', qualification_verified_at: '2026-11-30', document_fee_reference: null, outcome_notified_at: null, rfq_supplier_status_lookup_value_id: 'invited', state: 'active' },
  { id: 12, uuid: 'rs-12', rfq_id: 2140, supplier_id: 'SUP-503', contact_party_id: 'Lukas Weber', supplier_qualification_id: 'SQUAL-2026-0602', invitation_method_lookup_value_id: 'portal', invited_at: null, acknowledged_at: null, responded_at: null, declined_at: null, decline_reason: '', qualification_verified_at: '2026-11-30', document_fee_reference: null, outcome_notified_at: null, rfq_supplier_status_lookup_value_id: 'invited', state: 'active' },
  { id: 13, uuid: 'rs-13', rfq_id: 2140, supplier_id: 'SUP-540', contact_party_id: 'Lemlem Haile', supplier_qualification_id: 'SQUAL-2026-0603', invitation_method_lookup_value_id: 'email', invited_at: null, acknowledged_at: null, responded_at: null, declined_at: null, decline_reason: '', qualification_verified_at: '2026-11-30', document_fee_reference: null, outcome_notified_at: null, rfq_supplier_status_lookup_value_id: 'invited', state: 'active' },
  { id: 18, uuid: 'rs-18', rfq_id: 2141, supplier_id: 'SUP-501', contact_party_id: 'Abebe Kebede', supplier_qualification_id: 'SQUAL-2026-0600', invitation_method_lookup_value_id: 'portal', invited_at: '2026-12-02', acknowledged_at: null, responded_at: null, declined_at: null, decline_reason: '', qualification_verified_at: '2026-12-02', document_fee_reference: null, outcome_notified_at: null, rfq_supplier_status_lookup_value_id: 'invited', state: 'active' },
  { id: 19, uuid: 'rs-19', rfq_id: 2141, supplier_id: 'SUP-503', contact_party_id: 'Lukas Weber', supplier_qualification_id: 'SQUAL-2026-0602', invitation_method_lookup_value_id: 'portal', invited_at: '2026-12-02', acknowledged_at: null, responded_at: null, declined_at: null, decline_reason: '', qualification_verified_at: '2026-12-02', document_fee_reference: null, outcome_notified_at: null, rfq_supplier_status_lookup_value_id: 'invited', state: 'active' },
  { id: 20, uuid: 'rs-20', rfq_id: 2142, supplier_id: 'SUP-501', contact_party_id: 'Abebe Kebede', supplier_qualification_id: 'SQUAL-2026-0600', invitation_method_lookup_value_id: 'portal', invited_at: '2026-11-29', acknowledged_at: '2026-12-01', responded_at: null, declined_at: null, decline_reason: '', qualification_verified_at: '2026-11-29', document_fee_reference: null, outcome_notified_at: null, rfq_supplier_status_lookup_value_id: 'acknowledged', state: 'active' },
  { id: 21, uuid: 'rs-21', rfq_id: 2142, supplier_id: 'SUP-540', contact_party_id: 'Lemlem Haile', supplier_qualification_id: 'SQUAL-2026-0603', invitation_method_lookup_value_id: 'portal', invited_at: '2026-11-29', acknowledged_at: '2026-12-01', responded_at: null, declined_at: null, decline_reason: '', qualification_verified_at: '2026-11-29', document_fee_reference: null, outcome_notified_at: null, rfq_supplier_status_lookup_value_id: 'acknowledged', state: 'active' }
]);

export const rfqPublicationsStore = ref<RfqPublicationRecord[]>([
  { id: 1, uuid: 'pub-1', rfq_id: 2114, channel_lookup_value_id: 'newspaper', announcement_text: 'Invitation to Bid (ICB/NCB) for supply and commissioning of 3 Commercial Hood Dishwashers — Sheraton Addis.', publication_reference: 'Addis Zemen, 2026-08-04 p.11', scheduled_at: '2026-08-04 06:00', published_at: '2026-08-04 06:00', withdrawn_at: null, advertisement_cost: 4200, document_id: 'DOC-BIDANN-01', published_by: 'Hanna Girma', state: 'active' },
  { id: 2, uuid: 'pub-2', rfq_id: 2114, channel_lookup_value_id: 'supplier_portal', announcement_text: 'Open tender notice published on Haleta Supplier Portal with downloadable technical BOQ.', publication_reference: 'PORTAL-2026-0114', scheduled_at: '2026-08-04 06:00', published_at: '2026-08-04 06:00', withdrawn_at: null, advertisement_cost: null, document_id: null, published_by: 'Hanna Girma', state: 'active' },
  { id: 3, uuid: 'pub-3', rfq_id: 2114, channel_lookup_value_id: 'ppa_portal', announcement_text: 'Public Procurement Agency tender announcement ref 2026/0451.', publication_reference: 'PPA notice 2026/0451', scheduled_at: '2026-08-04 06:00', published_at: '2026-08-04 09:30', withdrawn_at: null, advertisement_cost: null, document_id: null, published_by: 'Hanna Girma', state: 'active' },
  { id: 4, uuid: 'pub-4', rfq_id: 2130, channel_lookup_value_id: 'newspaper', announcement_text: 'Open Tender Notice — 30 kg Industrial Washer-Extractors.', publication_reference: 'Ethiopian Herald, 2026-10-08 p.7', scheduled_at: '2026-10-08 06:00', published_at: '2026-10-08 06:00', withdrawn_at: null, advertisement_cost: 5600, document_id: 'DOC-BIDANN-04', published_by: 'Hanna Girma', state: 'active' },
  { id: 5, uuid: 'pub-5', rfq_id: 2140, channel_lookup_value_id: 'supplier_portal', announcement_text: 'Restricted Tender Notice — Commercial Espresso Machines & Grinders for Sheraton Addis Main Lobby.', publication_reference: 'PORTAL-2026-0140', scheduled_at: '2026-11-30 09:00', published_at: null, withdrawn_at: null, advertisement_cost: null, document_id: null, published_by: '', state: 'active' }
]);

export const rfqRequiredDocumentsStore = ref<RfqRequiredDocumentRecord[]>([
  { id: 1, uuid: 'rrd-1', rfq_id: 2114, document_type_lookup_value_id: 'trade_license', envelope_type_lookup_value_id: 'technical', description: 'Certified copy of valid renewed trade license for FY 2018 E.C.', is_mandatory: true, is_knockout: true, display_order: 1, state: 'active' },
  { id: 2, uuid: 'rrd-2', rfq_id: 2114, document_type_lookup_value_id: 'tax_clearance', envelope_type_lookup_value_id: 'technical', description: 'Valid tax clearance certificate issued within the last 6 months.', is_mandatory: true, is_knockout: true, display_order: 2, state: 'active' },
  { id: 3, uuid: 'rrd-3', rfq_id: 2114, document_type_lookup_value_id: 'manufacturer_authorization', envelope_type_lookup_value_id: 'technical', description: 'Signed OEM manufacturer authorization letter addressed to Sheraton Addis.', is_mandatory: true, is_knockout: false, display_order: 3, state: 'active' },
  { id: 4, uuid: 'rrd-4', rfq_id: 2130, document_type_lookup_value_id: 'trade_license', envelope_type_lookup_value_id: 'technical', description: 'Renewed trade license or foreign commercial registry.', is_mandatory: true, is_knockout: true, display_order: 1, state: 'active' },
  { id: 5, uuid: 'rrd-5', rfq_id: 2130, document_type_lookup_value_id: 'iso_certificate', envelope_type_lookup_value_id: 'technical', description: 'ISO 9001 quality management certification for manufacturing plant.', is_mandatory: true, is_knockout: true, display_order: 2, state: 'active' },
  { id: 6, uuid: 'rrd-6', rfq_id: 2140, document_type_lookup_value_id: 'trade_license', envelope_type_lookup_value_id: 'technical', description: 'Renewed trade license or commercial distributor registration.', is_mandatory: true, is_knockout: true, display_order: 1, state: 'active' },
  { id: 7, uuid: 'rrd-7', rfq_id: 2140, document_type_lookup_value_id: 'tax_clearance', envelope_type_lookup_value_id: 'technical', description: 'Valid tax clearance certificate issued within the last 6 months.', is_mandatory: true, is_knockout: false, display_order: 2, state: 'active' },
  { id: 8, uuid: 'rrd-8', rfq_id: 2131, document_type_lookup_value_id: 'trade_license', envelope_type_lookup_value_id: 'single', description: 'Renewed trade license covering industrial kitchen cleaning services.', is_mandatory: true, is_knockout: true, display_order: 1, state: 'active' },
  { id: 9, uuid: 'rrd-9', rfq_id: 2131, document_type_lookup_value_id: 'tax_clearance', envelope_type_lookup_value_id: 'single', description: 'Valid Ethiopian tax clearance certificate.', is_mandatory: true, is_knockout: false, display_order: 2, state: 'active' },
  { id: 10, uuid: 'rrd-10', rfq_id: 2141, document_type_lookup_value_id: 'trade_license', envelope_type_lookup_value_id: 'single', description: 'Renewed trade license covering telecom and network equipment supply.', is_mandatory: true, is_knockout: true, display_order: 1, state: 'active' },
  { id: 11, uuid: 'rrd-11', rfq_id: 2141, document_type_lookup_value_id: 'tax_clearance', envelope_type_lookup_value_id: 'single', description: 'Valid tax clearance certificate issued within the last 6 months.', is_mandatory: true, is_knockout: false, display_order: 2, state: 'active' },
  { id: 12, uuid: 'rrd-12', rfq_id: 2141, document_type_lookup_value_id: 'manufacturer_authorization', envelope_type_lookup_value_id: 'single', description: 'Signed OEM dealer authorization letter and 3-year warranty statement.', is_mandatory: false, is_knockout: false, display_order: 3, state: 'active' },
  { id: 13, uuid: 'rrd-13', rfq_id: 2142, document_type_lookup_value_id: 'trade_license', envelope_type_lookup_value_id: 'single', description: 'Valid trade license for electrical power and UPS battery supply.', is_mandatory: true, is_knockout: true, display_order: 1, state: 'active' },
  { id: 14, uuid: 'rrd-14', rfq_id: 2142, document_type_lookup_value_id: 'iso_certificate', envelope_type_lookup_value_id: 'single', description: 'Manufacturer quality datasheet and batch date attestation.', is_mandatory: true, is_knockout: false, display_order: 2, state: 'active' }
]);

export const rfqSupplierDocumentsStore = ref<RfqSupplierDocumentRecord[]>([
  { id: 1, uuid: 'rsd-1', rfq_supplier_id: 2, rfq_required_document_id: 1, submitted_at: '2026-08-18', review_result_lookup_value_id: 'compliant', remark: 'Verified valid German Handelsregister extract.', document_attachment_id: 'ATT-503-TL', checked_by: 'Yonas Alemu', state: 'active' },
  { id: 2, uuid: 'rsd-2', rfq_supplier_id: 2, rfq_required_document_id: 2, submitted_at: '2026-08-18', review_result_lookup_value_id: 'compliant', remark: 'Home-country tax standing verified.', document_attachment_id: 'ATT-503-TC', checked_by: 'Yonas Alemu', state: 'active' },
  { id: 3, uuid: 'rsd-3', rfq_supplier_id: 2, rfq_required_document_id: 3, submitted_at: '2026-08-18', review_result_lookup_value_id: 'compliant', remark: 'Direct OEM submission.', document_attachment_id: 'ATT-503-OEM', checked_by: 'Yonas Alemu', state: 'active' },
  { id: 4, uuid: 'rsd-4', rfq_supplier_id: 3, rfq_required_document_id: 1, submitted_at: '2026-08-18', review_result_lookup_value_id: 'compliant', remark: '', document_attachment_id: 'ATT-512-TL', checked_by: 'Yonas Alemu', state: 'active' },
  { id: 5, uuid: 'rsd-5', rfq_supplier_id: 3, rfq_required_document_id: 2, submitted_at: '2026-08-18', review_result_lookup_value_id: 'compliant', remark: '', document_attachment_id: 'ATT-512-TC', checked_by: 'Yonas Alemu', state: 'active' },
  { id: 6, uuid: 'rsd-6', rfq_supplier_id: 3, rfq_required_document_id: 3, submitted_at: '2026-08-18', review_result_lookup_value_id: 'non_compliant', remark: 'Manufacturer authorization letter was not counter-signed by OEM director.', document_attachment_id: 'ATT-512-OEM', checked_by: 'Yonas Alemu', state: 'active' },
  { id: 7, uuid: 'rsd-7', rfq_supplier_id: 14, rfq_required_document_id: 4, submitted_at: '2026-08-18', review_result_lookup_value_id: 'compliant', remark: 'Verified renewed FY 2018 E.C. trade license.', document_attachment_id: 'ATT-501-TRADE-2026.pdf', checked_by: 'Yonas Alemu', state: 'active' },
  { id: 8, uuid: 'rsd-8', rfq_supplier_id: 14, rfq_required_document_id: 5, submitted_at: '2026-08-18', review_result_lookup_value_id: 'compliant', remark: 'Valid ISO 9001:2015 manufacturing plant certificate.', document_attachment_id: 'ATT-501-ISO9001.pdf', checked_by: 'Yonas Alemu', state: 'active' },
  { id: 9, uuid: 'rsd-9', rfq_supplier_id: 9, rfq_required_document_id: 4, submitted_at: '2026-08-19', review_result_lookup_value_id: 'compliant', remark: 'Verified German commercial registry extract.', document_attachment_id: 'ATT-503-HANDELSREG.pdf', checked_by: 'Yonas Alemu', state: 'active' },
  { id: 10, uuid: 'rsd-10', rfq_supplier_id: 9, rfq_required_document_id: 5, submitted_at: '2026-08-19', review_result_lookup_value_id: 'pending', remark: '', document_attachment_id: 'ATT-503-ISO9001.pdf', checked_by: null, state: 'active' },
  { id: 11, uuid: 'rsd-11', rfq_supplier_id: 10, rfq_required_document_id: 8, submitted_at: '2026-12-01', review_result_lookup_value_id: 'compliant', remark: 'Valid renewed industrial services license.', document_attachment_id: 'ATT-501-TRADE-131.pdf', checked_by: 'Yonas Alemu', state: 'active' },
  { id: 12, uuid: 'rsd-12', rfq_supplier_id: 10, rfq_required_document_id: 9, submitted_at: '2026-12-01', review_result_lookup_value_id: 'compliant', remark: 'Tax clearance verified.', document_attachment_id: 'ATT-501-TAX-131.pdf', checked_by: 'Yonas Alemu', state: 'active' },
  { id: 13, uuid: 'rsd-13', rfq_supplier_id: 16, rfq_required_document_id: 8, submitted_at: '2026-12-02', review_result_lookup_value_id: 'pending', remark: '', document_attachment_id: 'ATT-503-TRADE-131.pdf', checked_by: null, state: 'active' }
]);

export const rfqClarificationsStore = ref<RfqClarificationRecord[]>([
  { id: 1, uuid: 'clr-1', rfq_id: 2114, sequence_number: 1, rfq_supplier_id: 3, rfq_line_id: 1, question: 'Is 3-phase 380V power and 60°C hot water supply already installed at the dishwashing bay?', answer: 'Yes, 380V 3-phase 32A isolator and 60°C pressurized hot water manifold are available at the installation point.', is_published: true, is_addendum: false, asked_at: '2026-08-09', answered_at: '2026-08-10', published_at: '2026-08-10', document_attachment_id: null, answered_by: 'Hanna Girma', state: 'active' },
  { id: 2, uuid: 'clr-2', rfq_id: 2114, sequence_number: 2, rfq_supplier_id: null, rfq_line_id: null, question: '', answer: 'Addendum #1: Submission deadline extended to Aug 19, 2026 at 17:00 EAT to accommodate international courier arrival of bid bonds.', is_published: true, is_addendum: true, asked_at: '2026-08-12', answered_at: '2026-08-12', published_at: '2026-08-12', document_attachment_id: 'ATT-ADD-2114-1', answered_by: 'Hanna Girma', state: 'active' },
  { id: 3, uuid: 'clr-3', rfq_id: 2114, sequence_number: 3, rfq_supplier_id: 2, rfq_line_id: 1, question: 'Can delivery be staged in two lots (2 units first, 1 unit after 2 weeks)?', answer: 'No. All 3 units must arrive in a single consolidated shipment to minimize customs clearance and commissioning downtime.', is_published: true, is_addendum: false, asked_at: '2026-08-13', answered_at: '2026-08-14', published_at: '2026-08-14', document_attachment_id: null, answered_by: 'Hanna Girma', state: 'active' },
  { id: 4, uuid: 'clr-4', rfq_id: 2130, sequence_number: 1, rfq_supplier_id: 14, rfq_line_id: 3, question: 'Is 380V 3-phase power and floor drainage already prepared in the main laundry bay for both 30 kg washer-extractors?', answer: 'Yes, both 380V 3-phase isolators and 100 mm trench drains are pre-installed on site.', is_published: true, is_addendum: false, asked_at: '2026-08-12', answered_at: '2026-08-13', published_at: '2026-08-13', document_attachment_id: null, answered_by: 'Hanna Girma', state: 'active' },
  { id: 5, uuid: 'clr-5', rfq_id: 2130, sequence_number: 2, rfq_supplier_id: 9, rfq_line_id: 3, question: 'Will Sheraton Addis accept an equivalent G-factor 360 freestanding drum model with 24-month on-site parts warranty?', answer: '', is_published: false, is_addendum: false, asked_at: '2026-08-16', answered_at: null, published_at: null, document_attachment_id: null, answered_by: null, state: 'active' },
  { id: 101, uuid: 'clr-101', rfq_id: 2131, sequence_number: 1, rfq_supplier_id: 10, rfq_line_id: 5, question: 'Can quarterly deep-cleaning crews access the main kitchen hoods between 23:00 and 04:00 after dinner service closes?', answer: '', is_published: false, is_addendum: false, asked_at: '2026-11-10', answered_at: null, published_at: null, document_attachment_id: null, answered_by: null, state: 'active' },
  { id: 102, uuid: 'clr-102', rfq_id: 2141, sequence_number: 1, rfq_supplier_id: null, rfq_line_id: 1412, question: '', answer: 'Addendum #1: All 24 access points must include T-bar mounting brackets and carry a minimum 3-year OEM replacement warranty.', is_published: true, is_addendum: true, asked_at: '2026-12-03', answered_at: '2026-12-03', published_at: '2026-12-03', document_attachment_id: 'ATT-ADD-2141-1', answered_by: 'Hanna Girma', state: 'active' },
  { id: 103, uuid: 'clr-103', rfq_id: 2141, sequence_number: 2, rfq_supplier_id: 19, rfq_line_id: 1411, question: 'Is on-site cabling installation part of this RFQ or hardware delivery only?', answer: 'Hardware supply and delivery DDP IT Store only. Our internal IT team handles ceiling mounting and controller adoption.', is_published: true, is_addendum: false, asked_at: '2026-12-02', answered_at: '2026-12-03', published_at: '2026-12-03', document_attachment_id: null, answered_by: 'Hanna Girma', state: 'active' },
  { id: 104, uuid: 'clr-104', rfq_id: 2142, sequence_number: 1, rfq_supplier_id: 20, rfq_line_id: 1421, question: 'Please confirm whether the existing UPS rack harnesses take F1 (4.8 mm) or F2 (6.35 mm) spade terminals.', answer: 'All three racks use F2 (6.35 mm) faston terminals. Batteries must be supplied with protective terminal caps.', is_published: true, is_addendum: false, asked_at: '2026-12-01', answered_at: '2026-12-02', published_at: '2026-12-02', document_attachment_id: null, answered_by: 'Marta Tadesse', state: 'active' }
]);

// Active Supplier Account for standalone Supplier Portal demo switcher (maps to SupplierUser.portal_user_id)
export const activePortalSupplierId = ref<string>('SUP-503');

export const bidOpeningsStore = ref<BidOpeningRecord[]>([
  { id: 1, uuid: 'bo-1', rfq_id: 2114, opening_number: 'BO-2026-7', envelope_type_lookup_value_id: 'technical', opened_at: '2026-08-20 10:00', opening_location: 'Sheraton Addis — Procurement Boardroom B', minutes: 'Technical envelopes from Siemens AG and Queens Supermarket opened in presence of quorum (3/3). Late submission from Shoa Supermarket (received 17:12 after 17:00 deadline) rejected unopened.', finalised_at: '2026-08-20 11:05', correction_of_id: null, correction_reason: '', committee_id: 'COM-31', document_id: 'DOC-BO-2026-7', bid_opening_status_lookup_value_id: 'finalised', state: 'active' },
  { id: 2, uuid: 'bo-2', rfq_id: 2114, opening_number: 'BO-2026-8', envelope_type_lookup_value_id: 'financial', opened_at: '2026-08-24 10:00', opening_location: 'Sheraton Addis — Procurement Boardroom B', minutes: 'Financial envelopes opened for technically qualified bidders. Read-out totals: Siemens AG EUR 14,200 (FOB), Queens Supermarket ETB 1,020,000 (DDP).', finalised_at: '2026-08-24 10:50', correction_of_id: null, correction_reason: '', committee_id: 'COM-31', document_id: 'DOC-BO-2026-8', bid_opening_status_lookup_value_id: 'finalised', state: 'active' },
  { id: 3, uuid: 'bo-3', rfq_id: 2130, opening_number: 'BO-2026-11', envelope_type_lookup_value_id: 'technical', opened_at: '2026-10-31 10:00', opening_location: 'Sheraton Addis — Procurement Boardroom B', minutes: 'Technical envelopes opened and logged for evaluation committee review. Financial envelopes kept sealed in safe.', finalised_at: '2026-10-31 11:20', correction_of_id: null, correction_reason: '', committee_id: 'COM-31', document_id: 'DOC-BO-2026-11', bid_opening_status_lookup_value_id: 'finalised', state: 'active' }
]);

export const committeeAttendancesStore = ref<CommitteeAttendanceRecord[]>([
  { id: 1, uuid: 'att-1', bid_opening_id: 1, employee_id: 'EMP-90', attendee_name: 'Amanuel Tesfaye', attendee_role_lookup_value_id: 'chair', is_present: true, signed_at: '2026-08-20 11:05', remark: '', supplier_id: null, state: 'active' },
  { id: 2, uuid: 'att-2', bid_opening_id: 1, employee_id: 'EMP-97', attendee_name: 'Tigist Hailu', attendee_role_lookup_value_id: 'auditor', is_present: true, signed_at: '2026-08-20 11:06', remark: '', supplier_id: null, state: 'active' },
  { id: 3, uuid: 'att-3', bid_opening_id: 1, employee_id: 'EMP-88', attendee_name: 'Hanna Girma', attendee_role_lookup_value_id: 'secretary', is_present: true, signed_at: '2026-08-20 11:06', remark: '', supplier_id: null, state: 'active' },
  { id: 4, uuid: 'att-4', bid_opening_id: 2, employee_id: 'EMP-90', attendee_name: 'Amanuel Tesfaye', attendee_role_lookup_value_id: 'chair', is_present: true, signed_at: '2026-08-24 10:50', remark: '', supplier_id: null, state: 'active' },
  { id: 5, uuid: 'att-5', bid_opening_id: 2, employee_id: 'EMP-97', attendee_name: 'Tigist Hailu', attendee_role_lookup_value_id: 'auditor', is_present: true, signed_at: '2026-08-24 10:50', remark: '', supplier_id: null, state: 'active' },
  { id: 6, uuid: 'att-6', bid_opening_id: 2, employee_id: 'EMP-88', attendee_name: 'Hanna Girma', attendee_role_lookup_value_id: 'secretary', is_present: true, signed_at: '2026-08-24 10:50', remark: '', supplier_id: null, state: 'active' },
  { id: 7, uuid: 'att-7', bid_opening_id: 3, employee_id: 'EMP-90', attendee_name: 'Amanuel Tesfaye', attendee_role_lookup_value_id: 'chair', is_present: true, signed_at: '2026-10-31 11:20', remark: '', supplier_id: null, state: 'active' },
  { id: 8, uuid: 'att-8', bid_opening_id: 3, employee_id: 'EMP-97', attendee_name: 'Tigist Hailu', attendee_role_lookup_value_id: 'auditor', is_present: true, signed_at: '2026-10-31 11:20', remark: '', supplier_id: null, state: 'active' },
  { id: 9, uuid: 'att-9', bid_opening_id: 3, employee_id: 'EMP-88', attendee_name: 'Hanna Girma', attendee_role_lookup_value_id: 'secretary', is_present: true, signed_at: '2026-10-31 11:20', remark: '', supplier_id: null, state: 'active' }
]);

export const getOpeningAttendances = (bidOpeningId: number) =>
  committeeAttendancesStore.value.filter((a) => a.bid_opening_id === bidOpeningId && a.state === 'active');

export const createDefaultOpeningAttendance = (bidOpeningId: number) => {
  if (getOpeningAttendances(bidOpeningId).length > 0) return;
  const now = new Date();
  const stamp = `${now.toISOString().split('T')[0]} ${now.toTimeString().slice(0, 5)}`;
  const baseId = Date.now();
  const roster: Array<{ emp: string; name: string; role: CommitteeAttendeeRole; preSigned: boolean }> = [
    { emp: 'EMP-90', name: 'Amanuel Tesfaye', role: 'chair', preSigned: false },
    { emp: 'EMP-88', name: 'Hanna Girma', role: 'secretary', preSigned: false },
    { emp: 'EMP-97', name: 'Tigist Hailu', role: 'auditor', preSigned: false },
    { emp: 'EMP-92', name: 'Yonas Alemu', role: 'member', preSigned: false },
    { emp: 'EMP-94', name: 'Dawit Mekonnen', role: 'member', preSigned: false }
  ];
  roster.forEach((m, idx) => {
    committeeAttendancesStore.value.push({
      id: baseId + idx + 1,
      uuid: `att-${bidOpeningId}-${idx + 1}`,
      bid_opening_id: bidOpeningId,
      employee_id: m.emp,
      attendee_name: m.name,
      attendee_role_lookup_value_id: m.role,
      is_present: true,
      signed_at: m.preSigned ? stamp : null,
      remark: '',
      supplier_id: null,
      state: 'active'
    });
  });
};

export const bidSubmissionsStore = ref<BidSubmissionRecord[]>([
  { id: 1, uuid: 'bs-1', rfq_id: 2114, rfq_supplier_id: 2, bid_opening_id: 1, submission_number: 'BID-2026-0041', envelope_type_lookup_value_id: 'technical', received_at: '2026-08-18 09:40', late_acceptance_reason: '', envelope_seal_reference: 'SHA256-98F2A1', read_out_amount: null, currency_id: null, read_out_discount: '', withdrawn_at: null, withdrawal_reason: '', document_id: 'DOC-BID-41', received_by: 'Hanna Girma', bid_submission_status_lookup_value_id: 'opened', state: 'active' },
  { id: 2, uuid: 'bs-2', rfq_id: 2114, rfq_supplier_id: 2, bid_opening_id: 2, submission_number: 'BID-2026-0042', envelope_type_lookup_value_id: 'financial', received_at: '2026-08-18 09:40', late_acceptance_reason: '', envelope_seal_reference: 'SHA256-98F2B9', read_out_amount: 14200, currency_id: 'EUR', read_out_discount: 'None', withdrawn_at: null, withdrawal_reason: '', document_id: 'DOC-BID-42', received_by: 'Hanna Girma', bid_submission_status_lookup_value_id: 'opened', state: 'active' },
  { id: 3, uuid: 'bs-3', rfq_id: 2114, rfq_supplier_id: 4, bid_opening_id: 1, submission_number: 'BID-2026-0045', envelope_type_lookup_value_id: 'technical', received_at: '2026-08-19 17:12', late_acceptance_reason: '', envelope_seal_reference: 'WAX-SEAL-091', read_out_amount: null, currency_id: null, read_out_discount: '', withdrawn_at: null, withdrawal_reason: '', document_id: 'DOC-BID-45', received_by: 'Hanna Girma', bid_submission_status_lookup_value_id: 'rejected_late', state: 'active' },
  { id: 4, uuid: 'bs-4', rfq_id: 2114, rfq_supplier_id: 3, bid_opening_id: 1, submission_number: 'BID-2026-0043', envelope_type_lookup_value_id: 'technical', received_at: '2026-08-18 15:05', late_acceptance_reason: '', envelope_seal_reference: 'SHA256-77C1E4', read_out_amount: null, currency_id: null, read_out_discount: '', withdrawn_at: null, withdrawal_reason: '', document_id: 'DOC-BID-43', received_by: 'Hanna Girma', bid_submission_status_lookup_value_id: 'opened', state: 'active' },
  { id: 5, uuid: 'bs-5', rfq_id: 2114, rfq_supplier_id: 3, bid_opening_id: 2, submission_number: 'BID-2026-0044', envelope_type_lookup_value_id: 'financial', received_at: '2026-08-18 15:05', late_acceptance_reason: '', envelope_seal_reference: 'SHA256-77C1F8', read_out_amount: 1020000, currency_id: 'ETB', read_out_discount: 'None', withdrawn_at: null, withdrawal_reason: '', document_id: 'DOC-BID-44', received_by: 'Hanna Girma', bid_submission_status_lookup_value_id: 'opened', state: 'active' },
  { id: 6, uuid: 'bs-6', rfq_id: 2130, rfq_supplier_id: 9, bid_opening_id: 3, submission_number: 'BID-2026-0071', envelope_type_lookup_value_id: 'technical', received_at: '2026-10-29 14:15', late_acceptance_reason: '', envelope_seal_reference: 'SHA256-33A9D0', read_out_amount: null, currency_id: null, read_out_discount: '', withdrawn_at: null, withdrawal_reason: '', document_id: 'DOC-BID-71', received_by: 'Hanna Girma', bid_submission_status_lookup_value_id: 'opened', state: 'active' },
  { id: 7, uuid: 'bs-7', rfq_id: 2130, rfq_supplier_id: 9, bid_opening_id: null, submission_number: 'BID-2026-0072', envelope_type_lookup_value_id: 'financial', received_at: '2026-10-29 14:15', late_acceptance_reason: '', envelope_seal_reference: 'SHA256-33A9E2', read_out_amount: null, currency_id: 'EUR', read_out_discount: '', withdrawn_at: null, withdrawal_reason: '', document_id: 'DOC-BID-72', received_by: 'Hanna Girma', bid_submission_status_lookup_value_id: 'received', state: 'active' },
  { id: 12, uuid: 'bs-12', rfq_id: 2131, rfq_supplier_id: 10, bid_opening_id: null, submission_number: 'BID-2026-0081', envelope_type_lookup_value_id: 'single', received_at: '2026-12-01 09:30', late_acceptance_reason: '', envelope_seal_reference: 'SHA256-88A1C4', read_out_amount: null, currency_id: 'ETB', read_out_discount: 'None', withdrawn_at: null, withdrawal_reason: '', document_id: 'DOC-BID-81', received_by: 'Selamawit Bekele', bid_submission_status_lookup_value_id: 'received', state: 'active' },
  { id: 13, uuid: 'bs-13', rfq_id: 2131, rfq_supplier_id: 16, bid_opening_id: null, submission_number: 'BID-2026-0082', envelope_type_lookup_value_id: 'single', received_at: '2026-12-02 14:20', late_acceptance_reason: '', envelope_seal_reference: 'SHA256-74B9E1', read_out_amount: null, currency_id: 'ETB', read_out_discount: '2% annual prepay', withdrawn_at: null, withdrawal_reason: '', document_id: 'DOC-BID-82', received_by: 'Selamawit Bekele', bid_submission_status_lookup_value_id: 'received', state: 'active' }
]);

export const supplierQuotationsStore = ref<SupplierQuotationRecord[]>([
  {
    id: 1,
    uuid: 'sq-1',
    quotation_number: 'QUOT-2026-0081',
    supplier_reference: 'WH-PRO-2026-994',
    quoted_at: '2026-08-18',
    valid_until: '2026-10-18',
    subtotal: 14200,
    discount_total: 0,
    tax_total: 0,
    freight_amount: 0,
    other_charges: 0,
    grand_total: 14200,
    evaluated_total: 1004000,
    lead_time_days: 45,
    delivery_terms: 'FOB Hamburg Port; export seaworthy crating included.',
    payment_terms_text: 'Irrevocable L/C at Sight.',
    warranty_terms: '24 months comprehensive OEM parts & commissioning support.',
    port_of_loading: 'Hamburg',
    port_of_discharge: 'Djibouti',
    carrier_name: 'MSC Mediterranean Shipping',
    revision_number: 0,
    is_alternative_offer: false,
    non_responsive_reason: '',
    total_score: 79.2,
    rank: 1,
    notes: 'Ranked #1 best value after normalizing FOB EUR 14,200 + sea freight & duty to ETB 1,004,000.',
    rfq_id: 2114,
    rfq_supplier_id: 2,
    bid_submission_id: 2,
    revised_from_id: null,
    entity_id: 'ENT-SA',
    currency_id: 'EUR',
    payment_term_id: 'LC-SIGHT',
    incoterm_lookup_value_id: 'fob',
    document_id: 'DOC-QUOT-0081',
    quotation_status_lookup_value_id: 'awarded',
    state: 'active'
  },
  {
    id: 2,
    uuid: 'sq-2',
    quotation_number: 'QUOT-2026-0082',
    supplier_reference: 'NHC-Q-4410',
    quoted_at: '2026-08-18',
    valid_until: '2026-10-18',
    subtotal: 1020000,
    discount_total: 0,
    tax_total: 0,
    freight_amount: 0,
    other_charges: 0,
    grand_total: 1020000,
    evaluated_total: 1020000,
    lead_time_days: 28,
    delivery_terms: 'DDP Sheraton Addis Main Store.',
    payment_terms_text: 'Net 30 Days after commissioning.',
    warranty_terms: '12 months local service warranty.',
    port_of_loading: '',
    port_of_discharge: '',
    carrier_name: '',
    revision_number: 0,
    is_alternative_offer: false,
    non_responsive_reason: '',
    total_score: 68.4,
    rank: 2,
    notes: 'Ranked #2 overall; lower technical and warranty score.',
    rfq_id: 2114,
    rfq_supplier_id: 3,
    bid_submission_id: 5,
    revised_from_id: null,
    entity_id: 'ENT-SA',
    currency_id: 'ETB',
    payment_term_id: 'NET-30',
    incoterm_lookup_value_id: 'ddp',
    document_id: 'DOC-QUOT-0082',
    quotation_status_lookup_value_id: 'rejected',
    state: 'active'
  },
  {
    id: 3,
    uuid: 'sq-3',
    quotation_number: 'QUOT-2026-0094',
    supplier_reference: 'ABT-CHM-220',
    quoted_at: '2026-09-10',
    valid_until: '2026-10-10',
    subtotal: 61000,
    discount_total: 0,
    tax_total: 0,
    freight_amount: 0,
    other_charges: 0,
    grand_total: 61000,
    evaluated_total: 61000,
    lead_time_days: 7,
    delivery_terms: 'DDP Main Store.',
    payment_terms_text: 'Net 30 Days.',
    warranty_terms: 'Standard shelf life 12 months.',
    port_of_loading: '',
    port_of_discharge: '',
    carrier_name: '',
    revision_number: 0,
    is_alternative_offer: false,
    non_responsive_reason: 'Offered household-grade detergent (pH 8.0) that fails automated dosing viscosity and industrial alkali specifications.',
    total_score: null,
    rank: null,
    notes: 'Disqualified on technical specification check.',
    rfq_id: 2126,
    rfq_supplier_id: 6,
    bid_submission_id: null,
    revised_from_id: null,
    entity_id: 'ENT-SA',
    currency_id: 'ETB',
    payment_term_id: 'NET-30',
    incoterm_lookup_value_id: 'ddp',
    document_id: 'DOC-QUOT-0094',
    quotation_status_lookup_value_id: 'non_responsive',
    state: 'active'
  },
  {
    id: 5,
    uuid: 'sq-5',
    quotation_number: 'QUOT-2026-0095',
    supplier_reference: 'NHC-DIV-318',
    quoted_at: '2026-09-11',
    valid_until: '2026-10-11',
    subtotal: 39000,
    discount_total: 0,
    tax_total: 0,
    freight_amount: 0,
    other_charges: 0,
    grand_total: 39000,
    evaluated_total: 39000,
    lead_time_days: 5,
    delivery_terms: 'DDP Main Store (60 cans available in Addis bonded warehouse).',
    payment_terms_text: 'Net 30 Days.',
    warranty_terms: 'MSDS & COA supplied per batch.',
    port_of_loading: '',
    port_of_discharge: '',
    carrier_name: '',
    revision_number: 0,
    is_alternative_offer: false,
    non_responsive_reason: '',
    total_score: 91.5,
    rank: 1,
    notes: 'Partial quantity offer (60 of 100 cans) — recommended for split award.',
    rfq_id: 2126,
    rfq_supplier_id: 7,
    bid_submission_id: null,
    revised_from_id: null,
    entity_id: 'ENT-SA',
    currency_id: 'ETB',
    payment_term_id: 'NET-30',
    incoterm_lookup_value_id: 'ddp',
    document_id: 'DOC-QUOT-0095',
    quotation_status_lookup_value_id: 'shortlisted',
    state: 'active'
  },
  {
    id: 6,
    uuid: 'sq-6',
    quotation_number: 'QUOT-2026-0096',
    supplier_reference: 'ECE-ECO-119',
    quoted_at: '2026-09-11',
    valid_until: '2026-10-11',
    subtotal: 26400,
    discount_total: 0,
    tax_total: 0,
    freight_amount: 0,
    other_charges: 0,
    grand_total: 26400,
    evaluated_total: 26400,
    lead_time_days: 6,
    delivery_terms: 'DDP Main Store (40 cans immediate stock).',
    payment_terms_text: 'Net 30 Days.',
    warranty_terms: 'MSDS & COA supplied per batch.',
    port_of_loading: '',
    port_of_discharge: '',
    carrier_name: '',
    revision_number: 0,
    is_alternative_offer: false,
    non_responsive_reason: '',
    total_score: 88.2,
    rank: 2,
    notes: 'Partial quantity offer (40 of 100 cans) — completes remaining quantity in split award AWD-2026-38.',
    rfq_id: 2126,
    rfq_supplier_id: 8,
    bid_submission_id: null,
    revised_from_id: null,
    entity_id: 'ENT-SA',
    currency_id: 'ETB',
    payment_term_id: 'NET-30',
    incoterm_lookup_value_id: 'ddp',
    document_id: 'DOC-QUOT-0096',
    quotation_status_lookup_value_id: 'shortlisted',
    state: 'active'
  }
]);

export const supplierQuotationLinesStore = ref<SupplierQuotationLineRecord[]>([
  { id: 1, uuid: 'sql-1', supplier_quotation_id: 1, rfq_line_id: 1, line_number: 1, supplier_item_code: 'PT-L-M-380', description: 'Winterhalter PT-L Commercial Pass-Through Hood Dishwasher', quoted_quantity: 3, unit_price: 4733.33, discount_percent: 0, discount_amount: 0, tax_amount: 0, line_total: 14200, lead_time_days: 45, is_alternative: false, meets_specification: true, deviation_note: '', product_id: 'PRD-DW300', measurement_id: 'pcs', tax_rate_id: 'ZERO', brand_offered_id: 'BRD-WIN', country_of_origin_id: 'DE', state: 'active' },
  { id: 2, uuid: 'sql-2', supplier_quotation_id: 2, rfq_line_id: 1, line_number: 1, supplier_item_code: 'EO-HD-1200', description: 'Elmi Olindo Commercial Hood Dishwasher 380V', quoted_quantity: 3, unit_price: 340000, discount_percent: 0, discount_amount: 0, tax_amount: 0, line_total: 1020000, lead_time_days: 28, is_alternative: false, meets_specification: true, deviation_note: '', product_id: 'PRD-DW300', measurement_id: 'pcs', tax_rate_id: 'VAT-15', brand_offered_id: 'BRD-ELM', country_of_origin_id: 'IT', state: 'active' },
  { id: 3, uuid: 'sql-3', supplier_quotation_id: 3, rfq_line_id: 4, line_number: 1, supplier_item_code: 'ABT-DET-20', description: 'General Liquid Detergent 20 L', quoted_quantity: 100, unit_price: 610, discount_percent: 0, discount_amount: 0, tax_amount: 0, line_total: 61000, lead_time_days: 7, is_alternative: false, meets_specification: false, deviation_note: 'pH 8.0 non-enzymatic formula; does not meet industrial dosing specification.', product_id: 'PRD-LD20', measurement_id: 'can', tax_rate_id: 'VAT-15', brand_offered_id: '', country_of_origin_id: 'ET', state: 'active' },
  { id: 4, uuid: 'sql-4', supplier_quotation_id: 4, rfq_line_id: 2, line_number: 1, supplier_item_code: 'ABT-TOM-A', description: 'Fresh Tomato', quoted_quantity: 500, unit_price: 45, discount_percent: 0, discount_amount: 0, tax_amount: 0, line_total: 22500, lead_time_days: 2, is_alternative: false, meets_specification: true, deviation_note: '', product_id: 'PRD-TOMA', measurement_id: 'kg', tax_rate_id: '', brand_offered_id: '', country_of_origin_id: 'ET', state: 'active' },
  { id: 5, uuid: 'sql-5', supplier_quotation_id: 5, rfq_line_id: 4, line_number: 1, supplier_item_code: 'DIV-CLAX-20L', description: 'Diversey Clax Profi (20 L)', quoted_quantity: 60, unit_price: 650, discount_percent: 0, discount_amount: 0, tax_amount: 0, line_total: 39000, lead_time_days: 5, is_alternative: false, meets_specification: true, deviation_note: '', product_id: 'PRD-LD20', measurement_id: 'can', tax_rate_id: 'VAT-15', brand_offered_id: 'BRD-DIV', country_of_origin_id: 'KE', state: 'active' },
  { id: 6, uuid: 'sql-6', supplier_quotation_id: 6, rfq_line_id: 4, line_number: 1, supplier_item_code: 'ECO-TURBO-20L', description: 'Ecolab Turbo Break (20 L)', quoted_quantity: 40, unit_price: 660, discount_percent: 0, discount_amount: 0, tax_amount: 0, line_total: 26400, lead_time_days: 6, is_alternative: false, meets_specification: true, deviation_note: '', product_id: 'PRD-LD20', measurement_id: 'can', tax_rate_id: 'VAT-15', brand_offered_id: 'BRD-ECO', country_of_origin_id: 'EG', state: 'active' },
  { id: 11, uuid: 'sql-11', supplier_quotation_id: 9, rfq_line_id: 5, line_number: 1, supplier_item_code: 'ET-NFPA96-Q', description: 'Exhaust Hood Cleaning', quoted_quantity: 4, unit_price: 42000, discount_percent: 0, discount_amount: 0, tax_amount: 0, line_total: 168000, lead_time_days: 5, is_alternative: false, meets_specification: true, deviation_note: '', product_id: null, measurement_id: 'lot', tax_rate_id: 'VAT-15', brand_offered_id: '', country_of_origin_id: 'ET', state: 'active' },
  { id: 12, uuid: 'sql-12', supplier_quotation_id: 10, rfq_line_id: 5, line_number: 1, supplier_item_code: 'SIE-DUCT-PRO', description: 'Exhaust Hood Cleaning', quoted_quantity: 4, unit_price: 43625, discount_percent: 0, discount_amount: 0, tax_amount: 0, line_total: 174500, lead_time_days: 7, is_alternative: false, meets_specification: true, deviation_note: '', product_id: null, measurement_id: 'lot', tax_rate_id: 'VAT-15', brand_offered_id: '', country_of_origin_id: 'DE', state: 'active' }
]);

export const quotationEvaluationsStore = ref<QuotationEvaluationRecord[]>([
  { id: 1, uuid: 'ev-1', rfq_id: 2114, evaluation_number: 'EVAL-2026-0018', stage_lookup_value_id: 'technical', evaluated_at: '2026-08-21', methodology_note: 'Independent technical scoring by two panel evaluators; minimum 60/100 required on TECH-SPEC knockout criterion.', finalised_at: '2026-08-22 15:00', bid_opening_id: 1, committee_id: 'COM-32', document_id: 'DOC-EVAL-18', evaluated_by: 'Yonas Alemu', evaluation_status_lookup_value_id: 'approved', state: 'active' },
  { id: 2, uuid: 'ev-2', rfq_id: 2114, evaluation_number: 'EVAL-2026-0021', stage_lookup_value_id: 'financial', evaluated_at: '2026-08-25', methodology_note: 'Lowest-price financial formula over ETB normalized landed cost combined with technical score.', finalised_at: '2026-08-25 16:30', bid_opening_id: 2, committee_id: 'COM-32', document_id: 'DOC-EVAL-21', evaluated_by: 'Yonas Alemu', evaluation_status_lookup_value_id: 'approved', state: 'active' },
  { id: 4, uuid: 'ev-4', rfq_id: 2126, evaluation_number: 'EVAL-2026-0029', stage_lookup_value_id: 'combined', evaluated_at: '2026-09-14', methodology_note: 'Combined chemical compliance and price evaluation; Ethio Telecom disqualified on pH spec; split award recommended across Queens Supermarket (60 cans) and Shoa Supermarket (40 cans).', finalised_at: '2026-09-14 16:00', bid_opening_id: null, committee_id: null, document_id: 'DOC-EVAL-29', evaluated_by: 'Hanna Girma', evaluation_status_lookup_value_id: 'approved', state: 'active' }
]);

export const quotationEvaluationScoresStore = ref<QuotationEvaluationScoreRecord[]>([
  { id: 1, uuid: 'evs-1', quotation_evaluation_id: 1, supplier_quotation_id: 1, rfq_evaluation_criterion_id: 1, raw_score: 88, is_pass: true, remark: 'Exceeds rack throughput & integrated dosing spec.', scored_by: 'Yonas Alemu', state: 'active' },
  { id: 2, uuid: 'evs-2', quotation_evaluation_id: 1, supplier_quotation_id: 2, rfq_evaluation_criterion_id: 1, raw_score: 71, is_pass: true, remark: 'Meets core spec; manual rinse booster requires external calibration.', scored_by: 'Yonas Alemu', state: 'active' },
  { id: 3, uuid: 'evs-3', quotation_evaluation_id: 1, supplier_quotation_id: 1, rfq_evaluation_criterion_id: 1, raw_score: 85, is_pass: true, remark: 'Strong OEM build quality and energy recovery hood.', scored_by: 'Meseret Tadesse', state: 'active' },
  { id: 4, uuid: 'evs-4', quotation_evaluation_id: 2, supplier_quotation_id: 1, rfq_evaluation_criterion_id: 2, raw_score: 100, is_pass: true, remark: 'Lowest normalized landed cost (ETB 1,004,000).', scored_by: 'Yonas Alemu', state: 'active' },
  { id: 5, uuid: 'evs-5', quotation_evaluation_id: 2, supplier_quotation_id: 2, rfq_evaluation_criterion_id: 2, raw_score: 98.4, is_pass: true, remark: 'ETB 1,020,000 DDP (1.6% above lowest evaluated).', scored_by: 'Yonas Alemu', state: 'active' },
  { id: 6, uuid: 'evs-6', quotation_evaluation_id: 4, supplier_quotation_id: 5, rfq_evaluation_criterion_id: 9, raw_score: 94, is_pass: true, remark: 'Competitive unit price ETB 650/can with immediate local stock.', scored_by: 'Hanna Girma', state: 'active' },
  { id: 7, uuid: 'evs-7', quotation_evaluation_id: 4, supplier_quotation_id: 6, rfq_evaluation_criterion_id: 9, raw_score: 90, is_pass: true, remark: 'ETB 660/can for remaining 40 cans.', scored_by: 'Hanna Girma', state: 'active' }
]);

export const awardRecommendationsStore = ref<AwardRecommendationRecord[]>([
  {
    id: 1,
    uuid: 'awd-1',
    recommendation_number: 'AWD-2026-31',
    justification: 'Siemens AG achieved the highest combined score (79.2 vs 68.4) and lowest normalized landed cost (ETB 1,004,000 vs ETB 1,020,000), backed by a 24-month OEM warranty and certified commissioning.',
    negotiation_note: 'Confirmed export crating and 2-year preventive spare parts kit included at zero additional charge.',
    negotiated_at: '2026-08-25',
    recommended_at: '2026-08-26',
    approved_at: '2026-08-27',
    award_basis_lookup_value_id: 'best_value',
    rfq_id: 2114,
    quotation_evaluation_id: 2,
    entity_id: 'ENT-SA',
    currency_id: 'EUR',
    committee_id: 'COM-33',
    document_id: 'DOC-AWD-2026-31',
    award_status_lookup_value_id: 'converted',
    state: 'active'
  },
  {
    id: 3,
    uuid: 'awd-3',
    recommendation_number: 'AWD-2026-38',
    justification: 'Split award across Queens Supermarket (60 cans @ ETB 650) and Shoa Supermarket (40 cans @ ETB 660) to fulfill the full 100-can requirement immediately without stockout.',
    negotiation_note: 'Both shortlisted suppliers confirmed single-drop delivery within 5–6 business days with full MSDS certificates.',
    negotiated_at: '2026-09-14',
    recommended_at: '2026-09-15',
    approved_at: null,
    award_basis_lookup_value_id: 'lowest_evaluated',
    rfq_id: 2126,
    quotation_evaluation_id: 4,
    entity_id: 'ENT-SA',
    currency_id: 'ETB',
    committee_id: 'COM-33',
    document_id: 'DOC-AWD-2026-38',
    award_status_lookup_value_id: 'submitted',
    state: 'active'
  }
]);

export const awardRecommendationLinesStore = ref<AwardRecommendationLineRecord[]>([
  { id: 1, uuid: 'awdl-1', award_recommendation_id: 1, supplier_quotation_line_id: 1, awarded_quantity: 3, awarded_unit_price: 4733.33, awarded_amount: 14200, converted_quantity: 3, state: 'active' },
  { id: 3, uuid: 'awdl-3', award_recommendation_id: 3, supplier_quotation_line_id: 5, awarded_quantity: 60, awarded_unit_price: 650, awarded_amount: 39000, converted_quantity: 0, state: 'active' },
  { id: 4, uuid: 'awdl-4', award_recommendation_id: 3, supplier_quotation_line_id: 6, awarded_quantity: 40, awarded_unit_price: 660, awarded_amount: 26400, converted_quantity: 0, state: 'active' }
]);

export const sourcingActivityLogsStore = ref<SourcingActivityEntry[]>([
  { id: 1, entityType: 'rfq', entityId: 2114, actor: 'Yonas Alemu', action: 'approved Award Recommendation AWD-2026-31 and converted to PO-2026-0501.', timestamp: 'Aug 27, 2026', linkLabel: 'Open AWD-2026-31', linkTo: '/procurement/awards/1' },
  { id: 2, entityType: 'rfq', entityId: 2114, actor: 'Tender Committee (COM-31)', action: 'finalised Financial Bid Opening BO-2026-8 for 2 technically qualified bidders.', timestamp: 'Aug 24, 2026' },
  { id: 3, entityType: 'rfq', entityId: 2114, actor: 'Hanna Girma', action: 'published Addendum #1 extending submission closing date to Aug 19, 2026.', timestamp: 'Aug 12, 2026' },
  { id: 4, entityType: 'rfq', entityId: 2114, actor: 'Hanna Girma', action: 'issued Open Tender RFQ-2026-0114 across Addis Zemen, PPA Portal, and Supplier Portal.', timestamp: 'Aug 5, 2026' },
  { id: 5, entityType: 'rfq', entityId: 2126, actor: 'Hanna Girma', action: 'submitted Split Award Recommendation AWD-2026-38 for committee sign-off.', timestamp: 'Sep 15, 2026', linkLabel: 'Open AWD-2026-38', linkTo: '/procurement/awards/3' },
  { id: 6, entityType: 'rfq', entityId: 2126, actor: 'Hanna Girma', action: 'finalised Combined Evaluation EVAL-2026-0029 and shortlisted 2 compliant offers.', timestamp: 'Sep 14, 2026' },
  { id: 7, entityType: 'award', entityId: 3, actor: 'Hanna Girma', action: 'submitted Award Recommendation AWD-2026-38 for Executive Award Review Committee approval.', timestamp: 'Sep 15, 2026', linkLabel: 'Open RFQ-2026-0126', linkTo: '/procurement/rfqs/2126' },
  { id: 8, entityType: 'award', entityId: 3, actor: 'Hanna Girma', action: 'recorded negotiation summary with Nile Hospitality Chemicals and Ethio-Clean Equipment.', timestamp: 'Sep 14, 2026' },
  { id: 9, entityType: 'award', entityId: 1, actor: 'Yonas Alemu', action: 'approved AWD-2026-31 and released award notice to Siemens AG.', timestamp: 'Aug 27, 2026', linkLabel: 'Open RFQ-2026-0114', linkTo: '/procurement/rfqs/2114' },
  { id: 10, entityType: 'rfq', entityId: 2140, actor: 'Hanna Girma', action: 'created draft Restricted Tender RFQ-2026-0140 with 2 RFQ lines, 100% evaluation criteria, and 3 RFQ suppliers.', timestamp: 'Nov 30, 2026' }
]);

// ─── Lookup Label / Color Helpers ────────────────────────────────────────────
export const getCriterionTypeLabel = (v: EvaluationCriterionType) =>
  criterionTypeOptions.find((o) => o.value === v)?.label ?? v;
export const getCriterionTypeColor = (v: EvaluationCriterionType): BadgeColor =>
  criterionTypeOptions.find((o) => o.value === v)?.color ?? 'blue';

export const getScoringMethodLabel = (v: EvaluationScoringMethod) =>
  scoringMethodOptions.find((o) => o.value === v)?.label ?? v;
export const getScoringMethodColor = (v: EvaluationScoringMethod): BadgeColor =>
  scoringMethodOptions.find((o) => o.value === v)?.color ?? 'indigo';

export const getRfqStatusLabel = (v: RfqStatus) =>
  rfqStatusOptions.find((o) => o.value === v)?.label ?? v;
export const getRfqStatusColor = (v: RfqStatus): BadgeColor =>
  rfqStatusOptions.find((o) => o.value === v)?.color ?? 'blue';

export const getRfqLineStatusLabel = (v: RfqLineStatus) =>
  rfqLineStatusOptions.find((o) => o.value === v)?.label ?? v;
export const getRfqLineStatusColor = (v: RfqLineStatus): BadgeColor =>
  rfqLineStatusOptions.find((o) => o.value === v)?.color ?? 'blue';

export const getPublicationChannelLabel = (v: TenderPublicationChannel) =>
  publicationChannelOptions.find((o) => o.value === v)?.label ?? v;

export const getInvitationMethodLabel = (v: RfqInvitationMethod) =>
  invitationMethodOptions.find((o) => o.value === v)?.label ?? v;

export const getRfqSupplierStatusLabel = (v: RfqSupplierStatus) =>
  rfqSupplierStatusOptions.find((o) => o.value === v)?.label ?? v;
export const getRfqSupplierStatusColor = (v: RfqSupplierStatus): BadgeColor =>
  rfqSupplierStatusOptions.find((o) => o.value === v)?.color ?? 'blue';

export const getBidEnvelopeLabel = (v: BidEnvelopeType) =>
  bidEnvelopeTypeOptions.find((o) => o.value === v)?.label ?? v;
export const getBidEnvelopeColor = (v: BidEnvelopeType): BadgeColor =>
  bidEnvelopeTypeOptions.find((o) => o.value === v)?.color ?? 'blue';

export const getBidSubmissionStatusLabel = (v: BidSubmissionStatus) =>
  bidSubmissionStatusOptions.find((o) => o.value === v)?.label ?? v;
export const getBidSubmissionStatusColor = (v: BidSubmissionStatus): BadgeColor =>
  bidSubmissionStatusOptions.find((o) => o.value === v)?.color ?? 'blue';

export const getBidOpeningStatusLabel = (v: BidOpeningStatus) =>
  bidOpeningStatusOptions.find((o) => o.value === v)?.label ?? v;
export const getBidOpeningStatusColor = (v: BidOpeningStatus): BadgeColor =>
  bidOpeningStatusOptions.find((o) => o.value === v)?.color ?? 'blue';

export const getQuotationStatusLabel = (v: QuotationStatus) =>
  quotationStatusOptions.find((o) => o.value === v)?.label ?? v;
export const getQuotationStatusColor = (v: QuotationStatus): BadgeColor =>
  quotationStatusOptions.find((o) => o.value === v)?.color ?? 'blue';

export const getIncotermLabel = (v: Incoterm | null) =>
  v ? incotermOptions.find((o) => o.value === v)?.label ?? v.toUpperCase() : '—';

export const getEvaluationStageLabel = (v: EvaluationStage) =>
  evaluationStageOptions.find((o) => o.value === v)?.label ?? v;
export const getEvaluationStageColor = (v: EvaluationStage): BadgeColor =>
  evaluationStageOptions.find((o) => o.value === v)?.color ?? 'indigo';

export const getEvaluationStatusLabel = (v: EvaluationStatus) =>
  evaluationStatusOptions.find((o) => o.value === v)?.label ?? v;
export const getEvaluationStatusColor = (v: EvaluationStatus): BadgeColor =>
  evaluationStatusOptions.find((o) => o.value === v)?.color ?? 'blue';

export const getAwardBasisLabel = (v: AwardBasis) =>
  awardBasisOptions.find((o) => o.value === v)?.label ?? v;
export const getAwardBasisColor = (v: AwardBasis): BadgeColor =>
  awardBasisOptions.find((o) => o.value === v)?.color ?? 'blue';

export const getAwardStatusLabel = (v: AwardStatus) =>
  awardStatusOptions.find((o) => o.value === v)?.label ?? v;
export const getAwardStatusColor = (v: AwardStatus): BadgeColor =>
  awardStatusOptions.find((o) => o.value === v)?.color ?? 'blue';

export const getRequiredDocTypeLabel = (v: SupplierDocumentType) =>
  requiredDocumentTypeOptions.find((o) => o.value === v)?.label ?? v;

export const getDocReviewLabel = (v: DocumentReviewResult) =>
  documentReviewResultOptions.find((o) => o.value === v)?.label ?? v;
export const getDocReviewColor = (v: DocumentReviewResult): BadgeColor =>
  documentReviewResultOptions.find((o) => o.value === v)?.color ?? 'warning';

export const getSourcingSupplierLabel = (id: string) =>
  sourcingSupplierOptions.find((s) => s.value === id)?.label ?? id;

export const getSourcingSupplierLogo = (id: string): string | undefined =>
  sourcingSupplierOptions.find((s) => s.value === id)?.logo_url;

export const getSourcingSupplierEmail = (id: string): string =>
  sourcingSupplierOptions.find((s) => s.value === id)?.email ?? '';

export const getSourcingCommitteeLabel = (id: string | null) =>
  id ? sourcingCommitteeOptions.find((c) => c.value === id)?.label ?? id : 'Buyer Direct (No Committee)';

export const getPaymentTermLabel = (id: string | null) =>
  id ? paymentTermOptions.find((p) => p.value === id)?.label ?? id : '—';

export const getBrandLabel = (id: string | null) =>
  id ? brandOptions.find((b) => b.value === id)?.label ?? id : '—';

export const getCountryLabel = (id: string | null) =>
  id ? countryOptions.find((c) => c.value === id)?.label ?? id : '—';

export const isTenderMethod = (methodId: string) =>
  ['OPEN_TENDER', 'RESTRICTED_TENDER'].includes(methodId);

// ─── Relational Query & Computation Helpers ──────────────────────────────────
/** True once the submission deadline has passed. A date without a time runs to the end of that day. */
export const isPastClosing = (closingAt: string | null | undefined): boolean => {
  if (!closingAt) return false;
  const value = closingAt.length === 10 ? `${closingAt}T23:59:59` : closingAt.replace(' ', 'T');
  return Date.now() > new Date(value).getTime();
};

export const getRfqById = (id: number) => rfqsStore.value.find((r) => r.id === id) ?? null;

export const getRfqTenderDetail = (rfqId: number) =>
  rfqTenderDetailsStore.value.find((d) => d.rfq_id === rfqId) ?? null;

export const getRfqLines = (rfqId: number) =>
  rfqLinesStore.value.filter((l) => l.rfq_id === rfqId).sort((a, b) => a.line_number - b.line_number);

export const getRfqSuppliers = (rfqId: number) =>
  rfqSuppliersStore.value.filter((s) => s.rfq_id === rfqId);

export const getRfqCriteria = (rfqId: number) =>
  rfqEvaluationCriteriaStore.value
    .filter((c) => c.rfq_id === rfqId)
    .sort((a, b) => a.display_order - b.display_order);

export const getCriterionById = (id: number) =>
  evaluationCriteriaStore.value.find((c) => c.id === id) ?? null;

export const getRfqRequiredDocs = (rfqId: number) =>
  rfqRequiredDocumentsStore.value
    .filter((d) => d.rfq_id === rfqId)
    .sort((a, b) => a.display_order - b.display_order);

export const getRfqPublications = (rfqId: number) =>
  rfqPublicationsStore.value.filter((p) => p.rfq_id === rfqId);

export const getRfqClarifications = (rfqId: number) =>
  rfqClarificationsStore.value
    .filter((c) => c.rfq_id === rfqId)
    .sort((a, b) => a.sequence_number - b.sequence_number);

export const getRfqBidSubmissions = (rfqId: number) =>
  bidSubmissionsStore.value.filter((b) => b.rfq_id === rfqId);

export const getRfqBidOpenings = (rfqId: number) =>
  bidOpeningsStore.value.filter((o) => o.rfq_id === rfqId);

export const getRfqQuotations = (rfqId: number) =>
  supplierQuotationsStore.value.filter((q) => q.rfq_id === rfqId);

export const getQuotationById = (id: number) =>
  supplierQuotationsStore.value.find((q) => q.id === id) ?? null;

export const getQuotationLines = (quotationId: number) =>
  supplierQuotationLinesStore.value
    .filter((l) => l.supplier_quotation_id === quotationId)
    .sort((a, b) => a.line_number - b.line_number);

export const getRfqEvaluations = (rfqId: number) =>
  quotationEvaluationsStore.value.filter((e) => e.rfq_id === rfqId);

export const getEvaluationScores = (evaluationId: number) =>
  quotationEvaluationScoresStore.value.filter((s) => s.quotation_evaluation_id === evaluationId);

export const getAwardLines = (awardId: number) =>
  awardRecommendationLinesStore.value.filter((l) => l.award_recommendation_id === awardId);

export const getAwardsForRfq = (rfqId: number) =>
  awardRecommendationsStore.value.filter((a) => a.rfq_id === rfqId);

/** Quantity already recommended per RFQ line by other awards that are still alive. */
export const getAwardedQtyByRfqLine = (rfqId: number, excludeAwardId?: number | null) => {
  const totals = new Map<number, number>();
  for (const award of getAwardsForRfq(rfqId)) {
    if (award.id === excludeAwardId) continue;
    if (['rejected', 'cancelled'].includes(award.award_status_lookup_value_id as string)) continue;
    for (const al of getAwardLines(award.id)) {
      const ql = supplierQuotationLinesStore.value.find((x) => x.id === al.supplier_quotation_line_id);
      if (ql) totals.set(ql.rfq_line_id, (totals.get(ql.rfq_line_id) || 0) + Number(al.awarded_quantity || 0));
    }
  }
  return totals;
};

export const getSupplierForRfqSupplier = (rfqSupplierId: number) => {
  const rs = rfqSuppliersStore.value.find((s) => s.id === rfqSupplierId);
  return rs ? getSourcingSupplierLabel(rs.supplier_id) : `Bidder #${rfqSupplierId}`;
};

export const getSupplierLogoForRfqSupplier = (rfqSupplierId: number): string | undefined => {
  const rs = rfqSuppliersStore.value.find((s) => s.id === rfqSupplierId);
  return rs ? getSourcingSupplierLogo(rs.supplier_id) : undefined;
};

export const computeAwardTotal = (awardId: number) =>
  getAwardLines(awardId).reduce((sum, l) => sum + Number(l.awarded_amount || 0), 0);

export const isSplitAward = (awardId: number) => {
  const lines = getAwardLines(awardId);
  const rfqLineCounts = new Map<number, number>();
  for (const al of lines) {
    const ql = supplierQuotationLinesStore.value.find((q) => q.id === al.supplier_quotation_line_id);
    if (ql) {
      rfqLineCounts.set(ql.rfq_line_id, (rfqLineCounts.get(ql.rfq_line_id) || 0) + 1);
    }
  }
  return Array.from(rfqLineCounts.values()).some((c) => c > 1) || lines.length > 1;
};

export const getAwardSupplierSummary = (awardId: number) => {
  const lines = getAwardLines(awardId);
  const names = new Set<string>();
  for (const al of lines) {
    const ql = supplierQuotationLinesStore.value.find((q) => q.id === al.supplier_quotation_line_id);
    const q = ql ? getQuotationById(ql.supplier_quotation_id) : null;
    if (q) names.add(getSupplierForRfqSupplier(q.rfq_supplier_id));
  }
  const arr = Array.from(names);
  if (arr.length === 0) return 'Unassigned';
  if (arr.length === 1) return arr[0];
  return `${arr[0]} + ${arr.length - 1} more (Split)`;
};

// ─── Document Sequence Generators ────────────────────────────────────────────
export const generateRfqNumber = () => {
  const max = rfqsStore.value.reduce((acc, r) => {
    const m = r.rfq_number.match(/(\d+)$/);
    return m ? Math.max(acc, Number(m[1])) : acc;
  }, 131);
  return `RFQ-2026-${String(max + 1).padStart(4, '0')}`;
};

export const generateQuotationNumber = () => {
  const max = supplierQuotationsStore.value.reduce((acc, q) => {
    const m = q.quotation_number.match(/(\d+)$/);
    return m ? Math.max(acc, Number(m[1])) : acc;
  }, 96);
  return `QUOT-2026-${String(max + 1).padStart(4, '0')}`;
};

export const generateAwardNumber = () => {
  const max = awardRecommendationsStore.value.reduce((acc, a) => {
    const m = a.recommendation_number.match(/(\d+)$/);
    return m ? Math.max(acc, Number(m[1])) : acc;
  }, 38);
  return `AWD-2026-${max + 1}`;
};

export const generateSubmissionNumber = () => {
  const max = bidSubmissionsStore.value.reduce((acc, b) => {
    const m = b.submission_number.match(/(\d+)$/);
    return m ? Math.max(acc, Number(m[1])) : acc;
  }, 72);
  return `BID-2026-${String(max + 1).padStart(4, '0')}`;
};

export const generateOpeningNumber = () => {
  const max = bidOpeningsStore.value.reduce((acc, o) => {
    const m = o.opening_number.match(/(\d+)$/);
    return m ? Math.max(acc, Number(m[1])) : acc;
  }, 11);
  return `BO-2026-${max + 1}`;
};

export const generateEvaluationNumber = () => {
  const max = quotationEvaluationsStore.value.reduce((acc, e) => {
    const m = e.evaluation_number.match(/(\d+)$/);
    return m ? Math.max(acc, Number(m[1])) : acc;
  }, 29);
  return `EVAL-2026-${String(max + 1).padStart(4, '0')}`;
};

export const generateCriterionCode = (name: string) => {
  const clean = name
    .replace(/[^A-Za-z0-9 ]/g, '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.slice(0, 4).toUpperCase())
    .join('-');
  return `${clean || 'CRIT'}-${String(evaluationCriteriaStore.value.length + 1).padStart(2, '0')}`;
};

// ─── End-to-End Schema Lifecycle Cascade Helpers (#4 <-> #5) ─────────────────
const nowIsoDate = () => new Date().toISOString().split('T')[0];
const nowIsoStamp = () => {
  const d = new Date();
  return `${d.toISOString().split('T')[0]} ${d.toTimeString().slice(0, 5)}`;
};

const syncParentRequisitionStatus = (prId: number, reason: string, actor = 'Hanna Girma') => {
  const pr = purchaseRequisitionsStore.value.find((p) => p.id === prId);
  if (!pr) return;
  const prLines = purchaseRequisitionLinesStore.value.filter((l) => l.purchase_requisition_id === prId);
  const prevStatus = pr.requisition_status_lookup_value_id;
  const allConverted = prLines.length > 0 && prLines.every((l) => getLineOpenQuantity(l) <= 0);
  const anyConverted = prLines.some((l) => l.converted_quantity > 0);
  const nextStatus = allConverted ? 'converted' : anyConverted ? 'partially_converted' : 'approved';
  if (nextStatus !== prevStatus) {
    pr.requisition_status_lookup_value_id = nextStatus;
    purchaseRequisitionStatusLogsStore.value.unshift({
      id: Date.now() + Math.floor(Math.random() * 1000),
      uuid: `prsl-${Date.now()}`,
      purchase_requisition_id: pr.id,
      from_status_lookup_value_id: prevStatus,
      to_status_lookup_value_id: nextStatus,
      changed_by: 'EMP-88',
      changed_by_name: actor,
      changed_at: nowIsoStamp(),
      reason
    });
  }
};

/**
 * Enforces SQL #4/#5 rule: converting a DemandConsolidation or PurchaseRequisition
 * into an RFQ increments PurchaseRequisitionLine.converted_quantity, links rfq_line_id,
 * updates DemandConsolidation to 'converted', and rolls parent PR status forward.
 */
export const applyRfqSourcingConversion = (params: {
  rfqId: number;
  rfqNumber: string;
  consolidationId: number | null;
  prLineBindings: Array<{ prLineId: number; rfqLineId: number; quantity: number }>;
}) => {
  const affectedPrIds = new Set<number>();

  if (params.consolidationId) {
    const dc = demandConsolidationsStore.value.find((w) => w.id === params.consolidationId);
    if (dc) {
      dc.consolidation_status_lookup_value_id = 'converted';
      dc.converted_rfq_number = params.rfqNumber;
      const activeDcLines = demandConsolidationLinesStore.value.filter(
        (dcl) => dcl.demand_consolidation_id === dc.id && !dcl.excluded_at
      );
      const rfqLines = getRfqLines(params.rfqId);
      for (const dcl of activeDcLines) {
        const prLine = getRequisitionLineById(dcl.purchase_requisition_line_id);
        if (!prLine) continue;
        const maxAdd = getLineOpenQuantity(prLine);
        const addQty = Math.min(maxAdd, dcl.consolidated_quantity);
        if (addQty > 0) {
          prLine.converted_quantity += addQty;
          const matchingRfqLine =
            rfqLines.find((rl) => rl.product_id && rl.product_id === prLine.product_id) ?? rfqLines[0];
          if (matchingRfqLine) prLine.rfq_line_id = String(matchingRfqLine.id);
          if (getLineOpenQuantity(prLine) <= 0) {
            prLine.requisition_line_status_lookup_value_id = 'converted';
          }
          const pr = purchaseRequisitionsStore.value.find((p) => p.id === prLine.purchase_requisition_id);
          if (pr) {
            pr.demand_consolidation_id = dc.id;
            affectedPrIds.add(pr.id);
          }
        }
      }
      affectedPrIds.forEach((prId) =>
        syncParentRequisitionStatus(prId, `Sourced via ${dc.code} into ${params.rfqNumber}.`)
      );
    }
  }

  for (const b of params.prLineBindings) {
    const prLine = getRequisitionLineById(b.prLineId);
    if (!prLine) continue;
    const addQty = Math.min(getLineOpenQuantity(prLine), b.quantity);
    if (addQty > 0) {
      prLine.converted_quantity += addQty;
      prLine.rfq_line_id = String(b.rfqLineId);
      if (getLineOpenQuantity(prLine) <= 0) {
        prLine.requisition_line_status_lookup_value_id = 'converted';
      }
      affectedPrIds.add(prLine.purchase_requisition_id);
    }
  }

  if (!params.consolidationId) {
    affectedPrIds.forEach((prId) =>
      syncParentRequisitionStatus(prId, `Converted directly into ${params.rfqNumber}.`)
    );
  }
};

/**
 * Enforces SQL #4/#5 rule: cancelling or failing an RFQ releases converted_quantity
 * back to the open pool, clears rfq_line_id, and excludes linked DemandConsolidationLines.
 */
export const releaseRfqRequisitionLines = (rfqId: number, statusLabel: 'cancelled' | 'failed') => {
  const rfq = getRfqById(rfqId);
  if (!rfq) return;
  const rfqLineIdSet = new Set(getRfqLines(rfqId).map((l) => String(l.id)));
  const affectedPrIds = new Set<number>();

  purchaseRequisitionLinesStore.value.forEach((prLine) => {
    if (prLine.rfq_line_id && rfqLineIdSet.has(prLine.rfq_line_id)) {
      prLine.converted_quantity = 0;
      prLine.rfq_line_id = null;
      if (prLine.approved_quantity && prLine.approved_quantity > 0) {
        prLine.requisition_line_status_lookup_value_id = 'approved';
      }
      affectedPrIds.add(prLine.purchase_requisition_id);
    }
  });

  if (rfq.demand_consolidation_id) {
    const stamp = nowIsoStamp();
    demandConsolidationLinesStore.value.forEach((dcl) => {
      if (dcl.demand_consolidation_id === rfq.demand_consolidation_id && !dcl.excluded_at) {
        dcl.excluded_at = stamp;
        dcl.exclusion_reason = `${rfq.rfq_number} ${statusLabel} — quantity released back to sourcing pool.`;
      }
    });
  }

  getRfqLines(rfqId).forEach((l) => {
    l.rfq_line_status_lookup_value_id = statusLabel;
  });

  affectedPrIds.forEach((prId) =>
    syncParentRequisitionStatus(prId, `${rfq.rfq_number} ${statusLabel} — open quantity returned to sourcing pool.`)
  );
};

/**
 * Enforces SQL #5 RfqSupplierDocument rule:
 * A non-compliant knockout document marks the bidder's quotation non_responsive.
 */
export const syncKnockoutDocumentFail = (
  rfqId: number,
  rfqSupplierId: number,
  docLabel: string
) => {
  let updatedCount = 0;
  supplierQuotationsStore.value.forEach((q) => {
    if (
      q.rfq_id === rfqId &&
      q.rfq_supplier_id === rfqSupplierId &&
      !['awarded', 'superseded'].includes(q.quotation_status_lookup_value_id)
    ) {
      q.quotation_status_lookup_value_id = 'non_responsive';
      q.non_responsive_reason = `Failed knockout compliance document: ${docLabel}.`;
      q.total_score = null;
      q.rank = null;
      updatedCount++;
    }
  });
  const rs = rfqSuppliersStore.value.find((s) => s.id === rfqSupplierId);
  if (rs) rs.rfq_supplier_status_lookup_value_id = 'disqualified';
  return updatedCount;
};

/**
 * Enforces SQL #5 QuotationEvaluation / QuotationEvaluationScore rules:
 * Computes evaluator AVG per criterion, checks knockout floors, computes weighted total_score,
 * assigns rank (1 = best), and marks responsive offers shortlisted (or non_responsive if knockout failed).
 */
export const computeAndFinaliseEvaluation = (evaluationId: number) => {
  const ev = quotationEvaluationsStore.value.find((e) => e.id === evaluationId);
  if (!ev) return { rankedCount: 0, knockoutCount: 0 };

  const rfq = getRfqById(ev.rfq_id);
  const criteria = getRfqCriteria(ev.rfq_id);
  const quotes = getRfqQuotations(ev.rfq_id).filter(
    (q) => !['superseded', 'expired', 'non_responsive'].includes(q.quotation_status_lookup_value_id)
  );
  const rfqEvalIds = new Set(getRfqEvaluations(ev.rfq_id).map((e) => e.id));
  const allScores = quotationEvaluationScoresStore.value.filter((s) =>
    rfqEvalIds.has(s.quotation_evaluation_id)
  );

  // Auto-compute lowest_price scores if missing for financial/combined stage
  if (['financial', 'combined'].includes(ev.stage_lookup_value_id)) {
    const priceCrit = criteria.find(
      (rc) => getCriterionById(rc.evaluation_criterion_id)?.scoring_method_lookup_value_id === 'lowest_price'
    );
    if (priceCrit && quotes.length > 0) {
      const validTotals = quotes
        .map((q) => q.evaluated_total ?? q.grand_total)
        .filter((v) => v > 0);
      const lowest = validTotals.length > 0 ? Math.min(...validTotals) : 0;
      if (lowest > 0) {
        quotes.forEach((q) => {
          const exists = allScores.some(
            (s) => s.supplier_quotation_id === q.id && s.rfq_evaluation_criterion_id === priceCrit.id
          );
          if (!exists) {
            const val = q.evaluated_total ?? q.grand_total;
            const autoRaw = val > 0 ? Math.round((lowest / val) * priceCrit.maximum_score * 10) / 10 : 0;
            const newScore: QuotationEvaluationScoreRecord = {
              id: Date.now() + Math.floor(Math.random() * 10000),
              uuid: `evs-auto-${Date.now()}-${q.id}`,
              quotation_evaluation_id: ev.id,
              supplier_quotation_id: q.id,
              rfq_evaluation_criterion_id: priceCrit.id,
              raw_score: autoRaw,
              is_pass: true,
              remark: `Auto-computed lowest-price formula (${lowest.toLocaleString()} / ${val.toLocaleString()}).`,
              scored_by: 'System Formula',
              state: 'active'
            };
            quotationEvaluationScoresStore.value.push(newScore);
            allScores.push(newScore);
          }
        });
      }
    }
  }

  let knockoutCount = 0;
  const ranked: Array<{ quote: SupplierQuotationRecord; score: number }> = [];

  for (const q of quotes) {
    let weightedSum = 0;
    let knockedOutReason = '';

    for (const rc of criteria) {
      const master = getCriterionById(rc.evaluation_criterion_id);
      if (
        ev.stage_lookup_value_id === 'technical' &&
        (master?.criterion_type_lookup_value_id === 'financial' ||
          master?.scoring_method_lookup_value_id === 'lowest_price')
      ) {
        continue;
      }
      const critScores = allScores.filter(
        (s) => s.supplier_quotation_id === q.id && s.rfq_evaluation_criterion_id === rc.id
      );
      if (critScores.length === 0) continue;
      const avg = critScores.reduce((acc, s) => acc + Number(s.raw_score), 0) / critScores.length;
      const failedPass =
        critScores.some((s) => s.is_pass === false) ||
        (rc.minimum_pass_score !== null && avg < rc.minimum_pass_score);

      if (rc.is_knockout && failedPass) {
        knockedOutReason = `Failed knockout criterion ${master?.code ?? rc.id} (avg ${avg.toFixed(1)} < min ${rc.minimum_pass_score ?? 'pass'}).`;
        break;
      }
      if (rc.maximum_score > 0) {
        weightedSum += (avg / rc.maximum_score) * rc.weight_percent;
      }
    }

    if (knockedOutReason) {
      q.quotation_status_lookup_value_id = 'non_responsive';
      q.non_responsive_reason = knockedOutReason;
      q.total_score = null;
      q.rank = null;
      knockoutCount++;
    } else {
      const finalScore = Math.round(weightedSum * 10) / 10;
      q.total_score = finalScore;
      ranked.push({ quote: q, score: finalScore });
    }
  }

  ranked.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (ev.stage_lookup_value_id === 'technical') return 0;
    return (a.quote.evaluated_total ?? a.quote.grand_total) - (b.quote.evaluated_total ?? b.quote.grand_total);
  });

  const isFinalStage = ['financial', 'combined'].includes(ev.stage_lookup_value_id);
  ranked.forEach((item, idx) => {
    item.quote.rank = idx + 1;
    if (!['awarded', 'partially_awarded'].includes(item.quote.quotation_status_lookup_value_id)) {
      item.quote.quotation_status_lookup_value_id = isFinalStage ? 'shortlisted' : 'under_evaluation';
    }
  });

  ev.finalised_at = nowIsoStamp();
  ev.evaluation_status_lookup_value_id = 'approved';
  if (rfq && !['awarded', 'cancelled', 'failed'].includes(rfq.rfq_status_lookup_value_id)) {
    rfq.rfq_status_lookup_value_id = 'under_evaluation';
  }

  return { rankedCount: ranked.length, knockoutCount };
};

/**
 * Enforces SQL #5 AwardRecommendation approval cascade:
 * Updates Award, parent Rfq ('awarded'), RfqLine statuses ('awarded' / 'partially_awarded'),
 * winning SupplierQuotations ('awarded' / 'partially_awarded'), losing shortlisted quotes ('rejected'),
 * and records synchronized activity logs on both Award and parent RFQ.
 */
export const cascadeAwardApproval = (awardId: number, approverName: string, remarkText: string) => {
  const award = awardRecommendationsStore.value.find((a) => a.id === awardId);
  if (!award) return;
  const rfq = getRfqById(award.rfq_id);
  const awardLines = getAwardLines(awardId);

  award.award_status_lookup_value_id = 'approved';
  award.approved_at = nowIsoDate();

  const awardedQtyByRfqLine = new Map<number, number>();
  const winningQuoteIds = new Set<number>();

  for (const al of awardLines) {
    const ql = supplierQuotationLinesStore.value.find((x) => x.id === al.supplier_quotation_line_id);
    if (!ql) continue;
    winningQuoteIds.add(ql.supplier_quotation_id);
    awardedQtyByRfqLine.set(
      ql.rfq_line_id,
      (awardedQtyByRfqLine.get(ql.rfq_line_id) || 0) + Number(al.awarded_quantity || 0)
    );
  }

  if (rfq) {
    rfq.rfq_status_lookup_value_id = 'awarded';
    getRfqLines(rfq.id).forEach((rl) => {
      const awQty = awardedQtyByRfqLine.get(rl.id) || 0;
      if (awQty >= rl.quantity) rl.rfq_line_status_lookup_value_id = 'awarded';
      else if (awQty > 0) rl.rfq_line_status_lookup_value_id = 'partially_awarded';
    });

    const split = isSplitAward(awardId);
    getRfqQuotations(rfq.id).forEach((q) => {
      if (winningQuoteIds.has(q.id)) {
        q.quotation_status_lookup_value_id = split ? 'partially_awarded' : 'awarded';
      } else if (['shortlisted', 'under_evaluation', 'negotiating', 'received'].includes(q.quotation_status_lookup_value_id)) {
        q.quotation_status_lookup_value_id = 'rejected';
      }
    });

    sourcingActivityLogsStore.value.unshift({
      id: Date.now() + 1,
      entityType: 'rfq',
      entityId: rfq.id,
      actor: approverName,
      action: `approved Award Recommendation ${award.recommendation_number}${remarkText ? ` — ${remarkText}` : '.'}`,
      timestamp: formatDisplayDate(nowIsoDate()),
      linkLabel: `Open ${award.recommendation_number}`,
      linkTo: `/procurement/awards/${award.id}`
    });
  }
};

/**
 * Populates realistic incoming bidder portal responses for the walkthrough tender (RFQ-2026-0140)
 * ONLY after it has been officially issued (Step 1 -> Step 2), and draft committee scores when
 * entering Evaluation (Step 3 -> Step 4), keeping Step 1 Draft 100% pure with zero premature bids.
 */
export const populateWalkthroughBiddingResponses = (rfqId: number) => {
  if (rfqId !== 2140) return;
  if (getRfqBidSubmissions(2140).length > 0 || getRfqQuotations(2140).length > 0) return;
  const today = nowIsoDate();
  const s1 = rfqSuppliersStore.value.find((s) => s.id === 11);
  const s2 = rfqSuppliersStore.value.find((s) => s.id === 12);
  if (s1) {
    s1.acknowledged_at = today;
    s1.responded_at = today;
    s1.document_fee_reference = 'RCPT-2026-1201';
    s1.rfq_supplier_status_lookup_value_id = 'responded';
  }
  if (s2) {
    s2.acknowledged_at = today;
    s2.responded_at = today;
    s2.document_fee_reference = 'RCPT-2026-1204';
    s2.rfq_supplier_status_lookup_value_id = 'responded';
  }
  // Seed realistic compliance uploads on RFQ-2026-0140 so every review state is testable right after Issue:
  // Ethio Telecom (id 11): both uploaded & verified; Siemens AG (id 12): knockout Trade License uploaded (Needs Review), Tax Clearance not uploaded yet; Queens Supermarket (id 13): not yet accepted / 0 uploaded.
  const upsertWalkthroughDoc = (
    rfqSupplierId: number,
    reqDocId: number,
    patch: Partial<RfqSupplierDocumentRecord>
  ) => {
    const existing = rfqSupplierDocumentsStore.value.find(
      (d) => d.rfq_supplier_id === rfqSupplierId && d.rfq_required_document_id === reqDocId
    );
    if (existing) {
      Object.assign(existing, patch);
    } else {
      rfqSupplierDocumentsStore.value.push({
        id: Date.now() + rfqSupplierId * 100 + reqDocId,
        uuid: `rsd-wt-${rfqSupplierId}-${reqDocId}`,
        rfq_supplier_id: rfqSupplierId,
        rfq_required_document_id: reqDocId,
        submitted_at: patch.submitted_at ?? today,
        review_result_lookup_value_id: patch.review_result_lookup_value_id ?? 'pending',
        remark: patch.remark ?? '',
        document_attachment_id: patch.document_attachment_id ?? null,
        checked_by: patch.checked_by ?? null,
        state: 'active'
      });
    }
  };
  upsertWalkthroughDoc(11, 6, {
    submitted_at: today,
    review_result_lookup_value_id: 'compliant',
    document_attachment_id: 'ATT-501-TRADE-140.pdf',
    checked_by: 'Yonas Alemu',
    remark: 'Verified renewed FY 2018 E.C. trade license.'
  });
  upsertWalkthroughDoc(11, 7, {
    submitted_at: today,
    review_result_lookup_value_id: 'compliant',
    document_attachment_id: 'ATT-501-TAX-140.pdf',
    checked_by: 'Yonas Alemu',
    remark: 'Valid tax clearance certificate confirmed.'
  });
  upsertWalkthroughDoc(12, 6, {
    submitted_at: today,
    review_result_lookup_value_id: 'pending',
    document_attachment_id: 'ATT-503-REG-140.pdf',
    checked_by: null,
    remark: ''
  });
  rfqClarificationsStore.value.push({
    id: 401,
    uuid: 'clr-401',
    rfq_id: 2140,
    sequence_number: 1,
    rfq_supplier_id: 12,
    rfq_line_id: 6,
    question: 'Should commercial water-softener filtration cartridges be included in the quoted unit price?',
    answer: '',
    is_published: false,
    is_addendum: false,
    asked_at: today,
    answered_at: null,
    published_at: null,
    document_attachment_id: null,
    answered_by: null,
    state: 'active'
  });
  bidSubmissionsStore.value.push(
    { id: 8, uuid: 'bs-8', rfq_id: 2140, rfq_supplier_id: 11, bid_opening_id: null, submission_number: 'BID-2026-0091-T', envelope_type_lookup_value_id: 'technical', received_at: `${today} 10:15`, late_acceptance_reason: '', envelope_seal_reference: 'SHA256-41C8T1', read_out_amount: null, currency_id: null, read_out_discount: '', withdrawn_at: null, withdrawal_reason: '', document_id: 'DOC-BID-91-T', received_by: 'Hanna Girma', bid_submission_status_lookup_value_id: 'received', state: 'active' },
    { id: 10, uuid: 'bs-10', rfq_id: 2140, rfq_supplier_id: 11, bid_opening_id: null, submission_number: 'BID-2026-0091-F', envelope_type_lookup_value_id: 'financial', received_at: `${today} 10:15`, late_acceptance_reason: '', envelope_seal_reference: 'SHA256-41C8F1', read_out_amount: null, currency_id: 'ETB', read_out_discount: 'None', withdrawn_at: null, withdrawal_reason: '', document_id: 'DOC-BID-91-F', received_by: 'Hanna Girma', bid_submission_status_lookup_value_id: 'received', state: 'active' },
    { id: 9, uuid: 'bs-9', rfq_id: 2140, rfq_supplier_id: 12, bid_opening_id: null, submission_number: 'BID-2026-0092-T', envelope_type_lookup_value_id: 'technical', received_at: `${today} 11:40`, late_acceptance_reason: '', envelope_seal_reference: 'SHA256-59D2T2', read_out_amount: null, currency_id: null, read_out_discount: '', withdrawn_at: null, withdrawal_reason: '', document_id: 'DOC-BID-92-T', received_by: 'Hanna Girma', bid_submission_status_lookup_value_id: 'received', state: 'active' },
    { id: 11, uuid: 'bs-11', rfq_id: 2140, rfq_supplier_id: 12, bid_opening_id: null, submission_number: 'BID-2026-0092-F', envelope_type_lookup_value_id: 'financial', received_at: `${today} 11:40`, late_acceptance_reason: '', envelope_seal_reference: 'SHA256-59D2F2', read_out_amount: null, currency_id: 'ETB', read_out_discount: '2% on prompt settlement', withdrawn_at: null, withdrawal_reason: '', document_id: 'DOC-BID-92-F', received_by: 'Hanna Girma', bid_submission_status_lookup_value_id: 'received', state: 'active' }
  );
  supplierQuotationsStore.value.push(
    { id: 7, uuid: 'sq-7', quotation_number: 'QUOT-2026-0141', supplier_reference: 'ET-ESP-2026-11', quoted_at: today, valid_until: '2027-01-29', subtotal: 645000, discount_total: 0, tax_total: 0, freight_amount: 0, other_charges: 0, grand_total: 645000, evaluated_total: 645000, lead_time_days: 21, delivery_terms: 'DDP Sheraton Addis Main Store with filtration kit & barista calibration.', payment_terms_text: 'Net 30 Days after commissioning.', warranty_terms: '24 months OEM parts & local technician support.', port_of_loading: '', port_of_discharge: '', carrier_name: '', revision_number: 0, is_alternative_offer: false, non_responsive_reason: '', total_score: null, rank: null, notes: 'Responsive two-envelope bid submitted via Supplier Portal.', rfq_id: 2140, rfq_supplier_id: 11, bid_submission_id: 10, revised_from_id: null, entity_id: 'ENT-SA', currency_id: 'ETB', payment_term_id: 'NET-30', incoterm_lookup_value_id: 'ddp', document_id: 'DOC-QUOT-0141', quotation_status_lookup_value_id: 'received', state: 'active' },
    { id: 8, uuid: 'sq-8', quotation_number: 'QUOT-2026-0142', supplier_reference: 'SIE-BAR-2026-09', quoted_at: today, valid_until: '2027-01-29', subtotal: 672000, discount_total: 0, tax_total: 0, freight_amount: 0, other_charges: 0, grand_total: 672000, evaluated_total: 672000, lead_time_days: 30, delivery_terms: 'DDP Sheraton Addis Main Store including installation.', payment_terms_text: 'Net 30 Days.', warranty_terms: '12 months standard warranty.', port_of_loading: '', port_of_discharge: '', carrier_name: '', revision_number: 0, is_alternative_offer: false, non_responsive_reason: '', total_score: null, rank: null, notes: 'Competing two-envelope bid submitted via Supplier Portal.', rfq_id: 2140, rfq_supplier_id: 12, bid_submission_id: 11, revised_from_id: null, entity_id: 'ENT-SA', currency_id: 'ETB', payment_term_id: 'NET-30', incoterm_lookup_value_id: 'ddp', document_id: 'DOC-QUOT-0142', quotation_status_lookup_value_id: 'received', state: 'active' }
  );
  supplierQuotationLinesStore.value.push(
    { id: 7, uuid: 'sql-7', supplier_quotation_id: 7, rfq_line_id: 6, line_number: 1, supplier_item_code: 'LM-PB2-PID', description: 'La Marzocco Linea PB', quoted_quantity: 2, unit_price: 265000, discount_percent: 0, discount_amount: 0, tax_amount: 0, line_total: 530000, lead_time_days: 21, is_alternative: false, meets_specification: true, deviation_note: '', product_id: null, measurement_id: 'pcs', tax_rate_id: 'VAT-15', brand_offered_id: 'BRD-WIN', country_of_origin_id: 'IT', state: 'active' },
    { id: 8, uuid: 'sql-8', supplier_quotation_id: 7, rfq_line_id: 7, line_number: 2, supplier_item_code: 'MZ-KONY-S', description: 'Mazzer Kony S Grinder', quoted_quantity: 2, unit_price: 57500, discount_percent: 0, discount_amount: 0, tax_amount: 0, line_total: 115000, lead_time_days: 21, is_alternative: false, meets_specification: true, deviation_note: '', product_id: null, measurement_id: 'pcs', tax_rate_id: 'VAT-15', brand_offered_id: 'BRD-WIN', country_of_origin_id: 'IT', state: 'active' },
    { id: 9, uuid: 'sql-9', supplier_quotation_id: 8, rfq_line_id: 6, line_number: 1, supplier_item_code: 'NS-AURELIA-2', description: 'Nuova Simonelli Aurelia', quoted_quantity: 2, unit_price: 276000, discount_percent: 0, discount_amount: 0, tax_amount: 0, line_total: 552000, lead_time_days: 30, is_alternative: false, meets_specification: true, deviation_note: '', product_id: null, measurement_id: 'pcs', tax_rate_id: 'VAT-15', brand_offered_id: 'BRD-ELM', country_of_origin_id: 'IT', state: 'active' },
    { id: 10, uuid: 'sql-10', supplier_quotation_id: 8, rfq_line_id: 7, line_number: 2, supplier_item_code: 'NS-MYTHOS-2', description: 'Victoria Arduino Mythos', quoted_quantity: 2, unit_price: 60000, discount_percent: 0, discount_amount: 0, tax_amount: 0, line_total: 120000, lead_time_days: 30, is_alternative: false, meets_specification: true, deviation_note: '', product_id: null, measurement_id: 'pcs', tax_rate_id: 'VAT-15', brand_offered_id: 'BRD-ELM', country_of_origin_id: 'IT', state: 'active' }
  );
};

export const populateWalkthroughEvaluationDraft = (rfqId: number) => {
  const today = nowIsoDate();
  if (rfqId === 2140) {
    if (getRfqEvaluations(2140).length > 0) return;
    const openingId = getRfqBidOpenings(2140).find((o) => o.envelope_type_lookup_value_id === 'technical')?.id ?? getRfqBidOpenings(2140)[0]?.id ?? null;
    quotationEvaluationsStore.value.push({
      id: 5,
      uuid: 'ev-5',
      rfq_id: 2140,
      evaluation_number: 'EVAL-2026-0040-T',
      stage_lookup_value_id: 'technical',
      evaluated_at: today,
      methodology_note: 'Two-envelope Technical Evaluation — score technical specs & delivery first; financial envelopes stay sealed until Technical Evaluation passes.',
      finalised_at: null,
      bid_opening_id: openingId,
      committee_id: 'COM-32',
      document_id: 'DOC-EVAL-40-T',
      evaluated_by: 'Hanna Girma',
      evaluation_status_lookup_value_id: 'draft',
      state: 'active'
    });
    quotationEvaluationScoresStore.value.push(
      { id: 8, uuid: 'evs-8', quotation_evaluation_id: 5, supplier_quotation_id: 7, rfq_evaluation_criterion_id: 11, raw_score: 92, is_pass: true, remark: 'Dual-boiler PID accuracy & 24-month local service SLA.', scored_by: 'Yonas Alemu', state: 'active' },
      { id: 9, uuid: 'evs-9', quotation_evaluation_id: 5, supplier_quotation_id: 8, rfq_evaluation_criterion_id: 11, raw_score: 82, is_pass: true, remark: 'Meets espresso capacity; 12-month warranty only.', scored_by: 'Yonas Alemu', state: 'active' },
      { id: 10, uuid: 'evs-10', quotation_evaluation_id: 5, supplier_quotation_id: 7, rfq_evaluation_criterion_id: 13, raw_score: 90, is_pass: true, remark: '21-day DDP delivery lead time.', scored_by: 'Hanna Girma', state: 'active' }
    );
    return;
  }
  if (rfqId === 2131) {
    if (getRfqEvaluations(2131).length > 0) return;
    const openingId = getRfqBidOpenings(2131)[0]?.id ?? null;
    quotationEvaluationsStore.value.push({
      id: 6,
      uuid: 'ev-6',
      rfq_id: 2131,
      evaluation_number: 'EVAL-2026-0031',
      stage_lookup_value_id: 'combined',
      evaluated_at: today,
      methodology_note: 'Single-envelope combined technical, price, and schedule scoring.',
      finalised_at: null,
      bid_opening_id: openingId,
      committee_id: 'COM-32',
      document_id: 'DOC-EVAL-31',
      evaluated_by: 'Selamawit Bekele',
      evaluation_status_lookup_value_id: 'draft',
      state: 'active'
    });
    quotationEvaluationScoresStore.value.push(
      { id: 12, uuid: 'evs-12', quotation_evaluation_id: 6, supplier_quotation_id: 9, rfq_evaluation_criterion_id: 14, raw_score: 90, is_pass: true, remark: 'Certified NFPA-96 night crew with full photo documentation.', scored_by: 'Yonas Alemu', state: 'active' },
      { id: 13, uuid: 'evs-13', quotation_evaluation_id: 6, supplier_quotation_id: 10, rfq_evaluation_criterion_id: 14, raw_score: 85, is_pass: true, remark: 'Thermal duct camera audit included.', scored_by: 'Yonas Alemu', state: 'active' }
    );
  }
};
