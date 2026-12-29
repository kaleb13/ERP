<script setup lang="ts">
import { ref, computed, nextTick, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus,
  Eye,
  Edit2,
  Send,
  PenLine,
  Check,
  X,
  Trash2,
  MoreVertical,
  Activity,
  Clock,
  AlertTriangle,
  ArrowUp,
  ArrowDown,
  ExternalLink
} from 'lucide-vue-next';
import { useToast } from '../../composables/useToast';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../components/common/tables/AppDataTable.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import { formatDisplayDate, formatDisplayDateRange, todayIso } from '../../utils/dateFormat';
import { currentEmployeeId } from './evaluationSharedData';
import { getEmployeeRefById, scorecardsStore, type TargetBucket } from './scorecardData';
import { getBucketLabel } from './actionPlanData';
import { frequencyBucket } from './targetWindows';
import ReadingModal from './ReadingModal.vue';
import {
  scorecardMeasureActualsStore,
  actualEvidenceStore,
  evidenceBlocker,
  startSignoff,
  actualDataStateOptions,
  actualAssuranceStateOptions,
  bandFilterOptions,
  getDataStateLabel,
  getDataStateColor,
  getAssuranceLabel,
  getAssuranceColor,
  getSourceLabel,
  getStatusBandById,
  formatAchievement,
  formatMeasureNumeric,
  resolveActualMeasureMeta,
  getReadingTarget,
  getSignoffStepHolder,
  getWaitingStep,
  listResultsToEnter,
  type ResultToEnter,
  type ScorecardMeasureActualRecord
} from './measureActualData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStateModal, openStatusModal } = useStatusTransitionModal();

const handleOpenActualRecordStateTransition = (row: ScorecardMeasureActualRecord) => {
  openStateModal({
    entityType: 'Measure Result',
    entityName: resolveActualMeasureMeta(row).measureName,
    current: row.state,
    onApply: (nextState, reason) => {
      row.state = nextState;
      toast.success(
        `Measure result record is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Measure Results' }];

// ─── 4 Mandatory Operational KPI Cards (Bare on #FAFAFA Canvas) ──────────────

const activeActuals = computed(() =>
  scorecardMeasureActualsStore.value.filter((r) => r.state === 'active')
);

const kpiPendingSignoff = computed(() => activeActuals.value.filter(awaitsSignature).length);

const resultsToEnter = computed(listResultsToEnter);
const lateCount = computed(() => resultsToEnter.value.filter((r) => r.late).length);
const isReturned = (r: ScorecardMeasureActualRecord) => r.state === 'active' && r.assurance_state === 'returned';

// ─── Quick views: what still needs someone ───────────────────────────────────

type ResultView = 'all' | 'enter' | 'sign' | 'returned';
const resultView = ref<ResultView>('all');
const viewCards = computed(() => [
  {
    id: 'all' as const,
    label: 'All Results',
    value: scorecardMeasureActualsStore.value.length,
    subtext: 'On every scorecard',
    icon: Activity
  },
  {
    id: 'enter' as const,
    label: 'To Enter',
    value: resultsToEnter.value.length,
    subtext: `${lateCount.value} late`,
    icon: Clock
  },
  {
    id: 'sign' as const,
    label: 'To Sign Off',
    value: kpiPendingSignoff.value,
    subtext: 'Waiting for a signature',
    icon: PenLine
  },
  {
    id: 'returned' as const,
    label: 'Returned',
    value: activeActuals.value.filter(isReturned).length,
    subtext: 'Sent back to be fixed',
    icon: AlertTriangle
  }
]);
/** A second click on the open card goes back to every result. */
const showView = (id: ResultView) => (resultView.value = resultView.value === id ? 'all' : id);
const emptyText = computed(
  () =>
    ({
      all: 'No measure results match the active search or filters.',
      enter: 'No results to enter.',
      sign: 'No results are waiting for sign-off.',
      returned: 'No results have been returned.'
    })[resultView.value]
);

// ─── Directory State ─────────────────────────────────────────────────────────

const searchQuery = ref('');
const filterScorecard = ref('');
const filterBucket = ref('');
const filterBand = ref('');
const filterStatus = ref('');
const filterDataState = ref('');
const sortKey = ref('measure');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);

watch([resultView, searchQuery, filterScorecard, filterBucket, filterBand, filterStatus, filterDataState], () => {
  currentPage.value = 1;
});
// A tick made in one view must not delete rows that another view hides
watch(resultView, () => (selectedRowIds.value = []));

const intervalOptions = (['year', 'half_year', 'quarter', 'month', 'week', 'day'] as TargetBucket[]).map((value) => ({
  value,
  label: getBucketLabel(value)
}));

const columns = ref<ColumnDef[]>([
  { key: 'measure', label: 'Measure', visible: true, hideable: false },
  { key: 'window', label: 'Dates', visible: true },
  { key: 'target', label: 'Target', visible: true },
  { key: 'actual', label: 'Result', visible: true },
  { key: 'achievement', label: 'Achievement', visible: true },
  { key: 'band', label: 'Target Status', visible: true },
  { key: 'status', label: 'Status', visible: true },
  { key: 'data_state', label: 'Data State', visible: false },
  { key: 'bucket', label: 'Interval', visible: false },
  { key: 'source', label: 'Source', visible: false },
  { key: 'collector', label: 'Collector', visible: false },
  { key: 'state', label: 'State', visible: false },
  { key: 'actions', label: 'Actions', visible: true, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'measure', label: 'Measure' },
  { key: 'window', label: 'Dates' },
  { key: 'achievement', label: 'Achievement' },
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
    (resultView.value === 'enter' ? [filterScorecard.value, filterBucket.value] : [
      filterScorecard.value,
      filterBucket.value,
      filterBand.value,
      filterStatus.value,
      filterDataState.value
    ]).filter(Boolean).length
);

const resetFilters = () => {
  filterScorecard.value = '';
  filterBucket.value = '';
  filterBand.value = '';
  filterStatus.value = '';
  filterDataState.value = '';
  currentPage.value = 1;
};

const scorecardFilterOptions = computed(() =>
  scorecardsStore.value.map((s) => ({
    value: String(s.id),
    label: s.name
  }))
);

const isColVisible = (key: string) => columns.value.find((c) => c.key === key)?.visible ?? true;

const filteredActuals = computed(() => {
  let list = [...scorecardMeasureActualsStore.value];
  if (resultView.value === 'sign') list = list.filter(awaitsSignature);
  if (resultView.value === 'returned') list = list.filter(isReturned);

  if (searchQuery.value.trim()) {
    const q = searchQuery.value.toLowerCase().trim();
    list = list.filter((row) => {
      const meta = resolveActualMeasureMeta(row);
      return (
        row.code.toLowerCase().includes(q) ||
        meta.measureName.toLowerCase().includes(q) ||
        (meta.scorecard?.code.toLowerCase().includes(q) ?? false) ||
        (meta.scorecard?.name.toLowerCase().includes(q) ?? false) ||
        meta.collectorName.toLowerCase().includes(q)
      );
    });
  }

  if (filterScorecard.value) {
    list = list.filter((r) => String(r.scorecard_id) === filterScorecard.value);
  }
  if (filterBucket.value) {
    list = list.filter((r) => r.bucket === filterBucket.value);
  }
  if (filterBand.value) {
    list = list.filter((r) => getStatusBandById(r.status_band_id)?.code === filterBand.value);
  }
  if (filterStatus.value) {
    list = list.filter((r) => r.assurance_state === filterStatus.value);
  }
  if (filterDataState.value) {
    list = list.filter((r) => r.data_state === filterDataState.value);
  }

  list.sort((a, b) => {
    let cmp = 0;
    if (sortKey.value === 'window') {
      cmp = a.bucket_start.localeCompare(b.bucket_start);
    } else if (sortKey.value === 'achievement') {
      cmp = (a.achievement_percent ?? -1) - (b.achievement_percent ?? -1);
    } else if (sortKey.value === 'status') {
      cmp = a.assurance_state.localeCompare(b.assurance_state);
    } else {
      const ma = resolveActualMeasureMeta(a).measureName;
      const mb = resolveActualMeasureMeta(b).measureName;
      cmp = ma.localeCompare(mb);
    }
    return sortOrder.value === 'asc' ? cmp : -cmp;
  });

  return list;
});

const paginatedActuals = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredActuals.value.slice(start, start + perPage.value);
});

const filteredToEnter = computed(() => {
  const q = searchQuery.value.toLowerCase().trim();
  return resultsToEnter.value.filter(
    (r) =>
      (!q || [r.measure.name, r.scorecard.name, r.scorecard.code].some((t) => t.toLowerCase().includes(q))) &&
      (!filterScorecard.value || String(r.scorecard.id) === filterScorecard.value) &&
      (!filterBucket.value || frequencyBucket[r.measure.frequency] === filterBucket.value)
  );
});
const paginatedToEnter = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredToEnter.value.slice(start, start + perPage.value);
});

const targetOf = (r: ResultToEnter) => {
  const show = (value: number | null) => formatMeasureNumeric(value, r.measure.unit, r.measure.currency_id);
  if (r.measure.polarity === 'within_range') {
    return `${show(r.measure.range_min ?? null)} to ${show(r.measure.range_max ?? null)}`;
  }
  return show(r.record ? r.record.target_value : getReadingTarget(r.measure, r));
};

const waitingFor = (row: ScorecardMeasureActualRecord) => {
  const step = awaitsSignature(row) ? getWaitingStep(row.id) : null;
  return step ? getSignoffStepHolder(step) : '—';
};

// ─── Result popup ────────────────────────────────────────────────────────────

const readingModal = ref<InstanceType<typeof ReadingModal> | null>(null);
const modalScorecardId = ref(0);

async function enterResult(r: ResultToEnter) {
  modalScorecardId.value = r.scorecard.id;
  await nextTick();
  readingModal.value?.open(r.measure, r.period, r.record, r.start);
}

async function editReturned(row: ScorecardMeasureActualRecord) {
  const { measure } = resolveActualMeasureMeta(row);
  if (!measure) return;
  modalScorecardId.value = row.scorecard_id;
  await nextTick();
  readingModal.value?.open(measure, { start: row.bucket_start, end: row.bucket_end }, row);
}

const allSelectedOnPage = computed(
  () =>
    paginatedActuals.value.length > 0 &&
    paginatedActuals.value.every((r) => selectedRowIds.value.includes(r.id))
);

const isSomeSelectedOnPage = computed(
  () =>
    paginatedActuals.value.some((r) => selectedRowIds.value.includes(r.id)) &&
    !allSelectedOnPage.value
);

const toggleSelectAll = (checked: boolean) => {
  const pageIds = paginatedActuals.value.map((r) => r.id);
  if (checked) {
    selectedRowIds.value = Array.from(new Set([...selectedRowIds.value, ...pageIds]));
  } else {
    selectedRowIds.value = selectedRowIds.value.filter((id) => !pageIds.includes(id));
  }
};

const toggleRowSelection = (id: number, checked: boolean) => {
  if (checked) {
    if (!selectedRowIds.value.includes(id)) selectedRowIds.value.push(id);
  } else {
    selectedRowIds.value = selectedRowIds.value.filter((rId) => rId !== id);
  }
};

// ─── Row Actions ─────────────────────────────────────────────────────────────

const openDetail = (row: ScorecardMeasureActualRecord) => {
  router.push(`/pms/measure-actuals/${row.id}`);
};

const submitReading = (row: ScorecardMeasureActualRecord) => {
  if (evidenceBlocker(resolveActualMeasureMeta(row).measure, actualEvidenceStore.value[row.id] ?? [])) {
    openReading(row);
    return;
  }
  startSignoff(row);
  row.activity_log.unshift({
    id: Date.now(),
    actor: getEmployeeRefById(currentEmployeeId.value)?.name || 'Collector',
    action: `submitted ${row.code} for sign-off.`,
    changed_at: todayIso()
  });
  toast.success(`${row.code} submitted.`);
};

const openReading = (row: ScorecardMeasureActualRecord) =>
  router.push(`/pms/measure-actuals/${row.id}?record=1`);

const awaitsSignature = (row: ScorecardMeasureActualRecord) =>
  row.state === 'active' &&
  row.actual_value !== null &&
  (row.assurance_state === 'pending' || row.assurance_state === 'in_progress');

const canMoveStatus = (row: ScorecardMeasureActualRecord) =>
  awaitsSignature(row) || canSubmitReading(row);

/** Signatures are given on the result's page; only sending it back in happens here. */
const openStatusMenu = (row: ScorecardMeasureActualRecord) => {
  const openPage = () => openDetail(row);
  openStatusModal({
    entityType: 'Status',
    entityName: resolveActualMeasureMeta(row).measureName,
    current: row.assurance_state,
    currentLabel: getAssuranceLabel(row.assurance_state),
    currentColor: getAssuranceColor(row.assurance_state),
    options:
      row.assurance_state === 'returned'
        ? [{ value: 'pending', label: 'Pending', color: 'warning', description: 'Send it for sign-off again' }]
        : (['accepted', 'returned', 'rejected'] as const).map((value) => ({
            value,
            label: getAssuranceLabel(value),
            color: getAssuranceColor(value),
            openPage
          })),
    onApply: () => submitReading(row)
  });
};

const handleToggleState = async (row: ScorecardMeasureActualRecord) => {
  const meta = resolveActualMeasureMeta(row);
  if (row.state === 'active') {
    const ok = await confirmDeactivate({
      entityType: 'Measure Result',
      entityName: `${row.code} — ${meta.measureName}`
    });
    if (!ok) return;
    row.state = 'inactive';
    toast.success(`${row.code} deactivated.`);
  } else {
    const ok = await confirmActivate({
      entityType: 'Measure Result',
      entityName: `${row.code} — ${meta.measureName}`
    });
    if (!ok) return;
    row.state = 'active';
    toast.success(`${row.code} activated.`);
  }
};

const handleDeleteSingle = async (row: ScorecardMeasureActualRecord) => {
  const ok = await confirmDelete({
    entityType: 'Measure Result',
    entityName: row.code
  });
  if (!ok) return;
  scorecardMeasureActualsStore.value = scorecardMeasureActualsStore.value.filter(
    (r) => r.id !== row.id
  );
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== row.id);
  toast.success(`${row.code} deleted.`);
};

const handleBulkDelete = async () => {
  if (selectedRowIds.value.length === 0) return;
  const locked = scorecardMeasureActualsStore.value.filter(
    (r) => r.locked_at && selectedRowIds.value.includes(r.id)
  );
  if (locked.length > 0) {
    toast.error(`Locked results cannot be deleted: ${locked.map((r) => r.code).join(', ')}.`);
    return;
  }
  const ok = await confirmDelete({
    entityType: 'Measure Result',
    entityName: `${selectedRowIds.value.length} selected`,
    count: selectedRowIds.value.length
  });
  if (!ok) return;
  const ids = new Set(selectedRowIds.value);
  scorecardMeasureActualsStore.value = scorecardMeasureActualsStore.value.filter(
    (r) => !ids.has(r.id)
  );
  selectedRowIds.value = [];
  toast.success('Selected results deleted.');
};

// Same rule as the row menu's Submit action: the status badge is clickable only when Submit is allowed.
const canSubmitReading = (row: ScorecardMeasureActualRecord) =>
  !row.locked_at && row.state === 'active' && row.assurance_state === 'returned' && row.actual_value !== null;

const getRowActionItems = (row: ScorecardMeasureActualRecord): DropdownMenuItem[] => {
  const items: DropdownMenuItem[] = [
    {
      key: 'view',
      label: 'View',
      icon: Eye,
      onClick: () => openDetail(row)
    }
  ];

  if (!row.locked_at && row.state === 'active') {
    items.push({
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      onClick: () => router.push(`/pms/measure-actuals/${row.id}/edit`)
    });
  }

  if (
    !row.locked_at &&
    row.state === 'active' &&
    row.assurance_state === 'returned' &&
    row.actual_value !== null
  ) {
    items.push({
      key: 'submit',
      label: 'Submit',
      icon: Send,
      onClick: () => submitReading(row)
    });
  }

  if (row.actual_value === null && row.state === 'active') {
    items.push({ key: 'enter', label: 'Create Result', icon: Edit2, onClick: () => openReading(row) });
  }

  if (awaitsSignature(row)) {
    items.push({ key: 'sign', label: 'Sign Off', icon: PenLine, onClick: () => openDetail(row) });
  }

  if (row.locked_at && row.state === 'active') {
    items.push({
      key: 'correct',
      label: 'Correct',
      icon: Edit2,
      onClick: () => router.push(`/pms/measure-actuals/${row.id}?correct=1`)
    });
  }

  items.push({ key: 'div-life', divider: true });
  items.push({
    key: 'toggle',
    label: row.state === 'active' ? 'Deactivate' : 'Activate',
    icon: row.state === 'active' ? X : Check,
    onClick: () => handleToggleState(row)
  });
  // A locked result is only corrected, so its history stays
  if (!row.locked_at) {
    items.push({
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      onClick: () => handleDeleteSingle(row)
    });
  }

  return items;
};
</script>

<template>
  <div class="list-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- Each card shows its own rows in the table below -->
    <div class="metrics-grid">
      <MetricCard
        v-for="card in viewCards"
        :key="card.id"
        :label="card.label"
        :value="card.value"
        :subtext="card.subtext"
        :icon="card.icon"
        :show-menu="false"
        :selected="resultView === card.id"
        clickable
        @click="showView(card.id)"
      />
    </div>

    <AppDataTable
      title="Measure Results"
      subtitle="What each scorecard measure really achieved, compared with its target and signed off by the people named on the measure."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search result..."
      :columns="resultView === 'enter' ? [] : columns"
      :sortOptions="sortOptions"
      v-model:currentSort="sortKey"
      v-model:sortOrder="sortOrder"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      :totalEntries="resultView === 'enter' ? filteredToEnter.length : filteredActuals.length"
      :filterCount="activeFilterCount"
      :showSort="resultView !== 'enter'"
      @toggleColumn="(k) => { const c = columns.find((col) => col.key === k); if (c) c.visible = !c.visible; }"
      @resetFilter="resetFilters"
    >
      <template #actions>
        <AppButton variant="primary" size="md" @click="router.push('/pms/measure-actuals/create')">
          <Plus :size="16" />
          <span>Create Result</span>
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterScorecard"
            label="Scorecard"
            placeholder="Select Scorecard"
            :options="scorecardFilterOptions"
            clearable
            clearLabel="All Scorecards"
          />
          <FormSelect
            v-model="filterBucket"
            label="Interval"
            placeholder="Select Interval"
            :options="intervalOptions"
            clearable
            clearLabel="All Intervals"
          />
          <template v-if="resultView !== 'enter'">
          <FormSelect
            v-model="filterBand"
            label="Target Status"
            placeholder="Select Status"
            :options="bandFilterOptions"
            clearable
            clearLabel="All Statuses"
          />
          <FormSelect
            v-model="filterStatus"
            label="Status"
            placeholder="Select Status"
            :options="actualAssuranceStateOptions"
            clearable
            clearLabel="All Statuses"
          />
          <FormSelect
            v-model="filterDataState"
            label="Data State"
            placeholder="Select State"
            :options="actualDataStateOptions"
            clearable
            clearLabel="All States"
          />
          </template>
        </div>
      </template>

      <table v-if="resultView === 'enter'" class="erp-table">
        <thead>
          <tr>
            <th class="th-row-num">#</th>
            <th class="th-lead">Measure</th>
            <th class="th-dates">Dates</th>
            <th>Target</th>
            <th>Due</th>
            <th class="th-actions has-button">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(r, idx) in paginatedToEnter" :key="r.key">
            <td class="td-row-num tabular-nums">{{ (currentPage - 1) * perPage + idx + 1 }}</td>
            <td class="td-lead">
              <div class="lead-text-stack">
                <span class="cell-primary">{{ r.measure.name }}</span>
                <span class="cell-subtext">{{ r.scorecard.name }}</span>
              </div>
            </td>
            <td class="td-dates tabular-nums">{{ formatDisplayDateRange(r.start, r.end) }}</td>
            <td class="tabular-nums">{{ targetOf(r) }}</td>
            <td class="tabular-nums">
              <BaseBadge v-if="r.late" color="error" size="sm">Late</BaseBadge>
              <template v-else>{{ formatDisplayDate(r.end) }}</template>
            </td>
            <td>
              <AppButton variant="secondary-gray" size="sm" @click="enterResult(r)">
                Create Result
                <template #icon-right><ExternalLink :size="14" /></template>
              </AppButton>
            </td>
          </tr>
          <tr v-if="paginatedToEnter.length === 0">
            <td colspan="6" class="empty-table-cell">{{ emptyText }}</td>
          </tr>
        </tbody>
      </table>

      <table v-else class="erp-table">
        <thead>
          <tr>
            <th class="th-checkbox">
              <FormCheckbox
                  size="sm"
                  :modelValue="allSelectedOnPage"
                  :indeterminate="isSomeSelectedOnPage"
                  @update:modelValue="(v) => toggleSelectAll(Boolean(v))"
                />
            </th>
            <th class="th-row-num">#</th>
            <th v-if="isColVisible('measure')" class="th-lead sortable-th" @click="toggleColumnSort('measure')">
              <div class="lead-cell-wrap" @click.stop>

                <span class="th-sort-btn" @click="toggleColumnSort('measure')">
                  <span>Measure</span>
                  <ArrowUp v-if="sortKey === 'measure' && sortOrder === 'asc'" :size="16" class="sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'measure' && sortOrder === 'desc'" :size="16" class="sort-icon" />
                </span>
              </div>
            </th>
            <th v-if="isColVisible('window')" class="th-dates sortable-th" @click="toggleColumnSort('window')">
              <span class="th-sort-btn">
                <span>Dates</span>
                <ArrowUp v-if="sortKey === 'window' && sortOrder === 'asc'" :size="16" class="sort-icon" />
                <ArrowDown v-else-if="sortKey === 'window' && sortOrder === 'desc'" :size="16" class="sort-icon" />
              </span>
            </th>
            <th v-if="isColVisible('target')">Target</th>
            <th v-if="isColVisible('actual')">Result</th>
            <th v-if="isColVisible('achievement')" class="sortable-th" @click="toggleColumnSort('achievement')">
              <span class="th-sort-btn">
                <span>Achievement</span>
                <ArrowUp v-if="sortKey === 'achievement' && sortOrder === 'asc'" :size="16" class="sort-icon" />
                <ArrowDown v-else-if="sortKey === 'achievement' && sortOrder === 'desc'" :size="16" class="sort-icon" />
              </span>
            </th>
            <th v-if="isColVisible('band')">Target Status</th>
            <th v-if="isColVisible('status')" class="sortable-th" @click="toggleColumnSort('status')">
              <span class="th-sort-btn">
                <span>Status</span>
                <ArrowUp v-if="sortKey === 'status' && sortOrder === 'asc'" :size="16" class="sort-icon" />
                <ArrowDown v-else-if="sortKey === 'status' && sortOrder === 'desc'" :size="16" class="sort-icon" />
              </span>
            </th>
            <th v-if="resultView === 'sign'">Waiting For</th>
            <th v-if="isColVisible('data_state')">Data State</th>
            <th v-if="isColVisible('bucket')">Interval</th>
            <th v-if="isColVisible('source')">Source</th>
            <th v-if="isColVisible('collector')">Collector</th>
            <th v-if="isColVisible('state')">State</th>
            <th class="th-actions" :class="{ 'has-button': resultView !== 'all' }">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(row, _rowIdx) in paginatedActuals"
            :key="row.id"
            class="clickable-row"
            :class="{ 'row-selected': selectedRowIds.includes(row.id) }"
            @click="openDetail(row)"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox
                    size="sm"
                    :modelValue="selectedRowIds.includes(row.id)"
                    @update:modelValue="(c) => toggleRowSelection(row.id, Boolean(c))"
                  />
            </td>
            <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
            <td v-if="isColVisible('measure')" class="td-lead">
              <div class="lead-cell-wrap">
                
                <div class="lead-text-stack">
                  <span class="cell-primary">{{ resolveActualMeasureMeta(row).measureName }}</span>
                  <span class="cell-subtext tabular-nums">
                    {{ row.code }} · {{ resolveActualMeasureMeta(row).scorecard?.code || '—' }}
                  </span>
                </div>
              </div>
            </td>
            <td v-if="isColVisible('window')" class="td-dates">
              <span class="tabular-nums">{{ formatDisplayDateRange(row.bucket_start, row.bucket_end) }}</span>
            </td>
            <td v-if="isColVisible('target')">
              <span class="tabular-nums">
                {{ formatMeasureNumeric(row.target_value, resolveActualMeasureMeta(row).unit, resolveActualMeasureMeta(row).currency) }}
              </span>
            </td>
            <td v-if="isColVisible('actual')">
              <span class="tabular-nums">
                {{ formatMeasureNumeric(row.actual_value, resolveActualMeasureMeta(row).unit, resolveActualMeasureMeta(row).currency) }}
              </span>
            </td>
            <td v-if="isColVisible('achievement')">
              <span class="tabular-nums">{{ formatAchievement(row.achievement_percent) }}</span>
            </td>
            <td v-if="isColVisible('band')">
              <BaseBadge
                v-if="getStatusBandById(row.status_band_id)"
                :color="getStatusBandById(row.status_band_id)!.badge_color"
                size="sm"
              >
                {{ getStatusBandById(row.status_band_id)!.name }}
              </BaseBadge>
              <span v-else>—</span>
            </td>
            <td v-if="isColVisible('status')">
              <BaseBadge
                :clickable="canMoveStatus(row)"
                :title="canMoveStatus(row) ? 'Click to change status' : undefined"
                :color="getAssuranceColor(row.assurance_state)"
                size="sm"
                @click="canMoveStatus(row) && openStatusMenu(row)"
              >
                {{ getAssuranceLabel(row.assurance_state) }}
              </BaseBadge>
            </td>
            <td v-if="resultView === 'sign'">{{ waitingFor(row) }}</td>
            <td v-if="isColVisible('data_state')">
              <BaseBadge
                :color="getDataStateColor(row.data_state)"
                size="sm"
              >
                {{ getDataStateLabel(row.data_state) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('bucket')">
              <span>{{ getBucketLabel(row.bucket) }}</span>
            </td>
            <td v-if="isColVisible('source')">
              <span>{{ getSourceLabel(row.source_type) }}</span>
            </td>
            <td v-if="isColVisible('collector')">
              <span>{{ resolveActualMeasureMeta(row).collectorName }}</span>
            </td>
            <td v-if="isColVisible('state')">
              <BaseBadge
                clickable
                :color="row.state === 'active' ? 'success' : 'gray'"
                size="sm"
                title="Click to change record state"
                @click="handleOpenActualRecordStateTransition(row)"
              >
                {{ row.state === 'active' ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>
            <td class="td-actions" @click.stop>
              <div class="row-actions">
                <AppButton v-if="resultView === 'sign'" variant="secondary-gray" size="sm" @click="openDetail(row)">
                  Sign Off
                  <template #icon-right><ExternalLink :size="14" /></template>
                </AppButton>
                <AppButton v-else-if="resultView === 'returned' && !row.locked_at" variant="secondary-gray" size="sm" @click="editReturned(row)">
                  Edit Result
                  <template #icon-right><ExternalLink :size="14" /></template>
                </AppButton>
                <BaseDropdownMenu :items="getRowActionItems(row)" align="right">
                  <template #trigger="{ toggle }">
                    <button
                      type="button"
                      class="btn-action-dots"
                      aria-label="Row actions"
                      @click="toggle"
                    >
                      <MoreVertical :size="18" />
                    </button>
                  </template>
                </BaseDropdownMenu>
              </div>
            </td>
          </tr>

          <tr v-if="paginatedActuals.length === 0">
            <td :colspan="columns.filter((c) => c.visible).length + 3" class="empty-table-cell">
              {{ emptyText }}
            </td>
          </tr>
        </tbody>
      </table>
    </AppDataTable>

    <ReadingModal ref="readingModal" :scorecard-id="modalScorecardId" />

    <TableFloatingBar
      :show="selectedRowIds.length > 0"
      :selectedCount="selectedRowIds.length"
      :showChangeStatus="false"
      :showActivate="false"
      :showDuplicate="false"
      :showEdit="false"
      :showExport="false"
      :showMore="false"
      @delete="handleBulkDelete"
      @close="selectedRowIds = []"
    />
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
  display: flex;
  flex-wrap: wrap;
  gap: 14px 16px;
  width: 100%;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table th {
  height: 36px;
  padding: 8px 16px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  text-align: left;
  white-space: nowrap;
}

.erp-table th.th-lead {
  width: 260px;
  padding-left: 24px;
}

.erp-table th.th-actions {
  width: 80px;
  text-align: center;
  padding-right: 24px;
}

.erp-table th.th-actions.has-button {
  width: 200px;
  text-align: left;
}

/* The dots keep to the right edge, so they line up on rows without a button */
.row-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.row-actions > :first-child:not(:last-child) {
  margin-right: auto;
}

.sortable-th {
  cursor: pointer;
  user-select: none;
}

.th-sort-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.sort-icon {
  color: var(--alias-color-icon-secondary, #404040);
  flex-shrink: 0;
}

.erp-table tbody td {
  padding: 12px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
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

.clickable-row {
  cursor: pointer;
  transition: background-color 0.14s ease;
}

.clickable-row:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.lead-cell-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
}

.lead-text-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.cell-primary {
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

.btn-action-dots {
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--alias-color-icon-tertiary, #737373);
  cursor: pointer;
}

.empty-table-cell {
  text-align: center !important;
  padding: 36px 24px !important;
  color: var(--alias-color-text-tertiary, #737373) !important;
}

@media (max-width: 1120px) {
  .metrics-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .metrics-grid {
    grid-template-columns: 1fr;
  }
}
</style>
