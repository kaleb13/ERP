<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Plus,
  Eye,
  Edit2,
  Check,
  X,
  Trash2,
  MoreVertical,
  ClipboardList,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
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
import { formatDisplayDate } from '../../utils/dateFormat';
import { scorecardsStore } from './scorecardData';
import {
  scorecardActivitiesStore,
  activityGroupOptions,
  activityStateOptions,
  getActivityGroupLabel,
  getActivityGroupColor,
  getActivityStateLabel,
  getActivityStateColor,
  resolveActivityAnchorDisplay,
  resolveActivityOwnerLabel,
  changeActivityState,
  doneBlocker,
  computeActivityCumulativeActual,
  computeActivityProgressPercent,
  type ScorecardActivityRecord
} from './actionPlanData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const handleOpenActivityStatusTransition = (row: ScorecardActivityRecord) => {
  const reasonRequired = new Set(['delayed', 'dropped']);
  openStatusModal({
    entityType: 'Action Plan Activity',
    entityName: row.name,
    current: row.activity_state,
    currentLabel: getActivityStateLabel(row.activity_state),
    currentColor: getActivityStateColor(row.activity_state),
    // Carrying over needs a later scorecard, so it is done on the activity page
    options: activityStateOptions.filter((opt) => opt.value !== 'carried_over').map((opt) => ({
      value: opt.value,
      label: opt.label,
      color: getActivityStateColor(opt.value),
      disabled: opt.value === 'done' && Boolean(doneBlocker(row)),
      description: opt.value === 'done' ? doneBlocker(row) || undefined : undefined,
      requiresReason: reasonRequired.has(opt.value),
      reasonLabel: `${opt.label} Reason`,
      reasonPlaceholder: `Explain why activity "${row.name}" is marked ${opt.label}...`
    })),
    onApply: (nextStatus, reason) => {
      const refused = changeActivityState(row, nextStatus as ScorecardActivityRecord['activity_state'], reason);
      if (refused) {
        toast.warning(refused);
        return;
      }
      toast.success(
        `Activity "${row.name}" status updated to ${getActivityStateLabel(row.activity_state)}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const handleOpenActivityStateTransition = (row: ScorecardActivityRecord) => {
  openStateModal({
    entityType: 'Action Plan Activity',
    entityName: row.name,
    current: row.state,
    onApply: (nextState, reason) => {
      row.state = nextState;
      toast.success(
        `Activity "${row.name}" is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Action Plans' }];

// ─── 4 Mandatory Operational KPI Cards (Bare on #FAFAFA Canvas) ──────────────
const kpiActiveActivities = computed(
  () => scorecardActivitiesStore.value.filter((a) => a.state === 'active').length
);

const kpiInProgress = computed(
  () =>
    scorecardActivitiesStore.value.filter(
      (a) => a.state === 'active' && a.activity_state === 'in_progress'
    ).length
);

const kpiCompleted = computed(
  () =>
    scorecardActivitiesStore.value.filter(
      (a) => a.state === 'active' && a.activity_state === 'done'
    ).length
);

const kpiDelayed = computed(
  () =>
    scorecardActivitiesStore.value.filter(
      (a) => a.state === 'active' && a.activity_state === 'delayed'
    ).length
);

// ─── Directory State ─────────────────────────────────────────────────────────
const searchQuery = ref('');
// The scorecard page opens this list on its own activities
const filterScorecard = ref(String(route.query.scorecardId ?? ''));
const filterGroup = ref('');
const filterStatus = ref('');
const filterState = ref('');
const sortKey = ref('name');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);

watch([searchQuery, filterScorecard, filterGroup, filterStatus, filterState], () => {
  currentPage.value = 1;
});

const columns = ref<ColumnDef[]>([
  { key: 'activity', label: 'Activity', visible: true, hideable: false },
  { key: 'group', label: 'Group', visible: true },
  { key: 'owner', label: 'Owner', visible: true },
  { key: 'progress', label: 'Progress', visible: true },
  { key: 'due_date', label: 'Due Date', visible: true },
  { key: 'status', label: 'Status', visible: true },
  { key: 'weight', label: 'Weight', visible: false },
  { key: 'evidence', label: 'Evidence', visible: false },
  { key: 'continuous', label: 'Continuous', visible: false },
  { key: 'state', label: 'State', visible: false },
  { key: 'actions', label: 'Actions', visible: true, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'name', label: 'Name' },
  { key: 'due_date', label: 'Due Date' },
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
      filterGroup.value,
      filterStatus.value,
      filterState.value
    ].filter(Boolean).length
);

const resetFilters = () => {
  filterScorecard.value = '';
  filterGroup.value = '';
  filterStatus.value = '';
  filterState.value = '';
  currentPage.value = 1;
};

const scorecardFilterOptions = computed(() =>
  scorecardsStore.value.map((s) => ({
    value: String(s.id),
    label: `${s.code} — ${s.name}`
  }))
);

const getScorecardCode = (scorecardId: number) =>
  scorecardsStore.value.find((s) => s.id === scorecardId)?.code || '—';

const filteredActivities = computed(() => {
  let list = [...scorecardActivitiesStore.value];

  if (searchQuery.value.trim()) {
    const q = searchQuery.value.toLowerCase().trim();
    list = list.filter((a) => {
      const anchor = resolveActivityAnchorDisplay(a);
      const owner = resolveActivityOwnerLabel(a).toLowerCase();
      const scCode = getScorecardCode(a.scorecard_id).toLowerCase();
      return (
        a.name.toLowerCase().includes(q) ||
        anchor.code.toLowerCase().includes(q) ||
        anchor.title.toLowerCase().includes(q) ||
        owner.includes(q) ||
        scCode.includes(q)
      );
    });
  }

  if (filterScorecard.value) {
    list = list.filter((a) => String(a.scorecard_id) === filterScorecard.value);
  }
  if (filterGroup.value) {
    list = list.filter((a) => a.activity_group === filterGroup.value);
  }
  if (filterStatus.value) {
    list = list.filter((a) => a.activity_state === filterStatus.value);
  }
  if (filterState.value) {
    list = list.filter((a) => a.state === filterState.value);
  }

  list.sort((a, b) => {
    const dir = sortOrder.value === 'asc' ? 1 : -1;
    if (sortKey.value === 'due_date') {
      const da = a.due_date || '9999-12-31';
      const db = b.due_date || '9999-12-31';
      return da.localeCompare(db) * dir;
    }
    if (sortKey.value === 'status') {
      return a.activity_state.localeCompare(b.activity_state) * dir;
    }
    return a.name.localeCompare(b.name) * dir;
  });

  return list;
});

const paginatedActivities = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredActivities.value.slice(start, start + perPage.value);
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
    paginatedActivities.value.length > 0 &&
    paginatedActivities.value.every((a) => selectedRowIds.value.includes(a.id))
);

const isPartiallySelected = computed(
  () =>
    paginatedActivities.value.some((a) => selectedRowIds.value.includes(a.id)) &&
    !isAllSelected.value
);

const toggleSelectAll = (checked: boolean) => {
  const ids = paginatedActivities.value.map((a) => a.id);
  selectedRowIds.value = checked ? Array.from(new Set([...selectedRowIds.value, ...ids])) : [];
};

const selectAllFiltered = () => {
  selectedRowIds.value = filteredActivities.value.map((a) => a.id);
};

const toggleSelectRow = (id: number) => {
  selectedRowIds.value = selectedRowIds.value.includes(id)
    ? selectedRowIds.value.filter((i) => i !== id)
    : [...selectedRowIds.value, id];
};

const isEditableActivity = (a: ScorecardActivityRecord) =>
  a.state === 'active' && ['planned', 'in_progress', 'delayed'].includes(a.activity_state);

const handleToggleState = async (a: ScorecardActivityRecord) => {
  const ok =
    a.state === 'active'
      ? await confirmDeactivate({
          entityType: 'Action Plan Activity',
          entityName: a.name
        })
      : await confirmActivate({
          entityType: 'Action Plan Activity',
          entityName: a.name
        });
  if (!ok) return;
  a.state = a.state === 'active' ? 'inactive' : 'active';
  if (a.state === 'inactive') {
    selectedRowIds.value = selectedRowIds.value.filter((id) => id !== a.id);
  }
  toast.success(`Activity marked as ${a.state === 'active' ? 'Active' : 'Inactive'}.`);
};

const handleDelete = async (a: ScorecardActivityRecord) => {
  if (a.activity_state !== 'planned') {
    toast.error('Only Planned activities without locked execution can be deleted.');
    return;
  }
  const ok = await confirmDelete({
    entityType: 'Action Plan Activity',
    entityName: a.name
  });
  if (!ok) return;
  scorecardActivitiesStore.value = scorecardActivitiesStore.value.filter(
    (item) => item.id !== a.id
  );
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== a.id);
  toast.success('Activity deleted.');
};

const handleBulkDeactivate = async () => {
  const targets = scorecardActivitiesStore.value.filter((a) =>
    selectedRowIds.value.includes(a.id)
  );
  if (targets.length === 0) return;
  const ok = await confirmDeactivate({
    entityType: targets.length === 1 ? 'Action Plan Activity' : 'Action Plan Activities',
    entityName: targets.length === 1 ? targets[0].name : `${targets.length} selected activities`,
    count: targets.length
  });
  if (!ok) return;
  const set = new Set(targets.map((t) => t.id));
  scorecardActivitiesStore.value.forEach((item) => {
    if (set.has(item.id)) item.state = 'inactive';
  });
  selectedRowIds.value = [];
  toast.success(`Deactivated ${targets.length} activity(ies).`);
};

const handleBulkDelete = async () => {
  const targets = scorecardActivitiesStore.value.filter((a) =>
    selectedRowIds.value.includes(a.id)
  );
  const nonPlanned = targets.filter((a) => a.activity_state !== 'planned');
  if (nonPlanned.length > 0) {
    toast.error('Only Planned activities can be deleted.');
    return;
  }
  if (targets.length === 0) return;
  const ok = await confirmDelete({
    entityType: targets.length === 1 ? 'Action Plan Activity' : 'Action Plan Activities',
    entityName: targets.length === 1 ? targets[0].name : `${targets.length} planned activities`,
    count: targets.length
  });
  if (!ok) return;
  const delSet = new Set(targets.map((t) => t.id));
  scorecardActivitiesStore.value = scorecardActivitiesStore.value.filter(
    (item) => !delSet.has(item.id)
  );
  selectedRowIds.value = [];
  toast.success(`Deleted ${delSet.size} planned activity(ies).`);
};

const getRowActionItems = (a: ScorecardActivityRecord): DropdownMenuItem[] => {
  const isActive = a.state === 'active';
  return [
    {
      key: 'view',
      label: 'View',
      icon: Eye,
      onClick: () => router.push(`/pms/action-plans/${a.id}`)
    },
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      disabled: !isEditableActivity(a),
      onClick: () => router.push(`/pms/action-plans/${a.id}/edit`)
    },
    {
      key: 'carry-over',
      label: 'Carry Over',
      icon: ArrowRight,
      disabled: !isEditableActivity(a),
      onClick: () => router.push(`/pms/action-plans/${a.id}?open=carry`)
    },
    { key: 'div-state', divider: true },
    {
      key: 'toggle-state',
      label: isActive ? 'Deactivate' : 'Activate',
      icon: isActive ? X : Check,
      onClick: () => handleToggleState(a)
    },
    { key: 'div-delete', divider: true },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      disabled: a.activity_state !== 'planned',
      onClick: () => handleDelete(a)
    }
  ];
};

function formatProgressCell(a: ScorecardActivityRecord): string {
  const actual = computeActivityCumulativeActual(a.id);
  if (a.target_value === null) return `${actual}`;
  const pct = computeActivityProgressPercent(a);
  return pct !== null ? `${actual} / ${a.target_value} (${pct}%)` : `${actual} / ${a.target_value}`;
}
</script>

<template>
  <div class="list-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- 4 Mandatory Operational KPI Cards (Bare on #FAFAFA Canvas) -->
    <div class="metrics-grid">
      <MetricCard
        label="Active Activities"
        :value="kpiActiveActivities"
        subtext="Action plan lines across scorecards"
        :icon="ClipboardList"
        :show-menu="false"
      />
      <MetricCard
        label="In Progress"
        :value="kpiInProgress"
        subtext="Being worked on now"
        :icon="Clock"
        :show-menu="false"
      />
      <MetricCard
        label="Completed"
        :value="kpiCompleted"
        subtext="Verified and closed activities"
        :icon="CheckCircle2"
        :show-menu="false"
      />
      <MetricCard
        label="Delayed"
        :value="kpiDelayed"
        subtext="Requiring corrective follow-up"
        :icon="AlertTriangle"
        :show-menu="false"
      />
    </div>

    <AppDataTable
      title="Action Plans"
      subtitle="Operational activities, RACI assignments, and targets by quarter, month, week or day."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search activity..."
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
      :totalEntries="filteredActivities.length"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      :showPagination="true"
      @toggleColumn="handleToggleColumn"
      @resetFilter="resetFilters"
    >
      <template #actions>
        <AppButton variant="primary" size="md" @click="router.push('/pms/action-plans/create')">
          <template #icon-left><Plus :size="15" /></template>
          Create Activity
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterScorecard"
            label="Scorecard"
            placeholder="Select Scorecard"
            :options="[{ value: '', label: 'All Scorecards' }, ...scorecardFilterOptions]"
            :teleport="true"
            clearable
          />
          <FormSelect
            v-model="filterGroup"
            label="Group"
            placeholder="Select Group"
            :options="[{ value: '', label: 'All Groups' }, ...activityGroupOptions]"
            :teleport="true"
            clearable
          />
          <FormSelect
            v-model="filterStatus"
            label="Status"
            placeholder="Select Status"
            :options="[{ value: '', label: 'All Statuses' }, ...activityStateOptions]"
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
                  aria-label="Select all activities"
                  @update:modelValue="(v) => toggleSelectAll(Boolean(v))"
                />
            </th>
            <th class="th-row-num">#</th>
            <th v-if="isColVisible('activity')" class="th-lead">
              <div class="lead-cell-wrap">

                <button type="button" class="th-sort-btn" @click="toggleColumnSort('name')">
                  <span>Activity</span>
                  <ArrowUp v-if="sortKey === 'name' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'name' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </div>
            </th>
            <th v-if="isColVisible('group')">Group</th>
            <th v-if="isColVisible('owner')">Owner</th>
            <th v-if="isColVisible('progress')">Progress</th>
            <th v-if="isColVisible('due_date')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('due_date')">
                <span>Due Date</span>
                <ArrowUp v-if="sortKey === 'due_date' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                <ArrowDown v-else-if="sortKey === 'due_date' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
              </button>
            </th>
            <th v-if="isColVisible('status')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('status')">
                <span>Status</span>
                <ArrowUp v-if="sortKey === 'status' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                <ArrowDown v-else-if="sortKey === 'status' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
              </button>
            </th>
            <th v-if="isColVisible('weight')">Weight</th>
            <th v-if="isColVisible('evidence')">Evidence</th>
            <th v-if="isColVisible('continuous')">Continuous</th>
            <th v-if="isColVisible('state')">State</th>
            <th v-if="isColVisible('actions')" class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="paginatedActivities.length === 0">
            <td :colspan="visibleColCount + 2" class="empty-row-cell">
              <div class="empty-state-box">
                <ClipboardList :size="30" class="empty-state-icon" />
                <p class="empty-state-title">No action plan activities found</p>
                <p class="empty-state-sub">
                  Adjust your search or filters, or create an activity.
                </p>
              </div>
            </td>
          </tr>

          <tr
            v-for="(row, _rowIdx) in paginatedActivities"
            :key="row.id"
            class="erp-row"
            :class="{ 'row-selected': selectedRowIds.includes(row.id) }"
            @click="router.push(`/pms/action-plans/${row.id}`)"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox size="sm"
                  :modelValue="selectedRowIds.includes(row.id)"
                  :aria-label="`Select ${row.name}`"
                  @update:modelValue="toggleSelectRow(row.id)"
                />
            </td>
            <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
            <td v-if="isColVisible('activity')" class="td-lead" @click.stop>
              <div class="lead-cell-wrap">

                <div class="lead-text-stack" @click="router.push(`/pms/action-plans/${row.id}`)">
                  <span class="cell-primary-title">{{ row.name }}</span>
                  <span class="cell-subtext tabular-nums">
                    {{ getScorecardCode(row.scorecard_id) }} · {{ resolveActivityAnchorDisplay(row).code }}
                  </span>
                </div>
              </div>
            </td>
            <td v-if="isColVisible('group')">
              <BaseBadge :color="getActivityGroupColor(row.activity_group)" size="sm">
                {{ getActivityGroupLabel(row.activity_group) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('owner')">
              <span class="tertiary-plain-text">{{ resolveActivityOwnerLabel(row) }}</span>
            </td>
            <td v-if="isColVisible('progress')">
              <span class="tertiary-plain-text tabular-nums">{{ formatProgressCell(row) }}</span>
            </td>
            <td v-if="isColVisible('due_date')">
              <span class="tertiary-plain-text">
                {{ row.is_continuous ? 'Continuous' : row.due_date ? formatDisplayDate(row.due_date) : '—' }}
              </span>
            </td>
            <td v-if="isColVisible('status')">
              <BaseBadge
                clickable
                :color="getActivityStateColor(row.activity_state)"
                size="sm"
                title="Click to change activity status"
                @click="handleOpenActivityStatusTransition(row)"
              >
                {{ getActivityStateLabel(row.activity_state) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('weight')">
              <span class="tertiary-plain-text tabular-nums">
                {{ row.weight_percent !== null ? `${row.weight_percent}%` : '—' }}
              </span>
            </td>
            <td v-if="isColVisible('evidence')">
              <div class="inline-bool-cell">
                <FormCheckbox size="sm" :modelValue="row.requires_evidence" disabled />
                <span class="tertiary-plain-text">{{ row.requires_evidence ? 'Yes' : 'No' }}</span>
              </div>
            </td>
            <td v-if="isColVisible('continuous')">
              <div class="inline-bool-cell">
                <FormCheckbox size="sm" :modelValue="row.is_continuous" disabled />
                <span class="tertiary-plain-text">{{ row.is_continuous ? 'Yes' : 'No' }}</span>
              </div>
            </td>
            <td v-if="isColVisible('state')">
              <BaseBadge
                clickable
                :color="row.state === 'active' ? 'success' : 'gray'"
                size="sm"
                title="Click to change record state"
                @click="handleOpenActivityStateTransition(row)"
              >
                {{ row.state === 'active' ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('actions')" class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getRowActionItems(row)" align="right" minWidth="184px">
                <template #trigger="{ toggle }">
                  <button
                    type="button"
                    class="btn-action-dots"
                    title="Activity actions"
                    aria-label="Activity actions"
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
      :totalCount="filteredActivities.length"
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
  min-width: 260px;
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
