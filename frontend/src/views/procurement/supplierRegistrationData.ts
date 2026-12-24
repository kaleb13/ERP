import { ref } from 'vue';
import ethioTelecomLogo from '../../assets/Ethiotelecom.png';
import shoaLogo from '../../assets/Shoa.png';
import siemensLogo from '../../assets/Siemens.png';
import queensLogo from '../../assets/Queens.png';
import { suppliersStore } from './supplierData';
import { setSupplierKpiGroup } from './supplierPerformanceData';
import {
  formatCoreUserCode,
  type CoreUserGender
} from '../../utils/coreUsersData';

/**
 * Supplier Registration & Two-Stage Qualification data layer.
 * Schema source: procurement-v4.sql #3:
 *   Stage 1 (SREG): SupplierRegistration -> approves & creates core Party + Supplier
 *   Stage 2 (SQUAL): SupplierQualification + SupplierQualificationDocument +
 *                    SupplierProcurementCategory + SupplierUser
 * Lookups: SUPPLIER_REGISTRATION_STATUS, QUALIFICATION_STATUS, PORTAL_ACCOUNT_STATUS,
 *          SUPPLIER_BUSINESS_TYPE, PROCUREMENT_ORIGIN, DOCUMENT_REVIEW_RESULT.
 */

export type SupplierRegistrationStatus =
  | 'draft'
  | 'pending_verification'
  | 'pending_review'
  | 'returned'
  | 'approved'
  | 'rejected'
  | 'inactive';
export type QualificationStatus =
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'returned'
  | 'approved'
  | 'rejected'
  | 'expired';
export type PortalAccountStatus =
  | 'pending'
  | 'invited'
  | 'active'
  | 'suspended'
  | 'expired'
  | 'revoked';
export type SupplierBusinessType =
  | 'manufacturer'
  | 'distributor'
  | 'retailer'
  | 'importer'
  | 'service_provider'
  | 'contractor'
  | 'consultant';
export type ProcurementOrigin = 'local' | 'foreign';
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
export type DocumentReviewResult = 'pending' | 'compliant' | 'non_compliant' | 'returned' | 'waived';
export type RowState = 'active' | 'inactive';

export interface SupplierBankDetails {
  bank_name: string;
  branch: string;
  account_name: string;
  account_number: string;
}

export interface SupplierRegistrationCategoryRecord {
  id: number;
  uuid: string;
  supplier_registration_id: number;
  procurement_category_id: string;
  /** NULL = undecided by the approver */
  is_approved: boolean | null;
  /** SupplierProcurementCategory.is_preferred (set during Stage 2 qualification) */
  is_preferred?: boolean;
  /** SupplierProcurementCategory.minimum_order_value (nullable) */
  minimum_order_value?: number | null;
  /** Timestamp set once category is granted & activated */
  approved_at?: string | null;
  state: RowState;
}

export interface SupplierRegistrationDocumentRecord {
  id: number;
  uuid: string;
  supplier_registration_id: number;
  document_type_lookup_value_id: SupplierDocumentType | '';
  reference_number: string;
  issued_at: string;
  expires_at: string;
  is_mandatory: boolean;
  review_result_lookup_value_id: DocumentReviewResult;
  verified_by?: string | null;
  verified_at?: string | null;
  remarks: string;
  state: RowState;
}

export interface SupplierRegistrationPortalUserRecord {
  id: number;
  uuid: string;
  supplier_registration_id: number;
  /** SupplierUser.portal_user_id — XFK to Common Module User (null until linked or created) */
  portal_user_id: number | null;
  /** Common Module UserDetail / User identity fields */
  first_name: string;
  middle_name: string;
  last_name: string;
  full_name: string;
  email: string;
  phone: string;
  gender?: CoreUserGender;
  birth_date?: string;
  national_id?: string;
  /** SupplierUser.designation — job title at the supplier organization */
  designation: string;
  is_primary_contact: boolean;
  /** Stage 2 approver decision for SupplierUser portal access (NULL = pending) */
  is_approved?: boolean | null;
  /** PORTAL_ACCOUNT_STATUS (pending before invite -> invited / active on approval) */
  portal_account_status_lookup_value_id?: PortalAccountStatus;
  decided_by?: string | null;
  decided_at?: string | null;
  state: RowState;
}

export type Stage2ApprovalDomain = 'qualification' | 'categories' | 'portal_users';

export interface SupplierRegistrationRecord {
  id: number;
  uuid: string;
  registration_number: string;
  logo_url?: string;
  legal_name: string;
  trade_name: string;
  tin: string;
  vat_registration_number: string;
  business_license_number: string;
  contact_person_name: string;
  email: string;
  phone: string;
  address: string;
  bank_details: SupplierBankDetails | null;
  email_verified_at: string | null;
  phone_verified_at: string | null;
  verification_expires_at: string | null;
  submitted_at: string | null;
  decided_at: string | null;
  decision_note: string;
  business_type_lookup_value_id: SupplierBusinessType;
  origin_lookup_value_id: ProcurementOrigin;
  entity_id: string;
  fiscal_year_id: string;
  qualified_from: string;
  qualified_to: string;
  maximum_order_value: number | null;
  currency_id: string;
  /** Optional initial KPI Group chosen during registration and confirmed during Stage 2 Qualification */
  supplier_kpi_group_id?: number | null;
  party_id?: number | null;
  supplier_id: number | null;
  decided_by: string | null;
  supplier_registration_status_lookup_value_id: SupplierRegistrationStatus;
  /** Stage 2 (SupplierQualification / SQUAL) fields unlocked after Stage 1 approves core Supplier */
  qualification_number?: string | null;
  qualification_status_lookup_value_id?: QualificationStatus;
  qualification_decided_at?: string | null;
  qualification_decided_by?: string | null;
  qualification_review_note?: string;
  qualification_decision_note?: string;
  /** Independent Stage 2 approval timestamps & exact chronological order */
  categories_approved_at?: string | null;
  categories_approved_by?: string | null;
  portal_users_approved_at?: string | null;
  portal_users_approved_by?: string | null;
  stage2_approval_order?: Stage2ApprovalDomain[];
  state: RowState;
}

// ─── Lookup Options ──────────────────────────────────────────────────────────
export const registrationStatusOptions = [
  { value: 'draft', label: 'Draft' },
  { value: 'pending_verification', label: 'Pending Verification' },
  { value: 'pending_review', label: 'Pending Review' },
  { value: 'returned', label: 'Returned' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'inactive', label: 'Inactive' }
];

export const businessTypeOptions = [
  { value: 'manufacturer', label: 'Manufacturer' },
  { value: 'distributor', label: 'Distributor' },
  { value: 'retailer', label: 'Retailer' },
  { value: 'importer', label: 'Importer' },
  { value: 'service_provider', label: 'Service Provider' },
  { value: 'contractor', label: 'Contractor' },
  { value: 'consultant', label: 'Consultant' }
];

export const originOptions = [
  { value: 'local', label: 'Local' },
  { value: 'foreign', label: 'Foreign' }
];

export const entityOptions = [
  { value: '2', label: 'Sheraton Ethiopia' },
  { value: '3', label: 'Sheraton Addis Branch' }
];

export const fiscalYearOptions = [
  { value: 'FY-2026', label: 'FY 2026 (Jul 1, 2026 – Jun 30, 2027)' },
  { value: 'FY-2027', label: 'FY 2027 (Jul 1, 2027 – Jun 30, 2028)' }
];

export const currencyOptions = [
  { value: 'ETB', label: 'ETB — Ethiopian Birr' },
  { value: 'USD', label: 'USD — US Dollar' },
  { value: 'EUR', label: 'EUR — Euro' }
];

export const categoryOptions = [
  { value: '10', label: 'Food & Beverage (FB)' },
  { value: '11', label: 'Fresh Produce (FB-PROD)' },
  { value: '20', label: 'Capital Equipment (CAPEX)' },
  { value: '30', label: 'Cleaning Services (CLEAN)' },
  { value: '50', label: 'Office Supplies (OFFICE)' }
];

export const supplierDocumentTypeOptions = [
  { value: 'trade_license', label: 'Trade License' },
  { value: 'business_registration', label: 'Business Registration' },
  { value: 'tin_certificate', label: 'TIN Certificate' },
  { value: 'vat_certificate', label: 'VAT Certificate' },
  { value: 'tax_clearance', label: 'Tax Clearance' },
  { value: 'ppa_registration', label: 'PPA Registration' },
  { value: 'professional_license', label: 'Professional License' },
  { value: 'bank_statement', label: 'Bank Statement' },
  { value: 'audited_financials', label: 'Audited Financials' },
  { value: 'experience_letter', label: 'Experience Letter' },
  { value: 'iso_certificate', label: 'ISO Certificate' },
  { value: 'manufacturer_authorization', label: 'Manufacturer Authorization' },
  { value: 'power_of_attorney', label: 'Power of Attorney' },
  { value: 'technical_proposal', label: 'Technical Proposal' },
  { value: 'financial_proposal', label: 'Financial Proposal' },
  { value: 'other', label: 'Other' }
];

export const documentReviewResultOptions = [
  { value: 'pending', label: 'Pending' },
  { value: 'compliant', label: 'Compliant' },
  { value: 'non_compliant', label: 'Non-Compliant' },
  { value: 'returned', label: 'Returned' },
  { value: 'waived', label: 'Waived' }
];

export const resolutionOptions = [
  { value: 'approved', label: 'Approve Supplier' },
  { value: 'returned', label: 'Return for Correction' },
  { value: 'rejected', label: 'Reject Registration' }
];

export const stage2ResolutionOptions = [
  { value: 'approved', label: 'Approve Qualification' },
  { value: 'returned', label: 'Return Qualification' },
  { value: 'rejected', label: 'Reject Qualification' }
];

export const qualificationStatusOptions = [
  { value: 'draft', label: 'Pending Stage 1' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'under_review', label: 'Under Review' },
  { value: 'returned', label: 'Returned' },
  { value: 'approved', label: 'Qualified' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'expired', label: 'Expired' }
];

// ─── Label & Badge Helpers ───────────────────────────────────────────────────
export function getStatusLabel(val: SupplierRegistrationStatus): string {
  return registrationStatusOptions.find((o) => o.value === val)?.label ?? val;
}

export function getStatusBadgeColor(
  val: SupplierRegistrationStatus
): 'success' | 'warning' | 'error' | 'indigo' | 'purple' | 'primary' | 'gray' {
  switch (val) {
    case 'approved':
      return 'success';
    case 'pending_verification':
      return 'warning';
    case 'pending_review':
      return 'indigo';
    case 'returned':
      return 'purple';
    case 'rejected':
      return 'error';
    case 'inactive':
      return 'gray';
    case 'draft':
    default:
      return 'primary';
  }
}

export function getBusinessTypeLabel(val: SupplierBusinessType): string {
  return businessTypeOptions.find((o) => o.value === val)?.label ?? val;
}

export function getOriginLabel(val: ProcurementOrigin): string {
  return originOptions.find((o) => o.value === val)?.label ?? val;
}

export function getEntityLabel(val: string): string {
  return entityOptions.find((o) => o.value === val)?.label ?? val;
}

export function getFiscalYearLabel(val: string): string {
  return val ? (fiscalYearOptions.find((o) => o.value === val)?.label ?? val) : '—';
}

export function getCategoryLabel(val: string): string {
  return categoryOptions.find((o) => o.value === val)?.label ?? val;
}

export function getCategoryDecisionLabel(val: boolean | null): string {
  if (val === true) return 'Granted';
  if (val === false) return 'Declined';
  return 'Undecided';
}

export function getCategoryDecisionColor(val: boolean | null): 'success' | 'error' | 'warning' {
  if (val === true) return 'success';
  if (val === false) return 'error';
  return 'warning';
}

export function getDocumentReviewLabel(val: DocumentReviewResult): string {
  return documentReviewResultOptions.find((o) => o.value === val)?.label ?? val;
}

export function getDocumentReviewColor(
  val: DocumentReviewResult
): 'success' | 'warning' | 'error' | 'blue' | 'purple' {
  switch (val) {
    case 'compliant':
      return 'success';
    case 'waived':
      return 'blue';
    case 'non_compliant':
      return 'error';
    case 'returned':
      return 'purple';
    case 'pending':
    default:
      return 'warning';
  }
}

export function getQualificationStatusLabel(val?: QualificationStatus): string {
  if (!val) return 'Pending Stage 1';
  return qualificationStatusOptions.find((o) => o.value === val)?.label ?? val;
}

export function getQualificationStatusBadgeColor(
  val?: QualificationStatus
): 'success' | 'warning' | 'error' | 'indigo' | 'purple' | 'blue' | 'gray' {
  switch (val) {
    case 'approved':
      return 'success';
    case 'under_review':
    case 'submitted':
      return 'indigo';
    case 'returned':
      return 'purple';
    case 'rejected':
      return 'error';
    case 'expired':
      return 'gray';
    case 'draft':
    default:
      return 'blue';
  }
}

export function getPortalUserDecisionLabel(user: SupplierRegistrationPortalUserRecord): string {
  if (user.portal_account_status_lookup_value_id === 'active') return 'Active';
  if (user.portal_account_status_lookup_value_id === 'invited') return 'Invited';
  if (user.is_approved === true) return 'Approved';
  if (user.is_approved === false) return 'Declined';
  return 'Pending';
}

export function getPortalUserDecisionColor(
  user: SupplierRegistrationPortalUserRecord
): 'success' | 'warning' | 'error' | 'blue' {
  if (user.portal_account_status_lookup_value_id === 'active') return 'success';
  if (user.portal_account_status_lookup_value_id === 'invited') return 'blue';
  if (user.is_approved === true) return 'success';
  if (user.is_approved === false) return 'error';
  return 'warning';
}

export function getEffectiveOnboardingStatus(reg: SupplierRegistrationRecord): {
  label: string;
  color: 'success' | 'warning' | 'error' | 'indigo' | 'purple' | 'primary' | 'gray';
} {
  if (reg.supplier_registration_status_lookup_value_id !== 'approved') {
    return {
      label: getStatusLabel(reg.supplier_registration_status_lookup_value_id),
      color: getStatusBadgeColor(reg.supplier_registration_status_lookup_value_id)
    };
  }
  const qual = reg.qualification_status_lookup_value_id;
  if (qual === 'approved') {
    return { label: 'Qualified', color: 'success' };
  }
  if (qual === 'returned') {
    return { label: 'Qualification Returned', color: 'purple' };
  }
  if (qual === 'rejected') {
    return { label: 'Qualification Rejected', color: 'error' };
  }
  return { label: 'Supplier Approved', color: 'primary' };
}

export function generateQualificationNumber(registrationNumber: string): string {
  const digits = registrationNumber.replace(/\D/g, '') || '001';
  return `SQUAL-${digits.padStart(3, '0')}`;
}

export function syncQualifiedSupplierToHub(
  reg: SupplierRegistrationRecord,
  categories: SupplierRegistrationCategoryRecord[],
  documents: SupplierRegistrationDocumentRecord[],
  portalUsers: SupplierRegistrationPortalUserRecord[]
): void {
  if (!reg.supplier_id) return;
  const existing = suppliersStore.value.find((s) => s.id === reg.supplier_id);
  const today = new Date().toISOString().split('T')[0];

  const mappedDocs = documents.map((d, idx) => ({
    id: d.id || Date.now() + idx,
    document_type: getDocumentTypeLabel(d.document_type_lookup_value_id),
    reference_number: d.reference_number || '—',
    issued_at: d.issued_at || today,
    expires_at: d.expires_at || null,
    is_mandatory: d.is_mandatory,
    review_result: (d.review_result_lookup_value_id === 'returned'
      ? 'pending'
      : d.review_result_lookup_value_id) as 'pending' | 'compliant' | 'non_compliant' | 'waived',
    verified_by: d.verified_by ?? null,
    verified_at: d.verified_at ?? null
  }));

  // Registration approval only creates the supplier; it becomes eligible when the qualification is approved
  const qualStatus = reg.qualification_status_lookup_value_id ?? 'submitted';
  const isQualified = qualStatus === 'approved';
  const summaryStatus = qualStatus === 'draft' ? ('submitted' as const) : qualStatus;

  const mappedCategories = categories
    .filter((c) => c.is_approved === true)
    .map((c, idx) => {
      const fullLabel = getCategoryLabel(c.procurement_category_id);
      const codeMatch = fullLabel.match(/\(([^)]+)\)/);
      return {
        id: c.id || Date.now() + idx,
        category_name: fullLabel.replace(/\s*\([^)]+\)/, '').trim(),
        category_code: codeMatch ? codeMatch[1] : `CAT-${c.procurement_category_id}`,
        is_preferred: Boolean(c.is_preferred),
        minimum_order_value: c.minimum_order_value ?? null,
        approved_at: c.approved_at || today,
        status: isQualified ? ('active' as const) : ('pending' as const),
        supplier_procurement_status_lookup_value_id: isQualified ? ('active' as const) : undefined
      };
    });

  const mappedPortalUsers = portalUsers
    .filter((u) => u.is_approved === true)
    .map((u, idx) => ({
      id: u.id || Date.now() + idx,
      portal_user_id: formatCoreUserCode(u.portal_user_id) || undefined,
      full_name: u.full_name,
      email: u.email,
      phone: u.phone || undefined,
      designation: u.designation || 'Supplier Contact',
      is_primary_contact: u.is_primary_contact,
      status: (u.portal_account_status_lookup_value_id === 'active'
        ? 'active'
        : 'invited') as 'invited' | 'active',
      portal_account_status_lookup_value_id: (u.portal_account_status_lookup_value_id === 'active'
        ? 'active'
        : 'invited') as 'invited' | 'active'
    }));

  const qualificationPayload = {
    qualification_number: reg.qualification_number || generateQualificationNumber(reg.registration_number),
    application_type: 'new' as const,
    application_type_lookup_value_id: 'new' as const,
    channel: 'internal' as const,
    channel_lookup_value_id: 'internal' as const,
    qualified_from: isQualified ? reg.qualified_from || today : '',
    qualified_to: isQualified ? reg.qualified_to || today : '',
    maximum_order_value: reg.maximum_order_value,
    currency_id: reg.currency_id || 'ETB',
    review_notes: reg.qualification_review_note || undefined,
    decision_notes: reg.qualification_decision_note || undefined,
    status: summaryStatus,
    qualification_status_lookup_value_id: qualStatus,
    decided_by: reg.qualification_decided_by || '',
    decided_at: (reg.qualification_decided_at || '').slice(0, 10)
  };

  const qualifiedLog = () => ({
    id: Date.now(),
    scope: 'Initial Qualification',
    from_status: 'pending',
    to_status: 'active',
    effective_from: reg.qualified_from || today,
    effective_to: null,
    changed_at: today,
    changed_by: reg.qualification_decided_by || 'Marta Tadesse',
    reason: `Qualified via ${reg.registration_number} / ${qualificationPayload.qualification_number}.`
  });

  if (existing) {
    // Never lift a suspension or blacklisting from here
    if (isQualified && existing.eligibility_status === 'pending') {
      existing.eligibility_status = 'active';
      existing.status_logs.unshift(qualifiedLog());
    }
    existing.qualification = qualificationPayload;
    existing.documents = mappedDocs;
    existing.categories = mappedCategories;
    existing.portal_users = mappedPortalUsers;
    setSupplierKpiGroup(`SUP-${reg.supplier_id}`, reg.supplier_kpi_group_id ?? null);
    return;
  }

  setSupplierKpiGroup(`SUP-${reg.supplier_id}`, reg.supplier_kpi_group_id ?? null);

  suppliersStore.value.unshift({
    id: reg.supplier_id,
    code: `SUP-${reg.supplier_id}`,
    logo_url: reg.logo_url,
    legal_name: reg.legal_name,
    trade_name: reg.trade_name || reg.legal_name,
    tin: reg.tin,
    vat_registration_number: reg.vat_registration_number || 'Not VAT-registered',
    business_type: getBusinessTypeLabel(reg.business_type_lookup_value_id),
    origin: reg.origin_lookup_value_id,
    entity_name: getEntityLabel(reg.entity_id),
    contact_person: reg.contact_person_name,
    email: reg.email,
    phone: reg.phone,
    address: reg.address,
    bank_summary: reg.bank_details
      ? `${reg.bank_details.bank_name}, ${reg.bank_details.branch} — ${maskAccountNumber(reg.bank_details.account_number)}`
      : 'Not configured',
    eligibility_status: isQualified ? 'active' : 'pending',
    qualification: qualificationPayload,
    documents: mappedDocs,
    categories: mappedCategories,
    status_logs: isQualified ? [qualifiedLog()] : [],
    risk: {
      risk_level: 'low',
      risk_score: 0,
      concentration_percent: 0,
      requires_dual_approval: false,
      restrictions: { max_po_amount: null, note: '' },
      assessed_at: '',
      next_review_at: '',
      assessed_by: '',
      events: []
    },
    price_lists: [],
    portal_users: mappedPortalUsers,
    change_requests: [],
    scorecard: null,
    score_history: [],
    improvement_actions: [],
    linked_counts: {
      purchase_orders: 0,
      returns: 0,
      invoices: 0,
      contracts: 0
    }
  });
}

export function maskAccountNumber(val: string): string {
  if (!val) return '—';
  return val.length <= 4 ? val : `•••• ${val.slice(-4)}`;
}

export function generateRegistrationNumber(existing: string[]): string {
  const max = existing.reduce((acc, num) => {
    const n = Number(num.replace(/\D/g, ''));
    return Number.isFinite(n) && n > acc ? n : acc;
  }, 0);
  return `SREG-${String(max + 1).padStart(3, '0')}`;
}

// ─── Seed Data (Aligned with procurement-v4.sql examples, lines 765-786) ─────
export const supplierRegistrationsStore = ref<SupplierRegistrationRecord[]>([
  {
    id: 1,
    uuid: 'sreg-0001-ethio-telecom',
    registration_number: 'SREG-041',
    logo_url: ethioTelecomLogo,
    legal_name: 'Ethio Telecom',
    trade_name: 'ethio telecom',
    tin: '0011223344',
    vat_registration_number: 'VAT-0044821',
    business_license_number: 'AA/1123/18',
    contact_person_name: 'Abebe Kebede',
    email: 'enterprise@ethiotelecom.et',
    phone: '+251 11 551 5700',
    address: 'Churchill Avenue, Addis Ababa',
    bank_details: {
      bank_name: 'Awash Bank',
      branch: 'Bole Branch',
      account_name: 'Ethio Telecom',
      account_number: '01320456789000'
    },
    email_verified_at: '2026-07-02 10:15',
    phone_verified_at: '2026-07-02 10:22',
    verification_expires_at: null,
    submitted_at: '2026-07-01 09:00',
    decided_at: '2026-07-03 14:30',
    decision_note: '',
    business_type_lookup_value_id: 'service_provider',
    origin_lookup_value_id: 'local',
    entity_id: '2',
    fiscal_year_id: 'FY-2026',
    qualified_from: '2026-07-01',
    qualified_to: '2027-06-30',
    maximum_order_value: 1500000,
    currency_id: 'ETB',
    supplier_kpi_group_id: 1,
    party_id: 9501,
    supplier_id: 501,
    decided_by: 'Marta Tadesse',
    supplier_registration_status_lookup_value_id: 'approved',
    qualification_number: 'SQUAL-041',
    qualification_status_lookup_value_id: 'approved',
    qualification_decided_at: '2026-07-04 11:20',
    qualification_decided_by: 'Marta Tadesse',
    qualification_decision_note: 'Trade license and VAT certificate verified. Office Supplies granted and portal account activated.',
    categories_approved_at: '2026-07-04 11:25',
    categories_approved_by: 'Marta Tadesse',
    portal_users_approved_at: '2026-07-04 11:30',
    portal_users_approved_by: 'Marta Tadesse',
    stage2_approval_order: ['qualification', 'categories', 'portal_users'],
    state: 'active'
  },
  {
    id: 2,
    uuid: 'sreg-0002-shoa',
    registration_number: 'SREG-042',
    logo_url: shoaLogo,
    legal_name: 'Shoa Supermarket',
    trade_name: 'Shoa Shopping Center',
    tin: '0022334455',
    vat_registration_number: 'VAT-0055102',
    business_license_number: 'AA/4512/19',
    contact_person_name: 'Yonas Tadesse',
    email: 'wholesale@shoasupermarket.example',
    phone: '+251 11 662 4400',
    address: 'Bole Road, Addis Ababa',
    bank_details: {
      bank_name: 'Dashen Bank',
      branch: 'Mexico Branch',
      account_name: 'Shoa Supermarket',
      account_number: '5018229044412'
    },
    email_verified_at: null,
    phone_verified_at: null,
    verification_expires_at: '2026-07-25 23:59',
    submitted_at: '2026-07-18 11:40',
    decided_at: null,
    decision_note: '',
    business_type_lookup_value_id: 'distributor',
    origin_lookup_value_id: 'local',
    entity_id: '2',
    fiscal_year_id: 'FY-2026',
    qualified_from: '2026-07-20',
    qualified_to: '2027-06-30',
    maximum_order_value: 500000,
    currency_id: 'ETB',
    supplier_kpi_group_id: 1,
    party_id: null,
    supplier_id: null,
    decided_by: null,
    supplier_registration_status_lookup_value_id: 'pending_verification',
    qualification_number: null,
    qualification_status_lookup_value_id: 'draft',
    qualification_decided_at: null,
    qualification_decided_by: null,
    qualification_decision_note: '',
    state: 'active'
  },
  {
    id: 3,
    uuid: 'sreg-0003-abyssinia-packaging',
    registration_number: 'SREG-043',
    legal_name: 'Abyssinia Packaging PLC',
    trade_name: 'Abyssinia Pack',
    tin: '0033445566',
    vat_registration_number: 'VAT-0061290',
    business_license_number: 'AA/7820/22',
    contact_person_name: 'Dawit Bekele',
    email: 'bids@abyssiniapack.example',
    phone: '+251 11 440 8820',
    address: 'Akaki Kality Industrial Zone, Addis Ababa',
    bank_details: {
      bank_name: 'Commercial Bank of Ethiopia',
      branch: 'Kality Branch',
      account_name: 'Abyssinia Packaging PLC',
      account_number: '1000249811402'
    },
    email_verified_at: '2026-07-28 08:40',
    phone_verified_at: '2026-07-28 08:44',
    verification_expires_at: null,
    submitted_at: '2026-07-27 16:15',
    decided_at: '2026-07-29 10:05',
    decision_note: 'TIN, trade license number, and bank profile verified. Core supplier created for qualification review.',
    business_type_lookup_value_id: 'manufacturer',
    origin_lookup_value_id: 'local',
    entity_id: '2',
    fiscal_year_id: 'FY-2026',
    qualified_from: '2026-08-01',
    qualified_to: '2027-07-31',
    maximum_order_value: 850000,
    currency_id: 'ETB',
    supplier_kpi_group_id: null,
    party_id: 9541,
    supplier_id: 541,
    decided_by: 'Marta Tadesse',
    supplier_registration_status_lookup_value_id: 'approved',
    qualification_number: 'SQUAL-043',
    qualification_status_lookup_value_id: 'under_review',
    qualification_decided_at: null,
    qualification_decided_by: null,
    qualification_decision_note: '',
    categories_approved_at: null,
    categories_approved_by: null,
    portal_users_approved_at: null,
    portal_users_approved_by: null,
    stage2_approval_order: [],
    state: 'active'
  },
  {
    id: 4,
    uuid: 'sreg-0004-siemens',
    registration_number: 'SREG-044',
    logo_url: siemensLogo,
    legal_name: 'Siemens AG',
    trade_name: 'Siemens Industrial',
    tin: 'DE-812904411',
    vat_registration_number: 'DE812904411',
    business_license_number: 'ISO-9001-DE-882',
    contact_person_name: 'Lukas Weber',
    email: 'export@siemens.example',
    phone: '+49 89 636 00',
    address: 'Werner-von-Siemens-Strasse 1, Munich, Germany',
    bank_details: {
      bank_name: 'Deutsche Bank',
      branch: 'Munich Branch',
      account_name: 'Siemens AG',
      account_number: 'DE89 3704 0044 0532 0130 7781'
    },
    email_verified_at: '2026-08-02 09:10',
    phone_verified_at: '2026-08-02 09:18',
    verification_expires_at: null,
    submitted_at: '2026-08-01 15:00',
    decided_at: null,
    decision_note: '',
    business_type_lookup_value_id: 'manufacturer',
    origin_lookup_value_id: 'foreign',
    entity_id: '2',
    fiscal_year_id: 'FY-2026',
    qualified_from: '2026-08-01',
    qualified_to: '2028-07-31',
    maximum_order_value: null,
    currency_id: 'EUR',
    supplier_kpi_group_id: 2,
    party_id: null,
    supplier_id: null,
    decided_by: null,
    supplier_registration_status_lookup_value_id: 'pending_review',
    qualification_number: null,
    qualification_status_lookup_value_id: 'draft',
    qualification_decided_at: null,
    qualification_decided_by: null,
    qualification_decision_note: '',
    state: 'active'
  },
  {
    id: 5,
    uuid: 'sreg-0005-queens',
    registration_number: 'SREG-045',
    logo_url: queensLogo,
    legal_name: 'Queens Supermarket',
    trade_name: 'Queens Retail PLC',
    tin: '0012345678',
    vat_registration_number: 'VAT-0044821',
    business_license_number: 'AA/4410/21',
    contact_person_name: 'Lemlem Haile',
    email: 'corporate@queenssupermarket.example',
    phone: '+251 11 667 3040',
    address: 'Bole Sub-city, Woreda 03, Addis Ababa',
    bank_details: {
      bank_name: 'Awash Bank',
      branch: 'Bole Branch',
      account_name: 'Queens Supermarket',
      account_number: '01320456789000'
    },
    email_verified_at: '2026-08-05 12:00',
    phone_verified_at: '2026-08-05 12:07',
    verification_expires_at: null,
    submitted_at: '2026-08-04 10:30',
    decided_at: '2026-08-06 13:45',
    decision_note: 'Trade license number and bank branch details need confirmation before approving supplier.',
    business_type_lookup_value_id: 'retailer',
    origin_lookup_value_id: 'local',
    entity_id: '2',
    fiscal_year_id: 'FY-2026',
    qualified_from: '2026-07-05',
    qualified_to: '2027-06-30',
    maximum_order_value: 200000,
    currency_id: 'ETB',
    supplier_kpi_group_id: 1,
    party_id: null,
    supplier_id: null,
    decided_by: 'Marta Tadesse',
    supplier_registration_status_lookup_value_id: 'returned',
    qualification_number: null,
    qualification_status_lookup_value_id: 'draft',
    qualification_decided_at: null,
    qualification_decided_by: null,
    qualification_decision_note: '',
    state: 'active'
  }
]);

export const supplierRegistrationCategoriesStore = ref<SupplierRegistrationCategoryRecord[]>([
  { id: 1, uuid: 'srcat-0001', supplier_registration_id: 1, procurement_category_id: '50', is_approved: true, is_preferred: true, approved_at: '2026-07-04', state: 'active' },
  { id: 2, uuid: 'srcat-0002', supplier_registration_id: 1, procurement_category_id: '10', is_approved: false, is_preferred: false, approved_at: null, state: 'active' },
  { id: 3, uuid: 'srcat-0003', supplier_registration_id: 2, procurement_category_id: '30', is_approved: null, is_preferred: false, approved_at: null, state: 'active' },
  { id: 4, uuid: 'srcat-0004', supplier_registration_id: 3, procurement_category_id: '50', is_approved: true, is_preferred: true, approved_at: '2026-07-29', state: 'active' },
  { id: 8, uuid: 'srcat-0008', supplier_registration_id: 3, procurement_category_id: '10', is_approved: null, is_preferred: false, approved_at: null, state: 'active' },
  { id: 5, uuid: 'srcat-0005', supplier_registration_id: 4, procurement_category_id: '20', is_approved: null, is_preferred: false, approved_at: null, state: 'active' },
  { id: 6, uuid: 'srcat-0006', supplier_registration_id: 4, procurement_category_id: '50', is_approved: null, is_preferred: false, approved_at: null, state: 'active' },
  { id: 7, uuid: 'srcat-0007', supplier_registration_id: 5, procurement_category_id: '50', is_approved: null, is_preferred: false, approved_at: null, state: 'active' }
]);

export function getRegistrationCategories(registrationId: number) {
  return supplierRegistrationCategoriesStore.value.filter(
    (c) => c.supplier_registration_id === registrationId
  );
}

export const supplierRegistrationDocumentsStore = ref<SupplierRegistrationDocumentRecord[]>([
  {
    id: 1,
    uuid: 'srdoc-0001',
    supplier_registration_id: 1,
    document_type_lookup_value_id: 'trade_license',
    reference_number: 'AA/1123/18',
    issued_at: '2026-01-15',
    expires_at: '2027-01-15',
    is_mandatory: true,
    review_result_lookup_value_id: 'compliant',
    verified_by: 'Marta Tadesse',
    verified_at: '2026-07-03 14:10',
    remarks: '',
    state: 'active'
  },
  {
    id: 2,
    uuid: 'srdoc-0002',
    supplier_registration_id: 1,
    document_type_lookup_value_id: 'vat_certificate',
    reference_number: 'VAT-0044821',
    issued_at: '2025-07-01',
    expires_at: '',
    is_mandatory: true,
    review_result_lookup_value_id: 'compliant',
    verified_by: 'Marta Tadesse',
    verified_at: '2026-07-03 14:12',
    remarks: '',
    state: 'active'
  },
  {
    id: 3,
    uuid: 'srdoc-0003',
    supplier_registration_id: 2,
    document_type_lookup_value_id: 'trade_license',
    reference_number: 'AA/4512/19',
    issued_at: '2026-02-01',
    expires_at: '2027-02-01',
    is_mandatory: true,
    review_result_lookup_value_id: 'pending',
    verified_by: null,
    verified_at: null,
    remarks: '',
    state: 'active'
  },
  {
    id: 6,
    uuid: 'srdoc-0006',
    supplier_registration_id: 3,
    document_type_lookup_value_id: 'trade_license',
    reference_number: 'AA/7820/22',
    issued_at: '2026-01-20',
    expires_at: '2027-01-20',
    is_mandatory: true,
    review_result_lookup_value_id: 'compliant',
    verified_by: 'Marta Tadesse',
    verified_at: '2026-07-29 10:15',
    remarks: '',
    state: 'active'
  },
  {
    id: 7,
    uuid: 'srdoc-0007',
    supplier_registration_id: 3,
    document_type_lookup_value_id: 'tax_clearance',
    reference_number: 'MOR-TC-2026-84',
    issued_at: '2026-07-01',
    expires_at: '2026-12-31',
    is_mandatory: true,
    review_result_lookup_value_id: 'pending',
    verified_by: null,
    verified_at: null,
    remarks: '',
    state: 'active'
  },
  {
    id: 8,
    uuid: 'srdoc-0008',
    supplier_registration_id: 3,
    document_type_lookup_value_id: 'iso_certificate',
    reference_number: 'ISO-9001-ET-412',
    issued_at: '2025-11-15',
    expires_at: '2028-11-15',
    is_mandatory: false,
    review_result_lookup_value_id: 'pending',
    verified_by: null,
    verified_at: null,
    remarks: '',
    state: 'active'
  },
  {
    id: 4,
    uuid: 'srdoc-0004',
    supplier_registration_id: 4,
    document_type_lookup_value_id: 'trade_license',
    reference_number: 'DE-HRB-6684',
    issued_at: '2026-01-10',
    expires_at: '2028-01-10',
    is_mandatory: true,
    review_result_lookup_value_id: 'pending',
    verified_by: null,
    verified_at: null,
    remarks: '',
    state: 'active'
  },
  {
    id: 5,
    uuid: 'srdoc-0005',
    supplier_registration_id: 4,
    document_type_lookup_value_id: 'iso_certificate',
    reference_number: 'ISO-9001-DE-882',
    issued_at: '2025-05-01',
    expires_at: '2028-05-01',
    is_mandatory: false,
    review_result_lookup_value_id: 'pending',
    verified_by: null,
    verified_at: null,
    remarks: '',
    state: 'active'
  }
]);

export function getRegistrationDocuments(registrationId: number) {
  return supplierRegistrationDocumentsStore.value.filter(
    (d) => d.supplier_registration_id === registrationId
  );
}

export function getDocumentTypeLabel(val: string): string {
  return supplierDocumentTypeOptions.find((o) => o.value === val)?.label ?? val;
}

export const supplierRegistrationPortalUsersStore = ref<SupplierRegistrationPortalUserRecord[]>([
  {
    id: 1,
    uuid: 'srpu-0001',
    supplier_registration_id: 1,
    portal_user_id: 1201,
    first_name: 'Abebe',
    middle_name: 'Girma',
    last_name: 'Kebede',
    full_name: 'Abebe Girma Kebede',
    email: 'enterprise@ethiotelecom.et',
    phone: '+251 911 20 44 10',
    gender: 'male',
    birth_date: '1986-04-12',
    national_id: 'FIN-4482-1901',
    designation: 'Enterprise Account Director',
    is_primary_contact: true,
    is_approved: true,
    portal_account_status_lookup_value_id: 'active',
    decided_by: 'Marta Tadesse',
    decided_at: '2026-07-04 11:20',
    state: 'active'
  },
  {
    id: 2,
    uuid: 'srpu-0002',
    supplier_registration_id: 2,
    portal_user_id: 1202,
    first_name: 'Yonas',
    middle_name: 'Tesfaye',
    last_name: 'Tadesse',
    full_name: 'Yonas Tesfaye Tadesse',
    email: 'wholesale@shoasupermarket.example',
    phone: '+251 911 33 18 02',
    gender: 'male',
    birth_date: '1989-09-03',
    national_id: 'FIN-5510-2840',
    designation: 'Wholesale Manager',
    is_primary_contact: true,
    is_approved: null,
    portal_account_status_lookup_value_id: 'pending',
    decided_by: null,
    decided_at: null,
    state: 'active'
  },
  {
    id: 5,
    uuid: 'srpu-0005',
    supplier_registration_id: 3,
    portal_user_id: 1204,
    first_name: 'Dawit',
    middle_name: 'Mekonnen',
    last_name: 'Bekele',
    full_name: 'Dawit Mekonnen Bekele',
    email: 'bids@abyssiniapack.example',
    phone: '+251 911 44 08 20',
    gender: 'male',
    birth_date: '1984-11-27',
    national_id: 'FIN-7820-3105',
    designation: 'Commercial Director',
    is_primary_contact: true,
    is_approved: true,
    portal_account_status_lookup_value_id: 'pending',
    decided_by: 'Marta Tadesse',
    decided_at: '2026-07-29 10:20',
    state: 'active'
  },
  {
    id: 6,
    uuid: 'srpu-0006',
    supplier_registration_id: 3,
    portal_user_id: 1205,
    first_name: 'Selamawit',
    middle_name: 'Alemu',
    last_name: 'Girma',
    full_name: 'Selamawit Alemu Girma',
    email: 'sales@abyssiniapack.example',
    phone: '+251 911 44 08 25',
    gender: 'female',
    birth_date: '1993-07-08',
    national_id: 'FIN-7820-3198',
    designation: 'Bid Coordinator',
    is_primary_contact: false,
    is_approved: null,
    portal_account_status_lookup_value_id: 'pending',
    decided_by: null,
    decided_at: null,
    state: 'active'
  },
  {
    id: 3,
    uuid: 'srpu-0003',
    supplier_registration_id: 4,
    portal_user_id: 1206,
    first_name: 'Lukas',
    middle_name: '',
    last_name: 'Weber',
    full_name: 'Lukas Weber',
    email: 'export@siemens.example',
    phone: '+49 89 636 4100',
    gender: 'male',
    birth_date: '1982-03-14',
    national_id: 'DE-PASS-881240',
    designation: 'Export Manager',
    is_primary_contact: true,
    is_approved: null,
    portal_account_status_lookup_value_id: 'pending',
    decided_by: null,
    decided_at: null,
    state: 'active'
  },
  {
    id: 4,
    uuid: 'srpu-0004',
    supplier_registration_id: 4,
    portal_user_id: 1207,
    first_name: 'Hannah',
    middle_name: '',
    last_name: 'Klein',
    full_name: 'Hannah Klein',
    email: 'tenders@siemens.example',
    phone: '+49 89 636 4120',
    gender: 'female',
    birth_date: '1990-06-22',
    national_id: 'DE-PASS-884910',
    designation: 'Bid Coordinator',
    is_primary_contact: false,
    is_approved: null,
    portal_account_status_lookup_value_id: 'pending',
    decided_by: null,
    decided_at: null,
    state: 'active'
  }
]);

export function getRegistrationPortalUsers(registrationId: number) {
  return supplierRegistrationPortalUsersStore.value.filter(
    (u) => u.supplier_registration_id === registrationId
  );
}

