<!--
  ══════════════════════════════════════════════════════════════════════════════
  HALETA ERP DETAIL PAGE — ARCHETYPE 1: TWO-STAGE SUPPLIER ONBOARDING WORKFLOW
  (procurement-v4.sql #3 — Relational Dependency Order):
    Stage 1 (SREG — SupplierRegistration):
      Review core supplier profile at the top -> Approve Supplier in the right
      rail -> creates core Party + Supplier and auto-collapses Supplier Profile.
    Stage 2 (Post-Approval — Qualification, Categories & Portal Users):
      Top rail displays the Supplier Approved card (who approved Stage 1) and
      a dynamic Onboarding Progress timeline whose cards appear in the exact
      order the user approves Qualification, Categories, and Portal Users (no
      mandatory pending steps). Each tab approves directly via its top action
      button, with per-row actions kept cleanly inside the 3-dot kebab menu.
  ══════════════════════════════════════════════════════════════════════════════
-->
<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Check, X, MoreVertical, RotateCcw, RefreshCw, ShieldCheck,
  MailCheck, PhoneCall, Send, Eye, EyeOff, ExternalLink, Star
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import ApprovalWorkflowRail, {
  type ApprovalWorkflowStep,
  type ApprovalStepState,
  type ApprovalStatusSummary
} from '../../components/common/workflow/ApprovalWorkflowRail.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTooltip from '../../components/common/ui/BaseTooltip.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import MoneyValue from '../../components/common/ui/MoneyValue.vue';
import UnderlineTabs, { type UnderlineTabItem } from '../../components/common/navigation/UnderlineTabs.vue';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate, formatDisplayDateRange } from '../../utils/dateFormat';
import {
  formatCoreUserCode
} from '../../utils/coreUsersData';
import {
  supplierRegistrationsStore,
  type SupplierRegistrationStatus,
  type QualificationStatus,
  type Stage2ApprovalDomain,
  type SupplierRegistrationCategoryRecord,
  type SupplierRegistrationDocumentRecord,
  type SupplierRegistrationPortalUserRecord,
  type DocumentReviewResult,
  currencyOptions,
  resolutionOptions,
  stage2ResolutionOptions,
  getRegistrationCategories,
  getRegistrationDocuments,
  getRegistrationPortalUsers,
  getDocumentTypeLabel,
  getDocumentReviewLabel,
  getDocumentReviewColor,
  getStatusLabel,
  getStatusBadgeColor,
  getPortalUserDecisionLabel,
  getPortalUserDecisionColor,
  getEffectiveOnboardingStatus,
  getBusinessTypeLabel,
  getOriginLabel,
  getEntityLabel,
  getFiscalYearLabel,
  getCategoryLabel,
  getCategoryDecisionLabel,
  getCategoryDecisionColor,
  generateQualificationNumber,
  syncQualifiedSupplierToHub,
  maskAccountNumber
} from './supplierRegistrationData';
import {
  supplierKpiGroupsStore,
  getKpiGroupById,
  setSupplierKpiGroup
} from './supplierPerformanceData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const registrationId = computed(() => Number(route.params.id));
const registration = computed(() =>
  supplierRegistrationsStore.value.find((r) => r.id === registrationId.value)
);
const categories = computed(() => getRegistrationCategories(registrationId.value));
const documents = computed(() => getRegistrationDocuments(registrationId.value));
const portalUsers = computed(() => getRegistrationPortalUsers(registrationId.value));

// ─── Stage 1 & Independent Stage 2 Approval States ───────────────────────────
const stage1Status = computed<SupplierRegistrationStatus>(
  () => registration.value?.supplier_registration_status_lookup_value_id ?? 'draft'
);

const isStage1Approved = computed(() => stage1Status.value === 'approved');
const canDecideStage1 = computed(() => stage1Status.value === 'pending_review');

const qualStatus = computed<QualificationStatus>(
  () => registration.value?.qualification_status_lookup_value_id ?? 'draft'
);

const isQualificationApproved = computed(
  () => isStage1Approved.value && qualStatus.value === 'approved'
);

const canDecideStage2 = computed(
  () => isStage1Approved.value && ['submitted', 'under_review'].includes(qualStatus.value)
);

const canDecideRail = computed(() => canDecideStage1.value || canDecideStage2.value);

const isCategoriesApproved = computed(
  () => isStage1Approved.value && Boolean(registration.value?.categories_approved_at)
);

const isPortalUsersApproved = computed(
  () => isStage1Approved.value && Boolean(registration.value?.portal_users_approved_at)
);

const breadcrumbStatus = computed(() =>
  registration.value
    ? getEffectiveOnboardingStatus(registration.value)
    : { label: 'Draft', color: 'primary' as const }
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Supplier Registrations', to: '/procurement/supplier-registrations' },
  { label: registration.value ? registration.value.registration_number : 'Registration Detail' }
]);

// ─── Collapsible, Tab & Inline Edit UI State ─────────────────────────────────
const isRailCollapsed = ref(false);
const isStage1Open = ref(!isStage1Approved.value);
const isStage2PreviewOpen = ref(false);
const showFullBankAccount = ref(false);

type Stage2TabId = 'qualification' | 'categories' | 'portal_users';
const activeStage2Tab = ref<Stage2TabId>('qualification');

// Inline Edit state for Qualification Profile
const isEditingQualProfile = ref(false);
const qualDraft = ref({
  qualified_from: '',
  qualified_to: '',
  maximum_order_value: '' as string | number,
  currency_id: 'ETB',
  supplier_kpi_group_id: '',
  qualification_review_note: ''
});

const kpiGroupOptions = computed(() => [
  { value: '', label: 'Entity Default (Auto)' },
  ...supplierKpiGroupsStore.value
    .filter((g) => g.state === 'active')
    .map((g) => ({
      value: String(g.id),
      label: `${g.name} (${g.code})${g.is_default ? ' — Default' : ''}`
    }))
]);

const resolvedQualKpiGroupLabel = computed(() => {
  const reg = registration.value;
  if (!reg?.supplier_kpi_group_id) return 'Entity Default (Auto)';
  const grp = getKpiGroupById(reg.supplier_kpi_group_id);
  return grp ? `${grp.name} (${grp.code})` : `KPI Group #${reg.supplier_kpi_group_id}`;
});

const startEditingQualProfile = () => {
  const reg = registration.value;
  if (!reg) return;
  qualDraft.value = {
    qualified_from: reg.qualified_from || '',
    qualified_to: reg.qualified_to || '',
    maximum_order_value: reg.maximum_order_value ?? '',
    currency_id: reg.currency_id || 'ETB',
    supplier_kpi_group_id: reg.supplier_kpi_group_id ? String(reg.supplier_kpi_group_id) : '',
    qualification_review_note: reg.qualification_review_note || ''
  };
  isEditingQualProfile.value = true;
};

const cancelEditingQualProfile = () => {
  isEditingQualProfile.value = false;
};

const saveQualProfile = () => {
  const reg = registration.value;
  if (!reg) return;
  reg.qualified_from = qualDraft.value.qualified_from;
  reg.qualified_to = qualDraft.value.qualified_to;
  const rawMax = String(qualDraft.value.maximum_order_value ?? '').trim();
  const parsedMax = rawMax === '' ? null : Number(rawMax);
  reg.maximum_order_value =
    parsedMax !== null && Number.isFinite(parsedMax) && parsedMax >= 0 ? parsedMax : null;
  reg.currency_id = qualDraft.value.currency_id || 'ETB';
  reg.supplier_kpi_group_id = qualDraft.value.supplier_kpi_group_id
    ? Number(qualDraft.value.supplier_kpi_group_id)
    : null;
  reg.qualification_review_note = qualDraft.value.qualification_review_note.trim();
  if (reg.supplier_id) {
    setSupplierKpiGroup(`SUP-${reg.supplier_id}`, reg.supplier_kpi_group_id);
  }
  isEditingQualProfile.value = false;
  toast.success('Qualification profile updated.');
};

// Reset local state when navigating between registration records
watch(registrationId, () => {
  isStage1Open.value = !isStage1Approved.value;
  isStage2PreviewOpen.value = false;
  isEditingQualProfile.value = false;
  activeStage2Tab.value = 'qualification';
  showFullBankAccount.value = false;
  resolution.value = '';
  remark.value = '';
  decisionErrors.value = {};
});

// Auto-collapse Stage 1 Supplier Profile the moment Stage 1 approves
watch(isStage1Approved, (approved, prevApproved) => {
  if (approved && !prevApproved) {
    isStage1Open.value = false;
    isEditingQualProfile.value = false;
    activeStage2Tab.value = 'qualification';
  }
});

// ─── Stage 2 Counts & Tabs ───────────────────────────────────────────────────
const pendingMandatoryDocs = computed(() =>
  documents.value.filter(
    (d) => d.is_mandatory && !['compliant', 'waived'].includes(d.review_result_lookup_value_id)
  )
);

const clearedDocsCount = computed(
  () =>
    documents.value.filter((d) =>
      ['compliant', 'waived'].includes(d.review_result_lookup_value_id)
    ).length
);

const pendingDocsCount = computed(
  () => documents.value.filter((d) => d.review_result_lookup_value_id === 'pending').length
);

const grantedCategoriesCount = computed(
  () => categories.value.filter((c) => c.is_approved === true).length
);

const pendingCategoriesCount = computed(
  () => categories.value.filter((c) => c.is_approved === null).length
);

const preferredCategoriesCount = computed(
  () => categories.value.filter((c) => c.is_approved === true && c.is_preferred).length
);

const approvedPortalUsersCount = computed(
  () => portalUsers.value.filter((u) => u.is_approved === true).length
);

const pendingPortalUsersCount = computed(
  () => portalUsers.value.filter((u) => u.is_approved === null || u.is_approved === undefined).length
);

const stage2Tabs = computed<UnderlineTabItem<Stage2TabId>[]>(() => [
  {
    id: 'qualification',
    label: 'Qualification',
    count: documents.value.length,
    countColor: isQualificationApproved.value
      ? 'primary'
      : pendingMandatoryDocs.value.length > 0
        ? 'warning'
        : undefined
  },
  {
    id: 'categories',
    label: 'Categories',
    count: categories.value.length,
    countColor: isCategoriesApproved.value ? 'primary' : undefined
  },
  {
    id: 'portal_users',
    label: 'Portal Users',
    count: portalUsers.value.length,
    countColor: isPortalUsersApproved.value ? 'primary' : undefined
  }
]);

// ─── Date & Timestamp Helpers ────────────────────────────────────────────────
const nowStamp = () => {
  const now = new Date();
  return `${now.toISOString().split('T')[0]} ${now.toTimeString().slice(0, 5)}`;
};

const todayIso = () => new Date().toISOString().split('T')[0];

const addDaysIso = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
};

const recordStage2ApprovalOrder = (domain: Stage2ApprovalDomain) => {
  const reg = registration.value;
  if (!reg) return;
  if (!reg.stage2_approval_order) {
    reg.stage2_approval_order = [];
  }
  if (!reg.stage2_approval_order.includes(domain)) {
    reg.stage2_approval_order.push(domain);
  }
};

// ─── Stage 1 Contact Verification & Draft Lifecycle Actions ──────────────────
const checkPromoteAfterVerification = () => {
  const reg = registration.value;
  if (!reg || reg.supplier_registration_status_lookup_value_id !== 'pending_verification') return;
  if (reg.email_verified_at && reg.phone_verified_at) {
    reg.supplier_registration_status_lookup_value_id = 'pending_review';
    toast.success(`${reg.registration_number} verified — ready for Supplier Approval.`);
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
  toast.success(
    `Verification link & code resent to ${reg.email} and ${reg.phone} (expires ${formatDisplayDate(reg.verification_expires_at.slice(0, 10))}).`
  );
};

const submitDraftRegistration = () => {
  const reg = registration.value;
  if (!reg || reg.supplier_registration_status_lookup_value_id !== 'draft') return;
  reg.submitted_at = nowStamp();
  if (reg.email_verified_at && reg.phone_verified_at) {
    reg.supplier_registration_status_lookup_value_id = 'pending_review';
    toast.success(`${reg.registration_number} submitted for Supplier Approval.`);
  } else {
    reg.verification_expires_at = `${addDaysIso(7)} 23:59`;
    reg.supplier_registration_status_lookup_value_id = 'pending_verification';
    toast.success(`${reg.registration_number} submitted. Verification sent to supplier.`);
  }
};

const resubmitReturnedRegistration = () => {
  const reg = registration.value;
  if (!reg || reg.supplier_registration_status_lookup_value_id !== 'returned') return;
  reg.supplier_registration_status_lookup_value_id = 'pending_review';
  reg.submitted_at = nowStamp();
  isStage1Open.value = true;
  toast.success(`${reg.registration_number} resubmitted for Supplier Approval.`);
};

// ─── Stage 2 Per-Row 3-Dot Actions & Top-Level Bulk / Direct Approvals ───────
const setDocumentReview = (doc: SupplierRegistrationDocumentRecord, result: DocumentReviewResult) => {
  doc.review_result_lookup_value_id = result;
  doc.verified_by = 'Marta Tadesse';
  doc.verified_at = nowStamp();
  toast.success(
    `${getDocumentTypeLabel(doc.document_type_lookup_value_id)} marked ${getDocumentReviewLabel(result)}.`
  );
};

const markAllPendingDocsCompliant = () => {
  const pending = documents.value.filter((d) => d.review_result_lookup_value_id === 'pending');
  if (pending.length === 0) return;
  const stamp = nowStamp();
  pending.forEach((doc) => {
    doc.review_result_lookup_value_id = 'compliant';
    doc.verified_by = 'Marta Tadesse';
    doc.verified_at = stamp;
  });
  toast.success(`${pending.length} pending document(s) marked Compliant.`);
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
  cat.approved_at = todayIso();
  toast.success(`${getCategoryLabel(cat.procurement_category_id)} granted.`);
};

const declineCategory = (cat: SupplierRegistrationCategoryRecord) => {
  cat.is_approved = false;
  cat.is_preferred = false;
  cat.approved_at = null;
  toast.info(`${getCategoryLabel(cat.procurement_category_id)} declined.`);
};

const grantAllPendingCategories = () => {
  const pending = categories.value.filter((c) => c.is_approved === null);
  if (pending.length === 0) return;
  const today = todayIso();
  pending.forEach((c) => {
    c.is_approved = true;
    c.approved_at = today;
  });
  toast.success(`${pending.length} pending category(s) granted.`);
};

const toggleCategoryPreferred = (cat: SupplierRegistrationCategoryRecord, checked: boolean) => {
  if (cat.is_approved !== true) return;
  cat.is_preferred = checked;
  toast.info(
    `${getCategoryLabel(cat.procurement_category_id)} ${checked ? 'marked preferred' : 'removed from preferred'}.`
  );
};

const getCategoryActionItems = (cat: SupplierRegistrationCategoryRecord): DropdownMenuItem[] => [
  {
    key: 'grant',
    label: 'Grant',
    icon: Check,
    disabled: cat.is_approved === true,
    onClick: () => grantCategory(cat)
  },
  {
    key: 'preferred',
    label: cat.is_preferred ? 'Remove Preferred' : 'Mark Preferred',
    icon: Star,
    disabled: cat.is_approved !== true,
    onClick: () => toggleCategoryPreferred(cat, !cat.is_preferred)
  },
  { key: 'div', divider: true },
  {
    key: 'decline',
    label: 'Decline',
    icon: X,
    destructive: true,
    disabled: cat.is_approved === false,
    onClick: () => declineCategory(cat)
  }
];

const approvePortalUser = (user: SupplierRegistrationPortalUserRecord) => {
  user.is_approved = true;
  user.decided_by = 'Marta Tadesse';
  user.decided_at = nowStamp();
  toast.success(`${user.full_name} approved for portal access.`);
};

const declinePortalUser = (user: SupplierRegistrationPortalUserRecord) => {
  user.is_approved = false;
  user.portal_account_status_lookup_value_id = 'revoked';
  user.decided_by = 'Marta Tadesse';
  user.decided_at = nowStamp();
  toast.info(`${user.full_name} portal access declined.`);
};

const setPrimaryPortalUser = (target: SupplierRegistrationPortalUserRecord) => {
  portalUsers.value.forEach((u) => {
    u.is_primary_contact = u.id === target.id;
  });
  toast.success(`${target.full_name} set as primary contact.`);
};

const approveAllPendingPortalUsers = () => {
  const pending = portalUsers.value.filter(
    (u) => u.is_approved === null || u.is_approved === undefined
  );
  if (pending.length === 0) return;
  const stamp = nowStamp();
  pending.forEach((u) => {
    u.is_approved = true;
    u.decided_by = 'Marta Tadesse';
    u.decided_at = stamp;
  });
  toast.success(`${pending.length} pending portal user(s) approved.`);
};

const getPortalUserActionItems = (user: SupplierRegistrationPortalUserRecord): DropdownMenuItem[] => [
  {
    key: 'approve',
    label: 'Approve',
    icon: Check,
    disabled: user.is_approved === true,
    onClick: () => approvePortalUser(user)
  },
  {
    key: 'primary',
    label: 'Set Primary Contact',
    icon: Star,
    disabled: user.is_primary_contact,
    onClick: () => setPrimaryPortalUser(user)
  },
  { key: 'div', divider: true },
  {
    key: 'decline',
    label: 'Decline',
    icon: X,
    destructive: true,
    disabled: user.is_approved === false,
    onClick: () => declinePortalUser(user)
  }
];

// ─── Direct Stage 2 Domain Approvals (Qualification, Categories, Portal Users) ─
const qualificationApproveBlockedReason = computed(() => {
  if (pendingMandatoryDocs.value.length === 0) return '';
  const names = pendingMandatoryDocs.value
    .map((d) => getDocumentTypeLabel(d.document_type_lookup_value_id))
    .join(', ');
  return `Clear mandatory document(s) first: ${names}.`;
});

const resubmitReturnedQualification = () => {
  const reg = registration.value;
  if (!reg || !isStage1Approved.value || qualStatus.value !== 'returned') return;
  reg.qualification_status_lookup_value_id = 'under_review';
  toast.info(`${reg.qualification_number || reg.registration_number} resubmitted for qualification review.`);
};

const approveCategoriesStage = () => {
  const reg = registration.value;
  if (!reg || !isStage1Approved.value || isCategoriesApproved.value) return;
  if (categories.value.length > 0 && grantedCategoriesCount.value === 0) {
    toast.error('Grant at least one category first.');
    return;
  }
  const today = todayIso();
  categories.value.forEach((c) => {
    if (c.is_approved === true && !c.approved_at) {
      c.approved_at = today;
    }
  });
  reg.categories_approved_by = 'Marta Tadesse';
  reg.categories_approved_at = nowStamp();
  recordStage2ApprovalOrder('categories');
  syncQualifiedSupplierToHub(reg, categories.value, documents.value, portalUsers.value);
  toast.success(`${grantedCategoriesCount.value} category(s) approved.`);
};

const approvePortalUsersStage = () => {
  const reg = registration.value;
  if (!reg || !isStage1Approved.value || isPortalUsersApproved.value) return;
  if (portalUsers.value.length > 0 && approvedPortalUsersCount.value === 0) {
    toast.error('Approve at least one portal user first.');
    return;
  }
  portalUsers.value.forEach((u) => {
    if (u.is_approved === true && u.portal_account_status_lookup_value_id !== 'active') {
      u.portal_account_status_lookup_value_id = 'invited';
    }
  });
  reg.portal_users_approved_by = 'Marta Tadesse';
  reg.portal_users_approved_at = nowStamp();
  recordStage2ApprovalOrder('portal_users');
  syncQualifiedSupplierToHub(reg, categories.value, documents.value, portalUsers.value);
  toast.success(`${approvedPortalUsersCount.value} portal user(s) approved & invited.`);
};

// ─── Stage 1 & Stage 2 Rail Decision Logic ───────────────────────────────────
const resolution = ref('');
const remark = ref('');
const decisionErrors = ref<{ resolution?: string; remark?: string }>({});

const railSubmitLabel = computed(() => {
  if (canDecideStage2.value) {
    if (resolution.value === 'approved') return 'Approve Qualification';
    if (resolution.value === 'returned') return 'Return Qualification';
    if (resolution.value === 'rejected') return 'Reject Qualification';
    return 'Submit Decision';
  }
  if (resolution.value === 'approved') return 'Approve Supplier';
  if (resolution.value === 'returned') return 'Return Registration';
  if (resolution.value === 'rejected') return 'Reject Registration';
  return 'Submit Decision';
});

const submitStage2QualificationDecision = () => {
  const reg = registration.value;
  if (!reg || !canDecideStage2.value) return;

  const errors: typeof decisionErrors.value = {};
  if (!resolution.value) errors.resolution = 'Resolution is required.';
  if (['returned', 'rejected'].includes(resolution.value) && !remark.value.trim()) {
    errors.remark = 'Decision notes are required when returning or rejecting.';
  }
  decisionErrors.value = errors;
  if (Object.keys(errors).length > 0) {
    toast.error('Please complete the decision form.');
    return;
  }

  if (resolution.value === 'approved' && pendingMandatoryDocs.value.length > 0) {
    toast.error(qualificationApproveBlockedReason.value);
    return;
  }

  const today = todayIso();
  reg.qualification_decided_at = nowStamp();
  reg.qualification_decided_by = 'Marta Tadesse';
  reg.qualification_decision_note = remark.value.trim();
  reg.qualification_status_lookup_value_id = resolution.value as QualificationStatus;
  reg.qualification_number =
    reg.qualification_number || generateQualificationNumber(reg.registration_number);

  if (resolution.value === 'approved') {
    if (!reg.qualified_from) reg.qualified_from = today;
    if (!reg.qualified_to) reg.qualified_to = addDaysIso(365);
    isEditingQualProfile.value = false;
    recordStage2ApprovalOrder('qualification');
    syncQualifiedSupplierToHub(reg, categories.value, documents.value, portalUsers.value);
    toast.success(`${reg.qualification_number} approved.`);
  } else {
    toast.success(
      `${reg.qualification_number} ${resolution.value === 'returned' ? 'returned for revision' : 'rejected'}.`
    );
  }

  resolution.value = '';
  remark.value = '';
  decisionErrors.value = {};
};

const handleRailSubmit = () => {
  if (canDecideStage2.value) {
    submitStage2QualificationDecision();
  } else {
    submitStage1Decision();
  }
};

const submitStage1Decision = () => {
  const reg = registration.value;
  if (!reg || !canDecideStage1.value) return;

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

  reg.decided_at = nowStamp();
  reg.decided_by = 'Marta Tadesse';
  reg.decision_note = remark.value.trim();
  reg.supplier_registration_status_lookup_value_id =
    resolution.value as SupplierRegistrationStatus;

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
    reg.qualification_number =
      reg.qualification_number || generateQualificationNumber(reg.registration_number);
    reg.qualification_status_lookup_value_id = 'under_review';
    reg.stage2_approval_order = reg.stage2_approval_order ?? [];
    isStage1Open.value = false;
    activeStage2Tab.value = 'qualification';
    syncQualifiedSupplierToHub(reg, categories.value, documents.value, portalUsers.value);
    toast.success(`${reg.legal_name} approved (Supplier #${reg.supplier_id}).`);
  } else {
    toast.success(
      `${reg.registration_number} ${getStatusLabel(reg.supplier_registration_status_lookup_value_id).toLowerCase()}.`
    );
  }

  resolution.value = '';
  remark.value = '';
  decisionErrors.value = {};
};

// ─── Dynamic Event-Ordered Onboarding Progress Stepper ───────────────────────
const steps = computed<ApprovalWorkflowStep[]>(() => {
  const reg = registration.value;
  const s1 = stage1Status.value;

  // Before Stage 1 approval: standard Stage 1 submission & review steps only
  if (!isStage1Approved.value) {
    const step1State: ApprovalStepState = s1 === 'draft' ? 'active' : 'done';
    const step2State: ApprovalStepState =
      s1 === 'draft' ? 'queued' : s1 === 'pending_verification' ? 'active' : 'done';
    const step3State: ApprovalStepState =
      s1 === 'pending_review' || s1 === 'returned'
        ? 'active'
        : s1 === 'rejected'
          ? 'error'
          : 'queued';

    return [
      {
        id: 'submitted',
        title: 'Application Submitted',
        subtitle: reg?.contact_person_name
          ? `${reg.legal_name} (${reg.contact_person_name})`
          : 'Applicant submission',
        timestamp: reg?.submitted_at ? formatDisplayDate(reg.submitted_at) : 'Not submitted yet',
        state: step1State
      },
      {
        id: 'verification',
        title: 'Contact Verification',
        subtitle:
          reg?.email_verified_at && reg?.phone_verified_at
            ? 'Email & phone verified'
            : reg?.email_verified_at
              ? 'Email verified · awaiting phone'
              : reg?.phone_verified_at
                ? 'Phone verified · awaiting email'
                : 'Awaiting email & phone verification',
        timestamp:
          reg?.email_verified_at && reg?.phone_verified_at
            ? formatDisplayDate(reg.email_verified_at.slice(0, 10))
            : reg?.verification_expires_at && s1 === 'pending_verification'
              ? `Expires ${formatDisplayDate(reg.verification_expires_at.slice(0, 10))}`
              : undefined,
        state: step2State
      },
      {
        id: 'supplier_approval',
        title: 'Supplier Approval',
        subtitle:
          s1 === 'returned'
            ? `Returned by ${reg?.decided_by || 'Approver'}`
            : s1 === 'rejected'
              ? `Rejected by ${reg?.decided_by || 'Approver'}`
              : s1 === 'pending_review'
                ? 'Awaiting supplier approval'
                : 'Creates core Supplier record',
        timestamp: reg?.decided_at ? formatDisplayDate(reg.decided_at) : undefined,
        remarks: reg?.decision_note || undefined,
        state: step3State
      }
    ];
  }

  // After Stage 1 approval:
  // Step 1: Application Submitted (done)
  // Step 2: Supplier Approved (done)
  // Step 3: Qualification Approval (active while pending review; done/error once decided — lives in right rail)
  // Plus Categories & Portal Users milestones as approved in order.
  const qState: ApprovalStepState =
    qualStatus.value === 'approved'
      ? 'done'
      : qualStatus.value === 'rejected' || qualStatus.value === 'returned'
        ? 'error'
        : 'active';

  const qualStepSubtitle =
    qualStatus.value === 'approved'
      ? `${reg?.qualification_number || 'Qualification'} · ${reg?.qualification_decided_by || 'Marta Tadesse'}`
      : qualStatus.value === 'rejected'
        ? `Rejected by ${reg?.qualification_decided_by || 'Marta Tadesse'}`
        : qualStatus.value === 'returned'
          ? `Returned by ${reg?.qualification_decided_by || 'Marta Tadesse'}`
          : 'Awaiting compliance & qualification sign-off';

  const dynamicSteps: ApprovalWorkflowStep[] = [
    {
      id: 'submitted',
      title: 'Application Submitted',
      subtitle: reg?.contact_person_name
        ? `${reg.legal_name} (${reg.contact_person_name})`
        : 'Applicant submission',
      timestamp: reg?.submitted_at ? formatDisplayDate(reg.submitted_at) : undefined,
      state: 'done'
    },
    {
      id: 'supplier_approved',
      title: 'Supplier Approved',
      subtitle: `${reg?.supplier_id ? `Supplier #${reg.supplier_id} · ` : ''}${reg?.decided_by || 'Marta Tadesse'}`,
      timestamp: reg?.decided_at ? formatDisplayDate(reg.decided_at) : undefined,
      remarks: reg?.decision_note || undefined,
      state: 'done'
    },
    {
      id: 'qualification_approval',
      title: qualStatus.value === 'approved' ? 'Qualification Approved' : 'Qualification Approval',
      subtitle: qualStepSubtitle,
      timestamp: reg?.qualification_decided_at
        ? formatDisplayDate(reg.qualification_decided_at)
        : undefined,
      remarks: reg?.qualification_decision_note || undefined,
      state: qState
    }
  ];

  const orderedDomains = reg?.stage2_approval_order ?? [];
  for (const domain of orderedDomains) {
    if (domain === 'categories' && isCategoriesApproved.value) {
      dynamicSteps.push({
        id: 'categories_approved',
        title: 'Categories Approved',
        subtitle: `${grantedCategoriesCount.value} of ${categories.value.length} granted · ${reg?.categories_approved_by || 'Marta Tadesse'}`,
        timestamp: reg?.categories_approved_at
          ? formatDisplayDate(reg.categories_approved_at)
          : undefined,
        state: 'done'
      });
    } else if (domain === 'portal_users' && isPortalUsersApproved.value) {
      dynamicSteps.push({
        id: 'portal_users_approved',
        title: 'Portal Users Approved',
        subtitle: `${approvedPortalUsersCount.value} invited · ${reg?.portal_users_approved_by || 'Marta Tadesse'}`,
        timestamp: reg?.portal_users_approved_at
          ? formatDisplayDate(reg.portal_users_approved_at)
          : undefined,
        state: 'done'
      });
    }
  }

  return dynamicSteps;
});

const railStatusSummary = computed<ApprovalStatusSummary | null>(() => {
  const reg = registration.value;
  if (!reg || canDecideRail.value) return null;

  if (isStage1Approved.value) {
    if (qualStatus.value === 'approved') {
      return {
        variant: 'approved',
        sectionTitle: 'Qualification Approved',
        sectionDescription: reg.supplier_id
          ? `Supplier #${reg.supplier_id} is qualified for active sourcing.`
          : 'Supplier qualification approved.',
        sealHeading: reg.qualification_number || 'Qualified',
        sealMeta: reg.qualification_decided_at
          ? `Approved ${formatDisplayDate(reg.qualification_decided_at)}`
          : undefined,
        signatoryName: reg.qualification_decided_by || 'Marta Tadesse',
        signatoryRole: 'Procurement Approver',
        quote: reg.qualification_decision_note || undefined
      };
    }
    if (qualStatus.value === 'returned') {
      return {
        variant: 'returned',
        sectionTitle: 'Qualification Returned',
        sectionDescription: 'Update qualification profile or documents and resubmit.',
        sealHeading: 'Revision Requested',
        sealMeta: reg.qualification_decided_at
          ? `Returned ${formatDisplayDate(reg.qualification_decided_at)}`
          : undefined,
        signatoryName: reg.qualification_decided_by || 'Marta Tadesse',
        signatoryRole: 'Procurement Approver',
        quote: reg.qualification_decision_note || undefined
      };
    }
    if (qualStatus.value === 'rejected') {
      return {
        variant: 'rejected',
        sectionTitle: 'Qualification Rejected',
        sectionDescription: 'Qualification declined during compliance review.',
        sealHeading: 'Qualification Declined',
        sealMeta: reg.qualification_decided_at
          ? `Decided ${formatDisplayDate(reg.qualification_decided_at)}`
          : undefined,
        signatoryName: reg.qualification_decided_by || 'Marta Tadesse',
        signatoryRole: 'Procurement Approver',
        quote: reg.qualification_decision_note || undefined
      };
    }
    return {
      variant: 'approved',
      sectionTitle: 'Supplier Approved',
      sectionDescription: reg.supplier_id
        ? `Core Supplier #${reg.supplier_id} created.`
        : 'Core supplier registration approved.',
      sealHeading: 'Registration Approved',
      sealMeta: reg.decided_at ? `Approved ${formatDisplayDate(reg.decided_at)}` : undefined,
      signatoryName: reg.decided_by || 'Marta Tadesse',
      signatoryRole: 'Procurement Approver',
      quote: reg.decision_note || undefined
    };
  }

  if (stage1Status.value === 'rejected') {
    return {
      variant: 'rejected',
      sectionTitle: 'Registration Rejected',
      sectionDescription: 'Application declined during review.',
      sealHeading: 'Application Declined',
      sealMeta: reg.decided_at ? `Decided ${formatDisplayDate(reg.decided_at)}` : undefined,
      signatoryName: reg.decided_by || 'Marta Tadesse',
      signatoryRole: 'Procurement Approver',
      quote: reg.decision_note || undefined
    };
  }

  if (stage1Status.value === 'returned') {
    return {
      variant: 'returned',
      sectionTitle: 'Returned for Correction',
      sectionDescription: 'Resubmit after updating supplier details.',
      sealHeading: 'Correction Requested',
      sealMeta: reg.decided_at ? `Returned ${formatDisplayDate(reg.decided_at)}` : undefined,
      signatoryName: reg.decided_by || 'Marta Tadesse',
      signatoryRole: 'Procurement Approver',
      quote: reg.decision_note || undefined
    };
  }

  return {
    variant: 'waiting',
    sectionTitle: 'Supplier Approval',
    sectionDescription:
      stage1Status.value === 'pending_verification'
        ? 'Unlocks once email and phone are verified.'
        : stage1Status.value === 'draft'
          ? 'Submit to begin verification and approval.'
          : 'Registration finalized.',
    sealHeading:
      stage1Status.value === 'pending_verification'
        ? 'Awaiting Verification'
        : stage1Status.value === 'draft'
          ? 'Draft'
          : getStatusLabel(stage1Status.value)
  };
});

const openSupplierProfile = () => {
  if (!registration.value?.supplier_id) return;
  router.push(`/procurement/suppliers/${registration.value.supplier_id}`);
};

const stage1HeaderBadgeLabel = computed(() => {
  if (isStage1Approved.value) return 'Approved';
  if (stage1Status.value === 'pending_review') return 'Pending Approval';
  return getStatusLabel(stage1Status.value);
});
</script>

<template>
  <div class="registration-detail-page">
    <!-- Top Transparent Breadcrumb Bar -->
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template v-if="registration" #badge>
          <BaseBadge size="sm" :color="breadcrumbStatus.color">
            {{ breadcrumbStatus.label }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>
      <div v-if="registration && stage1Status === 'draft'" class="top-bar-actions">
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
        <!-- Card 1: Compact Hero Identity Anchor -->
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
                  <template v-if="registration.supplier_id">
                    · Supplier #{{ registration.supplier_id }}
                  </template>
                </span>
              </div>
            </div>
            <div class="hero-right">
              <div class="hero-meta-grid">
                <div class="meta-pair">
                  <span class="meta-label">Max Order</span>
                  <span class="meta-value">
                    <MoneyValue
                      v-if="registration.maximum_order_value !== null"
                      :amount="registration.maximum_order_value"
                      :currency="registration.currency_id || 'ETB'"
                    />
                    <template v-else>No Cap</template>
                  </span>
                </div>
                <div class="meta-pair">
                  <span class="meta-label">Submitted</span>
                  <span class="meta-value">
                    {{
                      registration.submitted_at
                        ? formatDisplayDate(registration.submitted_at.slice(0, 10))
                        : 'Draft'
                    }}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <!-- Contact Verification Gate Alert -->
          <BaseAlert
            v-if="stage1Status === 'pending_verification'"
            type="subtle"
            status="warning"
            title="Verification Required"
            :description="`Verify email (${registration.email}) and phone (${registration.phone}) to unlock approval.${registration.verification_expires_at ? ` Expires ${formatDisplayDate(registration.verification_expires_at.slice(0, 10))}.` : ''}`"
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
                <span v-else class="verified-inline">
                  <Check :size="13" /> Email verified
                </span>

                <AppButton
                  v-if="!registration.phone_verified_at"
                  variant="secondary-gray"
                  size="sm"
                  @click="confirmPhoneVerification"
                >
                  <template #icon-left><PhoneCall :size="14" /></template>
                  Mark Phone Verified
                </AppButton>
                <span v-else class="verified-inline">
                  <Check :size="13" /> Phone verified
                </span>

                <AppButton variant="secondary-gray" size="sm" @click="resendVerificationPrompt">
                  <template #icon-left><RefreshCw :size="14" /></template>
                  Resend
                </AppButton>
              </div>
            </template>
          </BaseAlert>

          <!-- Returned Stage 1 Alert -->
          <BaseAlert
            v-else-if="stage1Status === 'returned'"
            type="subtle"
            status="warning"
            title="Returned for Correction"
            :description="registration.decision_note || 'Update supplier profile and resubmit.'"
          >
            <template #button>
              <AppButton variant="secondary-gray" size="sm" @click="resubmitReturnedRegistration">
                <template #icon-left><RotateCcw :size="14" /></template>
                Resubmit
              </AppButton>
            </template>
          </BaseAlert>

          <!-- Returned Stage 2 Qualification Alert -->
          <BaseAlert
            v-else-if="isStage1Approved && qualStatus === 'returned'"
            type="subtle"
            status="warning"
            title="Qualification Returned for Correction"
            :description="registration.qualification_decision_note || 'Update qualification terms or compliance documents and resubmit.'"
          >
            <template #button>
              <AppButton variant="secondary-gray" size="sm" @click="resubmitReturnedQualification">
                <template #icon-left><RotateCcw :size="14" /></template>
                Resubmit
              </AppButton>
            </template>
          </BaseAlert>
        </div>

        <!-- ══════════════════════════════════════════════════════════════════
             SECTION 1 (TOP): SUPPLIER PROFILE
             Expanded during Stage 1; auto-collapses once approved.
             ══════════════════════════════════════════════════════════════════ -->
        <BaseCollapsible
          v-model="isStage1Open"
          title="Supplier Profile"
          surface="card"
          radius="md"
        >
          <template #header-right>
            <div class="collapsible-header-meta">
              <span v-if="registration.supplier_id" class="header-meta-note tabular-nums">
                Supplier #{{ registration.supplier_id }}
              </span>
              <BaseBadge size="sm" :color="isStage1Approved ? 'primary' : getStatusBadgeColor(stage1Status)">
                {{ stage1HeaderBadgeLabel }}
              </BaseBadge>
            </div>
          </template>

          <div class="stage1-profile-stack">
            <div class="profile-group">
              <span class="profile-group-label">Business & Tax</span>
              <div class="detail-grid-3">
                <div class="detail-field">
                  <span class="detail-label">Legal Name</span>
                  <span class="detail-value">{{ registration.legal_name }}</span>
                </div>
                <div class="detail-field">
                  <span class="detail-label">Trade Name</span>
                  <span class="detail-value">{{ registration.trade_name || '—' }}</span>
                </div>
                <div class="detail-field">
                  <span class="detail-label">Business Type</span>
                  <span class="detail-value">
                    {{ getBusinessTypeLabel(registration.business_type_lookup_value_id) }}
                  </span>
                </div>
                <div class="detail-field">
                  <span class="detail-label">Origin</span>
                  <span class="detail-value">
                    {{ getOriginLabel(registration.origin_lookup_value_id) }}
                  </span>
                </div>
                <div class="detail-field">
                  <span class="detail-label">TIN</span>
                  <span class="detail-value tabular-nums">{{ registration.tin }}</span>
                </div>
                <div class="detail-field">
                  <span class="detail-label">VAT Registration</span>
                  <span class="detail-value tabular-nums">
                    {{ registration.vat_registration_number || 'Not VAT-registered' }}
                  </span>
                </div>
                <div class="detail-field">
                  <span class="detail-label">Business License</span>
                  <span class="detail-value tabular-nums">
                    {{ registration.business_license_number || '—' }}
                  </span>
                </div>
                <div class="detail-field">
                  <span class="detail-label">Entity</span>
                  <span class="detail-value">{{ getEntityLabel(registration.entity_id) }}</span>
                </div>
                <div class="detail-field">
                  <span class="detail-label">Fiscal Year</span>
                  <span class="detail-value">{{ getFiscalYearLabel(registration.fiscal_year_id) }}</span>
                </div>
              </div>
            </div>

            <hr class="section-divider" />

            <div class="profile-group">
              <span class="profile-group-label">Contact & Address</span>
              <div class="detail-grid-3">
                <div class="detail-field">
                  <span class="detail-label">Contact Person</span>
                  <span class="detail-value">{{ registration.contact_person_name }}</span>
                </div>
                <div class="detail-field">
                  <span class="detail-label">Email</span>
                  <span class="detail-value">{{ registration.email }}</span>
                  <BaseBadge size="sm" :color="registration.email_verified_at ? 'success' : 'warning'">
                    {{
                      registration.email_verified_at
                        ? `Verified ${formatDisplayDate(registration.email_verified_at.slice(0, 10))}`
                        : 'Unverified'
                    }}
                  </BaseBadge>
                </div>
                <div class="detail-field">
                  <span class="detail-label">Phone</span>
                  <span class="detail-value tabular-nums">{{ registration.phone }}</span>
                  <BaseBadge size="sm" :color="registration.phone_verified_at ? 'success' : 'warning'">
                    {{
                      registration.phone_verified_at
                        ? `Verified ${formatDisplayDate(registration.phone_verified_at.slice(0, 10))}`
                        : 'Unverified'
                    }}
                  </BaseBadge>
                </div>
                <div class="detail-field detail-field-span">
                  <span class="detail-label">Address</span>
                  <span class="detail-value">{{ registration.address }}</span>
                </div>
              </div>
            </div>

            <hr class="section-divider" />

            <div class="profile-group">
              <span class="profile-group-label">Bank Details</span>
              <div v-if="registration.bank_details" class="detail-grid-3">
                <div class="detail-field">
                  <span class="detail-label">Bank</span>
                  <span class="detail-value">{{ registration.bank_details.bank_name }}</span>
                </div>
                <div class="detail-field">
                  <span class="detail-label">Branch</span>
                  <span class="detail-value">{{ registration.bank_details.branch || '—' }}</span>
                </div>
                <div class="detail-field">
                  <span class="detail-label">Account Name</span>
                  <span class="detail-value">{{ registration.bank_details.account_name }}</span>
                </div>
                <div class="detail-field detail-field-span">
                  <span class="detail-label">Account Number</span>
                  <div class="bank-account-row">
                    <span class="detail-value tabular-nums">
                      {{
                        showFullBankAccount
                          ? registration.bank_details.account_number
                          : maskAccountNumber(registration.bank_details.account_number)
                      }}
                    </span>
                    <button
                      type="button"
                      class="btn-inline-eye"
                      :title="showFullBankAccount ? 'Hide account number' : 'Reveal account number'"
                      @click="showFullBankAccount = !showFullBankAccount"
                    >
                      <EyeOff v-if="showFullBankAccount" :size="14" />
                      <Eye v-else :size="14" />
                    </button>
                  </div>
                </div>
              </div>
              <p v-else class="empty-inline-text">No bank details provided.</p>
            </div>
          </div>
        </BaseCollapsible>

        <!-- ══════════════════════════════════════════════════════════════════
             SECTION 2 (BELOW): QUALIFICATION & ACCESS
             - Before Stage 1 approval: collapsed preview card.
             - After Stage 1 approval: active workspace with icon-free border
               cards, UnderlineTabs, inline-edit Qualification Profile, top bulk
               + approval actions, and 3-dot row action menus only.
             ══════════════════════════════════════════════════════════════════ -->
        <BaseCollapsible
          v-if="!isStage1Approved"
          v-model="isStage2PreviewOpen"
          title="Qualification & Access"
          surface="card"
          radius="md"
        >
          <template #header-right>
            <div class="collapsible-header-meta">
              <span class="header-meta-note tabular-nums">
                {{ documents.length }} docs · {{ categories.length }} categories · {{ portalUsers.length }} users
              </span>
              <BaseBadge size="sm" color="blue">After Supplier Approval</BaseBadge>
            </div>
          </template>

          <div class="stage2-preview-body">
            <BaseAlert
              type="subtle"
              status="info"
              title="Approve Supplier First"
              description="Approve the supplier profile above to create the core Supplier record and enable qualification, category, and portal user approvals."
            />

            <div class="readiness-grid">
              <div class="readiness-card">
                <span class="readiness-label">Qualification</span>
                <span class="readiness-value tabular-nums">{{ documents.length }} Docs</span>
                <span class="readiness-sub">
                  {{
                    registration.qualified_from && registration.qualified_to
                      ? formatDisplayDateRange(registration.qualified_from, registration.qualified_to)
                      : 'No window set'
                  }}
                </span>
              </div>

              <div class="readiness-card">
                <span class="readiness-label">Categories</span>
                <span class="readiness-value tabular-nums">{{ categories.length }} Requested</span>
                <span class="readiness-sub">
                  {{
                    categories.length > 0
                      ? categories
                          .map((c) => getCategoryLabel(c.procurement_category_id).replace(/\s*\([^)]+\)/, ''))
                          .join(', ')
                      : 'None requested'
                  }}
                </span>
              </div>

              <div class="readiness-card">
                <span class="readiness-label">Portal Users</span>
                <span class="readiness-value tabular-nums">{{ portalUsers.length }} Contacts</span>
                <span class="readiness-sub">
                  {{
                    portalUsers.length > 0
                      ? portalUsers.map((u) => u.full_name).join(', ')
                      : 'None listed'
                  }}
                </span>
              </div>
            </div>
          </div>
        </BaseCollapsible>

        <!-- ACTIVE STAGE 2 WORKSPACE -->
        <div v-else class="detail-card stage2-workspace-card">
          <div class="stage2-header-wrap">
            <div class="stage2-header-row">
              <div class="heading-text-stack">
                <h3 class="card-title">Qualification & Access</h3>
                <span class="card-meta tabular-nums">
                  {{ registration.qualification_number || generateQualificationNumber(registration.registration_number) }}
                  · Supplier #{{ registration.supplier_id }}
                </span>
              </div>
            </div>

            <!-- 3 Equal Icon-Free Border-Only Cards -->
            <div class="readiness-grid">
              <button
                type="button"
                class="readiness-card readiness-card--interactive"
                :class="{ 'is-active': activeStage2Tab === 'qualification' }"
                @click="activeStage2Tab = 'qualification'"
              >
                <span class="readiness-label">Qualification</span>
                <span
                  class="readiness-value tabular-nums"
                  :class="{ 'is-success': isQualificationApproved }"
                >
                  {{
                    isQualificationApproved
                      ? 'Approved'
                      : `${clearedDocsCount}/${documents.length} Cleared`
                  }}
                </span>
                <span
                  class="readiness-sub"
                  :class="{
                    'is-warning': !isQualificationApproved && pendingMandatoryDocs.length > 0,
                    'is-success': isQualificationApproved || (documents.length > 0 && pendingMandatoryDocs.length === 0)
                  }"
                >
                  {{
                    isQualificationApproved
                      ? (registration.qualification_decided_at ? formatDisplayDate(registration.qualification_decided_at.slice(0, 10)) : 'Active')
                      : documents.length === 0
                        ? 'No docs submitted'
                        : pendingMandatoryDocs.length > 0
                          ? `${pendingMandatoryDocs.length} mandatory pending`
                          : 'Ready to approve'
                  }}
                </span>
              </button>

              <button
                type="button"
                class="readiness-card readiness-card--interactive"
                :class="{ 'is-active': activeStage2Tab === 'categories' }"
                @click="activeStage2Tab = 'categories'"
              >
                <span class="readiness-label">Categories</span>
                <span
                  class="readiness-value tabular-nums"
                  :class="{ 'is-success': isCategoriesApproved }"
                >
                  {{
                    isCategoriesApproved
                      ? `${grantedCategoriesCount} Approved`
                      : `${grantedCategoriesCount}/${categories.length} Granted`
                  }}
                </span>
                <span
                  class="readiness-sub"
                  :class="{
                    'is-success': isCategoriesApproved
                  }"
                >
                  {{
                    isCategoriesApproved
                      ? (registration.categories_approved_at ? formatDisplayDate(registration.categories_approved_at.slice(0, 10)) : `${preferredCategoriesCount} preferred`)
                      : categories.length === 0
                        ? 'None requested'
                        : pendingCategoriesCount > 0
                          ? `${pendingCategoriesCount} pending`
                          : `${preferredCategoriesCount} preferred`
                  }}
                </span>
              </button>

              <button
                type="button"
                class="readiness-card readiness-card--interactive"
                :class="{ 'is-active': activeStage2Tab === 'portal_users' }"
                @click="activeStage2Tab = 'portal_users'"
              >
                <span class="readiness-label">Portal Users</span>
                <span
                  class="readiness-value tabular-nums"
                  :class="{ 'is-success': isPortalUsersApproved }"
                >
                  {{
                    isPortalUsersApproved
                      ? `${approvedPortalUsersCount} Invited`
                      : `${approvedPortalUsersCount}/${portalUsers.length} Approved`
                  }}
                </span>
                <span
                  class="readiness-sub"
                  :class="{
                    'is-success': isPortalUsersApproved
                  }"
                >
                  {{
                    isPortalUsersApproved
                      ? (registration.portal_users_approved_at ? formatDisplayDate(registration.portal_users_approved_at.slice(0, 10)) : 'Invites active')
                      : portalUsers.length === 0
                        ? 'None listed'
                        : pendingPortalUsersCount > 0
                          ? `${pendingPortalUsersCount} pending`
                          : 'Ready to invite'
                  }}
                </span>
              </button>
            </div>

            <!-- Flush Level-2 Underline Tabs -->
            <div class="stage2-tabs-bar">
              <UnderlineTabs
                v-model="activeStage2Tab"
                :tabs="stage2Tabs"
                color="brand"
                size="md"
              />
            </div>
          </div>

          <!-- ── TAB 1: QUALIFICATION PROFILE & COMPLIANCE DOCUMENTS ── -->
          <div v-if="activeStage2Tab === 'qualification'" class="stage2-tab-panel">
            <!-- Qualification Profile (Read-only by default; Edit link reveals inputs dynamically) -->
            <div class="qual-terms-block">
              <div class="subblock-header">
                <span class="profile-group-label">Qualification Profile</span>
                <div v-if="!isQualificationApproved" class="subblock-actions">
                  <button
                    v-if="!isEditingQualProfile"
                    type="button"
                    class="btn-inline-link"
                    @click="startEditingQualProfile"
                  >
                    Edit
                  </button>
                  <template v-else>
                    <button
                      type="button"
                      class="btn-inline-link btn-inline-link--muted"
                      @click="cancelEditingQualProfile"
                    >
                      Cancel
                    </button>
                    <AppButton variant="primary" size="xs" @click="saveQualProfile">
                      Save
                    </AppButton>
                  </template>
                </div>
                <BaseBadge v-else size="sm" color="primary">Approved</BaseBadge>
              </div>

              <div v-if="isEditingQualProfile" class="detail-grid-3">
                <FormInput
                  v-model="qualDraft.qualified_from"
                  label="Qualified From"
                  type="date"
                  placeholder=""
                />
                <FormInput
                  v-model="qualDraft.qualified_to"
                  label="Qualified To"
                  type="date"
                  placeholder=""
                />
                <FormInput
                  v-model="qualDraft.maximum_order_value"
                  label="Max Order Value"
                  type="number"
                  placeholder=""
                />
                <FormSelect
                  v-model="qualDraft.currency_id"
                  label="Currency"
                  :options="currencyOptions"
                  placeholder="Select Currency"
                />
                <FormSelect
                  v-model="qualDraft.supplier_kpi_group_id"
                  label="Assigned KPI Group"
                  :options="kpiGroupOptions"
                  placeholder="Select KPI Group"
                />
                <FormInput
                  v-model="qualDraft.qualification_review_note"
                  label="Review Notes"
                  placeholder="Compliance & capacity findings"
                />
                <div class="detail-field readonly-inline-field">
                  <span class="detail-label">Application Type</span>
                  <span class="detail-value">New</span>
                </div>
                <div class="detail-field readonly-inline-field">
                  <span class="detail-label">Channel</span>
                  <span class="detail-value">Internal</span>
                </div>
              </div>

              <div v-else class="detail-grid-3">
                <div class="detail-field">
                  <span class="detail-label">Qualified From</span>
                  <span class="detail-value">
                    {{ registration.qualified_from ? formatDisplayDate(registration.qualified_from) : '—' }}
                  </span>
                </div>
                <div class="detail-field">
                  <span class="detail-label">Qualified To</span>
                  <span class="detail-value">
                    {{ registration.qualified_to ? formatDisplayDate(registration.qualified_to) : '—' }}
                  </span>
                </div>
                <div class="detail-field">
                  <span class="detail-label">Max Order Value</span>
                  <span class="detail-value">
                    <MoneyValue
                      v-if="registration.maximum_order_value !== null"
                      :amount="registration.maximum_order_value"
                      :currency="registration.currency_id || 'ETB'"
                    />
                    <template v-else>No Cap</template>
                  </span>
                </div>
                <div class="detail-field">
                  <span class="detail-label">Assigned KPI Group</span>
                  <span class="detail-value">{{ resolvedQualKpiGroupLabel }}</span>
                </div>
                <div class="detail-field">
                  <span class="detail-label">Application Type</span>
                  <span class="detail-value">New</span>
                </div>
                <div class="detail-field">
                  <span class="detail-label">Channel</span>
                  <span class="detail-value">Internal</span>
                </div>
                <div v-if="registration.qualification_review_note" class="detail-field detail-field-span">
                  <span class="detail-label">Review Notes</span>
                  <span class="detail-value">{{ registration.qualification_review_note }}</span>
                </div>
                <div v-if="registration.qualification_decision_note" class="detail-field detail-field-span">
                  <span class="detail-label">Decision Notes</span>
                  <span class="detail-value">{{ registration.qualification_decision_note }}</span>
                </div>
                <div v-if="registration.qualification_decided_by" class="detail-field">
                  <span class="detail-label">Approved By</span>
                  <span class="detail-value">{{ registration.qualification_decided_by }}</span>
                </div>
              </div>
            </div>

            <!-- Compliance Documents Bar (Bulk clear only; Qualification approval sits in right rail) -->
            <div class="table-subbar">
              <span class="table-subbar-title">Compliance Documents</span>
              <div v-if="!isQualificationApproved && pendingDocsCount > 0" class="table-subbar-actions">
                <AppButton
                  variant="secondary-gray"
                  size="xs"
                  @click="markAllPendingDocsCompliant"
                >
                  Mark All Compliant
                </AppButton>
              </div>
            </div>

            <div class="table-scroll-wrap">
              <table class="erp-table">
                <thead>
                  <tr>
                    <th class="th-seq">No.</th>
                    <th>Document</th>
                    <th>Requirement</th>
                    <th>Reference</th>
                    <th>Expires</th>
                    <th>Review</th>
                    <th v-if="!isQualificationApproved" class="th-actions">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-if="documents.length === 0">
                    <td :colspan="!isQualificationApproved ? 7 : 6" class="empty-lines-cell">
                      No compliance documents submitted.
                    </td>
                  </tr>
                  <tr v-for="(doc, index) in documents" :key="doc.id" class="erp-row">
                    <td class="td-seq tabular-nums">{{ index + 1 }}</td>
                    <td>
                      <span class="cell-primary">
                        {{ getDocumentTypeLabel(doc.document_type_lookup_value_id) }}
                      </span>
                    </td>
                    <td>
                      <BaseBadge size="sm" :color="doc.is_mandatory ? 'indigo' : 'blue'">
                        {{ doc.is_mandatory ? 'Mandatory' : 'Optional' }}
                      </BaseBadge>
                    </td>
                    <td>
                      <span class="cell-primary tabular-nums">{{ doc.reference_number || '—' }}</span>
                    </td>
                    <td>
                      <span class="cell-primary tabular-nums">
                        {{ doc.expires_at ? formatDisplayDate(doc.expires_at) : '—' }}
                      </span>
                    </td>
                    <td>
                      <BaseBadge size="sm" :color="getDocumentReviewColor(doc.review_result_lookup_value_id)">
                        {{ getDocumentReviewLabel(doc.review_result_lookup_value_id) }}
                      </BaseBadge>
                    </td>
                    <td v-if="!isQualificationApproved" class="td-actions">
                      <BaseDropdownMenu :items="getDocumentActionItems(doc)" minWidth="188px">
                        <template #trigger="{ toggle }">
                          <button
                            type="button"
                            class="btn-action-dots"
                            title="Document actions"
                            @click.stop="toggle"
                          >
                            <MoreVertical :size="16" />
                          </button>
                        </template>
                      </BaseDropdownMenu>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- ── TAB 2: PROCUREMENT CATEGORIES ── -->
          <div v-else-if="activeStage2Tab === 'categories'" class="stage2-tab-panel">
            <div class="table-subbar">
              <span class="table-subbar-title">Procurement Categories</span>
              <div v-if="!isCategoriesApproved && categories.length > 0" class="table-subbar-actions">
                <AppButton
                  v-if="pendingCategoriesCount > 0"
                  variant="secondary-gray"
                  size="xs"
                  @click="grantAllPendingCategories"
                >
                  Grant All Pending
                </AppButton>
                <BaseTooltip
                  text="Grant at least one category first."
                  :disabled="grantedCategoriesCount > 0"
                  placement="top"
                  theme="dark"
                  :arrow="true"
                >
                  <AppButton
                    variant="primary"
                    size="xs"
                    :disabled="grantedCategoriesCount === 0"
                    @click="approveCategoriesStage"
                  >
                    Approve Categories
                  </AppButton>
                </BaseTooltip>
              </div>
              <BaseBadge v-else-if="isCategoriesApproved && categories.length > 0" size="sm" color="primary">
                Approved
              </BaseBadge>
            </div>

            <div class="table-scroll-wrap">
              <table class="erp-table">
                <thead>
                  <tr>
                    <th class="th-seq">No.</th>
                    <th>Category</th>
                    <th>Preferred</th>
                    <th>Decision</th>
                    <th v-if="!isCategoriesApproved" class="th-actions">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-if="categories.length === 0">
                    <td :colspan="!isCategoriesApproved ? 5 : 4" class="empty-lines-cell">
                      No categories requested.
                    </td>
                  </tr>
                  <tr v-for="(cat, index) in categories" :key="cat.id" class="erp-row">
                    <td class="td-seq tabular-nums">{{ index + 1 }}</td>
                    <td>
                      <span class="cell-primary">{{ getCategoryLabel(cat.procurement_category_id) }}</span>
                    </td>
                    <td>
                      <FormCheckbox
                        size="sm"
                        :modelValue="Boolean(cat.is_preferred)"
                        :label="cat.is_preferred ? 'Yes' : 'No'"
                        :disabled="isCategoriesApproved || cat.is_approved !== true"
                        @update:modelValue="(val) => toggleCategoryPreferred(cat, Boolean(val))"
                      />
                    </td>
                    <td>
                      <BaseBadge size="sm" :color="getCategoryDecisionColor(cat.is_approved)">
                        {{ getCategoryDecisionLabel(cat.is_approved) }}
                      </BaseBadge>
                    </td>
                    <td v-if="!isCategoriesApproved" class="td-actions">
                      <BaseDropdownMenu :items="getCategoryActionItems(cat)" minWidth="176px">
                        <template #trigger="{ toggle }">
                          <button
                            type="button"
                            class="btn-action-dots"
                            title="Category actions"
                            @click.stop="toggle"
                          >
                            <MoreVertical :size="16" />
                          </button>
                        </template>
                      </BaseDropdownMenu>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- ── TAB 3: SUPPLIER PORTAL USERS ── -->
          <div v-else class="stage2-tab-panel">
            <div class="table-subbar">
              <span class="table-subbar-title">Portal Users</span>
              <div v-if="!isPortalUsersApproved && portalUsers.length > 0" class="table-subbar-actions">
                <AppButton
                  v-if="pendingPortalUsersCount > 0"
                  variant="secondary-gray"
                  size="xs"
                  @click="approveAllPendingPortalUsers"
                >
                  Approve All Pending
                </AppButton>
                <BaseTooltip
                  text="Approve at least one portal user first."
                  :disabled="approvedPortalUsersCount > 0"
                  placement="top"
                  theme="dark"
                  :arrow="true"
                >
                  <AppButton
                    variant="primary"
                    size="xs"
                    :disabled="approvedPortalUsersCount === 0"
                    @click="approvePortalUsersStage"
                  >
                    Approve Portal Users
                  </AppButton>
                </BaseTooltip>
              </div>
              <BaseBadge v-else-if="isPortalUsersApproved && portalUsers.length > 0" size="sm" color="primary">
                Approved
              </BaseBadge>
            </div>

            <div class="table-scroll-wrap">
              <table class="erp-table">
                <thead>
                  <tr>
                    <th class="th-seq">No.</th>
                    <th>User</th>
                    <th>Email</th>
                    <th>Phone</th>
                    <th>Role</th>
                    <th>Access</th>
                    <th v-if="!isPortalUsersApproved" class="th-actions">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-if="portalUsers.length === 0">
                    <td :colspan="!isPortalUsersApproved ? 7 : 6" class="empty-lines-cell">
                      No portal users linked.
                    </td>
                  </tr>
                  <tr v-for="(user, index) in portalUsers" :key="user.id" class="erp-row">
                    <td class="td-seq tabular-nums">{{ index + 1 }}</td>
                    <td>
                      <div class="cell-stack">
                        <span class="cell-primary">{{ user.full_name }}</span>
                        <span class="cell-sub">{{ user.designation || 'Supplier Contact' }}<template v-if="user.portal_user_id"> · {{ formatCoreUserCode(user.portal_user_id) }}</template></span>
                      </div>
                    </td>
                    <td>
                      <span class="cell-primary">{{ user.email }}</span>
                    </td>
                    <td>
                      <span class="cell-primary tabular-nums">{{ user.phone || '—' }}</span>
                    </td>
                    <td>
                      <BaseBadge size="sm" :color="user.is_primary_contact ? 'primary' : 'blue'">
                        {{ user.is_primary_contact ? 'Primary' : 'Secondary' }}
                      </BaseBadge>
                    </td>
                    <td>
                      <BaseBadge size="sm" :color="getPortalUserDecisionColor(user)">
                        {{ getPortalUserDecisionLabel(user) }}
                      </BaseBadge>
                    </td>
                    <td v-if="!isPortalUsersApproved" class="td-actions">
                      <BaseDropdownMenu :items="getPortalUserActionItems(user)" minWidth="184px">
                        <template #trigger="{ toggle }">
                          <button
                            type="button"
                            class="btn-action-dots"
                            title="User actions"
                            @click.stop="toggle"
                          >
                            <MoreVertical :size="16" />
                          </button>
                        </template>
                      </BaseDropdownMenu>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <!-- ═════════ RIGHT APPROVAL RAIL ═════════ -->
      <ApprovalWorkflowRail
        v-model:collapsed="isRailCollapsed"
        v-model:resolution="resolution"
        v-model:remark="remark"
        :canDecide="canDecideRail"
        :decisionTitle="canDecideStage2 ? 'Qualification Approval' : 'Supplier Approval'"
        :decisionDescription="
          canDecideStage2
            ? 'Verify compliance documents and enter decision notes before qualifying this supplier.'
            : 'Review profile details to create the core Supplier record.'
        "
        :resolutionOptions="canDecideStage2 ? stage2ResolutionOptions : resolutionOptions"
        resolutionPlaceholder="Select Resolution"
        :resolutionError="decisionErrors.resolution"
        remarkPlaceholder=""
        :remarkError="decisionErrors.remark"
        :submitDisabled="canDecideStage2 && resolution === 'approved' && pendingMandatoryDocs.length > 0"
        :submitDisabledReason="
          canDecideStage2 && resolution === 'approved' ? qualificationApproveBlockedReason : ''
        "
        :submitLabel="railSubmitLabel"
        :statusSummary="railStatusSummary"
        stepsTitle="Onboarding Progress"
        :stepsSubtitle="isStage1Approved ? 'Supplier onboarding & qualification stages.' : 'Registration progress.'"
        :steps="steps"
        @submit="handleRailSubmit"
      >
        <template v-if="isStage1Approved && registration.supplier_id" #decision-actions>
          <AppButton
            variant="secondary-gray"
            size="sm"
            class="btn-rail-full"
            @click="openSupplierProfile"
          >
            Open Supplier Profile
            <template #icon-right><ExternalLink :size="14" /></template>
          </AppButton>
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
  gap: 16px;
  min-width: 0;
}

.detail-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-xl, 12px);
  overflow: hidden;
}

.empty-detail-card {
  padding: 48px 24px;
  text-align: center;
}

.empty-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.empty-sub {
  margin: 6px 0 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

/* ─── Hero Card ──────────────────────────────────────────────────────────── */
.hero-card {
  padding: 14px 20px;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 12px;
}

.hero-top-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  width: 100%;
  flex-wrap: wrap;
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
  background: transparent;
}

.hero-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  line-height: 1.3;
  color: var(--alias-color-text-secondary, #404040);
}

.hero-meta {
  font-size: var(--qmt-font-size-xs, 11px);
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
  flex-wrap: wrap;
}

.meta-pair {
  display: flex;
  flex-direction: column;
  gap: 2px;
  background: transparent;
}

.meta-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.meta-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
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
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-success, #009966);
}

/* ─── Stage 1 Supplier Profile ───────────────────────────────────────────── */
.collapsible-header-meta {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  background: transparent;
}

.header-meta-note {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.stage1-profile-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.profile-group {
  display: flex;
  flex-direction: column;
  gap: 10px;
  background: transparent;
}

.profile-group-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-tertiary, #737373);
}

.section-divider {
  border: none;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  margin: 0;
}

.detail-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px 20px;
}

.detail-field {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
  background: transparent;
  min-width: 0;
}

.readonly-inline-field {
  justify-content: center;
}

.detail-field-span {
  grid-column: span 3;
}

.detail-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.detail-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  word-break: break-word;
}

.bank-account-row {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.btn-inline-eye {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.btn-inline-eye:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

.empty-inline-text {
  margin: 0;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

/* ─── Stage 2 Preview & Active Workspace ─────────────────────────────────── */
.stage2-preview-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.stage2-workspace-card {
  display: flex;
  flex-direction: column;
}

.stage2-header-wrap {
  padding: 18px 24px 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.stage2-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.heading-text-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
  background: transparent;
}

.card-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.card-meta {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

/* 3 Equal Icon-Free Border-Only Cards */
.readiness-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.readiness-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
  padding: 12px 14px;
  background: transparent;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-xl, 12px);
  text-align: left;
  font-family: inherit;
  min-width: 0;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.readiness-card--interactive {
  cursor: pointer;
}

.readiness-card--interactive:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

.readiness-card--interactive.is-active {
  border-color: var(--alias-color-border-brand, #0b529c);
  box-shadow: 0 0 0 1px rgba(11, 82, 156, 0.12);
}

.readiness-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.readiness-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.readiness-value.is-success {
  color: var(--alias-color-text-success, #009966);
}

.readiness-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

.readiness-sub.is-warning {
  color: var(--alias-color-text-warning, #e17100);
}

.readiness-sub.is-success {
  color: var(--alias-color-text-success, #009966);
}

.stage2-tabs-bar {
  margin-top: 2px;
}

.stage2-tab-panel {
  display: flex;
  flex-direction: column;
}

.qual-terms-block {
  padding: 16px 24px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.subblock-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.subblock-actions {
  display: inline-flex;
  align-items: center;
  gap: 12px;
}

.btn-inline-link {
  border: none;
  background: transparent;
  padding: 0;
  font-family: inherit;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-brand-primary, #0b529c);
  cursor: pointer;
  transition: opacity 0.15s ease;
}

.btn-inline-link:hover {
  text-decoration: underline;
}

.btn-inline-link--muted {
  color: var(--alias-color-text-tertiary, #737373);
  font-weight: 500;
}

.btn-inline-link--muted:hover {
  color: var(--alias-color-text-secondary, #404040);
}

.table-subbar {
  padding: 12px 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.table-subbar-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.table-subbar-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

/* ─── Flush Edge-to-Edge QMT Tables ──────────────────────────────────────── */
.table-scroll-wrap {
  width: 100%;
  overflow-x: auto;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table thead th {
  height: 34px;
  padding: 7px 14px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-tertiary, #737373);
  text-align: left;
  white-space: nowrap;
}

.erp-table thead th.th-seq {
  padding-left: 24px;
  width: 56px;
}

.erp-table tbody tr {
  height: auto !important;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.erp-table tbody tr:last-child {
  border-bottom: none;
}

.erp-table tbody td {
  padding: 10px 14px;
  min-height: 38px;
  vertical-align: middle;
  text-align: left;
}

.erp-table tbody td.td-seq {
  padding-left: 24px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
  background: transparent;
}

.cell-primary {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.erp-table thead th.th-actions {
  text-align: center;
  padding-right: 24px;
  width: 80px;
}

.erp-table tbody td.td-actions {
  text-align: center;
  padding-right: 24px;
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
  padding: 28px 24px !important;
  text-align: center !important;
  color: var(--alias-color-text-tertiary, #737373);
  font-size: var(--qmt-font-size-sm, 13px);
}

.btn-rail-full {
  width: 100%;
  justify-content: center;
}

@media (max-width: 1180px) {
  .detail-layout,
  .detail-layout.rail-collapsed {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 820px) {
  .detail-grid-3,
  .readiness-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .detail-field-span {
    grid-column: span 1;
  }
}
</style>
