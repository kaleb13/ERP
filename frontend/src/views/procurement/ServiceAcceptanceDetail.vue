<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import {
  Download, Edit2, ExternalLink, Filter, MoreVertical, Printer
} from 'lucide-vue-next';
import { useToast } from '../../composables/useToast';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import ApprovalWorkflowRail, {
  type ApprovalResolutionOption,
  type ApprovalWorkflowStep
} from '../../components/common/workflow/ApprovalWorkflowRail.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDrawer from '../../components/common/overlays/BaseDrawer.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import { formatDisplayDate, formatDisplayDateRange } from '../../utils/dateFormat';
import { getSupplierLogoUrl } from './supplierData';
import {
  serviceAcceptancesStore,
  type ServiceAcceptanceLineRecord,
  type ServiceAcceptanceType,
  type DocumentFileEntry,
  serviceAcceptanceTypeOptions,
  formatCurrency,
  formatFileSize,
  formatNumber,
  getServiceAcceptanceBadgeColor,
  getPurchaseOrderById,
  applyApprovedServiceAcceptanceToPo,
  validateServiceAcceptanceForSubmission,
  stripRichHtml
} from './goodsReceiptData';

const router = useRouter();
const route = useRoute();
const { toast } = useToast();

const acceptanceId = computed(() => Number(route.params.id));
const acceptance = computed(
  () => serviceAcceptancesStore.value.find((a) => a.id === acceptanceId.value) ?? null
);

const linkedPo = computed(() =>
  acceptance.value ? getPurchaseOrderById(acceptance.value.purchase_order_id) : null
);
const currencyCode = computed(() => linkedPo.value?.currency_code || 'ETB');

// ─── Reactive UI State ───────────────────────────────────────────────────────
const isFocusCollapsed = ref(false);
const selectedResolution = ref('');
const decisionRemark = ref('');
const resolutionError = ref<string | undefined>(undefined);
const remarkError = ref<string | undefined>(undefined);
const isSubmittingDecision = ref(false);

const deliverablesOpen = ref(false);
const documentsOpen = ref(false);
const activityFilter = ref<'all' | 'status' | 'approval'>('all');

// Right Slide-Over Line Inspector Drawer
const inspectedLine = ref<ServiceAcceptanceLineRecord | null>(null);
const showLineDrawer = ref(false);

const openLineDrawer = (line: ServiceAcceptanceLineRecord) => {
  inspectedLine.value = line;
  showLineDrawer.value = true;
};

watch(
  acceptanceId,
  () => {
    decisionRemark.value = '';
    resolutionError.value = undefined;
    remarkError.value = undefined;
    deliverablesOpen.value = false;
    documentsOpen.value = false;
    activityFilter.value = 'all';
    showLineDrawer.value = false;
    inspectedLine.value = null;
  },
  { immediate: true }
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Service Acceptances', to: '/procurement/service-acceptances' },
  { label: acceptance.value ? acceptance.value.acceptance_number : 'Service Acceptance' }
]);

// ─── Formatters & Derived Metrics ────────────────────────────────────────────
const formatStatusLabel = (s: string): string =>
  s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

const formatTypeLabel = (t: ServiceAcceptanceType): string =>
  serviceAcceptanceTypeOptions.find((o) => o.value === t)?.label ?? t;

const isTerminal = computed(() =>
  Boolean(acceptance.value && ['approved', 'rejected', 'cancelled'].includes(acceptance.value.status))
);
const showApprovalRail = computed(() => Boolean(acceptance.value && !isTerminal.value));

const grossAmount = computed(() => Number(acceptance.value?.total_accepted_amount || 0));
const deductionAmount = computed(() => Number(acceptance.value?.total_deduction_amount || 0));
const retentionAmount = computed(() => Number(acceptance.value?.retention_amount || 0));
const netAmount = computed(() => Number(acceptance.value?.net_amount || 0));

const getLineNetAmount = (line: ServiceAcceptanceLineRecord): number =>
  Math.max(0, Number(line.accepted_amount || 0) - Number(line.deduction_amount || 0));

const lastReturnReason = computed(() => {
  if (!acceptance.value || acceptance.value.status !== 'returned') return '';
  return (
    [...(acceptance.value.status_logs || [])]
      .reverse()
      .find((l) => l.to_status === 'returned')?.reason ||
    'Returned to service owner for deliverable or SLA clarification.'
  );
});

const lastCloseReason = computed(() => {
  if (!acceptance.value) return '';
  return (
    [...(acceptance.value.status_logs || [])]
      .reverse()
      .find((l) => l.to_status === acceptance.value!.status)?.reason ||
    `${acceptance.value.acceptance_number} is finalized as ${formatStatusLabel(acceptance.value.status)} and locked.`
  );
});

const deliverablesSummary = computed(() => {
  if (!acceptance.value) return '';
  return acceptance.value.performance_note ? 'Scope, evidence & SLA note' : 'Scope & evidence';
});

const documentsSummary = computed(() => {
  const count = acceptance.value?.document_files?.length ?? 0;
  return count === 0 ? 'No files' : `${count} ${count === 1 ? 'file' : 'files'}`;
});

// ─── Top Bar Actions (Post-Approval Only) ────────────────────────────────────
const operationalMoreMenuItems = computed<DropdownMenuItem[]>(() => {
  if (!acceptance.value || showApprovalRail.value) return [];
  return [
    {
      key: 'print',
      label: 'Print Acceptance Certificate',
      icon: Printer,
      onClick: () => window.print()
    }
  ];
});

const handleDownloadDocumentFile = (file: DocumentFileEntry) => {
  if (typeof window === 'undefined') return;
  const href =
    file.data_url ||
    URL.createObjectURL(
      new Blob(
        [
          `Haleta ERP Supporting Document\nCertificate: ${acceptance.value?.acceptance_number}\nFile: ${file.file_name}\nUploaded By: ${file.uploaded_by}`
        ],
        { type: file.mime_type || 'text/plain' }
      )
    );
  const link = document.createElement('a');
  link.href = href;
  link.download = file.file_name;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  if (!file.data_url) URL.revokeObjectURL(href);
  toast.info(`Downloading ${file.file_name}...`);
};

// ─── ApprovalWorkflowRail Configuration ──────────────────────────────────────
const decisionTitle = computed(() =>
  acceptance.value?.status === 'submitted'
    ? 'Acceptance Sign-Off'
    : 'Submit Service Acceptance'
);

const decisionDescription = computed(() => {
  if (acceptance.value?.status === 'submitted') {
    return 'Approving this certificate updates Purchase Order & Contract milestone balances and releases the net payable for AP invoice matching.';
  }
  if (acceptance.value?.status === 'returned') {
    return 'Address the reviewer feedback and resubmit this service acceptance certificate for sign-off.';
  }
  return 'Confirm service period, deliverable evidence, and SLA deductions before submitting for Operations approval.';
});

const resolutionOptions = computed<ApprovalResolutionOption[]>(() => {
  const st = acceptance.value?.status;
  if (st === 'draft' || st === 'returned') {
    return [
      { value: 'submitted', label: 'Submit for Approval' },
      { value: 'cancelled', label: 'Cancel Certificate' }
    ];
  }
  if (st === 'submitted') {
    return [
      { value: 'approved', label: 'Approve & Certify for AP' },
      { value: 'returned', label: 'Return for Revision' },
      { value: 'rejected', label: 'Reject Certificate' }
    ];
  }
  return [];
});

watch(
  () => acceptance.value?.status,
  () => {
    selectedResolution.value = resolutionOptions.value[0]?.value || '';
    resolutionError.value = undefined;
    remarkError.value = undefined;
  },
  { immediate: true }
);

const submitLabel = computed(() => {
  if (selectedResolution.value === 'submitted') return 'Submit for Approval';
  if (selectedResolution.value === 'approved') return 'Approve Certificate';
  if (selectedResolution.value === 'returned') return 'Return for Revision';
  if (selectedResolution.value === 'rejected') return 'Reject Certificate';
  if (selectedResolution.value === 'cancelled') return 'Cancel Certificate';
  return 'Submit Decision';
});

const workflowSteps = computed<ApprovalWorkflowStep[]>(() => {
  const rec = acceptance.value;
  if (!rec) return [];
  const approvals = rec.approvals || [];
  if (approvals.length > 0) {
    const firstPending = approvals.findIndex((a) => a.decision === 'pending');
    return approvals.map((a, idx) => {
      let state: ApprovalWorkflowStep['state'] = 'queued';
      if (a.decision === 'approved') state = 'done';
      else if (a.decision === 'rejected' || a.decision === 'returned') state = 'error';
      else if (rec.status === 'rejected' || rec.status === 'cancelled') state = 'error';
      else if (idx === firstPending) state = 'active';
      return {
        id: a.id,
        title: a.step_name,
        subtitle: `${a.approver_name} · ${a.approver_role}`,
        timestamp: a.decided_at ? formatDisplayDate(a.decided_at) : undefined,
        remarks: a.remark || undefined,
        state
      };
    });
  }
  return [
    {
      id: 'owner',
      title: 'Service Owner Verification',
      subtitle: rec.service_owner_name || 'Service Owner',
      state: rec.status === 'draft' ? 'active' : 'done'
    },
    {
      id: 'ops',
      title: 'Operations Head Acceptance Sign-Off',
      subtitle: 'Head of Operations',
      state: rec.status === 'submitted' ? 'active' : 'queued'
    }
  ];
});

const handleSubmitDecision = () => {
  const rec = acceptance.value;
  if (!rec || isTerminal.value) return;
  resolutionError.value = undefined;
  remarkError.value = undefined;

  const target = selectedResolution.value;
  const remarkText = decisionRemark.value.trim();

  if (!target) {
    resolutionError.value = 'Select a resolution before submitting.';
    return;
  }
  if (['returned', 'rejected', 'cancelled'].includes(target) && !remarkText) {
    remarkError.value = 'Enter a remark explaining this decision.';
    return;
  }
  if (target === 'submitted') {
    const err = validateServiceAcceptanceForSubmission(rec);
    if (err) {
      toast.error(err);
      return;
    }
  }

  isSubmittingDecision.value = true;
  const prev = rec.status;
  const nowIso = new Date().toISOString();

  setTimeout(() => {
    isSubmittingDecision.value = false;
    if (!rec.status_logs) rec.status_logs = [];
    if (!rec.approvals) rec.approvals = [];

    if (target === 'submitted') {
      rec.status = 'submitted';
      if (rec.approvals[0]) {
        rec.approvals[0].decision = 'approved';
        rec.approvals[0].decided_at = nowIso.slice(0, 16).replace('T', ' ');
        if (remarkText) rec.approvals[0].remark = remarkText;
      }
      if (rec.approvals[1] && rec.approvals[1].decision === 'returned') {
        rec.approvals[1].decision = 'pending';
        rec.approvals[1].decided_at = null;
        rec.approvals[1].remark = null;
      }
      rec.status_logs.push({
        id: Date.now(),
        from_status: prev,
        to_status: 'submitted',
        changed_at: nowIso,
        changed_by: rec.service_owner_name || 'Service Owner',
        reason: remarkText || 'Submitted service acceptance certificate for sign-off.'
      });
      toast.success(`${rec.acceptance_number} submitted for approval.`);
    } else if (target === 'approved') {
      rec.status = 'approved';
      rec.accepted_at = nowIso;
      const lastIdx = rec.approvals.length - 1;
      if (lastIdx >= 0) {
        rec.approvals[lastIdx].decision = 'approved';
        rec.approvals[lastIdx].decided_at = nowIso.slice(0, 16).replace('T', ' ');
        if (remarkText) rec.approvals[lastIdx].remark = remarkText;
      }
      rec.status_logs.push({
        id: Date.now(),
        from_status: prev,
        to_status: 'approved',
        changed_at: nowIso,
        changed_by: rec.approvals[lastIdx]?.approver_name || 'Operations Approver',
        reason: remarkText || 'Signed and approved for AP matching.'
      });
      applyApprovedServiceAcceptanceToPo(rec);
      toast.success(`${rec.acceptance_number} approved and synced with ${rec.purchase_order_number}.`);
    } else if (target === 'returned') {
      rec.status = 'returned';
      const lastIdx = rec.approvals.length - 1;
      if (lastIdx >= 0) {
        rec.approvals[lastIdx].decision = 'returned';
        rec.approvals[lastIdx].decided_at = nowIso.slice(0, 16).replace('T', ' ');
        rec.approvals[lastIdx].remark = remarkText;
      }
      rec.status_logs.push({
        id: Date.now(),
        from_status: prev,
        to_status: 'returned',
        changed_at: nowIso,
        changed_by: rec.approvals[lastIdx]?.approver_name || 'Operations Approver',
        reason: remarkText
      });
      toast.warning(`${rec.acceptance_number} returned for revision.`);
    } else if (target === 'rejected' || target === 'cancelled') {
      rec.status = target;
      const pendingIdx = rec.approvals.findIndex((a) => a.decision === 'pending');
      if (pendingIdx >= 0) {
        rec.approvals[pendingIdx].decision = 'rejected';
        rec.approvals[pendingIdx].decided_at = nowIso.slice(0, 16).replace('T', ' ');
        rec.approvals[pendingIdx].remark = remarkText;
      }
      rec.status_logs.push({
        id: Date.now(),
        from_status: prev,
        to_status: target,
        changed_at: nowIso,
        changed_by: 'Operations Approver',
        reason: remarkText
      });
      toast.warning(`${rec.acceptance_number} marked ${formatStatusLabel(target)}.`);
    }

    decisionRemark.value = '';
  }, 150);
};

// ─── Canonical Transparent-Canvas Activity Log (Figma 10679:31692) ───────────
interface ActivityEntry {
  id: string;
  category: 'status' | 'approval';
  actor: string;
  text: string;
  date: string;
}

const activityEntries = computed<ActivityEntry[]>(() => {
  const rec = acceptance.value;
  if (!rec) return [];
  const entries: ActivityEntry[] = [];

  for (const log of [...(rec.status_logs || [])].reverse()) {
    entries.push({
      id: `log-${log.id}`,
      category: 'status',
      actor: log.changed_by || 'System',
      text:
        log.reason ||
        `Moved ${rec.acceptance_number} to ${formatStatusLabel(log.to_status)}.`,
      date: log.changed_at
    });
  }

  for (const ap of [...(rec.approvals || [])].reverse()) {
    if (ap.decision === 'pending') continue;
    entries.push({
      id: `ap-${ap.id}`,
      category: 'approval',
      actor: ap.approver_name,
      text: `${formatStatusLabel(ap.decision)} ${ap.step_name}${ap.remark ? ` — ${ap.remark}` : ''}`,
      date: ap.decided_at || rec.service_period_to
    });
  }

  if (entries.length === 0) {
    entries.push({
      id: 'init',
      category: 'status',
      actor: rec.service_owner_name || 'Service Owner',
      text: `Recorded ${rec.acceptance_number} in ${formatStatusLabel(rec.status)} status.`,
      date: rec.service_period_from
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
    key: 'status',
    label: activityFilter.value === 'status' ? 'Lifecycle ✓' : 'Lifecycle',
    onClick: () => {
      activityFilter.value = 'status';
    }
  },
  {
    key: 'approval',
    label: activityFilter.value === 'approval' ? 'Approvals ✓' : 'Approvals',
    onClick: () => {
      activityFilter.value = 'approval';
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
  <div v-if="acceptance" class="detail-page">
    <!-- Transparent Breadcrumb Bar (Clean during Approval; Next-Step CTA once Finalized) -->
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <BaseBadge :color="getServiceAcceptanceBadgeColor(acceptance.status)" size="sm">
            {{ formatStatusLabel(acceptance.status) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div v-if="!showApprovalRail && operationalMoreMenuItems.length > 0" class="top-actions">
        <BaseDropdownMenu
          :items="operationalMoreMenuItems"
          align="right"
          minWidth="220px"
        >
          <template #trigger="{ toggle }">
            <AppButton variant="secondary-gray" size="sm" aria-label="More actions" @click="toggle">
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>
      </div>
    </div>

    <!-- Layout: Two-Column Split while Approval Active; Full-Width Dossier once Finalized -->
    <div
      class="detail-layout"
      :class="{
        'detail-layout--split': showApprovalRail,
        'detail-layout--collapsed': showApprovalRail && isFocusCollapsed
      }"
    >
      <div class="dossier-column">
        <!-- CARD 1: Compact Hero, Contextual Alerts & 6-Field Certification Summary -->
        <section class="detail-card">
          <div class="hero-header">
            <BaseAvatar
              :src="getSupplierLogoUrl(acceptance.supplier_id, acceptance.supplier_name)"
              :name="acceptance.supplier_name"
              size="lg"
              status="company"
              :bordered="true"
              :placeholder="!getSupplierLogoUrl(acceptance.supplier_id, acceptance.supplier_name)"
            />
            <div class="hero-body">
              <div class="hero-title-row">
                <h1 class="hero-title">{{ acceptance.supplier_name }}</h1>
                <BaseBadge :color="acceptance.is_final_acceptance ? 'indigo' : 'blue'" size="sm">
                  {{
                    acceptance.is_final_acceptance
                      ? 'Final Acceptance'
                      : formatTypeLabel(acceptance.acceptance_type)
                  }}
                </BaseBadge>
              </div>
              <div class="hero-meta-row">
                <span class="tabular-nums">{{ acceptance.acceptance_number }}</span>
                <button
                  type="button"
                  class="inline-link tabular-nums"
                  @click="router.push(`/procurement/orders/${acceptance.purchase_order_id}`)"
                >
                  {{ acceptance.purchase_order_number }}
                </button>
                <button
                  v-if="acceptance.procurement_contract_id && acceptance.procurement_contract_number"
                  type="button"
                  class="inline-link tabular-nums"
                  @click="router.push(`/procurement/contracts/${acceptance.procurement_contract_id}`)"
                >
                  {{ acceptance.procurement_contract_number }}
                </button>
                <span v-else-if="acceptance.procurement_contract_number" class="tabular-nums">
                  {{ acceptance.procurement_contract_number }}
                </span>
                <span class="tabular-nums">
                  {{ formatDisplayDateRange(acceptance.service_period_from, acceptance.service_period_to) }}
                </span>
                <span>{{ acceptance.service_owner_name }}</span>
              </div>
            </div>
          </div>

          <!-- Contextual Nested Alert Banners (Actions inside #button, status-matched #title-badge) -->
          <div
            v-if="
              acceptance.status === 'returned' ||
              acceptance.status === 'rejected' ||
              acceptance.status === 'cancelled' ||
              deductionAmount > 0 ||
              retentionAmount > 0
            "
            class="alert-stack"
          >
            <BaseAlert
              v-if="acceptance.status === 'returned'"
              type="subtle"
              status="warning"
              title="Returned for Revision"
              :description="lastReturnReason"
            >
              <template #title-badge>
                <BaseBadge color="warning" size="sm">Action Needed</BaseBadge>
              </template>
              <template #button>
                <AppButton
                  variant="secondary-gray"
                  size="sm"
                  @click="router.push(`/procurement/service-acceptances/${acceptance.id}/edit`)"
                >
                  <template #icon-left><Edit2 :size="14" /></template>
                  Revise Certificate
                </AppButton>
              </template>
            </BaseAlert>

            <BaseAlert
              v-if="acceptance.status === 'rejected' || acceptance.status === 'cancelled'"
              type="subtle"
              status="error"
              :title="
                acceptance.status === 'rejected'
                  ? 'Certificate Rejected'
                  : 'Certificate Cancelled'
              "
              :description="lastCloseReason"
            >
              <template #title-badge>
                <BaseBadge color="error" size="sm">
                  {{ formatStatusLabel(acceptance.status) }}
                </BaseBadge>
              </template>
            </BaseAlert>

            <BaseAlert
              v-if="
                (deductionAmount > 0 || retentionAmount > 0) &&
                acceptance.status !== 'rejected' &&
                acceptance.status !== 'cancelled'
              "
              type="subtle"
              status="warning"
              :title="
                deductionAmount > 0 && retentionAmount > 0
                  ? 'SLA Deductions & Contract Retention Applied'
                  : deductionAmount > 0
                    ? 'SLA Penalty Deduction Applied'
                    : `Contract Retention Holdback (${acceptance.retention_percent || 0}%)`
              "
              :description="
                deductionAmount > 0 && retentionAmount > 0
                  ? `Net payable reflects ${formatCurrency(deductionAmount, currencyCode)} in SLA deductions and ${formatCurrency(retentionAmount, currencyCode)} (${acceptance.retention_percent || 0}%) contractual retention.`
                  : deductionAmount > 0
                    ? stripRichHtml(acceptance.performance_note) ||
                      `${formatCurrency(deductionAmount, currencyCode)} deducted from gross accepted value for SLA shortfalls.`
                    : `${formatCurrency(retentionAmount, currencyCode)} held back until defect-liability completion.`
              "
            >
              <template #title-badge>
                <BaseBadge color="warning" size="sm">Adjustment</BaseBadge>
              </template>
            </BaseAlert>
          </div>

          <!-- 6-Field Certification Summary Grid -->
          <div class="kv-grid-3">
            <div class="kv-item">
              <span class="kv-label">Net Payable</span>
              <span class="kv-value kv-strong tabular-nums">
                <MoneyValue :value="formatCurrency(netAmount, currencyCode)" />
              </span>
              <span class="kv-sub tabular-nums">
                Gross <MoneyValue :value="formatCurrency(grossAmount, currencyCode)" />
              </span>
            </div>

            <div class="kv-item">
              <span class="kv-label">SLA Deductions &amp; Retention</span>
              <span class="kv-value tabular-nums">
                {{
                  deductionAmount > 0
                    ? `-${formatCurrency(deductionAmount, currencyCode)}`
                    : 'No SLA penalties'
                }}
              </span>
              <span class="kv-sub tabular-nums">
                {{
                  retentionAmount > 0
                    ? `Retention -${formatCurrency(retentionAmount, currencyCode)} (${acceptance.retention_percent || 0}%)`
                    : '0% retention holdback'
                }}
              </span>
            </div>

            <div class="kv-item">
              <span class="kv-label">Service Period</span>
              <span class="kv-value tabular-nums">
                {{ formatDisplayDateRange(acceptance.service_period_from, acceptance.service_period_to) }}
              </span>
              <span class="kv-sub">
                {{
                  acceptance.is_final_acceptance
                    ? 'Final handover — starts warranty clock'
                    : 'Interim periodic certification'
                }}
              </span>
            </div>

            <div class="kv-item">
              <span class="kv-label">Purchase Order &amp; Contract</span>
              <span class="kv-value tabular-nums">
                <button
                  type="button"
                  class="inline-link"
                  @click="router.push(`/procurement/orders/${acceptance.purchase_order_id}`)"
                >
                  {{ acceptance.purchase_order_number }}
                </button>
              </span>
              <span class="kv-sub tabular-nums">
                {{ acceptance.procurement_contract_number || 'No linked contract' }}
              </span>
            </div>

            <div class="kv-item">
              <span class="kv-label">Certifying Service Owner</span>
              <span class="kv-value">{{ acceptance.service_owner_name }}</span>
              <span class="kv-sub">Independent business owner sign-off</span>
            </div>

            <div class="kv-item">
              <span class="kv-label">Acceptance Type &amp; Sign-Off</span>
              <span class="kv-value">{{ formatTypeLabel(acceptance.acceptance_type) }}</span>
              <span class="kv-sub tabular-nums">
                {{
                  acceptance.accepted_at
                    ? `Signed ${formatDisplayDate(acceptance.accepted_at)}`
                    : 'Awaiting final signature'
                }}
              </span>
            </div>
          </div>
        </section>

        <!-- CARD 2: Primary Edge-to-Edge Certified Service Lines Table -->
        <section class="detail-card flush-table-card">
          <div class="table-card-header">
            <h2 class="section-title">Certified Service Lines</h2>
            <span class="table-count-note tabular-nums">
              {{ acceptance.lines.length }}
              {{ acceptance.lines.length === 1 ? 'line' : 'lines' }}
            </span>
          </div>

          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Deliverable</th>
                  <th class="th-num">Accepted Qty</th>
                  <th class="th-num">Gross Accepted</th>
                  <th class="th-num">SLA Deduction</th>
                  <th class="th-num">Net Line</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="acceptance.lines.length === 0">
                  <td colspan="5" class="empty-table-cell">No service lines recorded.</td>
                </tr>
                <tr
                  v-for="line in acceptance.lines"
                  :key="line.id"
                  class="clickable-row"
                  @click="openLineDrawer(line)"
                >
                  <td class="td-lead">
                    <div class="cell-stack">
                      <span class="cell-primary">{{ line.description }}</span>
                      <span class="cell-sub tabular-nums">
                        Line #{{ line.line_number }} · PO Line #{{ line.purchase_order_line_id }}
                        <template v-if="line.deduction_reason"> · {{ line.deduction_reason }}</template>
                      </span>
                    </div>
                  </td>
                  <td class="td-num cell-nowrap tabular-nums">
                    <span class="cell-tertiary">
                      {{
                        line.accepted_quantity != null
                          ? `${formatNumber(line.accepted_quantity)} ${line.unit || 'unit'}`
                          : line.accepted_percent != null
                            ? `${line.accepted_percent}%`
                            : '—'
                      }}
                    </span>
                  </td>
                  <td class="td-num cell-nowrap tabular-nums">
                    <span class="cell-tertiary">
                      <MoneyValue :value="formatCurrency(line.accepted_amount, currencyCode)" />
                    </span>
                  </td>
                  <td class="td-num cell-nowrap tabular-nums">
                    <span class="cell-tertiary">
                      {{
                        line.deduction_amount > 0
                          ? `-${formatCurrency(line.deduction_amount, currencyCode)}`
                          : '—'
                      }}
                    </span>
                  </td>
                  <td class="td-num cell-nowrap tabular-nums">
                    <span class="cell-primary">
                      <MoneyValue :value="formatCurrency(getLineNetAmount(line), currencyCode)" />
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- COLLAPSIBLE 1: Deliverables, Evidence & SLA Notes (Collapsed by Default) -->
        <BaseCollapsible
          v-model="deliverablesOpen"
          title="Deliverables, Evidence & SLA Notes"
          :default-open="false"
          radius="md"
        >
          <template #header-right>
            <span class="collapsible-note">{{ deliverablesSummary }}</span>
          </template>

          <div class="notes-grid">
            <div class="note-block">
              <span class="kv-label">Deliverable Scope Delivered</span>
              <p class="prose-block">
                {{ stripRichHtml(acceptance.deliverable_description) || '—' }}
              </p>
            </div>
            <div class="note-block">
              <span class="kv-label">Completion Evidence</span>
              <p class="prose-block">
                {{ stripRichHtml(acceptance.completion_evidence) || '—' }}
              </p>
            </div>
            <div v-if="acceptance.performance_note" class="note-block note-block--full">
              <span class="kv-label">Performance &amp; SLA Notes</span>
              <p class="prose-block">{{ stripRichHtml(acceptance.performance_note) }}</p>
            </div>
          </div>
        </BaseCollapsible>

        <!-- COLLAPSIBLE 2: Supporting Documents (Collapsed by Default, Flush Table) -->
        <BaseCollapsible
          v-model="documentsOpen"
          title="Supporting Documents"
          :default-open="false"
          flush
          radius="md"
        >
          <template #header-right>
            <span class="collapsible-note tabular-nums">{{ documentsSummary }}</span>
          </template>

          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">File Name</th>
                  <th>Uploaded By</th>
                  <th>Uploaded Date</th>
                  <th class="th-num">Size</th>
                  <th class="th-actions">Action</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="!acceptance.document_files || acceptance.document_files.length === 0">
                  <td colspan="5" class="empty-table-cell">No supporting files attached.</td>
                </tr>
                <tr v-for="file in acceptance.document_files || []" :key="file.id">
                  <td class="td-lead">
                    <span class="cell-primary">{{ file.file_name }}</span>
                  </td>
                  <td class="cell-nowrap">
                    <span class="cell-tertiary">{{ file.uploaded_by }}</span>
                  </td>
                  <td class="cell-nowrap tabular-nums">
                    <span class="cell-tertiary">{{ formatDisplayDate(file.uploaded_at) }}</span>
                  </td>
                  <td class="td-num cell-nowrap tabular-nums">
                    <span class="cell-tertiary">{{ formatFileSize(file.file_size) }}</span>
                  </td>
                  <td class="td-actions">
                    <AppButton
                      variant="secondary-gray"
                      size="sm"
                      :icon-only="true"
                      title="Download file"
                      aria-label="Download file"
                      @click="handleDownloadDocumentFile(file)"
                    >
                      <Download :size="15" />
                    </AppButton>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </BaseCollapsible>

        <!-- Bottom Section: Canonical Transparent-Canvas Activity Log (Figma 10679:31692) -->
        <div class="activity-log-section">
          <div class="activity-header-row">
            <h3 class="activity-section-title">Activity Log</h3>

            <div class="activity-header-actions">
              <BaseDropdownMenu :items="activityFilterMenuItems" align="right" minWidth="180px">
                <template #trigger="{ isOpen, toggle }">
                  <AppButton
                    variant="secondary-gray"
                    size="md"
                    :iconOnly="true"
                    :active="isOpen || activityFilter !== 'all'"
                    title="Filter activity"
                    aria-label="Filter activity log"
                    @click="toggle"
                  >
                    <Filter :size="16" />
                  </AppButton>
                </template>
              </BaseDropdownMenu>

              <BaseDropdownMenu :items="activityMoreMenuItems" align="right" minWidth="180px">
                <template #trigger="{ isOpen, toggle }">
                  <AppButton
                    variant="secondary-gray"
                    size="md"
                    :iconOnly="true"
                    :active="isOpen"
                    title="Activity actions"
                    aria-label="Activity actions"
                    @click="toggle"
                  >
                    <MoreVertical :size="16" />
                  </AppButton>
                </template>
              </BaseDropdownMenu>
            </div>
          </div>

          <div v-if="filteredActivityLogs.length === 0" class="activity-empty-state">
            No activity matches the selected filter.
          </div>

          <div v-else class="activity-timeline">
            <div
              v-for="(entry, idx) in filteredActivityLogs"
              :key="entry.id"
              class="activity-row"
            >
              <div class="timeline-track">
                <span :class="['timeline-dot', { latest: idx === 0 }]" />
                <span
                  v-if="idx < filteredActivityLogs.length - 1"
                  class="timeline-line"
                />
              </div>
              <div class="activity-body">
                <p class="activity-row-text">
                  {{ entry.actor }} — {{ entry.text }} — {{ formatDisplayDate(entry.date) }}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- RIGHT RAIL: Archetype 1 ApprovalWorkflowRail (Shown strictly while Draft / Submitted / Returned) -->
      <ApprovalWorkflowRail
        v-if="showApprovalRail"
        v-model:collapsed="isFocusCollapsed"
        v-model:resolution="selectedResolution"
        v-model:remark="decisionRemark"
        :can-decide="true"
        :decision-title="decisionTitle"
        :decision-description="decisionDescription"
        :resolution-options="resolutionOptions"
        :resolution-error="resolutionError"
        :remark-error="remarkError"
        :destructive-resolutions="['rejected', 'cancelled']"
        :submit-label="submitLabel"
        :submitting="isSubmittingDecision"
        steps-title="Approval Steps"
        :steps="workflowSteps"
        @submit="handleSubmitDecision"
      />
    </div>

    <!-- RIGHT SLIDE-OVER DRAWER: Certified Service Line Inspector -->
    <BaseDrawer
      v-model:show="showLineDrawer"
      position="right"
      width="680px"
      :title="inspectedLine ? inspectedLine.description : 'Service Line'"
      :subtitle="inspectedLine ? `Line #${inspectedLine.line_number} · PO Line #${inspectedLine.purchase_order_line_id}` : ''"
    >
      <template v-if="inspectedLine" #badge>
        <BaseBadge :color="inspectedLine.deduction_amount > 0 ? 'warning' : 'success'" size="sm">
          {{ inspectedLine.deduction_amount > 0 ? 'SLA Deduction' : 'Clean Acceptance' }}
        </BaseBadge>
      </template>

      <div v-if="inspectedLine" class="drawer-stack">
        <div class="kv-grid-3">
          <div class="kv-item">
            <span class="kv-label">Accepted Qty</span>
            <span class="kv-value kv-strong tabular-nums">
              {{
                inspectedLine.accepted_quantity != null
                  ? `${formatNumber(inspectedLine.accepted_quantity)} ${inspectedLine.unit || 'unit'}`
                  : '—'
              }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Completion (%)</span>
            <span class="kv-value tabular-nums">
              {{ inspectedLine.accepted_percent != null ? `${inspectedLine.accepted_percent}%` : '—' }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Gross Accepted</span>
            <span class="kv-value tabular-nums">
              <MoneyValue :value="formatCurrency(inspectedLine.accepted_amount, currencyCode)" />
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">SLA Deduction</span>
            <span class="kv-value tabular-nums">
              {{
                inspectedLine.deduction_amount > 0
                  ? `-${formatCurrency(inspectedLine.deduction_amount, currencyCode)}`
                  : 'None'
              }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Net Line Payable</span>
            <span class="kv-value kv-strong tabular-nums">
              <MoneyValue :value="formatCurrency(getLineNetAmount(inspectedLine), currencyCode)" />
            </span>
          </div>
        </div>

        <BaseCollapsible
          title="Contract Milestone & Rate Linkage"
          :default-open="false"
          surface="subtle"
          radius="md"
        >
          <div class="kv-grid-2">
            <div class="kv-item">
              <span class="kv-label">Contract Milestone</span>
              <span class="kv-value">
                {{ inspectedLine.contract_milestone_label || 'None' }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Supplier Price List Rate</span>
              <span class="kv-value">
                {{ inspectedLine.supplier_price_list_item_label || 'PO Line Rate' }}
              </span>
            </div>
          </div>
          <div v-if="inspectedLine.deduction_reason" class="drawer-spec">
            <span class="kv-label">SLA Deduction Reason</span>
            <p class="prose-block">{{ inspectedLine.deduction_reason }}</p>
          </div>
        </BaseCollapsible>
      </div>

      <template v-if="acceptance" #footer>
        <AppButton
          variant="secondary-gray"
          size="sm"
          @click="
            showLineDrawer = false;
            router.push(`/procurement/orders/${acceptance.purchase_order_id}`);
          "
        >
          Open Purchase Order
          <template #icon-right><ExternalLink :size="14" /></template>
        </AppButton>
      </template>
    </BaseDrawer>
  </div>

  <div v-else class="detail-page">
    <AppBreadcrumb
      :items="[
        { label: 'Service Acceptances', to: '/procurement/service-acceptances' },
        { label: 'Not Found' }
      ]"
      :noMargin="true"
    />
    <section class="detail-card">
      <BaseAlert
        type="subtle"
        status="error"
        title="Service Acceptance Not Found"
        description="The requested service acceptance certificate does not exist or has been removed."
      />
    </section>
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
  background: transparent;
  padding: 0;
  border: none;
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

.dossier-column {
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
}

.detail-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.flush-table-card {
  padding: 0;
  gap: 0;
  overflow: hidden;
}

.table-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 24px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.section-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.table-count-note,
.collapsible-note {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.hero-header {
  display: flex;
  align-items: center;
  gap: 16px;
}

.hero-body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.hero-title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.hero-title {
  margin: 0;
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.hero-meta-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.inline-link {
  background: transparent;
  border: none;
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

.kv-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

.kv-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.kv-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.kv-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.kv-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.kv-strong {
  font-weight: 600;
}

.kv-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.notes-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.note-block {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.note-block--full {
  grid-column: 1 / -1;
}

.prose-block {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.5;
  color: var(--alias-color-text-tertiary, #737373);
}

/* Flush Data Tables (Lead & Net Total = Secondary #404040; Standard Columns = Tertiary #737373) */
.table-scroll {
  overflow-x: auto;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
  font-family: var(--qmt-font-family-sans);
}

.erp-table thead th {
  text-align: left;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
  padding: 12px 16px;
  white-space: nowrap;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background: var(--alias-color-background-primary, #fafafa);
}

.erp-table tbody td {
  padding: 13px 16px;
  vertical-align: middle;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: var(--qmt-font-size-sm, 13px);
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
  width: 88px;
  text-align: center !important;
  padding-right: 24px !important;
}

.clickable-row {
  cursor: pointer;
  transition: background-color 0.14s ease;
}

.clickable-row:hover {
  background: var(--alias-color-background-primary, #fafafa);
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

.cell-tertiary {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
}

.cell-nowrap {
  white-space: nowrap;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

.empty-table-cell {
  padding: 28px 24px !important;
  text-align: center;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

/* Canonical Transparent-Canvas Activity Log (Figma 10679:31692) */
.activity-log-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
  background: transparent;
  padding: 4px 0 0;
}

.activity-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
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
  padding: 8px 0;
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

.timeline-track {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 12px;
  flex-shrink: 0;
}

.timeline-dot {
  width: 5px;
  height: 5px;
  border-radius: 999px;
  margin-top: 9px;
  background: var(--alias-color-icon-tertiary, #737373);
  flex-shrink: 0;
}

.timeline-dot.latest {
  background: var(--alias-color-icon-secondary, #404040);
}

.timeline-line {
  width: 1px;
  flex: 1;
  min-height: 16px;
  margin: 8px 0;
  background: var(--alias-color-border-subtle, #e5e5e5);
}

.activity-body {
  padding-bottom: 16px;
  min-width: 0;
}

.activity-row:last-child .activity-body {
  padding-bottom: 0;
}

.activity-row-text {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  line-height: 1.5;
  color: var(--alias-color-text-tertiary, #737373);
}

/* Line Drawer */
.drawer-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.drawer-spec {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

@media (max-width: 1080px) {
  .detail-layout--split,
  .detail-layout--collapsed {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 720px) {
  .kv-grid-3,
  .kv-grid-2,
  .notes-grid {
    grid-template-columns: 1fr;
  }
}
</style>
