<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import {
  Award, Clock, CheckCircle2, AlertTriangle, Plus, MoreVertical, Eye, Edit2, Check, X
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../components/common/tables/AppDataTable.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import { useToast } from '../../composables/useToast';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { formatDisplayDateRange } from '../../utils/dateFormat';
import { getSupplierLogoUrl } from './supplierData';
import {
  supplierScorecardsStore,
  type SupplierScorecardRecord,
  scorecardPeriodTypeOptions,
  scorecardGradeOptions,
  scorecardStatusOptions,
  performanceCategoryOptions,
  getRatingBandById,
  getScorecardGradeLabel,
  getScorecardGradeColor,
  getPeriodTypeLabel,
  getPeriodTypeColor,
  getScorecardStatusLabel,
  getScorecardStatusColor,
  getPerformanceSupplierLabel,
  getPerformanceCategoryLabel
} from './supplierPerformanceData';

const router = useRouter();
const { toast } = useToast();
const { openStateModal, openStatusModal } = useStatusTransitionModal();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Supplier Scorecards' }];

const searchQuery = ref('');
const currentPage = ref(1);
const perPage = ref(10);
const currentSort = ref('evaluation_period_end');
const sortOrder = ref<'asc' | 'desc'>('desc');

const filterPeriod = ref('');
const filterGrade = ref('');
const filterStatus = ref('');
const filterCategory = ref('');
const filterState = ref('');
const selectedIds = ref<number[]>([]);

const sortOptions: SortOption[] = [
  { key: 'evaluation_period_end', label: 'Evaluation Period' },
  { key: 'overall_score', label: 'Overall Score' },
  { key: 'scorecard_number', label: 'Scorecard Number' }
];

const tableColumns = ref<ColumnDef[]>([
  { key: 'scorecard_number', label: 'Supplier', visible: true, sortable: true, hideable: false },
  { key: 'period_type', label: 'Period', visible: true, sortable: false },
  { key: 'window', label: 'Window', visible: true, sortable: true },
  { key: 'category', label: 'Category', visible: true, sortable: false },
  { key: 'overall_score', label: 'Score', visible: true, sortable: true },
  { key: 'grade', label: 'Grade', visible: true, sortable: false },
  { key: 'status', label: 'Status', visible: true, sortable: false },
  { key: 'state', label: 'State', visible: false, sortable: false },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const isColVisible = (key: string) =>
  tableColumns.value.find((c) => c.key === key)?.visible !== false;

const handleToggleColumn = (key: string) => {
  const col = tableColumns.value.find((c) => c.key === key);
  if (col && col.hideable !== false) col.visible = col.visible === false;
};

// Standalone Operational KPI Cards (Directly on #FAFAFA Canvas)
const kpiTotal = computed(() => supplierScorecardsStore.value.length);
const kpiPending = computed(
  () =>
    supplierScorecardsStore.value.filter((s) =>
      ['draft', 'calculated', 'reviewed'].includes(s.scorecard_status_lookup_value_id)
    ).length
);
const kpiApproved = computed(
  () =>
    supplierScorecardsStore.value.filter((s) =>
      ['approved', 'published'].includes(s.scorecard_status_lookup_value_id)
    ).length
);
const kpiActionNeeded = computed(
  () =>
    supplierScorecardsStore.value.filter((s) => getRatingBandById(s.supplier_rating_band_id)?.requires_improvement_action).length
);

const activeFilterCount = computed(
  () => [filterPeriod.value, filterGrade.value, filterStatus.value, filterCategory.value, filterState.value].filter(Boolean).length
);

const resetFilters = () => {
  filterPeriod.value = '';
  filterGrade.value = '';
  filterStatus.value = '';
  filterCategory.value = '';
  filterState.value = '';
  currentPage.value = 1;
};

const filteredItems = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const list = supplierScorecardsStore.value.filter((item) => {
    const band = getRatingBandById(item.supplier_rating_band_id);
    if (q) {
      const sup = getPerformanceSupplierLabel(item.supplier_id).toLowerCase();
      const cat = getPerformanceCategoryLabel(item.procurement_category_id).toLowerCase();
      if (!`${item.scorecard_number} ${sup} ${cat}`.toLowerCase().includes(q)) return false;
    }
    if (filterPeriod.value && item.period_type_lookup_value_id !== filterPeriod.value) return false;
    if (filterGrade.value && band?.grade_lookup_value_id !== filterGrade.value) return false;
    if (filterStatus.value && item.scorecard_status_lookup_value_id !== filterStatus.value) return false;
    if (filterCategory.value && (item.procurement_category_id || '') !== filterCategory.value) return false;
    if (filterState.value && item.state !== filterState.value) return false;
    return true;
  });

  return [...list].sort((a, b) => {
    let cmp = 0;
    if (currentSort.value === 'overall_score') cmp = a.overall_score - b.overall_score;
    else if (currentSort.value === 'scorecard_number') cmp = a.scorecard_number.localeCompare(b.scorecard_number);
    else cmp = a.evaluation_period_end.localeCompare(b.evaluation_period_end);
    return sortOrder.value === 'asc' ? cmp : -cmp;
  });
});

const paginatedItems = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredItems.value.slice(start, start + perPage.value);
});

const allSelected = computed(
  () => paginatedItems.value.length > 0 && paginatedItems.value.every((r) => selectedIds.value.includes(r.id))
);
const isPartiallySelected = computed(() => selectedIds.value.length > 0 && !allSelected.value);

const toggleAll = (checked: boolean) => {
  selectedIds.value = checked ? paginatedItems.value.map((r) => r.id) : [];
};

const toggleRow = (id: number, checked: boolean) => {
  if (checked) {
    if (!selectedIds.value.includes(id)) selectedIds.value.push(id);
  } else {
    selectedIds.value = selectedIds.value.filter((x) => x !== id);
  }
};

const bulkSetState = async (state: 'active' | 'inactive') => {
  const count = selectedIds.value.length;
  if (count === 0) return;
  const single = count === 1 ? supplierScorecardsStore.value.find((s) => s.id === selectedIds.value[0]) : undefined;
  const ok = await (state === 'inactive' ? confirmDeactivate : confirmActivate)({
    entityType: count === 1 ? 'Supplier Scorecard' : 'Supplier Scorecards',
    entityName: single ? single.scorecard_number : `${count} selected supplier scorecards`,
    count
  });
  if (!ok) return;
  supplierScorecardsStore.value.forEach((s) => {
    if (selectedIds.value.includes(s.id)) s.state = state;
  });
  toast.success(`Updated ${count} scorecard(s) to ${state}.`);
  selectedIds.value = [];
};

const bulkDelete = async () => {
  const count = selectedIds.value.length;
  const ok = await confirmDelete({
    entityType: count === 1 ? 'Supplier Scorecard' : 'Supplier Scorecards',
    entityName:
      count === 1
        ? supplierScorecardsStore.value.find((s) => s.id === selectedIds.value[0])?.scorecard_number ?? '1 selected scorecard'
        : `${count} selected supplier scorecards`,
    count
  });
  if (!ok) return;
  supplierScorecardsStore.value = supplierScorecardsStore.value.filter((s) => !selectedIds.value.includes(s.id));
  selectedIds.value = [];
  toast.warning(`Removed ${count} scorecard(s).`);
};

const getRowActions = (row: SupplierScorecardRecord): DropdownMenuItem[] => [
  {
    key: 'view',
    label: 'View',
    icon: Eye,
    onClick: () => router.push(`/procurement/scorecards/${row.id}`)
  },
  {
    key: 'edit',
    label: 'Edit',
    icon: Edit2,
    disabled: ['approved', 'published'].includes(row.scorecard_status_lookup_value_id),
    onClick: () => router.push(`/procurement/scorecards/${row.id}/edit`)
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
        entityType: 'Supplier Scorecard',
        entityName: row.scorecard_number
      });
      if (!ok) return;
      row.state = nextState;
      toast.info(`${row.scorecard_number} marked ${row.state}.`);
    }
  }
];
</script>

<template>
  <div class="scorecards-view">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- Standalone Operational KPI Cards (Directly on #FAFAFA Canvas) -->
    <div class="kpi-grid-4">
      <MetricCard label="Total Scorecards" :value="kpiTotal" subtext="Periodic evaluations" :icon="Award" :trailing-icon="true" :show-menu="false" />
      <MetricCard label="Pending Review" :value="kpiPending" subtext="Draft or calculated" :icon="Clock" :trailing-icon="true" :show-menu="false" />
      <MetricCard label="Approved & Published" :value="kpiApproved" subtext="Finalized ratings" :icon="CheckCircle2" :trailing-icon="true" :show-menu="false" />
      <MetricCard label="Needs Action" :value="kpiActionNeeded" subtext="Below threshold band" :icon="AlertTriangle" :trailing-icon="true" :show-menu="false" />
    </div>

    <AppDataTable
      title="Supplier Scorecards"
      subtitle="Weighted periodic supplier performance evaluations computed from derived delivery, quality, price, and manual KPI lines."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search scorecard..."
      :showSearch="true"
      :showFilter="true"
      :filterCount="activeFilterCount"
      :showSort="true"
      :sortOptions="sortOptions"
      v-model:currentSort="currentSort"
      v-model:sortOrder="sortOrder"
      :showColumns="true"
      :columns="tableColumns"
      :showFullscreen="true"
      :showPagination="true"
      :totalEntries="filteredItems.length"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      @toggleColumn="handleToggleColumn"
      @resetFilter="resetFilters"
    >
      <template #actions>
        <AppButton variant="primary" size="md" @click="router.push('/procurement/scorecards/create')">
          <template #icon-left><Plus :size="16" /></template>
          Create Scorecard
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect v-model="filterPeriod" label="Period Type" placeholder="All Periods" :options="[{ value: '', label: 'All Periods' }, ...scorecardPeriodTypeOptions]" clearable />
          <FormSelect v-model="filterGrade" label="Rating Grade" placeholder="All Grades" :options="[{ value: '', label: 'All Grades' }, ...scorecardGradeOptions]" clearable />
          <FormSelect v-model="filterStatus" label="Status" placeholder="All Statuses" :options="[{ value: '', label: 'All Statuses' }, ...scorecardStatusOptions]" clearable />
          <FormSelect v-model="filterCategory" label="Category" placeholder="All Categories" :options="performanceCategoryOptions" clearable />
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
              <FormCheckbox :model-value="allSelected" :indeterminate="isPartiallySelected" size="sm" @update:model-value="(v) => toggleAll(Boolean(v))">
                  <span class="sr-only">Select all scorecards</span>
                </FormCheckbox>
            </th>
            <th class="th-row-num">#</th>
            <th>
              <div class="th-name-content">

                <span>Supplier</span>
              </div>
            </th>
            <th v-if="isColVisible('period_type')">Period</th>
            <th v-if="isColVisible('window')">Window</th>
            <th v-if="isColVisible('category')">Category</th>
            <th v-if="isColVisible('overall_score')" class="th-right">Score</th>
            <th v-if="isColVisible('grade')">Grade</th>
            <th v-if="isColVisible('status')">Status</th>
            <th v-if="isColVisible('state')">State</th>
            <th class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="paginatedItems.length === 0">
            <td colspan="11" class="empty-cell">No supplier scorecards match your search or filters.</td>
          </tr>
          <tr
            v-for="(row, _rowIdx) in paginatedItems"
            :key="row.id"
            class="erp-row"
            :class="{ 'row-selected': selectedIds.includes(row.id) }"
            @click="router.push(`/procurement/scorecards/${row.id}`)"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox :model-value="selectedIds.includes(row.id)" size="sm" @update:model-value="(v) => toggleRow(row.id, Boolean(v))">
                  <span class="sr-only">Select {{ row.scorecard_number }}</span>
                </FormCheckbox>
            </td>
            <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
            <td>
              <div class="name-cell-content">
                <BaseAvatar
                  :src="getSupplierLogoUrl(row.supplier_id, getPerformanceSupplierLabel(row.supplier_id))"
                  :name="getPerformanceSupplierLabel(row.supplier_id)"
                  size="sm"
                  status="company"
                  :bordered="true"
                  :placeholder="!getSupplierLogoUrl(row.supplier_id, getPerformanceSupplierLabel(row.supplier_id))"
                />
                <div class="cell-stack">
                  <span class="cell-primary">{{ getPerformanceSupplierLabel(row.supplier_id) }}</span>
                  <span class="cell-sub">{{ row.scorecard_number }}</span>
                </div>
              </div>
            </td>
            <td v-if="isColVisible('period_type')">
              <BaseBadge :color="getPeriodTypeColor(row.period_type_lookup_value_id)" size="sm">
                {{ getPeriodTypeLabel(row.period_type_lookup_value_id) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('window')">
              <span class="cell-muted">{{ formatDisplayDateRange(row.evaluation_period_start, row.evaluation_period_end) }}</span>
            </td>
            <td v-if="isColVisible('category')">
              <span class="cell-muted">{{ getPerformanceCategoryLabel(row.procurement_category_id) }}</span>
            </td>
            <td v-if="isColVisible('overall_score')" class="td-right">
              <span class="numeric-cell">{{ row.overall_score.toFixed(1) }} / 100</span>
            </td>
            <td v-if="isColVisible('grade')">
              <BaseBadge
                :color="getScorecardGradeColor(getRatingBandById(row.supplier_rating_band_id)?.grade_lookup_value_id ?? 'satisfactory')"
                size="sm"
              >
                {{ getScorecardGradeLabel(getRatingBandById(row.supplier_rating_band_id)?.grade_lookup_value_id ?? 'satisfactory') }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('status')">
              <BaseBadge
                :color="getScorecardStatusColor(row.scorecard_status_lookup_value_id)"
                size="sm"
                clickable
                @click="openStatusModal({
                  entityType: 'Supplier Scorecard',
                  entityName: row.scorecard_number,
                  current: row.scorecard_status_lookup_value_id,
                  currentLabel: getScorecardStatusLabel(row.scorecard_status_lookup_value_id),
                  currentColor: getScorecardStatusColor(row.scorecard_status_lookup_value_id),
                  options: [
                    { value: 'draft', label: 'Draft', color: 'gray', description: 'KPI scoring in progress' },
                    { value: 'calculated', label: 'Calculated', color: 'blue', description: 'Weights & metrics computed' },
                    { value: 'reviewed', label: 'Reviewed', color: 'indigo', description: 'Committee review complete' },
                    { value: 'approved', label: 'Approved & Published', color: 'success', description: 'Publish final supplier rating' },
                    { value: 'returned', label: 'Returned', color: 'warning', description: 'Return for recalculation', requiresReason: true, reasonLabel: 'Return Reason' }
                  ],
                  onApply: (next) => { row.scorecard_status_lookup_value_id = next as any; }
                })"
              >
                {{ getScorecardStatusLabel(row.scorecard_status_lookup_value_id) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('state')">
              <BaseBadge
                :color="row.state === 'active' ? 'success' : 'gray'"
                size="sm"
                clickable
                @click="openStateModal({
                  entityType: 'Supplier Scorecard',
                  entityName: row.scorecard_number,
                  current: row.state,
                  onApply: (next) => { row.state = next; }
                })"
              >
                {{ row.state === 'active' ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>
            <td class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getRowActions(row)" minWidth="185px">
                <template #trigger="{ toggle }">
                  <button type="button" class="btn-action-dots" title="Actions" @click.stop="toggle">
                    <MoreVertical :size="18" />
                  </button>
                </template>
              </BaseDropdownMenu>
            </td>
          </tr>
        </tbody>
      </table>
    </AppDataTable>

    <TableFloatingBar
      v-if="selectedIds.length > 0"
      :selectedCount="selectedIds.length"
      :totalCount="filteredItems.length"
      :showChangeStatus="false"
      :showDuplicate="false"
      :showEdit="false"
      @selectAll="() => (selectedIds = filteredItems.map((r) => r.id))"
      @deactivate="bulkSetState('inactive')"
      @delete="bulkDelete"
      @clear="selectedIds = []"
    />
  </div>
</template>

<style scoped>
.scorecards-view { display: flex; flex-direction: column; gap: 20px; }
.kpi-grid-4 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
.filter-panel-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.filter-panel-footer { display: flex; justify-content: flex-end; margin-top: 12px; }
.erp-table { width: 100%; border-collapse: collapse; }
.erp-table th { padding: 12px 16px; text-align: left; font-size: var(--qmt-font-size-xs, 11px); font-weight: 600; color: var(--alias-color-text-tertiary, #737373); background-color: var(--alias-color-background-primary, #fafafa); border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5); white-space: nowrap; }
.erp-table td { padding: 14px 16px; font-size: var(--qmt-font-size-sm, 13px); color: var(--alias-color-text-secondary, #404040); border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5); vertical-align: middle; }
.erp-row { cursor: pointer; }
.erp-row:hover { background-color: var(--alias-color-background-primary, #fafafa); }
.erp-row:last-child td { border-bottom: none; }
.th-name-content, .name-cell-content { display: flex; align-items: center; gap: 12px; }
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border: 0; }
.th-right, .td-right { text-align: left; }
.th-actions, .td-actions { width: 64px; text-align: center; }
.cell-stack { display: flex; flex-direction: column; gap: 2px; }
.cell-primary { font-size: var(--qmt-font-size-sm, 13px); font-weight: 600; color: var(--alias-color-text-secondary, #404040); }
.cell-sub { font-size: var(--qmt-font-size-xs, 11px); color: var(--alias-color-text-tertiary, #737373); }
.cell-muted { color: var(--alias-color-text-secondary, #404040); white-space: nowrap; }
.numeric-cell { font-weight: 500; font-variant-numeric: tabular-nums; color: var(--alias-color-text-secondary, #404040); white-space: nowrap; }
.empty-cell { padding: 36px 24px; text-align: center; color: var(--alias-color-text-tertiary, #737373); font-size: var(--qmt-font-size-sm, 13px); }
.btn-action-dots { width: 32px; height: 32px; border: none; border-radius: 8px; background: transparent; color: var(--alias-color-text-tertiary, #737373); display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
.btn-action-dots:hover { background-color: var(--alias-color-background-hover, #f5f5f5); color: var(--alias-color-text-secondary, #404040); }
@media (max-width: 1024px) { .kpi-grid-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 640px) { .kpi-grid-4, .filter-panel-grid { grid-template-columns: 1fr; } }
</style>
