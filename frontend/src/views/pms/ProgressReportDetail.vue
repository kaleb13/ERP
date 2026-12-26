<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Activity,
  ClipboardList,
  Layers,
  MoreVertical,
  Send,
  Eye,
  Printer,
  Filter,
  ExternalLink
} from 'lucide-vue-next';
import { useToast } from '../../composables/useToast';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import ApprovalWorkflowRail, {
  type ApprovalResolutionOption,
  type ApprovalStatusSummary,
  type ApprovalWorkflowStep
} from '../../components/common/workflow/ApprovalWorkflowRail.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs, { type TabItem } from '../../components/common/navigation/BaseTabs.vue';
import BaseTooltip from '../../components/common/ui/BaseTooltip.vue';
import { formatDisplayDate, formatDisplayDateRange, todayIso } from '../../utils/dateFormat';
import { getEntityById } from './performancePeriodData';
import {
  scorecardsStore,
  pmsCommitteesCatalog,
  getEmployeeRefById
} from './scorecardData';
import {
  getDataStateLabel,
  getDataStateColor,
  getAssuranceLabel,
  getAssuranceColor,
  getStatusBandById,
  formatMeasureNumeric,
  resolveActualMeasureMeta
} from './measureActualData';
import {
  getActivityStateLabel,
  getActivityStateColor,
  getBucketLabel
} from './actionPlanData';
import {
  progressReportsStore,
  progressReportApprovalsStore,
  getReportStateLabel,
  getReportStateColor,
  getReportBucketLabel,
  resolveReportScope,
  getReportScopeLabel,
  getReportScopeColor,
  getReportTemplateById,
  getFrameworkForReportScorecard,
  getReportSources,
  getReportApprovals,
  getCompiledActualsForReport,
  getCompiledActivityTargetsForReport,
  resolveReportDisplayMeta,
  stampCompiledLinksOnReportAccept,
  type ProgressReportRecord
} from './progressReportData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const reportId = computed(() => Number(route.params.id));
const report = computed<ProgressReportRecord | null>(
  () => progressReportsStore.value.find((r) => r.id === reportId.value) || null
);

const meta = computed(() => (report.value ? resolveReportDisplayMeta(report.value) : null));
const scope = computed(() => (report.value ? resolveReportScope(report.value) : 'full_plan'));
const framework = computed(() =>
  report.value ? getFrameworkForReportScorecard(report.value.scorecard_id) : null
);
const entityRef = computed(() => (report.value ? getEntityById(report.value.entity_id) : null));
const committeeRef = computed(() =>
  report.value?.committee_id
    ? pmsCommitteesCatalog.find((c) => c.id === report.value?.committee_id) || null
    : null
);
const templateRef = computed(() =>
  report.value ? getReportTemplateById(report.value.performance_form_template_id) : null
);

const compiledActuals = computed(() =>
  report.value ? getCompiledActualsForReport(report.value) : []
);
const compiledActivityTargets = computed(() =>
  report.value ? getCompiledActivityTargetsForReport(report.value) : []
);
const reportSources = computed(() => (report.value ? getReportSources(report.value.id) : []));
const approvals = computed(() => (report.value ? getReportApprovals(report.value.id) : []));

const unacceptedSourceCount = computed(() => {
  return reportSources.value.filter((src) => {
    const target = progressReportsStore.value.find((r) => r.id === src.source_progress_report_id);
    return !target || target.report_state !== 'accepted';
  }).length;
});

const hasUnacceptedSources = computed(() => {
  if (!report.value?.is_integrated) return false;
  return reportSources.value.length === 0 || unacceptedSourceCount.value > 0;
});

const readReceiptText = computed(() => {
  if (approvals.value.length === 0) return 'No Chain';
  const activeStep = approvals.value.find((a) => a.approval_state === 'pending');
  if (activeStep) {
    return activeStep.seen_at
      ? `Seen ${formatDisplayDate(activeStep.seen_at)}`
      : 'Unread by Approver';
  }
  const lastSeen = [...approvals.value].reverse().find((a) => a.seen_at);
  return lastSeen?.seen_at ? `Seen ${formatDisplayDate(lastSeen.seen_at)}` : 'Unread';
});

// ─── Top Bar Breadcrumb & Lifecycle Actions (Zero Floating CRUD Buttons) ─────

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Progress Reports', to: '/pms/progress-reports' },
  { label: report.value ? report.value.code : 'Report' }
]);

const canSubmit = computed(() => {
  if (!report.value || report.value.state !== 'active') return false;
  return report.value.report_state === 'draft' || report.value.report_state === 'rejected';
});

const submitDisabledReason = computed(() => {
  if (!report.value?.is_integrated) return '';
  if (reportSources.value.length === 0) {
    return 'Attach at least one accepted source report before submitting.';
  }
  if (unacceptedSourceCount.value > 0) {
    return `${unacceptedSourceCount.value} consolidated source report(s) are not yet accepted.`;
  }
  return '';
});

const activePendingStep = computed(
  () => approvals.value.find((a) => a.approval_state === 'pending') || null
);

function handleMarkSeen() {
  if (!report.value || !activePendingStep.value || activePendingStep.value.seen_at) return;
  const stamp = todayIso();
  activePendingStep.value.seen_at = stamp;
  report.value.logs.unshift({
    id: Date.now(),
    actor: activePendingStep.value.approver_name,
    action: `opened ${report.value.code} (read receipt recorded).`,
    changed_at: stamp
  });
  toast.success(`Read receipt marked for ${activePendingStep.value.approver_name}.`);
}

function handleSubmitReport() {
  if (!report.value || submitDisabledReason.value) return;
  const stamp = todayIso();
  report.value.report_state = 'submitted';
  report.value.submitted_at = stamp;

  if (approvals.value.length === 0) {
    const sup = getEmployeeRefById(meta.value?.scorecard?.supervisor_employee_id);
    progressReportApprovalsStore.value.push({
      id: Date.now(),
      entity_id: report.value.entity_id,
      progress_report_id: report.value.id,
      step_order: 1,
      step_name: 'Closest Manager',
      approver_employee_id: sup?.id || 202,
      approver_name: sup?.name || 'Tigist Alemu',
      approver_role: sup?.title || 'Director',
      approval_state: 'pending',
      comments: null,
      seen_at: null,
      approved_at: null,
      state: 'active'
    });
  } else {
    for (const step of approvals.value) {
      if (step.approval_state === 'rejected') {
        step.approval_state = 'pending';
        step.comments = null;
        step.approved_at = null;
      }
    }
  }

  report.value.logs.unshift({
    id: Date.now(),
    actor: meta.value?.senderName || 'Submitter',
    action: `submitted progress report ${report.value.code} for sign-off.`,
    changed_at: stamp
  });
  toast.success(`${report.value.code} submitted for review.`);
}

const topMenuItems = computed<DropdownMenuItem[]>(() => {
  if (!report.value) return [];
  const items: DropdownMenuItem[] = [];
  if (
    report.value.state === 'active' &&
    activePendingStep.value &&
    !activePendingStep.value.seen_at &&
    (report.value.report_state === 'submitted' || report.value.report_state === 'in_review')
  ) {
    items.push({
      key: 'mark-seen',
      label: 'Mark Seen',
      icon: Eye,
      onClick: handleMarkSeen
    });
  }
  items.push({
    key: 'print',
    label: 'Print',
    icon: Printer,
    onClick: () => window.print()
  });
  return items;
});

// ─── Primary Rounded Pill Tabs ───────────────────────────────────────────────

type DetailTabId = 'actuals' | 'activities' | 'sources';
const activeTab = ref<DetailTabId>('actuals');

const detailTabs = computed<TabItem[]>(() => {
  const tabs: TabItem[] = [
    {
      id: 'actuals',
      label: 'Actuals',
      icon: Activity,
      count: compiledActuals.value.length
    },
    {
      id: 'activities',
      label: 'Activities',
      icon: ClipboardList,
      count: compiledActivityTargets.value.length
    }
  ];
  if (report.value?.is_integrated || reportSources.value.length > 0) {
    tabs.push({
      id: 'sources',
      label: 'Sources',
      icon: Layers,
      count: reportSources.value.length,
      countColor: unacceptedSourceCount.value > 0 ? 'warning' : undefined
    });
  }
  return tabs;
});

watch(reportId, () => {
  activeTab.value = 'actuals';
  resolution.value = '';
  remark.value = '';
  decisionErrors.resolution = '';
  decisionErrors.remark = '';
});

// ─── Right-Hand ApprovalWorkflowRail (ProgressReportApproval) ────────────────

const isRailCollapsed = ref(false);
const resolution = ref('');
const remark = ref('');
const decisionErrors = reactive({ resolution: '', remark: '' });

const canDecide = computed(() => {
  if (!report.value || report.value.state !== 'active') return false;
  return (
    Boolean(activePendingStep.value) &&
    (report.value.report_state === 'submitted' || report.value.report_state === 'in_review')
  );
});

const acceptNoteRequired = computed(() => Boolean(framework.value?.report_accept_note_required));

const decisionDescriptionText = computed(() =>
  acceptNoteRequired.value
    ? 'A review comment is required on both Accept and Reject decisions under this framework.'
    : 'Review compiled readings and action buckets before accepting or rejecting.'
);

const resolutionOptions: ApprovalResolutionOption[] = [
  { value: 'accepted', label: 'Accept' },
  { value: 'rejected', label: 'Reject' }
];

const approvalSteps = computed<ApprovalWorkflowStep[]>(() => {
  if (approvals.value.length === 0) return [];
  let seenActive = false;
  return approvals.value.map((step) => {
    let state: ApprovalWorkflowStep['state'] = 'queued';
    if (step.approval_state === 'accepted') {
      state = 'done';
    } else if (step.approval_state === 'rejected') {
      state = 'error';
    } else if (!seenActive && canDecide.value) {
      state = 'active';
      seenActive = true;
    }
    const seenLabel = step.seen_at ? `Seen ${formatDisplayDate(step.seen_at)}` : 'Unread';
    return {
      id: step.id,
      title: step.step_name,
      subtitle: `${step.approver_name} · ${seenLabel}`,
      timestamp: step.approved_at ? formatDisplayDate(step.approved_at) : undefined,
      remarks: step.comments || undefined,
      state
    };
  });
});

const railStatusSummary = computed<ApprovalStatusSummary | null>(() => {
  if (!report.value || canDecide.value) return null;
  const lastActed = [...approvals.value].reverse().find((s) => s.approved_at);

  if (report.value.report_state === 'accepted') {
    return {
      variant: 'approved',
      sectionTitle: 'Report Accepted',
      sectionDescription: 'All sign-off steps passed; compiled readings now count toward evaluation.',
      sealHeading: 'Accepted',
      sealMeta: lastActed?.approved_at ? `Signed ${formatDisplayDate(lastActed.approved_at)}` : undefined,
      signatoryName: lastActed?.approver_name,
      signatoryRole: lastActed?.approver_role,
      quote: lastActed?.comments || undefined
    };
  }

  if (report.value.report_state === 'rejected') {
    return {
      variant: 'rejected',
      sectionTitle: 'Report Rejected',
      sectionDescription: 'Returned to the sender for data verification before re-submission.',
      sealHeading: 'Rejected',
      sealMeta: lastActed?.approved_at ? `Rejected ${formatDisplayDate(lastActed.approved_at)}` : undefined,
      signatoryName: lastActed?.approver_name,
      signatoryRole: lastActed?.approver_role,
      quote: lastActed?.comments || undefined
    };
  }

  return {
    variant: 'waiting',
    sectionTitle: 'Draft Report',
    sectionDescription: 'Submit this report once compiled readings and sources are ready.',
    sealHeading: 'Not Submitted'
  };
});

function submitDecision() {
  if (!report.value || !activePendingStep.value) return;
  decisionErrors.resolution = '';
  decisionErrors.remark = '';

  if (!resolution.value) {
    decisionErrors.resolution = 'Select Accept or Reject.';
    return;
  }

  const trimmedRemark = remark.value.trim();
  if (resolution.value === 'rejected' && !trimmedRemark) {
    decisionErrors.remark = 'Comment is required when rejecting a progress report.';
    return;
  }
  if (resolution.value === 'accepted' && acceptNoteRequired.value && !trimmedRemark) {
    decisionErrors.remark = `${framework.value?.name || 'This framework'} requires an acceptance comment.`;
    return;
  }

  const stamp = todayIso();
  const step = activePendingStep.value;
  if (!step.seen_at) step.seen_at = stamp;
  step.approved_at = stamp;
  step.comments = trimmedRemark || null;

  if (resolution.value === 'accepted') {
    step.approval_state = 'accepted';
    const hasMorePending = approvals.value.some((s) => s.approval_state === 'pending');
    if (hasMorePending) {
      report.value.report_state = 'in_review';
    } else {
      report.value.report_state = 'accepted';
      stampCompiledLinksOnReportAccept(report.value);
    }
    report.value.logs.unshift({
      id: Date.now(),
      actor: step.approver_name,
      action: `accepted ${report.value.code} at ${step.step_name} step.`,
      changed_at: stamp
    });
    toast.success(
      hasMorePending
        ? `${step.step_name} accepted; routed to next approver.`
        : `${report.value.code} accepted and finalized.`
    );
  } else {
    step.approval_state = 'rejected';
    report.value.report_state = 'rejected';
    report.value.logs.unshift({
      id: Date.now(),
      actor: step.approver_name,
      action: `rejected ${report.value.code}: ${trimmedRemark}`,
      changed_at: stamp
    });
    toast.warning(`${report.value.code} rejected.`);
  }

  resolution.value = '';
  remark.value = '';
}

// ─── Canonical Activity Log ──────────────────────────────────────────────────

const activityFilter = ref<'all' | 'latest'>('all');

const filteredActivityLogs = computed(() => {
  if (!report.value) return [];
  if (activityFilter.value === 'latest') return report.value.logs.slice(0, 1);
  return report.value.logs;
});

const activityFilterItems = computed<DropdownMenuItem[]>(() => [
  { key: 'all', label: 'All Events', onClick: () => (activityFilter.value = 'all') },
  { key: 'latest', label: 'Latest Only', onClick: () => (activityFilter.value = 'latest') }
]);

const activityMoreItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'reset',
    label: 'Reset Filter',
    onClick: () => {
      activityFilter.value = 'all';
    }
  }
]);

// Helpers for source lookup inside Sources tab
function resolveSourceReport(sourceId: number): ProgressReportRecord | null {
  return progressReportsStore.value.find((r) => r.id === sourceId) || null;
}

function getSourceScorecardName(sourceReportId: number): string {
  const src = resolveSourceReport(sourceReportId);
  if (!src) return '—';
  const sc = scorecardsStore.value.find((s) => s.id === src.scorecard_id);
  return sc ? `${sc.code} · ${sc.name}` : 'Scorecard';
}
</script>

<template>
  <div v-if="report && meta" class="detail-page">
    <!-- Transparent Canvas Top Bar -->
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <BaseBadge :color="getReportStateColor(report.report_state)" size="sm">
            {{ getReportStateLabel(report.report_state) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div class="top-bar-actions">
        <BaseDropdownMenu :items="topMenuItems" align="right">
          <template #trigger="{ toggle }">
            <AppButton
              variant="secondary-gray"
              size="md"
              :iconOnly="true"
              aria-label="Report actions"
              @click="toggle"
            >
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <BaseTooltip
          v-if="canSubmit"
          :content="submitDisabledReason"
          :disabled="!submitDisabledReason"
        >
          <AppButton
            variant="primary"
            size="md"
            :disabled="Boolean(submitDisabledReason)"
            @click="handleSubmitReport"
          >
            <template #icon-left><Send :size="14" /></template>
            Submit
          </AppButton>
        </BaseTooltip>
      </div>
    </div>

    <!-- Archetype 1 Two-Column Split Layout -->
    <div class="detail-layout" :class="{ 'rail-collapsed': isRailCollapsed }">
      <!-- LEFT DOSSIER COLUMN -->
      <div class="detail-main-column">
        <!-- Card 1: Compact Hero Dossier -->
        <section class="detail-card">
          <div class="hero-top">
            <BaseAvatar
              :src="meta.senderAvatar"
              :name="meta.senderName"
              size="lg"
              bordered
            />
            <div class="hero-block">
              <div class="hero-title-row">
                <h1 class="hero-title tabular-nums">{{ report.code }}</h1>
                <BaseBadge :color="getReportScopeColor(scope)" size="sm">
                  {{ getReportScopeLabel(scope) }}
                </BaseBadge>
              </div>
              <div class="hero-meta-row">
                <span>
                  Scorecard:
                  <router-link :to="`/pms/scorecards/${report.scorecard_id}`" class="inline-entity-link">
                    {{ meta.scorecardCode }} — {{ meta.scorecardName }}
                  </router-link>
                </span>
                <span class="tabular-nums">
                  {{ formatDisplayDateRange(report.period_from, report.period_to) }}
                </span>
                <span>{{ getReportBucketLabel(report.bucket) }}</span>
                <span>Sender: {{ meta.senderName }}</span>
                <span>{{ readReceiptText }}</span>
              </div>
            </div>
          </div>

          <!-- Nested Alert 1: Rejected -->
          <BaseAlert
            v-if="report.report_state === 'rejected'"
            type="subtle"
            status="error"
            title="Returned for Correction"
            :description="approvals.find((a) => a.approval_state === 'rejected')?.comments || 'Reviewer rejected this progress report.'"
          >
            <template #title-badge>
              <BaseBadge color="error" size="sm">Rejected</BaseBadge>
            </template>
            <template #button>
              <AppButton
                variant="secondary-gray"
                size="md"
                @click="router.push(`/pms/progress-reports/${report.id}/edit`)"
              >
                Edit Report
                <template #icon-right><ExternalLink :size="14" /></template>
              </AppButton>
            </template>
          </BaseAlert>

          <!-- Nested Alert 2: Integrated Source Acceptance Gate -->
          <BaseAlert
            v-else-if="report.is_integrated && hasUnacceptedSources && report.report_state === 'draft'"
            type="subtle"
            status="warning"
            title="Source Acceptance Gate"
            :description="
              reportSources.length === 0
                ? 'Attach accepted descendant source reports before submitting this integrated summary.'
                : `${unacceptedSourceCount} consolidated source report(s) must reach Accepted before submission.`
            "
          >
            <template #title-badge>
              <BaseBadge color="warning" size="sm">Waiting on Sources</BaseBadge>
            </template>
            <template #button>
              <AppButton
                variant="secondary-gray"
                size="md"
                @click="router.push(`/pms/progress-reports/${report.id}/edit`)"
              >
                Edit Sources
                <template #icon-right><ExternalLink :size="14" /></template>
              </AppButton>
            </template>
          </BaseAlert>

          <p v-if="report.report_text" class="hero-narrative">
            {{ report.report_text }}
          </p>
        </section>

        <!-- Primary Rounded Pill Tabs -->
        <BaseTabs v-model="activeTab" :tabs="detailTabs" type="rounded" />

        <!-- Tab 1: Compiled Measure Actuals -->
        <section v-if="activeTab === 'actuals'" class="detail-card flush-table-card">
          <div class="table-card-header">
            <h3 class="section-title">Measure Actuals</h3>
            <span class="table-count-note tabular-nums">{{ compiledActuals.length }} readings</span>
          </div>

          <table class="erp-table">
            <thead>
              <tr>
                <th class="th-lead">Measure</th>
                <th>Window</th>
                <th>Target</th>
                <th>Actual</th>
                <th>Band</th>
                <th>Assurance</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="act in compiledActuals"
                :key="act.id"
                class="clickable-row"
                @click="router.push(`/pms/measure-actuals/${act.id}`)"
              >
                <td class="td-lead">
                  <div class="lead-text-stack">
                    <span class="cell-primary">{{ resolveActualMeasureMeta(act).measureName }}</span>
                    <span class="cell-subtext tabular-nums">{{ act.code }}</span>
                  </div>
                </td>
                <td class="tabular-nums">
                  {{ formatDisplayDateRange(act.bucket_start, act.bucket_end) }}
                </td>
                <td class="tabular-nums">
                  {{ formatMeasureNumeric(act.target_value, resolveActualMeasureMeta(act).unit, resolveActualMeasureMeta(act).currency) }}
                </td>
                <td class="tabular-nums">
                  {{ formatMeasureNumeric(act.actual_value, resolveActualMeasureMeta(act).unit, resolveActualMeasureMeta(act).currency) }}
                </td>
                <td>
                  <BaseBadge
                    v-if="getStatusBandById(act.status_band_id)"
                    :color="getStatusBandById(act.status_band_id)!.badge_color"
                    size="sm"
                  >
                    {{ getStatusBandById(act.status_band_id)!.name }}
                  </BaseBadge>
                  <BaseBadge v-else :color="getDataStateColor(act.data_state)" size="sm">
                    {{ getDataStateLabel(act.data_state) }}
                  </BaseBadge>
                </td>
                <td>
                  <BaseBadge :color="getAssuranceColor(act.assurance_state)" size="sm">
                    {{ getAssuranceLabel(act.assurance_state) }}
                  </BaseBadge>
                </td>
              </tr>
              <tr v-if="compiledActuals.length === 0">
                <td colspan="6" class="empty-table-cell">
                  No measure readings matched this reporting window.
                </td>
              </tr>
            </tbody>
          </table>
        </section>

        <!-- Tab 2: Compiled Activity Buckets -->
        <section v-else-if="activeTab === 'activities'" class="detail-card flush-table-card">
          <div class="table-card-header">
            <h3 class="section-title">Activity Buckets</h3>
            <span class="table-count-note tabular-nums">{{ compiledActivityTargets.length }} buckets</span>
          </div>

          <table class="erp-table">
            <thead>
              <tr>
                <th class="th-lead">Activity</th>
                <th>Bucket</th>
                <th>Window</th>
                <th>Target</th>
                <th>Actual</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="item in compiledActivityTargets"
                :key="item.target.id"
                class="clickable-row"
                @click="router.push(`/pms/action-plans/${item.activity.id}`)"
              >
                <td class="td-lead">
                  <div class="lead-text-stack">
                    <span class="cell-primary">{{ item.activity.name }}</span>
                    <span class="cell-subtext">{{ item.target.solutions || '—' }}</span>
                  </div>
                </td>
                <td>{{ getBucketLabel(item.target.bucket) }}</td>
                <td class="tabular-nums">
                  {{ formatDisplayDateRange(item.target.bucket_start, item.target.bucket_end) }}
                </td>
                <td class="tabular-nums">{{ item.target.target_value ?? '—' }}</td>
                <td class="tabular-nums">{{ item.target.actual_value ?? '—' }}</td>
                <td>
                  <BaseBadge
                    :color="getActivityStateColor(item.activity.activity_state)"
                    size="sm"
                  >
                    {{ getActivityStateLabel(item.activity.activity_state) }}
                  </BaseBadge>
                </td>
              </tr>
              <tr v-if="compiledActivityTargets.length === 0">
                <td colspan="6" class="empty-table-cell">
                  No action plan buckets fell inside this reporting window.
                </td>
              </tr>
            </tbody>
          </table>
        </section>

        <!-- Tab 3: Consolidated Sources (ProgressReportSource) -->
        <section v-else-if="activeTab === 'sources'" class="detail-card flush-table-card">
          <div class="table-card-header">
            <h3 class="section-title">Source Reports</h3>
            <span class="table-count-note tabular-nums">{{ reportSources.length }} sources</span>
          </div>

          <table class="erp-table">
            <thead>
              <tr>
                <th class="th-lead">Source Report</th>
                <th>Window</th>
                <th>Bucket</th>
                <th>Status</th>
                <th>Note</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="src in reportSources"
                :key="src.id"
                class="clickable-row"
                @click="router.push(`/pms/progress-reports/${src.source_progress_report_id}`)"
              >
                <td class="td-lead">
                  <div class="lead-text-stack">
                    <span class="cell-primary tabular-nums">
                      {{ resolveSourceReport(src.source_progress_report_id)?.code || `#${src.source_progress_report_id}` }}
                    </span>
                    <span class="cell-subtext">
                      {{ getSourceScorecardName(src.source_progress_report_id) }}
                    </span>
                  </div>
                </td>
                <td class="tabular-nums">
                  {{
                    resolveSourceReport(src.source_progress_report_id)
                      ? formatDisplayDateRange(
                          resolveSourceReport(src.source_progress_report_id)!.period_from,
                          resolveSourceReport(src.source_progress_report_id)!.period_to
                        )
                      : '—'
                  }}
                </td>
                <td>
                  {{
                    resolveSourceReport(src.source_progress_report_id)
                      ? getReportBucketLabel(resolveSourceReport(src.source_progress_report_id)!.bucket)
                      : '—'
                  }}
                </td>
                <td>
                  <BaseBadge
                    v-if="resolveSourceReport(src.source_progress_report_id)"
                    :color="getReportStateColor(resolveSourceReport(src.source_progress_report_id)!.report_state)"
                    size="sm"
                  >
                    {{ getReportStateLabel(resolveSourceReport(src.source_progress_report_id)!.report_state) }}
                  </BaseBadge>
                  <span v-else>—</span>
                </td>
                <td>{{ src.note || '—' }}</td>
              </tr>
              <tr v-if="reportSources.length === 0">
                <td colspan="5" class="empty-table-cell">
                  No descendant source reports linked yet.
                </td>
              </tr>
            </tbody>
          </table>
        </section>

        <!-- Collapsed Metadata Card (Zero #header-right text) -->
        <BaseCollapsible title="Details" :default-open="false" radius="md">
          <div class="kv-grid-3">
            <div class="kv-item">
              <span class="kv-label">Entity</span>
              <span class="kv-value">{{ entityRef?.name || '—' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Scope</span>
              <span class="kv-value">{{ getReportScopeLabel(scope) }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Measure</span>
              <span class="kv-value">{{ meta.measureName || 'Whole Scorecard' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Committee</span>
              <span class="kv-value">{{ committeeRef?.name || '—' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Template</span>
              <span class="kv-value">{{ templateRef ? `${templateRef.name} (${templateRef.code})` : '—' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Submitted</span>
              <span class="kv-value tabular-nums">
                {{ report.submitted_at ? formatDisplayDate(report.submitted_at) : 'Not Submitted' }}
              </span>
            </div>
          </div>
        </BaseCollapsible>

        <!-- Canonical Activity Log (Transparent #FAFAFA Canvas) -->
        <section class="activity-section">
          <div class="activity-header">
            <h3 class="activity-title">Activity Log</h3>
            <div class="activity-actions">
              <BaseDropdownMenu :items="activityFilterItems" align="right">
                <template #trigger="{ toggle }">
                  <AppButton variant="secondary-gray" size="md" :iconOnly="true" @click="toggle">
                    <Filter :size="16" />
                  </AppButton>
                </template>
              </BaseDropdownMenu>
              <BaseDropdownMenu :items="activityMoreItems" align="right">
                <template #trigger="{ toggle }">
                  <AppButton variant="secondary-gray" size="md" :iconOnly="true" @click="toggle">
                    <MoreVertical :size="16" />
                  </AppButton>
                </template>
              </BaseDropdownMenu>
            </div>
          </div>

          <div v-if="filteredActivityLogs.length === 0" class="activity-empty">
            No activity recorded yet.
          </div>

          <div v-else class="activity-timeline">
            <div v-for="(entry, idx) in filteredActivityLogs" :key="entry.id" class="activity-row">
              <div class="activity-track">
                <span class="activity-dot" :class="{ 'activity-dot--current': idx === 0 }"></span>
                <span
                  v-if="idx < filteredActivityLogs.length - 1"
                  class="activity-connector"
                ></span>
              </div>
              <p class="activity-text">
                {{ entry.actor }} {{ entry.action }} — {{ formatDisplayDate(entry.changed_at) }}
              </p>
            </div>
          </div>
        </section>
      </div>

      <!-- RIGHT APPROVAL WORKFLOW RAIL -->
      <ApprovalWorkflowRail
        v-model:collapsed="isRailCollapsed"
        v-model:resolution="resolution"
        v-model:remark="remark"
        :canDecide="canDecide"
        decisionTitle="Report Decision"
        :decisionDescription="decisionDescriptionText"
        :resolutionOptions="resolutionOptions"
        resolutionPlaceholder="Select Resolution"
        :destructiveResolutions="['rejected']"
        :resolutionError="decisionErrors.resolution"
        :remarkError="decisionErrors.remark"
        :statusSummary="railStatusSummary"
        stepsTitle="Sign-Off Chain"
        stepsSubtitle="Endorsement and read-receipt steps before readings count toward evaluation."
        :steps="approvalSteps"
        @submit="submitDecision"
      />
    </div>
  </div>

  <div v-else class="detail-page">
    <AppBreadcrumb
      :items="[{ label: 'Progress Reports', to: '/pms/progress-reports' }, { label: 'Not Found' }]"
      :noMargin="true"
    />
    <section class="detail-card">
      <BaseAlert
        type="subtle"
        status="error"
        title="Report Not Found"
        description="The requested progress report does not exist or was deleted."
      />
    </section>
  </div>
</template>

<style scoped>
.detail-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  font-family: var(--qmt-font-family-sans);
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
  gap: 8px;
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

.detail-main-column {
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
}

.detail-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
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
  gap: 12px;
  padding: 18px 24px 12px;
  flex-wrap: wrap;
}

.table-count-note {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.hero-top {
  display: flex;
  align-items: center;
  gap: 16px;
}

.hero-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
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
  line-height: 28px;
  color: var(--alias-color-text-secondary, #404040);
}

.hero-meta-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
}

.hero-narrative {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
}

.inline-entity-link {
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-weight: 600;
  text-decoration: none;
}

.inline-entity-link:hover {
  text-decoration: underline;
}

.section-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  line-height: 24px;
  color: var(--alias-color-text-secondary, #404040);
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table th {
  height: 36px;
  padding: 8px 16px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  text-align: left;
  white-space: nowrap;
}

.erp-table th.th-lead {
  padding-left: 24px;
}

.erp-table tbody td {
  padding: 12px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  text-align: left;
  vertical-align: middle;
}

.erp-table tbody tr:last-child td {
  border-bottom: none;
}

.erp-table tbody td.td-lead {
  padding-left: 24px;
}

.clickable-row {
  cursor: pointer;
  transition: background-color 0.14s ease;
}

.clickable-row:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.lead-text-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-primary {
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
}

.empty-table-cell {
  text-align: center !important;
  padding: 28px 24px !important;
  color: var(--alias-color-text-tertiary, #737373) !important;
}

.kv-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px 20px;
}

.kv-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.kv-label {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
}

.kv-value {
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.activity-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-top: 4px;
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
  line-height: 24px;
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.activity-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.activity-empty {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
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
  border-radius: 50%;
  background-color: var(--alias-color-icon-tertiary, #737373);
  flex-shrink: 0;
}

.activity-dot--current {
  background-color: var(--alias-color-icon-secondary, #404040);
}

.activity-connector {
  width: 1px;
  flex: 1;
  min-height: 20px;
  margin-top: 8px;
  margin-bottom: -1px;
  background-color: var(--alias-color-border-subtle, #e5e5e5);
}

.activity-text {
  margin: 0;
  padding-bottom: 18px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

@media (max-width: 1120px) {
  .detail-layout,
  .detail-layout.rail-collapsed {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 720px) {
  .kv-grid-3 {
    grid-template-columns: 1fr;
  }
}
</style>
