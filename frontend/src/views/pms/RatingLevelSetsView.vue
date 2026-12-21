<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus,
  Layers,
  Award,
  CheckCircle2,
  Star,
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
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDrawer from '../../components/common/overlays/BaseDrawer.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import { useToast } from '../../composables/useToast';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import {
  useStatusTransitionModal,
  type StatusTransitionOption
} from '../../composables/useStatusTransitionModal';
import {
  ratingLevelSetsStore,
  ratingLevelsStore,
  pmsEntitiesCatalog,
  pmsFrameworksCatalog,
  lookupValueStatusOptions,
  getFrameworkById,
  getFrameworkBadgeColor,
  getShareStatusLabel,
  getShareStatusBadgeColor,
  getSetLevels,
  getGuideTotal,
  getSetScopeLabel,
  type RatingLevelSetRecord,
  type LookupValueStatus
} from './ratingLevelSetData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStateModal, openStatusModal } = useStatusTransitionModal();

const searchQuery = ref('');
const frameworkFilter = ref<string>('');
const scopeFilter = ref<string>('');
const statusFilter = ref<LookupValueStatus | ''>('');
const stateFilter = ref<'active' | 'inactive' | ''>('');

const sortKey = ref('name');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);

const drawerSet = ref<RatingLevelSetRecord | null>(null);
const showDrawer = computed({
  get: () => drawerSet.value !== null,
  set: (val: boolean) => {
    if (!val) drawerSet.value = null;
  }
});

const drawerLevels = computed(() =>
  drawerSet.value ? getSetLevels(drawerSet.value.id) : []
);

const drawerGuideTotal = computed(() =>
  drawerSet.value ? getGuideTotal(drawerSet.value.id) : null
);

const columns = ref<ColumnDef[]>([
  { key: 'set', label: 'Level Set', visible: true, sortable: true, hideable: false },
  { key: 'framework', label: 'Framework', visible: true, sortable: true },
  { key: 'default', label: 'Default', visible: true, sortable: true },
  { key: 'bands', label: 'Bands', visible: true, sortable: true },
  { key: 'guide', label: 'Guide (%)', visible: true, sortable: false },
  { key: 'scope', label: 'Scope', visible: true, sortable: true },
  { key: 'status', label: 'Status', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: true, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'name', label: 'Level Set' },
  { key: 'framework', label: 'Framework' },
  { key: 'default', label: 'Default' },
  { key: 'bands', label: 'Bands' },
  { key: 'scope', label: 'Scope' },
  { key: 'status', label: 'Status' },
  { key: 'state', label: 'State' }
];

const frameworkOptions = computed(() =>
  pmsFrameworksCatalog.value.map((f) => ({ value: String(f.id), label: f.name }))
);

const scopeOptions = computed(() => [
  { value: 'platform', label: 'Platform Seed' },
  ...pmsEntitiesCatalog.map((e) => ({ value: String(e.id), label: e.name }))
]);

const stateOptions = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' }
];

const shareStatusTransitionOptions: StatusTransitionOption[] = [
  {
    value: 'PENDING',
    label: 'Pending',
    color: 'warning',
    description: 'Awaiting sharing review decision'
  },
  {
    value: 'ACCEPT_FOR_ALL',
    label: 'Accept for All',
    color: 'success',
    description: 'Shared across all entities on the platform'
  },
  {
    value: 'ACCEPT_FOR_THIS',
    label: 'Accept for This',
    color: 'blue',
    description: 'Accepted for the owning entity only'
  },
  {
    value: 'REJECT',
    label: 'Reject',
    color: 'error',
    description: 'Declined from shared reference catalog',
    requiresReason: true,
    reasonLabel: 'Rejection Reason'
  }
];

const isColVisible = (key: string) =>
  columns.value.find((c) => c.key === key)?.visible ?? true;

const visibleColCount = computed(() => columns.value.filter((c) => c.visible).length);

function handleToggleColumn(key: string) {
  const col = columns.value.find((c) => c.key === key);
  if (col && col.hideable !== false) {
    col.visible = !col.visible;
  }
}

const activeFilterCount = computed(() => {
  let count = 0;
  if (frameworkFilter.value) count += 1;
  if (scopeFilter.value) count += 1;
  if (statusFilter.value) count += 1;
  if (stateFilter.value) count += 1;
  return count;
});

function resetFilters() {
  frameworkFilter.value = '';
  scopeFilter.value = '';
  statusFilter.value = '';
  stateFilter.value = '';
  currentPage.value = 1;
}

const totalSetsCount = computed(() => ratingLevelSetsStore.value.length);
const defaultSetsCount = computed(
  () => ratingLevelSetsStore.value.filter((s) => s.is_default).length
);
const totalBandsCount = computed(() => ratingLevelsStore.value.length);
const activeSetsCount = computed(
  () => ratingLevelSetsStore.value.filter((s) => s.state === 'active').length
);

const filteredRows = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const list = ratingLevelSetsStore.value.filter((s) => {
    if (frameworkFilter.value && s.performance_framework_id !== Number(frameworkFilter.value)) {
      return false;
    }
    if (scopeFilter.value === 'platform' && s.entity_id !== null) return false;
    if (
      scopeFilter.value &&
      scopeFilter.value !== 'platform' &&
      s.entity_id !== Number(scopeFilter.value)
    ) {
      return false;
    }
    if (statusFilter.value && s.status_lookup_value_id !== statusFilter.value) return false;
    if (stateFilter.value && s.state !== stateFilter.value) return false;
    if (!q) return true;
    const fwName = getFrameworkById(s.performance_framework_id)?.name ?? '';
    return (
      s.name.toLowerCase().includes(q) ||
      s.code.toLowerCase().includes(q) ||
      fwName.toLowerCase().includes(q) ||
      getSetScopeLabel(s.entity_id).toLowerCase().includes(q)
    );
  });

  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return [...list].sort((a, b) => {
    switch (sortKey.value) {
      case 'framework':
        return (getFrameworkById(a.performance_framework_id)?.name ?? '').localeCompare(
          getFrameworkById(b.performance_framework_id)?.name ?? ''
        ) * dir;
      case 'default':
        return (Number(b.is_default) - Number(a.is_default)) * dir;
      case 'bands':
        return (getSetLevels(a.id).length - getSetLevels(b.id).length) * dir;
      case 'scope':
        return getSetScopeLabel(a.entity_id).localeCompare(getSetScopeLabel(b.entity_id)) * dir;
      case 'status':
        return getShareStatusLabel(a.status_lookup_value_id).localeCompare(
          getShareStatusLabel(b.status_lookup_value_id)
        ) * dir;
      case 'state':
        return a.state.localeCompare(b.state) * dir;
      case 'name':
      default:
        return a.name.localeCompare(b.name) * dir;
    }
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

function toggleColumnSort(key: string) {
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortKey.value = key;
    sortOrder.value = 'asc';
  }
}

function handleOpenStateTransition(row: RatingLevelSetRecord) {
  openStateModal({
    entityType: 'Rating Level Set',
    entityName: `${row.name} (${row.code})`,
    current: row.state,
    onApply: (nextState, reason) => {
      row.state = nextState;
      toast.success(
        `Rating level set "${row.name}" is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
}

function handleOpenStatusTransition(row: RatingLevelSetRecord) {
  openStatusModal({
    entityType: 'Rating Level Set Status',
    entityName: `${row.name} (${row.code})`,
    current: row.status_lookup_value_id,
    currentLabel: getShareStatusLabel(row.status_lookup_value_id),
    currentColor: getShareStatusBadgeColor(row.status_lookup_value_id),
    options: shareStatusTransitionOptions,
    onApply: (nextStatus, reason) => {
      row.status_lookup_value_id = nextStatus as LookupValueStatus;
      toast.success(
        `Sharing status for "${row.name}" updated to ${getShareStatusLabel(row.status_lookup_value_id)}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
}

function openView(row: RatingLevelSetRecord) {
  drawerSet.value = row;
}

function openEdit(row: RatingLevelSetRecord) {
  drawerSet.value = null;
  router.push(`/pms/rating-level-sets/${row.id}/edit`);
}

function openCreate() {
  router.push('/pms/rating-level-sets/create');
}

async function handleToggleState(row: RatingLevelSetRecord) {
  const ok =
    row.state === 'active'
      ? await confirmDeactivate({
          entityType: 'Rating Level Set',
          entityName: `${row.name} (${row.code})`
        })
      : await confirmActivate({
          entityType: 'Rating Level Set',
          entityName: `${row.name} (${row.code})`
        });
  if (!ok) return;
  row.state = row.state === 'active' ? 'inactive' : 'active';
  toast.info(`${row.code} marked ${row.state === 'active' ? 'Active' : 'Inactive'}.`);
}

async function handleDelete(row: RatingLevelSetRecord) {
  const ok = await confirmDelete({
    entityType: 'Rating Level Set',
    entityName: `${row.name} (${row.code})`
  });
  if (!ok) return;
  ratingLevelSetsStore.value = ratingLevelSetsStore.value.filter((s) => s.id !== row.id);
  ratingLevelsStore.value = ratingLevelsStore.value.filter(
    (l) => l.rating_level_set_id !== row.id
  );
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== row.id);
  if (drawerSet.value?.id === row.id) drawerSet.value = null;
  toast.success(`Deleted ${row.name}.`);
}

async function handleBulkDelete() {
  if (selectedRowIds.value.length === 0) return;
  const count = selectedRowIds.value.length;
  const ok = await confirmDelete({
    entityType: count === 1 ? 'Rating Level Set' : 'Rating Level Sets',
    count
  });
  if (!ok) return;
  const ids = new Set(selectedRowIds.value);
  ratingLevelSetsStore.value = ratingLevelSetsStore.value.filter((s) => !ids.has(s.id));
  ratingLevelsStore.value = ratingLevelsStore.value.filter(
    (l) => !ids.has(l.rating_level_set_id)
  );
  if (drawerSet.value && ids.has(drawerSet.value.id)) drawerSet.value = null;
  selectedRowIds.value = [];
  toast.success(`Deleted ${count} rating level set${count === 1 ? '' : 's'}.`);
}

function getRowActionItems(row: RatingLevelSetRecord): DropdownMenuItem[] {
  return [
    { key: 'view', label: 'View', icon: Eye, onClick: () => openView(row) },
    { key: 'edit', label: 'Edit', icon: Edit2, onClick: () => openEdit(row) },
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

function formatNumber(value: number | null): string {
  if (value === null || Number.isNaN(value)) return '—';
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

function formatGuideTotal(setId: number): string {
  const total = getGuideTotal(setId);
  if (total === null) return 'None';
  return `${formatNumber(total)}%`;
}
</script>

<template>
  <div class="list-page">
    <AppBreadcrumb :items="[{ label: 'Rating Level Sets' }]" :noMargin="true" />

    <div class="metrics-grid">
      <MetricCard
        label="Total Sets"
        :value="totalSetsCount"
        subtext="Configured result band sets"
        :icon="Award"
        :show-menu="false"
      />
      <MetricCard
        label="Default Sets"
        :value="defaultSetsCount"
        subtext="Fallback per framework version"
        :icon="Star"
        :show-menu="false"
      />
      <MetricCard
        label="Result Bands"
        :value="totalBandsCount"
        subtext="Defined rating level rows"
        :icon="Layers"
        :show-menu="false"
      />
      <MetricCard
        label="Active Sets"
        :value="activeSetsCount"
        subtext="Available for evaluation scoring"
        :icon="CheckCircle2"
        :show-menu="false"
      />
    </div>

    <AppDataTable
      title="Rating Level Sets"
      subtitle="Named result band sets defining final evaluation labels, minimum score thresholds, guide shares, and consequence triggers."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search set..."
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
        <AppButton variant="primary" size="sm" @click="openCreate">
          <template #icon-left><Plus :size="15" /></template>
          Create Set
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="frameworkFilter"
            label="Framework"
            placeholder="Select Framework"
            :options="[{ value: '', label: 'All Frameworks' }, ...frameworkOptions]"
            :clearable="true"
            :teleport="true"
            @update:model-value="currentPage = 1"
          />
          <FormSelect
            v-model="scopeFilter"
            label="Scope"
            placeholder="Select Scope"
            :options="[{ value: '', label: 'All Scopes' }, ...scopeOptions]"
            :clearable="true"
            :teleport="true"
            @update:model-value="currentPage = 1"
          />
          <FormSelect
            v-model="statusFilter"
            label="Status"
            placeholder="Select Status"
            :options="[{ value: '', label: 'All Statuses' }, ...lookupValueStatusOptions]"
            :clearable="true"
            :teleport="true"
            @update:model-value="currentPage = 1"
          />
          <FormSelect
            v-model="stateFilter"
            label="State"
            placeholder="Select State"
            :options="[{ value: '', label: 'All States' }, ...stateOptions]"
            :clearable="true"
            :teleport="true"
            @update:model-value="currentPage = 1"
          />
        </div>
        <div v-if="activeFilterCount > 0" class="filter-panel-footer">
          <AppButton variant="outline" size="sm" @click="resetFilters">
            Reset Filters
          </AppButton>
        </div>
      </template>

      <div class="table-scroll">
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-checkbox">
                <FormCheckbox
                  :modelValue="isAllSelected"
                  :indeterminate="isPartiallySelected"
                  aria-label="Select all rating level sets on page"
                  @update:modelValue="(v) => toggleSelectAll(Boolean(v))"
                />
              </th>
              <th class="th-row-num">#</th>
              <th v-if="isColVisible('set')" class="th-lead">
                <button type="button" class="th-sort-btn" @click="toggleColumnSort('name')">
                  <span>Level Set</span>
                  <ArrowUp v-if="sortKey === 'name' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'name' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </th>
              <th v-if="isColVisible('framework')">
                <button type="button" class="th-sort-btn" @click="toggleColumnSort('framework')">
                  <span>Framework</span>
                  <ArrowUp v-if="sortKey === 'framework' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'framework' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </th>
              <th v-if="isColVisible('default')">
                <button type="button" class="th-sort-btn" @click="toggleColumnSort('default')">
                  <span>Default</span>
                  <ArrowUp v-if="sortKey === 'default' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'default' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </th>
              <th v-if="isColVisible('bands')">
                <button type="button" class="th-sort-btn" @click="toggleColumnSort('bands')">
                  <span>Bands</span>
                  <ArrowUp v-if="sortKey === 'bands' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'bands' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </th>
              <th v-if="isColVisible('guide')">Guide (%)</th>
              <th v-if="isColVisible('scope')">
                <button type="button" class="th-sort-btn" @click="toggleColumnSort('scope')">
                  <span>Scope</span>
                  <ArrowUp v-if="sortKey === 'scope' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'scope' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </th>
              <th v-if="isColVisible('status')">
                <button type="button" class="th-sort-btn" @click="toggleColumnSort('status')">
                  <span>Status</span>
                  <ArrowUp v-if="sortKey === 'status' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'status' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </th>
              <th v-if="isColVisible('state')">
                <button type="button" class="th-sort-btn" @click="toggleColumnSort('state')">
                  <span>State</span>
                  <ArrowUp v-if="sortKey === 'state' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'state' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </th>
              <th v-if="isColVisible('actions')" class="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="paginatedRows.length === 0">
              <td :colspan="visibleColCount + 2" class="empty-cell">
                No rating level sets match the active filters.
              </td>
            </tr>
            <tr
              v-for="(row, rowIdx) in paginatedRows"
              :key="row.id"
              class="clickable-row"
              :class="{ 'row-selected': selectedRowIds.includes(row.id) }"
              @click="openView(row)"
            >
              <td class="td-checkbox" @click.stop>
                <FormCheckbox
                  :modelValue="selectedRowIds.includes(row.id)"
                  :aria-label="`Select ${row.code}`"
                  @update:modelValue="(v) => toggleSelectRow(row.id, Boolean(v))"
                />
              </td>
              <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + rowIdx + 1 }}</td>
              <td v-if="isColVisible('set')" class="td-lead" @click.stop>
                <div class="lead-text-stack" @click="openView(row)">
                  <span class="cell-primary">{{ row.name }}</span>
                  <span class="cell-subtext tabular-nums">{{ row.code }}</span>
                </div>
              </td>
              <td v-if="isColVisible('framework')">
                <BaseBadge :color="getFrameworkBadgeColor(row.performance_framework_id)" size="sm" rounded="pill">
                  {{ getFrameworkById(row.performance_framework_id)?.name ?? '—' }}
                </BaseBadge>
              </td>
              <td v-if="isColVisible('default')">
                <BaseBadge :color="row.is_default ? 'primary' : 'blue'" size="sm" rounded="pill">
                  {{ row.is_default ? 'Default' : 'Alternate' }}
                </BaseBadge>
              </td>
              <td v-if="isColVisible('bands')" class="tabular-nums">
                {{ getSetLevels(row.id).length }}
              </td>
              <td v-if="isColVisible('guide')" class="tabular-nums">
                {{ formatGuideTotal(row.id) }}
              </td>
              <td v-if="isColVisible('scope')" class="cell-nowrap">
                {{ getSetScopeLabel(row.entity_id) }}
              </td>
              <td v-if="isColVisible('status')" @click.stop>
                <BaseBadge
                  clickable
                  :color="getShareStatusBadgeColor(row.status_lookup_value_id)"
                  size="sm"
                  rounded="pill"
                  title="Click to change sharing status"
                  @click="handleOpenStatusTransition(row)"
                >
                  {{ getShareStatusLabel(row.status_lookup_value_id) }}
                </BaseBadge>
              </td>
              <td v-if="isColVisible('state')" @click.stop>
                <BaseBadge
                  clickable
                  :color="row.state === 'active' ? 'success' : 'gray'"
                  size="sm"
                  rounded="pill"
                  title="Click to change record state"
                  @click="handleOpenStateTransition(row)"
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
                      aria-label="Level set actions"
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

    <!-- Right Drawer: Rating Level Set Inspector -->
    <BaseDrawer
      v-model:show="showDrawer"
      position="right"
      width="760px"
      :title="drawerSet?.name ?? ''"
      :subtitle="drawerSet?.code ?? ''"
    >
      <template v-if="drawerSet" #badge>
        <BaseBadge
          clickable
          :color="drawerSet.state === 'active' ? 'success' : 'gray'"
          size="sm"
          rounded="pill"
          title="Click to change record state"
          @click="handleOpenStateTransition(drawerSet)"
        >
          {{ drawerSet.state === 'active' ? 'Active' : 'Inactive' }}
        </BaseBadge>
      </template>

      <div v-if="drawerSet" class="drawer-stack">
        <section class="drawer-card drawer-flush">
          <div class="table-card-header">
            <h3 class="section-heading">Rating Levels</h3>
            <span class="drawer-section-count tabular-nums">
              {{ drawerLevels.length }} bands
            </span>
          </div>
          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Band</th>
                  <th>Min Score</th>
                  <th>Guide (%)</th>
                  <th>Reward</th>
                  <th>Underperf.</th>
                  <th>Order</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="drawerLevels.length === 0">
                  <td colspan="6" class="empty-cell">No result bands defined yet.</td>
                </tr>
                <tr v-for="lvl in drawerLevels" :key="lvl.id">
                  <td class="td-lead">
                    <div class="band-cell-wrap">
                      <span
                        v-if="lvl.colour"
                        class="band-color-dot"
                        :style="{ backgroundColor: lvl.colour }"
                      />
                      <div class="lead-text-stack">
                        <span class="cell-primary">{{ lvl.name }}</span>
                        <span class="cell-subtext tabular-nums">{{ lvl.code }}</span>
                      </div>
                    </div>
                  </td>
                  <td class="tabular-nums">{{ formatNumber(lvl.min_score) }}</td>
                  <td class="tabular-nums">
                    {{ lvl.guide_percent !== null ? `${formatNumber(lvl.guide_percent)}%` : '—' }}
                  </td>
                  <td>
                    <div class="inline-bool-cell">
                      <FormCheckbox :modelValue="lvl.is_reward_eligible" size="sm" disabled />
                      <span>{{ lvl.is_reward_eligible ? 'Yes' : 'No' }}</span>
                    </div>
                  </td>
                  <td>
                    <div class="inline-bool-cell">
                      <FormCheckbox :modelValue="lvl.is_underperformance" size="sm" disabled />
                      <span>{{ lvl.is_underperformance ? 'Yes' : 'No' }}</span>
                    </div>
                  </td>
                  <td class="tabular-nums">{{ lvl.order }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <BaseCollapsible title="Details" :default-open="false" radius="md" chevronPosition="inline">
          <div class="kv-grid-3">
            <div class="kv-item">
              <span class="kv-label">Code</span>
              <span class="kv-value kv-strong tabular-nums">{{ drawerSet.code }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Framework</span>
              <BaseBadge :color="getFrameworkBadgeColor(drawerSet.performance_framework_id)" size="sm" rounded="pill">
                {{ getFrameworkById(drawerSet.performance_framework_id)?.name ?? '—' }}
              </BaseBadge>
            </div>
            <div class="kv-item">
              <span class="kv-label">Scope</span>
              <span class="kv-value">{{ getSetScopeLabel(drawerSet.entity_id) }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Default</span>
              <span class="kv-value">{{ drawerSet.is_default ? 'Yes' : 'No' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Guide Total</span>
              <span class="kv-value tabular-nums">
                {{ drawerGuideTotal !== null ? `${formatNumber(drawerGuideTotal)}%` : 'None' }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Status</span>
              <BaseBadge
                clickable
                :color="getShareStatusBadgeColor(drawerSet.status_lookup_value_id)"
                size="sm"
                rounded="pill"
                title="Click to change sharing status"
                @click="handleOpenStatusTransition(drawerSet)"
              >
                {{ getShareStatusLabel(drawerSet.status_lookup_value_id) }}
              </BaseBadge>
            </div>
          </div>
        </BaseCollapsible>
      </div>

      <template #footer>
        <AppButton variant="secondary-gray" size="sm" @click="showDrawer = false">
          Close
        </AppButton>
        <AppButton v-if="drawerSet" variant="primary" size="sm" @click="openEdit(drawerSet)">
          Edit
        </AppButton>
      </template>
    </BaseDrawer>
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

/* Right Drawer */
.drawer-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.drawer-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-xl, 12px);
  padding: 20px;
}

.drawer-flush {
  padding: 0;
  overflow: hidden;
}

.table-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 24px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.section-heading {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.drawer-section-count {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.band-cell-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
}

.band-color-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.inline-bool-cell {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.kv-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.kv-item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}

.kv-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.kv-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  color: var(--alias-color-text-secondary, #404040);
}

.kv-strong {
  font-weight: 600;
}
</style>
