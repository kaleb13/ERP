<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus,
  Eye,
  Edit2,
  CopyPlus,
  Check,
  X,
  Trash2,
  MoreVertical,
  Target,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ArrowUp,
  ArrowDown,
  Layers,
  ClipboardList,
  ListPlus,
  ListChecks,
  ListTodo,
  Share2
} from 'lucide-vue-next';
import { useToast } from '../../composables/useToast';
import { getScorecardEvaluationSummaryForScorecard } from './pmsReferenceGuards';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../components/common/tables/AppDataTable.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormToggle from '../../components/common/forms/FormToggle.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import { performancePeriodsStore } from './performancePeriodData';
import { hasActionPlan, plannableScorecards } from './actionPlanData';
import { readingScorecardStates } from './measureActualData';
import {
  scorecardsStore,
  scorecardStateOptions,
  subjectTypeOptions,
  getScorecardStateLabel,
  getScorecardStateColor,
  getScorecardLevelById,
  getPeriodRefById,
  getEmployeeRefById,
  resolveScorecardSubjectDisplay,
  hasScorecardRealignmentFlag,
  type ScorecardRecord,
  SCORECARD_MANUAL_TRANSITIONS,
  SCORECARD_WORKFLOW_NEXT,
  type ScorecardState,
  getScorecardMeasures
} from './scorecardData';
import { scorecardWeightLabel } from './scorecardWeights';
import { canShareMeasures, sharePath } from './measureShares';
import ActivityPopups from './ActivityPopups.vue';

const activityPopups = ref<InstanceType<typeof ActivityPopups> | null>(null);

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const handleOpenScorecardStatusTransition = (row: ScorecardRecord) => {
  const current = row.scorecard_state;
  const manual = SCORECARD_MANUAL_TRANSITIONS[current];
  const workflowNext = SCORECARD_WORKFLOW_NEXT[current];
  if (manual.length === 0 && !workflowNext) {
    toast.info(`${row.code} is ${getScorecardStateLabel(current)}. Its status is final.`);
    return;
  }
  const option = (value: ScorecardState) => ({
    value,
    label: getScorecardStateLabel(value),
    color: getScorecardStateColor(value)
  });
  openStatusModal({
    entityType: 'Scorecard',
    entityName: `${row.name} (${row.code})`,
    current,
    currentLabel: getScorecardStateLabel(current),
    currentColor: getScorecardStateColor(current),
    options: [
      option(current),
      ...(workflowNext
        ? [{ ...option(workflowNext), disabled: true, description: 'Done on the scorecard page' }]
        : []),
      ...manual.map((value) => ({
        ...option(value),
        requiresReason: value === 'cancelled' || value === 'closed',
        reasonLabel: `${getScorecardStateLabel(value)} Reason`
      }))
    ],
    onApply: (nextStatus, reason) => {
      if (!manual.includes(nextStatus as ScorecardState)) return;
      row.scorecard_state = nextStatus as ScorecardState;
      toast.success(
        `Scorecard ${row.code} status updated to ${getScorecardStateLabel(row.scorecard_state)}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const handleOpenScorecardStateTransition = (row: ScorecardRecord) => {
  if (row.state === 'active' && row.scorecard_state !== 'draft') {
    toast.info('Only draft scorecards can be deactivated. Cancel the plan from its status instead.');
    return;
  }
  openStateModal({
    entityType: 'Scorecard',
    entityName: `${row.name} (${row.code})`,
    current: row.state,
    onApply: (nextState, reason) => {
      row.state = nextState;
      toast.success(
        `Scorecard "${row.name}" is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Scorecards' }];

// ─── 4 Mandatory Operational KPI Cards (Bare on #FAFAFA Canvas) ──────────────
const kpiTotalScorecards = computed(
  () => scorecardsStore.value.filter((s) => s.state === 'active').length
);

const kpiPendingApproval = computed(
  () =>
    scorecardsStore.value.filter(
      (s) => s.state === 'active' && ['submitted', 'reviewed'].includes(s.scorecard_state)
    ).length
);

const kpiLiveExecution = computed(
  () =>
    scorecardsStore.value.filter(
      (s) =>
        s.state === 'active' &&
        ['approved', 'agreed', 'locked', 'in_progress'].includes(s.scorecard_state)
    ).length
);

const kpiRealignmentRequired = computed(
  () =>
    scorecardsStore.value.filter(
      (s) => s.state === 'active' && hasScorecardRealignmentFlag(s.id)
    ).length
);

// ─── Scorecards Directory State ──────────────────────────────────────────────
const searchQuery = ref('');
const filterPeriod = ref('');
const filterSubject = ref('');
const filterStatus = ref('');
const filterState = ref('');
const sortKey = ref('code');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);

watch([searchQuery, filterPeriod, filterSubject, filterStatus, filterState], () => {
  currentPage.value = 1;
});

const columns = ref<ColumnDef[]>([
  { key: 'scorecard', label: 'Scorecard Name', visible: true, hideable: false },
  { key: 'subject', label: 'Subject', visible: true },
  { key: 'level', label: 'Level', visible: true },
  { key: 'period', label: 'Period', visible: true },
  { key: 'weight', label: 'Weight', visible: true },
  { key: 'status', label: 'Status', visible: true },
  { key: 'parent', label: 'Parent Scorecard', visible: false },
  { key: 'supervisor', label: 'Supervisor', visible: false },
  { key: 'realignment', label: 'Realignment', visible: false },
  { key: 'state', label: 'State', visible: false },
  { key: 'actions', label: 'Actions', visible: true, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'code', label: 'Code' },
  { key: 'name', label: 'Name' },
  { key: 'level', label: 'Level' },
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
      filterPeriod.value,
      filterSubject.value,
      filterStatus.value,
      filterState.value
    ].filter(Boolean).length
);

const resetFilters = () => {
  filterPeriod.value = '';
  filterSubject.value = '';
  filterStatus.value = '';
  filterState.value = '';
  currentPage.value = 1;
};

const periodFilterOptions = computed(() =>
  performancePeriodsStore.value.map((p) => ({
    value: String(p.id),
    label: `${p.name} (${p.code})`
  }))
);

const filteredScorecards = computed(() => {
  let list = [...scorecardsStore.value];
  if (searchQuery.value.trim()) {
    const q = searchQuery.value.toLowerCase().trim();
    list = list.filter((s) => {
      const subj = resolveScorecardSubjectDisplay(s);
      const level = getScorecardLevelById(s.scorecard_level_id).name.toLowerCase();
      return (
        s.name.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        subj.subjectName.toLowerCase().includes(q) ||
        level.includes(q)
      );
    });
  }
  if (filterPeriod.value) {
    list = list.filter((s) => String(s.performance_period_id) === filterPeriod.value);
  }
  if (filterSubject.value) {
    list = list.filter(
      (s) => getScorecardLevelById(s.scorecard_level_id).subject === filterSubject.value
    );
  }
  if (filterStatus.value) {
    list = list.filter((s) => s.scorecard_state === filterStatus.value);
  }
  if (filterState.value) {
    list = list.filter((s) => s.state === filterState.value);
  }

  list.sort((a, b) => {
    const dir = sortOrder.value === 'asc' ? 1 : -1;
    if (sortKey.value === 'name') return a.name.localeCompare(b.name) * dir;
    if (sortKey.value === 'level') {
      return (
        (getScorecardLevelById(a.scorecard_level_id).order -
          getScorecardLevelById(b.scorecard_level_id).order) *
        dir
      );
    }
    if (sortKey.value === 'status') return a.scorecard_state.localeCompare(b.scorecard_state) * dir;
    return a.code.localeCompare(b.code) * dir;
  });

  return list;
});

const paginatedScorecards = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredScorecards.value.slice(start, start + perPage.value);
});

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
    paginatedScorecards.value.length > 0 &&
    paginatedScorecards.value.every((s) => selectedRowIds.value.includes(s.id))
);

const isPartiallySelected = computed(
  () =>
    paginatedScorecards.value.some((s) => selectedRowIds.value.includes(s.id)) &&
    !isAllSelected.value
);

const toggleSelectAll = (checked: boolean) => {
  const ids = paginatedScorecards.value.map((s) => s.id);
  selectedRowIds.value = checked ? Array.from(new Set([...selectedRowIds.value, ...ids])) : [];
};

const selectAllFiltered = () => {
  selectedRowIds.value = filteredScorecards.value.map((s) => s.id);
};

const toggleSelectRow = (id: number) => {
  selectedRowIds.value = selectedRowIds.value.includes(id)
    ? selectedRowIds.value.filter((i) => i !== id)
    : [...selectedRowIds.value, id];
};

const getParentScorecardCode = (parentId: number | null) => {
  if (!parentId) return '—';
  return scorecardsStore.value.find((s) => s.id === parentId)?.code || '—';
};

const isEditableScorecard = (s: ScorecardRecord) =>
  s.state === 'active' && ['draft', 'returned'].includes(s.scorecard_state);

const canRaiseRevision = (s: ScorecardRecord) =>
  s.state === 'active' && ['locked', 'in_progress', 'agreed'].includes(s.scorecard_state);

const handleToggleState = async (s: ScorecardRecord) => {
  const ok =
    s.state === 'active'
      ? await confirmDeactivate({
          entityType: 'Scorecard',
          entityName: `${s.name} (${s.code})`
        })
      : await confirmActivate({
          entityType: 'Scorecard',
          entityName: `${s.name} (${s.code})`
        });
  if (!ok) return;
  s.state = s.state === 'active' ? 'inactive' : 'active';
  if (s.state === 'inactive') {
    selectedRowIds.value = selectedRowIds.value.filter((id) => id !== s.id);
  }
  toast.success(`${s.code} marked as ${s.state === 'active' ? 'Active' : 'Inactive'}.`);
};

const handleDelete = async (s: ScorecardRecord) => {
  if (s.scorecard_state !== 'draft') {
    toast.error('Only Draft scorecards can be deleted.');
    return;
  }
  const used = getScorecardEvaluationSummaryForScorecard(s.id);
  if (used) {
    toast.error(`Cannot Delete ${s.code}`, used);
    return;
  }
  const ok = await confirmDelete({
    entityType: 'Scorecard',
    entityName: `${s.name} (${s.code})`
  });
  if (!ok) return;
  scorecardsStore.value = scorecardsStore.value.filter((item) => item.id !== s.id);
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== s.id);
  toast.success(`Deleted ${s.code}.`);
};

const handleBulkDeactivate = async () => {
  const targets = scorecardsStore.value.filter((s) => selectedRowIds.value.includes(s.id));
  const blocked = targets.filter((s) => s.state === 'active' && s.scorecard_state !== 'draft');
  if (blocked.length > 0) {
    toast.error('Active submitted, approved, or locked scorecards cannot be deactivated.');
    return;
  }
  if (targets.length === 0) return;
  const ok = await confirmDeactivate({
    entityType: targets.length === 1 ? 'Scorecard' : 'Scorecards',
    entityName: targets.length === 1 ? targets[0].code : `${targets.length} selected scorecards`,
    count: targets.length
  });
  if (!ok) return;
  const set = new Set(targets.map((t) => t.id));
  scorecardsStore.value.forEach((item) => {
    if (set.has(item.id)) item.state = 'inactive';
  });
  selectedRowIds.value = [];
  toast.success(`Deactivated ${targets.length} scorecard(s).`);
};

const handleBulkDelete = async () => {
  const targets = scorecardsStore.value.filter((s) => selectedRowIds.value.includes(s.id));
  const nonDraft = targets.filter((s) => s.scorecard_state !== 'draft');
  if (nonDraft.length > 0) {
    toast.error('Only Draft scorecards can be deleted.');
    return;
  }
  if (targets.length === 0) return;
  const evaluated = targets.filter((s) => getScorecardEvaluationSummaryForScorecard(s.id));
  if (evaluated.length > 0) {
    toast.error('Cannot Delete Selected Scorecards', `${evaluated.map((s) => s.code).join(', ')} already has a scorecard evaluation.`);
    return;
  }
  const ok = await confirmDelete({
    entityType: targets.length === 1 ? 'Scorecard' : 'Scorecards',
    entityName: targets.length === 1 ? targets[0].code : `${targets.length} draft scorecards`,
    count: targets.length
  });
  if (!ok) return;
  const delSet = new Set(targets.map((t) => t.id));
  scorecardsStore.value = scorecardsStore.value.filter((item) => !delSet.has(item.id));
  selectedRowIds.value = [];
  toast.success(`Deleted ${delSet.size} draft scorecard(s).`);
};

const getRowActionItems = (s: ScorecardRecord): DropdownMenuItem[] => {
  const isActive = s.state === 'active';
  const items: DropdownMenuItem[] = [
    {
      key: 'view',
      label: 'View',
      icon: Eye,
      onClick: () => router.push(`/pms/scorecards/${s.id}`)
    },
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      disabled: !isEditableScorecard(s),
      onClick: () => router.push(`/pms/scorecards/${s.id}/edit`)
    }
  ];

  if (isEditableScorecard(s)) {
    items.push(
      { key: 'div-add', divider: true },
      {
        key: 'add-objective',
        label: 'Add Objective',
        icon: Layers,
        onClick: () => router.push(`/pms/scorecards/${s.id}/edit?add=objective`)
      },
      {
        key: 'add-measure',
        label: 'Add Measure',
        icon: ClipboardList,
        onClick: () => router.push(`/pms/scorecards/${s.id}/edit?add=measure`)
      }
    );
  }

  if (s.state === 'active' && readingScorecardStates.includes(s.scorecard_state)) {
    items.push({
      key: 'create-result',
      label: 'Create Result',
      icon: ListChecks,
      onClick: () => router.push(`/pms/scorecards/${s.id}?tab=progress`)
    });
  }

  if (plannableScorecards().includes(s)) {
    if (hasActionPlan(s.id)) {
      items.push({
        key: 'action-plan',
        label: 'View Action Plan',
        icon: ListTodo,
        onClick: () => router.push(`/pms/scorecards/${s.id}?tab=plan`)
      });
    }
    items.push({
      key: 'create-activity',
      label: 'Create Activity',
      icon: ListPlus,
      onClick: () => activityPopups.value?.create({ scorecardId: s.id })
    });
  }

  if (s.state === 'active' && canShareMeasures(s.scorecard_state) && getScorecardMeasures(s.id).length) {
    items.push({
      key: 'share-measure',
      label: 'Share Measure',
      icon: Share2,
      onClick: () => router.push(sharePath(s))
    });
  }

  if (canRaiseRevision(s)) {
    items.push({
      key: 'revise',
      label: 'Create Version',
      icon: CopyPlus,
      onClick: () => router.push(`/pms/scorecards/create?reviseId=${s.id}`)
    });
  }

  items.push(
    { key: 'div-state', divider: true },
    {
      key: 'toggle-state',
      label: isActive ? 'Deactivate' : 'Activate',
      icon: isActive ? X : Check,
      disabled: isActive && s.scorecard_state !== 'draft',
      onClick: () => handleToggleState(s)
    },
    { key: 'div-delete', divider: true },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      disabled: s.scorecard_state !== 'draft',
      onClick: () => handleDelete(s)
    }
  );
  return items;
};
</script>

<template>
  <div class="list-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- 4 Mandatory Operational KPI Cards (Bare on #FAFAFA Canvas per Above-the-Metrics Rule) -->
    <div class="metrics-grid">
      <MetricCard
        label="Active Scorecards"
        :value="kpiTotalScorecards"
        subtext="All subject tiers"
        :icon="Target"
        :trailing-icon="true"
        :show-menu="false"
      />
      <MetricCard
        label="Pending Approval"
        :value="kpiPendingApproval"
        subtext="Awaiting approval"
        :icon="Clock"
        :trailing-icon="true"
        :show-menu="false"
      />
      <MetricCard
        label="Live Execution"
        :value="kpiLiveExecution"
        subtext="Approved &amp; active"
        :icon="CheckCircle2"
        :trailing-icon="true"
        :show-menu="false"
      />
      <MetricCard
        label="Realignment Needed"
        :value="kpiRealignmentRequired"
        subtext="Upstream flags"
        :icon="AlertTriangle"
        :trailing-icon="true"
        :show-menu="false"
      />
    </div>

    <AppDataTable
      title="Scorecards"
      subtitle="Results-based plans across organisation, unit, committee, team, programme, and employee levels."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search scorecard..."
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
      :totalEntries="filteredScorecards.length"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      :showPagination="true"
      @toggleColumn="handleToggleColumn"
      @resetFilter="resetFilters"
    >
      <template #actions>
        <AppButton variant="primary" size="md" @click="router.push('/pms/scorecards/create')">
          <template #icon-left><Plus :size="15" /></template>
          Create Scorecard
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterPeriod"
            label="Period"
            placeholder="Select Period"
            :options="[{ value: '', label: 'All Periods' }, ...periodFilterOptions]"
            :teleport="true"
            clearable
          />
          <FormSelect
            v-model="filterSubject"
            label="Subject"
            placeholder="Select Subject"
            :options="[{ value: '', label: 'All Subjects' }, ...subjectTypeOptions]"
            :teleport="true"
            clearable
          />
          <FormSelect
            v-model="filterStatus"
            label="Status"
            placeholder="Select Status"
            :options="[{ value: '', label: 'All Statuses' }, ...scorecardStateOptions]"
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
                  aria-label="Select all scorecards"
                  @update:modelValue="(v) => toggleSelectAll(Boolean(v))"
                />
            </th>
            <th class="th-row-num">#</th>
            <th v-if="isColVisible('scorecard')" class="th-lead">
              <div class="lead-cell-wrap">

                <button type="button" class="th-sort-btn" @click="toggleColumnSort('name')">
                  <span>Scorecard Name</span>
                  <ArrowUp v-if="sortKey === 'name' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'name' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </div>
            </th>
            <th v-if="isColVisible('subject')">Subject</th>
            <th v-if="isColVisible('level')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('level')">
                <span>Level</span>
                <ArrowUp v-if="sortKey === 'level' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                <ArrowDown v-else-if="sortKey === 'level' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
              </button>
            </th>
            <th v-if="isColVisible('period')">Period</th>
            <th v-if="isColVisible('weight')">Weight</th>
            <th v-if="isColVisible('status')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('status')">
                <span>Status</span>
                <ArrowUp v-if="sortKey === 'status' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                <ArrowDown v-else-if="sortKey === 'status' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
              </button>
            </th>
            <th v-if="isColVisible('parent')">Parent Scorecard</th>
            <th v-if="isColVisible('supervisor')">Supervisor</th>
            <th v-if="isColVisible('realignment')">Realignment</th>
            <th v-if="isColVisible('state')">State</th>
            <th v-if="isColVisible('actions')" class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="paginatedScorecards.length === 0">
            <td :colspan="visibleColCount + 2" class="empty-row-cell">
              <div class="empty-state-box">
                <Target :size="30" class="empty-state-icon" />
                <p class="empty-state-title">No scorecards found</p>
                <p class="empty-state-sub">
                  Adjust your search or filters, or create a new scorecard.
                </p>
              </div>
            </td>
          </tr>

          <tr
            v-for="(row, _rowIdx) in paginatedScorecards"
            :key="row.id"
            class="erp-row"
            :class="{ 'row-selected': selectedRowIds.includes(row.id) }"
            @click="router.push(`/pms/scorecards/${row.id}`)"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox size="sm"
                  :modelValue="selectedRowIds.includes(row.id)"
                  :aria-label="`Select ${row.code}`"
                  @update:modelValue="toggleSelectRow(row.id)"
                />
            </td>
            <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
            <td v-if="isColVisible('scorecard')" class="td-lead" @click.stop>
              <div class="lead-cell-wrap">

                <div class="lead-text-stack" @click="router.push(`/pms/scorecards/${row.id}`)">
                  <span class="cell-primary-title">{{ row.name }}</span>
                  <span class="cell-subtext tabular-nums">{{ row.code }} · v{{ row.version }}</span>
                </div>
              </div>
            </td>
            <td v-if="isColVisible('subject')">
              <span class="tertiary-plain-text">
                {{ resolveScorecardSubjectDisplay(row).subjectName }}
              </span>
            </td>
            <td v-if="isColVisible('level')">
              <span class="tertiary-plain-text">
                {{ getScorecardLevelById(row.scorecard_level_id).name }}
              </span>
            </td>
            <td v-if="isColVisible('period')">
              <span class="tertiary-plain-text tabular-nums">
                {{ getPeriodRefById(row.performance_period_id)?.code || '—' }}
              </span>
            </td>
            <td v-if="isColVisible('weight')">
              <span class="tertiary-plain-text tabular-nums">
                {{ scorecardWeightLabel(row.id) }}
              </span>
            </td>
            <td v-if="isColVisible('status')">
              <BaseBadge
                clickable
                :color="getScorecardStateColor(row.scorecard_state)"
                size="sm"
                title="Click to change scorecard status"
                @click="handleOpenScorecardStatusTransition(row)"
              >
                {{ getScorecardStateLabel(row.scorecard_state) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('parent')">
              <span class="tertiary-plain-text tabular-nums">
                {{ getParentScorecardCode(row.parent_id) }}
              </span>
            </td>
            <td v-if="isColVisible('supervisor')">
              <span class="tertiary-plain-text">
                {{ getEmployeeRefById(row.supervisor_employee_id)?.name || '—' }}
              </span>
            </td>
            <td v-if="isColVisible('realignment')">
              <div class="inline-bool-cell">
                <FormToggle
                  size="sm"
                  :modelValue="hasScorecardRealignmentFlag(row.id)"
                  disabled
                  :aria-label="`Realignment flag for ${row.code}`"
                />
                <span class="tertiary-plain-text">
                  {{ hasScorecardRealignmentFlag(row.id) ? 'Yes' : 'No' }}
                </span>
              </div>
            </td>
            <td v-if="isColVisible('state')">
              <BaseBadge
                clickable
                :color="row.state === 'active' ? 'success' : 'gray'"
                size="sm"
                title="Click to change record state"
                @click="handleOpenScorecardStateTransition(row)"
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
                    title="Scorecard actions"
                    aria-label="Scorecard actions"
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
      :totalCount="filteredScorecards.length"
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

    <ActivityPopups ref="activityPopups" />
  </div>
</template>

<style scoped>
.list-page {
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
  grid-template-columns: repeat(2, minmax(0, 1fr));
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

@media (max-width: 1120px) {
  .metrics-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .metrics-grid,
  .filter-panel-grid {
    grid-template-columns: 1fr;
  }
}
</style>
