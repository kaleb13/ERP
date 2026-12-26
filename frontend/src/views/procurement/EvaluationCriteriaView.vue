<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus, MoreVertical, Edit2, Check, X
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../components/common/tables/AppDataTable.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import { useToast } from '../../composables/useToast';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import { categoryOptions, getCategoryLabel, getEntityLabel } from './purchaseRequisitionData';
import {
  evaluationCriteriaStore,
  type EvaluationCriterionRecord,
  type EvaluationCriterionType,
  type EvaluationScoringMethod,
  criterionTypeOptions,
  scoringMethodOptions,
  getCriterionTypeLabel,
  getCriterionTypeColor,
  getScoringMethodLabel,
  generateCriterionCode
} from './sourcingData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStateModal } = useStatusTransitionModal();

const handleOpenCriterionStateTransition = (row: EvaluationCriterionRecord) => {
  openStateModal({
    entityType: 'Evaluation Criterion',
    entityName: `${row.name} (${row.code})`,
    current: row.state,
    onApply: (nextState, reason) => {
      row.state = nextState;
      toast.success(
        `Criterion "${row.name}" is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Evaluation Criteria' }];

const searchQuery = ref('');
const currentPage = ref(1);
const perPage = ref(10);
const currentSort = ref('display_order');
const sortOrder = ref<'asc' | 'desc'>('asc');

const filterType = ref('');
const filterMethod = ref('');
const filterCategory = ref('');
const filterState = ref('');
const selectedIds = ref<number[]>([]);

const sortOptions: SortOption[] = [
  { key: 'display_order', label: 'Display Order' },
  { key: 'name', label: 'Criterion Name' },
  { key: 'weight_percent', label: 'Suggested Weight' }
];

const tableColumns = ref<ColumnDef[]>([
  { key: 'name', label: 'Criterion Name', visible: true, sortable: true, hideable: false },
  { key: 'type', label: 'Type', visible: true, sortable: false },
  { key: 'scoring_method', label: 'Scoring Method', visible: true, sortable: false },
  { key: 'weight_percent', label: 'Suggested Weight', visible: true, sortable: true },
  { key: 'min_pass', label: 'Default Pass Floor', visible: true, sortable: false },
  { key: 'knockout', label: 'Default Knockout', visible: true, sortable: false },
  { key: 'state', label: 'State', visible: true, sortable: false },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false },
  { key: 'category', label: 'Category Scope', visible: false, sortable: false },
  { key: 'entity', label: 'Entity', visible: false, sortable: false }
]);

const isColVisible = (key: string) =>
  tableColumns.value.find((c) => c.key === key)?.visible !== false;

const handleToggleColumn = (key: string) => {
  const col = tableColumns.value.find((c) => c.key === key);
  if (col && col.hideable !== false) col.visible = col.visible === false;
};

const activeFilterCount = computed(() =>
  [filterType.value, filterMethod.value, filterCategory.value, filterState.value].filter(Boolean).length
);

const resetFilters = () => {
  filterType.value = '';
  filterMethod.value = '';
  filterCategory.value = '';
  filterState.value = '';
  currentPage.value = 1;
};

const filteredItems = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const list = evaluationCriteriaStore.value.filter((c) => {
    if (q) {
      const hay = [c.code, c.name, getCriterionTypeLabel(c.criterion_type_lookup_value_id)].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (filterType.value && c.criterion_type_lookup_value_id !== filterType.value) return false;
    if (filterMethod.value && c.scoring_method_lookup_value_id !== filterMethod.value) return false;
    if (filterCategory.value && (c.procurement_category_id || '__global') !== filterCategory.value) return false;
    if (filterState.value && c.state !== filterState.value) return false;
    return true;
  });

  return [...list].sort((a, b) => {
    const dir = sortOrder.value === 'asc' ? 1 : -1;
    if (currentSort.value === 'name') return a.name.localeCompare(b.name) * dir;
    if (currentSort.value === 'weight_percent') return (a.weight_percent - b.weight_percent) * dir;
    return (a.display_order - b.display_order) * dir;
  });
});

const paginatedItems = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredItems.value.slice(start, start + perPage.value);
});

const isAllSelected = computed(
  () => paginatedItems.value.length > 0 && paginatedItems.value.every((r) => selectedIds.value.includes(r.id))
);
const isPartiallySelected = computed(() => selectedIds.value.length > 0 && !isAllSelected.value);

const toggleSelectAll = (checked: boolean) => {
  selectedIds.value = checked ? paginatedItems.value.map((r) => r.id) : [];
};

const toggleSelectRow = (id: number) => {
  const idx = selectedIds.value.indexOf(id);
  if (idx >= 0) selectedIds.value.splice(idx, 1);
  else selectedIds.value.push(id);
};

// ─── Quick Create Modal (<= 5 essential fields + Expand Full Form) ───────────
const showQuickModal = ref(false);
const quickForm = ref({
  name: '',
  criterion_type_lookup_value_id: '' as EvaluationCriterionType | '',
  scoring_method_lookup_value_id: '' as EvaluationScoringMethod | '',
  weight_percent: '' as number | '',
  maximum_score: 100
});
const quickErrors = ref<Record<string, string>>({});

const openQuickCreate = () => {
  quickForm.value = {
    name: '',
    criterion_type_lookup_value_id: '',
    scoring_method_lookup_value_id: '',
    weight_percent: '' as number | '',
    maximum_score: 100
  };
  quickErrors.value = {};
  showQuickModal.value = true;
};

const expandRoute = computed(() => ({
  path: '/procurement/evaluation-criteria/create',
  query: {
    name: quickForm.value.name || undefined,
    type: quickForm.value.criterion_type_lookup_value_id || undefined,
    method: quickForm.value.scoring_method_lookup_value_id || undefined,
    weight: String(quickForm.value.weight_percent),
    maxScore: String(quickForm.value.maximum_score)
  }
}));

const handleQuickSave = () => {
  const errs: Record<string, string> = {};
  if (!quickForm.value.name.trim()) errs.name = 'Criterion name is required.';
  if (!quickForm.value.criterion_type_lookup_value_id) errs.type = 'Criterion type is required.';
  if (!quickForm.value.scoring_method_lookup_value_id) errs.method = 'Scoring method is required.';
  if (String(quickForm.value.weight_percent) === '') errs.weight_percent = 'Suggested weight is required.';
  quickErrors.value = errs;
  if (Object.keys(errs).length > 0) return;

  const id = Date.now();
  const code = generateCriterionCode(quickForm.value.name);
  evaluationCriteriaStore.value.push({
    id,
    uuid: `ec-${id}`,
    code,
    name: quickForm.value.name.trim(),
    description: '',
    weight_percent: Number(quickForm.value.weight_percent) || 0,
    maximum_score: Number(quickForm.value.maximum_score) || 100,
    minimum_pass_score: null,
    is_knockout: false,
    display_order: evaluationCriteriaStore.value.length + 1,
    criterion_type_lookup_value_id: quickForm.value.criterion_type_lookup_value_id as EvaluationCriterionType,
    scoring_method_lookup_value_id: quickForm.value.scoring_method_lookup_value_id as EvaluationScoringMethod,
    procurement_category_id: null,
    entity_id: 'ENT-SE',
    state: 'active'
  });
  showQuickModal.value = false;
  toast.success(`Evaluation criterion ${code} created.`);
};

const getRowActions = (row: EvaluationCriterionRecord): DropdownMenuItem[] => [
  {
    key: 'edit',
    label: 'Edit',
    icon: Edit2,
    onClick: () => router.push(`/procurement/evaluation-criteria/${row.id}/edit`)
  },
  { key: 'div', divider: true },
  {
    key: 'toggle',
    label: row.state === 'active' ? 'Deactivate' : 'Activate',
    icon: row.state === 'active' ? X : Check,
    destructive: row.state === 'active',
    onClick: async () => {
      const nextState = row.state === 'active' ? 'inactive' : 'active';
      const ok = await (nextState === 'inactive' ? confirmDeactivate : confirmActivate)({
        entityType: 'Evaluation Criterion',
        entityName: `${row.name} (${row.code})`
      });
      if (!ok) return;
      row.state = nextState;
      toast.info(`${row.code} marked ${row.state}.`);
    }
  }
];

const bulkDelete = async () => {
  const count = selectedIds.value.length;
  const ok = await confirmDelete({
    entityType: count === 1 ? 'Evaluation Criterion' : 'Evaluation Criteria',
    entityName:
      count === 1
        ? evaluationCriteriaStore.value.find((c) => c.id === selectedIds.value[0])?.name ?? '1 selected criterion'
        : `${count} selected evaluation criteria`,
    count
  });
  if (!ok) return;
  evaluationCriteriaStore.value = evaluationCriteriaStore.value.filter((c) => !selectedIds.value.includes(c.id));
  selectedIds.value = [];
  toast.info(`Removed ${count} evaluation criteri${count === 1 ? 'on' : 'a'}.`);
};
</script>

<template>
  <div class="criteria-directory-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- Pure configuration catalog: NO top KPI metric cards -->
    <AppDataTable
      title="Evaluation Criteria"
      subtitle="Reusable evaluation criteria copied onto RFQs and tenders before issue. Weights, pass floors, and knockout gates can be tuned per event."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search criterion..."
      :showFilter="true"
      :filterCount="activeFilterCount"
      :showSort="true"
      :sortOptions="sortOptions"
      v-model:currentSort="currentSort"
      v-model:sortOrder="sortOrder"
      :showColumns="true"
      :columns="tableColumns"
      @toggleColumn="handleToggleColumn"
      :showFullscreen="true"
      :totalEntries="filteredItems.length"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      :showPagination="true"
    >
      <template #actions>
        <AppButton variant="primary" size="md" @click="openQuickCreate">
          <template #icon-left><Plus :size="18" /></template>
          Create Criterion
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterType"
            label="Criterion Type"
            placeholder="All Types"
            :options="[{ value: '', label: 'All Types' }, ...criterionTypeOptions]"
            clearable
          />
          <FormSelect
            v-model="filterMethod"
            label="Scoring Method"
            placeholder="All Methods"
            :options="[{ value: '', label: 'All Methods' }, ...scoringMethodOptions]"
            clearable
          />
          <FormSelect
            v-model="filterCategory"
            label="Category Scope"
            placeholder="All Categories"
            :options="[
              { value: '', label: 'All Categories' },
              { value: '__global', label: 'All Spend Categories (Global)' },
              ...categoryOptions
            ]"
            clearable
          />
          <FormSelect
            v-model="filterState"
            label="State"
            placeholder="All States"
            :options="[
              { value: '', label: 'All States' },
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' }
            ]"
            clearable
          />
        </div>
        <div v-if="activeFilterCount > 0" class="filter-panel-footer">
          <AppButton variant="secondary-gray" size="md" @click="resetFilters">Reset Filters</AppButton>
        </div>
      </template>

      <table class="erp-table">
        <thead>
          <tr>
            <th class="th-checkbox">
              <FormCheckbox
                  :model-value="isAllSelected"
                  :indeterminate="isPartiallySelected" size="sm"
                  @update:model-value="(v) => toggleSelectAll(Boolean(v))"
                >
                  <span class="sr-only">Select all criteria</span>
                </FormCheckbox>
            </th>
            <th class="th-row-num">#</th>
            <th v-if="isColVisible('name')">
              <div class="th-name-content">

                <span>Criterion Name</span>
              </div>
            </th>
            <th v-if="isColVisible('type')">Type</th>
            <th v-if="isColVisible('scoring_method')">Scoring Method</th>
            <th v-if="isColVisible('weight_percent')">Suggested Weight</th>
            <th v-if="isColVisible('min_pass')">Default Pass Floor</th>
            <th v-if="isColVisible('knockout')">Default Knockout</th>
            <th v-if="isColVisible('category')">Category Scope</th>
            <th v-if="isColVisible('entity')">Entity</th>
            <th v-if="isColVisible('state')">State</th>
            <th class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="paginatedItems.length === 0">
            <td colspan="12" class="empty-cell">No evaluation criteria match your filters.</td>
          </tr>
          <tr
            v-for="(row, _rowIdx) in paginatedItems"
            :key="row.id"
            class="erp-row"
            :class="{ 'row-selected': selectedIds.includes(row.id) }"
            @click="router.push(`/procurement/evaluation-criteria/${row.id}/edit`)"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox
                  :model-value="selectedIds.includes(row.id)" size="sm"
                  @update:model-value="() => toggleSelectRow(row.id)"
                >
                  <span class="sr-only">Select {{ row.code }}</span>
                </FormCheckbox>
            </td>
            <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
            <td v-if="isColVisible('name')">
              <div class="name-cell-content">

                <div class="name-cell-stack">
                  <span class="table-name-primary">{{ row.name }}</span>
                  <span class="table-code-subtext">{{ row.code }}</span>
                </div>
              </div>
            </td>
            <td v-if="isColVisible('type')">
              <BaseBadge :color="getCriterionTypeColor(row.criterion_type_lookup_value_id)" size="sm">
                {{ getCriterionTypeLabel(row.criterion_type_lookup_value_id) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('scoring_method')">
              <span class="cell-muted">{{ getScoringMethodLabel(row.scoring_method_lookup_value_id) }}</span>
            </td>
            <td v-if="isColVisible('weight_percent')">
              <span class="cell-primary">{{ row.weight_percent }}%</span>
            </td>
            <td v-if="isColVisible('min_pass')">
              <span class="cell-muted">
                {{ row.minimum_pass_score !== null ? `${row.minimum_pass_score} / ${row.maximum_score}` : `No floor / ${row.maximum_score}` }}
              </span>
            </td>
            <td v-if="isColVisible('knockout')">
              <BaseBadge :color="row.is_knockout ? 'error' : 'blue'" size="sm">
                {{ row.is_knockout ? 'Default Knockout' : 'Standard' }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('category')">
              <span class="cell-muted">{{ row.procurement_category_id ? getCategoryLabel(row.procurement_category_id) : 'All Categories' }}</span>
            </td>
            <td v-if="isColVisible('entity')">
              <span class="cell-muted">{{ getEntityLabel(row.entity_id) }}</span>
            </td>
            <td v-if="isColVisible('state')">
              <BaseBadge
                clickable
                :color="row.state === 'active' ? 'success' : 'gray'"
                size="sm"
                title="Click to change record state"
                @click="handleOpenCriterionStateTransition(row)"
              >
                {{ row.state === 'active' ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>
            <td class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getRowActions(row)" minWidth="180px">
                <template #trigger="{ toggle }">
                  <button type="button" class="btn-action-dots" title="Actions" @click.stop="toggle">
                    <MoreVertical :size="16" />
                  </button>
                </template>
              </BaseDropdownMenu>
            </td>
          </tr>
        </tbody>
      </table>
    </AppDataTable>

    <QuickCreateModal
      v-model:show="showQuickModal"
      title="Create Evaluation Criterion"
      :expandRoute="expandRoute"
      saveLabel="Save"
      @save="handleQuickSave"
    >
      <div class="modal-form-stack">
        <FormInput v-model="quickForm.name" label="Criterion Name" :error="quickErrors.name" required />
        <div class="modal-grid-2">
          <FormSelect
            v-model="quickForm.criterion_type_lookup_value_id"
            label="Criterion Type"
            placeholder="Select Type"
            :options="criterionTypeOptions"
            :error="quickErrors.type"
            required
          />
          <FormSelect
            v-model="quickForm.scoring_method_lookup_value_id"
            label="Scoring Method"
            placeholder="Select Method"
            :options="scoringMethodOptions"
            :error="quickErrors.method"
            required
          />
        </div>
        <div class="modal-grid-2">
          <FormInput v-model.number="quickForm.weight_percent" type="number" label="Suggested Weight (%)" :min="0" :max="100" :error="quickErrors.weight_percent" required />
          <FormInput v-model.number="quickForm.maximum_score" type="number" label="Maximum Score" :min="1" required />
        </div>
      </div>
    </QuickCreateModal>

    <TableFloatingBar
      :show="selectedIds.length > 0"
      :selectedCount="selectedIds.length"
      :totalCount="filteredItems.length"
      :showChangeStatus="false"
      :showDuplicate="false"
      :showEdit="false"
      :showMore="false"
      @selectAll="() => (selectedIds = filteredItems.map((r) => r.id))"
      @delete="bulkDelete"
      @clear="() => (selectedIds = [])"
    />
  </div>
</template>

<style scoped>
.criteria-directory-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.filter-panel-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.filter-panel-footer {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table th {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  padding: 12px 20px;
  text-align: left;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
}

.erp-table td {
  padding: 14px 20px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  vertical-align: middle;
  font-size: var(--qmt-font-size-sm, 13px);
  white-space: nowrap;
}

.erp-row {
  cursor: pointer;
}

.erp-row:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.th-name-content,
.name-cell-content {
  display: flex;
  align-items: center;
  gap: 12px;
}

.name-cell-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.table-name-primary {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.table-code-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.cell-primary {
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 500;
}

.cell-muted {
  color: var(--alias-color-text-secondary, #404040);
}

.th-actions,
.td-actions {
  width: 72px;
  text-align: center;
}

.btn-action-dots {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
}

.btn-action-dots:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

.empty-cell {
  text-align: center;
  color: var(--alias-color-text-tertiary, #737373);
  padding: 40px 20px !important;
}

.modal-form-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
}
</style>
