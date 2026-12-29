<script setup lang="ts">
import FormToggle from '../../../components/common/forms/FormToggle.vue';
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { CopyPlus, Edit2, MoreVertical } from 'lucide-vue-next';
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
  getD1UnitName,
  humanizeCode
} from './d1Shared';
import { frameworksStore, getDirectiveName, getFrameworkName, getPerspectiveName } from './pmsFrameworkData';
import {
  strategicPlansStore,
  planPerspectivesStore,
  strategicThemesStore,
  planAssessmentsStore,
  assessmentItemLinksStore,
  planStatementsStore,
  stakeholderSegmentsStore,
  stakeholderValuePropositionsStore,
  stakeholderSegmentRatingsStore,
  PLAN_STATE_TRANSITIONS,
  getPlanStateColor,
  getAssessmentTypeColor,
  getStatementTypeColor,
  getAssessmentTitle,
  getStrategicPlanName,
  getStrategicThemeName,
  getStakeholderSegmentName,
  cloneStrategicPlanRevision,
  type StrategicPlanState
} from './strategyData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { openStatusModal } = useStatusTransitionModal();

const plan = computed(() =>
  strategicPlansStore.value.find((p) => p.id === Number(route.params.id)) || strategicPlansStore.value[0]
);

const framework = computed(() =>
  frameworksStore.find((f) => f.id === plan.value?.performance_framework_id) || null
);

const isImmutable = computed(() => Boolean(plan.value?.locked_at) || plan.value?.plan_state === 'closed');

const activeTab = ref<'perspectives' | 'themes' | 'assessment' | 'statements' | 'stakeholders'>('perspectives');

const perspectives = computed(() =>
  planPerspectivesStore.value
    .filter((r) => r.strategic_plan_id === plan.value?.id)
    .sort((a, b) => a.order - b.order)
);
const perspectiveWeightSum = computed(() =>
  perspectives.value.reduce((sum, p) => sum + Number(p.weight_percent || 0), 0)
);
const weightTarget = computed(() => framework.value?.weight_total ?? 100);

const themes = computed(() =>
  strategicThemesStore.value
    .filter((r) => r.strategic_plan_id === plan.value?.id)
    .sort((a, b) => a.order - b.order)
);

const assessments = computed(() =>
  planAssessmentsStore.value
    .filter((r) => r.strategic_plan_id === plan.value?.id)
    .sort((a, b) => a.order - b.order)
);
const assessmentIds = computed(() => new Set(assessments.value.map((a) => a.id)));
const assessmentLinks = computed(() =>
  assessmentItemLinksStore.value.filter((l) => assessmentIds.value.has(l.strategic_plan_assessment_id))
);

const statements = computed(() =>
  planStatementsStore.value
    .filter((r) => r.strategic_plan_id === plan.value?.id)
    .sort((a, b) => a.order - b.order)
);

const segments = computed(() =>
  stakeholderSegmentsStore.value
    .filter((r) => r.strategic_plan_id === plan.value?.id)
    .sort((a, b) => a.order - b.order)
);
const segmentIds = computed(() => new Set(segments.value.map((s) => s.id)));
const propositions = computed(() =>
  stakeholderValuePropositionsStore.value
    .filter((vp) => segmentIds.value.has(vp.stakeholder_segment_id))
    .sort((a, b) => a.order - b.order)
);
const ratings = computed(() =>
  stakeholderSegmentRatingsStore.value.filter((rt) => segmentIds.value.has(rt.stakeholder_segment_id))
);

const tabs = computed<BaseTabItem<typeof activeTab.value>[]>(() => [
  { id: 'perspectives', label: 'Perspectives', count: perspectives.value.length },
  { id: 'themes', label: 'Themes', count: themes.value.length },
  { id: 'assessment', label: 'Assessment', count: assessments.value.length },
  { id: 'statements', label: 'Statements', count: statements.value.length },
  { id: 'stakeholders', label: 'Stakeholders', count: segments.value.length }
]);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Strategic Plans', to: '/pms/strategic-plans' },
  { label: plan.value?.name || 'Plan' }
]);

const budgetDisplay = computed(() => {
  const p = plan.value;
  if (!p || p.initiative_budget_ceiling === null) return '—';
  const cur = p.initiative_budget_currency || 'ETB';
  return `${cur} ${p.initiative_budget_ceiling.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
});

function getRatingLabel(pointId: number): string {
  return ratingScalePointsStore.value.find((pt) => pt.id === pointId)?.name || `Point #${pointId}`;
}

function getRatingColor(pointId: number): 'success' | 'warning' | 'blue' {
  const name = getRatingLabel(pointId).toLowerCase();
  if (name === 'high') return 'success';
  if (name === 'medium') return 'warning';
  return 'blue';
}

function createRevision() {
  const row = plan.value;
  if (!row) return;
  const newId = cloneStrategicPlanRevision(row);
  toast.success(`Created revision draft from "${row.name}".`);
  router.push(`/pms/strategic-plans/${newId}/edit`);
}

const moreItems = computed<DropdownMenuItem[]>(() => {
  const row = plan.value;
  if (!row) return [];
  const items: DropdownMenuItem[] = [];
  if (!isImmutable.value) {
    items.push({
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      onClick: () => router.push(`/pms/strategic-plans/${row.id}/edit`)
    });
  }
  items.push({ key: 'all', label: 'All Strategic Plans', onClick: () => router.push('/pms/strategic-plans') });
  items.push({ key: 'revise', label: 'Create Revision', icon: CopyPlus, onClick: createRevision });
  return items;
});

function handleStatusClick() {
  const row = plan.value;
  if (!row) return;
  const allowedNext = PLAN_STATE_TRANSITIONS[row.plan_state] || [];
  if (!allowedNext.length) {
    toast.info(`"${row.name}" is Closed and cannot transition further.`);
    return;
  }
  openStatusModal({
    entityType: 'Strategic Plan',
    entityName: row.name,
    current: row.plan_state,
    currentLabel: humanizeCode(row.plan_state),
    currentColor: getPlanStateColor(row.plan_state),
    options: [
      { value: row.plan_state, label: humanizeCode(row.plan_state), color: getPlanStateColor(row.plan_state) },
      ...allowedNext.map((st) => ({
        value: st,
        label: humanizeCode(st),
        color: getPlanStateColor(st),
        requiresReason: st === 'revised' || st === 'closed',
        reasonLabel: st === 'revised' ? 'Revision Reason' : 'Closing Note'
      }))
    ],
    onApply: (nextStatus, reason) => {
      const next = nextStatus as StrategicPlanState;
      const today = new Date().toISOString().slice(0, 10);
      row.plan_state = next;
      if (next === 'approved') row.approved_at = today;
      if (next === 'active' && !row.locked_at) {
        row.locked_at = today;
        row.locked_by_employee_id = 201;
      }
      if (next === 'revised' && reason) {
        row.revision_reason = reason;
        row.revision_initiated_by_employee_id = 201;
      }
      if (next === 'closed') row.state = 'inactive';
      toast.success(`Moved "${row.name}" to ${humanizeCode(next)}.`);
    }
  });
}
</script>

<template>
  <div v-if="plan" class="d1-page">
    <div class="d1-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <BaseBadge
            clickable
            :color="getPlanStateColor(plan.plan_state)"
            size="sm"
            :dot="true"
            title="Click to transition plan status"
            @click="handleStatusClick"
          >
            {{ humanizeCode(plan.plan_state) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>
      <div class="d1-top-actions">
        <BaseDropdownMenu :items="moreItems" align="right" minWidth="196px">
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
          <h1 class="d1-hero-title">{{ plan.name }}</h1>
          <p class="d1-hero-sub">
            {{ plan.code }} · {{ getD1EntityName(plan.entity_id) }} · {{ getFrameworkName(plan.performance_framework_id) }} · {{ formatDisplayDateRange(plan.period_start, plan.period_end) }}
          </p>
        </div>
        <div class="d1-hero-meta">
          <span class="d1-kv-label">Owner:</span>
          <span class="d1-kv-value">{{ getD1EmployeeName(plan.owner_employee_id) }}</span>
        </div>
      </div>

      <BaseAlert
        v-if="isImmutable"
        type="subtle"
        status="info"
        :title="plan.plan_state === 'closed' ? 'Plan Closed' : 'Plan Locked'"
        :description="plan.locked_at ? `Locked on ${formatDisplayDate(plan.locked_at)}. Only a formal revision can supersede this plan.` : 'Completed strategic plan preserved for audit and baseline comparison.'"
      >
        <template #title-badge>
          <BaseBadge color="blue" size="sm">{{ plan.plan_state === 'closed' ? 'Closed' : 'Locked' }}</BaseBadge>
        </template>
      </BaseAlert>

      <div class="d1-metrics-grid">
        <MetricCard label="Value Discipline" :value="plan.value_discipline ? humanizeCode(plan.value_discipline) : '—'" subtext="Competitive positioning" :show-menu="false" />
        <MetricCard label="Budget Ceiling" :value="budgetDisplay" subtext="Discretionary initiative pool" :show-menu="false" />
        <MetricCard label="Max Initiatives" :value="plan.max_active_initiatives ?? '—'" subtext="Concurrent portfolio cap" :show-menu="false" />
        <MetricCard label="First Results Due" :value="plan.first_results_due ? formatDisplayDate(plan.first_results_due) : '—'" subtext="Initial outcome milestone" :show-menu="false" />
      </div>

      <BaseTabs v-model="activeTab" :tabs="tabs" type="rounded" size="sm" :showCount="true" />
    </div>

    <!-- Alert banner placed ON TOP of the table card, never inside -->
    <BaseAlert
      v-if="activeTab === 'perspectives' && perspectives.length && (!framework || (framework.uses_perspectives && framework.uses_weights)) && perspectiveWeightSum !== weightTarget"
      type="subtle"
      status="warning"
      :title="`Weight Balance (${perspectiveWeightSum}% / ${weightTarget}%)`"
      description="Selected perspectives do not yet reconcile to the framework weight total."
    >
      <template #title-badge>
        <BaseBadge color="warning" size="sm">Gap {{ (weightTarget - perspectiveWeightSum).toFixed(0) }}%</BaseBadge>
      </template>
    </BaseAlert>

    <div class="d1-card">
      <!-- PERSPECTIVES -->
      <div v-if="activeTab === 'perspectives'" class="d1-table-wrap">
        <div class="table-scroll-x">
          <table class="d1-table">
            <thead>
              <tr>
                <th>Perspective</th>
                <th>Weight</th>
                <th>Display Order</th>
                <th>State</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="!perspectives.length"><td colspan="4" class="d1-empty-row">No perspectives configured for this plan.</td></tr>
              <tr v-for="p in perspectives" :key="p.id">
                <td><span class="d1-cell-primary">{{ getPerspectiveName(p.perspective_id) }}</span></td>
                <td class="d1-tabular">{{ p.weight_percent !== null ? `${p.weight_percent}%` : '—' }}</td>
                <td class="d1-tabular">{{ p.order }}</td>
                <td><BaseBadge :color="p.state === 'active' ? 'success' : 'gray'" size="sm">{{ p.state === 'active' ? 'Active' : 'Inactive' }}</BaseBadge></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- THEMES -->
      <div v-else-if="activeTab === 'themes'" class="d1-table-wrap">
        <div class="table-scroll-x">
          <table class="d1-table">
            <thead>
              <tr>
                <th>Theme</th>
                <th>Category</th>
                <th>Owner</th>
                <th>Strategic Result</th>
                <th>Order</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="!themes.length"><td colspan="5" class="d1-empty-row">No strategic themes defined.</td></tr>
              <tr v-for="t in themes" :key="t.id">
                <td>
                  <div class="d1-cell-stack">
                    <span class="d1-cell-primary">{{ t.name }}</span>
                    <span class="d1-cell-sub">{{ t.code }}</span>
                  </div>
                </td>
                <td>
                  <BaseBadge v-if="t.category" color="indigo" size="sm">{{ humanizeCode(t.category) }}</BaseBadge>
                  <span v-else>—</span>
                </td>
                <td>{{ getD1EmployeeName(t.owner_employee_id) }}</td>
                <td>{{ t.strategic_result || t.description || '—' }}</td>
                <td class="d1-tabular">{{ t.order }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- ASSESSMENT -->
      <template v-else-if="activeTab === 'assessment'">
        <div class="d1-table-wrap">
          <div class="table-scroll-x">
            <table class="d1-table">
              <thead>
                <tr>
                  <th>Finding</th>
                  <th>Method</th>
                  <th>Item Type</th>
                  <th>Impact</th>
                  <th>Theme / Directive</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="!assessments.length"><td colspan="5" class="d1-empty-row">No assessment findings recorded.</td></tr>
                <tr v-for="a in assessments" :key="a.id">
                  <td>
                    <div class="d1-cell-stack">
                      <span class="d1-cell-primary">{{ a.title }}</span>
                      <span v-if="a.evidence" class="d1-cell-sub">{{ a.evidence }}</span>
                    </div>
                  </td>
                  <td>{{ humanizeCode(a.method) }}</td>
                  <td><BaseBadge :color="getAssessmentTypeColor(a.item_type)" size="sm">{{ humanizeCode(a.item_type) }}</BaseBadge></td>
                  <td>
                    <BaseBadge v-if="a.impact" :color="a.impact === 'high' ? 'error' : a.impact === 'medium' ? 'warning' : 'blue'" size="sm">
                      {{ humanizeCode(a.impact) }}
                    </BaseBadge>
                    <span v-else>—</span>
                  </td>
                  <td>{{ a.performance_directive_id ? getDirectiveName(a.performance_directive_id) : getStrategicThemeName(a.strategic_theme_id) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div v-if="assessmentLinks.length" class="d1-subcard">
          <span class="d1-kv-label">Composite Finding Lineage</span>
          <div class="d1-table-wrap">
            <div class="table-scroll-x">
              <table class="d1-table">
                <thead>
                  <tr>
                    <th>Composite Finding</th>
                    <th>Source Finding</th>
                    <th>Note</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="lnk in assessmentLinks" :key="lnk.id">
                    <td>{{ getAssessmentTitle(lnk.strategic_plan_assessment_id) }}</td>
                    <td>{{ getAssessmentTitle(lnk.source_assessment_id) }}</td>
                    <td>{{ lnk.note || '—' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </template>

      <!-- STATEMENTS -->
      <div v-else-if="activeTab === 'statements'" class="d1-table-wrap">
        <div class="table-scroll-x">
          <table class="d1-table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Statement</th>
                <th>Horizon</th>
                <th>Order</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="!statements.length"><td colspan="4" class="d1-empty-row">No guiding statements recorded.</td></tr>
              <tr v-for="s in statements" :key="s.id">
                <td><BaseBadge :color="getStatementTypeColor(s.statement_type)" size="sm">{{ humanizeCode(s.statement_type) }}</BaseBadge></td>
                <td>
                  <div class="d1-cell-stack">
                    <span v-if="s.title" class="d1-cell-primary">{{ s.title }}</span>
                    <span :class="s.title ? 'd1-cell-sub' : 'd1-cell-primary'">{{ s.body }}</span>
                  </div>
                </td>
                <td class="d1-tabular">{{ s.horizon_date ? formatDisplayDate(s.horizon_date) : '—' }}</td>
                <td class="d1-tabular">{{ s.order }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- STAKEHOLDERS -->
      <template v-else>
        <div class="d1-table-wrap">
          <div class="table-scroll-x">
            <table class="d1-table">
              <thead>
                <tr>
                  <th>Segment</th>
                  <th>Type</th>
                  <th>Customer</th>
                  <th>Owner</th>
                  <th>Size Estimate</th>
                  <th>Influence Rank</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="!segments.length"><td colspan="6" class="d1-empty-row">No stakeholder segments recorded.</td></tr>
                <tr v-for="seg in segments" :key="seg.id">
                  <td>
                    <div class="d1-cell-stack">
                      <span class="d1-cell-primary">{{ seg.name }}</span>
                      <span class="d1-cell-sub">{{ seg.code }}</span>
                    </div>
                  </td>
                  <td><BaseBadge color="indigo" size="sm">{{ humanizeCode(seg.segment_type) }}</BaseBadge></td>
                  <td><FormToggle :model-value="Boolean(seg.is_customer)" size="sm" disabled :label="seg.is_customer ? 'Yes' : 'No'" /></td>
                  <td>{{ getD1EmployeeName(seg.owner_employee_id) }}</td>
                  <td class="d1-tabular">{{ seg.size_estimate !== null ? seg.size_estimate.toLocaleString('en-US') : '—' }}</td>
                  <td class="d1-tabular">{{ seg.influence_rank ?? '—' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div v-if="propositions.length" class="d1-subcard">
          <span class="d1-kv-label">Value Propositions</span>
          <div class="d1-table-wrap">
            <div class="table-scroll-x">
              <table class="d1-table">
                <thead>
                  <tr>
                    <th>Segment</th>
                    <th>Type</th>
                    <th>Statement</th>
                    <th>Service Standard</th>
                    <th>Charter</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="vp in propositions" :key="vp.id">
                    <td>{{ getStakeholderSegmentName(vp.stakeholder_segment_id) }}</td>
                    <td><BaseBadge color="blue" size="sm">{{ humanizeCode(vp.proposition_type) }}</BaseBadge></td>
                    <td>{{ vp.statement }}</td>
                    <td>{{ vp.service_standard || '—' }}</td>
                    <td>
                      <BaseBadge :color="vp.is_published ? 'success' : 'gray'" size="sm">
                        {{ vp.is_published ? 'Published' : 'Internal' }}
                      </BaseBadge>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div v-if="ratings.length" class="d1-subcard">
          <span class="d1-kv-label">Segment Attribute Ratings</span>
          <div class="d1-table-wrap">
            <div class="table-scroll-x">
              <table class="d1-table">
                <thead>
                  <tr>
                    <th>Segment</th>
                    <th>Attribute</th>
                    <th>Rating</th>
                    <th>Note</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="rt in ratings" :key="rt.id">
                    <td>{{ getStakeholderSegmentName(rt.stakeholder_segment_id) }}</td>
                    <td>{{ humanizeCode(rt.attribute) }}</td>
                    <td><BaseBadge :color="getRatingColor(rt.rating_scale_point_id)" size="sm">{{ getRatingLabel(rt.rating_scale_point_id) }}</BaseBadge></td>
                    <td>{{ rt.note || '—' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </template>
    </div>

    <BaseCollapsible title="Governance & Lineage" chevronPosition="inline" :default-open="false" radius="lg">
      <div class="d1-kv-grid">
        <div class="d1-kv-item"><span class="d1-kv-label">Executive Sponsor</span><span class="d1-kv-value">{{ getD1EmployeeName(plan.sponsor_employee_id) }}</span></div>
        <div class="d1-kv-item"><span class="d1-kv-label">Plan Owner</span><span class="d1-kv-value">{{ getD1EmployeeName(plan.owner_employee_id) }}</span></div>
        <div class="d1-kv-item"><span class="d1-kv-label">Planning Unit</span><span class="d1-kv-value">{{ getD1UnitName(plan.organization_unit_id) }}</span></div>
        <div class="d1-kv-item"><span class="d1-kv-label">Drafting Committee</span><span class="d1-kv-value">{{ getD1CommitteeName(plan.preparation_committee_id) }}</span></div>
        <div class="d1-kv-item"><span class="d1-kv-label">Approving Committee</span><span class="d1-kv-value">{{ getD1CommitteeName(plan.committee_id) }}</span></div>
        <div class="d1-kv-item"><span class="d1-kv-label">Cascading Committee</span><span class="d1-kv-value">{{ getD1CommitteeName(plan.cascading_committee_id) }}</span></div>
        <div class="d1-kv-item"><span class="d1-kv-label">Parent Plan</span><span class="d1-kv-value">{{ getStrategicPlanName(plan.parent_id) }}</span></div>
        <div class="d1-kv-item"><span class="d1-kv-label">Revised From</span><span class="d1-kv-value">{{ getStrategicPlanName(plan.revised_from_id) }}</span></div>
        <div class="d1-kv-item"><span class="d1-kv-label">Approved At</span><span class="d1-kv-value d1-tabular">{{ plan.approved_at ? formatDisplayDate(plan.approved_at) : '—' }}</span></div>
        <div class="d1-kv-item"><span class="d1-kv-label">Locked By</span><span class="d1-kv-value">{{ getD1EmployeeName(plan.locked_by_employee_id) }}</span></div>
        <div class="d1-kv-item"><span class="d1-kv-label">Budget Ceiling</span><span class="d1-kv-value"><MoneyValue v-if="plan.initiative_budget_ceiling !== null" :amount="plan.initiative_budget_ceiling" :currency="plan.initiative_budget_currency || 'ETB'" /><span v-else>—</span></span></div>
        <div class="d1-kv-item"><span class="d1-kv-label">State</span><BaseBadge :color="plan.state === 'active' ? 'success' : 'gray'" size="sm">{{ plan.state === 'active' ? 'Active' : 'Inactive' }}</BaseBadge></div>
      </div>
    </BaseCollapsible>

    <BaseCollapsible v-if="plan.description" title="Description" chevronPosition="inline" :default-open="false" radius="lg">
      <p class="d1-hero-sub" style="margin: 0" v-text="plan.description" />
    </BaseCollapsible>

    <BaseCollapsible v-if="plan.revision_reason" title="Revision Reason" chevronPosition="inline" :default-open="false" radius="lg">
      <p class="d1-hero-sub" style="margin: 0" v-text="plan.revision_reason" />
    </BaseCollapsible>
  </div>
</template>

<style scoped src="./d1Styles.css"></style>
