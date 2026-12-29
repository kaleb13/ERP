<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus, Eye, Edit2, Check, X, Trash2, MoreVertical,
  CalendarRange, Target, ClipboardCheck, CheckCircle2,
  ArrowRight, ArrowUp, ArrowDown, ChevronDown, ChevronRight
} from 'lucide-vue-next';
import { useToast } from '../../composables/useToast';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../components/common/tables/AppDataTable.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormToggle from '../../components/common/forms/FormToggle.vue';
import ProgressBar from '../../components/common/ui/ProgressBar.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import { matchesEntityFilterSelection } from '../../components/common/forms/treeSelectModel';
import { formatDisplayDate, formatDisplayDateRange } from '../../utils/dateFormat';
import {
  performancePeriodsStore,
  pmsEntitiesCatalog,
  periodTypeOptions,
  periodStateOptions,
  PERIOD_STATE_TRANSITIONS,
  getEntityById,
  getPeriodFramework,
  allPeriodFrameworks,
  getPeriodTypeLabel,
  getPeriodStateLabel,
  getPeriodStateBadgeColor,
  getTransitionActionLabel,
  isEvaluationWindow,
  getPeriodTimePassed,
  resolveNextPeriodDeadline,
  transitionPerformancePeriodState,
  type PerformancePeriodRecord,
  type PerformancePeriodState
} from './performancePeriodData';
import { buildPeriodFamilies } from './performancePeriodTree';
import { scorecardsStore } from './scorecardData';

const router = useRouter();
const { toast } = useToast();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const handleOpenPeriodStatusTransition = (row: PerformancePeriodRecord) => {
  const allowedNext = PERIOD_STATE_TRANSITIONS[row.period_state] || [];
  if (!allowedNext.length) {
    toast.info(`"${row.name}" is already Closed and cannot transition further.`);
    return;
  }
  const options = [
    {
      value: row.period_state,
      label: getPeriodStateLabel(row.period_state),
      color: getPeriodStateBadgeColor(row.period_state)
    },
    ...allowedNext.map((st) => ({
      value: st,
      label: getPeriodStateLabel(st),
      color: getPeriodStateBadgeColor(st),
      requiresReason: st === 'closed' || st === 'calibration',
      reasonLabel: st === 'closed' ? 'Closure Note' : 'Calibration Note',
      reasonPlaceholder: `Enter reason for moving ${row.code} to ${getPeriodStateLabel(st)}...`
    }))
  ];
  openStatusModal({
    entityType: 'Performance Period',
    entityName: `${row.name} (${row.code})`,
    current: row.period_state,
    currentLabel: getPeriodStateLabel(row.period_state),
    currentColor: getPeriodStateBadgeColor(row.period_state),
    options,
    onApply: (nextStatus, reason) => {
      const res = transitionPerformancePeriodState({
        periodId: row.id,
        toState: nextStatus as PerformancePeriodState,
        note: reason || ''
      });
      if (!res.ok) {
        toast.warning(res.message);
        return;
      }
      toast.success(res.message);
    }
  });
};

const handleOpenPeriodStateTransition = (row: PerformancePeriodRecord) => {
  if (row.state === 'active' && row.period_state !== 'draft') {
    toast.info('Only draft periods can be deactivated. This one is already running.');
    return;
  }
  openStateModal({
    entityType: 'Performance Period',
    entityName: `${row.name} (${row.code})`,
    current: row.state,
    onApply: (nextState, reason) => {
      row.state = nextState;
      toast.success(
        `Performance Period "${row.name}" is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Performance Periods' }];

// ─── 4 Mandatory Operational KPI Cards (Bare on #FAFAFA Canvas) ──────────────
const activeWindowsCount = computed(
  () =>
    performancePeriodsStore.value.filter(
      (p) =>
        p.state === 'active' &&
        ['planning', 'agreement', 'in_progress'].includes(p.period_state)
    ).length
);

const evaluationWindowsCount = computed(
  () =>
    performancePeriodsStore.value.filter(
      (p) => p.state === 'active' && isEvaluationWindow(p)
    ).length
);

const inEvaluationCount = computed(
  () =>
    performancePeriodsStore.value.filter(
      (p) =>
        p.state === 'active' &&
        ['evaluation', 'calibration'].includes(p.period_state)
    ).length
);

const closedPeriodsCount = computed(
  () =>
    performancePeriodsStore.value.filter(
      (p) => p.state === 'active' && p.period_state === 'closed'
    ).length
);

// ─── Search, Filters, Sort & Selection ───────────────────────────────────────
const searchQuery = ref('');
const filterEntity = ref<string[]>([]);
const filterType = ref('');
const filterFramework = ref('');
const filterStatus = ref('');
const filterState = ref('');
const sortKey = ref('period_start');
const sortOrder = ref<'asc' | 'desc'>('desc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);
const collapsedIds = ref<Set<number>>(new Set());

watch([searchQuery, filterEntity, filterType, filterFramework, filterStatus, filterState], () => {
  currentPage.value = 1;
  // Open every year again, so a match is never hidden
  collapsedIds.value = new Set();
});

const columns = ref<ColumnDef[]>([
  { key: 'period', label: 'Period Name', visible: true, hideable: false },
  { key: 'period_type', label: 'Type', visible: true },
  { key: 'window', label: 'Window', visible: true },
  { key: 'time_passed', label: 'Time Passed', visible: true },
  { key: 'framework', label: 'Framework', visible: true },
  { key: 'next_deadline', label: 'Deadline', visible: true },
  { key: 'status', label: 'Status', visible: true },
  { key: 'entity', label: 'Entity', visible: false },
  { key: 'plan_lock_date', label: 'Plan Lock', visible: false },
  { key: 'evaluation_window', label: 'Evaluation', visible: false },
  { key: 'state', label: 'State', visible: false },
  { key: 'actions', label: 'Actions', visible: true, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'period_start', label: 'Window' },
  { key: 'name', label: 'Name' },
  { key: 'period_type', label: 'Type' },
  { key: 'status', label: 'Status' }
];

const toggleColumnSort = (key: string) => {
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortKey.value = key;
    sortOrder.value = 'asc';
  }
};

const activeFilterCount = computed(
  () =>
    [
      filterEntity.value.length > 0,
      filterType.value,
      filterFramework.value,
      filterStatus.value,
      filterState.value
    ].filter(Boolean).length
);

const resetFilters = () => {
  filterEntity.value = [];
  filterType.value = '';
  filterFramework.value = '';
  filterStatus.value = '';
  filterState.value = '';
  currentPage.value = 1;
};

const filteredPeriods = computed(() => {
  let list = [...performancePeriodsStore.value];
  if (searchQuery.value.trim()) {
    const q = searchQuery.value.toLowerCase().trim();
    list = list.filter((p) => {
      const entityName = getEntityById(p.entity_id)?.name.toLowerCase() || '';
      const fwCode = getPeriodFramework(p.performance_framework_id).code.toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        entityName.includes(q) ||
        fwCode.includes(q)
      );
    });
  }
  if (filterEntity.value.length > 0) {
    list = list.filter((p) =>
      matchesEntityFilterSelection(entityFilterOptions.value, filterEntity.value, p.entity_id)
    );
  }
  if (filterType.value) {
    list = list.filter((p) => p.period_type === filterType.value);
  }
  if (filterFramework.value) {
    list = list.filter((p) => String(p.performance_framework_id) === filterFramework.value);
  }
  if (filterStatus.value) {
    list = list.filter((p) => p.period_state === filterStatus.value);
  }
  if (filterState.value) {
    list = list.filter((p) => p.state === filterState.value);
  }

  return list;
});

const comparePeriods = (a: PerformancePeriodRecord, b: PerformancePeriodRecord) => {
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  if (sortKey.value === 'name') return a.name.localeCompare(b.name) * dir;
  if (sortKey.value === 'period_type') return a.period_type.localeCompare(b.period_type) * dir;
  if (sortKey.value === 'status') return a.period_state.localeCompare(b.period_state) * dir;
  return a.period_start.localeCompare(b.period_start) * dir;
};

// Sorting by window orders the years; inside a year, sub-periods stay in date order
const periodFamilies = computed(() =>
  buildPeriodFamilies(
    performancePeriodsStore.value,
    filteredPeriods.value,
    comparePeriods,
    sortKey.value === 'period_start' ? undefined : comparePeriods
  )
);

/** Pages count years, so a year and its sub-periods always stay on one page. */
const pageRows = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return periodFamilies.value.slice(start, start + perPage.value).flatMap((family, i) => {
    const number = start + i + 1;
    const childCount = family.children.length;
    const parent = { row: family.period, matched: family.matched, depth: 0, childCount, number: `${number}` };
    if (collapsedIds.value.has(family.period.id)) return [parent];
    return [
      parent,
      ...family.children.map((row, n) => ({
        row,
        matched: true,
        depth: 1,
        childCount: 0,
        number: `${number}.${n + 1}`
      }))
    ];
  });
});

// A year shown only to hold a match is not part of "select all"
const selectableRows = computed(() => pageRows.value.filter((r) => r.matched).map((r) => r.row));

function togglePeriod(id: number) {
  const next = new Set(collapsedIds.value);
  if (!next.delete(id)) next.add(id);
  collapsedIds.value = next;
}

const visibleColCount = computed(() => columns.value.filter((c) => c.visible !== false).length);

const isColVisible = (key: string) => {
  const c = columns.value.find((col) => col.key === key);
  return c ? c.visible !== false : true;
};

const handleToggleColumn = (key: string) => {
  const c = columns.value.find((col) => col.key === key);
  if (c && c.hideable !== false) c.visible = c.visible === false;
};

const isAllSelected = computed(
  () =>
    selectableRows.value.length > 0 &&
    selectableRows.value.every((p) => selectedRowIds.value.includes(p.id))
);

const isPartiallySelected = computed(
  () =>
    selectableRows.value.some((p) => selectedRowIds.value.includes(p.id)) &&
    !isAllSelected.value
);

const toggleSelectAll = (checked: boolean) => {
  const ids = selectableRows.value.map((p) => p.id);
  selectedRowIds.value = checked ? Array.from(new Set([...selectedRowIds.value, ...ids])) : [];
};

const selectAllFiltered = () => {
  selectedRowIds.value = filteredPeriods.value.map((p) => p.id);
};

const toggleSelectRow = (id: number) => {
  selectedRowIds.value = selectedRowIds.value.includes(id)
    ? selectedRowIds.value.filter((i) => i !== id)
    : [...selectedRowIds.value, id];
};

// ─── Lifecycle Transition Modal ──────────────────────────────────────────────
const transitionModal = reactive<{
  open: boolean;
  record: PerformancePeriodRecord | null;
  toState: PerformancePeriodState;
  note: string;
  error: string;
}>({
  open: false,
  record: null,
  toState: 'planning',
  note: '',
  error: ''
});

const willLockFramework = computed(() => {
  if (!transitionModal.record) return false;
  const fw = getPeriodFramework(transitionModal.record.performance_framework_id);
  return transitionModal.record.period_state === 'draft' && !fw.locked_at;
});

function openTransitionModal(record: PerformancePeriodRecord, toState: PerformancePeriodState) {
  transitionModal.record = record;
  transitionModal.toState = toState;
  transitionModal.note = '';
  transitionModal.error = '';
  transitionModal.open = true;
}

function submitTransition() {
  if (!transitionModal.record) return;
  const res = transitionPerformancePeriodState({
    periodId: transitionModal.record.id,
    toState: transitionModal.toState,
    note: transitionModal.note
  });
  if (!res.ok) {
    transitionModal.error = res.message;
    return;
  }
  toast.success(res.message);
  transitionModal.open = false;
}

// ─── Canonical Confirmations (useConfirmDelete) ──────────────────────────────
const isProtectedPeriod = (p: PerformancePeriodRecord) =>
  p.period_state !== 'draft';

const handleToggleState = async (p: PerformancePeriodRecord) => {
  const ok =
    p.state === 'active'
      ? await confirmDeactivate({
          entityType: 'Performance Period',
          entityName: `${p.name} (${p.code})`
        })
      : await confirmActivate({
          entityType: 'Performance Period',
          entityName: `${p.name} (${p.code})`
        });
  if (!ok) return;
  p.state = p.state === 'active' ? 'inactive' : 'active';
  if (p.state === 'inactive') {
    selectedRowIds.value = selectedRowIds.value.filter((id) => id !== p.id);
  }
  toast.success(`${p.code} marked as ${p.state === 'active' ? 'Active' : 'Inactive'}.`);
};

/** Why a period cannot be deleted, or '' when it can. `removing` covers sub-periods deleted together. */
function deleteBlocker(p: PerformancePeriodRecord, removing: Set<number>): string {
  if (p.period_state !== 'draft') return 'Only Draft performance periods can be deleted.';
  if (performancePeriodsStore.value.some((c) => c.parent_id === p.id && !removing.has(c.id))) {
    return `${p.code} has sub-periods. Delete those first.`;
  }
  const cards = scorecardsStore.value.filter((c) => c.performance_period_id === p.id).length;
  return cards ? `${p.code} has ${cards} scorecard${cards === 1 ? '' : 's'} and is kept.` : '';
}

const handleDelete = async (p: PerformancePeriodRecord) => {
  const blocker = deleteBlocker(p, new Set([p.id]));
  if (blocker) {
    toast.info(blocker);
    return;
  }
  const ok = await confirmDelete({
    entityType: 'Performance Period',
    entityName: `${p.name} (${p.code})`
  });
  if (!ok) return;
  performancePeriodsStore.value = performancePeriodsStore.value.filter((item) => item.id !== p.id);
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== p.id);
  toast.success(`Deleted ${p.code}.`);
};

const handleBulkDeactivate = async () => {
  const targets = performancePeriodsStore.value.filter((p) => selectedRowIds.value.includes(p.id));
  const blocked = targets.filter((p) => p.state === 'active' && isProtectedPeriod(p));
  if (blocked.length > 0) {
    toast.error('Active non-draft periods cannot be deactivated.');
    return;
  }
  if (targets.length === 0) return;
  const ok = await confirmDeactivate({
    entityType: targets.length === 1 ? 'Performance Period' : 'Performance Periods',
    entityName:
      targets.length === 1 ? targets[0].name : `${targets.length} selected performance periods`,
    count: targets.length
  });
  if (!ok) return;
  const set = new Set(targets.map((t) => t.id));
  performancePeriodsStore.value.forEach((item) => {
    if (set.has(item.id)) item.state = 'inactive';
  });
  selectedRowIds.value = [];
  toast.success(`Deactivated ${targets.length} performance period(s).`);
};

const handleBulkDelete = async () => {
  const targets = performancePeriodsStore.value.filter((p) => selectedRowIds.value.includes(p.id));
  if (targets.length === 0) return;
  // Keeping one period can block its parent, so narrow the set until it stops changing.
  let removing = new Set(targets.map((t) => t.id));
  let size = -1;
  while (size !== removing.size) {
    size = removing.size;
    removing = new Set(targets.filter((t) => removing.has(t.id) && !deleteBlocker(t, removing)).map((t) => t.id));
  }
  if (removing.size === 0) {
    toast.info('These periods are running, have sub-periods or have scorecards, so they are kept.');
    return;
  }
  const count = removing.size;
  const kept = targets.length - count;
  const ok = await confirmDelete({
    entityType: count === 1 ? 'Performance Period' : 'Performance Periods',
    count,
    message: kept
      ? `${count} will be deleted. ${kept} in use will be kept.`
      : undefined
  });
  if (!ok) return;
  performancePeriodsStore.value = performancePeriodsStore.value.filter((item) => !removing.has(item.id));
  selectedRowIds.value = [];
  toast.success(`Deleted ${count} performance period${count === 1 ? '' : 's'}.`);
};

const resolvePrimaryNextTransition = (
  p: PerformancePeriodRecord
): PerformancePeriodState | null => {
  const allowed = PERIOD_STATE_TRANSITIONS[p.period_state] || [];
  if (allowed.length === 0) return null;
  if (p.period_state === 'planning') {
    const fw = getPeriodFramework(p.performance_framework_id);
    return fw.agreement_due_days === null ? 'in_progress' : 'agreement';
  }
  return allowed[0];
};

const getRowActionItems = (p: PerformancePeriodRecord): DropdownMenuItem[] => {
  const isActive = p.state === 'active';
  const nextTarget = resolvePrimaryNextTransition(p);
  const items: DropdownMenuItem[] = [
    {
      key: 'view',
      label: 'View',
      icon: Eye,
      onClick: () => router.push(`/pms/periods/${p.id}`)
    },
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      disabled: !isActive || p.period_state === 'closed',
      onClick: () => router.push(`/pms/periods/${p.id}/edit`)
    }
  ];

  if (isActive && nextTarget) {
    items.push({
      key: `advance-${nextTarget}`,
      label: getTransitionActionLabel(nextTarget),
      icon: ArrowRight,
      onClick: () => openTransitionModal(p, nextTarget)
    });
  }

  if (isActive && ['planning', 'agreement', 'in_progress'].includes(p.period_state)) {
    items.push({
      key: 'create-scorecard',
      label: 'Create Scorecard',
      icon: Plus,
      onClick: () => router.push(`/pms/scorecards/create?periodId=${p.id}`)
    });
  }

  items.push(
    { key: 'div-state', divider: true },
    {
      key: 'toggle-state',
      label: isActive ? 'Deactivate' : 'Activate',
      icon: isActive ? X : Check,
      disabled: isActive && isProtectedPeriod(p),
      onClick: () => handleToggleState(p)
    },
    { key: 'div-delete', divider: true },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      disabled: p.period_state !== 'draft',
      onClick: () => handleDelete(p)
    }
  );
  return items;
};

const entityFilterOptions = computed(() =>
  pmsEntitiesCatalog.map((e) => ({ value: String(e.id), label: e.name }))
);

const frameworkFilterOptions = computed(() =>
  allPeriodFrameworks().map((f) => ({
    value: String(f.id),
    label: `${f.code} v${f.version}`
  }))
);
</script>

<template>
  <div class="periods-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- 4 Mandatory Operational KPI Cards (Bare on #FAFAFA Canvas) -->
    <div class="metrics-grid">
      <MetricCard
        label="Active Windows"
        :value="activeWindowsCount"
        subtext="Active cycle windows"
        :icon="CalendarRange"
        :trailing-icon="true"
        :show-menu="false"
      />
      <MetricCard
        label="Evaluation Windows"
        :value="evaluationWindowsCount"
        subtext="Framework aligned"
        :icon="Target"
        :trailing-icon="true"
        :show-menu="false"
      />
      <MetricCard
        label="In Evaluation"
        :value="inEvaluationCount"
        subtext="Being evaluated"
        :icon="ClipboardCheck"
        :trailing-icon="true"
        :show-menu="false"
      />
      <MetricCard
        label="Closed Periods"
        :value="closedPeriodsCount"
        subtext="Locked snapshots"
        :icon="CheckCircle2"
        :trailing-icon="true"
        :show-menu="false"
      />
    </div>

    <!-- Full-Bleed QMT Directory Table -->
    <AppDataTable
      title="Performance Periods"
      subtitle="Manage strategic, annual, half-year, and quarterly planning and evaluation windows pinned to a framework version."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search period..."
      :showSearch="true"
      :showFilter="true"
      :filterCount="activeFilterCount"
      :showSort="true"
      :sortOptions="sortOptions"
      v-model:currentSort="sortKey"
      v-model:sortOrder="sortOrder"
      :showColumns="true"
      :columns="columns"
      :showFullscreen="true"
      cellDensity="compact"
      headerColor="gray"
      :totalEntries="periodFamilies.length"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      :showPagination="true"
      @toggleColumn="handleToggleColumn"
      @resetFilter="resetFilters"
    >
      <template #actions>
        <AppButton variant="primary" size="md" @click="router.push('/pms/periods/create')">
          <template #icon-left><Plus :size="15" /></template>
          Create Period
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormEntitySelect
            v-model="filterEntity"
            multiple
            label="Entity"
            placeholder="All Entities"
            :options="entityFilterOptions"
            :ignore-permission-lock="true"
            :teleport="true"
            clearable
          />
          <FormSelect
            v-model="filterType"
            label="Type"
            placeholder="Select Type"
            :options="[{ value: '', label: 'All Types' }, ...periodTypeOptions]"
            :teleport="true"
            clearable
          />
          <FormSelect
            v-model="filterFramework"
            label="Framework"
            placeholder="Select Framework"
            :options="[{ value: '', label: 'All Frameworks' }, ...frameworkFilterOptions]"
            :teleport="true"
            clearable
          />
          <FormSelect
            v-model="filterStatus"
            label="Status"
            placeholder="Select Status"
            :options="[{ value: '', label: 'All Statuses' }, ...periodStateOptions]"
            :teleport="true"
            clearable
          />
          <FormSelect
            v-model="filterState"
            label="State"
            placeholder="Select State"
            :options="[
              { value: '', label: 'All States' },
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' }
            ]"
            :teleport="true"
            clearable
          />
        </div>
        <div v-if="activeFilterCount > 0" class="filter-panel-footer">
          <AppButton variant="outline" size="md" @click="resetFilters">
            Reset Filters
          </AppButton>
        </div>
      </template>

      <table class="erp-table">
        <thead>
          <tr>
            <th class="th-checkbox">
              <FormCheckbox size="sm"
                  :modelValue="isAllSelected"
                  :indeterminate="isPartiallySelected"
                  aria-label="Select all performance periods"
                  @update:modelValue="(v) => toggleSelectAll(Boolean(v))"
                />
            </th>
            <th class="th-row-num">#</th>
            <th v-if="isColVisible('period')" class="th-lead">
              <div class="lead-cell-wrap">

                <button type="button" class="th-sort-btn" @click="toggleColumnSort('name')">
                  <span>Period Name</span>
                  <ArrowUp v-if="sortKey === 'name' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'name' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </div>
            </th>
            <th v-if="isColVisible('period_type')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('period_type')">
                <span>Type</span>
                <ArrowUp v-if="sortKey === 'period_type' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                <ArrowDown v-else-if="sortKey === 'period_type' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
              </button>
            </th>
            <th v-if="isColVisible('window')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('period_start')">
                <span>Window</span>
                <ArrowUp v-if="sortKey === 'period_start' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                <ArrowDown v-else-if="sortKey === 'period_start' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
              </button>
            </th>
            <th v-if="isColVisible('time_passed')">Time Passed</th>
            <th v-if="isColVisible('framework')">Framework</th>
            <th v-if="isColVisible('next_deadline')">Deadline</th>
            <th v-if="isColVisible('status')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('status')">
                <span>Status</span>
                <ArrowUp v-if="sortKey === 'status' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                <ArrowDown v-else-if="sortKey === 'status' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
              </button>
            </th>
            <th v-if="isColVisible('entity')">Entity</th>
            <th v-if="isColVisible('plan_lock_date')">Plan Lock</th>
            <th v-if="isColVisible('evaluation_window')">Evaluation</th>
            <th v-if="isColVisible('state')">State</th>
            <th v-if="isColVisible('actions')" class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="pageRows.length === 0">
            <td :colspan="visibleColCount + 2" class="empty-row-cell">
              <div class="empty-state-box">
                <CalendarRange :size="30" class="empty-state-icon" />
                <p class="empty-state-title">No performance periods found</p>
                <p class="empty-state-sub">
                  Adjust your search or filters, or create a new performance period.
                </p>
              </div>
            </td>
          </tr>

          <tr
            v-for="{ row, matched, depth, childCount, number } in pageRows"
            :key="row.id"
            class="erp-row"
            :class="{ 'row-selected': selectedRowIds.includes(row.id), 'row-context': !matched }"
            @click="router.push(`/pms/periods/${row.id}`)"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox size="sm"
                  :modelValue="selectedRowIds.includes(row.id)"
                  :aria-label="`Select ${row.code}`"
                  @update:modelValue="toggleSelectRow(row.id)"
                />
            </td>
            <td class="td-row-num tabular-nums">{{ number }}</td>
            <td v-if="isColVisible('period')" class="td-lead" @click.stop>
              <div class="lead-cell-wrap period-lead" :style="{ '--depth': depth }">
                <button
                  v-if="childCount"
                  type="button"
                  class="tree-toggle"
                  :aria-expanded="!collapsedIds.has(row.id)"
                  :aria-label="`${collapsedIds.has(row.id) ? 'Show' : 'Hide'} periods under ${row.name}`"
                  @click.stop="togglePeriod(row.id)"
                >
                  <ChevronRight v-if="collapsedIds.has(row.id)" :size="14" />
                  <ChevronDown v-else :size="14" />
                </button>
                <span v-else class="tree-toggle-space" aria-hidden="true"></span>
                <div class="lead-text-stack" @click="router.push(`/pms/periods/${row.id}`)">
                  <span class="cell-primary-title">{{ row.name }}</span>
                  <span class="cell-subtext tabular-nums">{{ row.code }}</span>
                </div>
              </div>
            </td>
            <td v-if="isColVisible('period_type')">
              <span class="tertiary-plain-text">{{ getPeriodTypeLabel(row.period_type) }}</span>
            </td>
            <td v-if="isColVisible('window')">
              <span class="tertiary-plain-text">
                {{ formatDisplayDateRange(row.period_start, row.period_end) }}
              </span>
            </td>
            <td v-if="isColVisible('time_passed')">
              <ProgressBar
                :value="getPeriodTimePassed(row).percent"
                :caption="getPeriodTimePassed(row).caption"
                :ariaLabel="`Time passed in ${row.name}`"
              />
            </td>
            <td v-if="isColVisible('framework')">
              <span class="tertiary-plain-text tabular-nums">
                {{ getPeriodFramework(row.performance_framework_id).code }} v{{ getPeriodFramework(row.performance_framework_id).version }}
              </span>
            </td>
            <td v-if="isColVisible('next_deadline')">
              <span class="tertiary-plain-text">
                {{
                  resolveNextPeriodDeadline(row).date
                    ? formatDisplayDate(resolveNextPeriodDeadline(row).date!)
                    : '—'
                }}
              </span>
            </td>
            <td v-if="isColVisible('status')">
              <BaseBadge
                clickable
                :color="getPeriodStateBadgeColor(row.period_state)"
                size="sm"
                title="Click to transition period status"
                @click="handleOpenPeriodStatusTransition(row)"
              >
                {{ getPeriodStateLabel(row.period_state) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('entity')">
              <span class="tertiary-plain-text">{{ getEntityById(row.entity_id)?.name || '—' }}</span>
            </td>
            <td v-if="isColVisible('plan_lock_date')">
              <span class="tertiary-plain-text">
                {{ row.plan_lock_date ? formatDisplayDate(row.plan_lock_date) : '—' }}
              </span>
            </td>
            <td v-if="isColVisible('evaluation_window')">
              <div class="inline-bool-cell">
                <FormToggle
                  size="sm"
                  :modelValue="isEvaluationWindow(row)"
                  disabled
                  :aria-label="`Evaluation window for ${row.code}`"
                />
                <span class="tertiary-plain-text">{{ isEvaluationWindow(row) ? 'Yes' : 'No' }}</span>
              </div>
            </td>
            <td v-if="isColVisible('state')">
              <BaseBadge
                clickable
                :color="row.state === 'active' ? 'success' : 'gray'"
                size="sm"
                title="Click to change record state"
                @click="handleOpenPeriodStateTransition(row)"
              >
                {{ row.state === 'active' ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('actions')" class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getRowActionItems(row)" align="right" minWidth="204px">
                <template #trigger="{ toggle }">
                  <button
                    type="button"
                    class="btn-action-dots"
                    title="Period actions"
                    aria-label="Period actions"
                    @click.stop="toggle"
                  >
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
      :show="selectedRowIds.length > 0"
      :selectedCount="selectedRowIds.length"
      :totalCount="filteredPeriods.length"
      :showChangeStatus="false"
      :showActivate="false"
      :showDuplicate="false"
      :showEdit="false"
      :showExport="false"
      :showMore="false"
      :showDeactivate="true"
      :showDelete="true"
      @selectAll="selectAllFiltered"
      @deactivate="handleBulkDeactivate"
      @delete="handleBulkDelete"
      @clear="selectedRowIds = []"
    />

    <!-- Top-Anchored Lifecycle Transition Modal -->
    <QuickCreateModal
      v-model:show="transitionModal.open"
      :title="getTransitionActionLabel(transitionModal.toState)"
      save-label="Submit"
      :show-expand-button="false"
      width="md"
      @save="submitTransition"
      @cancel="transitionModal.open = false"
    >
      <div class="modal-form-stack">
        <BaseAlert
          v-if="willLockFramework"
          type="subtle"
          status="warning"
          title="Locks Framework Version"
          :description="`Leaving Draft will permanently lock ${
            transitionModal.record
              ? getPeriodFramework(transitionModal.record.performance_framework_id).code
              : 'the pinned framework'
          } v${
            transitionModal.record
              ? getPeriodFramework(transitionModal.record.performance_framework_id).version
              : ''
          } so historical periods preserve their rulebook.`"
        >
          <template #title-badge>
            <BaseBadge color="warning" size="sm">Rulebook Lock</BaseBadge>
          </template>
        </BaseAlert>

        <BaseAlert
          v-if="transitionModal.error"
          type="subtle"
          status="error"
          title="Cannot Advance Period"
          :description="transitionModal.error"
        />

        <div class="modal-grid-2">
          <FormInput
            :model-value="transitionModal.record ? transitionModal.record.name : ''"
            label="Period"
            disabled
          />
          <FormInput
            :model-value="
              transitionModal.record
                ? `${getPeriodStateLabel(transitionModal.record.period_state)} → ${getPeriodStateLabel(transitionModal.toState)}`
                : ''
            "
            label="Transition"
            disabled
          />
        </div>

        <FormTextarea
          v-model="transitionModal.note"
          label="Note"
          :rows="3"
        />
      </div>
    </QuickCreateModal>
  </div>
</template>

<style scoped>
.periods-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  font-family: var(--qmt-font-family-sans);
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.filter-panel-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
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

.erp-table thead th {
  height: 36px;
  padding: 8px 12px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  text-align: left;
  white-space: nowrap;
}

.erp-table thead th.th-lead {
  padding-left: 24px;
  min-width: 240px;
}

.erp-table thead th.th-actions {
  text-align: center;
  padding-right: 24px;
  width: 80px;
}

.th-sort-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 0;
  border: none;
  background: transparent;
  font: inherit;
  color: inherit;
  cursor: pointer;
}

.th-sort-icon {
  color: var(--alias-color-icon-secondary, #404040);
  flex-shrink: 0;
}

.erp-row {
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.erp-row:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.erp-row.row-selected {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.erp-table tbody td {
  padding: 12px;
  vertical-align: middle;
  text-align: left;
}

.erp-table tbody td.td-lead {
  padding-left: 24px;
}

.erp-table tbody td.td-actions {
  text-align: center;
  padding-right: 24px;
}

.lead-cell-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
}

.lead-text-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  cursor: pointer;
}

.cell-primary-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
}

.tertiary-plain-text {
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
}

.inline-bool-cell {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

.btn-action-dots {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--alias-color-icon-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  outline: none !important;
  box-shadow: none !important;
  -webkit-tap-highlight-color: transparent !important;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.btn-action-dots:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-icon-secondary, #404040);
}

.empty-row-cell {
  padding: 48px 24px !important;
  text-align: center !important;
}

.empty-state-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.empty-state-icon {
  color: var(--alias-color-icon-tertiary, #737373);
  margin-bottom: 4px;
}

.empty-state-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.empty-state-sub {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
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

@media (max-width: 1120px) {
  .metrics-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .filter-panel-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .metrics-grid,
  .filter-panel-grid,
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}

/* Sub-periods are indented under their year */
.period-lead {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-left: calc(var(--depth) * 22px);
}

.tree-toggle-space {
  flex-shrink: 0;
  width: 14px;
}

.tree-toggle {
  display: inline-flex;
  flex-shrink: 0;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
}

.row-context .cell-primary-title {
  color: var(--alias-color-text-tertiary, #737373);
}
</style>
