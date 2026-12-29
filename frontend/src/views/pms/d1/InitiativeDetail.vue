<script setup lang="ts">
import FormToggle from '../../../components/common/forms/FormToggle.vue';
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Edit2, MoreVertical } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../../components/common/ui/AppButton.vue';
import BaseAlert from '../../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../../components/common/ui/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../../components/common/overlays/BaseDropdownMenu.vue';
import MetricCard from '../../../components/common/ui/MetricCard.vue';
import MoneyValue from '../../../components/common/ui/MoneyValue.vue';
import BaseTabs, { type BaseTabItem } from '../../../components/common/navigation/BaseTabs.vue';
import { useToast } from '../../../composables/useToast';
import { useStatusTransitionModal } from '../../../composables/useStatusTransitionModal';
import { formatDisplayDate, formatDisplayDateRange } from '../../../utils/dateFormat';
import { ratingScalePointsStore } from '../ratingScaleData';
import {
  getD1CommitteeName,
  getD1EmployeeName,
  getD1EntityName,
  getD1PositionName,
  getD1UnitName,
  humanizeCode
} from './d1Shared';
import { initiativeCriteriaStore } from './pmsFrameworkData';
import { getObjectiveLabel, getStrategicPlanName } from './strategyData';
import {
  initiativesStore,
  initiativeBudgetLinesStore,
  initiativeObjectiveLinksStore,
  initiativeMilestonesStore,
  initiativeRequirementsStore,
  initiativeResponsibilitiesStore,
  initiativeScoresStore,
  INITIATIVE_STATE_TRANSITIONS,
  getInitiativeApprovedTotal,
  getInitiativeBudgetTotal,
  getInitiativeStateColor,
  getMeasureName,
  getMilestoneStateColor,
  getResponsibilityHolderType,
  type InitiativeResponsibilityRow,
  type InitiativeState
} from './measuresData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { openStatusModal } = useStatusTransitionModal();

const initiative = computed(() =>
  initiativesStore.value.find((i) => i.id === Number(route.params.id)) || initiativesStore.value[0]
);
const isTerminal = computed(() =>
  initiative.value ? ['completed', 'cancelled', 'eliminated'].includes(initiative.value.initiative_state) : false
);

const activeTab = ref<'budget' | 'objectives' | 'milestones' | 'requirements' | 'responsibilities' | 'scores'>('budget');

const budgets = computed(() =>
  initiativeBudgetLinesStore.value.filter((b) => b.strategic_initiative_id === initiative.value?.id)
);
const objectives = computed(() =>
  initiativeObjectiveLinksStore.value.filter((o) => o.strategic_initiative_id === initiative.value?.id)
);
const milestones = computed(() =>
  initiativeMilestonesStore.value
    .filter((m) => m.strategic_initiative_id === initiative.value?.id)
    .sort((a, b) => a.order - b.order)
);
const requirements = computed(() =>
  initiativeRequirementsStore.value
    .filter((r) => r.strategic_initiative_id === initiative.value?.id)
    .sort((a, b) => a.order - b.order)
);
const responsibilities = computed(() =>
  initiativeResponsibilitiesStore.value.filter((r) => r.strategic_initiative_id === initiative.value?.id)
);
const scores = computed(() =>
  initiativeScoresStore.value.filter((s) => s.strategic_initiative_id === initiative.value?.id)
);

const tabs = computed<BaseTabItem<typeof activeTab.value>[]>(() => [
  { id: 'budget', label: 'Budget Lines', count: budgets.value.length },
  { id: 'objectives', label: 'Objectives', count: objectives.value.length },
  { id: 'milestones', label: 'Milestones', count: milestones.value.length },
  { id: 'requirements', label: 'Requirements', count: requirements.value.length },
  { id: 'responsibilities', label: 'Responsibilities', count: responsibilities.value.length },
  { id: 'scores', label: 'Ranking Scores', count: scores.value.length }
]);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Initiatives', to: '/pms/initiatives' },
  { label: initiative.value?.name || 'Initiative' }
]);

const requestedDisplay = computed(() => {
  const i = initiative.value;
  if (!i) return '—';
  const total = getInitiativeBudgetTotal(i.id);
  if (!total) return '—';
  return `${i.currency || 'ETB'} ${total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
});

function getRatingLabel(pointId: number | null): string {
  if (!pointId) return '—';
  return ratingScalePointsStore.value.find((pt) => pt.id === pointId)?.name || '—';
}

function getCriterionName(criterionId: number): string {
  return initiativeCriteriaStore.find((c) => c.id === criterionId)?.name || `Criterion #${criterionId}`;
}

function getCriterionWeight(criterionId: number): number {
  return initiativeCriteriaStore.find((c) => c.id === criterionId)?.weight_percent ?? 0;
}

function getHolderLabel(row: InitiativeResponsibilityRow): string {
  if (row.organization_unit_id !== null) return getD1UnitName(row.organization_unit_id);
  if (row.employee_id !== null) return getD1EmployeeName(row.employee_id);
  if (row.job_position_id !== null) return getD1PositionName(row.job_position_id);
  if (row.committee_id !== null) return getD1CommitteeName(row.committee_id);
  return row.party_name || '—';
}

const moreItems = computed<DropdownMenuItem[]>(() => {
  const row = initiative.value;
  if (!row) return [];
  const items: DropdownMenuItem[] = [];
  if (!isTerminal.value) {
    items.push({
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      onClick: () => router.push(`/pms/initiatives/${row.id}/edit`)
    });
  }
  items.push({ key: 'all', label: 'All Initiatives', onClick: () => router.push('/pms/initiatives') });
  return items;
});

function handleStatusClick() {
  const row = initiative.value;
  if (!row) return;
  const allowedNext = INITIATIVE_STATE_TRANSITIONS[row.initiative_state] || [];
  if (!allowedNext.length) {
    toast.info(`"${row.name}" is in a terminal state.`);
    return;
  }
  openStatusModal({
    entityType: 'Initiative',
    entityName: row.name,
    current: row.initiative_state,
    currentLabel: humanizeCode(row.initiative_state),
    currentColor: getInitiativeStateColor(row.initiative_state),
    options: [
      { value: row.initiative_state, label: humanizeCode(row.initiative_state), color: getInitiativeStateColor(row.initiative_state) },
      ...allowedNext.map((st) => ({
        value: st,
        label: humanizeCode(st),
        color: getInitiativeStateColor(st),
        requiresReason: st === 'eliminated' || st === 'cancelled' || st === 'on_hold',
        reasonLabel: 'Decision Note'
      }))
    ],
    onApply: (next, reason) => {
      row.initiative_state = next as InitiativeState;
      if (reason) row.decision_note = reason;
      toast.success(`Moved "${row.name}" to ${humanizeCode(next)}.`);
    }
  });
}
</script>

<template>
  <div v-if="initiative" class="d1-page">
    <div class="d1-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <BaseBadge clickable :color="getInitiativeStateColor(initiative.initiative_state)" size="sm" :dot="true" @click="handleStatusClick">
            {{ humanizeCode(initiative.initiative_state) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>
      <div class="d1-top-actions">
        <BaseDropdownMenu :items="moreItems" align="right" minWidth="184px">
          <template #trigger="{ toggle }">
            <AppButton variant="secondary-gray" size="md" :iconOnly="true" aria-label="More actions" @click="toggle">
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>
      </div>
    </div>

    <div class="d1-card">
      <div class="d1-hero-row">
        <div>
          <h1 class="d1-hero-title">{{ initiative.name }}</h1>
          <p class="d1-hero-sub">
            {{ initiative.code }} · {{ getD1EntityName(initiative.entity_id) }} · {{ getStrategicPlanName(initiative.strategic_plan_id) }}
            <span v-if="initiative.start_date && initiative.end_date"> · {{ formatDisplayDateRange(initiative.start_date, initiative.end_date) }}</span>
          </p>
        </div>
        <div class="d1-hero-meta">
          <BaseBadge color="indigo" size="sm">{{ humanizeCode(initiative.initiative_type) }}</BaseBadge>
          <BaseBadge v-if="initiative.cut_impact" :color="initiative.cut_impact === 'crucial' ? 'error' : initiative.cut_impact === 'can_reduce' ? 'warning' : 'blue'" size="sm">
            {{ humanizeCode(initiative.cut_impact) }}
          </BaseBadge>
        </div>
      </div>

      <BaseAlert
        v-if="objectives.length === 0"
        type="subtle"
        status="warning"
        title="No strategic objective linked"
        description="Link this initiative to at least one objective to prevent it from being flagged for elimination."
      >
        <template #title-badge>
          <BaseBadge color="warning" size="sm">Review</BaseBadge>
        </template>
      </BaseAlert>

      <div class="d1-metrics-grid">
        <MetricCard label="Priority Score" :value="initiative.priority_score !== null ? initiative.priority_score.toFixed(3) : '—'" subtext="Weighted criteria total" :show-menu="false" />
        <MetricCard label="Progress" :value="`${initiative.progress_percent}%`" subtext="Milestone rollup" :show-menu="false" />
        <MetricCard label="Requested Budget" :value="requestedDisplay" subtext="Across fiscal years" :show-menu="false" />
        <MetricCard label="Approved Budget" :value="getInitiativeApprovedTotal(initiative.id) > 0 ? `${initiative.currency || 'ETB'} ${getInitiativeApprovedTotal(initiative.id).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : 'Pending'" subtext="Authorized ceiling" :show-menu="false" />
      </div>

      <BaseTabs v-model="activeTab" :tabs="tabs" type="rounded" size="sm" :showCount="true" />
    </div>

    <div class="d1-card">
      <div v-if="activeTab === 'budget'" class="d1-table-wrap">
        <div class="table-scroll-x">
          <table class="d1-table">
            <thead>
              <tr>
                <th>Fiscal Year Start</th>
                <th>Nature</th>
                <th>Requested</th>
                <th>Approved</th>
                <th>Spent</th>
                <th>Note</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="!budgets.length"><td colspan="6" class="d1-empty-row">No budget lines recorded.</td></tr>
              <tr v-for="b in budgets" :key="b.id">
                <td class="d1-tabular">{{ b.fiscal_year_start ? formatDisplayDate(b.fiscal_year_start) : 'Whole Plan' }}</td>
                <td><BaseBadge :color="b.budget_nature === 'capital' ? 'indigo' : 'blue'" size="sm">{{ b.budget_nature ? humanizeCode(b.budget_nature) : 'Unsplit' }}</BaseBadge></td>
                <td><MoneyValue :amount="b.requested_amount" :currency="b.currency" /></td>
                <td><MoneyValue v-if="b.approved_amount !== null" :amount="b.approved_amount" :currency="b.currency" /><span v-else>—</span></td>
                <td><MoneyValue v-if="b.spent_amount !== null" :amount="b.spent_amount" :currency="b.currency" /><span v-else>—</span></td>
                <td>{{ b.note || '—' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div v-else-if="activeTab === 'objectives'" class="d1-table-wrap">
        <div class="table-scroll-x">
          <table class="d1-table">
            <thead>
              <tr>
                <th>Objective</th>
                <th>Measure</th>
                <th>Impact</th>
                <th>Budget Share</th>
                <th>Note</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="!objectives.length"><td colspan="5" class="d1-empty-row">No objectives linked.</td></tr>
              <tr v-for="o in objectives" :key="o.id">
                <td><span class="d1-cell-primary">{{ getObjectiveLabel(o.strategic_objective_id) }}</span></td>
                <td>{{ o.measure_id ? getMeasureName(o.measure_id) : '—' }}</td>
                <td><BaseBadge color="indigo" size="sm">{{ getRatingLabel(o.impact_rating_scale_point_id) }}</BaseBadge></td>
                <td class="d1-tabular">{{ o.budget_share_percent !== null ? `${o.budget_share_percent}%` : '—' }}</td>
                <td>{{ o.impact_note || '—' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div v-else-if="activeTab === 'milestones'" class="d1-table-wrap">
        <div class="table-scroll-x">
          <table class="d1-table">
            <thead>
              <tr>
                <th>Milestone</th>
                <th>Weight</th>
                <th>Due Date</th>
                <th>Responsible</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="!milestones.length"><td colspan="5" class="d1-empty-row">No milestones recorded.</td></tr>
              <tr v-for="m in milestones" :key="m.id">
                <td>
                  <div class="d1-cell-stack">
                    <span class="d1-cell-primary">{{ m.name }}</span>
                    <span v-if="m.deliverable" class="d1-cell-sub">{{ m.deliverable }}</span>
                  </div>
                </td>
                <td class="d1-tabular">{{ m.weight_percent !== null ? `${m.weight_percent}%` : '—' }}</td>
                <td class="d1-tabular">{{ m.due_date ? formatDisplayDate(m.due_date) : '—' }}</td>
                <td>{{ getD1EmployeeName(m.responsible_employee_id) }}</td>
                <td><BaseBadge :color="getMilestoneStateColor(m.milestone_state)" size="sm" :dot="true">{{ humanizeCode(m.milestone_state) }}</BaseBadge></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div v-else-if="activeTab === 'requirements'" class="d1-table-wrap">
        <div class="table-scroll-x">
          <table class="d1-table">
            <thead>
              <tr>
                <th>Requirement</th>
                <th>Type</th>
                <th>Needed By</th>
                <th>Amount / Person</th>
                <th>Secured</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="!requirements.length"><td colspan="5" class="d1-empty-row">No resource requirements recorded.</td></tr>
              <tr v-for="rq in requirements" :key="rq.id">
                <td>
                  <div class="d1-cell-stack">
                    <span class="d1-cell-primary">{{ rq.name }}</span>
                    <span v-if="rq.description" class="d1-cell-sub">{{ rq.description }}</span>
                  </div>
                </td>
                <td><BaseBadge color="blue" size="sm">{{ humanizeCode(rq.requirement_type) }}</BaseBadge></td>
                <td class="d1-tabular">{{ rq.needed_by ? formatDisplayDate(rq.needed_by) : '—' }}</td>
                <td>
                  <MoneyValue v-if="rq.amount !== null" :amount="rq.amount" :currency="rq.currency || 'ETB'" />
                  <span v-else-if="rq.employee_id">{{ getD1EmployeeName(rq.employee_id) }}{{ rq.allocation_percent ? ` (${rq.allocation_percent}%)` : '' }}</span>
                  <span v-else>—</span>
                </td>
                <td><BaseBadge :color="rq.is_secured ? 'success' : 'warning'" size="sm">{{ rq.is_secured ? 'Secured' : 'Pending' }}</BaseBadge></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div v-else-if="activeTab === 'responsibilities'" class="d1-table-wrap">
        <div class="table-scroll-x">
          <table class="d1-table">
            <thead>
              <tr>
                <th>Role</th>
                <th>Holder</th>
                <th>Holder Type</th>
                <th>Primary</th>
                <th>Effective</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="!responsibilities.length"><td colspan="6" class="d1-empty-row">No responsibilities assigned.</td></tr>
              <tr v-for="rs in responsibilities" :key="rs.id">
                <td><BaseBadge color="indigo" size="sm">{{ humanizeCode(rs.role) }}</BaseBadge></td>
                <td><span class="d1-cell-primary">{{ getHolderLabel(rs) }}</span></td>
                <td>{{ humanizeCode(getResponsibilityHolderType(rs)) }}</td>
                <td><FormToggle :model-value="Boolean(rs.is_primary)" size="sm" disabled :label="rs.is_primary ? 'Yes' : 'No'" /></td>
                <td class="d1-tabular">{{ formatDisplayDate(rs.effective_from) }}{{ rs.effective_to ? ` – ${formatDisplayDate(rs.effective_to)}` : '' }}</td>
                <td><BaseBadge :color="rs.assignment_state === 'approved' ? 'success' : rs.assignment_state === 'rejected' ? 'error' : 'warning'" size="sm">{{ humanizeCode(rs.assignment_state) }}</BaseBadge></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div v-else class="d1-table-wrap">
        <div class="table-scroll-x">
          <table class="d1-table">
            <thead>
              <tr>
                <th>Criterion</th>
                <th>Weight</th>
                <th>Points</th>
                <th>Weighted Score</th>
                <th>Note</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="!scores.length"><td colspan="5" class="d1-empty-row">No ranking scores recorded yet.</td></tr>
              <tr v-for="s in scores" :key="s.id">
                <td><span class="d1-cell-primary">{{ getCriterionName(s.initiative_criterion_id) }}</span></td>
                <td class="d1-tabular">{{ getCriterionWeight(s.initiative_criterion_id) }}%</td>
                <td class="d1-tabular">{{ s.points.toFixed(2) }}</td>
                <td class="d1-tabular">{{ s.weighted_score.toFixed(3) }}</td>
                <td>{{ s.note || '—' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <BaseCollapsible v-if="initiative.scope" title="Scope" chevronPosition="inline" :default-open="false" radius="lg">
      <p class="d1-hero-sub" style="margin: 0">{{ initiative.scope }}</p>
    </BaseCollapsible>
    <BaseCollapsible v-if="initiative.rationale" title="Rationale" chevronPosition="inline" :default-open="false" radius="lg">
      <p class="d1-hero-sub" style="margin: 0">{{ initiative.rationale }}</p>
    </BaseCollapsible>
    <BaseCollapsible v-if="initiative.deliverables" title="Deliverables" chevronPosition="inline" :default-open="false" radius="lg">
      <p class="d1-hero-sub" style="margin: 0">{{ initiative.deliverables }}</p>
    </BaseCollapsible>
    <BaseCollapsible v-if="initiative.dependencies || initiative.risks" title="Dependencies & Risks" chevronPosition="inline" :default-open="false" radius="lg">
      <div class="d1-kv-grid">
        <div class="d1-kv-item d1-span-full"><span class="d1-kv-label">Dependencies</span><span class="d1-kv-value">{{ initiative.dependencies || '—' }}</span></div>
        <div class="d1-kv-item d1-span-full"><span class="d1-kv-label">Risks</span><span class="d1-kv-value">{{ initiative.risks || '—' }}</span></div>
      </div>
    </BaseCollapsible>
    <BaseCollapsible v-if="initiative.decision_note" title="Decision Note" chevronPosition="inline" :default-open="false" radius="lg">
      <p class="d1-hero-sub" style="margin: 0">{{ initiative.decision_note }}</p>
    </BaseCollapsible>
  </div>
</template>

<style scoped src="./d1Styles.css"></style>
