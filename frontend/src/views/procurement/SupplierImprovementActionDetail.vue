<!--
  HALETA ERP DETAIL PAGE — ARCHETYPE 1: TWO-COLUMN SPLIT WORKFLOW DETAIL
  Schema: SupplierImprovementAction (procurement-v4.sql #11).
  Left dossier + right 360px ApprovalWorkflowRail (68px Focus mode with PanelLeft icon).
-->
<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Filter, MoreVertical, Copy, RotateCcw, ExternalLink
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/AppBreadcrumb.vue';
import AppButton from '../../components/AppButton.vue';
import ApprovalWorkflowRail, {
  type ApprovalWorkflowStep,
  type ApprovalStatusSummary
} from '../../components/ApprovalWorkflowRail.vue';
import BaseBadge from '../../components/BaseBadge.vue';
import BaseCollapsible from '../../components/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/BaseDropdownMenu.vue';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate } from '../../utils/dateFormat';
import { getEntityLabel } from './purchaseRequisitionData';
import {
  performanceActivityLogsStore,
  type ImprovementActionStatus,
  getImprovementActionById,
  getScorecardById,
  getImprovementTypeLabel,
  getImprovementTypeColor,
  getImprovementStatusLabel,
  getImprovementStatusColor,
  getPerformanceSupplierLabel,
  getPerformanceEmployeeLabel
} from './supplierPerformanceData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const actionId = computed(() => Number(route.params.id));
const actionItem = computed(() => getImprovementActionById(actionId.value));
const linkedScorecard = computed(() =>
  actionItem.value?.supplier_scorecard_id ? getScorecardById(actionItem.value.supplier_scorecard_id) : null
);
const status = computed<ImprovementActionStatus>(
  () => actionItem.value?.improvement_action_status_lookup_value_id ?? 'open'
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Improvement Actions', to: '/procurement/improvement-actions' },
  { label: actionItem.value ? actionItem.value.code : 'Action Detail' }
]);

const stripHtml = (val: string | null | undefined) =>
  (val || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const todayIso = () => new Date().toISOString().split('T')[0];

const isRailCollapsed = ref(false);
const resolution = ref('');
const remark = ref('');
const decisionErrors = ref<{ resolution?: string; remark?: string }>({});

const canDecide = computed(() => !['verified', 'cancelled'].includes(status.value));

const resolutionOptions = computed(() => {
  if (status.value === 'open' || status.value === 'in_progress' || status.value === 'overdue') {
    return [
      { value: 'in_progress', label: 'Mark In Progress' },
      { value: 'completed', label: 'Record Supplier Completion' },
      { value: 'escalated', label: 'Escalate Action' },
      { value: 'cancelled', label: 'Cancel Action' }
    ];
  }
  return [
    { value: 'verified', label: 'Verify Completion & Effectiveness' },
    { value: 'in_progress', label: 'Return to In Progress' },
    { value: 'escalated', label: 'Escalate Action' }
  ];
});

const submitDecision = () => {
  if (!actionItem.value) return;
  const errs: typeof decisionErrors.value = {};
  if (!resolution.value) errs.resolution = 'Resolution is required.';
  if (['verified', 'escalated', 'cancelled'].includes(resolution.value) && !remark.value.trim()) {
    errs.remark = 'Provide verification or escalation notes.';
  }
  decisionErrors.value = errs;
  if (Object.keys(errs).length > 0) {
    toast.error('Please review the workflow update fields.');
    return;
  }

  const next = resolution.value as ImprovementActionStatus;
  actionItem.value.improvement_action_status_lookup_value_id = next;
  if (next === 'completed' && !actionItem.value.completed_at) {
    actionItem.value.completed_at = todayIso();
  }
  if (next === 'verified') {
    if (!actionItem.value.completed_at) actionItem.value.completed_at = todayIso();
    actionItem.value.verified_at = todayIso();
    actionItem.value.verification_note = remark.value.trim();
    actionItem.value.effectiveness_verified_at = todayIso();
    actionItem.value.effectiveness_note = remark.value.trim();
  }

  performanceActivityLogsStore.value.unshift({
    id: Date.now(),
    entityType: 'action',
    entityId: actionItem.value.id,
    actor: 'Yonas Alemu',
    action: `updated ${actionItem.value.code} to ${getImprovementStatusLabel(next)}${remark.value.trim() ? ` — ${remark.value.trim()}` : '.'}`,
    timestamp: formatDisplayDate(todayIso())
  });

  toast.success(`${actionItem.value.code} updated to ${getImprovementStatusLabel(next)}.`);
  resolution.value = '';
  remark.value = '';
  decisionErrors.value = {};
};

const railStatusSummary = computed<ApprovalStatusSummary | null>(() => {
  if (!actionItem.value || canDecide.value) return null;
  if (status.value === 'verified') {
    return {
      variant: 'approved',
      sectionTitle: 'Action Verified & Effective',
      sectionDescription: 'Completion and lasting effectiveness have been confirmed by procurement.',
      sealHeading: 'Verified',
      sealMeta: actionItem.value.effectiveness_verified_at
        ? `Effectiveness confirmed ${formatDisplayDate(actionItem.value.effectiveness_verified_at)}`
        : undefined,
      signatoryName: getPerformanceEmployeeLabel(actionItem.value.owner_employee_id).split(' (')[0],
      signatoryRole: 'Follow-Up Owner'
    };
  }
  return {
    variant: 'rejected',
    sectionTitle: 'Action Cancelled',
    sectionDescription: 'This improvement action was closed as cancelled.',
    sealHeading: 'Cancelled'
  };
});

const workflowSteps = computed<ApprovalWorkflowStep[]>(() => {
  const s = status.value;
  return [
    {
      id: 'open',
      title: 'Action Raised & Assigned',
      subtitle: getPerformanceEmployeeLabel(actionItem.value?.owner_employee_id ?? null),
      state: 'done'
    },
    {
      id: 'complete',
      title: 'Supplier Remediation Completed',
      subtitle: actionItem.value?.completed_at ? `Completed ${formatDisplayDate(actionItem.value.completed_at)}` : 'Awaiting supplier completion',
      state: actionItem.value?.completed_at ? 'done' : ['in_progress', 'open', 'overdue'].includes(s) ? 'active' : 'queued'
    },
    {
      id: 'verify',
      title: 'Completion Verification',
      subtitle: actionItem.value?.verified_at ? `Verified ${formatDisplayDate(actionItem.value.verified_at)}` : 'Pending procurement inspection',
      state: actionItem.value?.verified_at ? 'done' : s === 'completed' ? 'active' : s === 'escalated' ? 'error' : 'queued'
    },
    {
      id: 'effective',
      title: 'Effectiveness Confirmation',
      subtitle: actionItem.value?.effectiveness_verified_at
        ? `Confirmed ${formatDisplayDate(actionItem.value.effectiveness_verified_at)}`
        : 'Post-fix monitoring check',
      state: actionItem.value?.effectiveness_verified_at ? 'done' : 'queued'
    }
  ];
});

// Activity Log
const logFilter = ref<'all' | 'updates'>('all');
const allLogs = computed(() =>
  performanceActivityLogsStore.value.filter((a) => a.entityType === 'action' && a.entityId === actionId.value)
);
const visibleLogs = computed(() =>
  logFilter.value === 'all' ? allLogs.value : allLogs.value.filter((a) => /verified|effectiveness|updated/i.test(a.action))
);

const logFilterMenu = computed<DropdownMenuItem[]>(() => [
  { key: 'sec', sectionLabel: 'Filter Events' },
  { key: 'all', label: 'All Action Events', selected: logFilter.value === 'all', onClick: () => (logFilter.value = 'all') },
  { key: 'updates', label: 'Verification & Status', selected: logFilter.value === 'updates', onClick: () => (logFilter.value = 'updates') }
]);

const logMoreMenu = computed<DropdownMenuItem[]>(() => [
  {
    key: 'copy',
    label: 'Copy Action Code',
    icon: Copy,
    onClick: () => {
      if (actionItem.value) {
        navigator.clipboard?.writeText(actionItem.value.code);
        toast.info(`Copied ${actionItem.value.code}.`);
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
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
      <template v-if="actionItem" #badge>
        <BaseBadge :color="getImprovementStatusColor(status)" size="sm">
          {{ getImprovementStatusLabel(status) }}
        </BaseBadge>
      </template>
    </AppBreadcrumb>

    <div v-if="!actionItem" class="detail-card empty-detail-card">
      <p class="empty-title">Improvement action not found</p>
      <p class="empty-sub">The requested improvement action does not exist in the current store.</p>
    </div>

    <div v-else class="detail-layout" :class="{ 'rail-collapsed': isRailCollapsed }">
      <div class="dossier-column">
        <!-- Card 1: Compact Hero Card -->
        <div class="detail-card hero-card">
          <div class="hero-identity">
            <div class="hero-title-row">
              <h2 class="hero-title">{{ actionItem.code }} — {{ actionItem.title }}</h2>
              <BaseBadge :color="getImprovementTypeColor(actionItem.action_type_lookup_value_id)" size="sm">
                {{ getImprovementTypeLabel(actionItem.action_type_lookup_value_id) }}
              </BaseBadge>
            </div>
            <span class="hero-meta">
              {{ getPerformanceSupplierLabel(actionItem.supplier_id) }} · {{ getEntityLabel(actionItem.entity_id) }} · Owner: {{ getPerformanceEmployeeLabel(actionItem.owner_employee_id) }}
            </span>
          </div>

          <div class="hero-right">
            <div class="hero-meta-grid">
              <div class="meta-pair">
                <span class="meta-label">Target Due Date</span>
                <span class="meta-value">{{ formatDisplayDate(actionItem.target_date) }}</span>
              </div>
              <div class="meta-pair">
                <span class="meta-label">Completed On</span>
                <span class="meta-value">{{ actionItem.completed_at ? formatDisplayDate(actionItem.completed_at) : 'Pending' }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Priority #1: Finding & Required Action Card -->
        <div class="detail-card blueprint-card">
          <div class="card-heading">
            <h3 class="card-title">Finding &amp; Required Remediation</h3>
            <p class="card-subtitle">Documented non-conformance and mandatory corrective steps.</p>
          </div>
          <div class="remediation-stack">
            <div class="remediation-block">
              <span class="detail-label">Finding</span>
              <p class="detail-description">{{ stripHtml(actionItem.finding) }}</p>
            </div>
            <div class="remediation-block">
              <span class="detail-label">Required Supplier Action</span>
              <p class="detail-description">{{ stripHtml(actionItem.required_action) }}</p>
            </div>
          </div>
        </div>

        <!-- Secondary (Collapsed): Action Overview & Traceability -->
        <BaseCollapsible title="Action Overview & Traceability" :default-open="false" radius="lg">
          <div class="detail-grid-3">
            <div class="detail-field">
              <span class="detail-label">Linked Scorecard</span>
              <button
                v-if="linkedScorecard"
                type="button"
                class="detail-link-btn"
                @click="router.push(`/procurement/scorecards/${linkedScorecard.id}`)"
              >
                {{ linkedScorecard.scorecard_number }}
              </button>
              <span v-else class="detail-value">—</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Linked Supplier Claim</span>
              <span class="detail-value">{{ actionItem.supplier_claim_id || '—' }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Follow-Up Owner</span>
              <span class="detail-value">{{ getPerformanceEmployeeLabel(actionItem.owner_employee_id) }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Supplier Completed At</span>
              <span class="detail-value">{{ actionItem.completed_at ? formatDisplayDate(actionItem.completed_at) : '—' }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Procurement Verified At</span>
              <span class="detail-value">{{ actionItem.verified_at ? formatDisplayDate(actionItem.verified_at) : '—' }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Effectiveness Confirmed At</span>
              <span class="detail-value">{{ actionItem.effectiveness_verified_at ? formatDisplayDate(actionItem.effectiveness_verified_at) : '—' }}</span>
            </div>
          </div>
        </BaseCollapsible>

        <!-- Secondary (Collapsed): Verification & Effectiveness Review -->
        <BaseCollapsible title="Verification & Effectiveness Review" :default-open="false" radius="lg">
          <div class="notes-stack">
            <p class="detail-description"><strong>Verification Note:</strong> {{ stripHtml(actionItem.verification_note) || 'Pending procurement verification check.' }}</p>
            <p class="detail-description"><strong>Effectiveness Note:</strong> {{ stripHtml(actionItem.effectiveness_note) || 'Pending post-remediation effectiveness confirmation.' }}</p>
          </div>
        </BaseCollapsible>

        <!-- Canonical Activity Log -->
        <section class="activity-log-section">
          <div class="activity-header-row">
            <h3 class="activity-section-title">Activity Log</h3>
            <div class="activity-header-actions">
              <BaseDropdownMenu :items="logFilterMenu" minWidth="200px">
                <template #trigger="{ isOpen, toggle }">
                  <AppButton variant="secondary-gray" size="sm" :iconOnly="true" :active="isOpen || logFilter !== 'all'" title="Filter activity" @click.stop="toggle">
                    <Filter :size="16" />
                  </AppButton>
                </template>
              </BaseDropdownMenu>
              <BaseDropdownMenu :items="logMoreMenu" minWidth="210px">
                <template #trigger="{ isOpen, toggle }">
                  <AppButton variant="secondary-gray" size="sm" :iconOnly="true" :active="isOpen" title="Activity actions" @click.stop="toggle">
                    <MoreVertical :size="16" />
                  </AppButton>
                </template>
              </BaseDropdownMenu>
            </div>
          </div>

          <div v-if="visibleLogs.length === 0" class="activity-empty-state">No action history recorded yet.</div>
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
                    <AppButton variant="secondary-gray" size="sm" @click="router.push(entry.linkTo)">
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

      <!-- RIGHT WORKFLOW RAIL -->
      <ApprovalWorkflowRail
        v-model:collapsed="isRailCollapsed"
        v-model:resolution="resolution"
        v-model:remark="remark"
        :canDecide="canDecide"
        decisionTitle="Verification & Status Update"
        decisionDescription="Record supplier completion, verify remediation evidence, or escalate overdue actions."
        :resolutionOptions="resolutionOptions"
        resolutionPlaceholder="Select Next Stage"
        :resolutionError="decisionErrors.resolution"
        :remarkError="decisionErrors.remark"
        :statusSummary="railStatusSummary"
        stepsTitle="Remediation Lifecycle"
        stepsSubtitle="Assignment, completion, verification, and effectiveness check."
        :steps="workflowSteps"
        @submit="submitDecision"
      />
    </div>
  </div>
</template>

<style scoped>
.detail-page { display: flex; flex-direction: column; gap: 20px; }
.detail-layout { display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 24px; align-items: start; }
.detail-layout.rail-collapsed { grid-template-columns: minmax(0, 1fr) 68px; }
.dossier-column { display: flex; flex-direction: column; gap: 20px; min-width: 0; }
.detail-card { background-color: var(--alias-color-background-surface-elevated, #ffffff); border: 1px solid var(--alias-color-border-subtle, #e5e5e5); border-radius: 16px; overflow: hidden; }
.empty-detail-card { padding: 48px 24px; text-align: center; }
.empty-title { margin: 0; font-size: 16px; font-weight: 600; color: var(--alias-color-text-secondary, #404040); }
.empty-sub { margin: 6px 0 0; font-size: var(--qmt-font-size-sm, 14px); color: var(--alias-color-text-tertiary, #737373); }
.hero-card { padding: 16px 20px; display: flex; align-items: center; justify-content: space-between; gap: 20px; flex-wrap: wrap; }
.hero-identity { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.hero-title-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.hero-title { margin: 0; font-size: 16px; font-weight: 600; color: var(--alias-color-text-secondary, #404040); }
.hero-meta { font-size: var(--qmt-font-size-sm, 14px); color: var(--alias-color-text-tertiary, #737373); }
.remediation-stack { display: flex; flex-direction: column; gap: 14px; }
.remediation-block { background-color: var(--alias-color-background-primary, #fafafa); border: 1px solid var(--alias-color-border-subtle, #e5e5e5); border-radius: 10px; padding: 12px 14px; display: flex; flex-direction: column; gap: 4px; }
.notes-stack { display: flex; flex-direction: column; gap: 10px; }
.hero-right { display: flex; flex-direction: column; align-items: flex-end; gap: 12px; }
.hero-badges { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.hero-meta-grid { display: flex; align-items: center; gap: 24px; }
.meta-pair { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; }
.meta-label { font-size: 12px; color: var(--alias-color-text-tertiary, #737373); }
.meta-value { font-size: 14px; font-weight: 600; color: var(--alias-color-text-secondary, #404040); }
.blueprint-card { padding: 24px; display: flex; flex-direction: column; gap: 16px; }
.card-heading { display: flex; flex-direction: column; gap: 4px; }
.card-title { margin: 0; font-size: 16px; font-weight: 600; color: var(--alias-color-text-secondary, #404040); }
.card-subtitle { margin: 0; font-size: var(--qmt-font-size-sm, 14px); color: var(--alias-color-text-tertiary, #737373); }
.detail-grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px 24px; }
.detail-field { display: flex; flex-direction: column; gap: 4px; }
.detail-label { font-size: 12px; color: var(--alias-color-text-tertiary, #737373); }
.detail-value { font-size: 14px; font-weight: 500; color: var(--alias-color-text-secondary, #404040); }
.detail-link-btn { border: none; background: transparent; padding: 0; font-size: 14px; font-weight: 500; color: var(--alias-color-text-brand-primary, #0b529c); cursor: pointer; text-align: left; }
.detail-link-btn:hover { text-decoration: underline; }
.card-accordion-header { padding: 18px 24px; display: flex; align-items: center; justify-content: space-between; cursor: pointer; border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5); }
.card-accordion-header.is-collapsed { border-bottom: none; }
.card-accordion-title { font-size: var(--qmt-font-size-md, 16px); font-weight: 600; color: var(--alias-color-text-secondary, #404040); }
.header-chevron { color: var(--alias-color-text-tertiary, #737373); }
.card-accordion-body { padding: 20px 24px; display: flex; flex-direction: column; gap: 10px; }
.detail-description { margin: 0; font-size: 14px; line-height: 1.6; color: var(--alias-color-text-secondary, #404040); }
.activity-log-section { display: flex; flex-direction: column; gap: 18px; padding-top: 8px; }
.activity-header-row { display: flex; align-items: center; justify-content: space-between; }
.activity-section-title { margin: 0; font-size: 20px; font-weight: 600; color: var(--alias-color-text-secondary, #404040); }
.activity-header-actions { display: flex; align-items: center; gap: 8px; }
.activity-empty-state { font-size: 14px; color: var(--alias-color-text-tertiary, #737373); }
.activity-timeline { display: flex; flex-direction: column; }
.activity-row { display: flex; gap: 16px; }
.timeline-track { display: flex; flex-direction: column; align-items: center; width: 14px; flex-shrink: 0; padding-top: 8px; }
.timeline-dot { width: 5px; height: 5px; border-radius: 50%; background-color: var(--alias-color-icon-tertiary, #737373); flex-shrink: 0; }
.timeline-dot.latest { background-color: var(--alias-color-icon-secondary, #404040); }
.timeline-line { width: 1px; flex: 1; background-color: var(--alias-color-background-tertiary, #e5e5e5); margin: 8px 0; min-height: 24px; }
.activity-body { flex: 1; min-width: 0; padding-bottom: 20px; }
.activity-text { margin: 0; font-size: var(--qmt-font-size-md, 16px); line-height: 25px; color: var(--alias-color-text-tertiary, #737373); }
.activity-text strong { color: var(--alias-color-text-secondary, #404040); font-weight: 600; }
.activity-inline-actions { display: inline-flex; align-items: center; gap: 8px; margin-left: 10px; vertical-align: middle; opacity: 0; pointer-events: none; transition: opacity 0.15s ease; }
.activity-row:hover .activity-inline-actions, .activity-row:focus-within .activity-inline-actions { opacity: 1; pointer-events: auto; }
@media (max-width: 1120px) { .detail-layout { grid-template-columns: 1fr; } }
@media (max-width: 720px) { .detail-grid-3 { grid-template-columns: 1fr; } }
</style>
