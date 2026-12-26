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
  Lock,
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
import BaseTooltip from '../../components/common/ui/BaseTooltip.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormEntitySelect from '../../components/common/forms/FormEntitySelect.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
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
  getScaleUseDescription,
  computeNormalizedScorePercent,
  getShareStatusLabel,
  getShareStatusBadgeColor,
  getScalePoints,
  getTopPointValue,
  getScaleScopeLabel,
  nextRatingScaleId,
  nextRatingScalePointId,
  type RatingScaleRecord,
  type RatingScaleUse,
  type LookupValueStatus
} from './ratingScaleData';
import {
  getRatingScaleLockInfo,
  getRatingScaleReferenceInfo
} from './pmsReferenceGuards';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete } = useConfirmDelete();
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

const drawerLockInfo = computed(() =>
  drawerScale.value ? getRatingScaleLockInfo(drawerScale.value.id) : { locked: false, reason: '' }
);

const drawerReferenceInfo = computed(() =>
  drawerScale.value
    ? getRatingScaleReferenceInfo(drawerScale.value.id)
    : { referenced: false, summary: '', usedByAchievementBands: false, usedByCriteriaSets: false }
);

const columns = ref<ColumnDef[]>([
  { key: 'scale', label: 'Scale Name', visible: true, sortable: true, hideable: false },
  { key: 'use', label: 'Use', visible: true, sortable: true },
  { key: 'scope', label: 'Scope', visible: true, sortable: true },
  { key: 'points', label: 'Points', visible: true, sortable: true },
  { key: 'top_value', label: 'Top Value', visible: true, sortable: true },
  { key: 'status', label: 'Status', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: false, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'name', label: 'Scale Name' },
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
  if (!quickForm.use_lookup_value_id) quickErrors.use_lookup_value_id = 'Use is required.';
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

// ─── Row `⋯` Action: `+ Add Scale Point` Dedicated Modal ─────────────────────
const addPointTargetScale = ref<RatingScaleRecord | null>(null);
const showAddPointModal = computed({
  get: () => addPointTargetScale.value !== null,
  set: (val: boolean) => {
    if (!val) addPointTargetScale.value = null;
  }
});
const pointForm = reactive({
  name: '',
  value: '' as string | number,
  score_percent: '' as string | number,
  description: ''
});
const pointErrors = reactive<Record<string, string>>({});

function clearPointError(key: string) {
  if (pointErrors[key]) delete pointErrors[key];
}

function openAddPointModal(row: RatingScaleRecord) {
  const lockInfo = getRatingScaleLockInfo(row.id);
  if (lockInfo.locked) {
    toast.error(lockInfo.reason);
    return;
  }
  pointForm.name = '';
  pointForm.value = '';
  pointForm.score_percent = '';
  pointForm.description = '';
  Object.keys(pointErrors).forEach((k) => delete pointErrors[k]);
  addPointTargetScale.value = row;
}

function handlePointValueUpdate(nextVal: string | number) {
  clearPointError('value');
  const raw = String(nextVal ?? '').trim();
  const num = Number(raw);
  if (
    addPointTargetScale.value &&
    raw !== '' &&
    Number.isFinite(num) &&
    num > 0 &&
    String(pointForm.score_percent ?? '').trim() === ''
  ) {
    const existingTop = getTopPointValue(addPointTargetScale.value.id) ?? 0;
    const refTop = Math.max(num, existingTop);
    pointForm.score_percent = computeNormalizedScorePercent(num, refTop);
  }
}

function handleSaveScalePoint() {
  const target = addPointTargetScale.value;
  if (!target) return;
  const lockInfo = getRatingScaleLockInfo(target.id);
  if (lockInfo.locked) {
    toast.error(lockInfo.reason);
    return;
  }
  Object.keys(pointErrors).forEach((k) => delete pointErrors[k]);

  const existingPts = getScalePoints(target.id);
  const cleanName = pointForm.name.trim();
  if (!cleanName) {
    pointErrors.name = 'Name is required.';
  } else if (
    existingPts.some((p) => p.name.trim().toLowerCase() === cleanName.toLowerCase())
  ) {
    pointErrors.name = 'Duplicate point name in scale.';
  }

  const rawVal = String(pointForm.value ?? '').trim();
  const numVal = Number(rawVal);
  const roundedVal = Math.round(numVal * 100) / 100;
  if (rawVal === '') {
    pointErrors.value = 'Value is required.';
  } else if (!Number.isFinite(numVal) || numVal <= 0 || numVal > 9999.99) {
    pointErrors.value = 'Enter 0.01 to 9,999.99.';
  } else if (
    existingPts.some((p) => Math.round(p.value * 100) / 100 === roundedVal)
  ) {
    pointErrors.value = 'Duplicate value in scale.';
  }

  const rawScore = String(pointForm.score_percent ?? '').trim();
  const numScore = Number(rawScore);
  if (rawScore === '') {
    pointErrors.score_percent = 'Score (%) is required.';
  } else if (!Number.isFinite(numScore) || numScore < 0 || numScore > 100) {
    pointErrors.score_percent = 'Must be between 0 and 100.';
  }

  if (Object.keys(pointErrors).length > 0) return;

  const newPtId = nextRatingScalePointId();
  ratingScalePointsStore.value.push({
    id: newPtId,
    uuid: `rsp-${target.id}-${newPtId}`,
    rating_scale_id: target.id,
    name: cleanName,
    value: roundedVal,
    score_percent: Math.round(numScore * 100) / 100,
    description: pointForm.description.trim() || null,
    order: existingPts.length + 1,
    state: 'active'
  });

  // Keep scale points ordered descending by value (`1 = highest point`)
  const scalePts = ratingScalePointsStore.value
    .filter((p) => p.rating_scale_id === target.id)
    .sort((a, b) => b.value - a.value);
  scalePts.forEach((p, idx) => {
    p.order = idx + 1;
  });

  addPointTargetScale.value = null;
  toast.success(`Scale point added to "${target.name}".`);
}

function handleToggleState(row: RatingScaleRecord) {
  handleOpenStateTransition(row);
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
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== row.id);
  if (drawerScale.value?.id === row.id) drawerScale.value = null;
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
    toast.error('Selected rating scales are locked or actively referenced by criteria sets or achievement bands.');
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
  if (drawerScale.value && ids.has(drawerScale.value.id)) drawerScale.value = null;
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
      disabled: lockInfo.locked || refInfo.referenced,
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
        <AppButton variant="primary" size="md" @click="openCreate">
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
          <AppButton variant="secondary-gray" size="md" @click="resetFilters">
            Reset Filters
          </AppButton>
        </div>
      </template>

      <table class="erp-table">
        <thead>
          <tr>
            <th v-if="isColVisible('scale')" class="th-lead">
              <div class="lead-cell-wrap">
                <span class="lead-check-wrap" @click.stop>
                  <FormCheckbox
                    :modelValue="isAllSelected"
                    :indeterminate="isPartiallySelected"
                    size="sm"
                    aria-label="Select all rating scales on page"
                    @update:modelValue="(v) => toggleSelectAll(Boolean(v))"
                  />
                </span>
                <button type="button" class="th-sort-btn" @click="toggleColumnSort('name')">
                  <span>Scale Name</span>
                  <ArrowUp v-if="sortKey === 'name' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'name' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </div>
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
            <td :colspan="visibleColCount" class="empty-cell">
              No rating scales match the active filters.
            </td>
          </tr>
          <tr
            v-for="row in paginatedRows"
            :key="row.id"
            class="clickable-row"
            :class="{ 'row-selected': selectedRowIds.includes(row.id) }"
            @click="openView(row)"
          >
            <td v-if="isColVisible('scale')" class="td-lead">
              <div class="lead-cell-wrap">
                <span class="lead-check-wrap" @click.stop>
                  <FormCheckbox
                    :modelValue="selectedRowIds.includes(row.id)"
                    size="sm"
                    :aria-label="`Select ${row.code}`"
                    @update:modelValue="(v) => toggleSelectRow(row.id, Boolean(v))"
                  />
                </span>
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

    <!-- Right Drawer: Rating Scale Inspector -->
    <BaseDrawer
      v-model:show="showDrawer"
      position="right"
      width="720px"
      :title="drawerScale?.name ?? ''"
      :subtitle="drawerScale?.code ?? ''"
    >
      <template v-if="drawerScale" #badge>
        <BaseTooltip
          v-if="drawerLockInfo.locked"
          text="Locked Rating Scale"
          :supporting-text="drawerLockInfo.reason"
          placement="bottom"
          arrow-align="end"
          :click-to-open="true"
        >
          <BaseBadge color="blue" size="sm" rounded="pill" clickable>
            <template #icon-left><Lock :size="12" /></template>
            Locked Scale
          </BaseBadge>
        </BaseTooltip>
        <BaseBadge
          v-else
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
          <div class="drawer-table-wrap">
            <table class="erp-table drawer-table">
              <thead>
                <tr>
                  <th class="th-lead">Point</th>
                  <th>Value</th>
                  <th>Score (%)</th>
                  <th>Anchor</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="drawerPoints.length === 0">
                  <td colspan="4" class="empty-cell">No scale points defined yet.</td>
                </tr>
                <tr v-for="pt in drawerPoints" :key="pt.id">
                  <td class="td-lead">
                    <span class="cell-primary">{{ pt.name }}</span>
                  </td>
                  <td class="tabular-nums">{{ formatNumber(pt.value) }}</td>
                  <td class="tabular-nums">{{ formatNumber(pt.score_percent) }}%</td>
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
            <div v-if="drawerReferenceInfo.referenced" class="kv-item kv-span-full">
              <span class="kv-label">Active References</span>
              <span class="kv-value">{{ drawerReferenceInfo.summary }}</span>
            </div>
          </div>
        </BaseCollapsible>
      </div>

      <template #footer>
        <AppButton variant="secondary-gray" size="md" @click="showDrawer = false">
          Close
        </AppButton>
        <BaseTooltip
          v-if="drawerScale && drawerLockInfo.locked"
          :text="drawerLockInfo.reason"
          placement="top"
          theme="dark"
        >
          <span>
            <AppButton variant="primary" size="md" disabled>
              Edit
            </AppButton>
          </span>
        </BaseTooltip>
        <AppButton v-else-if="drawerScale" variant="primary" size="md" @click="openEdit(drawerScale)">
          Edit
        </AppButton>
      </template>
    </BaseDrawer>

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
            label="Use"
            placeholder="Select Use"
            :options="ratingScaleUseOptions"
            required
            :hint="getScaleUseDescription(quickForm.use_lookup_value_id)"
            :error="quickErrors.use_lookup_value_id"
            :teleport="true"
            @update:model-value="clearQuickError('use_lookup_value_id')"
          />
        </div>
      </div>
    </QuickCreateModal>

    <!-- Dedicated Modal: `+ Add Scale Point` (Small 4-Field Child Line Form) -->
    <QuickCreateModal
      v-model:show="showAddPointModal"
      :title="addPointTargetScale ? `Add Scale Point — ${addPointTargetScale.name}` : 'Add Scale Point'"
      save-label="Save"
      :show-expand-button="false"
      width="md"
      @save="handleSaveScalePoint"
    >
      <div class="modal-form-stack">
        <FormInput
          v-model="pointForm.name"
          label="Name"
          placeholder=""
          required
          :error="pointErrors.name"
          @update:model-value="clearPointError('name')"
        />
        <div class="modal-grid-2">
          <FormInput
            v-model="pointForm.value"
            type="number"
            :min="0.01"
            :max="9999.99"
            :step="0.5"
            label="Value"
            placeholder=""
            required
            :error="pointErrors.value"
            @update:model-value="handlePointValueUpdate"
          />
          <FormInput
            v-model="pointForm.score_percent"
            type="number"
            :min="0"
            :max="100"
            :step="1"
            label="Score (%)"
            placeholder=""
            required
            :error="pointErrors.score_percent"
            @update:model-value="clearPointError('score_percent')"
          />
        </div>
        <FormTextarea
          v-model="pointForm.description"
          label="Description"
          placeholder=""
          :rows="3"
        />
      </div>
    </QuickCreateModal>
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

.th-lead,
.td-lead {
  padding-left: 24px !important;
  min-width: 240px;
}

.lead-cell-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
}

.lead-check-wrap {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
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

/* Right Drawer */
.drawer-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.drawer-card {
  background: var(--alias-color-background-surface-elevated);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-xl);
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
}

.drawer-table-wrap {
  width: 100%;
  overflow-x: auto;
}

.drawer-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-family: var(--qmt-font-family-sans);
}

.drawer-table th {
  height: 34px;
  padding: 7px 14px;
  font-size: var(--qmt-font-size-xs);
  font-weight: 600;
  line-height: 16px;
  color: var(--alias-color-text-secondary);
  border-top: 1px solid var(--alias-color-border-subtle);
  border-bottom: 1px solid var(--alias-color-border-subtle);
  background: var(--alias-color-background-primary);
  white-space: nowrap;
  letter-spacing: 0;
}

.drawer-table td {
  height: 38px;
  padding: 7px 14px;
  font-size: var(--qmt-font-size-sm);
  font-weight: 400;
  line-height: 18px;
  color: var(--alias-color-text-secondary);
  border-bottom: 1px solid var(--alias-color-border-subtle);
  vertical-align: middle;
  letter-spacing: 0;
}

.drawer-table tbody tr {
  height: auto !important;
}

.drawer-table tbody tr:hover td {
  background: var(--alias-color-background-primary);
}

.section-heading {
  margin: 0;
  font-size: var(--qmt-font-size-md);
  font-weight: 600;
  color: var(--alias-color-text-secondary);
}

.drawer-section-count {
  font-size: var(--qmt-font-size-xs);
  font-weight: 500;
  color: var(--alias-color-text-tertiary);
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

.kv-span-full {
  grid-column: 1 / -1;
}

.kv-label {
  font-size: var(--qmt-font-size-xs);
  font-weight: 500;
  color: var(--alias-color-text-tertiary);
}

.kv-value {
  font-size: var(--qmt-font-size-sm);
  font-weight: 400;
  color: var(--alias-color-text-secondary);
}

.kv-strong {
  font-weight: 600;
}
</style>
