<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus,
  Globe,
  Users,
  ClipboardCheck,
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
import { performanceReviewsStore } from './performanceReviewData';
import {
  stakeholderGroupsStore,
  stakeholderGroupMembersStore,
  pmsEntitiesCatalog,
  pmsStakeholderSegmentsCatalog,
  stakeholderGroupTypeOptions,
  getGroupTypeLabel,
  getGroupTypeBadgeColor,
  getActiveGroupMembers,
  getGroupChair,
  getSegmentById,
  getPartyById,
  getEntityById,
  syncStakeholderReviewCatalogs,
  type StakeholderGroupRecord,
  type StakeholderGroupType
} from './stakeholderGroupData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStateModal } = useStatusTransitionModal();

const handleOpenGroupStateTransition = (row: StakeholderGroupRecord) => {
  openStateModal({
    entityType: 'Stakeholder Group',
    entityName: `${row.name} (${row.code})`,
    current: row.state,
    onApply: (nextState, reason) => {
      row.state = nextState;
      syncStakeholderReviewCatalogs();
      toast.success(
        `Stakeholder group "${row.name}" is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const searchQuery = ref('');
const entityFilter = ref<string[]>([]);
const typeFilter = ref<StakeholderGroupType | ''>('');
const segmentFilter = ref<string>('');
const stateFilter = ref<'active' | 'inactive' | ''>('');

const sortKey = ref('name');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);

const columns = ref<ColumnDef[]>([
  { key: 'group', label: 'Group Name', visible: true, sortable: true, hideable: false },
  { key: 'group_type', label: 'Type', visible: true, sortable: true },
  { key: 'segment', label: 'Segment', visible: true, sortable: true },
  { key: 'chair', label: 'Chair', visible: true, sortable: true },
  { key: 'members', label: 'Members', visible: true, sortable: false },
  { key: 'window', label: 'Window', visible: true, sortable: true },
  { key: 'entity', label: 'Entity', visible: false, sortable: true },
  { key: 'state', label: 'State', visible: true, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'name', label: 'Group Name' },
  { key: 'group_type', label: 'Type' },
  { key: 'segment', label: 'Segment' },
  { key: 'chair', label: 'Chair' },
  { key: 'window', label: 'Start Date' },
  { key: 'state', label: 'State' }
];

const entityOptions = computed(() =>
  pmsEntitiesCatalog.map((e) => ({ value: String(e.id), label: e.name }))
);

const segmentOptions = computed(() => {
  const list =
    entityFilter.value.length > 0
      ? pmsStakeholderSegmentsCatalog.filter((s) =>
          entityFilter.value.includes(String(s.entity_id))
        )
      : pmsStakeholderSegmentsCatalog;
  return list.map((s) => ({ value: String(s.id), label: s.name }));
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
  if (typeFilter.value) count += 1;
  if (segmentFilter.value) count += 1;
  if (stateFilter.value) count += 1;
  return count;
});

function resetFilters() {
  searchQuery.value = '';
  entityFilter.value = [];
  typeFilter.value = '';
  segmentFilter.value = '';
  stateFilter.value = '';
  currentPage.value = 1;
}

function resolveChairName(groupId: number): string {
  const chair = getGroupChair(groupId);
  if (!chair) return 'Unassigned';
  return getPartyById(chair.party_id)?.name ?? `Party #${chair.party_id}`;
}

function resolveSegmentName(segmentId: number | null): string {
  if (!segmentId) return 'Unlinked';
  return getSegmentById(segmentId)?.name ?? 'Unlinked';
}

function formatGroupWindow(row: StakeholderGroupRecord): string {
  if (row.end_date) {
    return formatDisplayDateRange(row.start_date, row.end_date);
  }
  return `Standing · ${formatDisplayDate(row.start_date)}`;
}

// ─── 4 Top KPIs ──────────────────────────────────────────────────────────────

const activeGroupsCount = computed(
  () => stakeholderGroupsStore.value.filter((g) => g.state === 'active').length
);

const externalMembersCount = computed(
  () =>
    stakeholderGroupMembersStore.value.filter(
      (m) => m.state === 'active' && m.end_date === null
    ).length
);

const jointReviewsCount = computed(
  () => performanceReviewsStore.value.filter((r) => r.stakeholder_group_id !== null).length
);

const missingChairCount = computed(
  () =>
    stakeholderGroupsStore.value.filter(
      (g) => g.state === 'active' && !getGroupChair(g.id)
    ).length
);

// ─── Filtering, Sorting & Pagination ─────────────────────────────────────────

const filteredRows = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const list = stakeholderGroupsStore.value.filter((row) => {
    if (
      entityFilter.value.length > 0 &&
      !entityFilter.value.includes(String(row.entity_id))
    ) {
      return false;
    }
    if (typeFilter.value && row.group_type !== typeFilter.value) return false;
    if (segmentFilter.value && row.stakeholder_segment_id !== Number(segmentFilter.value)) {
      return false;
    }
    if (stateFilter.value && row.state !== stateFilter.value) return false;

    if (q) {
      const entityName = getEntityById(row.entity_id)?.name ?? '';
      const segName = resolveSegmentName(row.stakeholder_segment_id);
      const chairName = resolveChairName(row.id);
      const haystack = [
        row.name,
        row.code,
        entityName,
        segName,
        chairName,
        getGroupTypeLabel(row.group_type)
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
      case 'group_type':
        va = getGroupTypeLabel(a.group_type);
        vb = getGroupTypeLabel(b.group_type);
        break;
      case 'segment':
        va = resolveSegmentName(a.stakeholder_segment_id);
        vb = resolveSegmentName(b.stakeholder_segment_id);
        break;
      case 'chair':
        va = resolveChairName(a.id);
        vb = resolveChairName(b.id);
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

function hasLinkedReviews(groupId: number): boolean {
  return performanceReviewsStore.value.some((r) => r.stakeholder_group_id === groupId);
}

async function handleToggleState(row: StakeholderGroupRecord) {
  const ok =
    row.state === 'active'
      ? await confirmDeactivate({
          entityType: 'Stakeholder Group',
          entityName: `${row.name} (${row.code})`
        })
      : await confirmActivate({
          entityType: 'Stakeholder Group',
          entityName: `${row.name} (${row.code})`
        });
  if (!ok) return;
  row.state = row.state === 'active' ? 'inactive' : 'active';
  row.logs.unshift({
    id: Date.now(),
    category: 'lifecycle',
    actor: 'HR Coordinator',
    action: `${row.state === 'active' ? 'activated' : 'deactivated'} ${row.name}.`,
    changed_at: new Date().toISOString().slice(0, 10)
  });
  syncStakeholderReviewCatalogs();
  toast.info(`${row.code} marked ${row.state === 'active' ? 'Active' : 'Inactive'}.`);
}

async function handleDelete(row: StakeholderGroupRecord) {
  if (hasLinkedReviews(row.id)) {
    toast.error('Cannot delete a stakeholder group linked to performance reviews.');
    return;
  }
  const ok = await confirmDelete({
    entityType: 'Stakeholder Group',
    entityName: `${row.name} (${row.code})`
  });
  if (!ok) return;
  stakeholderGroupsStore.value = stakeholderGroupsStore.value.filter((g) => g.id !== row.id);
  stakeholderGroupMembersStore.value = stakeholderGroupMembersStore.value.filter(
    (m) => m.stakeholder_group_id !== row.id
  );
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== row.id);
  syncStakeholderReviewCatalogs();
  toast.success(`Deleted ${row.name}.`);
}

async function handleBulkDelete() {
  if (selectedRowIds.value.length === 0) return;
  const blocked = selectedRowIds.value.filter((id) => hasLinkedReviews(id));
  if (blocked.length > 0) {
    toast.error('Selected stakeholder groups include records linked to performance reviews.');
    return;
  }
  const count = selectedRowIds.value.length;
  const ok = await confirmDelete({
    entityType: count === 1 ? 'Stakeholder Group' : 'Stakeholder Groups',
    count
  });
  if (!ok) return;
  const delSet = new Set(selectedRowIds.value);
  stakeholderGroupsStore.value = stakeholderGroupsStore.value.filter((g) => !delSet.has(g.id));
  stakeholderGroupMembersStore.value = stakeholderGroupMembersStore.value.filter(
    (m) => !delSet.has(m.stakeholder_group_id)
  );
  selectedRowIds.value = [];
  syncStakeholderReviewCatalogs();
  toast.success(`Deleted ${count} stakeholder group${count === 1 ? '' : 's'}.`);
}

function getRowActionItems(row: StakeholderGroupRecord): DropdownMenuItem[] {
  return [
    {
      key: 'view',
      label: 'View',
      icon: Eye,
      onClick: () => router.push(`/pms/stakeholder-groups/${row.id}`)
    },
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      onClick: () => router.push(`/pms/stakeholder-groups/${row.id}/edit`)
    },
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
    <AppBreadcrumb :items="[{ label: 'Stakeholder Groups' }]" :noMargin="true" />

    <div class="metrics-grid">
      <MetricCard
        label="Active Groups"
        :value="activeGroupsCount"
        subtext="Registered external panels"
        :icon="Globe"
        :show-menu="false"
      />
      <MetricCard
        label="External Members"
        :value="externalMembersCount"
        subtext="Active party representatives"
        :icon="Users"
        :show-menu="false"
      />
      <MetricCard
        label="Joint Reviews"
        :value="jointReviewsCount"
        subtext="Stakeholder review meetings"
        :icon="ClipboardCheck"
        :show-menu="false"
      />
      <MetricCard
        label="Missing Chair"
        :value="missingChairCount"
        subtext="Active groups without chair"
        :icon="AlertCircle"
        :show-menu="false"
      />
    </div>

    <AppDataTable
      title="Stakeholder Groups"
      subtitle="External citizen wings, customer forums, donor consortia, and community panels participating in joint reviews."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search group..."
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
        <AppButton
          variant="primary"
          size="md"
          @click="router.push('/pms/stakeholder-groups/create')"
        >
          <template #icon-left><Plus :size="15" /></template>
          Create Group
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
            v-model="typeFilter"
            label="Type"
            placeholder="Select Type"
            :options="[{ value: '', label: 'All Types' }, ...stakeholderGroupTypeOptions]"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="segmentFilter"
            label="Segment"
            placeholder="Select Segment"
            :options="[{ value: '', label: 'All Segments' }, ...segmentOptions]"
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
                    aria-label="Select all stakeholder groups on page"
                    @update:modelValue="(v) => toggleSelectAll(Boolean(v))"
                  />
              </th>
              <th class="th-row-num">#</th>
              <th v-if="isColVisible('group')" class="th-lead">
                <div class="lead-cell-wrap">

                  <button type="button" class="th-sort-btn" @click="toggleColumnSort('name')">
                    <span>Group Name</span>
                    <ArrowUp v-if="sortKey === 'name' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                    <ArrowDown v-else-if="sortKey === 'name' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                  </button>
                </div>
              </th>
              <th v-if="isColVisible('group_type')">
                <button type="button" class="th-sort-btn" @click="toggleColumnSort('group_type')">
                  <span>Type</span>
                  <ArrowUp v-if="sortKey === 'group_type' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'group_type' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </th>
              <th v-if="isColVisible('segment')">
                <button type="button" class="th-sort-btn" @click="toggleColumnSort('segment')">
                  <span>Segment</span>
                  <ArrowUp v-if="sortKey === 'segment' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'segment' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </th>
              <th v-if="isColVisible('chair')">
                <button type="button" class="th-sort-btn" @click="toggleColumnSort('chair')">
                  <span>Chair</span>
                  <ArrowUp v-if="sortKey === 'chair' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'chair' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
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
                No stakeholder groups match the active filters.
              </td>
            </tr>
            <tr
              v-for="(row, _rowIdx) in paginatedRows"
              :key="row.id"
              class="clickable-row"
              :class="{ 'row-selected': selectedRowIds.includes(row.id) }"
              @click="router.push(`/pms/stakeholder-groups/${row.id}`)"
            >
              <td class="td-checkbox" @click.stop>
                <FormCheckbox size="sm"
                    :modelValue="selectedRowIds.includes(row.id)"
                    :aria-label="`Select ${row.code}`"
                    @update:modelValue="(v) => toggleSelectRow(row.id, Boolean(v))"
                  />
              </td>
              <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
              <td v-if="isColVisible('group')" class="td-lead" @click.stop>
                <div class="lead-cell-wrap">

                  <div
                    class="lead-text-stack"
                    @click="router.push(`/pms/stakeholder-groups/${row.id}`)"
                  >
                    <span class="cell-primary">{{ row.name }}</span>
                    <span class="cell-subtext tabular-nums">{{ row.code }}</span>
                  </div>
                </div>
              </td>
              <td v-if="isColVisible('group_type')">
                <BaseBadge :color="getGroupTypeBadgeColor(row.group_type)" size="sm" rounded="pill">
                  {{ getGroupTypeLabel(row.group_type) }}
                </BaseBadge>
              </td>
              <td v-if="isColVisible('segment')">
                {{ resolveSegmentName(row.stakeholder_segment_id) }}
              </td>
              <td v-if="isColVisible('chair')">
                {{ resolveChairName(row.id) }}
              </td>
              <td v-if="isColVisible('members')" class="tabular-nums">
                {{ getActiveGroupMembers(row.id).length }} active
              </td>
              <td v-if="isColVisible('window')" class="cell-nowrap">
                {{ formatGroupWindow(row) }}
              </td>
              <td v-if="isColVisible('entity')">
                {{ getEntityById(row.entity_id)?.name ?? '—' }}
              </td>
              <td v-if="isColVisible('state')">
                <BaseBadge
                  clickable
                  :color="row.state === 'active' ? 'success' : 'gray'"
                  size="sm"
                  rounded="pill"
                  title="Click to change record state"
                  @click="handleOpenGroupStateTransition(row)"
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
                      aria-label="Group actions"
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
</style>
