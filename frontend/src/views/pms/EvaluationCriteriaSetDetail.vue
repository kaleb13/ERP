<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ClipboardCheck, Edit2, Layers, Lock, MoreVertical, Plus } from 'lucide-vue-next';
import AppBreadcrumb, {
  type BreadcrumbItem
} from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs, { type TabItem } from '../../components/common/navigation/BaseTabs.vue';
import BaseTooltip from '../../components/common/ui/BaseTooltip.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import HierarchyLeadCell from '../../components/common/tables/HierarchyLeadCell.vue';
import { hasChildHierarchyRows } from '../../components/common/tables/hierarchyRows';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { useToast } from '../../composables/useToast';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import {
  evaluationCriteriaSetsStore,
  evaluationCriteriaStore,
  competencyCatalogOptions,
  getCriteriaUseLabel,
  getCriteriaUseBadgeColor,
  getCompetencyLabel,
  getCompetencyBadgeColor,
  getCriteriaSetScaleLabel,
  getCriteriaSetScaleCode,
  getCriteriaSetFrameworkDisplay,
  getCriteriaSetScopeLabel,
  getShareStatusLabel,
  getShareStatusBadgeColor,
  getSetCriteriaOrdered,
  getSetLeafWeightStats,
  nextEvaluationCriterionId,
  type CompetencyCatalogKey
} from './evaluationCriteriaSetData';
import { getCriteriaSetLockInfo } from './pmsReferenceGuards';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const setId = computed(() => Number(route.params.id));
const criteriaSet = computed(
  () => evaluationCriteriaSetsStore.value.find((s) => s.id === setId.value) ?? null
);

const lockInfo = computed(() => getCriteriaSetLockInfo(criteriaSet.value));
const isLocked = computed(() => lockInfo.value.locked);

type DossierTabId = 'criteria' | 'overview';
const activeTab = ref<DossierTabId>(
  route.query.tab === 'overview' ? 'overview' : 'criteria'
);

const orderedCriteria = computed(() =>
  criteriaSet.value ? getSetCriteriaOrdered(criteriaSet.value.id) : []
);

const activeCriteria = computed(() =>
  orderedCriteria.value.filter((c) => c.state === 'active')
);

const stats = computed(() =>
  criteriaSet.value
    ? getSetLeafWeightStats(criteriaSet.value.id)
    : { totalCriteria: 0, leafCount: 0, groupCount: 0, leafWeightTotal: 0 }
);

const ratedLeavesMetricValue = computed(() =>
  stats.value.groupCount > 0
    ? `${stats.value.leafCount} (${stats.value.groupCount} group)`
    : String(stats.value.leafCount)
);

const leafWeightAlert = computed<{ title: string; description: string } | null>(() => {
  if (orderedCriteria.value.length === 0) return null;
  if (Math.abs(stats.value.leafWeightTotal - 100) >= 0.01) {
    return {
      title: 'Rated Leaf Weights Must Total 100%',
      description: `Active leaf criteria currently total ${stats.value.leafWeightTotal.toFixed(2)}%. Adjust leaf weights so rated items equal 100.00%.`
    };
  }
  return null;
});

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Criteria Sets', to: '/pms/criteria-sets' },
  { label: criteriaSet.value ? criteriaSet.value.name : 'Criteria Set' }
]);

const dossierTabs = computed<TabItem<DossierTabId>[]>(() => [
  {
    id: 'criteria',
    label: 'Criteria',
    icon: Layers,
    count: orderedCriteria.value.length
  },
  {
    id: 'overview',
    label: 'Overview',
    icon: ClipboardCheck
  }
]);

function stripRichHtml(html: string | null | undefined): string {
  if (!html) return '';
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

// ─── Quick Add Criterion Modal from Active Tab Header ────────────────────────
const showAddCriterionModal = ref(false);
const criterionForm = reactive({
  parent_id: '',
  name: '',
  competency_lookup_value_id: '' as CompetencyCatalogKey | '',
  weight_percent: '' as string | number,
  description: ''
});
const criterionErrors = reactive<Record<string, string>>({});

function clearCriterionError(key: string) {
  if (criterionErrors[key]) delete criterionErrors[key];
}

const modalParentCriterionOptions = computed(() =>
  orderedCriteria.value
    .filter((c) => c.parent_id === null && c.state === 'active')
    .map((c) => ({ value: String(c.id), label: c.name }))
);

function openAddCriterionModal() {
  if (!criteriaSet.value || isLocked.value) return;
  criterionForm.parent_id = '';
  criterionForm.name = '';
  criterionForm.competency_lookup_value_id = '';
  criterionForm.weight_percent = '';
  criterionForm.description = '';
  Object.keys(criterionErrors).forEach((k) => delete criterionErrors[k]);
  showAddCriterionModal.value = true;
}

function handleSaveCriterion() {
  const target = criteriaSet.value;
  if (!target || isLocked.value) return;

  Object.keys(criterionErrors).forEach((k) => delete criterionErrors[k]);
  const cleanName = criterionForm.name.trim();
  const parentId = criterionForm.parent_id ? Number(criterionForm.parent_id) : null;

  if (!cleanName) {
    criterionErrors.name = 'Criterion name is required.';
  } else if (
    orderedCriteria.value.some(
      (c) =>
        c.parent_id === parentId &&
        c.name.trim().toLowerCase() === cleanName.toLowerCase()
    )
  ) {
    criterionErrors.name = 'A sibling criterion with this name already exists.';
  }

  const rawWeight = String(criterionForm.weight_percent ?? '').trim();
  const numWeight = Number(rawWeight);
  if (rawWeight === '' || !Number.isFinite(numWeight) || numWeight <= 0 || numWeight > 100) {
    criterionErrors.weight_percent = 'Enter weight between 0.01 and 100.';
  }

  if (Object.keys(criterionErrors).length > 0) return;

  const newId = nextEvaluationCriterionId();
  const roundedWeight = Math.round(numWeight * 100) / 100;
  evaluationCriteriaStore.value.push({
    id: newId,
    uuid: `ec-${target.id}-${newId}`,
    evaluation_criteria_set_id: target.id,
    parent_id: parentId,
    name: cleanName,
    description: criterionForm.description.trim() || null,
    competency_lookup_value_id: criterionForm.competency_lookup_value_id
      ? (criterionForm.competency_lookup_value_id as CompetencyCatalogKey)
      : null,
    weight_percent: roundedWeight,
    order: orderedCriteria.value.length + 1,
    state: 'active'
  });

  if (parentId !== null) {
    const parentRec = evaluationCriteriaStore.value.find((c) => c.id === parentId);
    if (parentRec) {
      const childSum = evaluationCriteriaStore.value
        .filter(
          (c) =>
            c.evaluation_criteria_set_id === target.id &&
            c.parent_id === parentId &&
            c.state === 'active'
        )
        .reduce((acc, c) => acc + c.weight_percent, 0);
      parentRec.weight_percent = Math.round(childSum * 100) / 100;
    }
  }

  showAddCriterionModal.value = false;
  toast.success(`Criterion added to "${target.name}".`);
}

const { openStateModal } = useStatusTransitionModal();

function openCriteriaSetStateModal() {
  const target = criteriaSet.value;
  if (!target || isLocked.value) return;
  openStateModal({
    entityType: 'Criteria Set',
    entityName: target.name,
    current: target.state,
    onApply: (next) => {
      target.state = next;
    }
  });
}

const detailMenuItems = computed<DropdownMenuItem[]>(() => {
  if (!criteriaSet.value || isLocked.value) return [];
  return [
    {
      key: 'edit',
      label: 'Edit Set',
      icon: Edit2,
      onClick: () => router.push(`/pms/criteria-sets/${criteriaSet.value?.id}/edit`)
    },
    {
      key: 'edit-criteria',
      label: 'Edit Criteria',
      icon: ClipboardCheck,
      onClick: () =>
        router.push({
          path: `/pms/criteria-sets/${criteriaSet.value?.id}/edit`,
          query: { tab: 'criteria' }
        })
    }
  ];
});
</script>

<template>
  <div class="detail-page">
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template v-if="criteriaSet" #badge>
          <BaseBadge
            :color="getShareStatusBadgeColor(criteriaSet.status_lookup_value_id)"
            size="sm"
            rounded="pill"
          >
            {{ getShareStatusLabel(criteriaSet.status_lookup_value_id) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <BaseDropdownMenu
        v-if="detailMenuItems.length > 0"
        :items="detailMenuItems"
        align="right"
        minWidth="180px"
      >
        <template #trigger="{ toggle }">
          <AppButton
            variant="secondary-gray"
            size="md"
            :iconOnly="true"
            aria-label="Criteria set actions"
            @click="toggle"
          >
            <MoreVertical :size="16" />
          </AppButton>
        </template>
      </BaseDropdownMenu>
    </div>

    <section v-if="!criteriaSet" class="detail-card">
      <BaseAlert
        type="subtle"
        status="warning"
        title="Criteria Set Not Found"
        description="The requested evaluation criteria set could not be found."
      />
    </section>

    <template v-else>
      <!-- Top Hero + QMT MetricCard Summary Card -->
      <section class="detail-card">
        <div class="hero-header-row">
          <div class="hero-title-group">
            <h1 class="hero-title">{{ criteriaSet.name }}</h1>
            <p class="hero-subtitle">
              {{
                stripRichHtml(criteriaSet.description) ||
                'Reusable weighted evaluation criteria set supporting parent group headers and rated leaf sub-criteria.'
              }}
            </p>
          </div>

          <div class="hero-badge-slot">
            <BaseTooltip
              v-if="isLocked"
              text="Read-Only Criteria Set"
              :supporting-text="lockInfo.reason"
              placement="bottom"
              arrow-align="end"
              :click-to-open="true"
            >
              <BaseBadge color="blue" size="sm" clickable>
                <template #icon-left><Lock :size="12" /></template>
                Locked Set
              </BaseBadge>
            </BaseTooltip>
            <BaseBadge
              v-else
              :clickable="!isLocked"
              :color="criteriaSet.state === 'active' ? 'success' : 'gray'"
              size="sm"
              @click="openCriteriaSetStateModal"
            >
              {{ criteriaSet.state === 'active' ? 'Active' : 'Inactive' }}
            </BaseBadge>
          </div>
        </div>

        <div class="metrics-grid">
          <MetricCard
            size="sm"
            label="Rating Scale"
            :value="getCriteriaSetScaleCode(criteriaSet.rating_scale_id)"
          />
          <MetricCard
            size="sm"
            label="Framework"
            :value="getCriteriaSetFrameworkDisplay(criteriaSet.performance_framework_id)"
          />
          <MetricCard
            size="sm"
            label="Rated Leaves"
            :value="ratedLeavesMetricValue"
          />
          <MetricCard
            size="sm"
            label="Pass Score"
            :value="criteriaSet.pass_score !== null ? criteriaSet.pass_score.toFixed(2) : '—'"
          />
        </div>

        <BaseTabs
          v-model="activeTab"
          :tabs="dossierTabs"
          type="rounded"
          size="sm"
        />
      </section>

      <!-- Tab 1: Criteria Hierarchy -->
      <section v-if="activeTab === 'criteria'" class="detail-card">
        <div class="section-header-row">
          <div class="section-heading-group">
            <h2 class="section-title">Criteria</h2>
            <p class="section-subtitle">
              Only leaf criteria are rated; parent group headers organize sub-criteria without double-counting weights.
            </p>
          </div>
          <div v-if="!isLocked" class="section-header-actions">
            <AppButton variant="primary" size="md" @click="openAddCriterionModal">
              <template #icon-left><Plus :size="15" /></template>
              Add Criterion
            </AppButton>
          </div>
        </div>

        <BaseAlert
          v-if="leafWeightAlert"
          type="subtle"
          status="warning"
          :title="leafWeightAlert.title"
          :description="leafWeightAlert.description"
        />

        <div class="table-wrap">
          <table class="erp-table detail-table">
            <thead>
              <tr>
                <th class="th-lead">Criterion</th>
                <th>Competency</th>
                <th>Rating Role</th>
                <th>Weight (%)</th>
                <th>Description</th>
                <th>State</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="orderedCriteria.length === 0">
                <td colspan="6" class="empty-cell">No criteria defined in this set yet.</td>
              </tr>
              <tr v-for="crit in orderedCriteria" :key="crit.id">
                <td class="td-lead">
                  <HierarchyLeadCell
                    :display-text="crit.name"
                    :editable="false"
                    :is-child="crit.parent_id !== null"
                    :is-group-header="hasChildHierarchyRows(crit.id, activeCriteria)"
                    group-hint="Group header — only sub-criteria are rated"
                  />
                </td>
                <td>
                  <BaseBadge
                    v-if="crit.competency_lookup_value_id"
                    :color="getCompetencyBadgeColor(crit.competency_lookup_value_id)"
                    size="sm"
                    rounded="pill"
                  >
                    {{ getCompetencyLabel(crit.competency_lookup_value_id) }}
                  </BaseBadge>
                  <span v-else>—</span>
                </td>
                <td>
                  <BaseBadge
                    v-if="hasChildHierarchyRows(crit.id, activeCriteria)"
                    color="indigo"
                    size="sm"
                    rounded="pill"
                  >
                    Group Header
                  </BaseBadge>
                  <BaseBadge
                    v-else
                    color="blue"
                    size="sm"
                    rounded="pill"
                  >
                    Rated Leaf
                  </BaseBadge>
                </td>
                <td class="tabular-nums">{{ crit.weight_percent.toFixed(2) }}%</td>
                <td>{{ crit.description || '—' }}</td>
                <td @click.stop>
                  <BaseBadge
                    :clickable="!isLocked"
                    :color="crit.state === 'active' ? 'success' : 'gray'"
                    size="sm"
                    rounded="pill"
                    @click="!isLocked && openStateModal({
                      entityType: 'Criterion',
                      entityName: crit.name,
                      current: crit.state,
                      onApply: (next) => { crit.state = next; }
                    })"
                  >
                    {{ crit.state === 'active' ? 'Active' : 'Inactive' }}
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
            <span class="kv-value kv-strong tabular-nums">{{ criteriaSet.code }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Use</span>
            <BaseBadge
              :color="getCriteriaUseBadgeColor(criteriaSet.use_lookup_value_id)"
              size="sm"
              rounded="pill"
            >
              {{ getCriteriaUseLabel(criteriaSet.use_lookup_value_id) }}
            </BaseBadge>
          </div>
          <div class="kv-item">
            <span class="kv-label">Rating Scale</span>
            <span class="kv-value">{{ getCriteriaSetScaleLabel(criteriaSet.rating_scale_id) }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Framework</span>
            <span class="kv-value">
              {{ getCriteriaSetFrameworkDisplay(criteriaSet.performance_framework_id) }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Scope</span>
            <span class="kv-value">{{ getCriteriaSetScopeLabel(criteriaSet.entity_id) }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Pass Score</span>
            <span class="kv-value tabular-nums">
              {{ criteriaSet.pass_score !== null ? criteriaSet.pass_score.toFixed(2) : '—' }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Status</span>
            <BaseBadge
              :color="getShareStatusBadgeColor(criteriaSet.status_lookup_value_id)"
              size="sm"
              rounded="pill"
            >
              {{ getShareStatusLabel(criteriaSet.status_lookup_value_id) }}
            </BaseBadge>
          </div>
          <div class="kv-item">
            <span class="kv-label">Leaf Weight Total</span>
            <span class="kv-value kv-strong tabular-nums">
              {{ stats.leafWeightTotal.toFixed(2) }}%
            </span>
          </div>
          <div class="kv-item kv-span-full">
            <span class="kv-label">Description</span>
            <span class="kv-value">{{ stripRichHtml(criteriaSet.description) || '—' }}</span>
          </div>
        </div>
      </section>

      <!-- Compact Modal: `Add Criterion` -->
      <QuickCreateModal
        v-model:show="showAddCriterionModal"
        :title="`Add Criterion — ${criteriaSet.name}`"
        save-label="Save"
        :show-expand-button="false"
        width="md"
        @save="handleSaveCriterion"
      >
        <div class="modal-form-stack">
          <div class="modal-grid-2">
            <FormSelect
              v-model="criterionForm.parent_id"
              label="Parent Criterion"
              placeholder="Select Criterion"
              :options="modalParentCriterionOptions"
              :clearable="true"
              hint="Leave blank for a top-level criterion"
              :teleport="true"
            />
            <FormSelect
              v-model="criterionForm.competency_lookup_value_id"
              label="Competency"
              placeholder="Select Competency"
              :options="competencyCatalogOptions"
              :clearable="true"
              :teleport="true"
            />
            <FormInput
              v-model="criterionForm.name"
              label="Criterion Name"
              placeholder=""
              required
              :error="criterionErrors.name"
              @update:model-value="clearCriterionError('name')"
            />
            <FormInput
              v-model="criterionForm.weight_percent"
              type="number"
              :min="0.01"
              :max="100"
              :step="1"
              label="Weight (%)"
              placeholder=""
              required
              :error="criterionErrors.weight_percent"
              @update:model-value="clearCriterionError('weight_percent')"
            />
          </div>
          <FormTextarea
            v-model="criterionForm.description"
            label="Description"
            placeholder=""
            :rows="3"
          />
        </div>
      </QuickCreateModal>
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
  min-width: 260px;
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

.kv-span-full {
  grid-column: 1 / -1;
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

.modal-form-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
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
  .kv-grid-3,
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
