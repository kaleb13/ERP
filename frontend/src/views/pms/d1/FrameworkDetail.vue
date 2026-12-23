<script setup lang="ts">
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
import BaseTabs, { type BaseTabItem } from '../../../components/common/navigation/BaseTabs.vue';
import { useToast } from '../../../composables/useToast';
import { useStatusTransitionModal } from '../../../composables/useStatusTransitionModal';
import { formatDisplayDate } from '../../../utils/dateFormat';
import { getD1EmployeeName, getD1EntityName, humanizeCode } from './d1Shared';
import {
  frameworksStore,
  perspectivesStore,
  scorecardLevelsStore,
  objectiveLevelsStore,
  getDirectiveName,
  getFrameworkName,
  getFrameworkPubColor,
  type FrameworkPubState
} from './frameworksData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { openStatusModal } = useStatusTransitionModal();

const PUB_STATE_TRANSITIONS: Record<FrameworkPubState, FrameworkPubState[]> = {
  draft: ['pending_approval', 'published'],
  pending_approval: ['published', 'draft'],
  published: ['superseded'],
  superseded: []
};

const framework = computed(() =>
  frameworksStore.value.find((f) => f.id === Number(route.params.id)) || frameworksStore.value[0]
);

const activeTab = ref<'perspectives' | 'scorecard_levels' | 'objective_levels' | 'policy'>('perspectives');

const perspectives = computed(() =>
  perspectivesStore.value
    .filter((p) => p.performance_framework_id === framework.value?.id)
    .sort((a, b) => a.order - b.order)
);
const scorecardLevels = computed(() =>
  scorecardLevelsStore.value
    .filter((l) => l.performance_framework_id === framework.value?.id)
    .sort((a, b) => a.order - b.order)
);
const objectiveLevels = computed(() =>
  objectiveLevelsStore.value
    .filter((l) => l.performance_framework_id === framework.value?.id)
    .sort((a, b) => a.depth - b.depth)
);

const tabs = computed<BaseTabItem<typeof activeTab.value>[]>(() => [
  { id: 'perspectives', label: 'Perspectives', count: perspectives.value.length },
  { id: 'scorecard_levels', label: 'Scorecard Levels', count: scorecardLevels.value.length },
  { id: 'objective_levels', label: 'Objective Levels', count: objectiveLevels.value.length },
  { id: 'policy', label: 'Policy & Flags' }
]);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Frameworks', to: '/pms/frameworks' },
  { label: framework.value?.name || 'Framework' }
]);

const moreItems = computed<DropdownMenuItem[]>(() => {
  const row = framework.value;
  if (!row) return [];
  const items: DropdownMenuItem[] = [];
  if (!row.locked_at) {
    items.push({
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      onClick: () => router.push(`/pms/frameworks/${row.id}/edit`)
    });
  } else {
    items.push({
      key: 'clone',
      label: 'Clone Version',
      icon: CopyPlus,
      onClick: () => router.push('/pms/frameworks')
    });
  }
  items.push({ key: 'frameworks', label: 'All Frameworks', onClick: () => router.push('/pms/frameworks') });
  return items;
});

function handleStatusClick() {
  const row = framework.value;
  if (!row) return;
  const allowedNext = PUB_STATE_TRANSITIONS[row.publication_state] || [];
  if (!allowedNext.length) {
    toast.info(`"${row.name}" is already Superseded and cannot transition further.`);
    return;
  }
  openStatusModal({
    entityType: 'Framework',
    entityName: `${row.name} (v${row.version})`,
    current: row.publication_state,
    currentLabel: humanizeCode(row.publication_state),
    currentColor: getFrameworkPubColor(row.publication_state),
    options: [
      {
        value: row.publication_state,
        label: humanizeCode(row.publication_state),
        color: getFrameworkPubColor(row.publication_state)
      },
      ...allowedNext.map((st) => ({
        value: st,
        label: humanizeCode(st),
        color: getFrameworkPubColor(st),
        requiresReason: st === 'superseded',
        reasonLabel: 'Reason'
      }))
    ],
    onApply: (nextStatus, reason) => {
      const next = nextStatus as FrameworkPubState;
      row.publication_state = next;
      if (next === 'published') {
        row.published_at = new Date().toISOString().slice(0, 10);
        row.published_by_employee_id = 201;
      }
      if (reason) row.change_reason = reason;
      toast.success(`Moved "${row.name}" to ${humanizeCode(next)}.`);
    }
  });
}

function getLevelName(parentId: number | null): string {
  if (!parentId) return '—';
  return scorecardLevels.value.find((l) => l.id === parentId)?.name || '—';
}

const flagList = computed(() => {
  const f = framework.value;
  if (!f) return [];
  return [
    { label: 'Perspectives', enabled: f.uses_perspectives },
    { label: 'Weights', enabled: f.uses_weights },
    { label: 'Team Review', enabled: f.uses_team_review },
    { label: 'Stakeholder Rating', enabled: f.uses_stakeholder_evaluation },
    { label: 'Incentives', enabled: f.uses_incentive },
    { label: 'Measure Dimensions', enabled: f.uses_measure_dimensions },
    { label: 'Measure Standards', enabled: f.uses_measure_standards },
    { label: 'Forbid Self-Approval', enabled: f.forbid_self_approval },
    { label: 'Capacity Check', enabled: f.uses_capacity_check },
    { label: 'Report Accept Note', enabled: f.report_accept_note_required }
  ];
});
</script>

<template>
  <div v-if="framework" class="d1-page">
    <div class="d1-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <BaseBadge
            clickable
            :color="getFrameworkPubColor(framework.publication_state)"
            size="sm"
            :dot="true"
            title="Click to transition framework status"
            @click="handleStatusClick"
          >
            {{ humanizeCode(framework.publication_state) }}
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
          <h1 class="d1-hero-title">{{ framework.name }}</h1>
          <p class="d1-hero-sub">
            {{ framework.code }} · Version {{ framework.version }} · {{ getD1EntityName(framework.entity_id) }}
          </p>
        </div>
        <div class="d1-hero-meta">
          <span class="d1-kv-label">Directive:</span>
          <span class="d1-kv-value">{{ getDirectiveName(framework.performance_directive_id) }}</span>
        </div>
      </div>

      <BaseAlert
        v-if="framework.locked_at"
        type="subtle"
        status="info"
        title="Version Locked"
        :description="`Locked on ${formatDisplayDate(framework.locked_at)} after its first period left draft. Clone a new version to change next year's rules.`"
      >
        <template #title-badge>
          <BaseBadge color="blue" size="sm">Locked</BaseBadge>
        </template>
      </BaseAlert>

      <div class="d1-metrics-grid">
        <MetricCard label="Type" :value="humanizeCode(framework.framework_type)" subtext="Rulebook engine" :show-menu="false" />
        <MetricCard label="Evaluation" :value="humanizeCode(framework.evaluation_period_type)" subtext="Cycle rhythm" :show-menu="false" />
        <MetricCard label="Distribution" :value="humanizeCode(framework.distribution_policy)" subtext="Guide curve policy" :show-menu="false" />
        <MetricCard label="Weight Mode" :value="humanizeCode(framework.weight_mode)" subtext="Reconciliation rule" :show-menu="false" />
      </div>

      <BaseTabs v-model="activeTab" :tabs="tabs" type="rounded" size="sm" :showCount="true" />
    </div>

    <div class="d1-card">
      <div v-if="activeTab === 'perspectives'" class="d1-table-wrap">
        <table class="d1-table">
          <thead>
            <tr>
              <th>Perspective</th>
              <th>Role</th>
              <th>Weight Range</th>
              <th>Default (%)</th>
              <th>Question</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!perspectives.length"><td colspan="5" class="d1-empty-row">No perspectives configured.</td></tr>
            <tr v-for="p in perspectives" :key="p.id">
              <td>
                <div class="d1-cell-stack">
                  <span class="d1-cell-primary">{{ p.name }}</span>
                  <span class="d1-cell-sub">{{ p.code }} · Order {{ p.order }}</span>
                </div>
              </td>
              <td><BaseBadge color="indigo" size="sm">{{ humanizeCode(p.role) }}</BaseBadge></td>
              <td class="d1-tabular">{{ p.min_weight_percent !== null && p.max_weight_percent !== null ? `${p.min_weight_percent}–${p.max_weight_percent}%` : '—' }}</td>
              <td class="d1-tabular">{{ p.default_weight_percent !== null ? `${p.default_weight_percent}%` : '—' }}</td>
              <td>{{ p.description || '—' }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-else-if="activeTab === 'scorecard_levels'" class="d1-table-wrap">
        <table class="d1-table">
          <thead>
            <tr>
              <th>Tier</th>
              <th>Subject</th>
              <th>Parent</th>
              <th>Period</th>
              <th>Planning</th>
              <th>Agreement</th>
              <th>Locked</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!scorecardLevels.length"><td colspan="7" class="d1-empty-row">No scorecard levels configured.</td></tr>
            <tr v-for="l in scorecardLevels" :key="l.id">
              <td>
                <div class="d1-cell-stack">
                  <span class="d1-cell-primary">{{ l.name }}</span>
                  <span class="d1-cell-sub">{{ l.code }} · Order {{ l.order }}</span>
                </div>
              </td>
              <td>{{ humanizeCode(l.subject_type) }}</td>
              <td>{{ getLevelName(l.parent_id) }}</td>
              <td>{{ humanizeCode(l.period_type) }}</td>
              <td>{{ humanizeCode(l.planning_mode) }}</td>
              <td>{{ l.requires_agreement ? 'Yes' : 'No' }}</td>
              <td>{{ l.perspectives_locked ? 'Yes' : 'No' }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-else-if="activeTab === 'objective_levels'" class="d1-table-wrap">
        <table class="d1-table">
          <thead>
            <tr>
              <th>Level</th>
              <th>Depth</th>
              <th>Carries Measures</th>
              <th>On Parent</th>
              <th>Cascaded</th>
              <th>Requires Assignment</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!objectiveLevels.length"><td colspan="6" class="d1-empty-row">No objective levels configured.</td></tr>
            <tr v-for="l in objectiveLevels" :key="l.id">
              <td>
                <div class="d1-cell-stack">
                  <span class="d1-cell-primary">{{ l.name }}</span>
                  <span class="d1-cell-sub">{{ l.code }}</span>
                </div>
              </td>
              <td class="d1-tabular">{{ l.depth }}</td>
              <td>{{ l.carries_measures ? 'Yes' : 'No' }}</td>
              <td>{{ l.measures_on_parent ? 'Yes' : 'No' }}</td>
              <td>{{ l.is_cascaded ? 'Yes' : 'No' }}</td>
              <td>{{ l.requires_assignment ? 'Yes' : 'No' }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <template v-else>
        <div class="d1-kv-grid">
          <div class="d1-kv-item"><span class="d1-kv-label">Tracking Depth</span><span class="d1-kv-value">{{ humanizeCode(framework.tracking_depth) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Scoring Method</span><span class="d1-kv-value">{{ humanizeCode(framework.default_scoring_method) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Annual Result Method</span><span class="d1-kv-value">{{ humanizeCode(framework.annual_result_method) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Floor / Cap / Max</span><span class="d1-kv-value d1-tabular">{{ framework.achievement_floor_percent ?? 0 }}% / {{ framework.achievement_cap_percent ?? 'Uncapped' }} / {{ framework.score_max }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Weight Total</span><span class="d1-kv-value d1-tabular">{{ framework.weight_total }}%</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Bonus Cap</span><span class="d1-kv-value d1-tabular">{{ framework.bonus_cap_percent !== null ? `${framework.bonus_cap_percent}%` : 'None' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Distribution Scope</span><span class="d1-kv-value">{{ humanizeCode(framework.distribution_scope) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Agreement Due Days</span><span class="d1-kv-value d1-tabular">{{ framework.agreement_due_days ?? '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Evaluation Due Days</span><span class="d1-kv-value d1-tabular">{{ framework.evaluation_due_days ?? '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Short Service Rule</span><span class="d1-kv-value">{{ framework.min_service_months ? `${framework.min_service_months} mo · ${humanizeCode(framework.short_service_rule)}` : '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Strategic Horizon</span><span class="d1-kv-value d1-tabular">{{ framework.strategic_horizon_years ? `${framework.strategic_horizon_years} years` : '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Slice Match</span><span class="d1-kv-value">{{ humanizeCode(framework.slice_match) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Team Rule</span><span class="d1-kv-value">{{ framework.uses_team_review ? `${humanizeCode(framework.team_type)} (${framework.team_min_members ?? '—'}–${framework.team_max_members ?? '—'})` : 'Off' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Objectives Limit</span><span class="d1-kv-value d1-tabular">{{ framework.min_objectives ?? '—' }}–{{ framework.max_objectives ?? '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Measures Limit</span><span class="d1-kv-value d1-tabular">{{ framework.min_measures ?? '—' }}–{{ framework.max_measures ?? '—' }}</span></div>
        </div>

        <div class="d1-subcard">
          <span class="d1-kv-label">Feature Flags</span>
          <div class="d1-flags-grid">
            <div v-for="flag in flagList" :key="flag.label" class="d1-flag-item">
              <span class="d1-flag-label">{{ flag.label }}</span>
              <BaseBadge :color="flag.enabled ? 'success' : 'gray'" size="sm">
                {{ flag.enabled ? 'Enabled' : 'Disabled' }}
              </BaseBadge>
            </div>
          </div>
        </div>
      </template>
    </div>

    <BaseCollapsible title="Lineage & Audit" chevronPosition="inline" :default-open="false" radius="lg">
      <div class="d1-kv-grid">
        <div class="d1-kv-item"><span class="d1-kv-label">Effective From</span><span class="d1-kv-value d1-tabular">{{ formatDisplayDate(framework.effective_from) }}</span></div>
        <div class="d1-kv-item"><span class="d1-kv-label">Effective To</span><span class="d1-kv-value d1-tabular">{{ framework.effective_to ? formatDisplayDate(framework.effective_to) : 'Open' }}</span></div>
        <div class="d1-kv-item"><span class="d1-kv-label">Platform Seed</span><span class="d1-kv-value">{{ framework.is_system ? 'Yes' : 'No' }}</span></div>
        <div class="d1-kv-item"><span class="d1-kv-label">Cloned From</span><span class="d1-kv-value">{{ framework.cloned_from_id ? getFrameworkName(framework.cloned_from_id) : '—' }}</span></div>
        <div class="d1-kv-item"><span class="d1-kv-label">Published By</span><span class="d1-kv-value">{{ getD1EmployeeName(framework.published_by_employee_id) }}</span></div>
        <div class="d1-kv-item"><span class="d1-kv-label">Published At</span><span class="d1-kv-value d1-tabular">{{ framework.published_at ? formatDisplayDate(framework.published_at) : '—' }}</span></div>
      </div>
    </BaseCollapsible>

    <BaseCollapsible v-if="framework.description" title="Description" chevronPosition="inline" :default-open="false" radius="lg">
      <p class="d1-hero-sub" style="margin: 0" v-text="framework.description" />
    </BaseCollapsible>

    <BaseCollapsible v-if="framework.change_reason" title="Change Reason" chevronPosition="inline" :default-open="false" radius="lg">
      <p class="d1-hero-sub" style="margin: 0" v-text="framework.change_reason" />
    </BaseCollapsible>
  </div>
</template>

<style scoped src="./d1Styles.css"></style>
