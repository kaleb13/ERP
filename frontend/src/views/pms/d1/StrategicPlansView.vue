<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus,
  FileText,
  CheckCircle2,
  ShieldCheck,
  Clock,
  MoreVertical,
  Eye,
  Edit2,
  CopyPlus,
  Check,
  X,
  ArrowUp,
  ArrowDown,
  Trash2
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
import { frameworksStore, getFrameworkName } from './pmsFrameworkData';
import {
  strategicPlansStore,
  planStateOptions,
  valueDisciplineOptions,
  PLAN_STATE_TRANSITIONS,
  getPlanStateColor,
  cloneStrategicPlanRevision,
  type StrategicPlanRecord,
  type StrategicPlanState
} from './strategyData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Strategic Plans' }];

const searchQuery = ref('');
const filterEntity = ref('');
const filterFramework = ref('');
const filterDiscipline = ref('');
const filterPlanState = ref('');
const filterState = ref('');
const sortKey = ref('name');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);

watch([searchQuery, filterEntity, filterFramework, filterDiscipline, filterPlanState, filterState], () => {
  currentPage.value = 1;
});

const columns = ref<ColumnDef[]>([
  { key: 'name', label: 'Plan Name', visible: true, sortable: true, hideable: false },
  { key: 'entity', label: 'Entity', visible: true, sortable: true },
  { key: 'framework', label: 'Framework', visible: true, sortable: false },
  { key: 'period', label: 'Period', visible: true, sortable: true },
  { key: 'discipline', label: 'Discipline', visible: true, sortable: false },
  { key: 'budget', label: 'Budget Ceiling', visible: true, sortable: true },
  { key: 'status', label: 'Status', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: false, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'name', label: 'Plan Name' },
  { key: 'entity', label: 'Entity' },
  { key: 'period', label: 'Period Start' },
  { key: 'budget', label: 'Budget Ceiling' },
  { key: 'status', label: 'Status' },
  { key: 'state', label: 'State' }
];

const frameworkOptions = computed(() =>
  frameworksStore.map((f) => ({ value: String(f.id), label: `${f.name} (v${f.version})` }))
);

const isColVisible = (key: string) => columns.value.find((c) => c.key === key)?.visible ?? true;
const visibleColCount = computed(() => columns.value.filter((c) => c.visible).length);

const activeFilterCount = computed(() =>
  [filterEntity.value, filterFramework.value, filterDiscipline.value, filterPlanState.value, filterState.value].filter(Boolean).length
);

const totalCount = computed(() => strategicPlansStore.value.length);
const activeCount = computed(() => strategicPlansStore.value.filter((p) => p.plan_state === 'active').length);
const approvedCount = computed(() => strategicPlansStore.value.filter((p) => p.plan_state === 'approved').length);
const consultationCount = computed(
  () => strategicPlansStore.value.filter((p) => p.plan_state === 'consultation' || p.plan_state === 'submitted').length
);

const filteredRows = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return strategicPlansStore.value
    .filter((row) => {
      if (filterEntity.value && String(row.entity_id) !== filterEntity.value) return false;
      if (filterFramework.value && String(row.performance_framework_id) !== filterFramework.value) return false;
      if (filterDiscipline.value && (row.value_discipline || '') !== filterDiscipline.value) return false;
      if (filterPlanState.value && row.plan_state !== filterPlanState.value) return false;
      if (filterState.value && row.state !== filterState.value) return false;
      if (
        q &&
        !`${row.name} ${row.code} ${getD1EntityName(row.entity_id)} ${getFrameworkName(row.performance_framework_id)}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortKey.value === 'entity') return getD1EntityName(a.entity_id).localeCompare(getD1EntityName(b.entity_id)) * dir;
      if (sortKey.value === 'period') return a.period_start.localeCompare(b.period_start) * dir;
      if (sortKey.value === 'budget') return ((a.initiative_budget_ceiling ?? -1) - (b.initiative_budget_ceiling ?? -1)) * dir;
      if (sortKey.value === 'status') return a.plan_state.localeCompare(b.plan_state) * dir;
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
    const merged = new Set([...selectedRowIds.value, ...pageIds]);
    selectedRowIds.value = Array.from(merged);
  } else {
    selectedRowIds.value = selectedRowIds.value.filter((id) => !pageIds.has(id));
  }
}

function toggleRow(id: number, checked: boolean) {
  if (checked && !selectedRowIds.value.includes(id)) {
    selectedRowIds.value.push(id);
  } else if (!checked) {
    selectedRowIds.value = selectedRowIds.value.filter((x) => x !== id);
  }
}

function selectAllFiltered() {
  selectedRowIds.value = filteredRows.value.map((r) => r.id);
}

function handleSort(key: string) {
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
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
  filterFramework.value = '';
  filterDiscipline.value = '';
  filterPlanState.value = '';
  filterState.value = '';
}

function handleStatusTransition(row: StrategicPlanRecord) {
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

function handleStateTransition(row: StrategicPlanRecord) {
  if (row.locked_at || row.plan_state === 'closed') {
    toast.warning('Locked or closed strategic plans cannot change active state.');
    return;
  }
  openStateModal({
    entityType: 'Strategic Plan',
    entityName: row.name,
    current: row.state,
    onApply: (nextState) => {
      row.state = nextState;
      toast.success(`"${row.name}" is now ${nextState === 'active' ? 'Active' : 'Inactive'}.`);
    }
  });
}

function createRevision(row: StrategicPlanRecord) {
  const newId = cloneStrategicPlanRevision(row);
  toast.success(`Created revision draft from "${row.name}".`);
  router.push(`/pms/strategic-plans/${newId}/edit`);
}

async function toggleState(row: StrategicPlanRecord) {
  if (row.locked_at || row.plan_state === 'closed') {
    toast.warning('Locked or closed strategic plans cannot change active state.');
    return;
  }
  if (row.state === 'active') {
    const ok = await confirmDeactivate({ entityType: 'Strategic Plan', entityName: row.name });
    if (!ok) return;
    row.state = 'inactive';
    toast.success(`Deactivated "${row.name}".`);
  } else {
    const ok = await confirmActivate({ entityType: 'Strategic Plan', entityName: row.name });
    if (!ok) return;
    row.state = 'active';
    toast.success(`Activated "${row.name}".`);
  }
}

async function handleDelete(row: StrategicPlanRecord) {
  if (row.locked_at || row.plan_state === 'active' || row.plan_state === 'closed') {
    toast.warning('Active, locked, or closed strategic plans cannot be deleted.');
    return;
  }
  const ok = await confirmDelete({ entityType: 'Strategic Plan', entityName: row.name, count: 1 });
  if (!ok) return;
  strategicPlansStore.value = strategicPlansStore.value.filter((p) => p.id !== row.id);
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== row.id);
  toast.success(`Deleted "${row.name}".`);
}

async function handleBulkDelete() {
  const removable = strategicPlansStore.value.filter(
    (p) => selectedRowIds.value.includes(p.id) && !p.locked_at && p.plan_state !== 'active' && p.plan_state !== 'closed'
  );
  if (!removable.length) {
    toast.warning('Selected plans are active, locked, or closed and cannot be deleted.');
    return;
  }
  const ok = await confirmDelete({
    entityType: 'Strategic Plan',
    entityName: 'selected plans',
    count: removable.length
  });
  if (!ok) return;
  const ids = new Set(removable.map((r) => r.id));
  strategicPlansStore.value = strategicPlansStore.value.filter((p) => !ids.has(p.id));
  selectedRowIds.value = [];
  toast.success(`Deleted ${removable.length} strategic plan(s).`);
}

function getRowActions(row: StrategicPlanRecord): DropdownMenuItem[] {
  const isImmutable = Boolean(row.locked_at) || row.plan_state === 'closed';
  return [
    { key: 'view', label: 'View', icon: Eye, onClick: () => router.push(`/pms/strategic-plans/${row.id}`) },
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      disabled: isImmutable,
      onClick: () => router.push(`/pms/strategic-plans/${row.id}/edit`)
    },
    { key: 'revise', label: 'Create Revision', icon: CopyPlus, onClick: () => createRevision(row) },
    { key: 'div-state', divider: true },
    {
      key: 'state',
      label: row.state === 'active' ? 'Deactivate' : 'Activate',
      icon: row.state === 'active' ? X : Check,
      disabled: isImmutable,
      onClick: () => toggleState(row)
    },
    { key: 'div-del', divider: true },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      disabled: isImmutable || row.plan_state === 'active',
      onClick: () => handleDelete(row)
    }
  ];
}
</script>

<template>
  <div class="d1-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <div class="d1-metrics-grid">
      <MetricCard
        label="Total Plans"
        :value="totalCount"
        subtext="Multi-year cycles"
        :icon="FileText"
        iconTone="brand"
        :trailing-icon="true"
        :show-menu="false"
      />
      <MetricCard
        label="Active Plans"
        :value="activeCount"
        subtext="Currently in execution"
        :icon="CheckCircle2"
        iconTone="success"
        :trailing-icon="true"
        :show-menu="false"
      />
      <MetricCard
        label="Approved"
        :value="approvedCount"
        subtext="Ready to activate"
        :icon="ShieldCheck"
        iconTone="indigo"
        :trailing-icon="true"
        :show-menu="false"
      />
      <MetricCard
        label="In Review"
        :value="consultationCount"
        subtext="Consultation & submitted"
        :icon="Clock"
        iconTone="warning"
        :trailing-icon="true"
        :show-menu="false"
      />
    </div>

    <AppDataTable
      title="Strategic Plans"
      subtitle="Multi-year strategic plans, perspectives, themes, assessments, guiding statements, and stakeholder value propositions."
      searchPlaceholder="Search plan..."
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
        <AppButton variant="primary" size="md" @click="router.push('/pms/strategic-plans/create')">
          <template #icon-left><Plus :size="15" /></template>
          Create Plan
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="d1-filter-grid">
          <FormEntitySelect
            v-model="filterEntity"
            label="Entity"
            placeholder="Select Entity"
            :options="getD1EntityOptions()"
            :ignore-permission-lock="true"
            :teleport="true"
            clearable
          />
          <FormSelect v-model="filterFramework" label="Framework" placeholder="Select Framework" :options="frameworkOptions" :teleport="true" clearable />
          <FormSelect v-model="filterDiscipline" label="Discipline" placeholder="Select Discipline" :options="valueDisciplineOptions" :teleport="true" clearable />
          <FormSelect v-model="filterPlanState" label="Status" placeholder="Select Status" :options="planStateOptions" :teleport="true" clearable />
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
                    Plan Name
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
              <th v-if="isColVisible('framework')">Framework</th>
              <th v-if="isColVisible('period')" class="d1-th-sortable" @click="handleSort('period')">
                <span class="d1-th-inner">
                  Period
                  <ArrowUp v-if="sortKey === 'period' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'period' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('discipline')">Discipline</th>
              <th v-if="isColVisible('budget')" class="d1-th-sortable" @click="handleSort('budget')">
                <span class="d1-th-inner">
                  Budget Ceiling
                  <ArrowUp v-if="sortKey === 'budget' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'budget' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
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
            <tr v-if="!pagedRows.length">
              <td :colspan="visibleColCount + 2" class="d1-empty-row">
                No strategic plans match the current filters.
              </td>
            </tr>
            <tr
              v-for="(row, rowIndex) in pagedRows"
              :key="row.id"
              class="d1-row-clickable"
              @click="router.push(`/pms/strategic-plans/${row.id}`)"
            >
              <td class="td-checkbox" @click.stop>
                <FormCheckbox :modelValue="selectedRowIds.includes(row.id)" size="sm" @update:modelValue="(v) => toggleRow(row.id, Boolean(v))" />
              </td>
              <td class="td-row-num tabular-nums">{{ (currentPage - 1) * perPage + rowIndex + 1 }}</td>
              <td class="d1-td-lead" @click.stop>
                <div class="d1-lead-wrap">
                  <div class="d1-cell-stack">
                    <span class="d1-cell-primary d1-cell-primary--link" @click="router.push(`/pms/strategic-plans/${row.id}`)">
                      {{ row.name }}
                    </span>
                    <span class="d1-cell-sub">{{ row.code }}</span>
                  </div>
                </div>
              </td>
              <td v-if="isColVisible('entity')">{{ getD1EntityName(row.entity_id) }}</td>
              <td v-if="isColVisible('framework')">{{ getFrameworkName(row.performance_framework_id) }}</td>
              <td v-if="isColVisible('period')" class="d1-tabular">{{ formatDisplayDateRange(row.period_start, row.period_end) }}</td>
              <td v-if="isColVisible('discipline')">
                <BaseBadge v-if="row.value_discipline" color="indigo" size="sm">{{ humanizeCode(row.value_discipline) }}</BaseBadge>
                <span v-else>—</span>
              </td>
              <td v-if="isColVisible('budget')">
                <MoneyValue
                  v-if="row.initiative_budget_ceiling !== null"
                  :amount="row.initiative_budget_ceiling"
                  :currency="row.initiative_budget_currency || 'ETB'"
                />
                <span v-else>—</span>
              </td>
              <td v-if="isColVisible('status')" @click.stop>
                <BaseBadge
                  clickable
                  :color="getPlanStateColor(row.plan_state)"
                  size="sm"
                  :dot="true"
                  title="Click to transition plan status"
                  @click="handleStatusTransition(row)"
                >
                  {{ humanizeCode(row.plan_state) }}
                </BaseBadge>
              </td>
              <td v-if="isColVisible('state')" @click.stop>
                <BaseBadge
                  clickable
                  :color="row.state === 'active' ? 'success' : 'gray'"
                  size="sm"
                  title="Click to toggle state"
                  @click="handleStateTransition(row)"
                >
                  {{ row.state === 'active' ? 'Active' : 'Inactive' }}
                </BaseBadge>
              </td>
              <td class="d1-td-actions" @click.stop>
                <BaseDropdownMenu :items="getRowActions(row)" align="right">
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
      @selectAll="selectAllFiltered"
      @clear="selectedRowIds = []"
      @delete="handleBulkDelete"
    />
  </div>
</template>

<style scoped src="./d1Styles.css"></style>
