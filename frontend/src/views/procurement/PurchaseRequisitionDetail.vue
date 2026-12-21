<!--
  HALETA ERP DETAIL PAGE — ARCHETYPE 1: TWO-COLUMN SPLIT WORKFLOW DETAIL
  Schema: PurchaseRequisition + PurchaseRequisitionLine + PurchaseRequisitionStatusLog
  (procurement-v4.sql #4). Left dossier + right 360px ApprovalWorkflowRail (68px Focus).
-->
<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Filter, MoreVertical, Layers, Send, ShoppingCart, ClipboardList,
  UserCheck, ChevronDown, ChevronRight, RotateCcw, Copy, ExternalLink, ShieldAlert, Plus
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import ApprovalWorkflowRail, {
  type ApprovalWorkflowStep,
  type ApprovalStatusSummary
} from '../../components/common/workflow/ApprovalWorkflowRail.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDrawer from '../../components/common/overlays/BaseDrawer.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate } from '../../utils/dateFormat';
import { demandConsolidationsStore } from './demandConsolidationData';
import {
  purchaseRequisitionsStore,
  purchaseRequisitionStatusLogsStore,
  type RequisitionStatus,
  resolutionOptions,
  buyerOptions,
  getEmployeeProfile,
  getRequisitionLines,
  getRequisitionLogs,
  getLineOpenQuantity,
  isRequisitionOverBudget,
  isRequisitionUnplanned,
  getRequisitionTypeLabel,
  getRequisitionSourceLabel,
  getUrgencyLabel,
  getUrgencyBadgeColor,
  getOriginLabel,
  getDepartmentLabel,
  getEntityLabel,
  getUnitLabel,
  getCategoryLabel,
  getMethodLabel,
  getBuyerLabel,
  getLocationLabel,
  getBudgetLineLabel,
  getCostCenterLabel,
  projectOptions,
  getFiscalYearLabel,
  getPlanLineLabel,
  getRequisitionStatusLabel,
  getRequisitionStatusColor,
  getLineStatusLabel,
  getLineStatusColor,
  formatMoney
} from './purchaseRequisitionData';
import {
  policyExceptionsStore,
  policyExceptionTypeOptions,
  type PolicyExceptionType,
  generateExceptionNumber,
  getExceptionStatusLabel,
  getExceptionStatusColor,
  getExceptionTypeLabel,
  getPolicyExceptionForRequisition
} from './policyExceptionData';
import { getOpenPlanningNeedLineCountForPr } from './planningNeedBridge';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const prId = computed(() => Number(route.params.id));
const requisition = computed(() =>
  purchaseRequisitionsStore.value.find((r) => r.id === prId.value)
);
const lines = computed(() => getRequisitionLines(prId.value));
const allLogs = computed(() => getRequisitionLogs(prId.value));
const status = computed<RequisitionStatus>(
  () => requisition.value?.requisition_status_lookup_value_id ?? 'draft'
);

const requesterProfile = computed(() =>
  getEmployeeProfile(requisition.value?.requester_employee_id)
);

const overBudgetFlag = computed(() =>
  requisition.value ? isRequisitionOverBudget(requisition.value.id) : false
);
const breachedAvailableAmount = computed(() => {
  const breached = lines.value.find(
    (l) => l.budget_available_at_request !== null && l.estimated_amount > l.budget_available_at_request
  );
  if (breached && breached.budget_available_at_request !== null) {
    return breached.budget_available_at_request;
  }
  const firstWithAvail = lines.value.find((l) => l.budget_available_at_request !== null);
  return firstWithAvail?.budget_available_at_request ?? null;
});
const unplannedFlag = computed(() =>
  requisition.value ? isRequisitionUnplanned(requisition.value.id) : false
);
const linkedException = computed(() =>
  requisition.value ? getPolicyExceptionForRequisition(requisition.value.id) : null
);

const linkedConsolidation = computed(() =>
  requisition.value?.demand_consolidation_id
    ? demandConsolidationsStore.value.find((w) => w.id === requisition.value!.demand_consolidation_id) ?? null
    : null
);

const stripHtml = (val: string | null | undefined) =>
  (val || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const getProjectLabel = (id: string | null | undefined) =>
  id ? (projectOptions.find((p) => p.value === id)?.label ?? id) : '—';

const openLineIds = computed(() =>
  lines.value.filter((l) => getLineOpenQuantity(l) > 0).map((l) => l.id)
);

const openPlanningNeedCount = computed(() =>
  requisition.value ? getOpenPlanningNeedLineCountForPr(requisition.value.id) : 0
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Purchase Requisitions', to: '/procurement/requisitions' },
  { label: requisition.value ? requisition.value.requisition_number : 'Requisition Detail' }
]);

// ─── Rail & Decision State ───────────────────────────────────────────────────
const isPostApprovalSourcing = computed(
  () =>
    requisition.value?.type_lookup_value_id === 'purchase' &&
    (status.value === 'approved' || status.value === 'partially_converted')
);
const isRailCollapsed = ref(isPostApprovalSourcing.value);
const isBuyerAssignOpen = ref(false);
const isOverviewOpen = ref(false);
const isJustificationOpen = ref(false);
const expandedLineId = ref<number | null>(null);
const resolution = ref('');
const remark = ref('');
const decisionErrors = ref<{ resolution?: string; remark?: string }>({});

const toggleLineSpec = (lineId: number) => {
  expandedLineId.value = expandedLineId.value === lineId ? null : lineId;
};

// ─── Policy Exception Gate & In-Page Bottom Drawer ───────────────────────────
const needsPolicyException = computed(() => overBudgetFlag.value || unplannedFlag.value);
const isExceptionApproved = computed(
  () => linkedException.value?.policy_exception_status_lookup_value_id === 'approved'
);
const isApprovalBlockedByException = computed(
  () => needsPolicyException.value && !isExceptionApproved.value
);

const exceptionAlertMeta = computed<{
  status: 'success' | 'warning' | 'error';
  badgeColor: 'success' | 'warning' | 'error';
  title: string;
  description: string;
}>(() => {
  const ex = linkedException.value;
  if (!ex) {
    return {
      status: 'warning',
      badgeColor: 'warning',
      title: 'Policy Exception Required',
      description: 'Create a Policy Exception before approving this requisition.'
    };
  }
  const st = ex.policy_exception_status_lookup_value_id;
  if (st === 'approved') {
    return {
      status: 'success',
      badgeColor: 'success',
      title: 'Policy Exception Approved',
      description: `${ex.exception_number} is approved and linked to this requisition.`
    };
  }
  if (st === 'rejected') {
    return {
      status: 'error',
      badgeColor: 'error',
      title: 'Policy Exception Rejected',
      description: `${ex.exception_number} was rejected. Open it to review the decision note.`
    };
  }
  if (st === 'returned') {
    return {
      status: 'warning',
      badgeColor: 'warning',
      title: 'Policy Exception Returned',
      description: `${ex.exception_number} was returned for revision and must be approved first.`
    };
  }
  if (st === 'draft') {
    return {
      status: 'warning',
      badgeColor: 'warning',
      title: 'Policy Exception Draft',
      description: `${ex.exception_number} is saved as draft and still needs to be submitted for approval.`
    };
  }
  return {
    status: 'warning',
    badgeColor: 'warning',
    title: 'Policy Exception Pending Approval',
    description: `${ex.exception_number} (${getExceptionStatusLabel(st)}) is awaiting approval.`
  };
});
const approvalBlockedReason = computed(() => {
  if (!isApprovalBlockedByException.value) return '';
  if (!linkedException.value) {
    return 'Create a Policy Exception inside Requisition Lines before approving this requisition.';
  }
  return `Policy Exception ${linkedException.value.exception_number} (${getExceptionStatusLabel(linkedException.value.policy_exception_status_lookup_value_id)}) must be approved first.`;
});

const gatedResolutionOptions = computed(() =>
  resolutionOptions.map((opt) => ({
    ...opt,
    label:
      opt.value === 'approved' && isApprovalBlockedByException.value
        ? `${opt.label} (Policy Exception Required)`
        : opt.label,
    disabled: opt.value === 'approved' && isApprovalBlockedByException.value
  }))
);

const isDecisionSubmitDisabled = computed(
  () => isApprovalBlockedByException.value && (!resolution.value || resolution.value === 'approved')
);

const showExceptionDrawer = ref(false);
const exceptionDrawerError = ref('');
const exceptionForm = ref({
  exception_type_lookup_value_id: 'over_budget' as PolicyExceptionType,
  requested_amount: 0,
  available_amount: '' as string | number,
  budget_line_id: '',
  expires_at: '',
  justification: ''
});

const openExceptionDrawer = () => {
  if (!requisition.value) return;
  exceptionDrawerError.value = '';
  exceptionForm.value = {
    exception_type_lookup_value_id: overBudgetFlag.value ? 'over_budget' : 'unplanned_purchase',
    requested_amount: requisition.value.estimated_total,
    available_amount: breachedAvailableAmount.value !== null ? breachedAvailableAmount.value : '',
    budget_line_id: requisition.value.budget_commitment_id || '',
    expires_at: '',
    justification: ''
  };
  showExceptionDrawer.value = true;
};

const openFullExceptionForm = () => {
  if (!requisition.value) return;
  showExceptionDrawer.value = false;
  router.push({
    path: '/procurement/policy-exceptions/create',
    query: {
      prId: String(requisition.value.id),
      type: exceptionForm.value.exception_type_lookup_value_id,
      requested: String(exceptionForm.value.requested_amount || requisition.value.estimated_total),
      ...(exceptionForm.value.available_amount !== ''
        ? { available: String(exceptionForm.value.available_amount) }
        : {})
    }
  });
};

const saveExceptionFromDrawer = (submitNow: boolean) => {
  const pr = requisition.value;
  if (!pr) return;
  if (!exceptionForm.value.justification.trim()) {
    exceptionDrawerError.value = 'Provide a clear justification for this policy exception.';
    return;
  }
  exceptionDrawerError.value = '';
  const now = new Date();
  const stamp = `${now.toISOString().split('T')[0]} ${now.toTimeString().slice(0, 5)}`;
  const newId = Math.max(0, ...policyExceptionsStore.value.map((p) => p.id)) + 1;
  const exNo = generateExceptionNumber();

  policyExceptionsStore.value.unshift({
    id: newId,
    uuid: `pex-${newId}`,
    exception_number: exNo,
    exception_type_lookup_value_id: exceptionForm.value.exception_type_lookup_value_id,
    source_kind: 'requisition',
    purchase_requisition_id: pr.id,
    rfq_id: null,
    purchase_order_id: null,
    source_document_number: pr.requisition_number,
    source_document_title: pr.title,
    requested_amount: Number(exceptionForm.value.requested_amount) || pr.estimated_total,
    available_amount:
      exceptionForm.value.available_amount === '' ? null : Number(exceptionForm.value.available_amount),
    currency_id: pr.currency_id,
    justification: exceptionForm.value.justification.trim(),
    expires_at: exceptionForm.value.expires_at || null,
    supplier_id: null,
    budget_line_id: exceptionForm.value.budget_line_id.trim() || null,
    entity_id: pr.entity_id,
    requester_name: requesterProfile.value.label,
    requester_role: requesterProfile.value.role,
    requester_avatar: requesterProfile.value.avatar || '',
    submitted_at: stamp,
    approved_at: null,
    decision_note: '',
    policy_exception_status_lookup_value_id: submitNow ? 'submitted' : 'draft',
    state: 'active'
  });

  purchaseRequisitionStatusLogsStore.value.unshift({
    id: Date.now(),
    uuid: `prsl-${Date.now()}`,
    purchase_requisition_id: pr.id,
    from_status_lookup_value_id: status.value,
    to_status_lookup_value_id: status.value,
    changed_by: 'EMP-90',
    changed_by_name: 'Yonas Alemu',
    changed_at: stamp,
    reason: `${submitNow ? 'Submitted' : 'Drafted'} Policy Exception ${exNo} (${getExceptionTypeLabel(exceptionForm.value.exception_type_lookup_value_id)}).`
  });

  showExceptionDrawer.value = false;
  toast.success(
    submitNow
      ? `Policy Exception ${exNo} submitted for approval.`
      : `Policy Exception ${exNo} saved as draft.`
  );
};

watch(
  isPostApprovalSourcing,
  (isApprovedSourcing) => {
    if (isApprovedSourcing) {
      isRailCollapsed.value = true;
    }
  }
);

const canDecide = computed(() =>
  ['submitted', 'under_review', 'on_hold'].includes(status.value)
);

// Approver live computed approved total (supports cutting approved_quantity per line)
const liveApprovedTotal = computed(() =>
  lines.value.reduce((sum, l) => {
    const qty = l.approved_quantity !== null ? l.approved_quantity : l.requested_quantity;
    return sum + qty * l.estimated_unit_price;
  }, 0)
);

const quantityCutDelta = computed(() => {
  if (!requisition.value) return 0;
  return liveApprovedTotal.value - requisition.value.estimated_total;
});

const handleLineApprovedQtyChange = (lineId: number, rawVal: string | number) => {
  const line = lines.value.find((l) => l.id === lineId);
  if (!line) return;
  if (rawVal === '' || rawVal === null || rawVal === undefined) {
    line.approved_quantity = null;
    return;
  }
  const num = Number(rawVal);
  if (Number.isNaN(num)) return;
  line.approved_quantity = num;
};

const submitDecision = () => {
  const pr = requisition.value;
  if (!pr) return;

  const errs: typeof decisionErrors.value = {};
  if (!resolution.value) errs.resolution = 'Resolution is required.';
  if (['returned', 'rejected', 'on_hold'].includes(resolution.value) && !remark.value.trim()) {
    errs.remark = 'A remark is required for this decision.';
  }
  decisionErrors.value = errs;
  if (Object.keys(errs).length > 0) {
    toast.error('Please review the decision fields.');
    return;
  }

  if (resolution.value === 'approved') {
    if (
      (overBudgetFlag.value || unplannedFlag.value) &&
      (!linkedException.value || linkedException.value.policy_exception_status_lookup_value_id !== 'approved')
    ) {
      toast.error(
        linkedException.value
          ? `Policy Exception ${linkedException.value.exception_number} must be approved before approving this requisition.`
          : 'An approved Policy Exception is required before approving an over-budget or unplanned requisition.'
      );
      return;
    }
    const outOfRangeLine = lines.value.find((l) => {
      const qty = l.approved_quantity ?? l.requested_quantity;
      return qty < 0 || qty > l.requested_quantity;
    });
    if (outOfRangeLine) {
      toast.error(
        `Line #${outOfRangeLine.line_number} approved quantity must be between 0 and ${outOfRangeLine.requested_quantity}.`
      );
      return;
    }
  }

  const now = new Date();
  const timestamp = `${now.toISOString().split('T')[0]} ${now.toTimeString().slice(0, 5)}`;
  const prevStatus = pr.requisition_status_lookup_value_id;
  const nextStatus = resolution.value as RequisitionStatus;
  pr.requisition_status_lookup_value_id = nextStatus;

  if (nextStatus === 'approved') {
    pr.approved_at = timestamp;
    pr.approved_total = liveApprovedTotal.value;
    lines.value.forEach((l) => {
      if (l.approved_quantity === null) l.approved_quantity = l.requested_quantity;
      l.requisition_line_status_lookup_value_id = l.approved_quantity > 0 ? 'approved' : 'rejected';
    });
  } else if (nextStatus === 'rejected') {
    pr.approved_total = 0;
    lines.value.forEach((l) => {
      l.approved_quantity = 0;
      l.requisition_line_status_lookup_value_id = 'rejected';
    });
  }

  purchaseRequisitionStatusLogsStore.value.unshift({
    id: Date.now(),
    uuid: `prsl-${Date.now()}`,
    purchase_requisition_id: pr.id,
    from_status_lookup_value_id: prevStatus,
    to_status_lookup_value_id: nextStatus,
    changed_by: 'EMP-90',
    changed_by_name: 'Yonas Alemu',
    changed_at: timestamp,
    reason: remark.value.trim() || `Marked as ${getRequisitionStatusLabel(nextStatus)}.`
  });

  toast.success(`${pr.requisition_number} updated to ${getRequisitionStatusLabel(nextStatus)}.`);
  resolution.value = '';
  remark.value = '';
  decisionErrors.value = {};
};

const latestDecisionLog = computed(() =>
  allLogs.value.find((l) =>
    ['approved', 'rejected', 'returned', 'on_hold'].includes(l.to_status_lookup_value_id)
  ) ?? null
);

const railStatusSummary = computed<ApprovalStatusSummary | null>(() => {
  const pr = requisition.value;
  if (!pr || canDecide.value) return null;

  if (['approved', 'converted', 'partially_converted', 'closed'].includes(status.value)) {
    const isPlanningNeed = pr.type_lookup_value_id === 'planning_need';
    return {
      variant: 'approved',
      sectionTitle:
        status.value === 'converted'
          ? isPlanningNeed
            ? 'Included in Procurement Plan'
            : 'Requisition Sourced'
          : isPlanningNeed
            ? 'Planning Need Approved'
            : 'Requisition Approved',
      sectionDescription: isPlanningNeed
        ? `Approved annual need of ${formatMoney(pr.approved_total || liveApprovedTotal.value, pr.currency_id)} is ready to be rolled into a Procurement Plan.`
        : `Approved total ${formatMoney(pr.approved_total || liveApprovedTotal.value, pr.currency_id)} is authorized for procurement sourcing.`,
      sealHeading: getRequisitionStatusLabel(status.value),
      sealMeta: pr.approved_at ? `Approved ${formatDisplayDate(pr.approved_at.slice(0, 10))}` : undefined,
      signatoryName: latestDecisionLog.value?.changed_by_name || 'Yonas Alemu',
      signatoryRole: 'Budget & Department Approver',
      quote: latestDecisionLog.value?.reason || undefined
    };
  }
  if (status.value === 'rejected' || status.value === 'cancelled') {
    return {
      variant: 'rejected',
      sectionTitle: `Requisition ${getRequisitionStatusLabel(status.value)}`,
      sectionDescription: 'No budget commitment or sourcing action is active for this request.',
      sealHeading: getRequisitionStatusLabel(status.value),
      sealMeta: latestDecisionLog.value
        ? formatDisplayDate(latestDecisionLog.value.changed_at.slice(0, 10))
        : undefined,
      signatoryName: latestDecisionLog.value?.changed_by_name || 'Yonas Alemu',
      signatoryRole: 'Budget & Department Approver',
      quote: latestDecisionLog.value?.reason || undefined
    };
  }
  if (status.value === 'returned') {
    return {
      variant: 'returned',
      sectionTitle: 'Returned for Revision',
      sectionDescription: 'Requester must adjust quantities or justification and resubmit for approval.',
      sealHeading: 'Revision Requested',
      sealMeta: latestDecisionLog.value
        ? `Returned ${formatDisplayDate(latestDecisionLog.value.changed_at.slice(0, 10))}`
        : undefined,
      signatoryName: latestDecisionLog.value?.changed_by_name || 'Yonas Alemu',
      signatoryRole: 'Budget & Department Approver',
      quote: latestDecisionLog.value?.reason || undefined
    };
  }
  return {
    variant: 'waiting',
    sectionTitle: 'Approver Decision',
    sectionDescription: 'Submit this draft requisition to initiate department and budget approval.',
    sealHeading: 'Draft Requisition'
  };
});

const approvalSteps = computed<ApprovalWorkflowStep[]>(() => {
  const pr = requisition.value;
  const s = status.value;
  const isApproved = ['approved', 'partially_converted', 'converted', 'closed'].includes(s);
  const isRejected = s === 'rejected' || s === 'cancelled';
  const isSubmitted = s !== 'draft';

  return [
    {
      id: 'submit',
      title: 'Requester Submission',
      subtitle: `${requesterProfile.value.label} (${requesterProfile.value.role})`,
      timestamp: pr?.submitted_at ? formatDisplayDate(pr.submitted_at.slice(0, 10)) : 'Pending submission',
      state: isSubmitted ? 'done' : 'active'
    },
    {
      id: 'dept-review',
      title: 'Department & Budget Approval',
      subtitle: isApproved
        ? `Approved by ${latestDecisionLog.value?.changed_by_name || 'Yonas Alemu'}`
        : isRejected
          ? `Declined by ${latestDecisionLog.value?.changed_by_name || 'Yonas Alemu'}`
          : 'Awaiting approver decision',
      timestamp: pr?.approved_at ? formatDisplayDate(pr.approved_at.slice(0, 10)) : undefined,
      remarks:
        overBudgetFlag.value || unplannedFlag.value
          ? linkedException.value
            ? `Covered by ${linkedException.value.exception_number} (${linkedException.value.policy_exception_status_lookup_value_id})`
            : 'Policy exception required before final commitment'
          : undefined,
      state: isApproved ? 'done' : isRejected ? 'error' : isSubmitted ? 'active' : 'queued'
    },
    {
      id: 'sourcing',
      title: 'Buyer Assignment & Sourcing',
      subtitle: pr?.assigned_buyer_employee_id
        ? `Assigned to ${getBuyerLabel(pr.assigned_buyer_employee_id)}`
        : 'Awaiting buyer assignment',
      timestamp:
        s === 'converted'
          ? 'Converted to RFQ / PO'
          : pr?.assigned_at
            ? formatDisplayDate(pr.assigned_at.slice(0, 10))
            : undefined,
      state: s === 'converted' || s === 'closed' ? 'done' : isApproved ? 'active' : 'queued'
    }
  ];
});

// ─── Buyer Assignment (Post-Approval) ────────────────────────────────────────
const selectedBuyer = ref(requisition.value?.assigned_buyer_employee_id ?? 'EMP-88');
const buyerNote = ref(requisition.value?.assignment_note ?? '');

watch(
  requisition,
  (pr) => {
    if (pr) {
      selectedBuyer.value = pr.assigned_buyer_employee_id ?? 'EMP-88';
      buyerNote.value = pr.assignment_note ?? '';
    }
  },
  { immediate: true }
);

const assignBuyer = () => {
  if (!requisition.value || !selectedBuyer.value) return;
  const now = new Date();
  requisition.value.assigned_buyer_employee_id = selectedBuyer.value;
  requisition.value.assigned_at = `${now.toISOString().split('T')[0]} ${now.toTimeString().slice(0, 5)}`;
  requisition.value.assignment_note = buyerNote.value;
  toast.success(`Assigned to ${getBuyerLabel(selectedBuyer.value)}.`);
};

// ─── Activity Log Filtering (Figma 10679:31692) ──────────────────────────────
const logFilter = ref<'all' | 'approvals'>('all');
const visibleLogs = computed(() =>
  logFilter.value === 'all'
    ? allLogs.value
    : allLogs.value.filter((l) => ['approved', 'rejected', 'returned'].includes(l.to_status_lookup_value_id))
);

const logFilterMenu = computed<DropdownMenuItem[]>(() => [
  { key: 'sec', sectionLabel: 'Filter Events' },
  {
    key: 'all',
    label: 'All Status Events',
    selected: logFilter.value === 'all',
    onClick: () => (logFilter.value = 'all')
  },
  {
    key: 'approvals',
    label: 'Approval Decisions Only',
    selected: logFilter.value === 'approvals',
    onClick: () => (logFilter.value = 'approvals')
  }
]);

const logMoreMenu = computed<DropdownMenuItem[]>(() => [
  {
    key: 'copy',
    label: 'Copy Requisition Number',
    icon: Copy,
    onClick: () => {
      if (requisition.value) {
        navigator.clipboard?.writeText(requisition.value.requisition_number);
        toast.info(`Copied ${requisition.value.requisition_number}.`);
      }
    }
  },
  { key: 'div', divider: true },
  {
    key: 'reset',
    label: 'Reset Filter',
    icon: RotateCcw,
    disabled: logFilter.value === 'all',
    onClick: () => (logFilter.value = 'all')
  }
]);
</script>

<template>
  <div class="detail-page">
    <!-- Transparent Top Breadcrumb Bar (Status Badge Sealed at Breadcrumb End) -->
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template v-if="requisition" #badge>
          <BaseBadge :color="getRequisitionStatusColor(status)" size="sm">
            {{ getRequisitionStatusLabel(status) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>
      <div
        v-if="
          requisition &&
          (isPostApprovalSourcing ||
            (requisition.type_lookup_value_id === 'planning_need' && openPlanningNeedCount > 0))
        "
        class="top-bar-actions"
      >
        <AppButton
          v-if="requisition.type_lookup_value_id === 'planning_need' && openPlanningNeedCount > 0"
          variant="primary"
          size="sm"
          @click="
            router.push({
              path: '/procurement/plans/create',
              query: { fromPlanningNeedId: String(requisition.id) }
            })
          "
        >
          <template #icon-left><ClipboardList :size="15" /></template>
          Add to Procurement Plan
        </AppButton>
        <template v-if="isPostApprovalSourcing">
          <AppButton
            v-if="openLineIds.length > 0"
            variant="secondary-gray"
            size="sm"
            @click="
              router.push({
                path: '/procurement/demand-consolidation/create',
                query: { lines: openLineIds.join(',') }
              })
            "
          >
            <template #icon-left><Layers :size="15" /></template>
            Create Consolidation
          </AppButton>
          <AppButton
            v-if="openLineIds.length > 0"
            variant="secondary-gray"
            size="sm"
            @click="
              router.push({
                path: '/procurement/rfqs/create',
                query: { prId: String(requisition.id) }
              })
            "
          >
            <template #icon-left><Send :size="15" /></template>
            Convert to RFQ
          </AppButton>
          <AppButton
            variant="primary"
            size="sm"
            @click="toast.info('Ready for Section #6 Direct Purchase Order conversion.')"
          >
            <template #icon-left><ShoppingCart :size="15" /></template>
            Create Direct PO
          </AppButton>
        </template>
      </div>
    </div>

    <div v-if="!requisition" class="detail-card empty-detail-card">
      <p class="empty-title">Purchase requisition not found</p>
      <p class="empty-sub">The requested requisition does not exist in the current store.</p>
    </div>

    <div v-else class="detail-layout" :class="{ 'rail-collapsed': isRailCollapsed }">
      <!-- ═════════ LEFT DOSSIER COLUMN ═════════ -->
      <div class="dossier-column">
        <!-- Card 1: Compact Hero Identity Card -->
        <div class="detail-card hero-card">
          <div class="hero-top-row">
            <div class="hero-left">
              <BaseAvatar
                :src="requesterProfile.avatar"
                :name="requesterProfile.label"
                :placeholder="!requesterProfile.avatar"
                size="lg"
                bordered
              />
              <div class="hero-identity">
                <div class="hero-title-row">
                  <h2 class="hero-title">{{ requisition.title }}</h2>
                  <BaseBadge
                    v-if="requisition.urgency_lookup_value_id !== 'normal'"
                    :color="getUrgencyBadgeColor(requisition.urgency_lookup_value_id)"
                    size="sm"
                  >
                    {{ getUrgencyLabel(requisition.urgency_lookup_value_id) }}
                  </BaseBadge>
                </div>
                <span class="hero-meta">
                  {{ requesterProfile.label }} · {{ getDepartmentLabel(requisition.organization_unit_id) }} · {{ getEntityLabel(requisition.entity_id) }}
                </span>
              </div>
            </div>

            <div class="hero-right">
              <div class="hero-meta-grid">
                <div class="meta-pair">
                  <span class="meta-label">Total</span>
                  <span class="meta-value meta-value-accent">
                    <MoneyValue :value="formatMoney(requisition.approved_total || liveApprovedTotal, requisition.currency_id)" />
                  </span>
                </div>
                <div class="meta-pair">
                  <span class="meta-label">Required</span>
                  <span class="meta-value">{{ formatDisplayDate(requisition.required_date) }}</span>
                </div>
                <div class="meta-pair">
                  <span class="meta-label">Type</span>
                  <span class="meta-value">{{ getRequisitionTypeLabel(requisition.type_lookup_value_id) }}</span>
                </div>
              </div>
            </div>
          </div>

          <div v-if="stripHtml(requisition.justification)" class="hero-justification-strip">
            <span class="hero-justification-label">Justification</span>
            <p class="hero-justification-text">{{ stripHtml(requisition.justification) }}</p>
          </div>
        </div>

        <!-- Post-Approval Collapsible Buyer Assignment Card -->
        <BaseCollapsible
          v-if="isPostApprovalSourcing"
          v-model="isBuyerAssignOpen"
          title="Assigned Buyer"
          surface="card"
          radius="lg"
        >
          <div class="buyer-assign-stack">
            <div class="buyer-assign-row">
              <FormSelect
                v-model="selectedBuyer"
                label="Assigned Buyer"
                placeholder="Select Buyer"
                :options="buyerOptions"
              />
            </div>
            <FormRichText
              v-model="buyerNote"
              label="Assignment Note"
              minHeight="140px"
              :max-length="3000"
            />
          </div>
          <div class="buyer-assign-footer">
            <AppButton variant="secondary-gray" size="sm" @click="assignBuyer">
              <template #icon-left><UserCheck :size="15" /></template>
              Update Assignment
            </AppButton>
          </div>
        </BaseCollapsible>

        <!-- Card 2 (TOP — Approver Priority): Requisition Lines & Policy Exception -->
        <div class="detail-card table-card">
          <div class="card-heading table-heading">
            <h3 class="card-title">Requisition Lines ({{ lines.length }})</h3>
            <p class="card-subtitle">
              {{
                canDecide
                  ? 'Click any line to inspect technical specs, or adjust Approved Qty before deciding.'
                  : 'Click any line to view specifications and conversion progress.'
              }}
            </p>
          </div>

          <!-- Policy Exception Gate Banner (Inside Requisition Lines) -->
          <div v-if="needsPolicyException" class="lines-alert-pad">
            <BaseAlert
              type="subtle"
              :status="exceptionAlertMeta.status"
              :title="exceptionAlertMeta.title"
              :description="exceptionAlertMeta.description"
            >
              <template #title-badge>
                <BaseBadge :color="exceptionAlertMeta.badgeColor" size="sm">
                  {{ overBudgetFlag ? 'Over Budget' : 'Unplanned' }}
                </BaseBadge>
              </template>
              <template #button>
                <AppButton
                  v-if="linkedException"
                  variant="secondary-gray"
                  size="sm"
                  @click="router.push(`/procurement/policy-exceptions/${linkedException.id}`)"
                >
                  Open {{ linkedException.exception_number }}
                  <template #icon-right><ExternalLink :size="14" /></template>
                </AppButton>
                <AppButton
                  v-else
                  variant="secondary-gray"
                  size="sm"
                  @click="openExceptionDrawer"
                >
                  <template #icon-left><Plus :size="14" /></template>
                  Create Policy Exception
                </AppButton>
              </template>
            </BaseAlert>
          </div>

          <div class="table-scroll-wrap">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-seq">No.</th>
                  <th>Item</th>
                  <th>Coverage</th>
                  <th class="th-right">Requested</th>
                  <th class="th-right">Unit Price</th>
                  <th class="th-right">Approved Qty</th>
                  <th class="th-right">Est. Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                <template v-for="line in lines" :key="line.id">
                  <tr
                    class="erp-row erp-row--clickable"
                    :class="{ 'is-expanded': expandedLineId === line.id }"
                    @click="toggleLineSpec(line.id)"
                  >
                    <td class="td-seq">{{ line.line_number }}</td>
                    <td>
                      <div class="item-name-inline">
                        <ChevronDown
                          v-if="expandedLineId === line.id"
                          :size="14"
                          class="row-chevron"
                        />
                        <ChevronRight
                          v-else
                          :size="14"
                          class="row-chevron"
                        />
                        <div class="cell-stack">
                          <span class="cell-primary">{{ stripHtml(line.description) }}</span>
                          <span class="cell-sub">{{ getCategoryLabel(line.procurement_category_id) }}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <BaseBadge :color="line.procurement_plan_version_line_id ? 'blue' : 'warning'" size="sm">
                        {{ line.procurement_plan_version_line_id ? 'Planned' : 'Unplanned' }}
                      </BaseBadge>
                    </td>
                    <td class="td-right">
                      <span class="numeric-cell">{{ line.requested_quantity }} {{ line.measurement_id || '' }}</span>
                    </td>
                    <td class="td-right">
                      <span class="numeric-cell">
                        <MoneyValue :value="formatMoney(line.estimated_unit_price, requisition.currency_id)" />
                      </span>
                    </td>
                    <td class="td-right" @click.stop>
                      <div v-if="canDecide" class="inline-qty-wrap">
                        <FormInput
                          :modelValue="line.approved_quantity ?? line.requested_quantity"
                          type="number"
                          :min="0"
                          :max="line.requested_quantity"
                          :step="1"
                          @update:modelValue="(val) => handleLineApprovedQtyChange(line.id, val)"
                        />
                      </div>
                      <span v-else class="numeric-cell">
                        {{ line.approved_quantity !== null ? `${line.approved_quantity} ${line.measurement_id || ''}` : '—' }}
                      </span>
                    </td>
                    <td class="td-right">
                      <span class="numeric-cell">
                        <MoneyValue :value="formatMoney(line.estimated_amount, requisition.currency_id)" />
                      </span>
                    </td>
                    <td>
                      <BaseBadge :color="getLineStatusColor(line.requisition_line_status_lookup_value_id)" size="sm">
                        {{ getLineStatusLabel(line.requisition_line_status_lookup_value_id) }}
                      </BaseBadge>
                    </td>
                  </tr>
                  <tr v-if="expandedLineId === line.id" class="line-spec-detail-row">
                    <td colspan="8" class="line-spec-detail-cell">
                      <div class="line-spec-grid">
                        <div class="line-spec-item line-spec-item--wide">
                          <span class="detail-label">Specification</span>
                          <span class="line-spec-text">
                            {{ stripHtml(line.specification) || 'No technical specification noted.' }}
                          </span>
                        </div>
                        <div class="line-spec-item">
                          <span class="detail-label">Plan Line</span>
                          <span class="line-spec-text">
                            {{ line.procurement_plan_version_line_id ? getPlanLineLabel(line.procurement_plan_version_line_id) : 'Not linked to plan' }}
                          </span>
                        </div>
                        <div class="line-spec-item">
                          <span class="detail-label">Budget Line</span>
                          <span class="line-spec-text">
                            {{ line.budget_line_id ? getBudgetLineLabel(line.budget_line_id) : 'Not specified' }}
                          </span>
                        </div>
                        <div class="line-spec-item">
                          <span class="detail-label">Cost Center</span>
                          <span class="line-spec-text">
                            {{ line.cost_center_dimension_id ? getCostCenterLabel(line.cost_center_dimension_id) : '—' }}
                          </span>
                        </div>
                        <div class="line-spec-item">
                          <span class="detail-label">Project Dimension</span>
                          <span class="line-spec-text">
                            {{ getProjectLabel(line.project_dimension_id) }}
                          </span>
                        </div>
                        <div class="line-spec-item">
                          <span class="detail-label">Delivery Location</span>
                          <span class="line-spec-text">
                            {{ line.location_id ? getLocationLabel(line.location_id) : getLocationLabel(requisition.delivery_location_id) }}
                          </span>
                        </div>
                        <div class="line-spec-item">
                          <span class="detail-label">Line Required Date</span>
                          <span class="line-spec-text">
                            {{ formatDisplayDate(line.required_date || requisition.required_date) }}
                          </span>
                        </div>
                        <div class="line-spec-item">
                          <span class="detail-label">Stock Conversion</span>
                          <span class="line-spec-text">
                            {{ line.conversion_factor || 1 }} × {{ line.measurement_id || '' }} →
                            {{ line.requested_stock_quantity ?? (line.requested_quantity * (line.conversion_factor || 1)) }}
                            {{ line.stock_measurement_id || line.measurement_id || '' }}
                          </span>
                        </div>
                        <div class="line-spec-item">
                          <span class="detail-label">Evidence at Submit</span>
                          <span class="line-spec-text">
                            <template v-if="line.on_hand_at_request !== null || line.budget_available_at_request !== null">
                              <template v-if="line.on_hand_at_request !== null">
                                Stock {{ line.on_hand_at_request }} / On Order {{ line.on_order_at_request ?? 0 }}
                              </template>
                              <template v-if="line.on_hand_at_request !== null && line.budget_available_at_request !== null"> · </template>
                              <template v-if="line.budget_available_at_request !== null">
                                Avail. <MoneyValue :value="formatMoney(line.budget_available_at_request, requisition.currency_id)" />
                              </template>
                            </template>
                            <template v-else>—</template>
                          </span>
                        </div>
                        <div class="line-spec-item">
                          <span class="detail-label">Converted</span>
                          <span class="line-spec-text">
                            {{ line.converted_quantity }} {{ line.measurement_id || '' }}
                            <template v-if="line.cancelled_quantity > 0">
                              ({{ line.cancelled_quantity }} cancelled)
                            </template>
                          </span>
                        </div>
                      </div>
                    </td>
                  </tr>
                </template>
              </tbody>
            </table>
          </div>

          <div v-if="quantityCutDelta !== 0" class="table-footer-delta">
            <BaseAlert
              type="subtle"
              status="info"
              title="Approver Quantity Adjustment"
            >
              Approved total differs from the requested estimate by
              <strong><MoneyValue :value="formatMoney(quantityCutDelta, requisition.currency_id)" /></strong>.
            </BaseAlert>
          </div>
        </div>

        <!-- Card 3: Collapsible Requisition Overview (Collapsed by default below Lines, title only) -->
        <BaseCollapsible
          v-model="isOverviewOpen"
          title="Requisition Overview"
          surface="card"
          radius="lg"
        >
          <div class="detail-grid-3">
            <div class="detail-field">
              <span class="detail-label">Estimated Total</span>
              <span class="detail-value"><MoneyValue :value="formatMoney(requisition.estimated_total, requisition.currency_id)" /></span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Approved Total</span>
              <span class="detail-value detail-value-accent">
                <MoneyValue :value="formatMoney(requisition.approved_total || liveApprovedTotal, requisition.currency_id)" />
              </span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Purchase Method</span>
              <span class="detail-value">{{ getMethodLabel(requisition.purchase_method_id) }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Category</span>
              <span class="detail-value">{{ getCategoryLabel(requisition.procurement_category_id) }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Procurement Unit</span>
              <span class="detail-value">{{ getUnitLabel(requisition.procurement_unit_id) }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Assigned Buyer</span>
              <span class="detail-value">{{ getBuyerLabel(requisition.assigned_buyer_employee_id) }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Delivery Location</span>
              <span class="detail-value">{{ getLocationLabel(requisition.delivery_location_id) }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Origin</span>
              <span class="detail-value">{{ getOriginLabel(requisition.origin_lookup_value_id) }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Fiscal Year</span>
              <span class="detail-value">{{ getFiscalYearLabel(requisition.fiscal_year_id) }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Demand Source</span>
              <span class="detail-value">
                {{ getRequisitionSourceLabel(requisition.source_lookup_value_id) }}
                <template v-if="requisition.source_reference"> · {{ requisition.source_reference }}</template>
              </span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Service Owner</span>
              <span class="detail-value">
                {{
                  requisition.service_owner_employee_id
                    ? getEmployeeProfile(requisition.service_owner_employee_id).label
                    : 'Not applicable'
                }}
              </span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Budget Commitment</span>
              <span class="detail-value">{{ requisition.budget_commitment_id || 'Pending approval' }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Consolidation Worksheet</span>
              <button
                v-if="linkedConsolidation"
                type="button"
                class="detail-link-btn"
                @click="router.push(`/procurement/demand-consolidation/${linkedConsolidation.id}`)"
              >
                {{ linkedConsolidation.code }} — {{ linkedConsolidation.name }}
              </button>
              <span v-else class="detail-value">Not consolidated</span>
            </div>
            <div v-if="requisition.submitted_at" class="detail-field">
              <span class="detail-label">Submitted On</span>
              <span class="detail-value">{{ formatDisplayDate(requisition.submitted_at.slice(0, 10)) }}</span>
            </div>
            <div v-if="requisition.approved_at" class="detail-field">
              <span class="detail-label">Approved On</span>
              <span class="detail-value">{{ formatDisplayDate(requisition.approved_at.slice(0, 10)) }}</span>
            </div>
            <div v-if="requisition.assigned_at" class="detail-field">
              <span class="detail-label">Buyer Assigned On</span>
              <span class="detail-value">{{ formatDisplayDate(requisition.assigned_at.slice(0, 10)) }}</span>
            </div>
          </div>
        </BaseCollapsible>

        <!-- Card 4: Collapsible Justification & Notes (Collapsed by default) -->
        <BaseCollapsible
          v-model="isJustificationOpen"
          title="Business Justification & Notes"
          surface="card"
          radius="lg"
        >
          <p class="detail-description">
            {{ stripHtml(requisition.justification) || 'No business justification documented.' }}
          </p>
          <p v-if="stripHtml(requisition.notes)" class="detail-notes-sub">
            <strong>Additional Notes:</strong> {{ stripHtml(requisition.notes) }}
          </p>
          <p v-if="stripHtml(requisition.assignment_note)" class="detail-notes-sub">
            <strong>Assignment Note:</strong> {{ stripHtml(requisition.assignment_note) }}
          </p>
        </BaseCollapsible>

        <!-- Bottom Transparent-Canvas Activity Log (Figma 10679:31692) -->
        <section class="activity-log-section">
          <div class="activity-header-row">
            <h3 class="activity-section-title">Activity Log</h3>
            <div class="activity-header-actions">
              <BaseDropdownMenu :items="logFilterMenu" minWidth="200px">
                <template #trigger="{ isOpen, toggle }">
                  <AppButton
                    variant="secondary-gray"
                    size="sm"
                    :iconOnly="true"
                    :active="isOpen || logFilter !== 'all'"
                    title="Filter activity"
                    @click.stop="toggle"
                  >
                    <Filter :size="16" />
                  </AppButton>
                </template>
              </BaseDropdownMenu>

              <BaseDropdownMenu :items="logMoreMenu" minWidth="210px">
                <template #trigger="{ isOpen, toggle }">
                  <AppButton
                    variant="secondary-gray"
                    size="sm"
                    :iconOnly="true"
                    :active="isOpen"
                    title="Activity actions"
                    @click.stop="toggle"
                  >
                    <MoreVertical :size="16" />
                  </AppButton>
                </template>
              </BaseDropdownMenu>
            </div>
          </div>

          <div v-if="visibleLogs.length === 0" class="activity-empty-state">
            No status transitions match the selected filter.
          </div>

          <div v-else class="activity-timeline">
            <div v-for="(log, idx) in visibleLogs" :key="log.id" class="activity-row">
              <div class="timeline-track">
                <span :class="['timeline-dot', { latest: idx === 0 }]"></span>
                <span v-if="idx < visibleLogs.length - 1" class="timeline-line"></span>
              </div>
              <div class="activity-body">
                <p class="activity-text">
                  <strong>{{ log.changed_by_name }}</strong> moved status to
                  <strong>{{ getRequisitionStatusLabel(log.to_status_lookup_value_id) }}</strong>
                  — {{ log.reason }}
                </p>
                <span class="activity-time">{{ formatDisplayDate(log.changed_at.slice(0, 10)) }}</span>
              </div>
            </div>
          </div>
        </section>
      </div>

      <!-- ═════════ RIGHT APPROVAL WORKFLOW RAIL (Shared QMT ApprovalWorkflowRail) ═════════ -->
      <ApprovalWorkflowRail
        v-model:collapsed="isRailCollapsed"
        v-model:resolution="resolution"
        v-model:remark="remark"
        :canDecide="canDecide"
        decisionTitle="Approver Decision"
        decisionDescription="Adjust line quantities if needed before submitting your decision."
        :resolutionOptions="gatedResolutionOptions"
        resolutionPlaceholder="Select Resolution"
        :resolutionError="decisionErrors.resolution"
        :remarkError="decisionErrors.remark"
        :submitDisabled="isDecisionSubmitDisabled"
        :submitDisabledReason="approvalBlockedReason"
        :statusSummary="railStatusSummary"
        stepsTitle="Approval Steps"
        stepsSubtitle="Department, budget, and sourcing sign-off trail."
        :steps="approvalSteps"
        @submit="submitDecision"
      />
    </div>

    <!-- Bottom Drawer: Create Policy Exception (Full-Width Sheet, Centered 720px Column) -->
    <BaseDrawer
      :show="Boolean(showExceptionDrawer && requisition && !linkedException)"
      position="bottom"
      height="92vh"
      max-height="92vh"
      title="Create Policy Exception"
      :subtitle="
        requisition
          ? `Linked to ${requisition.requisition_number} · ${requisition.title}`
          : ''
      "
      :show-full-form="true"
      full-form-label="Open Full Form"
      close-label="Close policy exception drawer"
      :body-padding="false"
      @close="showExceptionDrawer = false"
      @open-full-form="openFullExceptionForm"
    >
      <template #badge>
        <BaseBadge color="warning" size="sm">
          {{ overBudgetFlag ? 'Over Budget' : 'Unplanned' }}
        </BaseBadge>
      </template>

      <div v-if="requisition" class="pex-drawer-scroll">
        <div class="pex-drawer-stack">
          <!-- Neutral Summary Card (Matching QMT Subtle Surface) -->
          <div class="pex-summary-card">
            <div class="pex-summary-top">
              <div class="pex-summary-id">
                <BaseAvatar
                  :src="requesterProfile.avatar"
                  :name="requesterProfile.label"
                  size="sm"
                  bordered
                />
                <div>
                  <div class="pex-summary-title">{{ requisition.title }}</div>
                  <div class="pex-summary-sub">
                    {{ requisition.requisition_number }} · {{ requesterProfile.label }} · {{ getDepartmentLabel(requisition.organization_unit_id) }}
                  </div>
                </div>
              </div>
            </div>
            <div class="pex-summary-metrics">
              <div class="meta-pair">
                <span class="meta-label">Requested Total</span>
                <span class="meta-value meta-value-accent">
                  <MoneyValue :value="formatMoney(requisition.estimated_total, requisition.currency_id)" />
                </span>
              </div>
              <div class="meta-pair">
                <span class="meta-label">Available Budget</span>
                <span class="meta-value">
                  <MoneyValue :value="breachedAvailableAmount !== null ? formatMoney(breachedAvailableAmount, requisition.currency_id) : 'Not budgeted'" />
                </span>
              </div>
              <div class="meta-pair">
                <span class="meta-label">Trigger</span>
                <span class="meta-value">{{ overBudgetFlag ? 'Over Budget' : 'Unplanned Purchase' }}</span>
              </div>
            </div>
          </div>

          <!-- Create New Policy Exception Form -->
          <div class="pex-form-grid">
            <FormSelect
              v-model="exceptionForm.exception_type_lookup_value_id"
              label="Exception Type"
              :options="policyExceptionTypeOptions"
              required
            />
            <FormInput
              v-model="exceptionForm.budget_line_id"
              label="Budget Line Ref"
              placeholder="e.g. BL-6204"
            />
            <FormInput
              v-model.number="exceptionForm.requested_amount"
              type="number"
              :label="`Requested Amount (${requisition.currency_id})`"
              :min="0"
              required
            />
            <FormInput
              v-model="exceptionForm.available_amount"
              type="number"
              :label="`Available Budget (${requisition.currency_id})`"
              placeholder="Leave blank if unplanned"
              :min="0"
            />
            <FormInput
              v-model="exceptionForm.expires_at"
              type="date"
              label="Expires On (Optional)"
              hint="Leave empty to apply only to this requisition."
            />
          </div>

          <FormTextarea
            v-model="exceptionForm.justification"
            label="Business Justification"
            placeholder="Explain why this budget overrun or unplanned purchase is necessary..."
            :rows="4"
            required
            :error="exceptionDrawerError"
            @update:model-value="exceptionDrawerError = ''"
          />
        </div>
      </div>

      <template #footer-left>
        <AppButton variant="secondary-gray" size="sm" @click="saveExceptionFromDrawer(false)">
          Save Draft
        </AppButton>
      </template>

      <template #footer>
        <AppButton variant="secondary-gray" size="sm" @click="showExceptionDrawer = false">
          Cancel
        </AppButton>
        <AppButton
          variant="primary"
          size="sm"
          @click="saveExceptionFromDrawer(true)"
        >
          <template #icon-left><ShieldAlert :size="15" /></template>
          Submit Exception
        </AppButton>
      </template>
    </BaseDrawer>
  </div>
</template>

<style scoped>
.detail-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.detail-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.detail-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 324px;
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
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.empty-sub {
  margin: 6px 0 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

/* Compact Hero Card */
.hero-card {
  padding: 14px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.hero-top-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.hero-justification-strip {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding-top: 10px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.hero-justification-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.hero-justification-text {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.5;
  color: var(--alias-color-text-secondary, #404040);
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

.hero-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.hero-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  line-height: 1.3;
  color: var(--alias-color-text-secondary, #404040);
}

.hero-code,
.hero-meta {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.hero-right {
  display: flex;
  align-items: center;
  gap: 16px;
}

.hero-badges {
  display: flex;
  align-items: center;
  gap: 8px;
}

.hero-meta-grid {
  display: flex;
  gap: 20px;
}

.meta-pair {
  display: flex;
  flex-direction: column;
  gap: 1px;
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

.meta-value-accent {
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-weight: 600;
}

.lines-alert-pad {
  padding: 0 20px 14px;
}

.table-scroll-wrap {
  width: 100%;
  overflow-x: auto;
}

.erp-row--clickable {
  cursor: pointer;
}

.item-name-inline {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.row-chevron {
  color: var(--alias-color-icon-tertiary, #737373);
  flex-shrink: 0;
}

.line-spec-detail-row:hover {
  background-color: transparent !important;
}

.line-spec-detail-cell {
  background-color: var(--alias-color-background-primary, #fafafa);
  padding: 12px 20px 14px 44px !important;
  height: auto !important;
}

.line-spec-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px 20px;
}

.line-spec-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.line-spec-item--wide {
  grid-column: 1 / -1;
}

.line-spec-text {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 1.45;
  color: var(--alias-color-text-secondary, #404040);
}

/* Policy Exception Bottom Drawer (Centered Concise Stack) */
.pex-drawer-scroll {
  flex: 1;
  overflow-y: auto;
  width: 100%;
  padding: 24px 28px 36px;
}

.pex-drawer-stack {
  width: 100%;
  max-width: 720px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.pex-summary-card {
  padding: 16px 20px;
  border-radius: 12px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.pex-summary-id {
  display: flex;
  align-items: center;
  gap: 10px;
}

.pex-summary-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.pex-summary-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.pex-summary-metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.pex-justification-box {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-top: 12px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.pex-form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 720px) {
  .pex-form-grid,
  .pex-summary-metrics,
  .line-spec-grid {
    grid-template-columns: 1fr;
  }
}

/* Blueprint Cards */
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
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.card-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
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

.detail-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.detail-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.detail-value-accent {
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-weight: 600;
}

.policy-warning-banner {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 16px;
  background-color: var(--alias-color-background-warning-surface, #fffbeb);
  border: 1px solid var(--alias-color-border-warning, #ffd230);
  border-radius: 12px;
}

.warning-icon {
  color: var(--alias-color-icon-warning, #e17100);
  flex-shrink: 0;
}

.warning-body {
  flex: 1;
}

.warning-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 2px;
}

.warning-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.warning-desc {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

/* Table Card */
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
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
  text-align: left;
  white-space: nowrap;
}

.erp-table thead th.th-seq {
  position: sticky;
  left: 0;
  z-index: 4;
  background-color: var(--alias-color-background-primary, #fafafa);
  padding-left: 24px;
  width: 64px;
}

.erp-table thead th.th-right {
  text-align: left;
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
  position: sticky;
  left: 0;
  z-index: 3;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  padding-left: 24px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.erp-row:hover td.td-seq {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.erp-table tbody td.td-right {
  text-align: left;
}

.cell-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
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

.cell-muted {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
}

.numeric-cell {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.inline-qty-wrap {
  width: 112px;
  margin-left: auto;
  text-align: left;
}

.table-footer-delta {
  padding: 16px 24px 20px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.delta-banner {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 16px;
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  border: 1px solid var(--alias-color-border-brand-subtle, #bddbfa);
  border-radius: 12px;
}

.delta-icon {
  color: var(--alias-color-text-brand-primary, #0b529c);
  margin-top: 2px;
  flex-shrink: 0;
}

.delta-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.delta-text {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
}

/* Buyer Handoff */
.handoff-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.handoff-buttons {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.detail-link-btn {
  padding: 0;
  border: none;
  background: transparent;
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  text-align: left;
  cursor: pointer;
}

.detail-link-btn:hover {
  text-decoration: underline;
}

.buyer-assign-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.buyer-assign-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.buyer-assign-footer {
  display: flex;
  justify-content: flex-end;
}

/* Collapsible Accordion Card */
.accordion-card {
  overflow: hidden;
}

.card-accordion-header {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 4px;
  padding: 16px 24px;
  cursor: pointer;
  user-select: none;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  transition: background-color 0.15s ease;
}

.card-accordion-header.is-collapsed {
  border-bottom: none;
}

.card-accordion-header:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.card-accordion-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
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
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.6;
  color: var(--alias-color-text-secondary, #404040);
}

.detail-notes-sub {
  margin: 12px 0 0;
  padding-top: 12px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.5;
  color: var(--alias-color-text-tertiary, #737373);
}

.detail-notes-sub strong {
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 600;
}

/* Transparent-Canvas Activity Log (Figma 10679:31692) */
.activity-log-section {
  background: transparent;
  padding: 4px 0;
}

.activity-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.activity-section-title {
  margin: 0;
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.activity-header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.activity-empty-state {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
  padding: 12px 0;
}

.activity-timeline {
  display: flex;
  flex-direction: column;
}

.activity-row {
  display: flex;
  gap: 16px;
}

.timeline-track {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 12px;
  padding-top: 8px;
}

.timeline-dot {
  width: 5px;
  height: 5px;
  border-radius: 9999px;
  background: var(--alias-color-icon-tertiary, #737373);
  flex-shrink: 0;
}

.timeline-dot.latest {
  background: var(--alias-color-icon-secondary, #404040);
}

.timeline-line {
  width: 1px;
  flex: 1;
  min-height: 28px;
  background: var(--alias-color-background-tertiary, #e5e5e5);
  margin: 8px 0;
}

.activity-body {
  flex: 1;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 18px;
}

.activity-text {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.activity-text strong {
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 500;
}

.activity-time {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
}

@media (max-width: 1150px) {
  .detail-layout,
  .detail-layout.rail-collapsed {
    grid-template-columns: 1fr;
  }
  .detail-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .buyer-assign-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .detail-grid-3 {
    grid-template-columns: 1fr;
  }
}
</style>
