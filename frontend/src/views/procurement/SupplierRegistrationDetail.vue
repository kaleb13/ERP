<!--
  ══════════════════════════════════════════════════════════════════════════════
  HALETA ERP DETAIL PAGE — ARCHETYPE 1: TWO-COLUMN SPLIT WORKFLOW DETAIL
  (detail-pages.instructions.md): left dossier + right 360px Approver Decision /
  Registration Steps rail (collapsible to 68px via Focus). Breadcrumb has zero
  buttons; Edit/Delete live in the directory 3-dot menu. Schema: SupplierRegistration
  + SupplierRegistrationCategory (procurement-v4.sql #3).
  ══════════════════════════════════════════════════════════════════════════════
-->
<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRoute } from 'vue-router';
import {
  Check, X, MoreVertical, RotateCcw, RefreshCw, ShieldCheck, MailCheck, PhoneCall, Send
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/AppBreadcrumb.vue';
import AppButton from '../../components/AppButton.vue';
import ApprovalWorkflowRail, {
  type ApprovalWorkflowStep,
  type ApprovalStepState,
  type ApprovalStatusSummary
} from '../../components/ApprovalWorkflowRail.vue';
import BaseAlert from '../../components/BaseAlert.vue';
import BaseAvatar from '../../components/BaseAvatar.vue';
import BaseBadge from '../../components/BaseBadge.vue';
import BaseCollapsible from '../../components/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/BaseDropdownMenu.vue';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate } from '../../utils/dateFormat';
import {
  supplierRegistrationsStore,
  supplierRegistrationCategoriesStore,
  type SupplierRegistrationStatus,
  type SupplierRegistrationCategoryRecord,
  type SupplierRegistrationDocumentRecord,
  type DocumentReviewResult,
  resolutionOptions,
  getRegistrationCategories,
  getRegistrationDocuments,
  getRegistrationPortalUsers,
  getDocumentTypeLabel,
  getDocumentReviewLabel,
  getDocumentReviewColor,
  getStatusLabel,
  getStatusBadgeColor,
  getBusinessTypeLabel,
  getOriginLabel,
  getEntityLabel,
  getFiscalYearLabel,
  getCategoryLabel,
  getCategoryDecisionLabel,
  getCategoryDecisionColor,
  maskAccountNumber
} from './supplierRegistrationData';

const route = useRoute();
const { toast } = useToast();

const registrationId = computed(() => Number(route.params.id));
const registration = computed(() =>
  supplierRegistrationsStore.value.find((r) => r.id === registrationId.value)
);
const categories = computed(() => getRegistrationCategories(registrationId.value));
const documents = computed(() => getRegistrationDocuments(registrationId.value));
const portalUsers = computed(() => getRegistrationPortalUsers(registrationId.value));
const status = computed<SupplierRegistrationStatus>(
  () => registration.value?.supplier_registration_status_lookup_value_id ?? 'draft'
);

const formattedMaxOrderValue = computed(() => {
  const reg = registration.value;
  if (!reg || reg.maximum_order_value === null) return 'No maximum cap';
  return `${reg.currency_id || 'ETB'} ${reg.maximum_order_value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
});

const setDocumentReview = (doc: SupplierRegistrationDocumentRecord, result: DocumentReviewResult) => {
  const now = new Date();
  doc.review_result_lookup_value_id = result;
  doc.verified_by = 'Marta Tadesse';
  doc.verified_at = `${now.toISOString().split('T')[0]} ${now.toTimeString().slice(0, 5)}`;
  toast.success(`${getDocumentTypeLabel(doc.document_type_lookup_value_id)} marked as ${getDocumentReviewLabel(result)}.`);
};

const getDocumentActionItems = (doc: SupplierRegistrationDocumentRecord): DropdownMenuItem[] => {
  const items: DropdownMenuItem[] = [];
  if (doc.review_result_lookup_value_id !== 'compliant') {
    items.push({
      key: 'compliant',
      label: 'Mark Compliant',
      icon: Check,
      onClick: () => setDocumentReview(doc, 'compliant')
    });
  }
  if (doc.review_result_lookup_value_id !== 'waived') {
    items.push({
      key: 'waived',
      label: 'Waive',
      icon: ShieldCheck,
      onClick: () => setDocumentReview(doc, 'waived')
    });
  }
  if (items.length > 0) {
    items.push({ key: 'div-top', divider: true });
  }
  items.push(
    {
      key: 'returned',
      label: 'Return',
      icon: RotateCcw,
      onClick: () => setDocumentReview(doc, 'returned')
    },
    { key: 'div', divider: true },
    {
      key: 'non_compliant',
      label: 'Mark Non-Compliant',
      icon: X,
      destructive: true,
      onClick: () => setDocumentReview(doc, 'non_compliant')
    }
  );
  return items;
};

const grantCategory = (cat: SupplierRegistrationCategoryRecord) => {
  cat.is_approved = true;
  toast.success(`${getCategoryLabel(cat.procurement_category_id)} granted.`);
};

const getCategoryActionItems = (cat: SupplierRegistrationCategoryRecord): DropdownMenuItem[] => [
  {
    key: 'decline',
    label: 'Decline',
    icon: X,
    destructive: true,
    disabled: cat.is_approved === false,
    onClick: () => {
      cat.is_approved = false;
      toast.info(`${getCategoryLabel(cat.procurement_category_id)} declined.`);
    }
  }
];

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Supplier Registrations', to: '/procurement/supplier-registrations' },
  { label: registration.value ? registration.value.registration_number : 'Registration Detail' }
]);

// ─── Rail & Collapsible Section State (Approver-First: Secondary Info Collapsed) ─
const isRailCollapsed = ref(false);
const isBusinessIdentityOpen = ref(false);
const isContactBankOpen = ref(false);
const isQualificationTermsOpen = ref(false);
const isPortalContactsOpen = ref(false);
const isDecisionNoteOpen = ref(false);

// ─── Contact Verification Controls (email_verified_at / phone_verified_at) ───
const nowStamp = () => {
  const now = new Date();
  return `${now.toISOString().split('T')[0]} ${now.toTimeString().slice(0, 5)}`;
};

const addDaysIso = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
};

const checkPromoteAfterVerification = () => {
  const reg = registration.value;
  if (!reg || reg.supplier_registration_status_lookup_value_id !== 'pending_verification') return;
  if (reg.email_verified_at && reg.phone_verified_at) {
    reg.supplier_registration_status_lookup_value_id = 'pending_review';
    toast.success(`${reg.registration_number} contacts verified — moved to Pending Review.`);
  }
};

const confirmEmailVerification = () => {
  const reg = registration.value;
  if (!reg || reg.email_verified_at) return;
  reg.email_verified_at = nowStamp();
  toast.info(`Email (${reg.email}) marked verified.`);
  checkPromoteAfterVerification();
};

const confirmPhoneVerification = () => {
  const reg = registration.value;
  if (!reg || reg.phone_verified_at) return;
  reg.phone_verified_at = nowStamp();
  toast.info(`Phone (${reg.phone}) marked verified.`);
  checkPromoteAfterVerification();
};

const resendVerificationPrompt = () => {
  const reg = registration.value;
  if (!reg) return;
  reg.verification_expires_at = `${addDaysIso(7)} 23:59`;
  toast.success(`Verification link & SMS code resent to ${reg.email} and ${reg.phone} (expires ${formatDisplayDate(reg.verification_expires_at.slice(0, 10))}).`);
};

const submitDraftRegistration = () => {
  const reg = registration.value;
  if (!reg || reg.supplier_registration_status_lookup_value_id !== 'draft') return;
  reg.submitted_at = nowStamp();
  if (reg.email_verified_at && reg.phone_verified_at) {
    reg.supplier_registration_status_lookup_value_id = 'pending_review';
    toast.success(`${reg.registration_number} submitted for Officer Review.`);
  } else {
    reg.verification_expires_at = `${addDaysIso(7)} 23:59`;
    reg.supplier_registration_status_lookup_value_id = 'pending_verification';
    toast.success(`${reg.registration_number} submitted. Verification link & code sent to supplier.`);
  }
};

// ─── Approver Decision & Mandatory Document Gate ─────────────────────────────
const resolution = ref('');
const remark = ref('');
const decisionErrors = ref<{ resolution?: string; remark?: string }>({});

const canDecide = computed(() => status.value === 'pending_review');

const pendingMandatoryDocs = computed(() =>
  documents.value.filter(
    (d) => d.is_mandatory && !['compliant', 'waived'].includes(d.review_result_lookup_value_id)
  )
);

const approvalBlockedByDocs = computed(
  () => canDecide.value && pendingMandatoryDocs.value.length > 0
);

const approvalBlockedDocsReason = computed(() => {
  if (!approvalBlockedByDocs.value) return '';
  const names = pendingMandatoryDocs.value
    .map((d) => getDocumentTypeLabel(d.document_type_lookup_value_id))
    .join(', ');
  return `Mark mandatory document(s) Compliant or Waived before approving: ${names}.`;
});

const gatedResolutionOptions = computed(() =>
  resolutionOptions.map((opt) => ({
    ...opt,
    label:
      opt.value === 'approved' && approvalBlockedByDocs.value
        ? `${opt.label} (Verify Docs First)`
        : opt.label,
    disabled: opt.value === 'approved' && approvalBlockedByDocs.value
  }))
);

const isDecisionSubmitDisabled = computed(
  () => approvalBlockedByDocs.value && (!resolution.value || resolution.value === 'approved')
);

const grantedCategoriesCount = computed(
  () => categories.value.filter((c) => c.is_approved === true).length
);

const clearedDocsCount = computed(
  () =>
    documents.value.filter((d) =>
      ['compliant', 'waived'].includes(d.review_result_lookup_value_id)
    ).length
);

const submitDecision = () => {
  const reg = registration.value;
  if (!reg) return;

  const errors: typeof decisionErrors.value = {};
  if (!resolution.value) errors.resolution = 'Resolution is required.';
  if (['returned', 'rejected'].includes(resolution.value) && !remark.value.trim()) {
    errors.remark = 'A remark is required when returning or rejecting.';
  }
  decisionErrors.value = errors;
  if (Object.keys(errors).length > 0) {
    toast.error('Please complete the decision form.');
    return;
  }

  if (resolution.value === 'approved') {
    const blockingDocs = documents.value.filter(
      (d) => d.is_mandatory && !['compliant', 'waived'].includes(d.review_result_lookup_value_id)
    );
    if (blockingDocs.length > 0) {
      const names = blockingDocs.map((d) => getDocumentTypeLabel(d.document_type_lookup_value_id)).join(', ');
      toast.error(
        `Cannot approve: mandatory document(s) must be marked Compliant or Waived first (${names}).`
      );
      return;
    }
  }

  const now = new Date();
  reg.decided_at = `${now.toISOString().split('T')[0]} ${now.toTimeString().slice(0, 5)}`;
  reg.decided_by = 'Marta Tadesse';
  reg.decision_note = remark.value.trim();
  reg.supplier_registration_status_lookup_value_id = resolution.value as SupplierRegistrationStatus;

  if (resolution.value === 'approved') {
    if (!reg.supplier_id) {
      const maxSupplierId = supplierRegistrationsStore.value.reduce(
        (max, r) => (r.supplier_id && r.supplier_id > max ? r.supplier_id : max),
        540
      );
      reg.supplier_id = maxSupplierId + 1;
    }
    if (!reg.party_id) {
      reg.party_id = 9000 + reg.supplier_id;
    }
    supplierRegistrationCategoriesStore.value
      .filter((c) => c.supplier_registration_id === reg.id && c.is_approved === null)
      .forEach((c) => {
        c.is_approved = true;
      });
  }

  toast.success(`${reg.registration_number} ${getStatusLabel(reg.supplier_registration_status_lookup_value_id).toLowerCase()}.`);
  resolution.value = '';
  remark.value = '';
};

// ─── Registration Steps (living stepper via shared ApprovalWorkflowRail) ─────
const stepStates = computed<ApprovalStepState[]>(() => {
  switch (status.value) {
    case 'draft':
      return ['active', 'queued', 'queued', 'queued'];
    case 'pending_verification':
      return ['done', 'active', 'queued', 'queued'];
    case 'pending_review':
      return ['done', 'done', 'active', 'queued'];
    case 'returned':
      return ['done', 'done', 'done', 'active'];
    case 'rejected':
      return ['done', 'done', 'done', 'error'];
    case 'approved':
    case 'inactive':
    default:
      return ['done', 'done', 'done', 'done'];
  }
});

const steps = computed<ApprovalWorkflowStep[]>(() => {
  const reg = registration.value;
  const states = stepStates.value;
  return [
    {
      id: 'submitted',
      title: 'Application Submitted',
      subtitle: reg?.contact_person_name ? `${reg.legal_name} (${reg.contact_person_name})` : 'Applicant submission',
      timestamp: reg?.submitted_at ? formatDisplayDate(reg.submitted_at) : 'Not submitted yet',
      state: states[0]
    },
    {
      id: 'verification',
      title: 'Contact Verification',
      subtitle:
        reg?.email_verified_at && reg?.phone_verified_at
          ? 'Email & phone verified'
          : reg?.email_verified_at
            ? 'Email verified · awaiting phone code'
            : reg?.phone_verified_at
              ? 'Phone verified · awaiting email link'
              : 'Awaiting email link & phone code',
      timestamp:
        reg?.email_verified_at && reg?.phone_verified_at
          ? formatDisplayDate(reg.email_verified_at.slice(0, 10))
          : reg?.verification_expires_at && status.value === 'pending_verification'
            ? `Expires ${formatDisplayDate(reg.verification_expires_at.slice(0, 10))}`
            : undefined,
      state: states[1]
    },
    {
      id: 'review',
      title: 'Officer Review',
      subtitle:
        states[2] === 'active'
          ? 'Awaiting officer decision'
          : reg?.decided_by
            ? `Reviewed by ${reg.decided_by}`
            : 'Review of documents and categories',
      state: states[2]
    },
    {
      id: 'decision',
      title: status.value === 'returned' ? 'Returned for Correction' : 'Final Decision',
      subtitle: reg?.decided_at
        ? `${getStatusLabel(status.value)} by ${reg.decided_by || 'Procurement Officer'}`
        : status.value === 'returned'
          ? 'Awaiting correction'
          : 'Pending',
      timestamp: reg?.decided_at ? formatDisplayDate(reg.decided_at) : undefined,
      remarks: reg?.decision_note || undefined,
      state: states[3]
    }
  ];
});

const railStatusSummary = computed<ApprovalStatusSummary | null>(() => {
  const reg = registration.value;
  if (!reg || canDecide.value) return null;

  if (status.value === 'approved') {
    return {
      variant: 'approved',
      sectionTitle: 'Registration Approved',
      sectionDescription: 'Supplier registration has been approved and promoted to the core supplier directory.',
      sealHeading: 'Approved & Qualified',
      sealMeta: reg.decided_at ? `Decided ${formatDisplayDate(reg.decided_at)}` : undefined,
      signatoryName: reg.decided_by || 'Marta Tadesse',
      signatoryRole: 'Procurement Approver',
      quote: reg.decision_note || undefined
    };
  }
  if (status.value === 'rejected') {
    return {
      variant: 'rejected',
      sectionTitle: 'Registration Rejected',
      sectionDescription: 'This supplier registration application was declined during officer review.',
      sealHeading: 'Application Declined',
      sealMeta: reg.decided_at ? `Decided ${formatDisplayDate(reg.decided_at)}` : undefined,
      signatoryName: reg.decided_by || 'Marta Tadesse',
      signatoryRole: 'Procurement Approver',
      quote: reg.decision_note || undefined
    };
  }
  if (status.value === 'returned') {
    return {
      variant: 'returned',
      sectionTitle: 'Returned for Correction',
      sectionDescription: 'Returned to the officer or applicant for clarification. Resubmit to continue review.',
      sealHeading: 'Correction Requested',
      sealMeta: reg.decided_at ? `Returned ${formatDisplayDate(reg.decided_at)}` : undefined,
      signatoryName: reg.decided_by || 'Marta Tadesse',
      signatoryRole: 'Procurement Approver',
      quote: reg.decision_note || undefined
    };
  }
  return {
    variant: 'waiting',
    sectionTitle: 'Approver Decision',
    sectionDescription:
      status.value === 'pending_verification'
        ? 'A decision can be made once the supplier confirms the email link and phone code.'
        : status.value === 'draft'
          ? 'Submit the registration to start contact verification and officer review.'
          : 'This registration has already been finalized.',
    sealHeading:
      status.value === 'pending_verification'
        ? 'Awaiting Contact Verification'
        : status.value === 'draft'
          ? 'Draft Registration'
          : getStatusLabel(status.value)
  };
});

const maskedBank = computed(() => {
  const bank = registration.value?.bank_details;
  if (!bank) return 'No bank details provided';
  return `${bank.bank_name}, ${bank.branch} — ${maskAccountNumber(bank.account_number)}`;
});
</script>

<template>
  <div class="registration-detail-page">
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template v-if="registration" #badge>
          <BaseBadge size="sm" :color="getStatusBadgeColor(status)">
            {{ getStatusLabel(status) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>
      <div v-if="registration && status === 'draft'" class="top-bar-actions">
        <AppButton variant="primary" size="sm" @click="submitDraftRegistration">
          <template #icon-left><Send :size="14" /></template>
          Submit Registration
        </AppButton>
      </div>
    </div>

    <div v-if="!registration" class="detail-card empty-detail-card">
      <p class="empty-title">Supplier registration not found</p>
      <p class="empty-sub">The requested registration does not exist in the current store.</p>
    </div>

    <div v-else class="detail-layout" :class="{ 'rail-collapsed': isRailCollapsed }">
      <!-- ═════════ LEFT DOSSIER ═════════ -->
      <div class="dossier-column">
        <!-- Card 1: Compact Hero Identity Card (Approval Dossier — 48px avatar) -->
        <div class="detail-card hero-card">
          <div class="hero-top-row">
            <div class="hero-left">
              <BaseAvatar
                :src="registration.logo_url"
                :name="registration.legal_name"
                size="lg"
                status="company"
                bordered
                :placeholder="!registration.logo_url"
              />
              <div class="hero-identity">
                <h2 class="hero-title">{{ registration.legal_name }}</h2>
                <span class="hero-meta">
                  {{ registration.registration_number }} · TIN {{ registration.tin }}
                  · {{ getBusinessTypeLabel(registration.business_type_lookup_value_id) }}
                  · {{ getOriginLabel(registration.origin_lookup_value_id) }}
                </span>
              </div>
            </div>
            <div class="hero-right">
              <div class="hero-meta-grid">
                <div class="meta-pair">
                  <span class="meta-label">Max Order</span>
                  <span class="meta-value">{{ formattedMaxOrderValue }}</span>
                </div>
                <div class="meta-pair">
                  <span class="meta-label">Submitted</span>
                  <span class="meta-value">{{ registration.submitted_at ? formatDisplayDate(registration.submitted_at.slice(0, 10)) : 'Draft' }}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Active Contact Verification Notice (Nested inside Hero Card — never floats on canvas) -->
          <BaseAlert
            v-if="status === 'pending_verification'"
            type="subtle"
            status="warning"
            title="Waiting for Contact Verification"
            :description="`The supplier must confirm both their email link (${registration.email}) and phone OTP code (${registration.phone}) before Officer Review unlocks.${registration.verification_expires_at ? ` Expires ${formatDisplayDate(registration.verification_expires_at.slice(0, 10))}.` : ''}`"
          >
            <template #actions>
              <div class="verify-action-row">
                <AppButton
                  v-if="!registration.email_verified_at"
                  variant="secondary-gray"
                  size="sm"
                  @click="confirmEmailVerification"
                >
                  <template #icon-left><MailCheck :size="14" /></template>
                  Mark Email Verified
                </AppButton>
                <BaseBadge v-else size="sm" color="success">
                  <template #icon-left><Check :size="12" /></template>
                  Email verified
                </BaseBadge>

                <AppButton
                  v-if="!registration.phone_verified_at"
                  variant="secondary-gray"
                  size="sm"
                  @click="confirmPhoneVerification"
                >
                  <template #icon-left><PhoneCall :size="14" /></template>
                  Mark Phone Verified
                </AppButton>
                <BaseBadge v-else size="sm" color="success">
                  <template #icon-left><Check :size="12" /></template>
                  Phone verified
                </BaseBadge>

                <AppButton
                  variant="secondary-gray"
                  size="sm"
                  @click="resendVerificationPrompt"
                >
                  <template #icon-left><RefreshCw :size="14" /></template>
                  Resend Verification
                </AppButton>
              </div>
            </template>
          </BaseAlert>
        </div>

        <!-- Card 2 (TOP — Approver Blocker #1): Compliance Documents -->
        <div class="detail-card table-card">
          <div class="card-heading table-heading table-heading-row">
            <div class="heading-text-stack">
              <div class="heading-title-line">
                <h3 class="card-title">Compliance Documents ({{ clearedDocsCount }}/{{ documents.length }} cleared)</h3>
                <BaseBadge
                  v-if="canDecide && pendingMandatoryDocs.length > 0"
                  size="sm"
                  color="warning"
                >
                  {{ pendingMandatoryDocs.length }} blocking approval
                </BaseBadge>
                <BaseBadge
                  v-else-if="canDecide && documents.length > 0"
                  size="sm"
                  color="success"
                >
                  Ready for approval
                </BaseBadge>
              </div>
              <p class="card-subtitle">
                Mandatory documents must be marked Compliant or Waived before final approval.
              </p>
            </div>
          </div>
          <div class="table-scroll-wrap">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-seq">No.</th>
                  <th>Document</th>
                  <th>Reference</th>
                  <th>Expires</th>
                  <th>Review</th>
                  <th v-if="canDecide" class="th-actions th-actions-inline">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="documents.length === 0">
                  <td :colspan="canDecide ? 6 : 5" class="empty-lines-cell">No compliance documents submitted.</td>
                </tr>
                <tr v-for="(doc, index) in documents" :key="doc.id" class="erp-row">
                  <td class="td-seq">{{ index + 1 }}</td>
                  <td>
                    <div class="doc-name-cell">
                      <span class="cell-primary">{{ getDocumentTypeLabel(doc.document_type_lookup_value_id) }}</span>
                      <span class="doc-req-hint">{{ doc.is_mandatory ? '· Mandatory' : '· Optional' }}</span>
                    </div>
                  </td>
                  <td><span class="cell-muted">{{ doc.reference_number || '—' }}</span></td>
                  <td><span class="cell-muted">{{ doc.expires_at ? formatDisplayDate(doc.expires_at) : '—' }}</span></td>
                  <td>
                    <BaseBadge size="sm" :color="getDocumentReviewColor(doc.review_result_lookup_value_id)">
                      {{ getDocumentReviewLabel(doc.review_result_lookup_value_id) }}
                    </BaseBadge>
                  </td>
                  <td v-if="canDecide" class="td-actions td-actions-inline">
                    <div class="inline-row-actions">
                      <AppButton
                        v-if="doc.review_result_lookup_value_id !== 'compliant'"
                        variant="secondary-gray"
                        size="xs"
                        @click="setDocumentReview(doc, 'compliant')"
                      >
                        <template #icon-left><Check :size="13" /></template>
                        Mark Compliant
                      </AppButton>
                      <AppButton
                        v-if="!['compliant', 'waived'].includes(doc.review_result_lookup_value_id)"
                        variant="secondary-gray"
                        size="xs"
                        @click="setDocumentReview(doc, 'waived')"
                      >
                        <template #icon-left><ShieldCheck :size="13" /></template>
                        Waive
                      </AppButton>
                      <BaseDropdownMenu :items="getDocumentActionItems(doc)" minWidth="195px">
                        <template #trigger="{ toggle }">
                          <button type="button" class="btn-action-dots" title="More document actions" @click.stop="toggle">
                            <MoreVertical :size="16" />
                          </button>
                        </template>
                      </BaseDropdownMenu>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Card 3 (Approver Priority #2): Requested Procurement Categories -->
        <div class="detail-card table-card">
          <div class="card-heading table-heading">
            <h3 class="card-title">Requested Categories ({{ categories.length }})</h3>
            <p class="card-subtitle">
              {{
                canDecide
                  ? `Grant or decline each procurement category (${grantedCategoriesCount}/${categories.length} granted). Unreviewed categories auto-grant on approval.`
                  : 'Procurement categories requested for qualification.'
              }}
            </p>
          </div>
          <div class="table-scroll-wrap">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-seq">No.</th>
                  <th>Procurement Category</th>
                  <th>Decision</th>
                  <th v-if="canDecide" class="th-actions th-actions-inline">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="categories.length === 0">
                  <td :colspan="canDecide ? 4 : 3" class="empty-lines-cell">No categories requested.</td>
                </tr>
                <tr v-for="(cat, index) in categories" :key="cat.id" class="erp-row">
                  <td class="td-seq">{{ index + 1 }}</td>
                  <td><span class="cell-primary">{{ getCategoryLabel(cat.procurement_category_id) }}</span></td>
                  <td>
                    <BaseBadge size="sm" :color="getCategoryDecisionColor(cat.is_approved)">
                      {{ getCategoryDecisionLabel(cat.is_approved) }}
                    </BaseBadge>
                  </td>
                  <td v-if="canDecide" class="td-actions td-actions-inline">
                    <div class="inline-row-actions">
                      <AppButton
                        v-if="cat.is_approved !== true"
                        variant="secondary-gray"
                        size="xs"
                        @click="grantCategory(cat)"
                      >
                        <template #icon-left><Check :size="13" /></template>
                        Grant Category
                      </AppButton>
                      <BaseDropdownMenu :items="getCategoryActionItems(cat)" minWidth="180px">
                        <template #trigger="{ toggle }">
                          <button type="button" class="btn-action-dots" title="More category actions" @click.stop="toggle">
                            <MoreVertical :size="16" />
                          </button>
                        </template>
                      </BaseDropdownMenu>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Secondary Collapsible Sections (Collapsed by default, title only) -->
        <BaseCollapsible
          v-model="isBusinessIdentityOpen"
          title="Business Identity & Tax Details"
          surface="card"
          radius="lg"
        >
          <div class="detail-grid-3">
            <div class="detail-field">
              <span class="detail-label">TIN</span>
              <span class="detail-value">{{ registration.tin }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">VAT Registration</span>
              <span class="detail-value">{{ registration.vat_registration_number || 'Not VAT-registered' }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Business License</span>
              <span class="detail-value">{{ registration.business_license_number || '—' }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Entity Applied To</span>
              <span class="detail-value">{{ getEntityLabel(registration.entity_id) }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Fiscal Year</span>
              <span class="detail-value">{{ getFiscalYearLabel(registration.fiscal_year_id) }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Core Party / Supplier</span>
              <span class="detail-value">
                {{
                  registration.supplier_id
                    ? `Supplier #${registration.supplier_id}${registration.party_id ? ` · Party #${registration.party_id}` : ''}`
                    : registration.party_id
                      ? `Party #${registration.party_id} (Supplier pending)`
                      : 'Created on approval'
                }}
              </span>
            </div>
            <div v-if="registration.trade_name" class="detail-field">
              <span class="detail-label">Trade Name</span>
              <span class="detail-value">{{ registration.trade_name }}</span>
            </div>
            <div v-if="registration.decided_by" class="detail-field">
              <span class="detail-label">Decided By</span>
              <span class="detail-value">{{ registration.decided_by }}</span>
            </div>
          </div>
        </BaseCollapsible>

        <BaseCollapsible
          v-model="isContactBankOpen"
          title="Contact, Address & Bank Details"
          surface="card"
          radius="lg"
        >
          <div class="detail-grid-3">
            <div class="detail-field">
              <span class="detail-label">Contact Person</span>
              <span class="detail-value">{{ registration.contact_person_name }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Email</span>
              <span class="detail-value">{{ registration.email }}</span>
              <BaseBadge size="sm" :color="registration.email_verified_at ? 'success' : 'warning'">
                {{ registration.email_verified_at ? `Verified ${formatDisplayDate(registration.email_verified_at.slice(0, 10))}` : 'Not verified' }}
              </BaseBadge>
            </div>
            <div class="detail-field">
              <span class="detail-label">Phone</span>
              <span class="detail-value">{{ registration.phone }}</span>
              <BaseBadge size="sm" :color="registration.phone_verified_at ? 'success' : 'warning'">
                {{ registration.phone_verified_at ? `Verified ${formatDisplayDate(registration.phone_verified_at.slice(0, 10))}` : 'Not verified' }}
              </BaseBadge>
            </div>
            <div class="detail-field detail-field-span">
              <span class="detail-label">Head Office Address</span>
              <span class="detail-value">{{ registration.address }}</span>
            </div>
            <div class="detail-field detail-field-span">
              <span class="detail-label">Bank Details</span>
              <span class="detail-value">{{ maskedBank }}</span>
            </div>
          </div>
        </BaseCollapsible>

        <BaseCollapsible
          v-model="isQualificationTermsOpen"
          title="Qualification Terms"
          surface="card"
          radius="lg"
        >
          <div class="detail-grid-3">
            <div class="detail-field">
              <span class="detail-label">Qualified From</span>
              <span class="detail-value">{{ formatDisplayDate(registration.qualified_from) }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Qualified To</span>
              <span class="detail-value">{{ formatDisplayDate(registration.qualified_to) }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Maximum Order Value</span>
              <span class="detail-value">{{ formattedMaxOrderValue }}</span>
            </div>
          </div>
        </BaseCollapsible>

        <BaseCollapsible
          v-model="isPortalContactsOpen"
          :title="`Portal Contacts (${portalUsers.length})`"
          surface="card"
          radius="lg"
          :flush="true"
        >
          <div class="table-scroll-wrap">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-seq">No.</th>
                  <th>Contact Name</th>
                  <th>Portal Email</th>
                  <th>Designation</th>
                  <th>Role</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="portalUsers.length === 0">
                  <td colspan="5" class="empty-lines-cell">No portal contacts listed.</td>
                </tr>
                <tr v-for="(user, index) in portalUsers" :key="user.id" class="erp-row">
                  <td class="td-seq">{{ index + 1 }}</td>
                  <td><span class="cell-primary">{{ user.full_name }}</span></td>
                  <td><span class="cell-muted">{{ user.email }}</span></td>
                  <td><span class="cell-muted">{{ user.designation || '—' }}</span></td>
                  <td>
                    <BaseBadge size="sm" :color="user.is_primary_contact ? 'primary' : 'blue'">
                      {{ user.is_primary_contact ? 'Primary' : 'Secondary' }}
                    </BaseBadge>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </BaseCollapsible>

        <BaseCollapsible
          v-if="registration.decision_note"
          v-model="isDecisionNoteOpen"
          title="Decision Note"
          surface="card"
          radius="lg"
        >
          <p class="detail-description">{{ registration.decision_note }}</p>
        </BaseCollapsible>
      </div>

      <!-- ═════════ RIGHT APPROVAL RAIL (Shared QMT ApprovalWorkflowRail) ═════════ -->
      <ApprovalWorkflowRail
        v-model:collapsed="isRailCollapsed"
        v-model:resolution="resolution"
        v-model:remark="remark"
        :canDecide="canDecide"
        decisionTitle="Approver Decision"
        decisionDescription="Grant/decline requested categories and verify mandatory documents before submitting."
        :resolutionOptions="gatedResolutionOptions"
        resolutionPlaceholder="Select Resolution"
        :resolutionError="decisionErrors.resolution"
        remarkPlaceholder="Enter your decision reason..."
        :remarkError="decisionErrors.remark"
        :submitDisabled="isDecisionSubmitDisabled"
        :submitDisabledReason="approvalBlockedDocsReason"
        :statusSummary="railStatusSummary"
        stepsTitle="Registration Steps"
        stepsSubtitle="Verification and review progress."
        :steps="steps"
        @submit="submitDecision"
      >
        <template v-if="approvalBlockedByDocs" #decision-extra>
          <BaseAlert
            type="subtle"
            status="warning"
            title="Clear Mandatory Documents First"
            :description="approvalBlockedDocsReason"
          />
        </template>
      </ApprovalWorkflowRail>
    </div>
  </div>
</template>

<style scoped>
.registration-detail-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.detail-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: transparent;
  padding: 0;
  flex-wrap: wrap;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.hero-top-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  width: 100%;
  flex-wrap: wrap;
}

.detail-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  gap: 24px;
  align-items: start;
}

.detail-layout.rail-collapsed {
  grid-template-columns: minmax(0, 1fr) 68px;
}

.dossier-column {
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
}

.detail-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
  overflow: hidden;
}

.empty-detail-card {
  padding: 48px 24px;
  text-align: center;
}

.empty-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.empty-sub {
  margin: 6px 0 0;
  font-size: var(--qmt-font-size-sm, 14px);
  color: var(--alias-color-text-tertiary, #737373);
}

/* Compact Hero (Approval Dossier) */
.hero-card {
  padding: 14px 20px;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 14px;
}

.hero-left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.hero-identity {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.hero-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  line-height: 1.3;
  color: var(--alias-color-text-secondary, #404040);
}

.hero-code,
.hero-meta {
  font-size: var(--qmt-font-size-xs, 12px);
  color: var(--alias-color-text-tertiary, #737373);
}

.hero-right {
  display: flex;
  align-items: center;
  gap: 16px;
}

.hero-meta-grid {
  display: flex;
  gap: 20px;
}

.verify-action-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.verified-inline {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: var(--qmt-font-size-xs, 12px);
  font-weight: 500;
  color: var(--alias-color-text-success, #009966);
}

.table-scroll-wrap {
  width: 100%;
  overflow-x: auto;
}

.doc-name-cell {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}

.doc-req-hint {
  font-size: 12px;
  color: var(--alias-color-text-tertiary, #737373);
}

.meta-pair {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.meta-label {
  font-size: 12px;
  color: var(--alias-color-text-tertiary, #737373);
}

.meta-value {
  font-size: var(--qmt-font-size-sm, 14px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

/* Blueprint cards */
.blueprint-card {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.card-heading {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.card-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.card-subtitle {
  margin: 0;
  font-size: 14px;
  color: var(--alias-color-text-tertiary, #737373);
}

.detail-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px 24px;
}

.detail-field {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}

.detail-field-span {
  grid-column: span 3;
}

.detail-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.detail-value {
  font-size: 14px;
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

/* Categories table */
.table-card {
  display: flex;
  flex-direction: column;
}

.table-heading {
  padding: 18px 24px 12px;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table thead th {
  height: 44px;
  padding: 0 16px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: 12px;
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
  text-align: left;
}

.erp-table thead th.th-seq {
  padding-left: 24px;
  width: 72px;
}

.erp-row {
  height: 64px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.erp-row:last-child {
  border-bottom: none;
}

.erp-table tbody td {
  padding: 12px 16px;
  vertical-align: middle;
}

.erp-table tbody td.td-seq {
  padding-left: 24px;
  font-size: var(--qmt-font-size-sm, 14px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-primary {
  font-size: var(--qmt-font-size-sm, 14px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-muted {
  font-size: var(--qmt-font-size-sm, 14px);
  color: var(--alias-color-text-secondary, #404040);
}

.erp-table thead th.th-actions {
  text-align: center;
  padding-right: 24px;
  width: 80px;
}

.erp-table thead th.th-actions.th-actions-inline {
  text-align: right;
  width: 1%;
  white-space: nowrap;
}

.erp-table tbody td.td-actions {
  text-align: center;
  padding-right: 24px;
}

.erp-table tbody td.td-actions.td-actions-inline {
  text-align: right;
  white-space: nowrap;
}

.inline-row-actions {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
}

.heading-text-stack {
  display: flex;
  flex-direction: column;
  gap: 4px;
  background: transparent;
}

.heading-title-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  background: transparent;
}

.btn-action-dots {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  outline: none !important;
  box-shadow: none !important;
  -webkit-tap-highlight-color: transparent !important;
}

.btn-action-dots:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

.empty-lines-cell {
  padding: 36px 24px !important;
  text-align: center;
  color: var(--alias-color-text-tertiary, #737373);
  font-size: var(--qmt-font-size-sm, 14px);
}

/* Accordion (Decision Note) */
.accordion-card {
  overflow: hidden;
}

.card-accordion-header {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 4px;
  padding: 16px 24px;
  font-size: 14px;
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  user-select: none;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.card-accordion-header.is-collapsed {
  border-bottom: none;
}

.card-accordion-header:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.header-chevron {
  color: var(--alias-color-text-tertiary, #737373);
  flex-shrink: 0;
}

.card-accordion-body {
  padding: 20px 24px 24px;
}

.detail-description {
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
  color: var(--alias-color-text-secondary, #404040);
}

@media (max-width: 1100px) {
  .detail-layout,
  .detail-layout.rail-collapsed {
    grid-template-columns: minmax(0, 1fr);
  }

  .detail-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .detail-field-span {
    grid-column: span 2;
  }
}
</style>

