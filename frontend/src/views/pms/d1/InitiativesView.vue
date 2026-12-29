<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus,
  Briefcase,
  PlayCircle,
  CheckCircle2,
  AlertTriangle,
  MoreVertical,
  Eye,
  Edit2,
  Check,
  X,
  Trash2,
  ArrowUp,
  ArrowDown
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../../components/common/ui/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../../components/common/tables/AppDataTable.vue';
import BaseAlert from '../../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../../components/common/overlays/BaseDropdownMenu.vue';
import FormCheckbox from '../../../components/common/forms/FormCheckbox.vue';
import FormEntitySelect from '../../../components/common/forms/FormEntitySelect.vue';
import FormSelect from '../../../components/common/forms/FormSelect.vue';
import MetricCard from '../../../components/common/ui/MetricCard.vue';
import MoneyValue from '../../../components/common/ui/MoneyValue.vue';
import TableFloatingBar from '../../../components/common/tables/TableFloatingBar.vue';
import { useToast } from '../../../composables/useToast';
import { useConfirmDelete } from '../../../composables/useConfirmDelete';
import { useStatusTransitionModal } from '../../../composables/useStatusTransitionModal';
import { formatDisplayDateRange } from '../../../utils/dateFormat';
import {
  getD1EntityName,
  getD1EntityOptions,
  humanizeCode,
  stateFilterOptions
} from './d1Shared';
import { strategicPlansStore, getStrategicPlanName } from './strategyData';
import {
  initiativesStore,
  initiativeObjectiveLinksStore,
  initiativeTypeOptions,
  initiativeStateOptions,
  initiativeOriginOptions,
  initiativeCutImpactOptions,
  INITIATIVE_STATE_TRANSITIONS,
  getInitiativeBudgetTotal,
  getInitiativeStateColor,
  type InitiativeState,
  type StrategicInitiativeRecord
} from './measuresData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Initiatives' }];

const searchQuery = ref('');
const filterEntity = ref('');
const filterPlan = ref('');
const filterType = ref('');
const filterOrigin = ref('');
const filterCutImpact = ref('');
const filterStatus = ref('');
const filterState = ref('');
const sortKey = ref('priority');
const sortOrder = ref<'asc' | 'desc'>('desc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);

watch(
  [searchQuery, filterEntity, filterPlan, filterType, filterOrigin, filterCutImpact, filterStatus, filterState],
  () => {
    currentPage.value = 1;
  }
);

const columns = ref<ColumnDef[]>([
  { key: 'name', label: 'Initiative Name', visible: true, sortable: true, hideable: false },
  { key: 'plan', label: 'Strategic Plan', visible: true, sortable: false },
  { key: 'type', label: 'Type', visible: true, sortable: true },
  { key: 'priority', label: 'Priority', visible: true, sortable: true },
  { key: 'progress', label: 'Progress', visible: true, sortable: true },
  { key: 'budget', label: 'Requested Budget', visible: true, sortable: true },
  { key: 'timeline', label: 'Timeline', visible: true, sortable: false },
  { key: 'status', label: 'Status', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: false, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'priority', label: 'Priority Score' },
  { key: 'name', label: 'Initiative Name' },
  { key: 'type', label: 'Type' },
  { key: 'progress', label: 'Progress (%)' },
  { key: 'budget', label: 'Requested Budget' },
  { key: 'status', label: 'Status' },
  { key: 'state', label: 'State' }
];

const planOptions = computed(() =>
  strategicPlansStore.value.map((p) => ({ value: String(p.id), label: `${p.name} (${p.code})` }))
);

const isColVisible = (key: string) => columns.value.find((c) => c.key === key)?.visible ?? true;
const visibleColCount = computed(() => columns.value.filter((c) => c.visible).length);

const activeFilterCount = computed(() =>
  [filterEntity.value, filterPlan.value, filterType.value, filterOrigin.value, filterCutImpact.value, filterStatus.value, filterState.value].filter(Boolean).length
);

const unlinkedInitiatives = computed(() => {
  const linked = new Set(initiativeObjectiveLinksStore.value.map((l) => l.strategic_initiative_id));
  return initiativesStore.value.filter(
    (i) => !linked.has(i.id) && i.initiative_state !== 'eliminated' && i.initiative_state !== 'cancelled'
  );
});

const totalCount = computed(() => initiativesStore.value.length);
const activeExecCount = computed(() => initiativesStore.value.filter((i) => i.initiative_state === 'in_progress').length);
const approvedCount = computed(() => initiativesStore.value.filter((i) => i.initiative_state === 'approved' || i.initiative_state === 'completed').length);

const filteredRows = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return initiativesStore.value
    .filter((row) => {
      if (filterEntity.value && String(row.entity_id) !== filterEntity.value) return false;
      if (filterPlan.value && String(row.strategic_plan_id) !== filterPlan.value) return false;
      if (filterType.value && row.initiative_type !== filterType.value) return false;
      if (filterOrigin.value && (row.origin || '') !== filterOrigin.value) return false;
      if (filterCutImpact.value && (row.cut_impact || '') !== filterCutImpact.value) return false;
      if (filterStatus.value && row.initiative_state !== filterStatus.value) return false;
      if (filterState.value && row.state !== filterState.value) return false;
      if (
        q &&
        !`${row.name} ${row.code} ${getD1EntityName(row.entity_id)} ${getStrategicPlanName(row.strategic_plan_id)}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortKey.value === 'name') return a.name.localeCompare(b.name) * dir;
      if (sortKey.value === 'type') return a.initiative_type.localeCompare(b.initiative_type) * dir;
      if (sortKey.value === 'progress') return (a.progress_percent - b.progress_percent) * dir;
      if (sortKey.value === 'budget') return (getInitiativeBudgetTotal(a.id) - getInitiativeBudgetTotal(b.id)) * dir;
      if (sortKey.value === 'status') return a.initiative_state.localeCompare(b.initiative_state) * dir;
      if (sortKey.value === 'state') return a.state.localeCompare(b.state) * dir;
      return ((a.priority_score ?? -1) - (b.priority_score ?? -1)) * dir;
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
  if (checked) selectedRowIds.value = Array.from(new Set([...selectedRowIds.value, ...pageIds]));
  else selectedRowIds.value = selectedRowIds.value.filter((id) => !pageIds.has(id));
}

function toggleRow(id: number, checked: boolean) {
  if (checked && !selectedRowIds.value.includes(id)) selectedRowIds.value.push(id);
  else if (!checked) selectedRowIds.value = selectedRowIds.value.filter((x) => x !== id);
}

function handleSort(key: string) {
  if (sortKey.value === key) sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  else {
    sortKey.value = key;
    sortOrder.value = key === 'priority' ? 'desc' : 'asc';
  }
}

function handleToggleColumn(key: string) {
  const col = columns.value.find((c) => c.key === key);
  if (col && col.hideable !== false) col.visible = !col.visible;
}

function resetFilters() {
  searchQuery.value = '';
  filterEntity.value = '';
  filterPlan.value = '';
  filterType.value = '';
  filterOrigin.value = '';
  filterCutImpact.value = '';
  filterStatus.value = '';
  filterState.value = '';
}

function handleStatusTransition(row: StrategicInitiativeRecord) {
  const allowedNext = INITIATIVE_STATE_TRANSITIONS[row.initiative_state] || [];
  if (!allowedNext.length) {
    toast.info(`"${row.name}" is in a terminal state (${humanizeCode(row.initiative_state)}).`);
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

function handleStateToggle(row: StrategicInitiativeRecord) {
  openStateModal({
    entityType: 'Initiative',
    entityName: row.name,
    current: row.state,
    onApply: (next) => {
      row.state = next;
      toast.success(`"${row.name}" is now ${next === 'active' ? 'Active' : 'Inactive'}.`);
    }
  });
}

async function toggleState(row: StrategicInitiativeRecord) {
  if (row.state === 'active') {
    const ok = await confirmDeactivate({ entityType: 'Initiative', entityName: row.name });
    if (!ok) return;
    row.state = 'inactive';
  } else {
    const ok = await confirmActivate({ entityType: 'Initiative', entityName: row.name });
    if (!ok) return;
    row.state = 'active';
  }
  toast.success(`"${row.name}" is now ${row.state === 'active' ? 'Active' : 'Inactive'}.`);
}

async function handleDelete(row: StrategicInitiativeRecord) {
  if (row.initiative_state === 'in_progress' || row.initiative_state === 'completed') {
    toast.warning('In-progress or completed initiatives cannot be deleted.');
    return;
  }
  const ok = await confirmDelete({ entityType: 'Initiative', entityName: row.name, count: 1 });
  if (!ok) return;
  initiativesStore.value = initiativesStore.value.filter((i) => i.id !== row.id);
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== row.id);
  toast.success(`Deleted "${row.name}".`);
}

async function handleBulkDelete() {
  const removable = initiativesStore.value.filter(
    (i) => selectedRowIds.value.includes(i.id) && i.initiative_state !== 'in_progress' && i.initiative_state !== 'completed'
  );
  if (!removable.length) {
    toast.warning('Selected initiatives are in progress or completed.');
    return;
  }
  const ok = await confirmDelete({ entityType: 'Initiative', entityName: 'selected initiatives', count: removable.length });
  if (!ok) return;
  const ids = new Set(removable.map((r) => r.id));
  initiativesStore.value = initiativesStore.value.filter((i) => !ids.has(i.id));
  selectedRowIds.value = [];
  toast.success(`Deleted ${removable.length} initiative(s).`);
}

function getActions(row: StrategicInitiativeRecord): DropdownMenuItem[] {
  const locked = row.initiative_state === 'completed' || row.initiative_state === 'cancelled' || row.initiative_state === 'eliminated';
  return [
    { key: 'view', label: 'View', icon: Eye, onClick: () => router.push(`/pms/initiatives/${row.id}`) },
    { key: 'edit', label: 'Edit', icon: Edit2, disabled: locked, onClick: () => router.push(`/pms/initiatives/${row.id}/edit`) },
    { key: 'div-s', divider: true },
    { key: 'state', label: row.state === 'active' ? 'Deactivate' : 'Activate', icon: row.state === 'active' ? X : Check, onClick: () => toggleState(row) },
    { key: 'div-d', divider: true },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      disabled: row.initiative_state === 'in_progress' || row.initiative_state === 'completed',
      onClick: () => handleDelete(row)
    }
  ];
}
</script>

<template>
  <div class="d1-page">
    <!-- Clean standalone breadcrumb — zero floating dropdowns -->
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- Single-table directory (no top tabs) -> 4 bare MetricCards directly on canvas -->
    <div class="d1-metrics-grid">
      <MetricCard label="Initiatives" :value="totalCount" subtext="Portfolio entries" :icon="Briefcase" iconTone="brand" :trailing-icon="true" :show-menu="false" />
      <MetricCard label="In Progress" :value="activeExecCount" subtext="Currently executing" :icon="PlayCircle" iconTone="indigo" :trailing-icon="true" :show-menu="false" />
      <MetricCard label="Approved / Done" :value="approvedCount" subtext="Funded or delivered" :icon="CheckCircle2" iconTone="success" :trailing-icon="true" :show-menu="false" />
      <MetricCard
        label="Unlinked Candidates"
        :value="unlinkedInitiatives.length"
        subtext="No objective linked"
        :icon="AlertTriangle"
        :iconTone="unlinkedInitiatives.length > 0 ? 'warning' : 'success'"
        :trailing-icon="true"
        :show-menu="false"
      />
    </div>

    <!-- Alert banner strictly ON TOP of AppDataTable -->
    <BaseAlert
      v-if="unlinkedInitiatives.length > 0"
      type="subtle"
      status="warning"
      title="Initiatives without linked objectives"
      :description="`${unlinkedInitiatives.length} initiative(s) support no strategic objective and are candidates for elimination.`"
    >
      <template #title-badge>
        <BaseBadge color="warning" size="sm">{{ unlinkedInitiatives.length }} Review</BaseBadge>
      </template>
    </BaseAlert>

    <AppDataTable
      title="Strategic Initiatives"
      subtitle="Programmes, projects, reforms, budgets, milestones, resource requirements, and weighted priority rankings."
      searchPlaceholder="Search initiative..."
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
        <AppButton variant="primary" size="md" @click="router.push('/pms/initiatives/create')">
          <template #icon-left><Plus :size="15" /></template>
          Create Initiative
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="d1-filter-grid">
          <FormEntitySelect v-model="filterEntity" label="Entity" placeholder="Select Entity" :options="getD1EntityOptions()" :ignore-permission-lock="true" :teleport="true" clearable />
          <FormSelect v-model="filterPlan" label="Strategic Plan" placeholder="Select Plan" :options="planOptions" :teleport="true" clearable />
          <FormSelect v-model="filterType" label="Type" placeholder="Select Type" :options="initiativeTypeOptions" :teleport="true" clearable />
          <FormSelect v-model="filterOrigin" label="Origin" placeholder="Select Origin" :options="initiativeOriginOptions" :teleport="true" clearable />
          <FormSelect v-model="filterCutImpact" label="Cut Impact" placeholder="Select Impact" :options="initiativeCutImpactOptions" :teleport="true" clearable />
          <FormSelect v-model="filterStatus" label="Status" placeholder="Select Status" :options="initiativeStateOptions" :teleport="true" clearable />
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
                    Initiative Name
                    <ArrowUp v-if="sortKey === 'name' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                    <ArrowDown v-else-if="sortKey === 'name' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                  </span>
                </div>
              </th>
              <th v-if="isColVisible('plan')">Strategic Plan</th>
              <th v-if="isColVisible('type')" class="d1-th-sortable" @click="handleSort('type')">
                <span class="d1-th-inner">
                  Type
                  <ArrowUp v-if="sortKey === 'type' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'type' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('priority')" class="d1-th-sortable" @click="handleSort('priority')">
                <span class="d1-th-inner">
                  Priority
                  <ArrowUp v-if="sortKey === 'priority' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'priority' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('progress')" class="d1-th-sortable" @click="handleSort('progress')">
                <span class="d1-th-inner">
                  Progress
                  <ArrowUp v-if="sortKey === 'progress' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'progress' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('budget')" class="d1-th-sortable" @click="handleSort('budget')">
                <span class="d1-th-inner">
                  Requested Budget
                  <ArrowUp v-if="sortKey === 'budget' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'budget' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('timeline')">Timeline</th>
              <th v-if="isColVisible('status')" class="d1-th-sortable" @click="handleSort('status')">
                <span class="d1-th-inner">
                  Status
                  <ArrowUp v-if="sortKey === 'status' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'status' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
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
            <tr v-if="!pagedRows.length"><td :colspan="visibleColCount + 2" class="d1-empty-row">No initiatives match the current filters.</td></tr>
            <tr v-for="(row, rowIndex) in pagedRows" :key="row.id" class="d1-row-clickable" @click="router.push(`/pms/initiatives/${row.id}`)">
              <td class="td-checkbox" @click.stop>
                <FormCheckbox :modelValue="selectedRowIds.includes(row.id)" size="sm" @update:modelValue="(v) => toggleRow(row.id, Boolean(v))" />
              </td>
              <td class="td-row-num tabular-nums">{{ (currentPage - 1) * perPage + rowIndex + 1 }}</td>
              <td class="d1-td-lead" @click.stop>
                <div class="d1-lead-wrap">
                  <div class="d1-cell-stack">
                    <span class="d1-cell-primary d1-cell-primary--link" @click="router.push(`/pms/initiatives/${row.id}`)">{{ row.name }}</span>
                    <span class="d1-cell-sub">{{ row.code }} · {{ getD1EntityName(row.entity_id) }}</span>
                  </div>
                </div>
              </td>
              <td v-if="isColVisible('plan')">{{ getStrategicPlanName(row.strategic_plan_id) }}</td>
              <td v-if="isColVisible('type')"><BaseBadge color="indigo" size="sm">{{ humanizeCode(row.initiative_type) }}</BaseBadge></td>
              <td v-if="isColVisible('priority')" class="d1-tabular">{{ row.priority_score !== null ? row.priority_score.toFixed(2) : '—' }}</td>
              <td v-if="isColVisible('progress')" class="d1-tabular">{{ row.progress_percent }}%</td>
              <td v-if="isColVisible('budget')">
                <MoneyValue v-if="getInitiativeBudgetTotal(row.id) > 0" :amount="getInitiativeBudgetTotal(row.id)" :currency="row.currency || 'ETB'" />
                <span v-else>—</span>
              </td>
              <td v-if="isColVisible('timeline')" class="d1-tabular">{{ row.start_date && row.end_date ? formatDisplayDateRange(row.start_date, row.end_date) : '—' }}</td>
              <td v-if="isColVisible('status')" @click.stop>
                <BaseBadge clickable :color="getInitiativeStateColor(row.initiative_state)" size="sm" :dot="true" @click="handleStatusTransition(row)">
                  {{ humanizeCode(row.initiative_state) }}
                </BaseBadge>
              </td>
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
