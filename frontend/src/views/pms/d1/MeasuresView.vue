<script setup lang="ts">
import { isMeasureOnScorecard } from '../scorecardData';
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus,
  BarChart3,
  TrendingUp,
  Activity,
  FileCheck2,
  MoreVertical,
  Eye,
  Edit2,
  CopyPlus,
  Check,
  X,
  Trash2,
  ArrowUp,
  ArrowDown
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../../components/common/ui/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../../components/common/tables/AppDataTable.vue';
import BaseBadge from '../../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../../components/common/overlays/BaseDropdownMenu.vue';
import FormCheckbox from '../../../components/common/forms/FormCheckbox.vue';
import FormEntitySelect from '../../../components/common/forms/FormEntitySelect.vue';
import FormSelect from '../../../components/common/forms/FormSelect.vue';
import MetricCard from '../../../components/common/ui/MetricCard.vue';
import TableFloatingBar from '../../../components/common/tables/TableFloatingBar.vue';
import { useToast } from '../../../composables/useToast';
import { useConfirmDelete } from '../../../composables/useConfirmDelete';
import { useStatusTransitionModal } from '../../../composables/useStatusTransitionModal';
import { formatDisplayDate } from '../../../utils/dateFormat';
import {
  getD1EntityName,
  getD1EntityOptions,
  humanizeCode,
  stateFilterOptions
} from './d1Shared';
import { scoringMethodOptions } from './pmsFrameworkData';
import {
  measuresStore,
  indicatorTypeOptions,
  measureUnitOptions,
  polarityOptions,
  measureFrequencyOptions,
  getPolarityColor,
  supersedeMeasureVersion,
  type MeasureRecord
} from './measuresData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStateModal } = useStatusTransitionModal();

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Measure Dictionary' }];

const searchQuery = ref('');
const filterEntity = ref('');
const filterIndicator = ref('');
const filterUnit = ref('');
const filterPolarity = ref('');
const filterFrequency = ref('');
const filterScoring = ref('');
const filterState = ref('');
const sortKey = ref('name');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);

watch(
  [searchQuery, filterEntity, filterIndicator, filterUnit, filterPolarity, filterFrequency, filterScoring, filterState],
  () => {
    currentPage.value = 1;
  }
);

const columns = ref<ColumnDef[]>([
  { key: 'name', label: 'Measure Name', visible: true, sortable: true, hideable: false },
  { key: 'entity', label: 'Entity', visible: true, sortable: true },
  { key: 'indicator', label: 'Type', visible: true, sortable: true },
  { key: 'unit', label: 'Unit', visible: true, sortable: true },
  { key: 'polarity', label: 'Polarity', visible: true, sortable: true },
  { key: 'frequency', label: 'Frequency', visible: true, sortable: true },
  { key: 'scoring', label: 'Scoring', visible: true, sortable: false },
  { key: 'effective', label: 'Effective', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: false, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'name', label: 'Measure Name' },
  { key: 'entity', label: 'Entity' },
  { key: 'indicator', label: 'Indicator Type' },
  { key: 'unit', label: 'Unit' },
  { key: 'polarity', label: 'Polarity' },
  { key: 'frequency', label: 'Frequency' },
  { key: 'effective', label: 'Effective From' },
  { key: 'state', label: 'State' }
];

const isColVisible = (key: string) => columns.value.find((c) => c.key === key)?.visible ?? true;
const visibleColCount = computed(() => columns.value.filter((c) => c.visible).length);

const activeFilterCount = computed(() =>
  [filterEntity.value, filterIndicator.value, filterUnit.value, filterPolarity.value, filterFrequency.value, filterScoring.value, filterState.value].filter(Boolean).length
);

const totalCount = computed(() => measuresStore.value.length);
const lagCount = computed(() => measuresStore.value.filter((m) => m.indicator_type === 'lag').length);
const leadCount = computed(() => measuresStore.value.filter((m) => m.indicator_type === 'lead').length);
const evidenceCount = computed(() => measuresStore.value.filter((m) => m.requires_evidence).length);

const filteredRows = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return measuresStore.value
    .filter((row) => {
      if (filterEntity.value && String(row.entity_id) !== filterEntity.value) return false;
      if (filterIndicator.value && row.indicator_type !== filterIndicator.value) return false;
      if (filterUnit.value && row.unit !== filterUnit.value) return false;
      if (filterPolarity.value && row.polarity !== filterPolarity.value) return false;
      if (filterFrequency.value && row.frequency !== filterFrequency.value) return false;
      if (filterScoring.value && row.scoring_method !== filterScoring.value) return false;
      if (filterState.value && row.state !== filterState.value) return false;
      if (
        q &&
        !`${row.name} ${row.code} ${row.data_source} ${getD1EntityName(row.entity_id)}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortKey.value === 'entity') return getD1EntityName(a.entity_id).localeCompare(getD1EntityName(b.entity_id)) * dir;
      if (sortKey.value === 'indicator') return a.indicator_type.localeCompare(b.indicator_type) * dir;
      if (sortKey.value === 'unit') return a.unit.localeCompare(b.unit) * dir;
      if (sortKey.value === 'polarity') return a.polarity.localeCompare(b.polarity) * dir;
      if (sortKey.value === 'frequency') return a.frequency.localeCompare(b.frequency) * dir;
      if (sortKey.value === 'effective') return a.effective_from.localeCompare(b.effective_from) * dir;
      if (sortKey.value === 'state') return a.state.localeCompare(b.state) * dir;
      return a.name.localeCompare(b.name) * dir;
    });
});

const pagedRows = computed(() =>
  filteredRows.value.slice((currentPage.value - 1) * perPage.value, currentPage.value * perPage.value)
);

const isAllSelected = computed(
  () => pagedRows.value.length > 0 && pagedRows.value.every((r) => selectedRowIds.value.includes(r.id))
);
const isPartialSelected = computed(
  () => pagedRows.value.some((r) => selectedRowIds.value.includes(r.id)) && !isAllSelected.value
);

function toggleSelectAll(checked: boolean) {
  const pageIds = new Set(pagedRows.value.map((r) => r.id));
  if (checked) {
    selectedRowIds.value = Array.from(new Set([...selectedRowIds.value, ...pageIds]));
  } else {
    selectedRowIds.value = selectedRowIds.value.filter((id) => !pageIds.has(id));
  }
}

function toggleRow(id: number, checked: boolean) {
  if (checked && !selectedRowIds.value.includes(id)) selectedRowIds.value.push(id);
  else if (!checked) selectedRowIds.value = selectedRowIds.value.filter((x) => x !== id);
}

function handleSort(key: string) {
  if (sortKey.value === key) sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  else {
    sortKey.value = key;
    sortOrder.value = 'asc';
  }
}

function handleToggleColumn(key: string) {
  const col = columns.value.find((c) => c.key === key);
  if (col && col.hideable !== false) col.visible = !col.visible;
}

function resetFilters() {
  searchQuery.value = '';
  filterEntity.value = '';
  filterIndicator.value = '';
  filterUnit.value = '';
  filterPolarity.value = '';
  filterFrequency.value = '';
  filterScoring.value = '';
  filterState.value = '';
}

function handleStateToggle(row: MeasureRecord) {
  openStateModal({
    entityType: 'Measure',
    entityName: row.name,
    current: row.state,
    onApply: (next) => {
      row.state = next;
      toast.success(`"${row.name}" is now ${next === 'active' ? 'Active' : 'Inactive'}.`);
    }
  });
}

function handleSupersede(row: MeasureRecord) {
  const newId = supersedeMeasureVersion(row);
  toast.success(`Created succeeding definition for "${row.name}".`);
  router.push(`/pms/measures/${newId}/edit`);
}

async function toggleState(row: MeasureRecord) {
  if (row.state === 'active') {
    const ok = await confirmDeactivate({ entityType: 'Measure', entityName: row.name });
    if (!ok) return;
    row.state = 'inactive';
  } else {
    const ok = await confirmActivate({ entityType: 'Measure', entityName: row.name });
    if (!ok) return;
    row.state = 'active';
  }
  toast.success(`"${row.name}" is now ${row.state === 'active' ? 'Active' : 'Inactive'}.`);
}

async function handleDelete(row: MeasureRecord) {
  if (row.superseded_by_id) {
    toast.warning('Superseded historical definitions cannot be deleted.');
    return;
  }
  if (isMeasureOnScorecard(row.id)) {
    toast.warning(`"${row.name}" is used on a scorecard. Deactivate it instead.`);
    return;
  }
  const ok = await confirmDelete({ entityType: 'Measure', entityName: row.name, count: 1 });
  if (!ok) return;
  measuresStore.value = measuresStore.value.filter((m) => m.id !== row.id);
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== row.id);
  toast.success(`Deleted "${row.name}".`);
}

async function handleBulkDelete() {
  const removable = measuresStore.value.filter(
    (m) =>
      selectedRowIds.value.includes(m.id) && !m.superseded_by_id && !isMeasureOnScorecard(m.id)
  );
  if (!removable.length) {
    toast.warning('Superseded measures and measures used on a scorecard cannot be deleted.');
    return;
  }
  const ok = await confirmDelete({ entityType: 'Measure', entityName: 'selected measures', count: removable.length });
  if (!ok) return;
  const ids = new Set(removable.map((r) => r.id));
  measuresStore.value = measuresStore.value.filter((m) => !ids.has(m.id));
  selectedRowIds.value = [];
  toast.success(`Deleted ${removable.length} measure(s).`);
}

function getActions(row: MeasureRecord): DropdownMenuItem[] {
  return [
    { key: 'view', label: 'View', icon: Eye, onClick: () => router.push(`/pms/measures/${row.id}`) },
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      disabled: Boolean(row.superseded_by_id),
      onClick: () => router.push(`/pms/measures/${row.id}/edit`)
    },
    {
      key: 'supersede',
      label: 'Supersede Version',
      icon: CopyPlus,
      disabled: Boolean(row.superseded_by_id),
      onClick: () => handleSupersede(row)
    },
    { key: 'div-s', divider: true },
    {
      key: 'state',
      label: row.state === 'active' ? 'Deactivate' : 'Activate',
      icon: row.state === 'active' ? X : Check,
      onClick: () => toggleState(row)
    },
    { key: 'div-d', divider: true },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      disabled: Boolean(row.superseded_by_id),
      onClick: () => handleDelete(row)
    }
  ];
}
</script>

<template>
  <div class="d1-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <div class="d1-metrics-grid">
      <MetricCard label="Total Measures" :value="totalCount" subtext="KPI dictionary entries" :icon="BarChart3" iconTone="brand" :trailing-icon="true" :show-menu="false" />
      <MetricCard label="Lag Indicators" :value="lagCount" subtext="Outcome results" :icon="TrendingUp" iconTone="indigo" :trailing-icon="true" :show-menu="false" />
      <MetricCard label="Lead Indicators" :value="leadCount" subtext="Performance drivers" :icon="Activity" iconTone="purple" :trailing-icon="true" :show-menu="false" />
      <MetricCard label="Evidence Required" :value="evidenceCount" subtext="Document-verified" :icon="FileCheck2" iconTone="success" :trailing-icon="true" :show-menu="false" />
    </div>

    <AppDataTable
      title="Measure Dictionary"
      subtitle="Effective-dated KPI definitions, scoring formulas, collection rules, and default accountability chains."
      searchPlaceholder="Search measure..."
      :searchQuery="searchQuery"
      @update:searchQuery="searchQuery = $event"
      :showFilter="true"
      :filterCount="activeFilterCount"
      :showSort="true"
      :sortOptions="sortOptions"
      :currentSort="sortKey"
      :sortOrder="sortOrder"
      @update:currentSort="sortKey = $event"
      @update:sortOrder="sortOrder = $event"
      :columns="columns"
      @toggleColumn="handleToggleColumn"
      @resetFilter="resetFilters"
      :totalEntries="filteredRows.length"
      :currentPage="currentPage"
      :perPage="perPage"
      @update:currentPage="currentPage = $event"
      @update:perPage="perPage = $event"
    >
      <template #actions>
        <AppButton variant="primary" size="md" @click="router.push('/pms/measures/create')">
          <template #icon-left><Plus :size="15" /></template>
          Create Measure
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="d1-filter-grid">
          <FormEntitySelect v-model="filterEntity" label="Entity" placeholder="Select Entity" :options="getD1EntityOptions()" :ignore-permission-lock="true" :teleport="true" clearable />
          <FormSelect v-model="filterIndicator" label="Indicator Type" placeholder="Select Type" :options="indicatorTypeOptions" :teleport="true" clearable />
          <FormSelect v-model="filterUnit" label="Unit" placeholder="Select Unit" :options="measureUnitOptions" :teleport="true" clearable />
          <FormSelect v-model="filterPolarity" label="Polarity" placeholder="Select Polarity" :options="polarityOptions" :teleport="true" clearable />
          <FormSelect v-model="filterFrequency" label="Frequency" placeholder="Select Frequency" :options="measureFrequencyOptions" :teleport="true" clearable />
          <FormSelect v-model="filterScoring" label="Scoring" placeholder="Select Method" :options="scoringMethodOptions" :teleport="true" clearable />
          <FormSelect v-model="filterState" label="State" placeholder="Select State" :options="stateFilterOptions" :teleport="true" clearable />
        </div>
      </template>

      <div class="d1-table-wrap">
        <table class="d1-table">
          <thead>
            <tr>
              <th class="th-checkbox">
                <FormCheckbox :modelValue="isAllSelected" :indeterminate="isPartialSelected" size="sm" @update:modelValue="(v) => toggleSelectAll(Boolean(v))" />
              </th>
              <th class="th-row-num">#</th>
              <th class="d1-th-lead d1-th-sortable" @click="handleSort('name')">
                <div class="d1-lead-wrap">
                  <span class="d1-th-inner">
                    Measure Name
                    <ArrowUp v-if="sortKey === 'name' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                    <ArrowDown v-else-if="sortKey === 'name' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                  </span>
                </div>
              </th>
              <th v-if="isColVisible('entity')" class="d1-th-sortable" @click="handleSort('entity')">
                <span class="d1-th-inner">
                  Entity
                  <ArrowUp v-if="sortKey === 'entity' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'entity' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('indicator')" class="d1-th-sortable" @click="handleSort('indicator')">
                <span class="d1-th-inner">
                  Type
                  <ArrowUp v-if="sortKey === 'indicator' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'indicator' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('unit')" class="d1-th-sortable" @click="handleSort('unit')">
                <span class="d1-th-inner">
                  Unit
                  <ArrowUp v-if="sortKey === 'unit' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'unit' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('polarity')" class="d1-th-sortable" @click="handleSort('polarity')">
                <span class="d1-th-inner">
                  Polarity
                  <ArrowUp v-if="sortKey === 'polarity' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'polarity' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('frequency')" class="d1-th-sortable" @click="handleSort('frequency')">
                <span class="d1-th-inner">
                  Frequency
                  <ArrowUp v-if="sortKey === 'frequency' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'frequency' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('scoring')">Scoring</th>
              <th v-if="isColVisible('effective')" class="d1-th-sortable" @click="handleSort('effective')">
                <span class="d1-th-inner">
                  Effective
                  <ArrowUp v-if="sortKey === 'effective' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'effective' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('state')" class="d1-th-sortable" @click="handleSort('state')">
                <span class="d1-th-inner">
                  State
                  <ArrowUp v-if="sortKey === 'state' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'state' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th class="d1-th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!pagedRows.length"><td :colspan="visibleColCount + 2" class="d1-empty-row">No measures match the current filters.</td></tr>
            <tr v-for="(row, rowIndex) in pagedRows" :key="row.id" class="d1-row-clickable" @click="router.push(`/pms/measures/${row.id}`)">
              <td class="td-checkbox" @click.stop>
                <FormCheckbox :modelValue="selectedRowIds.includes(row.id)" size="sm" @update:modelValue="(v) => toggleRow(row.id, Boolean(v))" />
              </td>
              <td class="td-row-num tabular-nums">{{ (currentPage - 1) * perPage + rowIndex + 1 }}</td>
              <td class="d1-td-lead" @click.stop>
                <div class="d1-lead-wrap">
                  <div class="d1-cell-stack">
                    <span class="d1-cell-primary d1-cell-primary--link" @click="router.push(`/pms/measures/${row.id}`)">{{ row.name }}</span>
                    <span class="d1-cell-sub">{{ row.code }}{{ row.is_diagnostic ? ' · Diagnostic' : '' }}{{ row.superseded_by_id ? ' · Superseded' : '' }}</span>
                  </div>
                </div>
              </td>
              <td v-if="isColVisible('entity')">{{ getD1EntityName(row.entity_id) }}</td>
              <td v-if="isColVisible('indicator')">
                <BaseBadge :color="row.indicator_type === 'lag' ? 'indigo' : 'purple'" size="sm">{{ humanizeCode(row.indicator_type) }}</BaseBadge>
              </td>
              <td v-if="isColVisible('unit')">{{ row.unit === 'currency' ? `${row.currency || 'ETB'}` : humanizeCode(row.unit) }}</td>
              <td v-if="isColVisible('polarity')">
                <BaseBadge :color="getPolarityColor(row.polarity)" size="sm">{{ humanizeCode(row.polarity) }}</BaseBadge>
              </td>
              <td v-if="isColVisible('frequency')">{{ humanizeCode(row.frequency) }}</td>
              <td v-if="isColVisible('scoring')">{{ humanizeCode(row.scoring_method) }}</td>
              <td v-if="isColVisible('effective')" class="d1-tabular">{{ formatDisplayDate(row.effective_from) }}</td>
              <td v-if="isColVisible('state')" @click.stop>
                <BaseBadge clickable :color="row.state === 'active' ? 'success' : 'gray'" size="sm" @click="handleStateToggle(row)">
                  {{ row.state === 'active' ? 'Active' : 'Inactive' }}
                </BaseBadge>
              </td>
              <td class="d1-td-actions" @click.stop>
                <BaseDropdownMenu :items="getActions(row)" align="right">
                  <template #trigger="{ toggle }">
                    <button type="button" class="d1-btn-dots" aria-label="Row actions" @click.stop="toggle">
                      <MoreVertical :size="18" />
                    </button>
                  </template>
                </BaseDropdownMenu>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </AppDataTable>

    <TableFloatingBar
      :show="selectedRowIds.length > 0"
      :selectedCount="selectedRowIds.length"
      :totalCount="filteredRows.length"
      :showChangeStatus="false"
      :showActivate="false"
      :showDuplicate="false"
      :showEdit="false"
      :showExport="false"
      :showMore="false"
      @selectAll="selectedRowIds = filteredRows.map((r) => r.id)"
      @clear="selectedRowIds = []"
      @delete="handleBulkDelete"
    />
  </div>
</template>

<style scoped src="./d1Styles.css"></style>
