<!--
  HALETA ERP DETAIL PAGE — ARCHETYPE 1: TWO-COLUMN SPLIT WORKFLOW DETAIL
  Schema: SupplierScorecard + SupplierScorecardLine (procurement-v4.sql #11).
  Left dossier + right 360px ApprovalWorkflowRail (68px Focus mode with PanelLeft icon).
-->
<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Filter, MoreVertical, Copy, RotateCcw, ExternalLink, Send, Plus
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
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import StarRating from '../../components/common/ui/StarRating.vue';
import ImprovementActionCreateDrawer from './ImprovementActionCreateDrawer.vue';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate, formatDisplayDateRange } from '../../utils/dateFormat';
import { getSupplierLogoUrl } from './supplierData';
import { getEntityLabel } from './purchaseRequisitionData';
import {
  supplierImprovementActionsStore,
  performanceActivityLogsStore,
  type ScorecardStatus,
  getScorecardById,
  getScorecardLines,
  getKpiGroupById,
  getKpiGroupLineById,
  getRatingBandById,
  getScorecardGradeLabel,
  getScorecardGradeColor,
  getPeriodTypeLabel,
  getScorecardStatusLabel,
  getScorecardStatusColor,
  getCriterionSourceLabel,
  formatKpiThresholdValue,
  getPerformanceSupplierLabel,
  getPerformanceEmployeeLabel,
  getPerformanceCategoryLabel
} from './supplierPerformanceData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const scId = computed(() => Number(route.params.id));
const scorecard = computed(() => getScorecardById(scId.value));
const lines = computed(() => getScorecardLines(scId.value));
const kpiGroup = computed(() => (scorecard.value ? getKpiGroupById(scorecard.value.supplier_kpi_group_id) : null));
const band = computed(() => (scorecard.value ? getRatingBandById(scorecard.value.supplier_rating_band_id) : null));
const status = computed<ScorecardStatus>(() => scorecard.value?.scorecard_status_lookup_value_id ?? 'draft');
const scorecardStars = computed(() => {
  const s = Number(scorecard.value?.overall_score || 0);
  return s <= 0 ? 0 : Math.max(0.5, Math.min(5, Math.round((s / 20) * 2) / 2));
});
const getWeightedScore = (score: number, weightPercent: number) =>
  Number(((Math.min(100, Math.max(0, Number(score || 0))) * Number(weightPercent || 0)) / 100).toFixed(1));

const linkedActions = computed(() =>
  supplierImprovementActionsStore.value.filter((a) => a.supplier_scorecard_id === scId.value)
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Supplier Scorecards', to: '/procurement/scorecards' },
  { label: scorecard.value ? scorecard.value.scorecard_number : 'Scorecard Detail' }
]);

const stripHtml = (val: string | null | undefined) =>
  (val || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const todayIso = () => new Date().toISOString().split('T')[0];

// Approval Rail State & Improvement Action Drawer
const isRailCollapsed = ref(false);
const showImprovementDrawer = ref(false);
const resolution = ref('');
const remark = ref('');
const decisionErrors = ref<{ resolution?: string; remark?: string }>({});

const resolutionOptions = [
  { value: 'approved', label: 'Approve Scorecard' },
  { value: 'cancelled', label: 'Cancel Scorecard' }
];

const canDecide = computed(() => ['calculated', 'reviewed'].includes(status.value));

const submitDecision = () => {
  if (!scorecard.value) return;
  const errs: typeof decisionErrors.value = {};
  if (!resolution.value) errs.resolution = 'Resolution is required.';
  if (resolution.value === 'cancelled' && !remark.value.trim()) {
    errs.remark = 'Provide a reason when cancelling a scorecard.';
  }
  decisionErrors.value = errs;
  if (Object.keys(errs).length > 0) {
    toast.error('Please review the decision fields.');
    return;
  }

  const nextStatus = resolution.value as ScorecardStatus;
  scorecard.value.scorecard_status_lookup_value_id = nextStatus;
  if (remark.value.trim()) {
    scorecard.value.review_note = `${stripHtml(scorecard.value.review_note)} ${remark.value.trim()}`.trim();
  }
  performanceActivityLogsStore.value.unshift({
    id: Date.now(),
    entityType: 'scorecard',
    entityId: scorecard.value.id,
    actor: 'Yonas Alemu',
    action: `${nextStatus} ${scorecard.value.scorecard_number}${remark.value.trim() ? ` — ${remark.value.trim()}` : '.'}`,
    timestamp: formatDisplayDate(todayIso())
  });
  toast.success(`${scorecard.value.scorecard_number} marked ${getScorecardStatusLabel(nextStatus)}.`);
  resolution.value = '';
  remark.value = '';
  decisionErrors.value = {};
};

const submitDraftScorecard = () => {
  if (!scorecard.value) return;
  scorecard.value.scorecard_status_lookup_value_id = 'calculated';
  performanceActivityLogsStore.value.unshift({
    id: Date.now(),
    entityType: 'scorecard',
    entityId: scorecard.value.id,
    actor: scorecard.value.evaluated_by || 'Hanna Girma',
    action: `submitted ${scorecard.value.scorecard_number} for management review.`,
    timestamp: formatDisplayDate(todayIso())
  });
  toast.success(`${scorecard.value.scorecard_number} submitted for review.`);
};

const publishToSupplier = () => {
  if (!scorecard.value) return;
  scorecard.value.scorecard_status_lookup_value_id = 'published';
  scorecard.value.published_at = todayIso();
  performanceActivityLogsStore.value.unshift({
    id: Date.now(),
    entityType: 'scorecard',
    entityId: scorecard.value.id,
    actor: 'Yonas Alemu',
    action: `published ${scorecard.value.scorecard_number} to the supplier portal.`,
    timestamp: formatDisplayDate(todayIso())
  });
  toast.success(`${scorecard.value.scorecard_number} published to supplier.`);
};

const railStatusSummary = computed<ApprovalStatusSummary | null>(() => {
  if (!scorecard.value || canDecide.value) return null;
  if (status.value === 'approved' || status.value === 'published') {
    return {
      variant: 'approved',
      sectionTitle: status.value === 'published' ? 'Published to Supplier' : 'Scorecard Approved',
      sectionDescription: `Overall score ${scorecard.value.overall_score.toFixed(1)} (${getScorecardGradeLabel(band.value?.grade_lookup_value_id ?? 'satisfactory')}) finalized.`,
      sealHeading: getScorecardStatusLabel(status.value),
      sealMeta: scorecard.value.published_at ? `Published ${formatDisplayDate(scorecard.value.published_at)}` : undefined,
      signatoryName: 'Yonas Alemu',
      signatoryRole: 'Procurement Manager'
    };
  }
  if (status.value === 'cancelled') {
    return {
      variant: 'rejected',
      sectionTitle: 'Scorecard Cancelled',
      sectionDescription: 'This periodic evaluation was cancelled and excluded from supplier trend history.',
      sealHeading: 'Cancelled'
    };
  }
  return {
    variant: 'waiting',
    sectionTitle: 'Draft Scorecard',
    sectionDescription: 'Complete KPI lines and submit for manager review.',
    sealHeading: 'Draft'
  };
});

const approvalSteps = computed<ApprovalWorkflowStep[]>(() => {
  const s = status.value;
  const isReviewed = ['reviewed', 'approved', 'published'].includes(s);
  const isApproved = ['approved', 'published'].includes(s);
  return [
    {
      id: 'calc',
      title: 'KPI Calculation & Scoring',
      subtitle: `Prepared by ${scorecard.value?.evaluated_by ?? 'Buyer'} (${lines.value.length} KPIs)`,
      state: s === 'draft' ? 'active' : 'done'
    },
    {
      id: 'review',
      title: 'Management Review & Approval',
      subtitle: 'Procurement Manager sign-off',
      state: isApproved ? 'done' : s === 'cancelled' ? 'error' : isReviewed || s === 'calculated' ? 'active' : 'queued'
    },
    {
      id: 'pub',
      title: 'Supplier Portal Publication',
      subtitle: scorecard.value?.published_at ? `Published ${formatDisplayDate(scorecard.value.published_at)}` : 'Internal until published',
      state: s === 'published' ? 'done' : s === 'approved' ? 'active' : 'queued'
    }
  ];
});

// Activity Log (Figma 10679:31692)
const logFilter = ref<'all' | 'decisions'>('all');
const allLogs = computed(() =>
  performanceActivityLogsStore.value.filter((a) => a.entityType === 'scorecard' && a.entityId === scId.value)
);
const visibleLogs = computed(() =>
  logFilter.value === 'all' ? allLogs.value : allLogs.value.filter((a) => /approved|published|cancelled/i.test(a.action))
);

const logFilterMenu = computed<DropdownMenuItem[]>(() => [
  { key: 'sec', sectionLabel: 'Filter Events' },
  { key: 'all', label: 'All Scorecard Events', selected: logFilter.value === 'all', onClick: () => (logFilter.value = 'all') },
  { key: 'decisions', label: 'Approvals & Publication', selected: logFilter.value === 'decisions', onClick: () => (logFilter.value = 'decisions') }
]);

const logMoreMenu = computed<DropdownMenuItem[]>(() => [
  {
    key: 'copy',
    label: 'Copy Scorecard Number',
    icon: Copy,
    onClick: () => {
      if (scorecard.value) {
        navigator.clipboard?.writeText(scorecard.value.scorecard_number);
        toast.info(`Copied ${scorecard.value.scorecard_number}.`);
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
    <!-- Transparent Top Breadcrumb Bar (Status Badge + Page-Level Lifecycle Actions) -->
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template v-if="scorecard" #badge>
          <BaseBadge :color="getScorecardStatusColor(status)" size="sm">
            {{ getScorecardStatusLabel(status) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div
        v-if="scorecard && (status === 'draft' || status === 'approved')"
        class="top-bar-actions"
      >
        <AppButton
          v-if="status === 'draft'"
          variant="primary"
          size="md"
          @click="submitDraftScorecard"
        >
          <template #icon-left><Send :size="14" /></template>
          Submit
        </AppButton>
        <AppButton
          v-else-if="status === 'approved'"
          variant="primary"
          size="md"
          @click="publishToSupplier"
        >
          <template #icon-left><Send :size="14" /></template>
          Submit
        </AppButton>
      </div>
    </div>

    <div v-if="!scorecard" class="detail-card empty-detail-card">
      <p class="empty-title">Supplier scorecard not found</p>
      <p class="empty-sub">The requested scorecard does not exist in the current store.</p>
    </div>

    <div v-else class="detail-layout" :class="{ 'rail-collapsed': isRailCollapsed }">
      <!-- LEFT DOSSIER COLUMN -->
      <div class="dossier-column">
        <!-- Card 1: Compact Hero Card -->
        <div class="detail-card hero-card">
          <div class="hero-identity-row">
            <BaseAvatar
              :src="getSupplierLogoUrl(scorecard.supplier_id, getPerformanceSupplierLabel(scorecard.supplier_id))"
              :name="getPerformanceSupplierLabel(scorecard.supplier_id)"
              size="lg"
              status="company"
              :bordered="true"
              :placeholder="!getSupplierLogoUrl(scorecard.supplier_id, getPerformanceSupplierLabel(scorecard.supplier_id))"
            />
            <div class="hero-identity">
              <h2 class="hero-title">{{ getPerformanceSupplierLabel(scorecard.supplier_id) }}</h2>
              <span class="hero-meta">
                {{ scorecard.scorecard_number }} ·
                {{ getPeriodTypeLabel(scorecard.period_type_lookup_value_id) }} ·
                {{ formatDisplayDateRange(scorecard.evaluation_period_start, scorecard.evaluation_period_end) }}
              </span>
              <div class="hero-rating-inline">
                <StarRating
                  :model-value="scorecardStars"
                  :size="16"
                  :interactive="false"
                  :allow-half="true"
                  :aria-label="`Scorecard rating ${scorecard.overall_score.toFixed(1)} out of 100`"
                />
                <BaseBadge :color="getScorecardGradeColor(band?.grade_lookup_value_id ?? 'satisfactory')" size="sm">
                  {{ getScorecardGradeLabel(band?.grade_lookup_value_id ?? 'satisfactory') }}
                </BaseBadge>
              </div>
            </div>
          </div>

          <div class="hero-right">
            <div class="hero-meta-grid">
              <div class="meta-pair">
                <span class="meta-label">Final Score</span>
                <span class="meta-value meta-value-accent">{{ scorecard.overall_score.toFixed(1) }} / 100</span>
              </div>
              <div class="meta-pair">
                <span class="meta-label">Published</span>
                <span class="meta-value">{{ scorecard.published_at ? formatDisplayDate(scorecard.published_at) : 'Internal' }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Priority #1: KPI Lines Table (SupplierScorecardLine) -->
        <div class="detail-card table-card">
          <div class="table-card-header">
            <div class="card-heading">
              <h3 class="card-title">KPI Lines ({{ lines.length }})</h3>
              <p class="card-subtitle">
                {{ kpiGroup ? kpiGroup.name : 'Weighted delivery, quality, price, and manual KPIs.' }}
              </p>
            </div>
          </div>

          <!-- Mandatory Low-Band / Linked Improvement Action Alert (Action strictly inside #button) -->
          <div v-if="band?.requires_improvement_action || linkedActions.length > 0" class="lines-alert-pad">
            <BaseAlert
              type="subtle"
              :status="linkedActions.length > 0 ? 'info' : 'warning'"
              :title="linkedActions.length > 0 ? 'Improvement Action Linked' : 'Mandatory Improvement Action Required'"
              :description="
                linkedActions.length > 0
                  ? `${linkedActions.map((a) => a.code).join(', ')} tracked for this scorecard${band?.consequence ? ` (${band.consequence})` : ''}.`
                  : band?.consequence || 'Raise a corrective improvement action for this rating band.'
              "
            >
              <template #title-badge>
                <BaseBadge :color="linkedActions.length > 0 ? 'blue' : 'warning'" size="sm">
                  {{ linkedActions.length > 0 ? linkedActions[0].code : 'Action Required' }}
                </BaseBadge>
              </template>
              <template
                v-if="
                  linkedActions.length > 0 ||
                  ['calculated', 'reviewed', 'approved', 'published'].includes(status)
                "
                #button
              >
                <AppButton
                  v-if="linkedActions.length > 0"
                  variant="secondary-gray"
                  size="md"
                  @click="router.push(`/procurement/improvement-actions/${linkedActions[0].id}`)"
                >
                  Open {{ linkedActions[0].code }}
                  <template #icon-right><ExternalLink :size="14" /></template>
                </AppButton>
                <AppButton
                  v-else
                  variant="secondary-gray"
                  size="md"
                  @click="showImprovementDrawer = true"
                >
                  <template #icon-left><Plus :size="14" /></template>
                  Create Action
                </AppButton>
              </template>
            </BaseAlert>
          </div>

          <div class="table-scroll-x">
            <table class="erp-table">
              <thead>
                <tr>
                  <th>KPI</th>
                  <th>Source</th>
                  <th class="th-right">Weight</th>
                  <th class="th-right">Measured</th>
                  <th class="th-right">Score</th>
                  <th class="th-right">Weighted Score</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="l in lines" :key="l.id" class="erp-row">
                  <td>
                    <span class="cell-primary">{{ getKpiGroupLineById(l.supplier_kpi_group_line_id)?.name ?? `KPI #${l.supplier_kpi_group_line_id}` }}</span>
                  </td>
                  <td>
                    <span class="cell-muted">
                      {{ getKpiGroupLineById(l.supplier_kpi_group_line_id) ? getCriterionSourceLabel(getKpiGroupLineById(l.supplier_kpi_group_line_id)!.source_lookup_value_id) : '—' }}
                    </span>
                  </td>
                  <td class="td-right"><span class="numeric-cell">{{ getKpiGroupLineById(l.supplier_kpi_group_line_id)?.weight_percent ?? 0 }}%</span></td>
                  <td class="td-right">
                    <span class="numeric-cell">
                      {{
                        l.measured_value !== null
                          ? formatKpiThresholdValue(
                              l.measured_value,
                              getKpiGroupLineById(l.supplier_kpi_group_line_id)?.source_lookup_value_id
                            )
                          : 'Manual'
                      }}
                    </span>
                  </td>
                  <td class="td-right"><span class="numeric-cell">{{ l.score.toFixed(1) }}</span></td>
                  <td class="td-right">
                    <span class="numeric-cell numeric-cell--weighted">
                      {{ getWeightedScore(l.score, getKpiGroupLineById(l.supplier_kpi_group_line_id)?.weight_percent ?? 0).toFixed(1) }}%
                    </span>
                  </td>
                  <td>
                    <span class="cell-muted">{{ l.comment || (l.evaluator_employee_id ? getPerformanceEmployeeLabel(l.evaluator_employee_id) : '—') }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Secondary (Collapsed by default): Evaluation Summary -->
        <BaseCollapsible title="Summary" :default-open="false" radius="lg">
          <div class="detail-grid-3">
            <div class="detail-field">
              <span class="detail-label">Supplier</span>
              <span class="detail-value">{{ getPerformanceSupplierLabel(scorecard.supplier_id) }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Evaluation Window</span>
              <span class="detail-value">{{ formatDisplayDateRange(scorecard.evaluation_period_start, scorecard.evaluation_period_end) }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Prepared By</span>
              <span class="detail-value">{{ scorecard.evaluated_by }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Rating Band</span>
              <span class="detail-value">
                {{ band ? `${getScorecardGradeLabel(band.grade_lookup_value_id)} (${band.minimum_score}–${band.maximum_score})` : '—' }}
              </span>
            </div>
            <div class="detail-field">
              <span class="detail-label">KPI Group</span>
              <span class="detail-value">{{ kpiGroup ? `${kpiGroup.name} (${kpiGroup.code})` : '—' }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Category Scope</span>
              <span class="detail-value">{{ getPerformanceCategoryLabel(scorecard.procurement_category_id) }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Entity</span>
              <span class="detail-value">{{ getEntityLabel(scorecard.entity_id) }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Document Ref</span>
              <span class="detail-value">{{ scorecard.document_id }}</span>
            </div>
          </div>
        </BaseCollapsible>

        <!-- Secondary (Collapsed by default): Review Notes -->
        <BaseCollapsible title="Notes" :default-open="false" radius="lg">
          <div class="notes-stack">
            <p class="detail-description"><strong>Review Note:</strong> {{ stripHtml(scorecard.review_note) || 'No review remarks documented.' }}</p>
            <p class="detail-notes-sub"><strong>Recommendation:</strong> {{ stripHtml(scorecard.recommendation) || 'No follow-up recommendation recorded.' }}</p>
          </div>
        </BaseCollapsible>

        <!-- Bottom Activity Log (Figma 10679:31692) -->
        <section class="activity-log-section">
          <div class="activity-header-row">
            <h3 class="activity-section-title">Activity Log</h3>
            <div class="activity-header-actions">
              <BaseDropdownMenu :items="logFilterMenu" minWidth="200px">
                <template #trigger="{ isOpen, toggle }">
                  <AppButton variant="secondary-gray" size="md" :iconOnly="true" :active="isOpen || logFilter !== 'all'" title="Filter activity" @click.stop="toggle">
                    <Filter :size="16" />
                  </AppButton>
                </template>
              </BaseDropdownMenu>
              <BaseDropdownMenu :items="logMoreMenu" minWidth="210px">
                <template #trigger="{ isOpen, toggle }">
                  <AppButton variant="secondary-gray" size="md" :iconOnly="true" :active="isOpen" title="Activity actions" @click.stop="toggle">
                    <MoreVertical :size="16" />
                  </AppButton>
                </template>
              </BaseDropdownMenu>
            </div>
          </div>

          <div v-if="visibleLogs.length === 0" class="activity-empty-state">No scorecard activity recorded yet.</div>
          <div v-else class="activity-timeline">
            <div v-for="(entry, idx) in visibleLogs" :key="entry.id" class="activity-row">
              <div class="timeline-track">
                <span :class="['timeline-dot', { latest: idx === 0 }]"></span>
                <span v-if="idx < visibleLogs.length - 1" class="timeline-line"></span>
              </div>
              <div class="activity-body">
                <p class="activity-text">
                  <strong>{{ entry.actor }}</strong> {{ entry.action }} — {{ entry.timestamp }}
                  <span v-if="entry.linkLabel && entry.linkTo" class="activity-inline-actions">
                    <AppButton variant="secondary-gray" size="md" @click="router.push(entry.linkTo)">
                      {{ entry.linkLabel }}
                      <template #icon-right><ExternalLink :size="13" /></template>
                    </AppButton>
                  </span>
                </p>
              </div>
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
        decisionTitle="Approver Decision"
        decisionDescription="Review KPI calculations, manual evaluator remarks, and resolved rating band before approving."
        :resolutionOptions="resolutionOptions"
        resolutionPlaceholder="Select Resolution"
        :resolutionError="decisionErrors.resolution"
        :remarkError="decisionErrors.remark"
        :statusSummary="railStatusSummary"
        stepsTitle="Scorecard Approval Steps"
        stepsSubtitle="KPI calculation, management approval, and supplier publication."
        :steps="approvalSteps"
        @submit="submitDecision"
      />
    </div>

    <!-- Reusable Bottom Drawer: Raise Improvement Action from Scorecard -->
    <ImprovementActionCreateDrawer
      v-if="scorecard"
      :show="showImprovementDrawer"
      :supplier-id="scorecard.supplier_id"
      :entity-id="scorecard.entity_id"
      :scorecard-id="scorecard.id"
      :scorecard-number="scorecard.scorecard_number"
      :scorecard-score="scorecard.overall_score"
      :is-mandatory="Boolean(band?.requires_improvement_action)"
      :default-finding="stripHtml(scorecard.review_note)"
      @close="showImprovementDrawer = false"
    />
  </div>
</template>

<style scoped>
.detail-page { display: flex; flex-direction: column; gap: 20px; }
.detail-top-bar { display: flex; align-items: center; justify-content: space-between; gap: 16px; background: transparent; padding: 0; flex-wrap: wrap; }
.top-bar-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.detail-layout { display: grid; grid-template-columns: minmax(0, 1fr) 324px; gap: 24px; align-items: start; }
.detail-layout.rail-collapsed { grid-template-columns: minmax(0, 1fr) 68px; }
.dossier-column { display: flex; flex-direction: column; gap: 20px; min-width: 0; }
.detail-card { background-color: var(--alias-color-background-surface-elevated, #ffffff); border: 1px solid var(--alias-color-border-subtle, #e5e5e5); border-radius: 16px; overflow: hidden; }
.empty-detail-card { padding: 48px 24px; text-align: center; }
.empty-title { margin: 0; font-size: var(--qmt-font-size-md, 14px); font-weight: 600; color: var(--alias-color-text-secondary, #404040); }
.empty-sub { margin: 6px 0 0; font-size: var(--qmt-font-size-sm, 13px); color: var(--alias-color-text-tertiary, #737373); }
.hero-card { padding: 16px 20px; display: flex; align-items: center; justify-content: space-between; gap: 20px; flex-wrap: wrap; }
.hero-identity-row { display: flex; align-items: center; gap: 14px; min-width: 0; }
.hero-identity { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.hero-title { margin: 0; font-size: var(--qmt-font-size-md, 14px); font-weight: 600; color: var(--alias-color-text-secondary, #404040); }
.hero-meta { font-size: var(--qmt-font-size-sm, 13px); color: var(--alias-color-text-tertiary, #737373); }
.hero-rating-inline { display: flex; align-items: center; gap: 10px; margin-top: 2px; flex-wrap: wrap; }
.hero-right { display: flex; align-items: center; gap: 16px; }
.hero-meta-grid { display: flex; align-items: center; gap: 22px; flex-wrap: wrap; }
.meta-pair { display: flex; flex-direction: column; align-items: flex-end; gap: 3px; }
.meta-label { font-size: var(--qmt-font-size-xs, 11px); color: var(--alias-color-text-tertiary, #737373); }
.meta-value { font-size: var(--qmt-font-size-sm, 13px); font-weight: 600; color: var(--alias-color-text-secondary, #404040); font-variant-numeric: tabular-nums; }
.meta-value-accent { color: var(--alias-color-text-brand-primary, #0b529c); }
.card-heading { display: flex; flex-direction: column; gap: 4px; }
.card-title { margin: 0; font-size: var(--qmt-font-size-md, 14px); font-weight: 600; color: var(--alias-color-text-secondary, #404040); }
.card-subtitle { margin: 0; font-size: var(--qmt-font-size-sm, 13px); color: var(--alias-color-text-tertiary, #737373); }
.detail-grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px 24px; }
.detail-field { display: flex; flex-direction: column; gap: 4px; }
.detail-label { font-size: var(--qmt-font-size-xs, 11px); color: var(--alias-color-text-tertiary, #737373); }
.detail-value { font-size: var(--qmt-font-size-sm, 13px); font-weight: 500; color: var(--alias-color-text-secondary, #404040); }
.alert-stack { display: flex; flex-direction: column; gap: 12px; }
.table-card-header { padding: 18px 20px 12px; }
.lines-alert-pad { padding: 0 20px 14px; }
.notes-stack { display: flex; flex-direction: column; gap: 10px; }
.erp-table { width: 100%; border-collapse: collapse; }
.erp-table th { padding: 12px 16px; text-align: left; font-size: var(--qmt-font-size-xs, 11px); font-weight: 600; color: var(--alias-color-text-tertiary, #737373); background-color: var(--alias-color-background-primary, #fafafa); border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5); white-space: nowrap; }
.erp-table td { padding: 14px 16px; font-size: var(--qmt-font-size-sm, 13px); color: var(--alias-color-text-secondary, #404040); border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5); vertical-align: middle; }
.erp-row:last-child td { border-bottom: none; }
.th-right, .td-right { text-align: left; }
.cell-stack { display: flex; flex-direction: column; gap: 2px; }
.cell-primary { font-size: var(--qmt-font-size-sm, 13px); font-weight: 600; color: var(--alias-color-text-secondary, #404040); }
.cell-sub { font-size: var(--qmt-font-size-xs, 11px); color: var(--alias-color-text-tertiary, #737373); }
.cell-muted { color: var(--alias-color-text-secondary, #404040); }
.numeric-cell { font-weight: 500; font-variant-numeric: tabular-nums; color: var(--alias-color-text-secondary, #404040); }
.numeric-cell--weighted { font-weight: 600; color: var(--alias-color-text-brand-primary, #0b529c); }
.card-accordion-header { padding: 16px 24px; display: flex; align-items: center; justify-content: flex-start; gap: 4px; cursor: pointer; user-select: none; border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5); transition: background-color 0.15s ease; }
.card-accordion-header:hover { background-color: var(--alias-color-background-primary, #fafafa); }
.card-accordion-header.is-collapsed { border-bottom: none; }
.card-accordion-title { font-size: var(--qmt-font-size-sm, 13px); font-weight: 600; color: var(--alias-color-text-secondary, #404040); }
.header-chevron { color: var(--alias-color-text-tertiary, #737373); }
.card-accordion-body { padding: 20px 24px; display: flex; flex-direction: column; gap: 10px; }
.detail-description, .detail-notes-sub { margin: 0; font-size: var(--qmt-font-size-sm, 13px); line-height: 1.6; color: var(--alias-color-text-secondary, #404040); }
.activity-log-section { display: flex; flex-direction: column; gap: 18px; padding-top: 8px; }
.activity-header-row { display: flex; align-items: center; justify-content: space-between; }
.activity-section-title { margin: 0; font-size: var(--qmt-font-size-lg, 16px); font-weight: 600; color: var(--alias-color-text-secondary, #404040); }
.activity-header-actions { display: flex; align-items: center; gap: 8px; }
.activity-empty-state { font-size: var(--qmt-font-size-sm, 13px); color: var(--alias-color-text-tertiary, #737373); }
.activity-timeline { display: flex; flex-direction: column; }
.activity-row { display: flex; gap: 16px; }
.timeline-track { display: flex; flex-direction: column; align-items: center; width: 14px; flex-shrink: 0; padding-top: 8px; }
.timeline-dot { width: 5px; height: 5px; border-radius: 50%; background-color: var(--alias-color-icon-tertiary, #737373); flex-shrink: 0; }
.timeline-dot.latest { background-color: var(--alias-color-icon-secondary, #404040); }
.timeline-line { width: 1px; flex: 1; background-color: var(--alias-color-background-tertiary, #e5e5e5); margin: 8px 0; min-height: 24px; }
.activity-body { flex: 1; min-width: 0; padding-bottom: 20px; }
.activity-section-title { margin: 0; font-size: var(--qmt-font-size-lg, 16px); font-weight: 600; color: var(--alias-color-text-secondary, #404040); }
.activity-text strong { color: var(--alias-color-text-secondary, #404040); font-weight: 600; }
.activity-inline-actions { display: inline-flex; align-items: center; gap: 8px; margin-left: 10px; vertical-align: middle; opacity: 0; pointer-events: none; transition: opacity 0.15s ease; }
.activity-row:hover .activity-inline-actions, .activity-row:focus-within .activity-inline-actions { opacity: 1; pointer-events: auto; }
@media (max-width: 1120px) { .detail-layout { grid-template-columns: 1fr; } }
@media (max-width: 768px) {
  .detail-grid-3 { grid-template-columns: 1fr; }
  .hero-right { width: 100%; justify-content: flex-start; }
  .hero-meta-grid { gap: 12px 18px; }
  .meta-pair { align-items: flex-start; }
  .detail-card { overflow-x: auto; -webkit-overflow-scrolling: touch; }
  .card-accordion-header,
  .card-accordion-body { padding: 14px 16px; }
  .activity-inline-actions { opacity: 1; pointer-events: auto; }
}
</style>
