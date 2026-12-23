<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Edit2, Layers, Lock, MoreVertical, Plus, Sliders } from 'lucide-vue-next';
import AppBreadcrumb, {
  type BreadcrumbItem
} from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs, { type TabItem } from '../../components/common/navigation/BaseTabs.vue';
import BaseTooltip from '../../components/common/ui/BaseTooltip.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import HierarchyLeadCell from '../../components/common/tables/HierarchyLeadCell.vue';
import { hasChildHierarchyRows } from '../../components/common/tables/hierarchyRows';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import {
  evaluationSchemesStore,
  getEvaluationSubjectLabel,
  getEvaluationSubjectBadgeColor,
  getSchemeFrameworkDisplay,
  getSchemeFrameworkScoreMax,
  getSchemePeriodDisplay,
  getSchemeRatingLevelSetDisplay,
  getSchemeScopeLabel,
  getShareStatusLabel,
  getShareStatusBadgeColor,
  isEvaluationSchemeLocked,
  getCriteriaSetCodeById,
  getSchemeComponentsOrdered,
  getSchemeWeightStats,
  formatComponentDisplayLabel,
  getMissingRuleLabel,
  computeSavedComponentEffectiveShare
} from './evaluationSchemeData';

const route = useRoute();
const router = useRouter();

const schemeId = computed(() => Number(route.params.id));
const scheme = computed(
  () => evaluationSchemesStore.value.find((s) => s.id === schemeId.value) ?? null
);

const isLocked = computed(() => isEvaluationSchemeLocked(scheme.value));

type DossierTabId = 'components' | 'overview';
const activeTab = ref<DossierTabId>(
  route.query.tab === 'overview' ? 'overview' : 'components'
);

const orderedComponents = computed(() =>
  scheme.value ? getSchemeComponentsOrdered(scheme.value.id) : []
);

const activeComponents = computed(() =>
  orderedComponents.value.filter((c) => c.state === 'active')
);

const targetScoreMax = computed(() =>
  scheme.value ? getSchemeFrameworkScoreMax(scheme.value.performance_framework_id) : 100
);

const stats = computed(() =>
  scheme.value
    ? getSchemeWeightStats(scheme.value.id)
    : { totalComponents: 0, topLevelTotal: 0, blockCount: 0 }
);

const componentsMetricValue = computed(() =>
  stats.value.blockCount > 0
    ? `${stats.value.totalComponents} (${stats.value.blockCount} block)`
    : String(stats.value.totalComponents)
);

const topWeightAlert = computed<{ title: string; description: string } | null>(() => {
  if (orderedComponents.value.length === 0) return null;
  if (Math.abs(stats.value.topLevelTotal - targetScoreMax.value) >= 0.01) {
    return {
      title: `Top-Level Weights Must Sum to ${targetScoreMax.value.toFixed(2)}%`,
      description: `Active top-level components currently sum to ${stats.value.topLevelTotal.toFixed(2)}%. Adjust top-level weights to equal ${targetScoreMax.value.toFixed(2)}%.`
    };
  }
  return null;
});

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Evaluation Schemes', to: '/pms/evaluation-schemes' },
  { label: scheme.value ? scheme.value.name : 'Evaluation Scheme' }
]);

const dossierTabs = computed<TabItem<DossierTabId>[]>(() => [
  {
    id: 'components',
    label: 'Components',
    icon: Layers,
    count: orderedComponents.value.length
  },
  {
    id: 'overview',
    label: 'Overview',
    icon: Sliders
  }
]);

const { openStateModal } = useStatusTransitionModal();

function openSchemeStateModal() {
  const target = scheme.value;
  if (!target || isLocked.value) return;
  openStateModal({
    entityType: 'Evaluation Scheme',
    entityName: target.name,
    current: target.state,
    onApply: (next) => {
      target.state = next;
    }
  });
}

const detailMenuItems = computed<DropdownMenuItem[]>(() => {
  if (!scheme.value || isLocked.value) return [];
  return [
    {
      key: 'edit',
      label: 'Edit Scheme',
      icon: Edit2,
      onClick: () => router.push(`/pms/evaluation-schemes/${scheme.value?.id}/edit`)
    },
    {
      key: 'edit-components',
      label: 'Edit Components',
      icon: Layers,
      onClick: () =>
        router.push({
          path: `/pms/evaluation-schemes/${scheme.value?.id}/edit`,
          query: { tab: 'components' }
        })
    }
  ];
});
</script>

<template>
  <div class="detail-page">
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template v-if="scheme" #badge>
          <BaseBadge
            :color="getShareStatusBadgeColor(scheme.status_lookup_value_id)"
            size="sm"
            rounded="pill"
          >
            {{ getShareStatusLabel(scheme.status_lookup_value_id) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <BaseDropdownMenu
        v-if="detailMenuItems.length > 0"
        :items="detailMenuItems"
        align="right"
        minWidth="188px"
      >
        <template #trigger="{ toggle }">
          <AppButton
            variant="secondary-gray"
            size="md"
            :iconOnly="true"
            aria-label="Evaluation scheme actions"
            @click="toggle"
          >
            <MoreVertical :size="16" />
          </AppButton>
        </template>
      </BaseDropdownMenu>
    </div>

    <section v-if="!scheme" class="detail-card">
      <BaseAlert
        type="subtle"
        status="warning"
        title="Evaluation Scheme Not Found"
        description="The requested evaluation scheme could not be found."
      />
    </section>

    <template v-else>
      <!-- Top Hero + QMT MetricCard Summary Card -->
      <section class="detail-card">
        <div class="hero-header-row">
          <div class="hero-title-group">
            <h1 class="hero-title">{{ scheme.name }}</h1>
            <p
              class="hero-subtitle hero-subtitle--single-line"
              title="Pins each objective to one weighted evaluator component so no measure is scored twice."
            >
              Pins each objective to one weighted evaluator component so no measure is scored twice.
            </p>
          </div>

          <div class="hero-badge-slot">
            <BaseTooltip
              v-if="isLocked"
              text="Locked by Owning Framework Version"
              supporting-text="Period scorecards already exist on the owning framework version. Issue a new framework version to modify scheme rules or component shares."
              placement="bottom"
              arrow-align="end"
              :click-to-open="true"
            >
              <BaseBadge color="blue" size="sm" clickable>
                <template #icon-left><Lock :size="12" /></template>
                Locked Scheme
              </BaseBadge>
            </BaseTooltip>
            <BaseBadge
              v-else
              :clickable="!isLocked"
              :color="scheme.state === 'active' ? 'success' : 'gray'"
              size="sm"
              @click="openSchemeStateModal"
            >
              {{ scheme.state === 'active' ? 'Active' : 'Inactive' }}
            </BaseBadge>
          </div>
        </div>

        <div class="metrics-grid">
          <MetricCard
            size="sm"
            label="Framework"
            :value="getSchemeFrameworkDisplay(scheme.performance_framework_id)"
          />
          <MetricCard
            size="sm"
            label="Period"
            :value="getSchemePeriodDisplay(scheme.evaluation_period_type_lookup_value_id, scheme.performance_framework_id)"
          />
          <MetricCard
            size="sm"
            label="Components"
            :value="componentsMetricValue"
          />
          <MetricCard
            size="sm"
            label="Top-Level Sum"
            :value="`${stats.topLevelTotal.toFixed(2)} / ${targetScoreMax.toFixed(2)}%`"
          />
        </div>

        <BaseTabs
          v-model="activeTab"
          :tabs="dossierTabs"
          type="rounded"
          size="sm"
        />
      </section>

      <!-- Tab 1: 2-Level Block & Component Breakdown -->
      <section v-if="activeTab === 'components'" class="detail-card">
        <div class="section-header-row">
          <div class="section-heading-group">
            <h2 class="section-title">Components</h2>
            <p class="section-subtitle">
              Top-level components sum to framework score_max; child rows inside a grouping block split their parent block proportionally.
            </p>
          </div>
          <div v-if="!isLocked" class="section-header-actions">
            <AppButton
              variant="primary"
              size="md"
              @click="router.push({ path: `/pms/evaluation-schemes/${scheme.id}/edit`, query: { tab: 'components', add: '1' } })"
            >
              <template #icon-left><Plus :size="15" /></template>
              Add Component
            </AppButton>
          </div>
        </div>

        <BaseAlert
          v-if="topWeightAlert"
          type="subtle"
          status="warning"
          :title="topWeightAlert.title"
          :description="topWeightAlert.description"
        />

        <div class="table-wrap">
          <table class="erp-table detail-table">
            <thead>
              <tr>
                <th class="th-lead">Component</th>
                <th>Criteria Set</th>
                <th>Weight (%)</th>
                <th>Effective Share</th>
                <th>Anonymous</th>
                <th>Rater Policy</th>
                <th>State</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="orderedComponents.length === 0">
                <td colspan="7" class="empty-cell">No components configured yet.</td>
              </tr>
              <tr v-for="comp in orderedComponents" :key="comp.id">
                <td class="td-lead">
                  <HierarchyLeadCell
                    :display-text="formatComponentDisplayLabel(comp)"
                    :editable="false"
                    :is-child="comp.parent_id !== null"
                    :is-group-header="hasChildHierarchyRows(comp.id, activeComponents)"
                    group-hint="Grouping block — children share block weight proportionally"
                  />
                </td>
                <td class="tabular-nums">
                  <router-link
                    v-if="comp.evaluation_criteria_set_id"
                    :to="`/pms/criteria-sets/${comp.evaluation_criteria_set_id}`"
                    class="inline-entity-link tabular-nums"
                  >
                    {{ getCriteriaSetCodeById(comp.evaluation_criteria_set_id) }}
                  </router-link>
                  <span v-else>—</span>
                </td>
                <td class="tabular-nums">{{ comp.weight_percent.toFixed(2) }}%</td>
                <td class="tabular-nums">
                  <BaseBadge
                    v-if="hasChildHierarchyRows(comp.id, activeComponents)"
                    color="indigo"
                    size="sm"
                    rounded="pill"
                  >
                    {{ comp.weight_percent.toFixed(2) }}% block
                  </BaseBadge>
                  <span v-else class="kv-strong">
                    {{ computeSavedComponentEffectiveShare(comp, activeComponents).toFixed(2) }}%
                  </span>
                </td>
                <td>
                  <div class="inline-bool-cell">
                    <FormCheckbox :modelValue="comp.is_anonymous" size="sm" disabled />
                    <span>{{ comp.is_anonymous ? 'Yes' : 'No' }}</span>
                  </div>
                </td>
                <td>
                  <template v-if="comp.min_evaluators">
                    Min {{ comp.min_evaluators }} ·
                  </template>
                  {{ getMissingRuleLabel(comp.missing_rule_lookup_value_id) }}
                </td>
                <td @click.stop>
                  <BaseBadge
                    :clickable="!isLocked"
                    :color="comp.state === 'active' ? 'success' : 'gray'"
                    size="sm"
                    rounded="pill"
                    @click="!isLocked && openStateModal({
                      entityType: 'Scheme Component',
                      entityName: formatComponentDisplayLabel(comp),
                      current: comp.state,
                      onApply: (next) => { comp.state = next; }
                    })"
                  >
                    {{ comp.state === 'active' ? 'Active' : 'Inactive' }}
                  </BaseBadge>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- Tab 2: Overview Metadata -->
      <section v-else class="detail-card">
        <div class="section-header-row">
          <h2 class="section-title">Details</h2>
        </div>

        <div class="kv-grid-3">
          <div class="kv-item">
            <span class="kv-label">Code</span>
            <span class="kv-value kv-strong tabular-nums">{{ scheme.code }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Framework</span>
            <span class="kv-value">
              {{ getSchemeFrameworkDisplay(scheme.performance_framework_id) }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Subject</span>
            <BaseBadge
              :color="getEvaluationSubjectBadgeColor(scheme.subject_lookup_value_id)"
              size="sm"
              rounded="pill"
            >
              {{ getEvaluationSubjectLabel(scheme.subject_lookup_value_id) }}
            </BaseBadge>
          </div>
          <div class="kv-item">
            <span class="kv-label">Period</span>
            <span class="kv-value">
              {{ getSchemePeriodDisplay(scheme.evaluation_period_type_lookup_value_id, scheme.performance_framework_id) }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Rating Level Set</span>
            <span class="kv-value">
              {{ getSchemeRatingLevelSetDisplay(scheme.rating_level_set_id, scheme.performance_framework_id) }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Scope</span>
            <span class="kv-value">{{ getSchemeScopeLabel(scheme.entity_id) }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Default Scheme</span>
            <span class="kv-value">
              {{ scheme.is_default ? 'Yes (fallback when no EvaluationSchemeScope matches)' : 'No (routed via EvaluationSchemeScope)' }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Requires Signature</span>
            <span class="kv-value">{{ scheme.requires_subject_signature ? 'Yes' : 'No' }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Status</span>
            <BaseBadge
              :color="getShareStatusBadgeColor(scheme.status_lookup_value_id)"
              size="sm"
              rounded="pill"
            >
              {{ getShareStatusLabel(scheme.status_lookup_value_id) }}
            </BaseBadge>
          </div>
        </div>
      </section>
    </template>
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
}

.detail-card {
  display: flex;
  flex-direction: column;
  gap: 20px;
  background-color: var(--alias-color-background-surface-elevated);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-2xl);
  padding: 24px;
}

.hero-header-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.hero-title-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-width: 0;
}

.hero-badge-slot {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  padding-top: 2px;
}

.hero-title {
  margin: 0;
  font-size: var(--qmt-font-size-xl);
  font-weight: 600;
  line-height: 26px;
  color: var(--alias-color-text-secondary);
}

.hero-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm);
  font-weight: 400;
  line-height: 18px;
  color: var(--alias-color-text-tertiary);
}

.hero-subtitle--single-line {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.inline-entity-link {
  color: var(--alias-color-text-brand);
  font-weight: 600;
  text-decoration: none;
}

.inline-entity-link:hover {
  text-decoration: underline;
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.section-header-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.section-heading-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.section-title {
  margin: 0;
  font-size: var(--qmt-font-size-md);
  font-weight: 600;
  line-height: 20px;
  color: var(--alias-color-text-secondary);
}

.section-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm);
  font-weight: 400;
  line-height: 18px;
  color: var(--alias-color-text-tertiary);
}

.section-header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.table-wrap {
  width: 100%;
  overflow-x: auto;
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-xl);
}

.detail-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-family: var(--qmt-font-family-sans);
}

.detail-table th {
  height: 34px;
  padding: 7px 14px;
  font-size: var(--qmt-font-size-xs);
  font-weight: 600;
  line-height: 16px;
  color: var(--alias-color-text-secondary);
  background-color: var(--alias-color-background-primary);
  border-bottom: 1px solid var(--alias-color-border-subtle);
  white-space: nowrap;
}

.detail-table td {
  height: 38px;
  padding: 9px 14px;
  font-size: var(--qmt-font-size-sm);
  font-weight: 400;
  line-height: 18px;
  color: var(--alias-color-text-secondary);
  border-bottom: 1px solid var(--alias-color-border-subtle);
  vertical-align: middle;
}

.detail-table tbody tr:last-child td {
  border-bottom: none;
}

.th-lead,
.td-lead {
  padding-left: 18px !important;
  min-width: 240px;
}

.inline-bool-cell {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.empty-cell {
  text-align: left;
  padding: 28px 18px !important;
  color: var(--alias-color-text-tertiary) !important;
  font-size: var(--qmt-font-size-sm);
}

.kv-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
}

.kv-item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}

.kv-label {
  font-size: var(--qmt-font-size-xs);
  font-weight: 500;
  color: var(--alias-color-text-tertiary);
}

.kv-value {
  font-size: var(--qmt-font-size-sm);
  font-weight: 400;
  color: var(--alias-color-text-secondary);
}

.kv-strong {
  font-weight: 600;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

@media (max-width: 860px) {
  .metrics-grid,
  .kv-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 560px) {
  .metrics-grid,
  .kv-grid-3 {
    grid-template-columns: 1fr;
  }
}
</style>
