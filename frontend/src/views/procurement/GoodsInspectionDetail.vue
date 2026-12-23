<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import {
  Download,
  ExternalLink,
  Filter,
  MoreVertical,
  PenLine,
  Printer,
  Receipt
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
import BaseBadge, { type BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDrawer from '../../components/common/overlays/BaseDrawer.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import { formatDisplayDate } from '../../utils/dateFormat';
import { getSupplierLogoUrl } from './supplierData';
import {
  goodsInspectionsStore,
  goodsReceiptsStore,
  inspectionChecklistsStore,
  type GoodsInspectionLineRecord,
  type GoodsInspectionResultRecord,
  type InspectionAttendanceRecord,
  type InspectionResult,
  type DocumentFileEntry,
  formatCurrency,
  formatFileSize,
  formatInspectionTypeLabel,
  formatNumber,
  getInspectionResultBadgeColor,
  getInspectionStatusBadgeColor,
  getCommitteeMandateForInspection,
  applyApprovedInspectionToGrn,
  stripRichHtml
} from './goodsReceiptData';

const router = useRouter();
const route = useRoute();
const { toast } = useToast();

const inspectionId = computed(() => Number(route.params.id));
const inspection = computed(
  () => goodsInspectionsStore.value.find((i) => i.id === inspectionId.value) ?? null
);

const linkedGrn = computed(() =>
  inspection.value
    ? goodsReceiptsStore.value.find((g) => g.id === inspection.value!.goods_receipt_id) ?? null
    : null
);

const linkedChecklist = computed(() =>
  inspection.value?.inspection_checklist_id
    ? inspectionChecklistsStore.value.find(
        (c) => c.id === inspection.value!.inspection_checklist_id
      ) ?? null
    : null
);

// ─── Reactive UI State ───────────────────────────────────────────────────────
const isFocusCollapsed = ref(false);
const selectedResolution = ref('');
const decisionRemark = ref('');
const resolutionError = ref<string | undefined>(undefined);
const remarkError = ref<string | undefined>(undefined);
const isSubmittingDecision = ref(false);

const readingsOpen = ref(false);
const attendanceOpen = ref(false);
const certDetailsOpen = ref(false);
const documentsOpen = ref(false);
const activityFilter = ref<'all' | 'status' | 'approval'>('all');

// Right Slide-Over Line Inspector Drawer
const inspectedLine = ref<GoodsInspectionLineRecord | null>(null);
const showLineDrawer = ref(false);

const openLineDrawer = (line: GoodsInspectionLineRecord) => {
  inspectedLine.value = line;
  showLineDrawer.value = true;
};

watch(
  inspectionId,
  () => {
    decisionRemark.value = '';
    resolutionError.value = undefined;
    remarkError.value = undefined;
    readingsOpen.value = false;
    attendanceOpen.value = false;
    certDetailsOpen.value = false;
    documentsOpen.value = false;
    activityFilter.value = 'all';
    showLineDrawer.value = false;
    inspectedLine.value = null;
  },
  { immediate: true }
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Quality Inspections', to: '/procurement/inspections' },
  { label: inspection.value ? inspection.value.inspection_number : 'Inspection Detail' }
]);

// ─── Formatters ──────────────────────────────────────────────────────────────
const formatStatusLabel = (s: string): string =>
  s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

const formatResultLabel = (r: InspectionResult): string =>
  r === 'passed' ? 'Passed' : r === 'conditional' ? 'Conditional' : 'Failed';

const formatDispositionLabel = (d: string): string => {
  const map: Record<string, string> = {
    accept: 'Accept',
    accept_with_concession: 'Accept w/ Concession',
    rework: 'Rework',
    return: 'Return to Supplier',
    scrap: 'Scrap'
  };
  return map[d] || formatStatusLabel(d);
};

const formatReadingMeasurement = (r: GoodsInspectionResultRecord): string => {
  if (!r.requires_measurement && r.measured_value == null) return 'Visual Check';
  const unit = r.measurement_unit ? ` ${r.measurement_unit}` : '';
  const hasMin = r.min_value !== null && r.min_value !== undefined;
  const hasMax = r.max_value !== null && r.max_value !== undefined;
  const bounds =
    hasMin && hasMax
      ? ` (${r.min_value}–${r.max_value}${unit})`
      : hasMin
        ? ` (≥ ${r.min_value}${unit})`
        : hasMax
          ? ` (≤ ${r.max_value}${unit})`
          : '';
  return r.measured_value !== null && r.measured_value !== undefined
    ? `${r.measured_value}${unit}${bounds}`
    : `Pending${bounds}`;
};

// ─── Lifecycle & Quorum Rules ────────────────────────────────────────────────
const isTerminal = computed(() =>
  Boolean(inspection.value && ['approved', 'rejected', 'cancelled'].includes(inspection.value.status))
);

// Archetype 1 split strictly while Draft / Submitted; full-width dossier once finalized
const showApprovalRail = computed(() => Boolean(inspection.value && !isTerminal.value));

const committeeMandate = computed(() =>
  getCommitteeMandateForInspection(inspection.value?.committee_id)
);
const signedPresentCount = computed(
  () =>
    (inspection.value?.attendance || []).filter((a) => a.is_present && Boolean(a.signed_at)).length
);
const requiredQuorum = computed(() => committeeMandate.value?.quorum ?? 0);
const isQuorumMet = computed(
  () =>
    !inspection.value?.committee_id ||
    requiredQuorum.value === 0 ||
    signedPresentCount.value >= requiredQuorum.value
);

// ─── Computed Totals ─────────────────────────────────────────────────────────
const totalInspectedQty = computed(() =>
  (inspection.value?.lines || []).reduce((sum, l) => sum + Number(l.inspected_quantity || 0), 0)
);
const totalPassedQty = computed(() =>
  (inspection.value?.lines || []).reduce((sum, l) => sum + Number(l.passed_quantity || 0), 0)
);
const totalFailedQty = computed(() =>
  (inspection.value?.lines || []).reduce((sum, l) => sum + Number(l.failed_quantity || 0), 0)
);
const totalConcessionAmount = computed(() =>
  (inspection.value?.lines || []).reduce((sum, l) => sum + Number(l.concession_amount || 0), 0)
);
const hasFailedLines = computed(() =>
  Boolean(
    inspection.value &&
      (inspection.value.overall_result === 'failed' || totalFailedQty.value > 0)
  )
);

const allChecklistReadings = computed(() =>
  (inspection.value?.lines || []).flatMap((line) =>
    (line.checklist_results || []).map((res) => ({
      ...res,
      line_item_description: line.item_description
    }))
  )
);

const inspectedLineGrnUnit = computed(() => {
  if (!inspectedLine.value || !linkedGrn.value) return 'units';
  return (
    linkedGrn.value.lines.find((gl) => gl.id === inspectedLine.value!.goods_receipt_line_id)
      ?.unit || 'units'
  );
});

// Collapsible Right-Side Summaries
const readingsSummary = computed(() => {
  const list = allChecklistReadings.value;
  if (list.length === 0) return 'No readings';
  const passed = list.filter((r) => r.result === 'passed').length;
  const failed = list.filter((r) => r.result === 'failed').length;
  return failed > 0 ? `${passed} passed · ${failed} failed` : `${passed} of ${list.length} passed`;
});

const attendanceSummary = computed(() => {
  const list = inspection.value?.attendance || [];
  if (list.length === 0) return 'Individual inspector';
  if (requiredQuorum.value > 0) {
    return `${signedPresentCount.value}/${requiredQuorum.value} signed · ${isQuorumMet.value ? 'Quorum met' : 'Quorum pending'}`;
  }
  return `${signedPresentCount.value} of ${list.length} signed`;
});

const certSummary = computed(() => {
  if (!inspection.value) return '';
  const parts: string[] = [];
  if (inspection.value.sample_size) parts.push(`Sample ${formatNumber(inspection.value.sample_size)}`);
  if (inspection.value.certificate_reference) parts.push(inspection.value.certificate_reference);
  if (inspection.value.inspector_name) parts.push(inspection.value.inspector_name);
  return parts.length > 0 ? parts.join(' · ') : formatInspectionTypeLabel(inspection.value.inspection_type);
});

const documentsSummary = computed(() => {
  const count = inspection.value?.document_files?.length ?? 0;
  return count === 0 ? 'No files' : `${count} ${count === 1 ? 'file' : 'files'}`;
});

// ─── Operational Top Bar (Post-Approval Only) ────────────────────────────────
const operationalMoreMenuItems = computed<DropdownMenuItem[]>(() => {
  if (!inspection.value || showApprovalRail.value) return [];
  return [
    {
      key: 'print',
      label: 'Print Inspection Report',
      icon: Printer,
      onClick: () => window.print()
    }
  ];
});

// ─── Real Attendance Signature Action ────────────────────────────────────────
const handleSignAttendance = (member: InspectionAttendanceRecord) => {
  if (isTerminal.value || !member.is_present || member.signed_at) return;
  member.signed_at = new Date().toISOString();
  toast.success(`Recorded minutes signature for ${member.attendee_name}.`);
};

const handleDownloadDocumentFile = (file: DocumentFileEntry) => {
  if (typeof window === 'undefined') return;
  const href =
    file.data_url ||
    URL.createObjectURL(
      new Blob(
        [
          `Haleta ERP Supporting Document\nInspection: ${inspection.value?.inspection_number}\nFile: ${file.file_name}\nUploaded By: ${file.uploaded_by}`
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

// ─── ApprovalWorkflowRail Configuration (Draft & Submitted) ──────────────────
const decisionTitle = computed(() =>
  inspection.value?.status === 'draft' ? 'Submit Inspection Report' : 'QA Approval Decision'
);

const decisionDescription = computed(() => {
  if (inspection.value?.status === 'draft') {
    return 'Review checklist readings, line verdicts, and committee attendance before submitting for QA sign-off.';
  }
  if (!isQuorumMet.value) {
    return `Committee quorum requires ${requiredQuorum.value} signed member(s) before approval (${signedPresentCount.value} signed).`;
  }
  return 'Approving this inspection propagates accepted, quarantined, and rejected counts directly to the linked Goods Receipt.';
});

const resolutionOptions = computed<ApprovalResolutionOption[]>(() => {
  const st = inspection.value?.status;
  if (st === 'draft') {
    return [
      { value: 'submitted', label: 'Submit for QA Approval' },
      { value: 'cancelled', label: 'Cancel Draft Inspection' }
    ];
  }
  if (st === 'submitted') {
    const isCond = inspection.value?.overall_result === 'conditional';
    return [
      {
        value: 'approved',
        label: isCond ? 'Conditionally Approve & Sync GRN' : 'Approve Inspection & Sync GRN'
      },
      { value: 'rejected', label: 'Reject Inspection Report' },
      { value: 'cancelled', label: 'Cancel Inspection' }
    ];
  }
  return [];
});

watch(
  () => inspection.value?.status,
  () => {
    selectedResolution.value = resolutionOptions.value[0]?.value || '';
    resolutionError.value = undefined;
    remarkError.value = undefined;
  },
  { immediate: true }
);

const submitLabel = computed(() => {
  if (selectedResolution.value === 'submitted') return 'Submit for Approval';
  if (selectedResolution.value === 'approved') return 'Approve Inspection';
  if (selectedResolution.value === 'rejected') return 'Reject Inspection';
  if (selectedResolution.value === 'cancelled') return 'Cancel Inspection';
  return 'Submit Decision';
});

const isSubmitBlockedByQuorum = computed(
  () => selectedResolution.value === 'approved' && !isQuorumMet.value
);

const workflowSteps = computed<ApprovalWorkflowStep[]>(() => {
  const rec = inspection.value;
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
      id: 'sub',
      title: 'Inspection Submission',
      subtitle: rec.inspected_by || 'Receiving Inspector',
      state: rec.status === 'draft' ? 'active' : 'done'
    },
    {
      id: 'qa',
      title: 'QA Disposition Approval',
      subtitle: rec.committee_name || 'QA Manager',
      state: rec.status === 'submitted' ? 'active' : 'queued'
    }
  ];
});

const handleSubmitDecision = () => {
  const rec = inspection.value;
  if (!rec || isTerminal.value) return;
  resolutionError.value = undefined;
  remarkError.value = undefined;

  const target = selectedResolution.value;
  const remarkText = decisionRemark.value.trim();

  if (!target) {
    resolutionError.value = 'Select a resolution before submitting.';
    return;
  }
  if ((target === 'rejected' || target === 'cancelled') && !remarkText) {
    remarkError.value = 'Enter a remark explaining why this inspection is being rejected or cancelled.';
    return;
  }
  if (
    target === 'approved' &&
    rec.overall_result === 'conditional' &&
    !remarkText &&
    !stripRichHtml(rec.conditional_note)
  ) {
    remarkError.value = 'Enter conditional acceptance terms before approving.';
    return;
  }
  if (target === 'approved' && !isQuorumMet.value) {
    toast.error(
      `Committee quorum pending: ${signedPresentCount.value} of ${requiredQuorum.value} signed.`
    );
    return;
  }

  isSubmittingDecision.value = true;
  const prevStatus = rec.status;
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
      rec.status_logs.push({
        id: Date.now(),
        from_status: prevStatus,
        to_status: 'submitted',
        changed_at: nowIso,
        changed_by: rec.inspected_by || 'Receiving Inspector',
        reason: remarkText || 'Submitted quality inspection for QA approval.'
      });
      toast.success(`${rec.inspection_number} submitted for QA approval.`);
    } else if (target === 'approved') {
      rec.status = 'approved';
      if (rec.overall_result === 'conditional' && remarkText) {
        rec.conditional_note = remarkText;
      }
      const lastIdx = rec.approvals.length - 1;
      if (lastIdx >= 0) {
        rec.approvals[lastIdx].decision = 'approved';
        rec.approvals[lastIdx].decided_at = nowIso.slice(0, 16).replace('T', ' ');
        if (remarkText) rec.approvals[lastIdx].remark = remarkText;
      }
      rec.status_logs.push({
        id: Date.now(),
        from_status: prevStatus,
        to_status: 'approved',
        changed_at: nowIso,
        changed_by: rec.approvals[lastIdx]?.approver_name || 'QA Approver',
        reason:
          remarkText ||
          `Approved (${rec.overall_result}) and synced quantities to ${rec.goods_receipt_number}.`
      });
      applyApprovedInspectionToGrn(rec);
      toast.success(`${rec.inspection_number} approved and synced with ${rec.goods_receipt_number}.`);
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
        from_status: prevStatus,
        to_status: target,
        changed_at: nowIso,
        changed_by: 'QA Approver',
        reason: remarkText
      });
      toast.warning(`${rec.inspection_number} marked ${formatStatusLabel(target)}.`);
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
  const rec = inspection.value;
  if (!rec) return [];
  const entries: ActivityEntry[] = [];

  for (const log of [...(rec.status_logs || [])].reverse()) {
    entries.push({
      id: `log-${log.id}`,
      category: 'status',
      actor: log.changed_by || 'System',
      text:
        log.reason ||
        `Moved ${rec.inspection_number} to ${formatStatusLabel(log.to_status)}.`,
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
      date: ap.decided_at || rec.inspected_at
    });
  }

  if (entries.length === 0) {
    entries.push({
      id: 'init',
      category: 'status',
      actor: rec.inspected_by || 'Receiving Inspector',
      text: `Recorded ${rec.inspection_number} in ${formatStatusLabel(rec.status)} status.`,
      date: rec.inspected_at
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

const getDispositionBadgeColor = (disp: string): BadgeColor => {
  if (disp === 'accept') return 'success';
  if (disp === 'accept_with_concession' || disp === 'rework') return 'warning';
  return 'error';
};
</script>

<template>
  <div v-if="inspection" class="detail-page">
    <!-- Transparent Breadcrumb Bar (Clean during Approval; Next-Step CTA once Finalized) -->
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <BaseBadge :color="getInspectionStatusBadgeColor(inspection.status)" size="sm">
            {{ formatStatusLabel(inspection.status) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div v-if="!showApprovalRail && operationalMoreMenuItems.length > 0" class="top-actions">
        <BaseDropdownMenu
          :items="operationalMoreMenuItems"
          align="right"
          minWidth="210px"
        >
          <template #trigger="{ toggle }">
            <AppButton variant="secondary-gray" size="md" aria-label="More actions" @click="toggle">
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>
      </div>
    </div>

    <!-- Layout: Two-Column Split during Draft/Submitted; Full-Width Dossier once Finalized -->
    <div
      class="detail-layout"
      :class="{
        'detail-layout--split': showApprovalRail,
        'detail-layout--collapsed': showApprovalRail && isFocusCollapsed
      }"
    >
      <div class="dossier-column">
        <!-- CARD 1: Compact Hero, Contextual Alerts & 6-Field Inspection Summary -->
        <section class="detail-card">
          <div class="hero-header">
            <BaseAvatar
              :src="getSupplierLogoUrl(inspection.supplier_id, inspection.supplier_name)"
              :name="inspection.supplier_name"
              size="lg"
              status="company"
              :bordered="true"
              :placeholder="!getSupplierLogoUrl(inspection.supplier_id, inspection.supplier_name)"
            />
            <div class="hero-body">
              <div class="hero-title-row">
                <h1 class="hero-title">{{ inspection.supplier_name }}</h1>
                <BaseBadge :color="getInspectionResultBadgeColor(inspection.overall_result)" size="sm">
                  {{ formatResultLabel(inspection.overall_result) }}
                </BaseBadge>
              </div>
              <div class="hero-meta-row">
                <span class="tabular-nums">{{ inspection.inspection_number }}</span>
                <button
                  type="button"
                  class="inline-link tabular-nums"
                  @click="router.push(`/procurement/receipts/${inspection.goods_receipt_id}`)"
                >
                  {{ inspection.goods_receipt_number }}
                </button>
                <button
                  v-if="inspection.purchase_order_id"
                  type="button"
                  class="inline-link tabular-nums"
                  @click="router.push(`/procurement/orders/${inspection.purchase_order_id}`)"
                >
                  {{ inspection.purchase_order_number }}
                </button>
                <span>{{ formatInspectionTypeLabel(inspection.inspection_type) }}</span>
                <span v-if="inspection.checklist_name">{{ inspection.checklist_name }}</span>
              </div>
            </div>
          </div>

          <!-- Contextual Nested Alerts (Action Buttons Inside #button, Status-Matched #title-badge) -->
          <div
            v-if="
              (!isTerminal && !isQuorumMet) ||
              inspection.status === 'rejected' ||
              inspection.status === 'cancelled' ||
              hasFailedLines ||
              inspection.overall_result === 'conditional'
            "
            class="alert-stack"
          >
            <BaseAlert
              v-if="!isTerminal && !isQuorumMet"
              type="subtle"
              status="warning"
              :title="`Committee Quorum Pending (${signedPresentCount}/${requiredQuorum} Signed)`"
              description="Present committee members must sign minutes in Committee Attendance before this inspection can be approved."
            >
              <template #title-badge>
                <BaseBadge color="warning" size="sm">Quorum Required</BaseBadge>
              </template>
              <template #button>
                <AppButton variant="secondary-gray" size="md" @click="attendanceOpen = true">
                  Open Attendance
                </AppButton>
              </template>
            </BaseAlert>

            <BaseAlert
              v-if="inspection.status === 'rejected' || inspection.status === 'cancelled'"
              type="subtle"
              status="error"
              :title="
                inspection.status === 'rejected'
                  ? 'Inspection Report Rejected'
                  : 'Inspection Report Cancelled'
              "
              :description="`${inspection.inspection_number} is finalized as ${formatStatusLabel(inspection.status)} and locked.`"
            >
              <template #title-badge>
                <BaseBadge color="error" size="sm">{{ formatStatusLabel(inspection.status) }}</BaseBadge>
              </template>
            </BaseAlert>

            <BaseAlert
              v-if="hasFailedLines && inspection.status !== 'rejected' && inspection.status !== 'cancelled'"
              type="subtle"
              status="error"
              title="Quality Non-Conformance Detected"
              :description="`${inspection.inspection_number} recorded ${formatNumber(totalFailedQty)} failed unit(s) against ${inspection.goods_receipt_number}. Review rejected quantities on the source receipt.`"
            >
              <template #title-badge>
                <BaseBadge color="error" size="sm">Failed Units</BaseBadge>
              </template>
              <template #button>
                <AppButton
                  variant="secondary-gray"
                  size="md"
                  @click="router.push(`/procurement/receipts/${inspection.goods_receipt_id}`)"
                >
                  Open Source GRN
                  <template #icon-right><ExternalLink :size="14" /></template>
                </AppButton>
              </template>
            </BaseAlert>

            <BaseAlert
              v-if="inspection.overall_result === 'conditional'"
              type="subtle"
              status="warning"
              title="Conditional Acceptance"
              :description="
                stripRichHtml(inspection.conditional_note) ||
                'Passed subject to agreed commercial concession or follow-up corrective action.'
              "
            >
              <template #title-badge>
                <BaseBadge color="warning" size="sm">Conditional</BaseBadge>
              </template>
            </BaseAlert>
          </div>

          <!-- 6-Field Inspection Summary Grid -->
          <div class="kv-grid-3">
            <div class="kv-item">
              <span class="kv-label">Overall Verdict</span>
              <span class="kv-value kv-strong">
                {{ formatResultLabel(inspection.overall_result) }}
              </span>
              <span v-if="totalConcessionAmount > 0" class="kv-sub tabular-nums">
                Concession <MoneyValue :value="formatCurrency(totalConcessionAmount, 'ETB')" />
              </span>
            </div>

            <div class="kv-item">
              <span class="kv-label">Passed / Failed Units</span>
              <span class="kv-value tabular-nums">
                {{ formatNumber(totalPassedQty) }} passed · {{ formatNumber(totalFailedQty) }} failed
              </span>
              <span class="kv-sub tabular-nums">
                Out of {{ formatNumber(totalInspectedQty) }} inspected
              </span>
            </div>

            <div class="kv-item">
              <span class="kv-label">Source Receipt &amp; PO</span>
              <span class="kv-value tabular-nums">
                <button
                  type="button"
                  class="inline-link"
                  @click="router.push(`/procurement/receipts/${inspection.goods_receipt_id}`)"
                >
                  {{ inspection.goods_receipt_number }}
                </button>
              </span>
              <span class="kv-sub tabular-nums">{{ inspection.purchase_order_number }}</span>
            </div>

            <div class="kv-item">
              <span class="kv-label">Methodology</span>
              <span class="kv-value">{{ formatInspectionTypeLabel(inspection.inspection_type) }}</span>
              <span class="kv-sub">
                {{ inspection.checklist_name || 'Ad-hoc inspection' }}
              </span>
            </div>

            <div class="kv-item">
              <span class="kv-label">Inspected Date</span>
              <span class="kv-value tabular-nums">
                {{ formatDisplayDate(inspection.inspected_at) }}
              </span>
              <span class="kv-sub">
                {{ linkedGrn?.location_name || 'Main Receiving Dock' }}
              </span>
            </div>

            <div class="kv-item">
              <span class="kv-label">Committee &amp; Inspector</span>
              <span class="kv-value">
                {{ inspection.committee_name || 'Individual Inspector' }}
              </span>
              <span class="kv-sub">
                {{ inspection.inspector_name || inspection.inspected_by || '—' }}
              </span>
            </div>
          </div>
        </section>

        <!-- CARD 2: Primary Edge-to-Edge Inspected Lines Table (`GoodsInspectionLine`) -->
        <section class="detail-card flush-table-card">
          <div class="table-card-header">
            <h2 class="section-title">Inspected Item Lines</h2>
            <span class="table-count-note tabular-nums">
              {{ inspection.lines.length }}
              {{ inspection.lines.length === 1 ? 'line' : 'lines' }}
            </span>
          </div>

          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Item / Product</th>
                  <th class="th-num">Inspected</th>
                  <th class="th-num">Passed</th>
                  <th class="th-num">Failed</th>
                  <th>Disposition</th>
                  <th>Result</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="inspection.lines.length === 0">
                  <td colspan="6" class="empty-table-cell">No inspected lines recorded.</td>
                </tr>
                <tr
                  v-for="line in inspection.lines"
                  :key="line.id"
                  class="clickable-row"
                  @click="openLineDrawer(line)"
                >
                  <td class="td-lead">
                    <div class="cell-stack">
                      <span class="cell-primary">{{ line.item_description }}</span>
                      <span v-if="line.inspector_comment" class="cell-sub cell-truncate-wide">
                        {{ line.inspector_comment }}
                      </span>
                    </div>
                  </td>
                  <td class="td-num cell-nowrap tabular-nums">
                    <span class="cell-tertiary">{{ formatNumber(line.inspected_quantity) }}</span>
                  </td>
                  <td class="td-num cell-nowrap tabular-nums">
                    <span class="cell-tertiary">{{ formatNumber(line.passed_quantity) }}</span>
                  </td>
                  <td class="td-num cell-nowrap tabular-nums">
                    <span class="cell-tertiary">{{ formatNumber(line.failed_quantity) }}</span>
                  </td>
                  <td class="cell-nowrap">
                    <span class="cell-tertiary">{{ formatDispositionLabel(line.disposition) }}</span>
                  </td>
                  <td class="cell-nowrap">
                    <BaseBadge :color="getInspectionResultBadgeColor(line.result)" size="sm">
                      {{ formatResultLabel(line.result) }}
                    </BaseBadge>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- COLLAPSIBLE 1: Checklist Verification Readings (Collapsed by Default, Flush Table) -->
        <BaseCollapsible
          v-model="readingsOpen"
          title="Checklist Verification Readings"
          :default-open="false"
          flush
          radius="md"
        >
          <template #header-right>
            <span class="collapsible-note tabular-nums">{{ readingsSummary }}</span>
          </template>

          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Checklist Item</th>
                  <th>Line Item</th>
                  <th>Measured / Spec</th>
                  <th>Checked By</th>
                  <th>Result</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="allChecklistReadings.length === 0">
                  <td colspan="5" class="empty-table-cell">No checklist readings recorded.</td>
                </tr>
                <tr v-for="r in allChecklistReadings" :key="r.id">
                  <td class="td-lead">
                    <div class="cell-stack">
                      <span class="cell-primary">{{ r.checklist_item_description }}</span>
                      <span class="cell-sub tabular-nums">
                        {{ r.checklist_item_code }}
                        <template v-if="r.finding"> · {{ r.finding }}</template>
                      </span>
                    </div>
                  </td>
                  <td class="cell-nowrap">
                    <span class="cell-tertiary">{{ r.line_item_description }}</span>
                  </td>
                  <td class="cell-nowrap tabular-nums">
                    <span class="cell-tertiary">{{ formatReadingMeasurement(r) }}</span>
                  </td>
                  <td class="cell-nowrap">
                    <span class="cell-tertiary">{{ r.inspected_by || '—' }}</span>
                  </td>
                  <td class="cell-nowrap">
                    <BaseBadge :color="getInspectionResultBadgeColor(r.result)" size="sm">
                      {{ formatResultLabel(r.result) }}
                    </BaseBadge>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </BaseCollapsible>

        <!-- COLLAPSIBLE 2: Committee Attendance & Quorum (Collapsed by Default, Flush Table) -->
        <BaseCollapsible
          v-model="attendanceOpen"
          title="Committee Attendance & Quorum"
          :default-open="false"
          flush
          radius="md"
        >
          <template #header-right>
            <span class="collapsible-note tabular-nums">{{ attendanceSummary }}</span>
          </template>

          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Attendee</th>
                  <th>Presence</th>
                  <th>Signed Date</th>
                  <th>Remark</th>
                  <th v-if="!isTerminal" class="th-actions">Action</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="!inspection.attendance || inspection.attendance.length === 0">
                  <td :colspan="isTerminal ? 4 : 5" class="empty-table-cell">
                    Individual inspection — no committee attendance roster recorded.
                  </td>
                </tr>
                <tr v-for="att in inspection.attendance || []" :key="att.id">
                  <td class="td-lead">
                    <div class="cell-stack">
                      <span class="cell-primary">{{ att.attendee_name }}</span>
                      <span class="cell-sub">{{ formatStatusLabel(att.role) }}</span>
                    </div>
                  </td>
                  <td class="cell-nowrap">
                    <BaseBadge :color="att.is_present ? 'success' : 'gray'" size="sm">
                      {{ att.is_present ? 'Present' : 'Absent' }}
                    </BaseBadge>
                  </td>
                  <td class="cell-nowrap tabular-nums">
                    <span class="cell-tertiary">
                      {{ att.signed_at ? formatDisplayDate(att.signed_at) : 'Unsigned' }}
                    </span>
                  </td>
                  <td>
                    <span class="cell-tertiary">{{ att.remark || '—' }}</span>
                  </td>
                  <td v-if="!isTerminal" class="td-actions">
                    <AppButton
                      v-if="att.is_present && !att.signed_at"
                      variant="secondary-gray"
                      size="md"
                      @click="handleSignAttendance(att)"
                    >
                      <template #icon-left><PenLine :size="13" /></template>
                      Sign
                    </AppButton>
                    <span v-else class="cell-tertiary">—</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </BaseCollapsible>

        <!-- COLLAPSIBLE 3: Certification & Sampling Details (Collapsed by Default) -->
        <BaseCollapsible
          v-model="certDetailsOpen"
          title="Certification & Sampling Details"
          :default-open="false"
          radius="md"
        >
          <template #header-right>
            <span class="collapsible-note">{{ certSummary }}</span>
          </template>

          <div class="kv-grid-3">
            <div class="kv-item">
              <span class="kv-label">Checklist Template</span>
              <span class="kv-value">
                {{
                  linkedChecklist
                    ? `${linkedChecklist.name} (${linkedChecklist.code} v${linkedChecklist.version_number})`
                    : inspection.checklist_name || 'None'
                }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Sample Size</span>
              <span class="kv-value tabular-nums">
                {{ inspection.sample_size ? formatNumber(inspection.sample_size) : '—' }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Sampling Basis</span>
              <span class="kv-value">{{ inspection.sample_basis || '—' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">External Inspector / Lab</span>
              <span class="kv-value">{{ inspection.inspector_name || 'Internal QA Team' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Lab Certificate Ref</span>
              <span class="kv-value tabular-nums">
                {{ inspection.certificate_reference || '—' }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Recording Officer</span>
              <span class="kv-value">{{ inspection.inspected_by || '—' }}</span>
            </div>
          </div>

          <div v-if="inspection.summary_note || inspection.conditional_note" class="notes-stack">
            <div v-if="inspection.summary_note" class="note-block">
              <span class="kv-label">Inspection Summary</span>
              <p class="prose-block">{{ stripRichHtml(inspection.summary_note) }}</p>
            </div>
            <div v-if="inspection.conditional_note" class="note-block">
              <span class="kv-label">Conditional Acceptance Terms</span>
              <p class="prose-block">{{ stripRichHtml(inspection.conditional_note) }}</p>
            </div>
          </div>
        </BaseCollapsible>

        <!-- COLLAPSIBLE 4: Supporting Documents (Collapsed by Default, Flush Table) -->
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
                <tr v-if="!inspection.document_files || inspection.document_files.length === 0">
                  <td colspan="5" class="empty-table-cell">No supporting files attached.</td>
                </tr>
                <tr v-for="file in inspection.document_files || []" :key="file.id">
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
                      size="md"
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

        <!-- Bottom Section: Canonical Activity Log on Transparent Canvas (Figma 10679:31692) -->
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

      <!-- RIGHT RAIL: Archetype 1 ApprovalWorkflowRail (Shown strictly during Draft & Submitted) -->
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
        :submit-disabled="isSubmitBlockedByQuorum"
        submit-disabled-reason="Collect required committee signatures in Committee Attendance before approving."
        steps-title="Approval Steps"
        :steps="workflowSteps"
        @submit="handleSubmitDecision"
      />
    </div>

    <!-- RIGHT SLIDE-OVER DRAWER: Inspected Line & Readings Inspector -->
    <BaseDrawer
      v-model:show="showLineDrawer"
      position="right"
      width="680px"
      :title="inspectedLine ? inspectedLine.item_description : 'Inspected Line'"
      :subtitle="inspectedLine ? `${inspection.goods_receipt_number} · GRN Line #${inspectedLine.goods_receipt_line_id}` : ''"
    >
      <template v-if="inspectedLine" #badge>
        <BaseBadge :color="getInspectionResultBadgeColor(inspectedLine.result)" size="sm">
          {{ formatResultLabel(inspectedLine.result) }}
        </BaseBadge>
      </template>

      <div v-if="inspectedLine" class="drawer-stack">
        <!-- Line Checklist Readings Table Immediately Visible -->
        <div class="drawer-table-card">
          <div class="drawer-table-head">
            <span class="drawer-table-title">Line Checklist Readings</span>
            <span class="drawer-table-count tabular-nums">
              {{ inspectedLine.checklist_results?.length ?? 0 }} check(s)
            </span>
          </div>
          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Criterion</th>
                  <th>Measured / Spec</th>
                  <th>Result</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="!inspectedLine.checklist_results || inspectedLine.checklist_results.length === 0">
                  <td colspan="3" class="empty-table-cell">No checklist answers linked to this line.</td>
                </tr>
                <tr v-for="res in inspectedLine.checklist_results || []" :key="res.id">
                  <td class="td-lead">
                    <div class="cell-stack">
                      <span class="cell-primary">{{ res.checklist_item_description }}</span>
                      <span class="cell-sub tabular-nums">
                        {{ res.checklist_item_code }}
                        <template v-if="res.finding"> · {{ res.finding }}</template>
                      </span>
                    </div>
                  </td>
                  <td class="cell-nowrap tabular-nums">
                    <span class="cell-tertiary">{{ formatReadingMeasurement(res) }}</span>
                  </td>
                  <td class="cell-nowrap">
                    <BaseBadge :color="getInspectionResultBadgeColor(res.result)" size="sm">
                      {{ formatResultLabel(res.result) }}
                    </BaseBadge>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Collapsed Line Quantity & Disposition Metadata -->
        <BaseCollapsible
          title="Line Counts & Disposition Details"
          :default-open="false"
          surface="subtle"
          radius="md"
        >
          <div class="kv-grid-3">
            <div class="kv-item">
              <span class="kv-label">Inspected Qty</span>
              <span class="kv-value tabular-nums">
                {{ formatNumber(inspectedLine.inspected_quantity) }} {{ inspectedLineGrnUnit }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Passed Qty</span>
              <span class="kv-value tabular-nums">
                {{ formatNumber(inspectedLine.passed_quantity) }} {{ inspectedLineGrnUnit }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Failed Qty</span>
              <span class="kv-value tabular-nums">
                {{ formatNumber(inspectedLine.failed_quantity) }} {{ inspectedLineGrnUnit }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Disposition</span>
              <span class="kv-value">
                <BaseBadge :color="getDispositionBadgeColor(inspectedLine.disposition)" size="sm">
                  {{ formatDispositionLabel(inspectedLine.disposition) }}
                </BaseBadge>
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Concession (%)</span>
              <span class="kv-value tabular-nums">
                {{
                  inspectedLine.concession_percent != null
                    ? `${inspectedLine.concession_percent}%`
                    : '—'
                }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Concession Amount</span>
              <span class="kv-value tabular-nums">
                <MoneyValue :value="inspectedLine.concession_amount > 0 ? formatCurrency(inspectedLine.concession_amount, 'ETB') : '—'" />
              </span>
            </div>
          </div>
          <div v-if="inspectedLine.inspector_comment" class="drawer-spec">
            <span class="kv-label">Inspector Comment</span>
            <p class="prose-block">{{ inspectedLine.inspector_comment }}</p>
          </div>
        </BaseCollapsible>
      </div>
    </BaseDrawer>
  </div>

  <div v-else class="detail-page">
    <AppBreadcrumb
      :items="[
        { label: 'Quality Inspections', to: '/procurement/inspections' },
        { label: 'Not Found' }
      ]"
      :noMargin="true"
    />
    <section class="detail-card">
      <BaseAlert
        type="subtle"
        status="error"
        title="Quality Inspection Not Found"
        description="The requested quality inspection record does not exist or has been removed."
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

.notes-stack {
  margin-top: 20px;
  padding-top: 20px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.note-block {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.prose-block {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.5;
  color: var(--alias-color-text-tertiary, #737373);
}

/* Flush Data Tables (Lead = Secondary #404040; Subsequent Columns = Tertiary #737373) */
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
  height: 34px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: var(--qmt-font-weight-semibold, 600);
  color: var(--alias-color-text-secondary, #404040);
  padding: 7px 14px;
  white-space: nowrap;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background: var(--alias-color-background-primary, #fafafa);
}

.erp-table tbody td {
  height: 38px;
  padding: 8px 14px;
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
  width: 100px;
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

.cell-truncate-wide {
  display: inline-block;
  max-width: 320px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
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

.drawer-table-card {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  overflow: hidden;
}

.drawer-table-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.drawer-table-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.drawer-table-count {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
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
  .notes-stack {
    grid-template-columns: 1fr;
  }
}
</style>
