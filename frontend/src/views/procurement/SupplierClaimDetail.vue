<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Edit2,
  Eye,
  MessageSquare,
  Wallet,
  MoreVertical,
  Printer,
  Filter,
  Download
} from 'lucide-vue-next';
import { useToast } from '../../composables/useToast';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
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
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import { getSupplierLogoUrl } from './supplierData';
import {
  supplierClaimsStore,
  type SupplierClaimLineRecord,
  type ClaimRecoveryMethod,
  claimRecoveryMethodOptions,
  escalationLevelOptions,
  getClaimTotalAmount,
  getClaimAgreedAmount,
  getLiveActiveGuaranteesForSupplier,
  decideClaimApproval,
  logSupplierClaimNegotiation,
  recordSupplierClaimRecovery,
  formatCurrency,
  formatNumber,
  formatDisplayDate,
  formatClaimTypeLabel,
  formatClaimStatusLabel,
  formatRecoveryMethodLabel,
  formatEscalationLabel,
  getClaimStatusBadgeColor
} from './contractGuaranteeClaimData';
import { formatFileSize } from './goodsReceiptData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const claimId = computed(() => Number(route.params.id));
const claim = computed(
  () => supplierClaimsStore.value.find((c) => c.id === claimId.value) ?? null
);

const railCollapsed = ref(false);
const approvalResolution = ref<'approve' | 'return' | 'reject'>('approve');
const approvalRemark = ref('');
const remarkError = ref<string | undefined>(undefined);

const notesOpen = ref(false);
const documentsOpen = ref(false);
const activityFilter = ref<'all' | 'review' | 'settlement'>('all');

const showLineDrawer = ref(false);
const inspectedLine = ref<SupplierClaimLineRecord | null>(null);

const showNegotiateModal = ref(false);
const negotiateForm = ref({
  agreed_amount: 0,
  supplier_response: '',
  mark_disputed: false,
  dispute_note: '',
  escalation_level: 0 as 0 | 1 | 2 | 3
});

const showRecoveryModal = ref(false);
const recoveryForm = ref({
  recovery_method: 'credit_note' as ClaimRecoveryMethod,
  recovery_amount: 0,
  resolution_note: '',
  supplier_guarantee_id: ''
});

watch(
  claimId,
  () => {
    notesOpen.value = false;
    documentsOpen.value = false;
    activityFilter.value = 'all';
    approvalResolution.value = 'approve';
    approvalRemark.value = '';
    remarkError.value = undefined;
    showLineDrawer.value = false;
    showNegotiateModal.value = false;
    showRecoveryModal.value = false;
  },
  { immediate: true }
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Supplier Claims', to: '/procurement/claims' },
  { label: claim.value?.claim_number || `Claim #${claimId.value}` }
]);

const totalClaimed = computed(() => (claim.value ? getClaimTotalAmount(claim.value) : 0));
const totalAgreed = computed(() => (claim.value ? getClaimAgreedAmount(claim.value) : 0));
const activeGuaranteeOptions = computed(() =>
  claim.value ? getLiveActiveGuaranteesForSupplier(claim.value.supplier_id) : []
);

const showApprovalRail = computed(() =>
  Boolean(
    claim.value &&
      claim.value.state === 'active' &&
      ['draft', 'raised', 'acknowledged'].includes(claim.value.status)
  )
);

const canNegotiate = computed(() =>
  Boolean(
    claim.value &&
      claim.value.state === 'active' &&
      ['raised', 'acknowledged', 'under_review', 'disputed', 'agreed'].includes(claim.value.status)
  )
);

const canRecover = computed(() =>
  Boolean(
    claim.value &&
      claim.value.state === 'active' &&
      ['agreed', 'partially_recovered', 'under_review', 'disputed'].includes(claim.value.status)
  )
);

const operationalMoreMenuItems = computed<DropdownMenuItem[]>(() => {
  if (!claim.value || showApprovalRail.value) return [];
  const items: DropdownMenuItem[] = [
    {
      key: 'print',
      label: 'Print Claim Notice',
      icon: Printer,
      onClick: () => window.print()
    }
  ];
  if (canNegotiate.value) {
    items.push({
      key: 'negotiate',
      label: 'Log Negotiation',
      icon: MessageSquare,
      onClick: openNegotiateModal
    });
  }
  return items;
});

// ─── ApprovalWorkflowRail ───────────────────────────────────────────────────
const resolutionOptions = computed<ApprovalResolutionOption[]>(() => [
  {
    value: 'approve',
    label:
      claim.value?.status === 'draft'
        ? 'Issue & Raise Claim to Supplier'
        : claim.value?.status === 'raised'
          ? 'Log Supplier Acknowledgment'
          : 'Advance to Commercial Review',
    requiresRemark: false
  },
  {
    value: 'return',
    label: 'Hold for Evidence Review',
    requiresRemark: true,
    remarkLabel: 'Review Note',
    remarkPlaceholder: 'Note missing photos, certificates, or calculations...'
  },
  {
    value: 'reject',
    label: 'Reject & Close Claim',
    requiresRemark: true,
    remarkLabel: 'Rejection Reason',
    remarkPlaceholder: 'Explain why this claim is rejected...'
  }
]);

const workflowSteps = computed<ApprovalWorkflowStep[]>(() => {
  if (!claim.value) return [];
  let foundPending = false;
  return (claim.value.approvals || []).map((a) => {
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

const handleApprovalSubmit = () => {
  if (!claim.value) return;
  remarkError.value = undefined;
  const decision =
    approvalResolution.value === 'approve'
      ? 'approved'
      : approvalResolution.value === 'return'
        ? 'returned'
        : 'rejected';
  const res = decideClaimApproval(claim.value.id, decision, approvalRemark.value);
  if (!res.ok) {
    remarkError.value = res.error;
    toast.error(res.error || 'Could not process decision.');
    return;
  }
  approvalRemark.value = '';
  toast.success(`${claim.value.claim_number} moved to ${formatClaimStatusLabel(claim.value.status)}.`);
};

// ─── Modals & Line Drawer ───────────────────────────────────────────────────
const openLineInspector = (line: SupplierClaimLineRecord) => {
  inspectedLine.value = line;
  showLineDrawer.value = true;
};

function openNegotiateModal() {
  if (!claim.value) return;
  negotiateForm.value = {
    agreed_amount: totalAgreed.value || totalClaimed.value,
    supplier_response: claim.value.supplier_response || '',
    mark_disputed: claim.value.status === 'disputed',
    dispute_note: claim.value.dispute_note || '',
    escalation_level: claim.value.escalation_level
  };
  showNegotiateModal.value = true;
}

const handleSaveNegotiation = () => {
  if (!claim.value) return;
  const res = logSupplierClaimNegotiation({
    claimId: claim.value.id,
    agreedAmount: Number(negotiateForm.value.agreed_amount),
    supplierResponse: negotiateForm.value.supplier_response,
    markDisputed: negotiateForm.value.mark_disputed,
    disputeNote: negotiateForm.value.dispute_note,
    escalationLevel: Number(negotiateForm.value.escalation_level) as 0 | 1 | 2 | 3
  });
  if (!res.ok) {
    toast.error(res.error || 'Could not log negotiation.');
    return;
  }
  showNegotiateModal.value = false;
  toast.success(`Logged supplier negotiation on ${claim.value.claim_number}.`);
};

function openRecoveryModal() {
  if (!claim.value) return;
  recoveryForm.value = {
    recovery_method: claim.value.recovery_method || 'credit_note',
    recovery_amount: Math.max(0, Number((totalAgreed.value - claim.value.recovered_amount).toFixed(2))),
    resolution_note: '',
    supplier_guarantee_id: claim.value.supplier_guarantee_id
      ? String(claim.value.supplier_guarantee_id)
      : ''
  };
  showRecoveryModal.value = true;
}

const handleSaveRecovery = () => {
  if (!claim.value) return;
  const res = recordSupplierClaimRecovery({
    claimId: claim.value.id,
    recoveryAmount: Number(recoveryForm.value.recovery_amount),
    recoveryMethod: recoveryForm.value.recovery_method,
    resolutionNote: recoveryForm.value.resolution_note,
    supplierGuaranteeId: recoveryForm.value.supplier_guarantee_id
      ? Number(recoveryForm.value.supplier_guarantee_id)
      : null
  });
  if (!res.ok) {
    toast.error(res.error || 'Could not record recovery.');
    return;
  }
  showRecoveryModal.value = false;
  toast.success(`Recorded recovery on ${claim.value.claim_number}.`);
};

// ─── Transparent-Canvas Activity Log ────────────────────────────────────────
interface ActivityEntry {
  id: string;
  category: 'review' | 'settlement';
  actor: string;
  text: string;
  date: string;
}

const activityEntries = computed<ActivityEntry[]>(() => {
  const c = claim.value;
  if (!c) return [];
  const entries: ActivityEntry[] = [];

  if (c.resolved_at) {
    entries.push({
      id: 'resolved',
      category: 'settlement',
      actor: 'AP & Claims Controller',
      text: `settled as ${formatClaimStatusLabel(c.status)}${c.resolution_note ? ` — ${c.resolution_note}` : ''}`,
      date: c.resolved_at
    });
  }
  if (c.supplier_responded_at) {
    entries.push({
      id: 'response',
      category: 'settlement',
      actor: c.supplier_name,
      text: `responded: ${c.supplier_response || 'Negotiation logged.'}`,
      date: c.supplier_responded_at
    });
  }
  for (const ap of [...(c.approvals || [])].reverse()) {
    if (ap.status === 'pending') continue;
    entries.push({
      id: `ap-${ap.step_order}`,
      category: 'review',
      actor: ap.approver_name,
      text: `${ap.status} ${ap.step_name}${ap.comment ? ` — ${ap.comment}` : ''}`,
      date: ap.decided_at || c.raised_at
    });
  }
  if (entries.length === 0) {
    entries.push({
      id: 'init',
      category: 'review',
      actor: c.raised_by,
      text: `raised ${c.claim_number} (${formatClaimTypeLabel(c.claim_type)}).`,
      date: c.raised_at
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
    key: 'review',
    label: activityFilter.value === 'review' ? 'Review & Dispatch ✓' : 'Review & Dispatch',
    onClick: () => {
      activityFilter.value = 'review';
    }
  },
  {
    key: 'settlement',
    label: activityFilter.value === 'settlement' ? 'Negotiation & Settlement ✓' : 'Negotiation & Settlement',
    onClick: () => {
      activityFilter.value = 'settlement';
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
  <div v-if="claim" class="detail-page">
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <BaseBadge :color="getClaimStatusBadgeColor(claim.status)" size="sm">
            {{ formatClaimStatusLabel(claim.status) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div v-if="!showApprovalRail" class="top-actions">
        <BaseDropdownMenu
          v-if="operationalMoreMenuItems.length > 0"
          :items="operationalMoreMenuItems"
          align="right"
          minWidth="200px"
        >
          <template #trigger="{ toggle }">
            <AppButton
              variant="secondary-gray"
              size="md"
              :iconOnly="true"
              aria-label="More actions"
              @click="toggle"
            >
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <AppButton
          v-if="canRecover && totalAgreed > 0"
          variant="primary"
          size="md"
          @click="openRecoveryModal"
        >
          <template #icon-left><Wallet :size="15" /></template>
          Record Recovery
        </AppButton>
        <AppButton
          v-else-if="canNegotiate"
          variant="primary"
          size="md"
          @click="openNegotiateModal"
        >
          <template #icon-left><MessageSquare :size="15" /></template>
          Log Negotiation
        </AppButton>
      </div>
    </div>

    <div
      class="detail-layout"
      :class="{
        'detail-layout--split': showApprovalRail,
        'detail-layout--collapsed': showApprovalRail && railCollapsed
      }"
    >
      <div class="dossier-column">
        <!-- CARD 1: Hero, Alerts & 6-Field Reconciliation Grid -->
        <section class="detail-card">
          <div class="hero-header">
            <BaseAvatar
              :src="getSupplierLogoUrl(claim.supplier_id, claim.supplier_name)"
              :name="claim.supplier_name"
              size="lg"
              status="company"
              :bordered="true"
              :placeholder="!getSupplierLogoUrl(claim.supplier_id, claim.supplier_name)"
            />
            <div class="hero-body">
              <div class="hero-title-row">
                <h1 class="hero-title">{{ claim.supplier_name }}</h1>
                <BaseBadge color="indigo" size="sm">
                  {{ formatClaimTypeLabel(claim.claim_type) }}
                </BaseBadge>
              </div>
              <div class="hero-meta-row">
                <span class="tabular-nums">{{ claim.claim_number }}</span>
                <button
                  v-if="claim.purchase_order_id && claim.purchase_order_number"
                  type="button"
                  class="inline-link tabular-nums"
                  @click="router.push(`/procurement/orders/${claim.purchase_order_id}`)"
                >
                  {{ claim.purchase_order_number }}
                </button>
                <button
                  v-if="claim.procurement_contract_id && claim.procurement_contract_number"
                  type="button"
                  class="inline-link tabular-nums"
                  @click="router.push(`/procurement/contracts/${claim.procurement_contract_id}`)"
                >
                  {{ claim.procurement_contract_number }}
                </button>
                <button
                  v-if="claim.supplier_return_id && claim.supplier_return_number"
                  type="button"
                  class="inline-link tabular-nums"
                  @click="router.push(`/procurement/returns/${claim.supplier_return_id}`)"
                >
                  {{ claim.supplier_return_number }}
                </button>
                <button
                  v-if="claim.supplier_guarantee_id && claim.supplier_guarantee_number"
                  type="button"
                  class="inline-link tabular-nums"
                  @click="router.push(`/procurement/guarantees/${claim.supplier_guarantee_id}`)"
                >
                  {{ claim.supplier_guarantee_number }}
                </button>
                <span>Raised by {{ claim.raised_by }}</span>
              </div>
            </div>
          </div>

          <div
            v-if="
              claim.status === 'draft' ||
              claim.status === 'disputed' ||
              claim.status === 'recovered' ||
              claim.status === 'written_off' ||
              claim.status === 'rejected'
            "
            class="alert-stack"
          >
            <BaseAlert
              v-if="claim.status === 'draft'"
              type="subtle"
              status="info"
              title="Draft Claim Ready for Dispatch"
              description="Review claimed line totals and evidence before raising this demand to the supplier."
            >
              <template #title-badge>
                <BaseBadge color="blue" size="sm">Editable</BaseBadge>
              </template>
              <template #button>
                <AppButton
                  variant="secondary-gray"
                  size="md"
                  @click="router.push(`/procurement/claims/${claim.id}/edit`)"
                >
                  <template #icon-left><Edit2 :size="14" /></template>
                  Edit Draft
                </AppButton>
              </template>
            </BaseAlert>

            <BaseAlert
              v-if="claim.status === 'disputed'"
              type="subtle"
              status="error"
              title="Supplier Disputed Claim"
              :description="claim.dispute_note || 'Supplier contested the claimed amount. Escalate or log revised settlement terms.'"
            >
              <template #title-badge>
                <BaseBadge color="error" size="sm">Disputed</BaseBadge>
              </template>
            </BaseAlert>

            <BaseAlert
              v-if="claim.status === 'recovered'"
              type="subtle"
              status="success"
              title="Claim Fully Recovered"
              :description="claim.resolution_note || 'Full agreed claim amount has been recovered.'"
            >
              <template #title-badge>
                <BaseBadge color="success" size="sm">Recovered</BaseBadge>
              </template>
            </BaseAlert>

            <BaseAlert
              v-if="claim.status === 'written_off' || claim.status === 'rejected'"
              type="subtle"
              status="warning"
              :title="claim.status === 'written_off' ? 'Claim Written Off' : 'Claim Rejected'"
              :description="claim.resolution_note || 'Claim closed without further financial recovery.'"
            >
              <template #title-badge>
                <BaseBadge color="warning" size="sm">{{ formatClaimStatusLabel(claim.status) }}</BaseBadge>
              </template>
            </BaseAlert>
          </div>

          <div class="meta-grid">
            <div class="meta-cell">
              <span class="meta-label">Claimed Total</span>
              <span class="meta-value tabular-nums">
                <MoneyValue :value="formatCurrency(totalClaimed, claim.currency_code)" />
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Agreed Settlement</span>
              <span class="meta-value tabular-nums">
                <MoneyValue :value="formatCurrency(totalAgreed, claim.currency_code)" />
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Recovered to Date</span>
              <span class="meta-value tabular-nums">
                <MoneyValue :value="formatCurrency(claim.recovered_amount, claim.currency_code)" />
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Recovery Method</span>
              <span class="meta-value">{{ formatRecoveryMethodLabel(claim.recovery_method) }}</span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Escalation Level</span>
              <span class="meta-value">{{ formatEscalationLabel(claim.escalation_level) }}</span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Response Due</span>
              <span class="meta-value tabular-nums">
                {{ formatDisplayDate(claim.response_due_at) }}
              </span>
            </div>
          </div>
        </section>

        <!-- CARD 2: Flush Claim Lines Table -->
        <section class="detail-card detail-card--flush">
          <div class="card-header-bar">
            <h2 class="card-title">Claimed Items &amp; Charges</h2>
            <span class="card-note tabular-nums">
              {{ claim.lines.length }} {{ claim.lines.length === 1 ? 'line' : 'lines' }}
            </span>
          </div>

          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Item / Charge</th>
                  <th class="th-num">Qty</th>
                  <th class="th-num">Claimed</th>
                  <th class="th-num">Agreed</th>
                  <th class="th-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="line in claim.lines"
                  :key="line.id"
                  class="erp-row"
                  @click="openLineInspector(line)"
                >
                  <td class="td-lead">
                    <div class="lead-stack">
                      <span class="cell-primary">{{ line.description }}</span>
                      <span class="cell-sub tabular-nums">Line #{{ line.line_number }}</span>
                    </div>
                  </td>
                  <td class="td-num cell-nowrap tabular-nums">
                    {{
                      line.claimed_quantity !== null
                        ? `${formatNumber(line.claimed_quantity)} ${line.measurement_unit || ''}`
                        : '—'
                    }}
                  </td>
                  <td class="td-num td-amount cell-nowrap tabular-nums">
                    <MoneyValue :value="formatCurrency(line.claimed_amount, claim.currency_code)" />
                  </td>
                  <td class="td-num cell-nowrap tabular-nums">
                    <MoneyValue :value="formatCurrency(line.agreed_amount, claim.currency_code)" />
                  </td>
                  <td class="td-actions" @click.stop>
                    <button
                      type="button"
                      class="btn-action-dots"
                      title="Inspect Line"
                      aria-label="Inspect claim line"
                      @click="openLineInspector(line)"
                    >
                      <Eye :size="16" />
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- COLLAPSIBLE 1: Claim Justification & Supplier Response -->
        <BaseCollapsible
          v-model="notesOpen"
          title="Justification, Response & Resolution"
          :default-open="false"
          radius="md"
        >
          <div class="collapsible-stack">
            <div class="prose-block">
              <span class="meta-label">Claim Justification</span>
              <p class="prose-text">{{ claim.description }}</p>
            </div>
            <div v-if="claim.supplier_response" class="prose-block">
              <span class="meta-label">
                Supplier Response ({{ formatDisplayDate(claim.supplier_responded_at) }})
              </span>
              <p class="prose-text">{{ claim.supplier_response }}</p>
            </div>
            <div v-if="claim.resolution_note" class="prose-block">
              <span class="meta-label">Resolution Note</span>
              <p class="prose-text">{{ claim.resolution_note }}</p>
            </div>
          </div>
        </BaseCollapsible>

        <!-- COLLAPSIBLE 2: Supporting Documents -->
        <BaseCollapsible
          v-model="documentsOpen"
          title="Supporting Documents"
          :default-open="false"
          flush
          radius="md"
        >
          <template #header-right>
            <span class="collapsible-note tabular-nums">
              {{ (claim.document_files || []).length }}
              {{ (claim.document_files || []).length === 1 ? 'file' : 'files' }}
            </span>
          </template>

          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">File Name</th>
                  <th>Uploaded By</th>
                  <th>Uploaded</th>
                  <th class="th-num">Size</th>
                  <th class="th-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="!claim.document_files || claim.document_files.length === 0">
                  <td colspan="5" class="empty-table-cell">No evidence files attached.</td>
                </tr>
                <tr v-for="file in claim.document_files" :key="file.id">
                  <td class="td-lead"><span class="cell-primary">{{ file.file_name }}</span></td>
                  <td>{{ file.uploaded_by }}</td>
                  <td class="tabular-nums">{{ formatDisplayDate(file.uploaded_at) }}</td>
                  <td class="td-num tabular-nums">{{ formatFileSize(file.file_size) }}</td>
                  <td class="td-actions">
                    <button
                      type="button"
                      class="btn-action-dots"
                      title="Download"
                      aria-label="Download file"
                      @click="toast.info(`Preparing ${file.file_name}...`)"
                    >
                      <Download :size="16" />
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </BaseCollapsible>

        <!-- Transparent-Canvas Activity Log -->
        <section class="activity-section">
          <div class="activity-header">
            <h2 class="activity-title">Activity Log</h2>
            <div class="activity-controls">
              <BaseDropdownMenu :items="activityFilterMenuItems" align="right" minWidth="200px">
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
            <div v-for="(entry, idx) in filteredActivityLogs" :key="entry.id" class="activity-row">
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

      <aside v-if="showApprovalRail" class="rail-column">
        <ApprovalWorkflowRail
          v-model:collapsed="railCollapsed"
          v-model:selected-resolution="approvalResolution"
          v-model:remark="approvalRemark"
          :steps="workflowSteps"
          :resolution-options="resolutionOptions"
          decision-title="Claim Dispatch & Review"
          decision-description="Verify evidence and advance this supplier claim into formal commercial negotiation."
          submit-label="Submit Decision"
          :can-decide="showApprovalRail"
          :remark-error="remarkError"
          @submit="handleApprovalSubmit"
        />
      </aside>
    </div>

    <!-- Right Slide-Over Line Inspector Drawer -->
    <BaseDrawer
      v-model:show="showLineDrawer"
      position="right"
      width="680px"
      :title="inspectedLine ? inspectedLine.description : 'Claim Line'"
    >
      <template v-if="inspectedLine" #badge>
        <BaseBadge color="blue" size="sm">Line #{{ inspectedLine.line_number }}</BaseBadge>
      </template>

      <div v-if="inspectedLine" class="drawer-stack">
        <div class="drawer-meta-grid">
          <div class="meta-cell">
            <span class="meta-label">Claimed Quantity</span>
            <span class="meta-value tabular-nums">
              {{
                inspectedLine.claimed_quantity !== null
                  ? `${formatNumber(inspectedLine.claimed_quantity)} ${inspectedLine.measurement_unit || ''}`
                  : 'Lump Sum'
              }}
            </span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Agreed Quantity</span>
            <span class="meta-value tabular-nums">
              {{
                inspectedLine.agreed_quantity !== null
                  ? `${formatNumber(inspectedLine.agreed_quantity)} ${inspectedLine.measurement_unit || ''}`
                  : '—'
              }}
            </span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Claimed Amount</span>
            <span class="meta-value tabular-nums">
              <MoneyValue :value="formatCurrency(inspectedLine.claimed_amount, claim.currency_code)" />
            </span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Agreed Amount</span>
            <span class="meta-value tabular-nums">
              <MoneyValue :value="formatCurrency(inspectedLine.agreed_amount, claim.currency_code)" />
            </span>
          </div>
        </div>
      </div>
    </BaseDrawer>

    <!-- Negotiation Modal -->
    <QuickCreateModal
      v-model:show="showNegotiateModal"
      :title="`Log Negotiation — ${claim.claim_number}`"
      save-label="Save Negotiation"
      :show-expand-button="false"
      width="md"
      @save="handleSaveNegotiation"
    >
      <div class="modal-stack">
        <div class="modal-grid-2">
          <FormInput
            :model-value="negotiateForm.agreed_amount"
            type="number"
            :min="0"
            :label="`Agreed Amount (${claim.currency_code})`"
            @update:model-value="(v) => (negotiateForm.agreed_amount = v === '' ? 0 : Number(v))"
          />
          <FormSelect
            :model-value="String(negotiateForm.escalation_level)"
            label="Escalation Level"
            placeholder="Select Level"
            :options="escalationLevelOptions.map((o) => ({ value: String(o.value), label: o.label }))"
            :teleport="true"
            @update:model-value="
              (v) => (negotiateForm.escalation_level = Number(v || 0) as 0 | 1 | 2 | 3)
            "
          />
        </div>
        <FormTextarea
          v-model="negotiateForm.supplier_response"
          label="Supplier Response Summary"
          :rows="3"
          :required="true"
        />
        <FormCheckbox
          v-model="negotiateForm.mark_disputed"
          label="Flag as Disputed"
          description="Escalate this claim as contested and require a formal dispute note."
        />
        <FormTextarea
          v-if="negotiateForm.mark_disputed"
          v-model="negotiateForm.dispute_note"
          label="Dispute Note"
          :rows="2"
          :required="true"
        />
      </div>
    </QuickCreateModal>

    <!-- Recovery Modal -->
    <QuickCreateModal
      v-model:show="showRecoveryModal"
      :title="`Record Recovery — ${claim.claim_number}`"
      save-label="Save Recovery"
      :show-expand-button="false"
      width="md"
      @save="handleSaveRecovery"
    >
      <div class="modal-stack">
        <div class="modal-grid-2">
          <FormSelect
            v-model="recoveryForm.recovery_method"
            label="Recovery Method"
            placeholder="Select Method"
            :options="claimRecoveryMethodOptions"
            :required="true"
            :teleport="true"
          />
          <FormInput
            v-if="recoveryForm.recovery_method !== 'write_off'"
            :model-value="recoveryForm.recovery_amount"
            type="number"
            :min="0"
            :label="`Recovery Amount (${claim.currency_code})`"
            :required="true"
            @update:model-value="(v) => (recoveryForm.recovery_amount = v === '' ? 0 : Number(v))"
          />
        </div>
        <FormSelect
          v-if="recoveryForm.recovery_method === 'bond_forfeiture'"
          v-model="recoveryForm.supplier_guarantee_id"
          label="Active Guarantee to Call"
          placeholder="Select Guarantee"
          :options="activeGuaranteeOptions"
          :required="true"
          :teleport="true"
        />
        <FormTextarea
          v-model="recoveryForm.resolution_note"
          label="Resolution / Settlement Note"
          :rows="3"
          :required="true"
        />
      </div>
    </QuickCreateModal>
  </div>

  <div v-else class="detail-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />
    <section class="detail-card">
      <p class="prose-text">Supplier claim record not found.</p>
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

.collapsible-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.prose-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.prose-text {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 22px;
  color: var(--alias-color-text-secondary, #404040);
}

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
  color: var(--alias-color-text-secondary, #404040);
  background: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  white-space: nowrap;
}

.erp-table tbody td {
  padding: 12px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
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

/* Transparent-Canvas Activity Log */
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

.drawer-stack,
.modal-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.drawer-meta-grid,
.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px 20px;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}
</style>
