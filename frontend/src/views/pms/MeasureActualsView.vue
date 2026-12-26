<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus,
  Eye,
  Edit2,
  Send,
  Lock,
  Check,
  X,
  Trash2,
  MoreVertical,
  Activity,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ArrowUp,
  ArrowDown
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
import { formatDisplayDateRange, todayIso } from '../../utils/dateFormat';
import { scorecardsStore } from './scorecardData';
import { activityBucketOptions, getBucketLabel } from './actionPlanData';
import {
  scorecardMeasureActualsStore,
  actualDataStateOptions,
  actualAssuranceStateOptions,
  bandFilterOptions,
  getDataStateLabel,
  getDataStateColor,
  getAssuranceLabel,
  getAssuranceColor,
  getSourceLabel,
  getStatusBandById,
  formatMeasureNumeric,
  resolveActualMeasureMeta,
  type ScorecardMeasureActualRecord
} from './measureActualData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const handleOpenAssuranceTransition = (row: ScorecardMeasureActualRecord) => {
  const reasonRequired = new Set(['returned', 'rejected']);
  openStatusModal({
    entityType: 'Assurance Status',
    entityName: resolveActualMeasureMeta(row).measureName,
    current: row.assurance_state,
    currentLabel: getAssuranceLabel(row.assurance_state),
    currentColor: getAssuranceColor(row.assurance_state),
    options: actualAssuranceStateOptions.map((opt) => ({
      value: opt.value,
      label: opt.label,
      color: getAssuranceColor(opt.value),
      requiresReason: reasonRequired.has(opt.value),
      reasonLabel: `${opt.label} Reason`,
      reasonPlaceholder: `Enter assurance note for marking actual as ${opt.label}...`
    })),
    onApply: (nextStatus, reason) => {
      row.assurance_state = nextStatus as ScorecardMeasureActualRecord['assurance_state'];
      toast.success(
        `Assurance status updated to ${getAssuranceLabel(row.assurance_state)}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const handleOpenDataStateTransition = (row: ScorecardMeasureActualRecord) => {
  openStatusModal({
    entityType: 'Actual Data State',
    entityName: resolveActualMeasureMeta(row).measureName,
    current: row.data_state,
    currentLabel: getDataStateLabel(row.data_state),
    currentColor: getDataStateColor(row.data_state),
    options: actualDataStateOptions.map((opt) => ({
      value: opt.value,
      label: opt.label,
      color: getDataStateColor(opt.value),
      requiresReason: opt.value === 'corrected',
      reasonLabel: 'Correction Reason',
      reasonPlaceholder: 'Explain what changed in this corrected actual...'
    })),
    onApply: (nextStatus, reason) => {
      row.data_state = nextStatus as ScorecardMeasureActualRecord['data_state'];
      toast.success(
        `Data state updated to ${getDataStateLabel(row.data_state)}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const handleOpenActualRecordStateTransition = (row: ScorecardMeasureActualRecord) => {
  openStateModal({
    entityType: 'Measure Actual',
    entityName: resolveActualMeasureMeta(row).measureName,
    current: row.state,
    onApply: (nextState, reason) => {
      row.state = nextState;
      toast.success(
        `Measure actual record is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Measure Actuals' }];

// ─── 4 Mandatory Operational KPI Cards (Bare on #FAFAFA Canvas) ──────────────

const activeActuals = computed(() =>
  scorecardMeasureActualsStore.value.filter((r) => r.state === 'active')
);

const kpiTotalReadings = computed(() => activeActuals.value.length);

const kpiPendingSignoff = computed(
  () =>
    activeActuals.value.filter(
      (r) => r.assurance_state === 'pending' || r.assurance_state === 'in_progress'
    ).length
);

const kpiOnTarget = computed(
  () =>
    activeActuals.value.filter((r) => {
      const band = getStatusBandById(r.status_band_id);
      return band?.code === 'GREEN';
    }).length
);

const kpiMissingOrReturned = computed(
  () =>
    activeActuals.value.filter(
      (r) => r.data_state === 'missing' || r.assurance_state === 'returned'
    ).length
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

watch([searchQuery, filterScorecard, filterBucket, filterBand, filterStatus, filterDataState], () => {
  currentPage.value = 1;
});

const columns = ref<ColumnDef[]>([
  { key: 'measure', label: 'Measure', visible: true, hideable: false },
  { key: 'window', label: 'Window', visible: true },
  { key: 'target', label: 'Target', visible: true },
  { key: 'actual', label: 'Actual', visible: true },
  { key: 'achievement', label: 'Achievement', visible: true },
  { key: 'band', label: 'Band', visible: true },
  { key: 'status', label: 'Status', visible: true },
  { key: 'data_state', label: 'Data', visible: false },
  { key: 'bucket', label: 'Bucket', visible: false },
  { key: 'source', label: 'Source', visible: false },
  { key: 'collector', label: 'Collector', visible: false },
  { key: 'state', label: 'State', visible: false },
  { key: 'actions', label: 'Actions', visible: true, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'measure', label: 'Measure' },
  { key: 'window', label: 'Window' },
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
    [
      filterScorecard.value,
      filterBucket.value,
      filterBand.value,
      filterStatus.value,
      filterDataState.value
    ].filter(Boolean).length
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

const handleSubmitReading = (row: ScorecardMeasureActualRecord) => {
  row.data_state = 'provisional';
  row.assurance_state = 'pending';
  row.activity_log.unshift({
    id: Date.now(),
    actor: 'Tigist Alemu',
    action: `submitted ${row.code} for assurance sign-off.`,
    changed_at: todayIso()
  });
  toast.success(`${row.code} submitted for sign-off.`);
};

const handleLockReading = (row: ScorecardMeasureActualRecord) => {
  row.locked_at = todayIso();
  row.locked_by_employee_id = 201;
  row.data_state = 'final';
  row.activity_log.unshift({
    id: Date.now(),
    actor: 'Girma Bekele',
    action: `locked ${row.code} at ${row.actual_value}.`,
    changed_at: todayIso()
  });
  toast.success(`${row.code} locked.`);
};

const handleToggleState = async (row: ScorecardMeasureActualRecord) => {
  const meta = resolveActualMeasureMeta(row);
  if (row.state === 'active') {
    const ok = await confirmDeactivate({
      entityType: 'Measure Actual',
      entityName: `${row.code} — ${meta.measureName}`
    });
    if (!ok) return;
    row.state = 'inactive';
    toast.success(`${row.code} deactivated.`);
  } else {
    const ok = await confirmActivate({
      entityType: 'Measure Actual',
      entityName: `${row.code} — ${meta.measureName}`
    });
    if (!ok) return;
    row.state = 'active';
    toast.success(`${row.code} activated.`);
  }
};

const handleDeleteSingle = async (row: ScorecardMeasureActualRecord) => {
  const ok = await confirmDelete({
    entityType: 'Measure Actual',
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
  const ok = await confirmDelete({
    entityType: 'Measure Actual',
    entityName: `${selectedRowIds.value.length} selected`,
    count: selectedRowIds.value.length
  });
  if (!ok) return;
  const ids = new Set(selectedRowIds.value);
  scorecardMeasureActualsStore.value = scorecardMeasureActualsStore.value.filter(
    (r) => !ids.has(r.id)
  );
  selectedRowIds.value = [];
  toast.success('Selected readings deleted.');
};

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
    (row.data_state === 'provisional' || row.assurance_state === 'returned') &&
    row.actual_value !== null
  ) {
    items.push({
      key: 'submit',
      label: 'Submit',
      icon: Send,
      onClick: () => handleSubmitReading(row)
    });
  }

  if (
    !row.locked_at &&
    row.state === 'active' &&
    (row.assurance_state === 'accepted' ||
      (row.assurance_state === 'not_required' && row.data_state === 'final'))
  ) {
    items.push({
      key: 'lock',
      label: 'Lock',
      icon: Lock,
      onClick: () => handleLockReading(row)
    });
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
  items.push({
    key: 'delete',
    label: 'Delete',
    icon: Trash2,
    destructive: true,
    onClick: () => handleDeleteSingle(row)
  });

  return items;
};
</script>

<template>
  <div class="list-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- 4 Operational KPI Cards (Bare on #FAFAFA Canvas) -->
    <div class="metrics-grid">
      <MetricCard
        label="Total Readings"
        :value="kpiTotalReadings"
        subtext="Active bucket entries"
        :icon="Activity"
        :show-menu="false"
      />
      <MetricCard
        label="Pending Sign-Off"
        :value="kpiPendingSignoff"
        subtext="Awaiting validator or verifier"
        :icon="Clock"
        :show-menu="false"
      />
      <MetricCard
        label="On Target"
        :value="kpiOnTarget"
        subtext="Meeting green band"
        :icon="CheckCircle2"
        :show-menu="false"
      />
      <MetricCard
        label="Missing Readings"
        :value="kpiMissingOrReturned"
        subtext="Missing or returned"
        :icon="AlertTriangle"
        :show-menu="false"
      />
    </div>

    <AppDataTable
      title="Measure Actuals"
      subtitle="Track periodic indicator readings, traffic-light achievement, and ordered data assurance sign-offs."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search actual..."
      :columns="columns"
      :sortOptions="sortOptions"
      v-model:currentSort="sortKey"
      v-model:sortOrder="sortOrder"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      :totalEntries="filteredActuals.length"
      :filterCount="activeFilterCount"
      :showSort="true"
      @toggleColumn="(k) => { const c = columns.find((col) => col.key === k); if (c) c.visible = !c.visible; }"
      @resetFilter="resetFilters"
    >
      <template #actions>
        <AppButton variant="primary" size="md" @click="router.push('/pms/measure-actuals/create')">
          <Plus :size="16" />
          <span>Create Actual</span>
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
            label="Bucket"
            placeholder="Select Bucket"
            :options="activityBucketOptions"
            clearable
            clearLabel="All Buckets"
          />
          <FormSelect
            v-model="filterBand"
            label="Band"
            placeholder="Select Band"
            :options="bandFilterOptions"
            clearable
            clearLabel="All Bands"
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
            label="Data"
            placeholder="Select Data"
            :options="actualDataStateOptions"
            clearable
            clearLabel="All Readings"
          />
        </div>
      </template>

      <table class="erp-table">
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
            <th v-if="isColVisible('window')" class="sortable-th" @click="toggleColumnSort('window')">
              <span class="th-sort-btn">
                <span>Window</span>
                <ArrowUp v-if="sortKey === 'window' && sortOrder === 'asc'" :size="16" class="sort-icon" />
                <ArrowDown v-else-if="sortKey === 'window' && sortOrder === 'desc'" :size="16" class="sort-icon" />
              </span>
            </th>
            <th v-if="isColVisible('target')">Target</th>
            <th v-if="isColVisible('actual')">Actual</th>
            <th v-if="isColVisible('achievement')" class="sortable-th" @click="toggleColumnSort('achievement')">
              <span class="th-sort-btn">
                <span>Achievement</span>
                <ArrowUp v-if="sortKey === 'achievement' && sortOrder === 'asc'" :size="16" class="sort-icon" />
                <ArrowDown v-else-if="sortKey === 'achievement' && sortOrder === 'desc'" :size="16" class="sort-icon" />
              </span>
            </th>
            <th v-if="isColVisible('band')">Band</th>
            <th v-if="isColVisible('status')" class="sortable-th" @click="toggleColumnSort('status')">
              <span class="th-sort-btn">
                <span>Status</span>
                <ArrowUp v-if="sortKey === 'status' && sortOrder === 'asc'" :size="16" class="sort-icon" />
                <ArrowDown v-else-if="sortKey === 'status' && sortOrder === 'desc'" :size="16" class="sort-icon" />
              </span>
            </th>
            <th v-if="isColVisible('data_state')">Data</th>
            <th v-if="isColVisible('bucket')">Bucket</th>
            <th v-if="isColVisible('source')">Source</th>
            <th v-if="isColVisible('collector')">Collector</th>
            <th v-if="isColVisible('state')">State</th>
            <th class="th-actions">Actions</th>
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
            <td v-if="isColVisible('window')">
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
              <span class="tabular-nums">
                {{ row.achievement_percent !== null ? `${row.achievement_percent.toFixed(1)}%` : '—' }}
              </span>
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
                clickable
                :color="getAssuranceColor(row.assurance_state)"
                size="sm"
                title="Click to change assurance status"
                @click="handleOpenAssuranceTransition(row)"
              >
                {{ getAssuranceLabel(row.assurance_state) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('data_state')">
              <BaseBadge
                clickable
                :color="getDataStateColor(row.data_state)"
                size="sm"
                title="Click to change data state"
                @click="handleOpenDataStateTransition(row)"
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
            </td>
          </tr>

          <tr v-if="paginatedActuals.length === 0">
            <td :colspan="columns.filter((c) => c.visible).length + 2" class="empty-table-cell">
              No measure actuals match the active search or filters.
            </td>
          </tr>
        </tbody>
      </table>
    </AppDataTable>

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
  width: 310px;
  padding-left: 24px;
}

.erp-table th.th-actions {
  width: 80px;
  text-align: center;
  padding-right: 24px;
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
