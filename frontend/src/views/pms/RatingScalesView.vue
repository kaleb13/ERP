<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus,
  Scale,
  Layers,
  Globe,
  CheckCircle2,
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
  ratingScalesStore,
  ratingScalePointsStore,
  pmsEntitiesCatalog,
  ratingScaleUseOptions,
  lookupValueStatusOptions,
  getScaleUseLabel,
  getScaleUseBadgeColor,
  getShareStatusLabel,
  getShareStatusBadgeColor,
  getScalePoints,
  getTopPointValue,
  getScaleScopeLabel,
  type RatingScaleRecord,
  type RatingScaleUse,
  type LookupValueStatus
} from './ratingScaleData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStateModal, openStatusModal } = useStatusTransitionModal();

const searchQuery = ref('');
const useFilter = ref<RatingScaleUse | ''>('');
const scopeFilter = ref<string>('');
const statusFilter = ref<LookupValueStatus | ''>('');
const stateFilter = ref<'active' | 'inactive' | ''>('');

const sortKey = ref('name');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);

const drawerScale = ref<RatingScaleRecord | null>(null);
const showDrawer = computed({
  get: () => drawerScale.value !== null,
  set: (val: boolean) => {
    if (!val) drawerScale.value = null;
  }
});

const drawerPoints = computed(() =>
  drawerScale.value ? getScalePoints(drawerScale.value.id) : []
);

const drawerTopValue = computed(() =>
  drawerScale.value ? getTopPointValue(drawerScale.value.id) : null
);

const columns = ref<ColumnDef[]>([
  { key: 'scale', label: 'Scale', visible: true, sortable: true, hideable: false },
  { key: 'use', label: 'Use', visible: true, sortable: true },
  { key: 'scope', label: 'Scope', visible: true, sortable: true },
  { key: 'points', label: 'Points', visible: true, sortable: true },
  { key: 'top_value', label: 'Top Value', visible: true, sortable: true },
  { key: 'status', label: 'Status', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: true, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'name', label: 'Scale' },
  { key: 'use', label: 'Use' },
  { key: 'scope', label: 'Scope' },
  { key: 'points', label: 'Points' },
  { key: 'top_value', label: 'Top Value' },
  { key: 'status', label: 'Status' },
  { key: 'state', label: 'State' }
];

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

const visibleColCount = computed(() =>
  columns.value.filter((c) => c.visible).length
);

function handleToggleColumn(key: string) {
  const col = columns.value.find((c) => c.key === key);
  if (col && col.hideable !== false) {
    col.visible = !col.visible;
  }
}

const activeFilterCount = computed(() => {
  let count = 0;
  if (useFilter.value) count += 1;
  if (scopeFilter.value) count += 1;
  if (statusFilter.value) count += 1;
  if (stateFilter.value) count += 1;
  return count;
});

function resetFilters() {
  useFilter.value = '';
  scopeFilter.value = '';
  statusFilter.value = '';
  stateFilter.value = '';
  currentPage.value = 1;
}

const totalScales = computed(() => ratingScalesStore.value.length);
const platformSeedCount = computed(
  () => ratingScalesStore.value.filter((s) => s.entity_id === null).length
);
const totalPointsCount = computed(() => ratingScalePointsStore.value.length);
const activeScalesCount = computed(
  () => ratingScalesStore.value.filter((s) => s.state === 'active').length
);

const filteredRows = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const list = ratingScalesStore.value.filter((s) => {
    if (useFilter.value && s.use_lookup_value_id !== useFilter.value) return false;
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
    return (
      s.name.toLowerCase().includes(q) ||
      s.code.toLowerCase().includes(q) ||
      getScaleUseLabel(s.use_lookup_value_id).toLowerCase().includes(q) ||
      getScaleScopeLabel(s.entity_id).toLowerCase().includes(q)
    );
  });

  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return [...list].sort((a, b) => {
    switch (sortKey.value) {
      case 'use':
        return getScaleUseLabel(a.use_lookup_value_id).localeCompare(
          getScaleUseLabel(b.use_lookup_value_id)
        ) * dir;
      case 'scope':
        return getScaleScopeLabel(a.entity_id).localeCompare(
          getScaleScopeLabel(b.entity_id)
        ) * dir;
      case 'points':
        return (getScalePoints(a.id).length - getScalePoints(b.id).length) * dir;
      case 'top_value':
        return ((getTopPointValue(a.id) ?? 0) - (getTopPointValue(b.id) ?? 0)) * dir;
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

function handleOpenStateTransition(row: RatingScaleRecord) {
  openStateModal({
    entityType: 'Rating Scale',
    entityName: `${row.name} (${row.code})`,
    current: row.state,
    onApply: (nextState, reason) => {
      row.state = nextState;
      toast.success(
        `Rating scale "${row.name}" is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
}

function handleOpenStatusTransition(row: RatingScaleRecord) {
  openStatusModal({
    entityType: 'Rating Scale Sharing Status',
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

function openView(row: RatingScaleRecord) {
  drawerScale.value = row;
}

function openEdit(row: RatingScaleRecord) {
  drawerScale.value = null;
  router.push(`/pms/rating-scales/${row.id}/edit`);
}

function openCreate() {
  router.push('/pms/rating-scales/create');
}

async function handleToggleState(row: RatingScaleRecord) {
  const ok =
    row.state === 'active'
      ? await confirmDeactivate({
          entityType: 'Rating Scale',
          entityName: `${row.name} (${row.code})`
        })
      : await confirmActivate({
          entityType: 'Rating Scale',
          entityName: `${row.name} (${row.code})`
        });
  if (!ok) return;
  row.state = row.state === 'active' ? 'inactive' : 'active';
  toast.info(`${row.code} marked ${row.state === 'active' ? 'Active' : 'Inactive'}.`);
}

async function handleDelete(row: RatingScaleRecord) {
  const ok = await confirmDelete({
    entityType: 'Rating Scale',
    entityName: `${row.name} (${row.code})`
  });
  if (!ok) return;
  ratingScalesStore.value = ratingScalesStore.value.filter((s) => s.id !== row.id);
  ratingScalePointsStore.value = ratingScalePointsStore.value.filter(
    (p) => p.rating_scale_id !== row.id
  );
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== row.id);
  if (drawerScale.value?.id === row.id) drawerScale.value = null;
  toast.success(`Deleted ${row.name}.`);
}

async function handleBulkDelete() {
  if (selectedRowIds.value.length === 0) return;
  const count = selectedRowIds.value.length;
  const ok = await confirmDelete({
    entityType: count === 1 ? 'Rating Scale' : 'Rating Scales',
    count
  });
  if (!ok) return;
  const ids = new Set(selectedRowIds.value);
  ratingScalesStore.value = ratingScalesStore.value.filter((s) => !ids.has(s.id));
  ratingScalePointsStore.value = ratingScalePointsStore.value.filter(
    (p) => !ids.has(p.rating_scale_id)
  );
  if (drawerScale.value && ids.has(drawerScale.value.id)) drawerScale.value = null;
  selectedRowIds.value = [];
  toast.success(`Deleted ${count} rating scale${count === 1 ? '' : 's'}.`);
}

function getRowActionItems(row: RatingScaleRecord): DropdownMenuItem[] {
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
</script>

<template>
  <div class="list-page">
    <AppBreadcrumb :items="[{ label: 'Rating Scales' }]" :noMargin="true" />

    <div class="metrics-grid">
      <MetricCard
        label="Total Scales"
        :value="totalScales"
        subtext="Configured discrete scales"
        :icon="Scale"
        :show-menu="false"
      />
      <MetricCard
        label="Platform Seeds"
        :value="platformSeedCount"
        subtext="Global reference catalogs"
        :icon="Globe"
        :show-menu="false"
      />
      <MetricCard
        label="Scale Points"
        :value="totalPointsCount"
        subtext="Defined rating point rows"
        :icon="Layers"
        :show-menu="false"
      />
      <MetricCard
        label="Active Scales"
        :value="activeScalesCount"
        subtext="Available in evaluation pickers"
        :icon="CheckCircle2"
        :show-menu="false"
      />
    </div>

    <AppDataTable
      title="Rating Scales"
      subtitle="Discrete scales and normalized point definitions used for criteria, qualitative measures, surveys, and impact ratings."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search scale..."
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
          Create Scale
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="useFilter"
            label="Use"
            placeholder="Select Use"
            :options="[{ value: '', label: 'All Uses' }, ...ratingScaleUseOptions]"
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
                  aria-label="Select all rating scales on page"
                  @update:modelValue="(v) => toggleSelectAll(Boolean(v))"
                />
              </th>
              <th class="th-row-num">#</th>
              <th v-if="isColVisible('scale')" class="th-lead">
                <button type="button" class="th-sort-btn" @click="toggleColumnSort('name')">
                  <span>Scale</span>
                  <ArrowUp v-if="sortKey === 'name' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'name' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </th>
              <th v-if="isColVisible('use')">
                <button type="button" class="th-sort-btn" @click="toggleColumnSort('use')">
                  <span>Use</span>
                  <ArrowUp v-if="sortKey === 'use' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'use' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </th>
              <th v-if="isColVisible('scope')">
                <button type="button" class="th-sort-btn" @click="toggleColumnSort('scope')">
                  <span>Scope</span>
                  <ArrowUp v-if="sortKey === 'scope' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'scope' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </th>
              <th v-if="isColVisible('points')">
                <button type="button" class="th-sort-btn" @click="toggleColumnSort('points')">
                  <span>Points</span>
                  <ArrowUp v-if="sortKey === 'points' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'points' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </th>
              <th v-if="isColVisible('top_value')">
                <button type="button" class="th-sort-btn" @click="toggleColumnSort('top_value')">
                  <span>Top Value</span>
                  <ArrowUp v-if="sortKey === 'top_value' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'top_value' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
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
                No rating scales match the active filters.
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
              <td v-if="isColVisible('scale')" class="td-lead" @click.stop>
                <div class="lead-text-stack" @click="openView(row)">
                  <span class="cell-primary">{{ row.name }}</span>
                  <span class="cell-subtext tabular-nums">{{ row.code }}</span>
                </div>
              </td>
              <td v-if="isColVisible('use')">
                <BaseBadge :color="getScaleUseBadgeColor(row.use_lookup_value_id)" size="sm" rounded="pill">
                  {{ getScaleUseLabel(row.use_lookup_value_id) }}
                </BaseBadge>
              </td>
              <td v-if="isColVisible('scope')" class="cell-nowrap">
                {{ getScaleScopeLabel(row.entity_id) }}
              </td>
              <td v-if="isColVisible('points')" class="tabular-nums">
                {{ getScalePoints(row.id).length }}
              </td>
              <td v-if="isColVisible('top_value')" class="tabular-nums">
                {{ formatNumber(getTopPointValue(row.id)) }}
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
                      aria-label="Scale actions"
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

    <!-- Right Drawer: Rating Scale Inspector -->
    <BaseDrawer
      v-model:show="showDrawer"
      position="right"
      width="720px"
      :title="drawerScale?.name ?? ''"
      :subtitle="drawerScale?.code ?? ''"
    >
      <template v-if="drawerScale" #badge>
        <BaseBadge
          clickable
          :color="drawerScale.state === 'active' ? 'success' : 'gray'"
          size="sm"
          rounded="pill"
          title="Click to change record state"
          @click="handleOpenStateTransition(drawerScale)"
        >
          {{ drawerScale.state === 'active' ? 'Active' : 'Inactive' }}
        </BaseBadge>
      </template>

      <div v-if="drawerScale" class="drawer-stack">
        <section class="drawer-card drawer-flush">
          <div class="table-card-header">
            <h3 class="section-heading">Scale Points</h3>
            <span class="drawer-section-count tabular-nums">
              {{ drawerPoints.length }} points
            </span>
          </div>
          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Point</th>
                  <th>Value</th>
                  <th>Score (%)</th>
                  <th>Order</th>
                  <th>Anchor</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="drawerPoints.length === 0">
                  <td colspan="5" class="empty-cell">No scale points defined yet.</td>
                </tr>
                <tr v-for="pt in drawerPoints" :key="pt.id">
                  <td class="td-lead">
                    <span class="cell-primary">{{ pt.name }}</span>
                  </td>
                  <td class="tabular-nums">{{ formatNumber(pt.value) }}</td>
                  <td class="tabular-nums">{{ formatNumber(pt.score_percent) }}%</td>
                  <td class="tabular-nums">{{ pt.order }}</td>
                  <td>{{ pt.description || '—' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <BaseCollapsible title="Details" :default-open="false" radius="md" chevronPosition="inline">
          <div class="kv-grid-3">
            <div class="kv-item">
              <span class="kv-label">Code</span>
              <span class="kv-value kv-strong tabular-nums">{{ drawerScale.code }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Use</span>
              <BaseBadge :color="getScaleUseBadgeColor(drawerScale.use_lookup_value_id)" size="sm" rounded="pill">
                {{ getScaleUseLabel(drawerScale.use_lookup_value_id) }}
              </BaseBadge>
            </div>
            <div class="kv-item">
              <span class="kv-label">Scope</span>
              <span class="kv-value">{{ getScaleScopeLabel(drawerScale.entity_id) }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Top Value</span>
              <span class="kv-value tabular-nums">{{ formatNumber(drawerTopValue) }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Status</span>
              <BaseBadge
                clickable
                :color="getShareStatusBadgeColor(drawerScale.status_lookup_value_id)"
                size="sm"
                rounded="pill"
                title="Click to change sharing status"
                @click="handleOpenStatusTransition(drawerScale)"
              >
                {{ getShareStatusLabel(drawerScale.status_lookup_value_id) }}
              </BaseBadge>
            </div>
            <div class="kv-item">
              <span class="kv-label">State</span>
              <span class="kv-value">{{ drawerScale.state === 'active' ? 'Active' : 'Inactive' }}</span>
            </div>
          </div>
        </BaseCollapsible>
      </div>

      <template #footer>
        <AppButton variant="secondary-gray" size="sm" @click="showDrawer = false">
          Close
        </AppButton>
        <AppButton v-if="drawerScale" variant="primary" size="sm" @click="openEdit(drawerScale)">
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
