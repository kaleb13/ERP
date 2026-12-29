<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus,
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
import FormEntitySelect from '../../components/common/forms/FormEntitySelect.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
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
  nextRatingScaleId,
  type RatingScaleRecord,
  type RatingScaleUse,
  type LookupValueStatus
} from './ratingScaleData';
import { getRatingScaleLockInfo, getRatingScaleReferenceInfo } from './pmsReferenceGuards';
import RatingScalePointModal from './RatingScalePointModal.vue';
import {
  recordPmsActivityChange,
  removePmsRecordActivityLogs
} from './pmsActivityLogData';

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

const columns = ref<ColumnDef[]>([
  { key: 'scale', label: 'Scale Name', visible: true, sortable: true, hideable: false },
  { key: 'use', label: 'Purpose', visible: true, sortable: true },
  { key: 'scope', label: 'Scope', visible: true, sortable: true },
  { key: 'points', label: 'Points', visible: true, sortable: true },
  { key: 'top_value', label: 'Top Value', visible: true, sortable: true },
  { key: 'status', label: 'Status', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: false, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'name', label: 'Scale Name' },
  { key: 'use', label: 'Purpose' },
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

const entityOptions = computed(() =>
  pmsEntitiesCatalog.map((e) => ({
    value: String(e.id),
    label: e.name,
    parentId: e.parent_id !== null && e.parent_id !== undefined ? String(e.parent_id) : null,
    type: e.type
  }))
);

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

watch(searchQuery, () => {
  currentPage.value = 1;
});

function selectAllFiltered() {
  selectedRowIds.value = filteredRows.value.map((r) => r.id);
}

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
      const prev = row.state;
      row.state = nextState;
      if (prev !== nextState) {
        recordPmsActivityChange({
          entityKind: 'rating_scale',
          recordId: row.id,
          category: 'status',
          action: `changed state to ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}`
        });
      }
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
      const prevLabel = getShareStatusLabel(row.status_lookup_value_id);
      const prev = row.status_lookup_value_id;
      row.status_lookup_value_id = nextStatus as LookupValueStatus;
      if (prev !== row.status_lookup_value_id) {
        recordPmsActivityChange({
          entityKind: 'rating_scale',
          recordId: row.id,
          category: 'status',
          action: `changed sharing status from ${prevLabel} to ${getShareStatusLabel(row.status_lookup_value_id)}${reason ? ` (${reason})` : ''}`
        });
      }
      toast.success(
        `Sharing status for "${row.name}" updated to ${getShareStatusLabel(row.status_lookup_value_id)}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
}

function openView(row: RatingScaleRecord) {
  router.push(`/pms/rating-scales/${row.id}`);
}

function openEdit(row: RatingScaleRecord) {
  router.push(`/pms/rating-scales/${row.id}/edit`);
}

// ─── Quick-Create Modal (`<= 10` Required Parent Fields + Expand Full Form) ──
const showQuickCreateModal = ref(false);
const quickForm = reactive({
  entity_id: '',
  name: '',
  use_lookup_value_id: '' as RatingScaleUse | ''
});
const quickErrors = reactive<Record<string, string>>({});

function clearQuickError(key: string) {
  if (quickErrors[key]) delete quickErrors[key];
}

function mintScaleCode(name: string, fallbackId: number): string {
  const base =
    name
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 24) || `SCALE_${fallbackId}`;
  const taken = new Set(ratingScalesStore.value.map((s) => s.code.toUpperCase()));
  if (!taken.has(base)) return base;
  let seq = 2;
  while (taken.has(`${base}_${seq}`)) seq += 1;
  return `${base}_${seq}`;
}

function openCreate() {
  quickForm.entity_id = '';
  quickForm.name = '';
  quickForm.use_lookup_value_id = '';
  Object.keys(quickErrors).forEach((k) => delete quickErrors[k]);
  showQuickCreateModal.value = true;
}

function handleQuickCreateSave() {
  Object.keys(quickErrors).forEach((k) => delete quickErrors[k]);
  const cleanName = quickForm.name.trim();
  const entityId = quickForm.entity_id ? Number(quickForm.entity_id) : null;

  if (!cleanName) {
    quickErrors.name = 'Name is required.';
  } else if (
    ratingScalesStore.value.some(
      (s) =>
        s.entity_id === entityId &&
        s.name.trim().toLowerCase() === cleanName.toLowerCase()
    )
  ) {
    quickErrors.name = 'A scale with this name already exists in this scope.';
  }
  if (!quickForm.use_lookup_value_id) quickErrors.use_lookup_value_id = 'Purpose is required.';
  if (Object.keys(quickErrors).length > 0) return;

  const newId = nextRatingScaleId();
  const code = mintScaleCode(cleanName, newId);
  ratingScalesStore.value.unshift({
    id: newId,
    uuid: `rs-${newId}`,
    code,
    name: cleanName,
    use_lookup_value_id: quickForm.use_lookup_value_id as RatingScaleUse,
    entity_id: entityId,
    status_lookup_value_id: 'PENDING',
    user_id: 1,
    state: 'active'
  });
  showQuickCreateModal.value = false;
  toast.success('Rating scale created.');
}

function handleExpandFullForm() {
  const query: Record<string, string> = {};
  if (quickForm.entity_id) query.entity_id = String(quickForm.entity_id);
  if (quickForm.name.trim()) query.name = quickForm.name.trim();
  if (quickForm.use_lookup_value_id) query.use_lookup_value_id = quickForm.use_lookup_value_id;
  showQuickCreateModal.value = false;
  router.push({ path: '/pms/rating-scales/create', query });
}

// ─── Row `⋯` Action: `Add Scale Point` (shared modal; points are edited on the detail page) ──
const addPointTargetScale = ref<RatingScaleRecord | null>(null);
const showAddPointModal = computed({
  get: () => addPointTargetScale.value !== null,
  set: (val: boolean) => {
    if (!val) addPointTargetScale.value = null;
  }
});

function openAddPointModal(row: RatingScaleRecord) {
  const lockInfo = getRatingScaleLockInfo(row.id);
  if (lockInfo.locked) {
    toast.error(lockInfo.reason);
    return;
  }
  addPointTargetScale.value = row;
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
  recordPmsActivityChange({
    entityKind: 'rating_scale',
    recordId: row.id,
    category: 'status',
    action: `changed state to ${row.state === 'active' ? 'Active' : 'Inactive'}`
  });
  toast.info(`${row.code} marked ${row.state === 'active' ? 'Active' : 'Inactive'}.`);
}

async function handleDelete(row: RatingScaleRecord) {
  const lockInfo = getRatingScaleLockInfo(row.id);
  if (lockInfo.locked) {
    toast.error(lockInfo.reason);
    return;
  }
  const refInfo = getRatingScaleReferenceInfo(row.id);
  if (refInfo.referenced) {
    toast.error(`Cannot delete "${row.name}" — ${refInfo.summary}`);
    return;
  }
  const ok = await confirmDelete({
    entityType: 'Rating Scale',
    entityName: `${row.name} (${row.code})`
  });
  if (!ok) return;
  ratingScalesStore.value = ratingScalesStore.value.filter((s) => s.id !== row.id);
  ratingScalePointsStore.value = ratingScalePointsStore.value.filter(
    (p) => p.rating_scale_id !== row.id
  );
  removePmsRecordActivityLogs('rating_scale', [row.id]);
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== row.id);
  toast.success(`Deleted ${row.name}.`);
}

async function handleBulkDelete() {
  if (selectedRowIds.value.length === 0) return;
  const deletable = ratingScalesStore.value.filter(
    (s) =>
      selectedRowIds.value.includes(s.id) &&
      !getRatingScaleLockInfo(s.id).locked &&
      !getRatingScaleReferenceInfo(s.id).referenced
  );
  if (deletable.length === 0) {
    toast.error('Selected rating scales are locked or still referenced by other records.');
    return;
  }
  const count = deletable.length;
  const ok = await confirmDelete({
    entityType: count === 1 ? 'Rating Scale' : 'Rating Scales',
    count
  });
  if (!ok) return;
  const ids = new Set(deletable.map((s) => s.id));
  ratingScalesStore.value = ratingScalesStore.value.filter((s) => !ids.has(s.id));
  ratingScalePointsStore.value = ratingScalePointsStore.value.filter(
    (p) => !ids.has(p.rating_scale_id)
  );
  removePmsRecordActivityLogs('rating_scale', ids);
  selectedRowIds.value = [];
  toast.success(`Deleted ${count} rating scale${count === 1 ? '' : 's'}.`);
}

function getRowActionItems(row: RatingScaleRecord): DropdownMenuItem[] {
  const lockInfo = getRatingScaleLockInfo(row.id);
  const refInfo = getRatingScaleReferenceInfo(row.id);
  return [
    { key: 'view', label: 'View', icon: Eye, onClick: () => openView(row) },
    { key: 'edit', label: 'Edit', icon: Edit2, onClick: () => openEdit(row) },
    {
      key: 'add-point',
      label: 'Add Scale Point',
      icon: Plus,
      disabled: lockInfo.locked,
      onClick: () => openAddPointModal(row)
    },
    { key: 'div-state', divider: true },
    {
      key: 'toggle-state',
      label: row.state === 'active' ? 'Deactivate' : 'Activate',
      icon: Power,
      disabled: lockInfo.locked,
      onClick: () => handleToggleState(row)
    },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      // Always clickable: on a locked or referenced record the handler says why it cannot be deleted.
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
            label="Purpose"
            placeholder="Select Purpose"
            :options="[{ value: '', label: 'All Purposes' }, ...ratingScaleUseOptions]"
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
          <AppButton variant="secondary-gray" size="sm" @click="resetFilters">
            Reset Filters
          </AppButton>
        </div>
      </template>

      <table class="erp-table">
        <thead>
          <tr>
            <th class="th-checkbox">
              <FormCheckbox :modelValue="isAllSelected" :indeterminate="isPartiallySelected" size="sm" aria-label="Select all rating scales on page" @update:modelValue="(v) => toggleSelectAll(Boolean(v))" />
            </th>
            <th class="th-row-num">#</th>
            <th v-if="isColVisible('scale')" class="th-lead">
              <div class="lead-cell-wrap">
                <button type="button" class="th-sort-btn" @click="toggleColumnSort('name')">
                  <span>Scale Name</span>
                  <ArrowUp v-if="sortKey === 'name' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'name' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </div>
            </th>
            <th v-if="isColVisible('use')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('use')">
                <span>Purpose</span>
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
            v-for="(row, rowIndex) in paginatedRows"
            :key="row.id"
            class="clickable-row"
            :class="{ 'row-selected': selectedRowIds.includes(row.id) }"
            @click="openView(row)"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox :modelValue="selectedRowIds.includes(row.id)" size="sm" :aria-label="`Select ${row.code}`" @update:modelValue="(v) => toggleSelectRow(row.id, Boolean(v))" />
            </td>
            <td class="td-row-num tabular-nums">{{ (currentPage - 1) * perPage + rowIndex + 1 }}</td>
            <td v-if="isColVisible('scale')" class="td-lead">
              <div class="lead-cell-wrap">
                <div class="lead-text-stack">
                  <span class="cell-primary">{{ row.name }}</span>
                  <span class="cell-subtext tabular-nums">{{ row.code }}</span>
                </div>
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
              <BaseDropdownMenu :items="getRowActionItems(row)" align="right" minWidth="164px">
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
    </AppDataTable>

    <TableFloatingBar
      :show="selectedRowIds.length > 0"
      :selectedCount="selectedRowIds.length"
      :totalCount="filteredRows.length"
      :showChangeStatus="false"
      :showActivate="false"
      :showDeactivate="false"
      :showDuplicate="false"
      :showEdit="false"
      :showExport="false"
      :showMore="false"
      @selectAll="selectAllFiltered"
      @delete="handleBulkDelete"
      @close="selectedRowIds = []"
      @clear="selectedRowIds = []"
    />

    <!-- Quick-Create Modal: Create Rating Scale (`<= 10` Required Parent Fields + Expand Full Form) -->
    <QuickCreateModal
      v-model:show="showQuickCreateModal"
      title="Create Scale"
      save-label="Save"
      :show-expand-button="true"
      width="md"
      @save="handleQuickCreateSave"
      @expand="handleExpandFullForm"
    >
      <div class="modal-form-stack">
        <div class="modal-grid-2">
          <FormEntitySelect
            v-model="quickForm.entity_id"
            label="Entity"
            placeholder="Select Entity"
            :options="entityOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormInput
            v-model="quickForm.name"
            label="Name"
            placeholder=""
            required
            :error="quickErrors.name"
            @update:model-value="clearQuickError('name')"
          />
          <FormSelect
            v-model="quickForm.use_lookup_value_id"
            label="Purpose"
            placeholder="Select Purpose"
            :options="ratingScaleUseOptions"
            required
            :error="quickErrors.use_lookup_value_id"
            :teleport="true"
            @update:model-value="clearQuickError('use_lookup_value_id')"
          />
        </div>
      </div>
    </QuickCreateModal>

    <!-- Shared Modal: `Add Scale Point` -->
    <RatingScalePointModal v-model:show="showAddPointModal" :scale="addPointTargetScale" />
  </div>
</template>

<style scoped>
.list-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  font-family: var(--qmt-font-family-sans);
}

.modal-form-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

@media (max-width: 640px) {
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}

.erp-table tbody tr:last-child td {
  border-bottom: none;
}

.clickable-row {
  cursor: pointer;
  transition: background-color 0.12s ease;
}

.erp-table thead th.th-lead,
.erp-table tbody td.td-lead,
.th-lead,
.td-lead {
  min-width: 240px;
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
  color: var(--alias-color-icon-secondary);
}

.th-actions,
.td-actions {
  width: 80px;
  text-align: center;
  padding-right: 24px !important;
  white-space: nowrap;
}

.cell-primary {
  font-size: var(--qmt-font-size-sm);
  font-weight: 500;
  line-height: 18px;
  color: var(--alias-color-text-secondary);
  white-space: nowrap;
}

.cell-subtext {
  font-size: var(--qmt-font-size-xs);
  font-weight: 400;
  line-height: 16px;
  color: var(--alias-color-text-tertiary);
}

.cell-nowrap {
  white-space: nowrap;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

.empty-cell {
  text-align: left;
  padding: 32px 24px !important;
  color: var(--alias-color-text-tertiary) !important;
  font-size: var(--qmt-font-size-sm);
}

.btn-action-dots {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: none;
  border-radius: var(--alias-radius-lg);
  background: transparent;
  color: var(--alias-color-icon-tertiary);
  cursor: pointer;
  outline: none !important;
  box-shadow: none !important;
  -webkit-tap-highlight-color: transparent !important;
}

.btn-action-dots:hover {
  background: var(--alias-color-background-hover);
  color: var(--alias-color-icon-secondary);
}

.btn-action-dots:focus,
.btn-action-dots:focus-visible,
.btn-action-dots:active {
  outline: none !important;
  box-shadow: none !important;
  -webkit-tap-highlight-color: transparent !important;
}

</style>
