<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus,
  Users,
  UserCheck,
  UserPlus,
  Network,
  AlertCircle,
  ArrowUp,
  ArrowDown,
  MoreVertical,
  Eye,
  Edit2,
  Power,
  Trash2
} from 'lucide-vue-next';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../components/common/tables/AppDataTable.vue';
import AvatarGroup, { type AvatarItem } from '../../components/common/ui/AvatarGroup.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import { useToast } from '../../composables/useToast';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import { formatDisplayDate, formatDisplayDateRange } from '../../utils/dateFormat';
import { scorecardsStore } from './scorecardData';
import { performanceReviewsStore } from './performanceReviewData';
import { performanceMonthlyResultsStore } from './monthlyResultData';
import { performanceFeedbackStore } from './performanceFeedbackData';
import {
  performanceTeamsStore,
  performanceTeamMembersStore,
  pmsEntitiesCatalog,
  pmsOrgUnitsCatalog,
  performanceTeamTypeOptions,
  getTeamTypeLabel,
  getTeamTypeBadgeColor,
  getTeamRoleLabel,
  getActiveTeamMembers,
  getTeamLeader,
  getEntityById,
  getOrgUnitRefById,
  getEmployeeRefById,
  syncPmsTeamsCatalog,
  setTeamState,
  describeReopen,
  isCurrentTenure,
  type PerformanceTeamRecord,
  type PerformanceTeamType
} from './performanceTeamData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStatusModal } = useStatusTransitionModal();

const handleOpenTeamStateTransition = (row: PerformanceTeamRecord) => {
  openStatusModal({
    entityType: 'Performance Team',
    entityName: `${row.name} (${row.code})`,
    current: row.state,
    options: [
      { value: 'active', label: 'Active', color: 'success', description: describeReopen(row) },
      { value: 'inactive', label: 'Inactive', color: 'gray', description: 'Paused, history is kept' }
    ],
    onApply: (next) => applyTeamState(row, next as 'active' | 'inactive')
  });
};

function applyTeamState(row: PerformanceTeamRecord, next: 'active' | 'inactive') {
  const result = setTeamState(row, next);
  if (result.ok) toast.success(result.message);
  else toast.error(result.message);
}

const searchQuery = ref('');
const entityFilter = ref<string[]>([]);
const unitFilter = ref<string>('');
const typeFilter = ref<PerformanceTeamType | ''>('');
const stateFilter = ref<'active' | 'inactive' | ''>('');
const missingLeaderOnly = ref(false);

const sortKey = ref('name');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);

const columns = ref<ColumnDef[]>([
  { key: 'team', label: 'Team Name', visible: true, sortable: true, hideable: false },
  { key: 'unit', label: 'Unit', visible: true, sortable: true },
  { key: 'team_type', label: 'Type', visible: true, sortable: true },
  { key: 'leader', label: 'Leader', visible: true, sortable: true },
  { key: 'members', label: 'Members', visible: true, sortable: false },
  { key: 'window', label: 'Window', visible: true, sortable: true },
  { key: 'entity', label: 'Entity', visible: false, sortable: true },
  { key: 'state', label: 'State', visible: true, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'name', label: 'Team Name' },
  { key: 'unit', label: 'Unit' },
  { key: 'team_type', label: 'Type' },
  { key: 'leader', label: 'Leader' },
  { key: 'window', label: 'Start Date' },
  { key: 'state', label: 'State' }
];

const entityOptions = computed(() =>
  pmsEntitiesCatalog.map((e) => ({ value: String(e.id), label: e.name }))
);

const unitOptions = computed(() => {
  const list =
    entityFilter.value.length > 0
      ? pmsOrgUnitsCatalog.filter((u) => entityFilter.value.includes(String(u.entity_id)))
      : pmsOrgUnitsCatalog;
  return list.map((u) => ({ value: String(u.id), label: u.name }));
});

const stateOptions = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' }
];

const isColVisible = (key: string) => {
  const col = columns.value.find((c) => c.key === key);
  return col ? col.visible !== false : true;
};

const visibleColCount = computed(
  () => columns.value.filter((c) => c.visible !== false).length
);

function handleToggleColumn(colKey: string) {
  const col = columns.value.find((c) => c.key === colKey);
  if (col && col.hideable !== false) {
    col.visible = col.visible === false;
  }
}

function toggleColumnSort(key: string) {
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortKey.value = key;
    sortOrder.value = 'asc';
  }
}

const activeFilterCount = computed(() => {
  let count = 0;
  if (entityFilter.value.length > 0) count += 1;
  if (unitFilter.value) count += 1;
  if (typeFilter.value) count += 1;
  if (stateFilter.value) count += 1;
  if (missingLeaderOnly.value) count += 1;
  return count;
});

function resetFilters() {
  searchQuery.value = '';
  entityFilter.value = [];
  unitFilter.value = '';
  typeFilter.value = '';
  stateFilter.value = '';
  missingLeaderOnly.value = false;
  currentPage.value = 1;
}

function toggleMissingLeaderFilter() {
  missingLeaderOnly.value = !missingLeaderOnly.value;
  currentPage.value = 1;
}

function resolveLeaderName(teamId: number): string {
  const leader = getTeamLeader(teamId);
  if (!leader) return 'Unassigned';
  return getEmployeeRefById(leader.employee_id)?.name ?? `Employee #${leader.employee_id}`;
}

const ROLE_SORT_ORDER: Record<string, number> = {
  leader: 0,
  secretary: 1,
  member: 2
};

function getActiveMemberAvatars(teamId: number): AvatarItem[] {
  const seenEmployees = new Set<number>();
  return [...getActiveTeamMembers(teamId)]
    .sort((a, b) => (ROLE_SORT_ORDER[a.role] ?? 9) - (ROLE_SORT_ORDER[b.role] ?? 9))
    .filter((m) => {
      if (seenEmployees.has(m.employee_id)) return false;
      seenEmployees.add(m.employee_id);
      return true;
    })
    .map((m) => {
      const emp = getEmployeeRefById(m.employee_id);
      return {
        id: m.id,
        name: emp?.name ?? `Employee #${m.employee_id}`,
        role: getTeamRoleLabel(m.role),
        src: emp?.avatar
      };
    });
}

function formatTeamWindow(row: PerformanceTeamRecord): string {
  if (row.end_date) {
    return formatDisplayDateRange(row.start_date, row.end_date);
  }
  return `Standing · ${formatDisplayDate(row.start_date)}`;
}

// ─── 4 Top KPIs ──────────────────────────────────────────────────────────────

const activeTeamsCount = computed(
  () => performanceTeamsStore.value.filter((t) => t.state === 'active').length
);

const peerOneToFiveCount = computed(
  () =>
    performanceTeamsStore.value.filter(
      (t) => t.state === 'active' && t.team_type === 'change_army_1to5'
    ).length
);

const activeMembersTotalCount = computed(
  () =>
    performanceTeamMembersStore.value.filter(
      (m) => m.state === 'active' && isCurrentTenure(m.end_date)
    ).length
);

const missingLeaderCount = computed(
  () =>
    performanceTeamsStore.value.filter(
      (t) => t.state === 'active' && !getTeamLeader(t.id)
    ).length
);

// ─── Filtering, Sorting & Pagination ─────────────────────────────────────────

const filteredRows = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const list = performanceTeamsStore.value.filter((row) => {
    if (
      entityFilter.value.length > 0 &&
      !entityFilter.value.includes(String(row.entity_id))
    ) {
      return false;
    }
    if (unitFilter.value && row.organization_unit_id !== Number(unitFilter.value)) return false;
    if (typeFilter.value && row.team_type !== typeFilter.value) return false;
    if (stateFilter.value && row.state !== stateFilter.value) return false;
    if (missingLeaderOnly.value && (row.state !== 'active' || getTeamLeader(row.id))) return false;

    if (q) {
      const unitName = getOrgUnitRefById(row.organization_unit_id)?.name ?? '';
      const entityName = getEntityById(row.entity_id)?.name ?? '';
      const leaderName = resolveLeaderName(row.id);
      const haystack = [
        row.name,
        row.code,
        unitName,
        entityName,
        leaderName,
        getTeamTypeLabel(row.team_type)
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  return [...list].sort((a, b) => {
    const dir = sortOrder.value === 'asc' ? 1 : -1;
    let va = '';
    let vb = '';
    switch (sortKey.value) {
      case 'unit':
        va = getOrgUnitRefById(a.organization_unit_id)?.name ?? '';
        vb = getOrgUnitRefById(b.organization_unit_id)?.name ?? '';
        break;
      case 'team_type':
        va = getTeamTypeLabel(a.team_type);
        vb = getTeamTypeLabel(b.team_type);
        break;
      case 'leader':
        va = resolveLeaderName(a.id);
        vb = resolveLeaderName(b.id);
        break;
      case 'window':
        va = a.start_date;
        vb = b.start_date;
        break;
      case 'entity':
        va = getEntityById(a.entity_id)?.name ?? '';
        vb = getEntityById(b.entity_id)?.name ?? '';
        break;
      case 'state':
        va = a.state;
        vb = b.state;
        break;
      default:
        va = a.name;
        vb = b.name;
    }
    return va.localeCompare(vb) * dir;
  });
});

const paginatedRows = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredRows.value.slice(start, start + perPage.value);
});

const isAllSelected = computed(
  () =>
    paginatedRows.value.length > 0 &&
    paginatedRows.value.every((r) => selectedRowIds.value.includes(r.id))
);

const isPartiallySelected = computed(() => {
  const count = paginatedRows.value.filter((r) => selectedRowIds.value.includes(r.id)).length;
  return count > 0 && count < paginatedRows.value.length;
});

function toggleSelectAll(checked: boolean) {
  const pageIds = paginatedRows.value.map((r) => r.id);
  if (checked) {
    selectedRowIds.value = Array.from(new Set([...selectedRowIds.value, ...pageIds]));
  } else {
    selectedRowIds.value = selectedRowIds.value.filter((id) => !pageIds.includes(id));
  }
}

function toggleSelectRow(id: number, checked: boolean) {
  if (checked) {
    if (!selectedRowIds.value.includes(id)) selectedRowIds.value = [...selectedRowIds.value, id];
  } else {
    selectedRowIds.value = selectedRowIds.value.filter((x) => x !== id);
  }
}

// ─── Dependencies & Lifecycle Actions ────────────────────────────────────────

/** Every record that points at a team, in words the user recognises. */
function describeTeamHistory(teamId: number): string {
  const links: Array<[number, string]> = [
    [scorecardsStore.value.filter((s) => s.performance_team_id === teamId).length, 'scorecard'],
    [performanceReviewsStore.value.filter((r) => r.performance_team_id === teamId).length, 'review'],
    [performanceMonthlyResultsStore.value.filter((r) => r.performance_team_id === teamId).length, 'monthly result'],
    [performanceFeedbackStore.value.filter((f) => f.to_performance_team_id === teamId).length, 'feedback message']
  ];
  return links
    .filter(([count]) => count > 0)
    .map(([count, label]) => `${count} ${label}${count === 1 ? '' : 's'}`)
    .join(', ');
}

async function handleToggleState(row: PerformanceTeamRecord) {
  const reopening = row.state !== 'active' && !isCurrentTenure(row.end_date);
  const target = { entityType: 'Performance Team', entityName: `${row.name} (${row.code})` };
  const ok =
    row.state === 'active'
      ? await confirmDeactivate(target)
      : await confirmActivate(reopening ? { ...target, message: describeReopen(row) } : target);
  if (!ok) return;
  applyTeamState(row, row.state === 'active' ? 'inactive' : 'active');
}

function removeTeams(ids: number[]) {
  const gone = new Set(ids);
  performanceTeamsStore.value = performanceTeamsStore.value.filter((t) => !gone.has(t.id));
  performanceTeamMembersStore.value = performanceTeamMembersStore.value.filter(
    (m) => !gone.has(m.performance_team_id)
  );
  selectedRowIds.value = selectedRowIds.value.filter((id) => !gone.has(id));
  syncPmsTeamsCatalog();
}

async function handleDelete(row: PerformanceTeamRecord) {
  const history = describeTeamHistory(row.id);
  const target = { entityType: 'Performance Team', entityName: `${row.name} (${row.code})` };
  if (history) {
    // A dead end helps nobody: offer the action that keeps the history.
    if (row.state !== 'active') {
      toast.info(`${row.name} is kept because it has ${history}. It is already inactive.`);
      return;
    }
    const deactivate = await confirmDeactivate({
      ...target,
      title: 'Deactivate instead?',
      message: `This team has ${history}, so it cannot be deleted. Deactivating keeps that history.`
    });
    if (deactivate) applyTeamState(row, 'inactive');
    return;
  }
  if (!(await confirmDelete(target))) return;
  removeTeams([row.id]);
  toast.success(`Deleted ${row.name}.`);
}

async function handleBulkDelete() {
  const ids = [...selectedRowIds.value];
  const deletable = ids.filter((id) => !describeTeamHistory(id));
  const kept = ids.length - deletable.length;
  if (deletable.length === 0) {
    toast.info('The selected teams have performance history. Deactivate them instead.');
    return;
  }
  const count = deletable.length;
  const ok = await confirmDelete({
    entityType: count === 1 ? 'Performance Team' : 'Performance Teams',
    count,
    message: kept
      ? `${count} will be deleted. ${kept} with performance history will be kept.`
      : undefined
  });
  if (!ok) return;
  removeTeams(deletable);
  toast.success(`Deleted ${count} team${count === 1 ? '' : 's'}.`);
}

function getRowActionItems(row: PerformanceTeamRecord): DropdownMenuItem[] {
  return [
    {
      key: 'view',
      label: 'View',
      icon: Eye,
      onClick: () => router.push(`/pms/teams/${row.id}`)
    },
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      onClick: () => router.push(`/pms/teams/${row.id}/edit`)
    },
    ...(row.state === 'active'
      ? [
          {
            key: 'add-member',
            label: 'Add Member',
            icon: UserPlus,
            onClick: () => router.push(`/pms/teams/${row.id}?action=add-member`)
          }
        ]
      : []),
    { key: 'div-state', divider: true },
    {
      key: 'toggle-state',
      label: row.state === 'active' ? 'Deactivate' : 'Activate',
      icon: Power,
      onClick: () => handleToggleState(row)
    },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      onClick: () => handleDelete(row)
    }
  ];
}
</script>

<template>
  <div class="list-page">
    <AppBreadcrumb :items="[{ label: 'Performance Teams' }]" :noMargin="true" />

    <div class="metrics-grid">
      <MetricCard
        label="Active Teams"
        :value="activeTeamsCount"
        subtext="Standing peer & squad teams"
        :icon="Users"
        :show-menu="false"
      />
      <MetricCard
        label="1-to-5 Teams"
        :value="peerOneToFiveCount"
        subtext="Change army peer circles"
        :icon="UserCheck"
        :show-menu="false"
      />
      <MetricCard
        label="Team Members"
        :value="activeMembersTotalCount"
        subtext="Active employee assignments"
        :icon="Network"
        :show-menu="false"
      />
      <MetricCard
        label="Missing Leader"
        :value="missingLeaderCount"
        :subtext="missingLeaderOnly ? 'Showing these · click to clear' : 'Click to show these teams'"
        :icon="AlertCircle"
        :show-menu="false"
        :state="missingLeaderOnly ? 'Focused' : 'Default'"
        :aria-pressed="missingLeaderOnly"
        clickable
        @click="toggleMissingLeaderFilter"
      />
    </div>

    <AppDataTable
      title="Performance Teams"
      subtitle="Standing peer groups, squads, and shift crews that plan, review, and rate together."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search team..."
      :columns="columns"
      v-model:currentSort="sortKey"
      v-model:sortOrder="sortOrder"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      :totalEntries="filteredRows.length"
      :filterCount="activeFilterCount"
      :showSort="true"
      :sortOptions="sortOptions"
      cellDensity="compact"
      headerColor="gray"
      @toggleColumn="handleToggleColumn"
      @resetFilter="resetFilters"
    >
      <template #actions>
        <AppButton variant="primary" size="md" @click="router.push('/pms/teams/create')">
          <template #icon-left><Plus :size="15" /></template>
          Create Team
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormEntitySelect
            v-model="entityFilter"
            multiple
            label="Entity"
            placeholder="All Entities"
            :options="entityOptions"
            :ignore-permission-lock="true"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="unitFilter"
            label="Unit"
            placeholder="Select Unit"
            :options="[{ value: '', label: 'All Units' }, ...unitOptions]"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="typeFilter"
            label="Type"
            placeholder="Select Type"
            :options="[{ value: '', label: 'All Types' }, ...performanceTeamTypeOptions]"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="stateFilter"
            label="State"
            placeholder="Select State"
            :options="[{ value: '', label: 'All States' }, ...stateOptions]"
            :clearable="true"
            :teleport="true"
          />
        </div>
        <div v-if="activeFilterCount > 0" class="filter-panel-footer">
          <AppButton variant="outline" size="md" @click="resetFilters">
            Reset Filters
          </AppButton>
        </div>
      </template>

      <div class="table-scroll">
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-checkbox">
                <FormCheckbox size="sm"
                    :modelValue="isAllSelected"
                    :indeterminate="isPartiallySelected"
                    aria-label="Select all performance teams on page"
                    @update:modelValue="(v) => toggleSelectAll(Boolean(v))"
                  />
              </th>
              <th class="th-row-num">#</th>
              <th v-if="isColVisible('team')" class="th-lead">
                <div class="lead-cell-wrap">

                  <button type="button" class="th-sort-btn" @click="toggleColumnSort('name')">
                    <span>Team Name</span>
                    <ArrowUp v-if="sortKey === 'name' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                    <ArrowDown v-else-if="sortKey === 'name' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                  </button>
                </div>
              </th>
              <th v-if="isColVisible('unit')">
                <button type="button" class="th-sort-btn" @click="toggleColumnSort('unit')">
                  <span>Unit</span>
                  <ArrowUp v-if="sortKey === 'unit' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'unit' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </th>
              <th v-if="isColVisible('team_type')">
                <button type="button" class="th-sort-btn" @click="toggleColumnSort('team_type')">
                  <span>Type</span>
                  <ArrowUp v-if="sortKey === 'team_type' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'team_type' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </th>
              <th v-if="isColVisible('leader')">
                <button type="button" class="th-sort-btn" @click="toggleColumnSort('leader')">
                  <span>Leader</span>
                  <ArrowUp v-if="sortKey === 'leader' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'leader' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </th>
              <th v-if="isColVisible('members')">Members</th>
              <th v-if="isColVisible('window')">
                <button type="button" class="th-sort-btn" @click="toggleColumnSort('window')">
                  <span>Window</span>
                  <ArrowUp v-if="sortKey === 'window' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'window' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </th>
              <th v-if="isColVisible('entity')">Entity</th>
              <th v-if="isColVisible('state')">State</th>
              <th v-if="isColVisible('actions')" class="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="paginatedRows.length === 0">
              <td :colspan="visibleColCount + 2" class="empty-cell">
                No performance teams match the active filters.
              </td>
            </tr>
            <tr
              v-for="(row, _rowIdx) in paginatedRows"
              :key="row.id"
              class="clickable-row"
              :class="{ 'row-selected': selectedRowIds.includes(row.id) }"
              @click="router.push(`/pms/teams/${row.id}`)"
            >
              <td class="td-checkbox" @click.stop>
                <FormCheckbox size="sm"
                    :modelValue="selectedRowIds.includes(row.id)"
                    :aria-label="`Select ${row.code}`"
                    @update:modelValue="(v) => toggleSelectRow(row.id, Boolean(v))"
                  />
              </td>
              <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
              <td v-if="isColVisible('team')" class="td-lead" @click.stop>
                <div class="lead-cell-wrap">

                  <div class="lead-text-stack" @click="router.push(`/pms/teams/${row.id}`)">
                    <span class="cell-primary">{{ row.name }}</span>
                    <span class="cell-subtext tabular-nums">{{ row.code }}</span>
                  </div>
                </div>
              </td>
              <td v-if="isColVisible('unit')">
                {{ getOrgUnitRefById(row.organization_unit_id)?.name ?? '—' }}
              </td>
              <td v-if="isColVisible('team_type')">
                <BaseBadge :color="getTeamTypeBadgeColor(row.team_type)" size="sm" rounded="pill">
                  {{ getTeamTypeLabel(row.team_type) }}
                </BaseBadge>
              </td>
              <td v-if="isColVisible('leader')">
                {{ resolveLeaderName(row.id) }}
              </td>
              <td v-if="isColVisible('members')" @click.stop>
                <AvatarGroup
                  v-if="getActiveMemberAvatars(row.id).length > 0"
                  :items="getActiveMemberAvatars(row.id)"
                  size="xs"
                  :max="5"
                  :show-roster-menu="true"
                  :roster-title="row.name"
                />
                <span v-else class="cell-muted">—</span>
              </td>
              <td v-if="isColVisible('window')" class="cell-nowrap">
                {{ formatTeamWindow(row) }}
              </td>
              <td v-if="isColVisible('entity')">
                {{ getEntityById(row.entity_id)?.name ?? '—' }}
              </td>
              <td v-if="isColVisible('state')" @click.stop>
                <BaseBadge
                  clickable
                  :color="row.state === 'active' ? 'success' : 'gray'"
                  size="sm"
                  rounded="pill"
                  title="Click to change record state"
                  @click="handleOpenTeamStateTransition(row)"
                >
                  {{ row.state === 'active' ? 'Active' : 'Inactive' }}
                </BaseBadge>
              </td>
              <td v-if="isColVisible('actions')" class="td-actions" @click.stop>
                <BaseDropdownMenu :items="getRowActionItems(row)" align="right" minWidth="180px">
                  <template #trigger="{ toggle }">
                    <button
                      type="button"
                      class="btn-action-dots"
                      aria-label="Team actions"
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
      </div>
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

@media (max-width: 1100px) {
  .metrics-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .metrics-grid {
    grid-template-columns: 1fr;
  }
}

.filter-panel-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

@media (max-width: 900px) {
  .filter-panel-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.filter-panel-footer {
  display: flex;
  justify-content: flex-end;
  padding-top: 10px;
}

.table-scroll {
  width: 100%;
  overflow-x: auto;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-family: var(--qmt-font-family-sans);
}

.erp-table th {
  height: 36px;
  padding: 8px 16px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background: var(--alias-color-background-primary, #fafafa);
  white-space: nowrap;
  letter-spacing: 0;
}

.erp-table td {
  padding: 12px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  vertical-align: middle;
  letter-spacing: 0;
}

.erp-table tbody tr:last-child td {
  border-bottom: none;
}

.clickable-row {
  cursor: pointer;
  transition: background-color 0.12s ease;
}

.clickable-row:hover td {
  background: var(--alias-color-background-primary, #fafafa);
}

.th-lead,
.td-lead {
  padding-left: 24px;
}

.lead-cell-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.lead-text-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  cursor: pointer;
}

.th-sort-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  border: none;
  background: transparent;
  font: inherit;
  color: inherit;
  cursor: pointer;
}

.th-sort-icon {
  color: var(--alias-color-icon-secondary, #404040);
}

.th-actions,
.td-actions {
  width: 80px;
  text-align: center;
  padding-right: 24px;
  white-space: nowrap;
}

.cell-primary {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
}

.cell-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 400;
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
}

.cell-nowrap {
  white-space: nowrap;
}

.cell-muted {
  color: var(--alias-color-text-tertiary, #737373);
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

.empty-cell {
  text-align: left;
  padding: 32px 24px;
  color: var(--alias-color-text-tertiary, #737373) !important;
  font-size: var(--qmt-font-size-sm, 13px);
}

.btn-action-dots {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--alias-color-icon-tertiary, #737373);
  cursor: pointer;
}

.btn-action-dots:hover {
  background: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-icon-secondary, #404040);
}

.btn-action-dots:focus,
.btn-action-dots:focus-visible,
.btn-action-dots:active {
  outline: none;
  box-shadow: none;
}
</style>
