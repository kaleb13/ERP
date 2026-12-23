<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Edit2,
  CalendarPlus,
  Unlock,
  AlertTriangle,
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
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import ApprovalWorkflowRail, {
  type ApprovalWorkflowStep,
  type ApprovalResolutionOption
} from '../../components/common/workflow/ApprovalWorkflowRail.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import { getSupplierLogoUrl } from './supplierData';
import {
  supplierGuaranteesStore,
  getGuaranteeRemainingAmount,
  decideGuaranteeApproval,
  extendSupplierGuarantee,
  releaseSupplierGuarantee,
  forfeitSupplierGuarantee,
  formatCurrency,
  formatDisplayDate,
  formatGuaranteeTypeLabel,
  formatGuaranteeStatusLabel,
  getGuaranteeStatusBadgeColor,
  addDaysIso
} from './contractGuaranteeClaimData';
import { formatFileSize } from './goodsReceiptData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const guaranteeId = computed(() => Number(route.params.id));
const guarantee = computed(
  () => supplierGuaranteesStore.value.find((g) => g.id === guaranteeId.value) ?? null
);

// ─── Reactive UI State ──────────────────────────────────────────────────────
const railCollapsed = ref(false);
const approvalResolution = ref<'approve' | 'return' | 'reject'>('approve');
const approvalRemark = ref('');
const remarkError = ref<string | undefined>(undefined);

const termsOpen = ref(false);
const extensionsOpen = ref(false);
const documentsOpen = ref(false);
const activityFilter = ref<'all' | 'verification' | 'lifecycle'>('all');

const showExtendModal = ref(false);
const extendForm = ref({ new_valid_to: '', new_claim_deadline: '' });

const showReleaseModal = ref(false);
const releaseForm = ref({ amount: 0, reason: '', condition_verified: false });

const showForfeitModal = ref(false);
const forfeitForm = ref({ amount: 0, reason: '' });

watch(
  guaranteeId,
  () => {
    termsOpen.value = false;
    extensionsOpen.value = false;
    documentsOpen.value = false;
    activityFilter.value = 'all';
    approvalResolution.value = 'approve';
    approvalRemark.value = '';
    remarkError.value = undefined;
    showExtendModal.value = false;
    showReleaseModal.value = false;
    showForfeitModal.value = false;
  },
  { immediate: true }
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Supplier Guarantees', to: '/procurement/guarantees' },
  { label: guarantee.value?.guarantee_number || `Guarantee #${guaranteeId.value}` }
]);

const remainingBalance = computed(() =>
  guarantee.value ? getGuaranteeRemainingAmount(guarantee.value) : 0
);

const showApprovalRail = computed(() =>
  Boolean(guarantee.value && guarantee.value.state === 'active' && guarantee.value.status === 'pending')
);

const isInForce = computed(() =>
  Boolean(
    guarantee.value &&
      guarantee.value.state === 'active' &&
      ['active', 'expiring', 'extended', 'partially_released'].includes(guarantee.value.status)
  )
);

const operationalMoreMenuItems = computed<DropdownMenuItem[]>(() => {
  if (!guarantee.value || showApprovalRail.value) return [];
  const items: DropdownMenuItem[] = [
    {
      key: 'print',
      label: 'Print Guarantee Summary',
      icon: Printer,
      onClick: () => window.print()
    }
  ];
  if (isInForce.value) {
    items.push(
      {
        key: 'extend',
        label: 'Extend Validity',
        icon: CalendarPlus,
        onClick: openExtendModal
      },
      { key: 'div-forf', label: '', divider: true },
      {
        key: 'forfeit',
        label: 'Call / Forfeit Bond',
        icon: AlertTriangle,
        destructive: true,
        onClick: openForfeitModal
      }
    );
  }
  return items;
});

// ─── ApprovalWorkflowRail Configuration ─────────────────────────────────────
const resolutionOptions: ApprovalResolutionOption[] = [
  { value: 'approve', label: 'Authenticate & Place In Force', requiresRemark: false },
  {
    value: 'return',
    label: 'Request Bank Re-Verification',
    requiresRemark: true
  },
  {
    value: 'reject',
    label: 'Reject & Cancel Instrument',
    requiresRemark: true
  }
];

const approvalRemarkPlaceholder = computed(() => {
  if (approvalResolution.value === 'return') {
    return 'Explain what needs verification with the issuing bank...';
  }
  if (approvalResolution.value === 'reject') {
    return 'Enter mandatory reason for rejecting this guarantee...';
  }
  return 'Optional bank verification note...';
});

const workflowSteps = computed<ApprovalWorkflowStep[]>(() => {
  if (!guarantee.value) return [];
  let foundPending = false;
  return (guarantee.value.approvals || []).map((a) => {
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
  if (!guarantee.value) return;
  remarkError.value = undefined;
  const decision =
    approvalResolution.value === 'approve'
      ? 'approved'
      : approvalResolution.value === 'return'
        ? 'returned'
        : 'rejected';
  const res = decideGuaranteeApproval(guarantee.value.id, decision, approvalRemark.value);
  if (!res.ok) {
    remarkError.value = res.error;
    toast.error(res.error || 'Could not process decision.');
    return;
  }
  approvalRemark.value = '';
  toast.success(
    decision === 'approved'
      ? `${guarantee.value.guarantee_number} authenticated and placed In Force.`
      : decision === 'returned'
        ? `Requested re-verification on ${guarantee.value.guarantee_number}.`
        : `${guarantee.value.guarantee_number} cancelled.`
  );
};

// ─── Operational Modals ─────────────────────────────────────────────────────
function openExtendModal() {
  if (!guarantee.value) return;
  const nextEnd = addDaysIso(guarantee.value.valid_to, 90);
  extendForm.value = {
    new_valid_to: nextEnd,
    new_claim_deadline: guarantee.value.claim_deadline ? addDaysIso(nextEnd, 15) : ''
  };
  showExtendModal.value = true;
}

const handleSaveExtend = () => {
  if (!guarantee.value) return;
  const res = extendSupplierGuarantee(
    guarantee.value.id,
    extendForm.value.new_valid_to,
    extendForm.value.new_claim_deadline || null
  );
  if (!res.ok) {
    toast.error(res.error || 'Could not extend validity.');
    return;
  }
  showExtendModal.value = false;
  extensionsOpen.value = true;
  toast.success(`Extended ${guarantee.value.guarantee_number}.`);
};

function openReleaseModal() {
  if (!guarantee.value) return;
  releaseForm.value = {
    amount: remainingBalance.value,
    reason: '',
    condition_verified: false
  };
  showReleaseModal.value = true;
}

const handleSaveRelease = () => {
  if (!guarantee.value) return;
  const res = releaseSupplierGuarantee({
    guaranteeId: guarantee.value.id,
    releaseAmount: Number(releaseForm.value.amount),
    releaseReason: releaseForm.value.reason,
    releaseConditionVerified: releaseForm.value.condition_verified
  });
  if (!res.ok) {
    toast.error(res.error || 'Could not release guarantee.');
    return;
  }
  showReleaseModal.value = false;
  toast.success(`Released ${guarantee.value.guarantee_number}.`);
};

function openForfeitModal() {
  if (!guarantee.value) return;
  forfeitForm.value = { amount: remainingBalance.value, reason: '' };
  showForfeitModal.value = true;
}

const handleSaveForfeit = () => {
  if (!guarantee.value) return;
  const res = forfeitSupplierGuarantee({
    guaranteeId: guarantee.value.id,
    forfeitAmount: Number(forfeitForm.value.amount),
    forfeitureReason: forfeitForm.value.reason
  });
  if (!res.ok) {
    toast.error(res.error || 'Could not forfeit guarantee.');
    return;
  }
  showForfeitModal.value = false;
  toast.warning(`Forfeited ${guarantee.value.guarantee_number}.`);
};

const handleDownloadDoc = (fileName: string) => {
  toast.info(`Preparing ${fileName}...`);
};

// ─── Transparent-Canvas Activity Log ────────────────────────────────────────
interface ActivityEntry {
  id: string;
  category: 'verification' | 'lifecycle';
  actor: string;
  text: string;
  date: string;
}

const activityEntries = computed<ActivityEntry[]>(() => {
  const g = guarantee.value;
  if (!g) return [];
  const entries: ActivityEntry[] = [];

  if (g.forfeited_at) {
    entries.push({
      id: 'forfeit',
      category: 'lifecycle',
      actor: 'Treasury Controller',
      text: `forfeited ${formatCurrency(g.forfeited_amount, g.currency_code)} — ${g.forfeiture_reason || 'Bond called'}`,
      date: g.forfeited_at
    });
  }
  if (g.released_at) {
    entries.push({
      id: 'release',
      category: 'lifecycle',
      actor: g.released_by || 'Treasury Controller',
      text: `released ${formatCurrency(g.released_amount, g.currency_code)} — ${g.release_reason || 'Condition satisfied'}`,
      date: g.released_at
    });
  }
  for (const ext of g.extension_history || []) {
    entries.push({
      id: `ext-${ext.extended_at}`,
      category: 'lifecycle',
      actor: ext.actor,
      text: `extended validity from ${formatDisplayDate(ext.previous_valid_to)} to ${formatDisplayDate(ext.new_valid_to)}.`,
      date: ext.extended_at
    });
  }
  for (const ap of [...(g.approvals || [])].reverse()) {
    if (ap.status === 'pending') continue;
    entries.push({
      id: `ap-${ap.step_order}`,
      category: 'verification',
      actor: ap.approver_name,
      text: `${ap.status} ${ap.step_name}${ap.comment ? ` — ${ap.comment}` : ''}`,
      date: ap.decided_at || g.issued_at
    });
  }
  if (entries.length === 0) {
    entries.push({
      id: 'init',
      category: 'verification',
      actor: 'Procurement Officer',
      text: `registered ${g.guarantee_number} (${g.bank_reference}) pending bank verification.`,
      date: g.issued_at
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
    key: 'verification',
    label: activityFilter.value === 'verification' ? 'Verification ✓' : 'Verification',
    onClick: () => {
      activityFilter.value = 'verification';
    }
  },
  {
    key: 'lifecycle',
    label: activityFilter.value === 'lifecycle' ? 'Extensions & Settlement ✓' : 'Extensions & Settlement',
    onClick: () => {
      activityFilter.value = 'lifecycle';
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
  <div v-if="guarantee" class="detail-page">
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <BaseBadge :color="getGuaranteeStatusBadgeColor(guarantee.status)" size="sm">
            {{ formatGuaranteeStatusLabel(guarantee.status) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div v-if="!showApprovalRail" class="top-actions">
        <BaseDropdownMenu
          v-if="operationalMoreMenuItems.length > 0"
          :items="operationalMoreMenuItems"
          align="right"
          minWidth="210px"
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

        <AppButton v-if="isInForce" variant="primary" size="md" @click="openReleaseModal">
          <template #icon-left><Unlock :size="15" /></template>
          Release Guarantee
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
        <!-- CARD 1: Hero, Contextual Alerts & 6-Field Summary Grid -->
        <section class="detail-card">
          <div class="hero-header">
            <BaseAvatar
              :src="getSupplierLogoUrl(guarantee.supplier_id, guarantee.supplier_name)"
              :name="guarantee.supplier_name"
              size="lg"
              status="company"
              :bordered="true"
              :placeholder="!getSupplierLogoUrl(guarantee.supplier_id, guarantee.supplier_name)"
            />
            <div class="hero-body">
              <div class="hero-title-row">
                <h1 class="hero-title">{{ guarantee.supplier_name }}</h1>
                <BaseBadge color="indigo" size="sm">
                  {{ formatGuaranteeTypeLabel(guarantee.guarantee_type) }}
                </BaseBadge>
              </div>
              <div class="hero-meta-row">
                <span class="tabular-nums">{{ guarantee.guarantee_number }}</span>
                <span class="tabular-nums">{{ guarantee.bank_reference }}</span>
                <span v-if="guarantee.issuer_name">{{ guarantee.issuer_name }}</span>
                <button
                  v-if="guarantee.procurement_contract_id && guarantee.procurement_contract_number"
                  type="button"
                  class="inline-link tabular-nums"
                  @click="router.push(`/procurement/contracts/${guarantee.procurement_contract_id}`)"
                >
                  {{ guarantee.procurement_contract_number }}
                </button>
                <button
                  v-if="guarantee.purchase_order_id && guarantee.purchase_order_number"
                  type="button"
                  class="inline-link tabular-nums"
                  @click="router.push(`/procurement/orders/${guarantee.purchase_order_id}`)"
                >
                  {{ guarantee.purchase_order_number }}
                </button>
                <button
                  v-if="guarantee.framework_agreement_id && guarantee.framework_agreement_number"
                  type="button"
                  class="inline-link tabular-nums"
                  @click="router.push(`/procurement/agreements/${guarantee.framework_agreement_id}`)"
                >
                  {{ guarantee.framework_agreement_number }}
                </button>
              </div>
            </div>
          </div>

          <div
            v-if="
              guarantee.status === 'pending' ||
              guarantee.status === 'forfeited' ||
              guarantee.status === 'released' ||
              guarantee.status === 'expiring'
            "
            class="alert-stack"
          >
            <BaseAlert
              v-if="guarantee.status === 'pending'"
              type="subtle"
              status="info"
              title="Pending Bank Authentication"
              description="Verify the original bank instrument and authenticate it in the workflow rail."
            >
              <template #title-badge>
                <BaseBadge color="blue" size="sm">Editable</BaseBadge>
              </template>
              <template #button>
                <AppButton
                  variant="secondary-gray"
                  size="md"
                  @click="router.push(`/procurement/guarantees/${guarantee.id}/edit`)"
                >
                  <template #icon-left><Edit2 :size="14" /></template>
                  Edit Guarantee
                </AppButton>
              </template>
            </BaseAlert>

            <BaseAlert
              v-if="guarantee.status === 'expiring'"
              type="subtle"
              status="warning"
              title="Guarantee Expiring Soon"
              :description="`Validity expires on ${formatDisplayDate(guarantee.valid_to)}. Request a validity extension if the obligation remains open.`"
            >
              <template #title-badge>
                <BaseBadge color="warning" size="sm">Expiring</BaseBadge>
              </template>
              <template #button>
                <AppButton variant="secondary-gray" size="md" @click="openExtendModal">
                  <template #icon-left><CalendarPlus :size="14" /></template>
                  Extend
                </AppButton>
              </template>
            </BaseAlert>

            <BaseAlert
              v-if="guarantee.status === 'released'"
              type="subtle"
              status="success"
              title="Guarantee Released"
              :description="`${guarantee.release_reason || 'Obligation fulfilled.'} (Released ${formatDisplayDate(guarantee.released_at)})`"
            >
              <template #title-badge>
                <BaseBadge color="success" size="sm">Released</BaseBadge>
              </template>
            </BaseAlert>

            <BaseAlert
              v-if="guarantee.status === 'forfeited'"
              type="subtle"
              status="error"
              title="Guarantee Forfeited"
              :description="`${guarantee.forfeiture_reason || 'Bond called against issuer.'} (${formatCurrency(guarantee.forfeited_amount, guarantee.currency_code)})`"
            >
              <template #title-badge>
                <BaseBadge color="error" size="sm">Forfeited</BaseBadge>
              </template>
            </BaseAlert>
          </div>

          <div class="meta-grid">
            <div class="meta-cell">
              <span class="meta-label">Face Value</span>
              <span class="meta-value tabular-nums">
                <MoneyValue :value="formatCurrency(guarantee.guarantee_amount, guarantee.currency_code)" />
              </span>
              <span class="meta-sub tabular-nums">
                {{ guarantee.guarantee_percent ? `${guarantee.guarantee_percent}% of secured value` : 'Fixed amount' }}
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Remaining Exposure</span>
              <span class="meta-value tabular-nums">
                <MoneyValue :value="formatCurrency(remainingBalance, guarantee.currency_code)" />
              </span>
              <span class="meta-sub tabular-nums">
                Released <MoneyValue :value="formatCurrency(guarantee.released_amount, guarantee.currency_code)" />
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Validity Window</span>
              <span class="meta-value tabular-nums">
                {{ formatDisplayDate(guarantee.valid_from) }} →
                {{ formatDisplayDate(guarantee.valid_to) }}
              </span>
              <span class="meta-sub tabular-nums">
                Extensions: {{ guarantee.extension_count }}
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Claim Deadline</span>
              <span class="meta-value tabular-nums">
                {{ formatDisplayDate(guarantee.claim_deadline) }}
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Issued Date</span>
              <span class="meta-value tabular-nums">{{ formatDisplayDate(guarantee.issued_at) }}</span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Accounting Instrument #</span>
              <span class="meta-value tabular-nums">
                {{ guarantee.bank_guarantee_id ? `BG-ACC-${guarantee.bank_guarantee_id}` : 'Pending Sync' }}
              </span>
            </div>
          </div>
        </section>

        <!-- COLLAPSIBLE 1: Release Condition & Warranty Window -->
        <BaseCollapsible
          v-model="termsOpen"
          title="Release Condition & Warranty Terms"
          :default-open="false"
          radius="md"
        >
          <div class="collapsible-stack">
            <div class="prose-block">
              <span class="meta-label">Release Condition</span>
              <p class="prose-text">{{ guarantee.release_condition }}</p>
            </div>
            <div class="meta-grid">
              <div class="meta-cell">
                <span class="meta-label">Warranty Start</span>
                <span class="meta-value tabular-nums">
                  {{ formatDisplayDate(guarantee.warranty_start_at) }}
                </span>
              </div>
              <div class="meta-cell">
                <span class="meta-label">Warranty End</span>
                <span class="meta-value tabular-nums">
                  {{ formatDisplayDate(guarantee.warranty_end_at) }}
                </span>
              </div>
              <div class="meta-cell">
                <span class="meta-label">Forfeited Amount</span>
                <span class="meta-value tabular-nums">
                  <MoneyValue :value="formatCurrency(guarantee.forfeited_amount, guarantee.currency_code)" />
                </span>
              </div>
            </div>
          </div>
        </BaseCollapsible>

        <!-- COLLAPSIBLE 2: Extension History -->
        <BaseCollapsible
          v-model="extensionsOpen"
          title="Validity Extension History"
          :default-open="false"
          flush
          radius="md"
        >
          <template #header-right>
            <span class="collapsible-note tabular-nums">
              {{ (guarantee.extension_history || []).length }} recorded
            </span>
          </template>

          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Extended Date</th>
                  <th>Previous Valid To</th>
                  <th>New Valid To</th>
                  <th>New Claim Deadline</th>
                  <th>Recorded By</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="!guarantee.extension_history || guarantee.extension_history.length === 0">
                  <td colspan="5" class="empty-table-cell">No validity extensions recorded.</td>
                </tr>
                <tr v-for="ext in guarantee.extension_history" :key="ext.extended_at">
                  <td class="td-lead tabular-nums">
                    <span class="cell-primary">{{ formatDisplayDate(ext.extended_at) }}</span>
                  </td>
                  <td class="tabular-nums">{{ formatDisplayDate(ext.previous_valid_to) }}</td>
                  <td class="tabular-nums">{{ formatDisplayDate(ext.new_valid_to) }}</td>
                  <td class="tabular-nums">{{ formatDisplayDate(ext.new_claim_deadline) }}</td>
                  <td>{{ ext.actor }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </BaseCollapsible>

        <!-- COLLAPSIBLE 3: Supporting Documents -->
        <BaseCollapsible
          v-model="documentsOpen"
          title="Supporting Documents"
          :default-open="false"
          flush
          radius="md"
        >
          <template #header-right>
            <span class="collapsible-note tabular-nums">
              {{ (guarantee.document_files || []).length }}
              {{ (guarantee.document_files || []).length === 1 ? 'file' : 'files' }}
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
                <tr v-if="!guarantee.document_files || guarantee.document_files.length === 0">
                  <td colspan="5" class="empty-table-cell">No documents attached.</td>
                </tr>
                <tr v-for="file in guarantee.document_files" :key="file.id">
                  <td class="td-lead"><span class="cell-primary">{{ file.file_name }}</span></td>
                  <td>{{ file.uploaded_by }}</td>
                  <td class="tabular-nums">{{ formatDisplayDate(file.uploaded_at) }}</td>
                  <td class="td-num tabular-nums">{{ formatFileSize(file.file_size) }}</td>
                  <td class="td-actions">
                    <button
                      type="button"
                      class="btn-action-dots"
                      title="Download"
                      aria-label="Download document"
                      @click="handleDownloadDoc(file.file_name)"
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
          decision-title="Bank Instrument Verification"
          decision-description="Confirm authenticity with the issuing bank before placing this guarantee In Force."
          submit-label="Submit Verification"
          :can-decide="showApprovalRail"
          :remark-placeholder="approvalRemarkPlaceholder"
          :remark-error="remarkError"
          @submit="handleApprovalSubmit"
        />
      </aside>
    </div>

    <!-- Extend Modal -->
    <QuickCreateModal
      v-model:show="showExtendModal"
      :title="`Extend Validity — ${guarantee.guarantee_number}`"
      save-label="Save Extension"
      :show-expand-button="false"
      width="md"
      @save="handleSaveExtend"
    >
      <div class="modal-stack">
        <div class="modal-grid-2">
          <FormInput
            v-model="extendForm.new_valid_to"
            type="date"
            label="New Valid To Date"
            :required="true"
          />
          <FormInput
            v-model="extendForm.new_claim_deadline"
            type="date"
            label="New Claim Deadline"
          />
        </div>
      </div>
    </QuickCreateModal>

    <!-- Release Modal -->
    <QuickCreateModal
      v-model:show="showReleaseModal"
      :title="`Release Guarantee — ${guarantee.guarantee_number}`"
      save-label="Release Guarantee"
      :show-expand-button="false"
      width="md"
      @save="handleSaveRelease"
    >
      <div class="modal-stack">
        <FormInput
          :model-value="releaseForm.amount"
          type="number"
          :min="0"
          :label="`Release Amount (${guarantee.currency_code})`"
          :required="true"
          @update:model-value="(v) => (releaseForm.amount = v === '' ? 0 : Number(v))"
        />
        <FormCheckbox
          v-model="releaseForm.condition_verified"
          label="Release Condition Satisfied"
          :description="guarantee.release_condition || 'Confirm all contractual release requirements have been fulfilled.'"
        />
        <FormTextarea
          v-model="releaseForm.reason"
          label="Release Justification"
          :rows="3"
          :required="true"
        />
      </div>
    </QuickCreateModal>

    <!-- Forfeit Modal -->
    <QuickCreateModal
      v-model:show="showForfeitModal"
      :title="`Forfeit Bond — ${guarantee.guarantee_number}`"
      save-label="Confirm Forfeiture"
      :show-expand-button="false"
      width="md"
      @save="handleSaveForfeit"
    >
      <div class="modal-stack">
        <FormInput
          :model-value="forfeitForm.amount"
          type="number"
          :min="0"
          :label="`Forfeit Amount (${guarantee.currency_code})`"
          :required="true"
          @update:model-value="(v) => (forfeitForm.amount = v === '' ? 0 : Number(v))"
        />
        <FormTextarea
          v-model="forfeitForm.reason"
          label="Forfeiture Reason"
          :rows="3"
          :required="true"
        />
      </div>
    </QuickCreateModal>
  </div>

  <div v-else class="detail-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />
    <section class="detail-card">
      <p class="prose-text">Supplier guarantee record not found.</p>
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

.meta-sub,
.collapsible-note {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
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

.th-lead,
.td-lead {
  padding-left: 24px !important;
}

.th-num,
.td-num {
  text-align: left !important;
}

.th-actions,
.td-actions {
  width: 72px;
  text-align: center !important;
  padding-right: 24px !important;
}

.cell-primary {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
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

.modal-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}
</style>
