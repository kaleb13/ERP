<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus,
  Eye,
  Edit2,
  CheckCircle2,
  XCircle,
  Check,
  X,
  Trash2,
  MoreVertical,
  ClipboardCheck,
  Calendar,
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
import { formatDisplayDate, formatDisplayDateRange, todayIso } from '../../utils/dateFormat';
import { performancePeriodsStore } from './performancePeriodData';
import { getEmployeeRefById } from './scorecardData';
import {
  performanceReviewsStore,
  performanceReviewActionsStore,
  reviewLevelOptions,
  reviewCadenceOptions,
  reviewStateOptions,
  getReviewLevelLabel,
  getReviewLevelColor,
  getReviewCadenceLabel,
  getReviewStyleLabel,
  getReviewStateLabel,
  getReviewStateColor,
  resolveReviewScopeLabel,
  getReviewActions,
  type PerformanceReviewRecord
} from './performanceReviewData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const handleOpenReviewStatusTransition = (row: PerformanceReviewRecord) => {
  openStatusModal({
    entityType: 'Performance Review',
    entityName: row.code,
    current: row.review_state,
    currentLabel: getReviewStateLabel(row.review_state),
    currentColor: getReviewStateColor(row.review_state),
    options: reviewStateOptions.map((opt) => ({
      value: opt.value,
      label: opt.label,
      color: getReviewStateColor(opt.value),
      requiresReason: opt.value === 'cancelled',
      reasonLabel: 'Cancellation Reason',
      reasonPlaceholder: `Explain why review ${row.code} is cancelled...`
    })),
    onApply: (nextStatus, reason) => {
      row.review_state = nextStatus as PerformanceReviewRecord['review_state'];
      toast.success(
        `Review ${row.code} updated to ${getReviewStateLabel(row.review_state)}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const handleOpenReviewStateTransition = (row: PerformanceReviewRecord) => {
  openStateModal({
    entityType: 'Performance Review',
    entityName: row.code,
    current: row.state,
    onApply: (nextState, reason) => {
      row.state = nextState;
      toast.success(
        `Review ${row.code} is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Performance Reviews' }];

// ─── 4 Mandatory Operational KPIs (Bare on #FAFAFA Canvas) ───────────────────

const activeReviews = computed(() =>
  performanceReviewsStore.value.filter((r) => r.state === 'active')
);

const kpiTotalReviews = computed(() => activeReviews.value.length);

const kpiScheduled = computed(
  () => activeReviews.value.filter((r) => r.review_state === 'scheduled').length
);

const kpiHeld = computed(
  () => activeReviews.value.filter((r) => r.review_state === 'held').length
);

const kpiOpenActions = computed(
  () =>
    performanceReviewActionsStore.value.filter(
      (a) =>
        a.state === 'active' &&
        (a.action_state === 'open' ||
          a.action_state === 'in_progress' ||
          a.action_state === 'overdue')
    ).length
);

// ─── Directory State ─────────────────────────────────────────────────────────

const searchQuery = ref('');
const filterPeriod = ref('');
const filterLevel = ref('');
const filterCadence = ref('');
const filterStatus = ref('');
const filterState = ref('');
const sortKey = ref('scheduled_at');
const sortOrder = ref<'asc' | 'desc'>('desc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);

watch([searchQuery, filterPeriod, filterLevel, filterCadence, filterStatus, filterState], () => {
  currentPage.value = 1;
});

const columns = ref<ColumnDef[]>([
  { key: 'review', label: 'Review', visible: true, hideable: false },
  { key: 'level', label: 'Level', visible: true },
  { key: 'cadence', label: 'Cadence', visible: true },
  { key: 'window', label: 'Window', visible: true },
  { key: 'scheduled_at', label: 'Date', visible: true },
  { key: 'follow_ups', label: 'Follow-Ups', visible: true },
  { key: 'status', label: 'Status', visible: true },
  { key: 'style', label: 'Style', visible: false },
  { key: 'chair', label: 'Chair', visible: false },
  { key: 'minutes', label: 'Minutes', visible: false },
  { key: 'state', label: 'State', visible: false },
  { key: 'actions', label: 'Actions', visible: true, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'review', label: 'Review' },
  { key: 'window', label: 'Window' },
  { key: 'scheduled_at', label: 'Date' },
  { key: 'status', label: 'Status' }
];

const toggleColumnSort = (key: string) => {
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortKey.value = key;
    sortOrder.value = key === 'scheduled_at' ? 'desc' : 'asc';
  }
};

function handleToggleColumn(key: string) {
  const col = columns.value.find((c) => c.key === key);
  if (col) {
    col.visible = !col.visible;
  }
}

const activeFilterCount = computed(
  () =>
    [
      filterPeriod.value,
      filterLevel.value,
      filterCadence.value,
      filterStatus.value,
      filterState.value
    ].filter(Boolean).length
);

const resetFilters = () => {
  filterPeriod.value = '';
  filterLevel.value = '';
  filterCadence.value = '';
  filterStatus.value = '';
  filterState.value = '';
};

const periodFilterOptions = computed(() =>
  performancePeriodsStore.value
    .filter((p) => p.state === 'active')
    .map((p) => ({ value: String(p.id), label: `${p.code} — ${p.name}` }))
);

const stateFilterOptions = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' }
];

// ─── Filtering, Sorting & Pagination ─────────────────────────────────────────

const filteredReviews = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const list = performanceReviewsStore.value.filter((row) => {
    if (filterPeriod.value && String(row.performance_period_id) !== filterPeriod.value) return false;
    if (filterLevel.value && row.review_level !== filterLevel.value) return false;
    if (filterCadence.value && row.cadence !== filterCadence.value) return false;
    if (filterStatus.value && row.review_state !== filterStatus.value) return false;
    if (filterState.value && row.state !== filterState.value) return false;

    if (q) {
      const scope = resolveReviewScopeLabel(row);
      const chair = row.chair_employee_id
        ? getEmployeeRefById(row.chair_employee_id)?.name || ''
        : '';
      const hay = [
        row.code,
        scope,
        chair,
        getReviewLevelLabel(row.review_level),
        getReviewCadenceLabel(row.cadence),
        getReviewStateLabel(row.review_state)
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return [...list].sort((a, b) => {
    if (sortKey.value === 'window') {
      return a.covers_from.localeCompare(b.covers_from) * dir;
    }
    if (sortKey.value === 'scheduled_at') {
      return (a.held_at || a.scheduled_at).localeCompare(b.held_at || b.scheduled_at) * dir;
    }
    if (sortKey.value === 'status') {
      return a.review_state.localeCompare(b.review_state) * dir;
    }
    return a.code.localeCompare(b.code) * dir;
  });
});

const paginatedReviews = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredReviews.value.slice(start, start + perPage.value);
});

// ─── Selection ───────────────────────────────────────────────────────────────

const allVisibleSelected = computed(
  () =>
    paginatedReviews.value.length > 0 &&
    paginatedReviews.value.every((r) => selectedRowIds.value.includes(r.id))
);

const toggleSelectAllVisible = (checked: boolean) => {
  const ids = paginatedReviews.value.map((r) => r.id);
  if (checked) {
    selectedRowIds.value = Array.from(new Set([...selectedRowIds.value, ...ids]));
  } else {
    selectedRowIds.value = selectedRowIds.value.filter((id) => !ids.includes(id));
  }
};

const toggleRowSelection = (id: number, checked: boolean) => {
  if (checked) {
    if (!selectedRowIds.value.includes(id)) selectedRowIds.value = [...selectedRowIds.value, id];
  } else {
    selectedRowIds.value = selectedRowIds.value.filter((x) => x !== id);
  }
};

// ─── Display & Row Actions ───────────────────────────────────────────────────

function isColVisible(key: string): boolean {
  const col = columns.value.find((c) => c.key === key);
  return Boolean(col && col.visible);
}

function getChairName(chairId: number | null): string {
  if (!chairId) return '—';
  return getEmployeeRefById(chairId)?.name || '—';
}

function getFollowUpSummary(reviewId: number): string {
  const actions = getReviewActions(reviewId);
  const doneCount = actions.filter((a) => a.action_state === 'done').length;
  const openCount = actions.filter(
    (a) => a.action_state === 'open' || a.action_state === 'in_progress' || a.action_state === 'overdue'
  ).length;
  return `${openCount} open · ${doneCount} done`;
}

function openDetail(row: PerformanceReviewRecord) {
  router.push(`/pms/reviews/${row.id}`);
}

function recordReviewHeld(row: PerformanceReviewRecord) {
  const stamp = todayIso();
  row.review_state = 'held';
  row.held_at = stamp;
  row.logs.unshift({
    id: Date.now(),
    actor: getChairName(row.chair_employee_id) !== '—' ? getChairName(row.chair_employee_id) : 'Chair',
    action: `recorded performance review ${row.code} as Held.`,
    changed_at: stamp
  });
  toast.success(`${row.code} marked as Held.`);
}

function cancelReview(row: PerformanceReviewRecord) {
  const stamp = todayIso();
  row.review_state = 'cancelled';
  row.logs.unshift({
    id: Date.now(),
    actor: getChairName(row.chair_employee_id) !== '—' ? getChairName(row.chair_employee_id) : 'Chair',
    action: `cancelled scheduled sitting ${row.code}.`,
    changed_at: stamp
  });
  toast.warning(`${row.code} cancelled.`);
}

async function toggleState(row: PerformanceReviewRecord) {
  if (row.state === 'active') {
    const ok = await confirmDeactivate({ entityType: 'Performance Review', entityName: row.code });
    if (!ok) return;
    row.state = 'inactive';
    toast.success(`${row.code} deactivated.`);
  } else {
    const ok = await confirmActivate({ entityType: 'Performance Review', entityName: row.code });
    if (!ok) return;
    row.state = 'active';
    toast.success(`${row.code} activated.`);
  }
}

async function deleteRow(row: PerformanceReviewRecord) {
  const ok = await confirmDelete({ entityType: 'Performance Review', entityName: row.code });
  if (!ok) return;
  performanceReviewsStore.value = performanceReviewsStore.value.filter((r) => r.id !== row.id);
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== row.id);
  toast.success(`${row.code} deleted.`);
}

async function handleBulkDelete() {
  const count = selectedRowIds.value.length;
  if (count === 0) return;
  const ok = await confirmDelete({ entityType: 'Performance Review', count });
  if (!ok) return;
  const idSet = new Set(selectedRowIds.value);
  performanceReviewsStore.value = performanceReviewsStore.value.filter((r) => !idSet.has(r.id));
  selectedRowIds.value = [];
  toast.success(`${count} performance review(s) deleted.`);
}

function getRowActionItems(row: PerformanceReviewRecord): DropdownMenuItem[] {
  const items: DropdownMenuItem[] = [
    {
      key: 'view',
      label: 'View',
      icon: Eye,
      onClick: () => openDetail(row)
    }
  ];

  if (row.state === 'active' && !row.approved_at && row.review_state !== 'cancelled') {
    items.push({
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      onClick: () => router.push(`/pms/reviews/${row.id}/edit`)
    });
  }

  if (row.state === 'active' && row.review_state === 'scheduled') {
    items.push({
      key: 'hold',
      label: 'Record Held',
      icon: CheckCircle2,
      onClick: () => recordReviewHeld(row)
    });
  }

  let needsDivider = true;
  if (row.state === 'active' && row.review_state === 'scheduled') {
    items.push({ key: 'div-cancel', divider: true });
    items.push({
      key: 'cancel',
      label: 'Cancel',
      icon: XCircle,
      destructive: true,
      onClick: () => cancelReview(row)
    });
    needsDivider = false;
  }

  if (needsDivider) {
    items.push({ key: 'div-state', divider: true });
  }

  items.push({
    key: 'toggle-state',
    label: row.state === 'active' ? 'Deactivate' : 'Activate',
    icon: row.state === 'active' ? X : Check,
    onClick: () => toggleState(row)
  });

  items.push({
    key: 'delete',
    label: 'Delete',
    icon: Trash2,
    destructive: true,
    onClick: () => deleteRow(row)
  });

  return items;
}
</script>

<template>
  <div class="list-page">
    <!-- Transparent Canvas Breadcrumb -->
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- 4 Mandatory Operational KPIs Bare on #FAFAFA Canvas -->
    <section class="metrics-grid">
      <MetricCard
        label="Total Reviews"
        :value="String(kpiTotalReviews)"
        subtext="Active review sittings"
        :icon="ClipboardCheck"
        :show-menu="false"
      />
      <MetricCard
        label="Scheduled"
        :value="String(kpiScheduled)"
        subtext="Upcoming sittings"
        :icon="Calendar"
        :show-menu="false"
      />
      <MetricCard
        label="Held"
        :value="String(kpiHeld)"
        subtext="Completed review sessions"
        :icon="CheckCircle2"
        :show-menu="false"
      />
      <MetricCard
        label="Open Actions"
        :value="String(kpiOpenActions)"
        subtext="Follow-up decisions pending"
        :icon="AlertTriangle"
        :show-menu="false"
      />
    </section>

    <!-- Single-Table Directory -->
    <AppDataTable
      title="Performance Reviews"
      subtitle="Structured team, unit, committee, and stakeholder follow-up sittings with minutes and action carryover."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search review..."
      :columns="columns"
      v-model:currentSort="sortKey"
      v-model:sortOrder="sortOrder"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      :totalEntries="filteredReviews.length"
      :filterCount="activeFilterCount"
      :showSort="true"
      :sortOptions="sortOptions"
      @toggleColumn="handleToggleColumn"
      @resetFilter="resetFilters"
    >
      <template #actions>
        <AppButton
          variant="primary"
          size="sm"
          @click="router.push('/pms/reviews/create')"
        >
          <template #icon-left><Plus :size="15" /></template>
          Create Review
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterPeriod"
            label="Period"
            placeholder="Select Period"
            :options="periodFilterOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="filterLevel"
            label="Level"
            placeholder="Select Level"
            :options="reviewLevelOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="filterCadence"
            label="Cadence"
            placeholder="Select Cadence"
            :options="reviewCadenceOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="filterStatus"
            label="Status"
            placeholder="Select Status"
            :options="reviewStateOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="filterState"
            label="State"
            placeholder="Select State"
            :options="stateFilterOptions"
            :clearable="true"
            :teleport="true"
          />
        </div>
      </template>

      <table class="erp-table">
        <thead>
          <tr>
            <th class="th-checkbox">
              <FormCheckbox
                    size="sm"
                    :modelValue="allVisibleSelected"
                    @update:modelValue="(v) => toggleSelectAllVisible(Boolean(v))"
                  />
            </th>
            <th class="th-row-num">#</th>
            <th v-if="isColVisible('review')" class="th-lead sortable-th" @click="toggleColumnSort('review')">
              <div class="lead-cell-wrap">
                
                <span class="th-sort-btn">
                  <span>Review</span>
                  <ArrowUp v-if="sortKey === 'review' && sortOrder === 'asc'" :size="16" class="sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'review' && sortOrder === 'desc'" :size="16" class="sort-icon" />
                </span>
              </div>
            </th>
            <th v-if="isColVisible('level')">Level</th>
            <th v-if="isColVisible('cadence')">Cadence</th>
            <th v-if="isColVisible('window')" class="sortable-th" @click="toggleColumnSort('window')">
              <span class="th-sort-btn">
                <span>Window</span>
                <ArrowUp v-if="sortKey === 'window' && sortOrder === 'asc'" :size="16" class="sort-icon" />
                <ArrowDown v-else-if="sortKey === 'window' && sortOrder === 'desc'" :size="16" class="sort-icon" />
              </span>
            </th>
            <th v-if="isColVisible('scheduled_at')" class="sortable-th" @click="toggleColumnSort('scheduled_at')">
              <span class="th-sort-btn">
                <span>Date</span>
                <ArrowUp v-if="sortKey === 'scheduled_at' && sortOrder === 'asc'" :size="16" class="sort-icon" />
                <ArrowDown v-else-if="sortKey === 'scheduled_at' && sortOrder === 'desc'" :size="16" class="sort-icon" />
              </span>
            </th>
            <th v-if="isColVisible('follow_ups')">Follow-Ups</th>
            <th v-if="isColVisible('status')" class="sortable-th" @click="toggleColumnSort('status')">
              <span class="th-sort-btn">
                <span>Status</span>
                <ArrowUp v-if="sortKey === 'status' && sortOrder === 'asc'" :size="16" class="sort-icon" />
                <ArrowDown v-else-if="sortKey === 'status' && sortOrder === 'desc'" :size="16" class="sort-icon" />
              </span>
            </th>
            <th v-if="isColVisible('style')">Style</th>
            <th v-if="isColVisible('chair')">Chair</th>
            <th v-if="isColVisible('minutes')">Minutes</th>
            <th v-if="isColVisible('state')">State</th>
            <th class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(row, _rowIdx) in paginatedReviews"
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
            <td v-if="isColVisible('review')" class="td-lead">
              <div class="lead-cell-wrap">
                
                <div class="lead-text-stack">
                  <span class="cell-primary tabular-nums">{{ row.code }}</span>
                  <span class="cell-subtext">
                    {{ resolveReviewScopeLabel(row) }} · {{ getChairName(row.chair_employee_id) }}
                  </span>
                </div>
              </div>
            </td>
            <td v-if="isColVisible('level')">
              <BaseBadge :color="getReviewLevelColor(row.review_level)" size="sm">
                {{ getReviewLevelLabel(row.review_level) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('cadence')">
              <span>{{ getReviewCadenceLabel(row.cadence) }}</span>
            </td>
            <td v-if="isColVisible('window')">
              <span class="tabular-nums">{{ formatDisplayDateRange(row.covers_from, row.covers_to) }}</span>
            </td>
            <td v-if="isColVisible('scheduled_at')">
              <span class="tabular-nums">{{ formatDisplayDate(row.held_at || row.scheduled_at) }}</span>
            </td>
            <td v-if="isColVisible('follow_ups')">
              <span class="tabular-nums">{{ getFollowUpSummary(row.id) }}</span>
            </td>
            <td v-if="isColVisible('status')">
              <BaseBadge
                clickable
                :color="getReviewStateColor(row.review_state)"
                size="sm"
                title="Click to change review status"
                @click="handleOpenReviewStatusTransition(row)"
              >
                {{ getReviewStateLabel(row.review_state) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('style')">
              <span>{{ getReviewStyleLabel(row.style) }}</span>
            </td>
            <td v-if="isColVisible('chair')">
              <span>{{ getChairName(row.chair_employee_id) }}</span>
            </td>
            <td v-if="isColVisible('minutes')">
              <BaseBadge :color="row.approved_at ? 'success' : 'warning'" size="sm">
                {{ row.approved_at ? 'Approved' : 'Pending' }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('state')">
              <BaseBadge
                clickable
                :color="row.state === 'active' ? 'success' : 'gray'"
                size="sm"
                title="Click to change record state"
                @click="handleOpenReviewStateTransition(row)"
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

          <tr v-if="paginatedReviews.length === 0">
            <td :colspan="columns.filter((c) => c.visible).length + 2" class="empty-table-cell">
              No performance reviews match the active search or filters.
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
  width: 280px;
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
