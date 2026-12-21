<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Edit2,
  Plus,
  Ban,
  Check,
  X,
  PenTool,
  Eye,
  MoreVertical,
  Printer,
  RefreshCw,
  Filter
} from 'lucide-vue-next';
import { useToast } from '../../composables/useToast';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge, { type BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDrawer from '../../components/common/overlays/BaseDrawer.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import ApprovalWorkflowRail, {
  type ApprovalWorkflowStep,
  type ApprovalResolutionOption
} from '../../components/common/workflow/ApprovalWorkflowRail.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import FormCheckboxCard from '../../components/common/forms/FormCheckboxCard.vue';
import { getSupplierLogoUrl } from './supplierData';
import {
  procurementContractsStore,
  type ContractAmendmentType,
  type ContractTerminationReason,
  type SignatureMethod,
  type ProcurementContractLineRecord,
  type ContractMilestoneRecord,
  type ContractAmendmentRecord,
  type ProcurementContractClauseRecord,
  type ProcurementContractSignatoryRecord,
  contractAmendmentTypeOptions,
  contractTerminationReasonOptions,
  signatureMethodOptions,
  getContractCurrentValue,
  getContractConsumedValue,
  getContractRetentionHeld,
  getAmendmentCumulativeVariancePercent,
  decideContractApproval,
  createContractAmendment,
  approveAndSignAmendment,
  terminateProcurementContract,
  formatCurrency,
  formatNumber,
  formatDisplayDate,
  formatContractTypeLabel,
  formatContractStatusLabel,
  formatTerminationReasonLabel,
  formatMilestoneStatusLabel,
  formatAmendmentTypeLabel,
  formatAmendmentStatusLabel,
  formatSignatureMethodLabel,
  getContractStatusBadgeColor,
  getMilestoneStatusBadgeColor,
  getAmendmentStatusBadgeColor,
  todayIso
} from './contractGuaranteeClaimData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { confirmAction } = useConfirmDelete();

const contractId = computed(() => Number(route.params.id));
const contract = computed(
  () => procurementContractsStore.value.find((c) => c.id === contractId.value) ?? null
);

// ─── Reactive UI State (Declared First to Prevent TDZ) ──────────────────────
const railCollapsed = ref(false);
const approvalResolution = ref<'approve' | 'return' | 'reject'>('approve');
const approvalRemark = ref('');
const remarkError = ref<string | undefined>(undefined);

const milestonesOpen = ref(false);
const amendmentsOpen = ref(false);
const clausesOpen = ref(false);
const signatoriesOpen = ref(false);
const activityFilter = ref<'all' | 'approval' | 'amendment' | 'signature'>('all');

// Right Slide-Over Inspector Drawer (unified surface for rich child record inspection)
type DrawerTarget =
  | { kind: 'line'; data: ProcurementContractLineRecord }
  | { kind: 'milestone'; data: ContractMilestoneRecord }
  | { kind: 'amendment'; data: ContractAmendmentRecord }
  | { kind: 'clause'; data: ProcurementContractClauseRecord }
  | { kind: 'signatory'; data: ProcurementContractSignatoryRecord };

const showInspectorDrawer = ref(false);
const drawerTarget = ref<DrawerTarget | null>(null);

const openInspector = (target: DrawerTarget) => {
  drawerTarget.value = target;
  showInspectorDrawer.value = true;
};

const drawerTitle = computed(() => {
  const t = drawerTarget.value;
  if (!t) return 'Record Details';
  if (t.kind === 'line') return t.data.description;
  if (t.kind === 'milestone') return t.data.name;
  if (t.kind === 'amendment') return `Amendment #${t.data.amendment_number}`;
  if (t.kind === 'clause') return `${t.data.clause_number} — ${t.data.title}`;
  return t.data.signer_name;
});

const drawerBadge = computed<{ label: string; color: BadgeColor } | null>(() => {
  const t = drawerTarget.value;
  if (!t) return null;
  if (t.kind === 'line') return { label: `Line #${t.data.line_number}`, color: 'blue' };
  if (t.kind === 'milestone') {
    return {
      label: formatMilestoneStatusLabel(t.data.status),
      color: getMilestoneStatusBadgeColor(t.data.status)
    };
  }
  if (t.kind === 'amendment') {
    return {
      label: formatAmendmentStatusLabel(t.data.status),
      color: getAmendmentStatusBadgeColor(t.data.status)
    };
  }
  if (t.kind === 'clause') {
    return t.data.is_modified
      ? { label: 'Modified', color: 'warning' }
      : t.data.procurement_clause_id
        ? { label: 'Standard', color: 'indigo' }
        : { label: 'Special', color: 'blue' };
  }
  return t.data.signed_at
    ? { label: 'Signed', color: 'success' }
    : { label: 'Pending', color: 'warning' };
});

// Operational Modals
const showAmendmentModal = ref(false);
const amendForm = ref({
  amendment_type: 'value' as ContractAmendmentType,
  value_after: 0,
  effective_from: todayIso(),
  reason: '',
  add_clause: false,
  clause_number: '',
  clause_title: '',
  clause_body: ''
});
const amendErrors = ref<{
  value_after?: string;
  effective_from?: string;
  reason?: string;
  clause_title?: string;
  clause_body?: string;
}>({});

const showTerminateModal = ref(false);
const terminateForm = ref({
  reason_type: 'non_performance' as ContractTerminationReason,
  reason_detail: ''
});
const terminateErrors = ref<{ reason_detail?: string }>({});

const showSignModal = ref(false);
const signingTarget = ref<ProcurementContractSignatoryRecord | null>(null);
const signForm = ref({
  signature_method: 'wet_ink' as SignatureMethod,
  signature_reference: ''
});

watch(
  contractId,
  () => {
    milestonesOpen.value = false;
    amendmentsOpen.value = false;
    clausesOpen.value = false;
    signatoriesOpen.value = false;
    activityFilter.value = 'all';
    approvalResolution.value = 'approve';
    approvalRemark.value = '';
    remarkError.value = undefined;
    showInspectorDrawer.value = false;
    showAmendmentModal.value = false;
    showTerminateModal.value = false;
    showSignModal.value = false;
  },
  { immediate: true }
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Procurement Contracts', to: '/procurement/contracts' },
  { label: contract.value?.contract_number || `Contract #${contractId.value}` }
]);

// ─── Derived Financial Metrics ──────────────────────────────────────────────
const currentValue = computed(() =>
  contract.value ? getContractCurrentValue(contract.value) : 0
);
const consumedValue = computed(() =>
  contract.value ? getContractConsumedValue(contract.value) : 0
);
const retentionHeld = computed(() =>
  contract.value ? getContractRetentionHeld(contract.value) : 0
);
const utilizationPct = computed(() =>
  currentValue.value > 0 ? Math.round((consumedValue.value / currentValue.value) * 100) : 0
);
const signedAmendmentsCount = computed(
  () =>
    (contract.value?.amendments || []).filter(
      (a) => a.status === 'signed' && a.state === 'active'
    ).length
);

// ─── Archetype 1 Rail Visibility & Operational Capabilities ───────────────────
const showApprovalRail = computed(() =>
  Boolean(
    contract.value &&
      contract.value.state === 'active' &&
      ['draft', 'under_negotiation', 'pending_signature'].includes(contract.value.status)
  )
);

const unsignedRequiredSignatoriesCount = computed(
  () =>
    (contract.value?.signatories || []).filter(
      (s) => s.state === 'active' && s.is_required && !s.signed_at
    ).length
);

const canRaiseAmendment = computed(() =>
  Boolean(
    contract.value &&
      contract.value.state === 'active' &&
      contract.value.status === 'active' &&
      !contract.value.amendments.some((a) => a.state === 'active' && a.status === 'submitted')
  )
);

const canRenewContract = computed(() =>
  Boolean(
    contract.value &&
      contract.value.state === 'active' &&
      ['active', 'expired'].includes(contract.value.status)
  )
);

const canTerminateContract = computed(() =>
  Boolean(
    contract.value &&
      contract.value.state === 'active' &&
      ['active', 'suspended'].includes(contract.value.status)
  )
);

const isTerminalContract = computed(() =>
  Boolean(
    contract.value &&
      (contract.value.state === 'inactive' ||
        ['closed', 'terminated', 'cancelled'].includes(contract.value.status))
  )
);

// Top-Right Operational Bar (Post-Approval Only; Clean while ApprovalWorkflowRail Active)
const operationalMoreMenuItems = computed<DropdownMenuItem[]>(() => {
  const c = contract.value;
  if (!c || showApprovalRail.value || isTerminalContract.value) return [];
  const items: DropdownMenuItem[] = [
    {
      key: 'print',
      label: 'Print Contract Summary',
      icon: Printer,
      onClick: () => window.print()
    }
  ];
  if (canRenewContract.value) {
    items.push({
      key: 'renew',
      label: 'Renew Contract',
      icon: RefreshCw,
      onClick: () => router.push(`/procurement/contracts/create?renewFrom=${c.id}`)
    });
  }
  if (canTerminateContract.value) {
    items.push(
      { key: 'div-term', label: '', divider: true },
      {
        key: 'terminate',
        label: 'Terminate Contract',
        icon: Ban,
        destructive: true,
        onClick: () => {
          terminateForm.value = { reason_type: 'non_performance', reason_detail: '' };
          terminateErrors.value = {};
          showTerminateModal.value = true;
        }
      }
    );
  }
  return items;
});

// ─── ApprovalWorkflowRail Configuration ─────────────────────────────────────
const contractResolutionOptions = computed<ApprovalResolutionOption[]>(() => [
  {
    value: 'approve',
    label:
      contract.value?.status === 'pending_signature'
        ? 'Approve & Place Contract In Effect'
        : 'Approve & Move to Pending Signature',
    requiresRemark: false
  },
  {
    value: 'return',
    label: 'Return for Negotiation',
    requiresRemark: true,
    remarkLabel: 'Return Reason',
    remarkPlaceholder: 'Specify clauses or terms requiring renegotiation...'
  },
  {
    value: 'reject',
    label: 'Cancel Contract',
    requiresRemark: true,
    remarkLabel: 'Cancellation Reason',
    remarkPlaceholder: 'Enter mandatory reason for cancelling this contract...'
  }
]);

const workflowSteps = computed<ApprovalWorkflowStep[]>(() => {
  if (!contract.value) return [];
  let foundPending = false;
  return (contract.value.approvals || []).map((a) => {
    let state: 'done' | 'active' | 'queued' | 'error' = 'queued';
    if (a.status === 'approved') state = 'done';
    else if (a.status === 'rejected' || a.status === 'returned') state = 'error';
    else if (!foundPending) {
      foundPending = true;
      state = 'active';
    }
    return {
      id: a.step_order,
      title: a.step_name,
      subtitle: `${a.approver_name} · ${a.approver_role}`,
      timestamp: a.decided_at ? formatDisplayDate(a.decided_at) : undefined,
      remarks: a.comment || undefined,
      state
    };
  });
});

const approvalSubmitLabel = computed(() => {
  if (approvalResolution.value === 'approve') {
    return contract.value?.status === 'pending_signature'
      ? 'Activate Contract'
      : 'Approve for Signature';
  }
  if (approvalResolution.value === 'return') return 'Return for Negotiation';
  return 'Cancel Contract';
});

const handleApprovalSubmit = () => {
  if (!contract.value) return;
  remarkError.value = undefined;
  const decision =
    approvalResolution.value === 'approve'
      ? 'approved'
      : approvalResolution.value === 'return'
        ? 'returned'
        : 'rejected';

  const res = decideContractApproval(contract.value.id, decision, approvalRemark.value);
  if (!res.ok) {
    remarkError.value = res.error;
    toast.error(res.error || 'Could not process decision.');
    return;
  }
  approvalRemark.value = '';
  toast.success(
    decision === 'approved'
      ? `${contract.value.contract_number} moved to ${formatContractStatusLabel(contract.value.status)}.`
      : decision === 'returned'
        ? `${contract.value.contract_number} returned for negotiation.`
        : `${contract.value.contract_number} cancelled.`
  );
};

// ─── Operational Actions (Amendments, Milestones, Signatures, Termination) ──
const previewCumulativeVariance = computed(() =>
  contract.value
    ? getAmendmentCumulativeVariancePercent(
        contract.value.contract_value,
        amendForm.value.value_after
      )
    : 0
);

const openAmendmentModal = () => {
  if (!contract.value) return;
  amendForm.value = {
    amendment_type: 'value',
    value_after: currentValue.value,
    effective_from: todayIso(),
    reason: '',
    add_clause: false,
    clause_number: `${(contract.value.clauses || []).length + 1}.1`,
    clause_title: '',
    clause_body: ''
  };
  amendErrors.value = {};
  showAmendmentModal.value = true;
};

const handleSaveAmendment = () => {
  if (!contract.value) return;
  const errs: typeof amendErrors.value = {};
  if (!Number.isFinite(amendForm.value.value_after) || amendForm.value.value_after < 0) {
    errs.value_after = 'Value after amendment must be 0 or greater.';
  }
  if (!amendForm.value.effective_from) errs.effective_from = 'Effective date is required.';
  if (!amendForm.value.reason.trim()) errs.reason = 'Amendment justification is required.';
  if (amendForm.value.add_clause) {
    if (!amendForm.value.clause_title.trim()) errs.clause_title = 'Clause title is required.';
    if (!amendForm.value.clause_body.trim()) errs.clause_body = 'Clause body is required.';
  }
  amendErrors.value = errs;
  if (Object.keys(errs).length > 0) return;

  const res = createContractAmendment({
    contractId: contract.value.id,
    amendmentType: amendForm.value.amendment_type,
    valueAfter: Number(amendForm.value.value_after),
    effectiveFrom: amendForm.value.effective_from,
    reason: amendForm.value.reason,
    clauseChange: amendForm.value.add_clause
      ? {
          clause_number: amendForm.value.clause_number,
          title: amendForm.value.clause_title,
          body: amendForm.value.clause_body
        }
      : null
  });
  if (!res.ok) {
    toast.error(res.error || 'Could not raise amendment.');
    return;
  }
  showAmendmentModal.value = false;
  amendmentsOpen.value = true;
  toast.success(`Submitted Amendment #${res.amendment?.amendment_number}.`);
};

const handleDecideAmendment = async (am: ContractAmendmentRecord, approve: boolean) => {
  if (!contract.value) return;
  const ok = await confirmAction({
    tone: approve ? 'success' : 'error',
    title: approve ? 'Approve and sign amendment?' : 'Reject contract amendment?',
    entityType: 'Contract Amendment',
    entityName: `Amendment #${am.amendment_number} (${formatCurrency(am.value_after, contract.value.currency_code)})`,
    message: approve
      ? 'Signing this amendment updates the contract’s current binding value.'
      : 'Rejected amendments remain in audit history and do not change contract value.',
    confirmLabel: approve ? 'Approve & Sign' : 'Reject'
  });
  if (!ok) return;
  const res = approveAndSignAmendment(contract.value.id, am.id, approve);
  if (!res.ok) {
    toast.error(res.error || 'Could not update amendment.');
    return;
  }
  toast.success(
    approve
      ? `Amendment #${am.amendment_number} signed and applied.`
      : `Amendment #${am.amendment_number} rejected.`
  );
};

const handleAcceptMilestone = async (m: ContractMilestoneRecord) => {
  if (!contract.value || m.status === 'accepted') return;
  const ok = await confirmAction({
    tone: 'success',
    title: 'Accept contract milestone?',
    entityType: 'Contract Milestone',
    entityName: `${m.name} (${formatCurrency(m.milestone_value, contract.value.currency_code)})`,
    message: m.is_payment_trigger
      ? 'Accepting this payment-trigger milestone permits supplier invoicing for its accepted value.'
      : 'This marks the milestone deliverable formally accepted.',
    confirmLabel: 'Accept Milestone'
  });
  if (!ok) return;
  m.status = 'accepted';
  m.actual_date = todayIso();
  m.accepted_value = m.milestone_value;
  toast.success(`Accepted milestone "${m.name}".`);
};

const openSignModal = (sig: ProcurementContractSignatoryRecord) => {
  signingTarget.value = sig;
  signForm.value = {
    signature_method: sig.signature_method || 'wet_ink',
    signature_reference:
      sig.signature_reference || `SIG-${new Date().getFullYear()}-${contract.value?.id || 0}-${sig.signing_order}`
  };
  showSignModal.value = true;
};

const handleSaveSignature = () => {
  const sig = signingTarget.value;
  if (!sig) return;
  sig.signature_method = signForm.value.signature_method;
  sig.signature_reference = signForm.value.signature_reference.trim() || `SIG-${Date.now()}`;
  sig.signed_at = new Date().toISOString();
  showSignModal.value = false;
  toast.success(`Recorded signature for ${sig.signer_name}.`);
};

const handleConfirmTerminate = () => {
  if (!contract.value) return;
  if (!terminateForm.value.reason_detail.trim()) {
    terminateErrors.value = { reason_detail: 'Termination justification detail is required.' };
    return;
  }
  const res = terminateProcurementContract(
    contract.value.id,
    terminateForm.value.reason_type,
    terminateForm.value.reason_detail
  );
  if (!res.ok) {
    toast.error(res.error || 'Could not terminate contract.');
    return;
  }
  showTerminateModal.value = false;
  toast.warning(`${contract.value.contract_number} terminated.`);
};

// ─── Row Kebab Menus for Flush Tables ───────────────────────────────────────
const getLineRowActions = (line: ProcurementContractLineRecord): DropdownMenuItem[] => [
  {
    key: 'inspect',
    label: 'View',
    icon: Eye,
    onClick: () => openInspector({ kind: 'line', data: line })
  }
];

const getMilestoneRowActions = (m: ContractMilestoneRecord): DropdownMenuItem[] => [
  {
    key: 'inspect',
    label: 'View',
    icon: Eye,
    onClick: () => openInspector({ kind: 'milestone', data: m })
  },
  ...(contract.value?.status === 'active' && m.status !== 'accepted' && m.status !== 'cancelled'
    ? [
        {
          key: 'accept',
          label: 'Accept',
          icon: Check,
          onClick: () => handleAcceptMilestone(m)
        }
      ]
    : [])
];

const getAmendmentRowActions = (am: ContractAmendmentRecord): DropdownMenuItem[] => [
  {
    key: 'inspect',
    label: 'View',
    icon: Eye,
    onClick: () => openInspector({ kind: 'amendment', data: am })
  },
  ...(am.status === 'submitted' && contract.value?.status === 'active'
    ? [
        {
          key: 'sign',
          label: 'Approve & Sign',
          icon: Check,
          onClick: () => handleDecideAmendment(am, true)
        },
        {
          key: 'reject',
          label: 'Reject',
          icon: X,
          destructive: true,
          onClick: () => handleDecideAmendment(am, false)
        }
      ]
    : [])
];

const getClauseRowActions = (cl: ProcurementContractClauseRecord): DropdownMenuItem[] => [
  {
    key: 'inspect',
    label: 'View',
    icon: Eye,
    onClick: () => openInspector({ kind: 'clause', data: cl })
  }
];

const getSignatoryRowActions = (sig: ProcurementContractSignatoryRecord): DropdownMenuItem[] => [
  {
    key: 'inspect',
    label: 'View',
    icon: Eye,
    onClick: () => openInspector({ kind: 'signatory', data: sig })
  },
  ...(!sig.signed_at &&
  contract.value &&
  ['draft', 'under_negotiation', 'pending_signature'].includes(contract.value.status)
    ? [
        {
          key: 'sign',
          label: 'Record Signature',
          icon: PenTool,
          onClick: () => openSignModal(sig)
        }
      ]
    : [])
];

// ─── Transparent-Canvas Activity Log (Figma 10679:31692) ────────────────────
interface ActivityEntry {
  id: string;
  category: 'approval' | 'amendment' | 'signature';
  actor: string;
  text: string;
  date: string;
}

const activityEntries = computed<ActivityEntry[]>(() => {
  const c = contract.value;
  if (!c) return [];
  const entries: ActivityEntry[] = [];

  for (const am of [...(c.amendments || [])]) {
    entries.push({
      id: `am-${am.id}`,
      category: 'amendment',
      actor: am.amended_by,
      text: `${formatAmendmentStatusLabel(am.status)} Amendment #${am.amendment_number} (${formatAmendmentTypeLabel(am.amendment_type)}): ${am.reason}`,
      date: am.signed_at || am.effective_from
    });
  }

  for (const sig of [...(c.signatories || [])].reverse()) {
    if (!sig.signed_at) continue;
    entries.push({
      id: `sig-${sig.id}`,
      category: 'signature',
      actor: sig.signer_name,
      text: `signed via ${formatSignatureMethodLabel(sig.signature_method)} (${sig.signature_reference || 'Recorded'})`,
      date: sig.signed_at
    });
  }

  for (const ap of [...(c.approvals || [])].reverse()) {
    if (ap.status === 'pending') continue;
    entries.push({
      id: `ap-${ap.step_order}`,
      category: 'approval',
      actor: ap.approver_name,
      text: `${ap.status} ${ap.step_name}${ap.comment ? ` — ${ap.comment}` : ''}`,
      date: ap.decided_at || c.effective_from
    });
  }

  if (entries.length === 0) {
    entries.push({
      id: 'init',
      category: 'approval',
      actor: c.contract_owner_name,
      text: `drafted ${c.contract_number} (${formatContractStatusLabel(c.status)}).`,
      date: c.effective_from
    });
  }
  return entries;
});

const filteredActivityLogs = computed(() =>
  activityFilter.value === 'all'
    ? activityEntries.value
    : activityEntries.value.filter((e) => e.category === activityFilter.value)
);

const activityFilterMenuItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'all',
    label: activityFilter.value === 'all' ? 'All Activity ✓' : 'All Activity',
    onClick: () => {
      activityFilter.value = 'all';
    }
  },
  {
    key: 'approval',
    label: activityFilter.value === 'approval' ? 'Approvals ✓' : 'Approvals',
    onClick: () => {
      activityFilter.value = 'approval';
    }
  },
  {
    key: 'amendment',
    label: activityFilter.value === 'amendment' ? 'Amendments ✓' : 'Amendments',
    onClick: () => {
      activityFilter.value = 'amendment';
    }
  },
  {
    key: 'signature',
    label: activityFilter.value === 'signature' ? 'Signatures ✓' : 'Signatures',
    onClick: () => {
      activityFilter.value = 'signature';
    }
  }
]);

const activityMoreMenuItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'reset',
    label: 'Reset Filter',
    disabled: activityFilter.value === 'all',
    onClick: () => {
      activityFilter.value = 'all';
    }
  },
  {
    key: 'print-log',
    label: 'Print Activity Log',
    icon: Printer,
    onClick: () => window.print()
  }
]);
</script>

<template>
  <div v-if="contract" class="detail-page">
    <!-- Transparent Breadcrumb Bar (Clean during Approval; Operational Actions once Active) -->
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <BaseBadge :color="getContractStatusBadgeColor(contract.status)" size="sm">
            {{ formatContractStatusLabel(contract.status) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div v-if="!showApprovalRail && !isTerminalContract" class="top-actions">
        <BaseDropdownMenu
          v-if="operationalMoreMenuItems.length > 0"
          :items="operationalMoreMenuItems"
          align="right"
          minWidth="210px"
        >
          <template #trigger="{ toggle }">
            <AppButton
              variant="secondary-gray"
              size="sm"
              :iconOnly="true"
              aria-label="More actions"
              @click="toggle"
            >
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <AppButton
          v-if="canRaiseAmendment"
          variant="primary"
          size="sm"
          @click="openAmendmentModal"
        >
          <template #icon-left><Plus :size="15" /></template>
          Raise Amendment
        </AppButton>
      </div>
    </div>

    <!-- Layout: Two-Column Split during Approval; Full-Width Dossier once Executed -->
    <div
      class="detail-layout"
      :class="{
        'detail-layout--split': showApprovalRail,
        'detail-layout--collapsed': showApprovalRail && railCollapsed
      }"
    >
      <div class="dossier-column">
        <!-- CARD 1: Compact Hero, Contextual Alerts & 6-Field Contract Summary -->
        <section class="detail-card">
          <div class="hero-header">
            <BaseAvatar
              :src="getSupplierLogoUrl(contract.supplier_id, contract.supplier_name)"
              :name="contract.supplier_name"
              size="lg"
              status="company"
              :bordered="true"
              :placeholder="!getSupplierLogoUrl(contract.supplier_id, contract.supplier_name)"
            />
            <div class="hero-body">
              <div class="hero-title-row">
                <h1 class="hero-title">{{ contract.supplier_name }}</h1>
                <BaseBadge color="indigo" size="sm">
                  {{ formatContractTypeLabel(contract.contract_type) }}
                </BaseBadge>
              </div>
              <div class="hero-meta-row">
                <span class="tabular-nums">{{ contract.contract_number }}</span>
                <span>{{ contract.title }}</span>
                <button
                  v-if="contract.parent_contract_id && contract.parent_contract_number"
                  type="button"
                  class="inline-link tabular-nums"
                  @click="router.push(`/procurement/contracts/${contract.parent_contract_id}`)"
                >
                  Renews {{ contract.parent_contract_number }}
                </button>
                <span>{{ contract.procurement_category_name }}</span>
                <span>Owner: {{ contract.contract_owner_name }}</span>
              </div>
            </div>
          </div>

          <!-- Contextual Nested Alerts -->
          <div
            v-if="
              contract.status === 'draft' ||
              (contract.status === 'pending_signature' && unsignedRequiredSignatoriesCount > 0) ||
              contract.status === 'terminated' ||
              contract.status === 'cancelled' ||
              contract.status === 'suspended'
            "
            class="alert-stack"
          >
            <BaseAlert
              v-if="contract.status === 'draft'"
              type="subtle"
              status="info"
              title="Draft Contract Pending Legal Review"
              description="Finalize lines, milestones, clauses, and signatories before moving to signature."
            >
              <template #title-badge>
                <BaseBadge color="blue" size="sm">Editable</BaseBadge>
              </template>
              <template #button>
                <AppButton
                  variant="secondary-gray"
                  size="sm"
                  @click="router.push(`/procurement/contracts/${contract.id}/edit`)"
                >
                  <template #icon-left><Edit2 :size="14" /></template>
                  Edit Draft
                </AppButton>
              </template>
            </BaseAlert>

            <BaseAlert
              v-if="contract.status === 'pending_signature' && unsignedRequiredSignatoriesCount > 0"
              type="subtle"
              status="warning"
              :title="`${unsignedRequiredSignatoriesCount} Required Signatory(ies) Pending`"
              description="Record all required supplier and witness signatures in Signatories before activating this contract."
            >
              <template #title-badge>
                <BaseBadge color="warning" size="sm">Signatures Required</BaseBadge>
              </template>
              <template #button>
                <AppButton variant="secondary-gray" size="sm" @click="signatoriesOpen = true">
                  Open Signatories
                </AppButton>
              </template>
            </BaseAlert>

            <BaseAlert
              v-if="contract.status === 'terminated'"
              type="subtle"
              status="error"
              :title="`Terminated — ${formatTerminationReasonLabel(contract.termination_reason_lookup_value_id)}`"
              :description="`${contract.termination_reason || 'Contract formally terminated.'} (Terminated ${formatDisplayDate(contract.terminated_at)})`"
            >
              <template #title-badge>
                <BaseBadge color="error" size="sm">Terminated</BaseBadge>
              </template>
            </BaseAlert>

            <BaseAlert
              v-if="contract.status === 'cancelled'"
              type="subtle"
              status="error"
              title="Contract Cancelled"
              description="This contract was cancelled before activation and cannot generate orders or amendments."
            >
              <template #title-badge>
                <BaseBadge color="error" size="sm">Cancelled</BaseBadge>
              </template>
            </BaseAlert>

            <BaseAlert
              v-if="contract.status === 'suspended'"
              type="subtle"
              status="warning"
              title="Contract Suspended"
              description="Execution against this contract is currently suspended."
            >
              <template #title-badge>
                <BaseBadge color="warning" size="sm">Suspended</BaseBadge>
              </template>
            </BaseAlert>
          </div>

          <!-- 6-Field Contract Summary Grid -->
          <div class="meta-grid">
            <div class="meta-cell">
              <span class="meta-label">Current Value</span>
              <span class="meta-value tabular-nums">
                <MoneyValue :value="formatCurrency(currentValue, contract.currency_code)" />
              </span>
              <span class="meta-sub tabular-nums">
                {{
                  signedAmendmentsCount > 0
                    ? `Signed ${formatCurrency(contract.contract_value, contract.currency_code)} · ${signedAmendmentsCount} amend.`
                    : 'Original signed value'
                }}
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Consumed Value</span>
              <span class="meta-value tabular-nums">
                <MoneyValue :value="formatCurrency(consumedValue, contract.currency_code)" /> ({{ utilizationPct }}%)
              </span>
              <span class="meta-sub tabular-nums">
                {{ contract.lines.length }} {{ contract.lines.length === 1 ? 'line' : 'lines' }}
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Retention &amp; Advance</span>
              <span class="meta-value tabular-nums">
                <MoneyValue :value="formatCurrency(retentionHeld, contract.currency_code)" /> held
              </span>
              <span class="meta-sub tabular-nums">
                {{
                  contract.advance_amount > 0
                    ? `Advance ${formatCurrency(contract.advance_amount, contract.currency_code)}`
                    : contract.retention_percent
                      ? `${contract.retention_percent}% retention`
                      : 'No retention'
                }}
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Validity Window</span>
              <span class="meta-value tabular-nums">
                {{ formatDisplayDate(contract.effective_from) }} →
                {{ formatDisplayDate(contract.effective_to) }}
              </span>
              <span class="meta-sub">
                {{
                  contract.auto_renew
                    ? `Auto-renew (${contract.renewal_notice_days || 0}d notice)`
                    : 'Fixed term'
                }}
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Defect Liability</span>
              <span class="meta-value tabular-nums">
                {{
                  contract.defect_liability_days
                    ? `${contract.defect_liability_days} days`
                    : 'None'
                }}
              </span>
              <span class="meta-sub tabular-nums">
                {{
                  contract.defect_liability_ends_at
                    ? `Ends ${formatDisplayDate(contract.defect_liability_ends_at)}`
                    : '—'
                }}
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Payment &amp; Unit</span>
              <span class="meta-value">{{ contract.payment_term_name || 'Standard' }}</span>
              <span class="meta-sub">{{ contract.procurement_unit_name }}</span>
            </div>
          </div>
        </section>

        <!-- CARD 2: Flush Contract Lines Table (Edge-to-Edge) -->
        <section class="detail-card detail-card--flush">
          <div class="card-header-bar">
            <h2 class="card-title">Contract Lines</h2>
            <span class="card-note tabular-nums">
              {{ contract.lines.length }} {{ contract.lines.length === 1 ? 'line' : 'lines' }}
            </span>
          </div>

          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Item / Scope</th>
                  <th class="th-num">Qty</th>
                  <th class="th-num">Unit Price</th>
                  <th class="th-num">Consumed</th>
                  <th class="th-num">Line Value</th>
                  <th class="th-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="contract.lines.length === 0">
                  <td colspan="6" class="empty-table-cell">No contract lines defined.</td>
                </tr>
                <tr
                  v-for="line in contract.lines"
                  :key="line.id"
                  class="erp-row"
                  @click="openInspector({ kind: 'line', data: line })"
                >
                  <td class="td-lead">
                    <div class="lead-stack">
                      <span class="cell-primary">{{ line.description }}</span>
                      <span class="cell-sub tabular-nums">
                        Line #{{ line.line_number }} · {{ line.measurement_unit }}
                        <template v-if="line.lead_time_days">
                          · {{ line.lead_time_days }}d lead
                        </template>
                      </span>
                    </div>
                  </td>
                  <td class="td-num cell-nowrap tabular-nums">
                    {{
                      line.contracted_quantity !== null
                        ? `${formatNumber(line.contracted_quantity)} ${line.measurement_unit}`
                        : 'Rate Only'
                    }}
                  </td>
                  <td class="td-num cell-nowrap tabular-nums">
                    <MoneyValue :value="line.unit_price !== null ? formatCurrency(line.unit_price, contract.currency_code) : '—'" />
                  </td>
                  <td class="td-num cell-nowrap tabular-nums">
                    <MoneyValue :value="formatCurrency(line.consumed_value, contract.currency_code)" />
                  </td>
                  <td class="td-num td-amount cell-nowrap tabular-nums">
                    <MoneyValue :value="formatCurrency(line.line_value, contract.currency_code)" />
                  </td>
                  <td class="td-actions" @click.stop>
                    <BaseDropdownMenu :items="getLineRowActions(line)" align="right" minWidth="168px">
                      <template #trigger="{ toggle }">
                        <button
                          type="button"
                          class="btn-action-dots"
                          title="Line Actions"
                          aria-label="Line actions"
                          @click.stop="toggle"
                        >
                          <MoreVertical :size="18" />
                        </button>
                      </template>
                    </BaseDropdownMenu>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- COLLAPSIBLE 1: Milestones (Collapsed by Default, Flush Table) -->
        <BaseCollapsible
          v-model="milestonesOpen"
          title="Contract Milestones"
          :default-open="false"
          flush
          radius="md"
        >
          <template #header-right>
            <span class="collapsible-note tabular-nums">
              {{ contract.milestones.length }}
              {{ contract.milestones.length === 1 ? 'milestone' : 'milestones' }}
            </span>
          </template>

          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Milestone</th>
                  <th>Planned Date</th>
                  <th class="th-num">Value</th>
                  <th class="th-num">Accepted</th>
                  <th>Status</th>
                  <th class="th-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="contract.milestones.length === 0">
                  <td colspan="6" class="empty-table-cell">No milestones configured.</td>
                </tr>
                <tr
                  v-for="m in contract.milestones"
                  :key="m.id"
                  class="erp-row"
                  @click="openInspector({ kind: 'milestone', data: m })"
                >
                  <td class="td-lead">
                    <div class="lead-stack">
                      <span class="cell-primary">{{ m.name }}</span>
                      <span class="cell-sub">{{ m.deliverable }}</span>
                    </div>
                  </td>
                  <td class="cell-nowrap tabular-nums">{{ formatDisplayDate(m.planned_date) }}</td>
                  <td class="td-num td-amount cell-nowrap tabular-nums">
                    <MoneyValue :value="formatCurrency(m.milestone_value, contract.currency_code)" />
                  </td>
                  <td class="td-num cell-nowrap tabular-nums">
                    <MoneyValue :value="formatCurrency(m.accepted_value, contract.currency_code)" />
                  </td>
                  <td class="cell-nowrap">
                    <BaseBadge :color="getMilestoneStatusBadgeColor(m.status)" size="sm">
                      {{ formatMilestoneStatusLabel(m.status) }}
                    </BaseBadge>
                  </td>
                  <td class="td-actions" @click.stop>
                    <BaseDropdownMenu
                      :items="getMilestoneRowActions(m)"
                      align="right"
                      minWidth="180px"
                    >
                      <template #trigger="{ toggle }">
                        <button
                          type="button"
                          class="btn-action-dots"
                          title="Milestone Actions"
                          aria-label="Milestone actions"
                          @click.stop="toggle"
                        >
                          <MoreVertical :size="18" />
                        </button>
                      </template>
                    </BaseDropdownMenu>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </BaseCollapsible>

        <!-- COLLAPSIBLE 2: Amendments (Collapsed by Default, Flush Table) -->
        <BaseCollapsible
          v-model="amendmentsOpen"
          title="Contract Amendments"
          :default-open="false"
          flush
          radius="md"
        >
          <template #header-right>
            <span class="collapsible-note tabular-nums">
              {{ contract.amendments.length }}
              {{ contract.amendments.length === 1 ? 'amendment' : 'amendments' }}
            </span>
          </template>

          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Amendment</th>
                  <th>Effective</th>
                  <th class="th-num">Before</th>
                  <th class="th-num">After</th>
                  <th>Status</th>
                  <th class="th-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="contract.amendments.length === 0">
                  <td colspan="6" class="empty-table-cell">No amendments recorded.</td>
                </tr>
                <tr
                  v-for="am in contract.amendments"
                  :key="am.id"
                  class="erp-row"
                  @click="openInspector({ kind: 'amendment', data: am })"
                >
                  <td class="td-lead">
                    <div class="lead-stack">
                      <span class="cell-primary tabular-nums">
                        Amendment #{{ am.amendment_number }} ·
                        {{ formatAmendmentTypeLabel(am.amendment_type) }}
                      </span>
                      <span class="cell-sub cell-truncate">{{ am.reason }}</span>
                    </div>
                  </td>
                  <td class="cell-nowrap tabular-nums">
                    {{ formatDisplayDate(am.effective_from) }}
                  </td>
                  <td class="td-num cell-nowrap tabular-nums">
                    <MoneyValue :value="formatCurrency(am.value_before, contract.currency_code)" />
                  </td>
                  <td class="td-num td-amount cell-nowrap tabular-nums">
                    <MoneyValue :value="formatCurrency(am.value_after, contract.currency_code)" />
                  </td>
                  <td class="cell-nowrap">
                    <BaseBadge :color="getAmendmentStatusBadgeColor(am.status)" size="sm">
                      {{ formatAmendmentStatusLabel(am.status) }}
                    </BaseBadge>
                  </td>
                  <td class="td-actions" @click.stop>
                    <BaseDropdownMenu
                      :items="getAmendmentRowActions(am)"
                      align="right"
                      minWidth="180px"
                    >
                      <template #trigger="{ toggle }">
                        <button
                          type="button"
                          class="btn-action-dots"
                          title="Amendment Actions"
                          aria-label="Amendment actions"
                          @click.stop="toggle"
                        >
                          <MoreVertical :size="18" />
                        </button>
                      </template>
                    </BaseDropdownMenu>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </BaseCollapsible>

        <!-- COLLAPSIBLE 3: Agreed Clauses (Collapsed by Default, Flush Table) -->
        <BaseCollapsible
          v-model="clausesOpen"
          title="Agreed Clauses"
          :default-open="false"
          flush
          radius="md"
        >
          <template #header-right>
            <span class="collapsible-note tabular-nums">
              {{ contract.clauses.length }}
              {{ contract.clauses.length === 1 ? 'clause' : 'clauses' }}
            </span>
          </template>

          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Clause</th>
                  <th>Library Ref</th>
                  <th>Origin</th>
                  <th class="th-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="contract.clauses.length === 0">
                  <td colspan="4" class="empty-table-cell">No clauses attached.</td>
                </tr>
                <tr
                  v-for="cl in contract.clauses"
                  :key="cl.id"
                  class="erp-row"
                  @click="openInspector({ kind: 'clause', data: cl })"
                >
                  <td class="td-lead">
                    <div class="lead-stack">
                      <span class="cell-primary">{{ cl.title }}</span>
                      <span class="cell-sub tabular-nums">Clause {{ cl.clause_number }}</span>
                    </div>
                  </td>
                  <td class="cell-nowrap tabular-nums">
                    {{ cl.procurement_clause_code || 'Special Condition' }}
                  </td>
                  <td class="cell-nowrap">
                    <BaseBadge
                      :color="
                        cl.is_modified ? 'warning' : cl.procurement_clause_id ? 'indigo' : 'blue'
                      "
                      size="sm"
                    >
                      {{
                        cl.is_modified
                          ? 'Modified'
                          : cl.procurement_clause_id
                            ? 'Standard'
                            : 'Special'
                      }}
                    </BaseBadge>
                  </td>
                  <td class="td-actions" @click.stop>
                    <BaseDropdownMenu
                      :items="getClauseRowActions(cl)"
                      align="right"
                      minWidth="170px"
                    >
                      <template #trigger="{ toggle }">
                        <button
                          type="button"
                          class="btn-action-dots"
                          title="Clause Actions"
                          aria-label="Clause actions"
                          @click.stop="toggle"
                        >
                          <MoreVertical :size="18" />
                        </button>
                      </template>
                    </BaseDropdownMenu>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </BaseCollapsible>

        <!-- COLLAPSIBLE 4: Signatories (Collapsed by Default, Flush Table) -->
        <BaseCollapsible
          v-model="signatoriesOpen"
          title="Contract Signatories"
          :default-open="false"
          flush
          radius="md"
        >
          <template #header-right>
            <span class="collapsible-note tabular-nums">
              {{ contract.signatories.filter((s) => Boolean(s.signed_at)).length }}/{{
                contract.signatories.length
              }}
              signed
            </span>
          </template>

          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Signatory</th>
                  <th>Side</th>
                  <th>Method</th>
                  <th>Signed Date</th>
                  <th>Status</th>
                  <th class="th-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="contract.signatories.length === 0">
                  <td colspan="6" class="empty-table-cell">No signatories listed.</td>
                </tr>
                <tr
                  v-for="sig in contract.signatories"
                  :key="sig.id"
                  class="erp-row"
                  @click="openInspector({ kind: 'signatory', data: sig })"
                >
                  <td class="td-lead">
                    <div class="lead-stack">
                      <span class="cell-primary">{{ sig.signer_name }}</span>
                      <span class="cell-sub">{{ sig.signer_title || 'Signatory' }}</span>
                    </div>
                  </td>
                  <td class="cell-nowrap">
                    {{ sig.side === 'supplier' ? 'Supplier' : 'Witness' }}
                  </td>
                  <td class="cell-nowrap">{{ formatSignatureMethodLabel(sig.signature_method) }}</td>
                  <td class="cell-nowrap tabular-nums">
                    {{ sig.signed_at ? formatDisplayDate(sig.signed_at) : '—' }}
                  </td>
                  <td class="cell-nowrap">
                    <BaseBadge :color="sig.signed_at ? 'success' : 'warning'" size="sm">
                      {{ sig.signed_at ? 'Signed' : 'Pending' }}
                    </BaseBadge>
                  </td>
                  <td class="td-actions" @click.stop>
                    <BaseDropdownMenu
                      :items="getSignatoryRowActions(sig)"
                      align="right"
                      minWidth="180px"
                    >
                      <template #trigger="{ toggle }">
                        <button
                          type="button"
                          class="btn-action-dots"
                          title="Signatory Actions"
                          aria-label="Signatory actions"
                          @click.stop="toggle"
                        >
                          <MoreVertical :size="18" />
                        </button>
                      </template>
                    </BaseDropdownMenu>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </BaseCollapsible>

        <!-- Transparent-Canvas Activity Log (Figma 10679:31692) -->
        <section class="activity-section">
          <div class="activity-header">
            <h2 class="activity-title">Activity Log</h2>
            <div class="activity-controls">
              <BaseDropdownMenu :items="activityFilterMenuItems" align="right" minWidth="180px">
                <template #trigger="{ toggle }">
                  <AppButton
                    variant="secondary-gray"
                    size="md"
                    :iconOnly="true"
                    aria-label="Filter activity log"
                    @click="toggle"
                  >
                    <Filter :size="16" />
                  </AppButton>
                </template>
              </BaseDropdownMenu>
              <BaseDropdownMenu :items="activityMoreMenuItems" align="right" minWidth="180px">
                <template #trigger="{ toggle }">
                  <AppButton
                    variant="secondary-gray"
                    size="md"
                    :iconOnly="true"
                    aria-label="Activity log options"
                    @click="toggle"
                  >
                    <MoreVertical :size="16" />
                  </AppButton>
                </template>
              </BaseDropdownMenu>
            </div>
          </div>

          <div class="activity-timeline">
            <div
              v-for="(entry, idx) in filteredActivityLogs"
              :key="entry.id"
              class="activity-row"
            >
              <div class="activity-track">
                <span
                  class="activity-dot"
                  :class="idx === 0 ? 'activity-dot--current' : 'activity-dot--previous'"
                />
                <span v-if="idx < filteredActivityLogs.length - 1" class="activity-rail" />
              </div>
              <p class="activity-copy">
                <span class="activity-actor">{{ entry.actor }}</span>
                {{ entry.text }}
                <span class="activity-date tabular-nums">
                  — {{ formatDisplayDate(entry.date) }}
                </span>
              </p>
            </div>
          </div>
        </section>
      </div>

      <!-- Archetype 1 Right ApprovalWorkflowRail (Active During Pre-Execution Workflow) -->
      <aside v-if="showApprovalRail" class="rail-column">
        <ApprovalWorkflowRail
          v-model:collapsed="railCollapsed"
          v-model:selected-resolution="approvalResolution"
          v-model:remark="approvalRemark"
          :steps="workflowSteps"
          :resolution-options="contractResolutionOptions"
          decision-title="Contract Execution Decision"
          decision-description="Review commercial terms, mandatory clauses, and required signatories before placing this contract in effect."
          :submit-label="approvalSubmitLabel"
          :can-decide="showApprovalRail"
          :remark-error="remarkError"
          @submit="handleApprovalSubmit"
        />
      </aside>
    </div>

    <!-- Right Slide-Over Inspector Drawer (Lines, Milestones, Amendments, Clauses, Signatories) -->
    <BaseDrawer
      v-model:show="showInspectorDrawer"
      position="right"
      width="680px"
      :title="drawerTitle"
    >
      <template v-if="drawerBadge" #badge>
        <BaseBadge :color="drawerBadge.color" size="sm">{{ drawerBadge.label }}</BaseBadge>
      </template>

      <div v-if="drawerTarget?.kind === 'line'" class="drawer-stack">
        <div class="drawer-meta-grid">
          <div class="meta-cell">
            <span class="meta-label">Contracted Quantity</span>
            <span class="meta-value tabular-nums">
              {{
                drawerTarget.data.contracted_quantity !== null
                  ? `${formatNumber(drawerTarget.data.contracted_quantity)} ${drawerTarget.data.measurement_unit}`
                  : 'Rate Only'
              }}
            </span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Unit Price</span>
            <span class="meta-value tabular-nums">
              <MoneyValue :value="drawerTarget.data.unit_price !== null ? formatCurrency(drawerTarget.data.unit_price, contract.currency_code) : '—'" />
            </span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Line Value</span>
            <span class="meta-value tabular-nums">
              <MoneyValue :value="formatCurrency(drawerTarget.data.line_value, contract.currency_code)" />
            </span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Consumed Value</span>
            <span class="meta-value tabular-nums">
              <MoneyValue :value="formatCurrency(drawerTarget.data.consumed_value, contract.currency_code)" />
            </span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Consumed Quantity</span>
            <span class="meta-value tabular-nums">
              {{ formatNumber(drawerTarget.data.consumed_quantity) }}
              {{ drawerTarget.data.measurement_unit }}
            </span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Agreed Lead Time</span>
            <span class="meta-value tabular-nums">
              {{ drawerTarget.data.lead_time_days ? `${drawerTarget.data.lead_time_days} days` : '—' }}
            </span>
          </div>
        </div>
      </div>

      <div v-else-if="drawerTarget?.kind === 'milestone'" class="drawer-stack">
        <div class="drawer-meta-grid">
          <div class="meta-cell">
            <span class="meta-label">Deliverable</span>
            <span class="meta-value">{{ drawerTarget.data.deliverable }}</span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Planned Date</span>
            <span class="meta-value tabular-nums">
              {{ formatDisplayDate(drawerTarget.data.planned_date) }}
            </span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Actual Date</span>
            <span class="meta-value tabular-nums">
              {{ formatDisplayDate(drawerTarget.data.actual_date) }}
            </span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Milestone Value</span>
            <span class="meta-value tabular-nums">
              <MoneyValue :value="formatCurrency(drawerTarget.data.milestone_value, contract.currency_code)" />
            </span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Accepted Value</span>
            <span class="meta-value tabular-nums">
              <MoneyValue :value="formatCurrency(drawerTarget.data.accepted_value, contract.currency_code)" />
            </span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Payment Trigger</span>
            <span class="meta-value">
              {{ drawerTarget.data.is_payment_trigger ? 'Yes (Permits Invoicing)' : 'No' }}
            </span>
          </div>
        </div>
        <div v-if="drawerTarget.data.description" class="prose-block">
          <span class="meta-label">Description</span>
          <p class="prose-text">{{ drawerTarget.data.description }}</p>
        </div>
      </div>

      <div v-else-if="drawerTarget?.kind === 'amendment'" class="drawer-stack">
        <div class="drawer-meta-grid">
          <div class="meta-cell">
            <span class="meta-label">Amendment Type</span>
            <span class="meta-value">
              {{ formatAmendmentTypeLabel(drawerTarget.data.amendment_type) }}
            </span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Effective From</span>
            <span class="meta-value tabular-nums">
              {{ formatDisplayDate(drawerTarget.data.effective_from) }}
            </span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Value Before</span>
            <span class="meta-value tabular-nums">
              <MoneyValue :value="formatCurrency(drawerTarget.data.value_before, contract.currency_code)" />
            </span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Value After</span>
            <span class="meta-value tabular-nums">
              <MoneyValue :value="formatCurrency(drawerTarget.data.value_after, contract.currency_code)" />
            </span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Prepared By</span>
            <span class="meta-value">{{ drawerTarget.data.amended_by }}</span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Signed Date</span>
            <span class="meta-value tabular-nums">
              {{ formatDisplayDate(drawerTarget.data.signed_at) }}
            </span>
          </div>
        </div>
        <div class="prose-block">
          <span class="meta-label">Justification</span>
          <p class="prose-text">{{ drawerTarget.data.reason }}</p>
        </div>
      </div>

      <div v-else-if="drawerTarget?.kind === 'clause'" class="drawer-stack">
        <div class="drawer-meta-grid">
          <div class="meta-cell">
            <span class="meta-label">Clause Number</span>
            <span class="meta-value tabular-nums">{{ drawerTarget.data.clause_number }}</span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Library Reference</span>
            <span class="meta-value tabular-nums">
              {{ drawerTarget.data.procurement_clause_code || 'Special Condition' }}
            </span>
          </div>
        </div>
        <div class="prose-block">
          <span class="meta-label">Agreed Clause Text</span>
          <p class="prose-text">{{ drawerTarget.data.body }}</p>
        </div>
      </div>

      <div v-else-if="drawerTarget?.kind === 'signatory'" class="drawer-stack">
        <div class="drawer-meta-grid">
          <div class="meta-cell">
            <span class="meta-label">Signer Title</span>
            <span class="meta-value">{{ drawerTarget.data.signer_title || '—' }}</span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Side</span>
            <span class="meta-value">
              {{ drawerTarget.data.side === 'supplier' ? 'Supplier Signatory' : 'Witness' }}
            </span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Signature Method</span>
            <span class="meta-value">
              {{ formatSignatureMethodLabel(drawerTarget.data.signature_method) }}
            </span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Signed Date</span>
            <span class="meta-value tabular-nums">
              {{ formatDisplayDate(drawerTarget.data.signed_at) }}
            </span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Signature Reference</span>
            <span class="meta-value tabular-nums">
              {{ drawerTarget.data.signature_reference || '—' }}
            </span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Required for Activation</span>
            <span class="meta-value">{{ drawerTarget.data.is_required ? 'Yes' : 'Optional' }}</span>
          </div>
        </div>
      </div>
    </BaseDrawer>

    <!-- Centered Modal: Raise Contract Amendment -->
    <QuickCreateModal
      v-model:show="showAmendmentModal"
      :title="`Raise Amendment — ${contract.contract_number}`"
      save-label="Submit Amendment"
      :show-expand-button="false"
      width="lg"
      @save="handleSaveAmendment"
    >
      <div class="modal-stack">
        <div class="summary-strip">
          <div class="meta-cell">
            <span class="meta-label">Current Value</span>
            <span class="meta-value tabular-nums">
              <MoneyValue :value="formatCurrency(currentValue, contract.currency_code)" />
            </span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Original Value</span>
            <span class="meta-value tabular-nums">
              <MoneyValue :value="formatCurrency(contract.contract_value, contract.currency_code)" />
            </span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Cumulative Variance</span>
            <span class="meta-value tabular-nums">
              {{
                previewCumulativeVariance > 0
                  ? `+${previewCumulativeVariance}%`
                  : `${previewCumulativeVariance}%`
              }}
            </span>
          </div>
        </div>

        <div class="modal-grid-2">
          <FormSelect
            v-model="amendForm.amendment_type"
            label="Amendment Type"
            placeholder="Select Type"
            :options="contractAmendmentTypeOptions"
            :required="true"
            :teleport="true"
          />
          <FormInput
            v-model="amendForm.effective_from"
            type="date"
            label="Effective From"
            :error="amendErrors.effective_from"
            :required="true"
          />
          <FormInput
            :model-value="amendForm.value_after"
            type="number"
            :min="0"
            :label="`Value After (${contract.currency_code})`"
            :error="amendErrors.value_after"
            :required="true"
            @update:model-value="(v) => (amendForm.value_after = v === '' ? 0 : Number(v))"
          />
        </div>

        <FormTextarea
          v-model="amendForm.reason"
          label="Amendment Justification"
          :rows="3"
          :error="amendErrors.reason"
          :required="true"
        />

        <FormCheckboxCard
          v-model="amendForm.add_clause"
          :expand-when-checked="true"
          label="Attach Addendum Clause"
          description="Record an amended or added legal clause tied to this amendment."
        >
          <div class="modal-grid-2">
            <FormInput v-model="amendForm.clause_number" label="Clause Number" />
            <FormInput
              v-model="amendForm.clause_title"
              label="Clause Title"
              :error="amendErrors.clause_title"
              :required="amendForm.add_clause"
            />
          </div>
          <FormTextarea
            v-model="amendForm.clause_body"
            label="Clause Body"
            :rows="3"
            :error="amendErrors.clause_body"
            :required="amendForm.add_clause"
          />
        </FormCheckboxCard>
      </div>
    </QuickCreateModal>

    <!-- Centered Modal: Terminate Contract -->
    <QuickCreateModal
      v-model:show="showTerminateModal"
      :title="`Terminate ${contract.contract_number}`"
      save-label="Terminate Contract"
      :show-expand-button="false"
      width="md"
      @save="handleConfirmTerminate"
    >
      <div class="modal-stack">
        <FormSelect
          v-model="terminateForm.reason_type"
          label="Statutory Termination Reason"
          placeholder="Select Reason"
          :options="contractTerminationReasonOptions"
          :required="true"
          :teleport="true"
        />
        <FormTextarea
          v-model="terminateForm.reason_detail"
          label="Termination Justification"
          :rows="4"
          :error="terminateErrors.reason_detail"
          :required="true"
        />
      </div>
    </QuickCreateModal>

    <!-- Centered Modal: Record Signatory Execution -->
    <QuickCreateModal
      v-model:show="showSignModal"
      :title="signingTarget ? `Record Signature — ${signingTarget.signer_name}` : 'Record Signature'"
      save-label="Record Signature"
      :show-expand-button="false"
      width="md"
      @save="handleSaveSignature"
    >
      <div class="modal-stack">
        <FormSelect
          v-model="signForm.signature_method"
          label="Signature Method"
          placeholder="Select Method"
          :options="signatureMethodOptions"
          :required="true"
          :teleport="true"
        />
        <FormInput
          v-model="signForm.signature_reference"
          label="Signature / Certificate Reference"
        />
      </div>
    </QuickCreateModal>
  </div>

  <div v-else class="detail-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />
    <section class="detail-card">
      <p class="prose-text">Procurement contract record not found.</p>
    </section>
  </div>
</template>

<style scoped>
.detail-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
  font-family: var(--qmt-font-family-sans);
}

.detail-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  background: transparent;
}

.top-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.detail-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 24px;
  align-items: start;
}

.detail-layout--split {
  grid-template-columns: minmax(0, 1fr) 324px;
}

.detail-layout--collapsed {
  grid-template-columns: minmax(0, 1fr) 68px;
}

@media (max-width: 1120px) {
  .detail-layout--split,
  .detail-layout--collapsed {
    grid-template-columns: 1fr;
  }
}

.dossier-column {
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
}

.rail-column {
  position: sticky;
  top: 20px;
}

.detail-card {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 24px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
}

.detail-card--flush {
  padding: 0;
  gap: 0;
  overflow: hidden;
}

.card-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 20px 24px 16px;
}

.card-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.card-note,
.collapsible-note {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.hero-header {
  display: flex;
  align-items: flex-start;
  gap: 16px;
}

.hero-body {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  flex: 1;
}

.hero-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.hero-title {
  margin: 0;
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  line-height: 26px;
  color: var(--alias-color-text-secondary, #404040);
}

.hero-meta-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 14px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.inline-link {
  border: none;
  background: transparent;
  padding: 0;
  font: inherit;
  font-weight: 500;
  color: var(--alias-color-text-brand, #0b529c);
  cursor: pointer;
}

.inline-link:hover {
  text-decoration: underline;
}

.alert-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.meta-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px 24px;
  padding-top: 16px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

@media (max-width: 760px) {
  .meta-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.meta-cell {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.meta-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.meta-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.meta-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

/* Flush Data Tables */
.table-scroll {
  width: 100%;
  overflow-x: auto;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table thead th {
  height: 36px;
  padding: 0 16px;
  text-align: left;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  background: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  white-space: nowrap;
}

.erp-table tbody td {
  padding: 12px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  vertical-align: middle;
}

.erp-table tbody tr:last-child td {
  border-bottom: none;
}

.erp-row {
  cursor: pointer;
  transition: background-color 0.12s ease;
}

.erp-row:hover {
  background: var(--alias-color-background-hover, #f5f5f5);
}

.th-lead,
.td-lead {
  padding-left: 24px !important;
}

.th-num,
.td-num {
  text-align: left !important;
}

.td-amount {
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040) !important;
}

.th-actions,
.td-actions {
  width: 72px;
  text-align: center !important;
  padding-right: 24px !important;
}

.lead-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-primary {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.cell-nowrap {
  white-space: nowrap;
}

.cell-truncate {
  display: inline-block;
  max-width: 240px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: middle;
}

.btn-action-dots {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--alias-color-icon-secondary, #404040);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  outline: none !important;
}

.btn-action-dots:hover {
  background: var(--alias-color-background-hover, #f5f5f5);
}

.empty-table-cell {
  text-align: center;
  padding: 28px 16px !important;
  color: var(--alias-color-text-tertiary, #737373);
}

/* Transparent-Canvas Activity Log (Figma 10679:31692) */
.activity-section {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding-top: 8px;
  background: transparent;
}

.activity-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.activity-title {
  margin: 0;
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  line-height: 24px;
  color: var(--alias-color-text-secondary, #404040);
}

.activity-controls {
  display: flex;
  align-items: center;
  gap: 8px;
}

.activity-timeline {
  display: flex;
  flex-direction: column;
}

.activity-row {
  display: flex;
  align-items: stretch;
  gap: 14px;
}

.activity-track {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 12px;
  flex-shrink: 0;
  padding-top: 9px;
}

.activity-dot {
  width: 5px;
  height: 5px;
  border-radius: 9999px;
  flex-shrink: 0;
}

.activity-dot--current {
  background: var(--alias-color-icon-secondary, #404040);
}

.activity-dot--previous {
  background: var(--alias-color-icon-tertiary, #737373);
}

.activity-rail {
  width: 1px;
  flex: 1;
  min-height: 20px;
  margin: 8px 0;
  background: var(--alias-color-border-subtle, #e5e5e5);
}

.activity-copy {
  margin: 0;
  padding-bottom: 18px;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 400;
  line-height: 24px;
  color: var(--alias-color-text-tertiary, #737373);
}

.activity-actor {
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.activity-date {
  color: var(--alias-color-text-tertiary, #737373);
}

/* Drawer & Modals */
.drawer-stack,
.modal-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.drawer-meta-grid,
.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px 20px;
}

.summary-strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  padding: 14px 16px;
  background: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
}

.prose-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 16px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.prose-text {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 22px;
  color: var(--alias-color-text-secondary, #404040);
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}
</style>
