<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus,
  ArrowUp,
  ArrowDown,
  MoreVertical,
  Eye,
  Edit2,
  Copy,
  GitBranch,
  CheckCircle2,
  Lock,
  Layers,
  Sparkles,
  Check,
  Minus
} from 'lucide-vue-next';
import {
  AppBreadcrumb,
  AppDataTable,
  BaseBadge,
  BaseButton,
  BaseDrawer,
  BaseDropdownMenu,
  FormCheckbox,
  FormEntitySelect,
  FormInput,
  FormSelect,
  MetricCard,
  QuickCreateModal,
  TableFloatingBar
} from '../../../components/common';
import type { BreadcrumbItem } from '../../../components/common/navigation/AppBreadcrumb.vue';
import type { ColumnDef, SortOption } from '../../../components/common/tables/BaseTable.vue';
import type { DropdownMenuItem } from '../../../components/common/overlays/BaseDropdownMenu.vue';
import { useToast } from '../../../composables/useToast';
import { useConfirmDelete } from '../../../composables/useConfirmDelete';
import { formatDisplayDate } from '../../../utils/dateFormat';
import {
  frameworksStore,
  directivesStore,
  frameworkTypeOptions,
  publicationStateOptions,
  periodTypeOptions,
  scoringMethodOptions,
  distributionPolicyOptions,
  pmsEntityOptions,
  getEntityLabel,
  getOptionLabel,
  getPublicationStateColor,
  getFrameworkPerspectives,
  getFrameworkScorecardLevels,
  getFrameworkObjectiveLevels,
  getBlockingReadinessGaps,
  cloneFrameworkVersion,
  type PerformanceFrameworkRecord,
  type FrameworkType,
  type FrameworkPublicationState
} from './pmsFrameworkData';
import { useRecordStatusActions } from './statusActions';

const router = useRouter();
const { toast } = useToast();
const { openRecordState, openStatusModal } = useRecordStatusActions();
const { confirmDelete } = useConfirmDelete();

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Performance Frameworks' }];

// ─── Filters, Sort & Pagination ───
const searchQuery = ref('');
const filterType = ref<FrameworkType | ''>('');
const filterPublication = ref<FrameworkPublicationState | ''>('');
const filterScope = ref<'all' | 'seed' | 'tenant' | ''>('');
const filterState = ref<'' | '1' | '0'>('');
const currentSort = ref('name');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);

const getRowMenuItems = (row: PerformanceFrameworkRecord): DropdownMenuItem[] => {
  const items: DropdownMenuItem[] = [
    { key: 'view', label: 'View Details', icon: Eye, onClick: () => openDetail(row) }
  ];
  if (!row.locked_at && row.publication_state_lookup_value_id === 'draft') {
    items.push({ key: 'edit', label: 'Edit', icon: Edit2, onClick: () => openEdit(row) });
  }
  items.push({
    key: 'version',
    label: 'Create New Version',
    icon: GitBranch,
    onClick: () => handleCreateNextVersion(row)
  });
  if (
    row.publication_state_lookup_value_id !== 'published' &&
    row.publication_state_lookup_value_id !== 'superseded'
  ) {
    items.push({
      key: 'publish',
      label: 'Publish',
      icon: CheckCircle2,
      onClick: () => handlePublish(row)
    });
  }
  return items;
};

// ─── Seed Gallery & Comparison Drawer ───
const showSeedGallery = ref(false);
const platformSeeds = computed(() =>
  frameworksStore.filter((f) => f.entity_id === null && f.is_system)
);

// ─── Clone Seed Modal ───
const showCloneModal = ref(false);
const cloneSourceId = ref<number | null>(null);
const cloneErrors = ref<{ entity_id?: string; code?: string; name?: string }>({});
const cloneForm = ref({
  entity_id: '',
  code: '',
  name: '',
  effective_from: new Date().toISOString().split('T')[0],
  change_reason: ''
});

const cloneSourceRecord = computed(() =>
  cloneSourceId.value ? frameworksStore.find((f) => f.id === cloneSourceId.value) || null : null
);

// ─── Columns & Sorting ───
const tableColumns = ref<ColumnDef[]>([
  { key: 'name', label: 'Framework', visible: true, sortable: true, hideable: false },
  { key: 'version', label: 'Version', visible: true, sortable: true },
  { key: 'framework_type', label: 'Type', visible: true, sortable: true },
  { key: 'entity_id', label: 'Scope', visible: true, sortable: true },
  { key: 'evaluation_period', label: 'Evaluation Rhythm', visible: true, sortable: true },
  { key: 'structure', label: 'Structure', visible: true, sortable: false },
  { key: 'effective_from', label: 'Effective From', visible: true, sortable: true },
  { key: 'publication_state', label: 'Publication', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: false, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'name', label: 'Framework Name' },
  { key: 'version', label: 'Version' },
  { key: 'framework_type', label: 'Type' },
  { key: 'effective_from', label: 'Effective From' },
  { key: 'publication_state', label: 'Publication' }
];

const isColumnVisible = (key: string) => {
  const col = tableColumns.value.find((c) => c.key === key);
  return col ? col.visible !== false : true;
};

const handleToggleColumn = (key: string) => {
  const col = tableColumns.value.find((c) => c.key === key);
  if (col) col.visible = col.visible === false;
};

const activeFilterCount = computed(() => {
  let c = 0;
  if (filterType.value) c++;
  if (filterPublication.value) c++;
  if (filterScope.value) c++;
  if (filterState.value) c++;
  return c;
});

const resetFilters = () => {
  filterType.value = '';
  filterPublication.value = '';
  filterScope.value = '';
  filterState.value = '';
  currentPage.value = 1;
};

// ─── KPI Metrics (Operational Lifecycle Directory) ───
const kpiMetrics = computed(() => {
  const total = frameworksStore.length;
  const published = frameworksStore.filter((f) => f.publication_state_lookup_value_id === 'published').length;
  const draftOrPending = frameworksStore.filter(
    (f) =>
      f.publication_state_lookup_value_id === 'draft' ||
      f.publication_state_lookup_value_id === 'pending_approval'
  ).length;
  const locked = frameworksStore.filter((f) => Boolean(f.locked_at)).length;
  return { total, published, draftOrPending, locked };
});

// ─── Filtered, Sorted & Paginated Rows ───
const filteredRows = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return frameworksStore.filter((row) => {
    if (q) {
      const hay = `${row.name} ${row.code} ${getEntityLabel(row.entity_id)}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (filterType.value && row.framework_type_lookup_value_id !== filterType.value) return false;
    if (filterPublication.value && row.publication_state_lookup_value_id !== filterPublication.value) {
      return false;
    }
    if (filterScope.value === 'seed' && row.entity_id !== null) return false;
    if (filterScope.value === 'tenant' && row.entity_id === null) return false;
    if (filterState.value !== '' && String(row.state) !== filterState.value) return false;
    return true;
  });
});

const sortedRows = computed(() => {
  const list = [...filteredRows.value];
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  list.sort((a, b) => {
    let av: string | number = '';
    let bv: string | number = '';
    if (currentSort.value === 'name') {
      av = a.name.toLowerCase();
      bv = b.name.toLowerCase();
    } else if (currentSort.value === 'version') {
      av = a.version;
      bv = b.version;
    } else if (currentSort.value === 'framework_type') {
      av = a.framework_type_lookup_value_id;
      bv = b.framework_type_lookup_value_id;
    } else if (currentSort.value === 'effective_from') {
      av = a.effective_from;
      bv = b.effective_from;
    } else if (currentSort.value === 'publication_state') {
      av = a.publication_state_lookup_value_id;
      bv = b.publication_state_lookup_value_id;
    } else if (currentSort.value === 'entity_id') {
      av = getEntityLabel(a.entity_id);
      bv = getEntityLabel(b.entity_id);
    } else if (currentSort.value === 'evaluation_period') {
      av = a.evaluation_period_type_lookup_value_id;
      bv = b.evaluation_period_type_lookup_value_id;
    } else if (currentSort.value === 'state') {
      av = a.state;
      bv = b.state;
    }
    if (av < bv) return -1 * dir;
    if (av > bv) return 1 * dir;
    return 0;
  });
  return list;
});

const paginatedRows = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return sortedRows.value.slice(start, start + perPage.value);
});

const handleSort = (key: string) => {
  if (currentSort.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    currentSort.value = key;
    sortOrder.value = 'asc';
  }
};

// ─── Selection ───
const allVisibleSelected = computed(
  () =>
    paginatedRows.value.length > 0 &&
    paginatedRows.value.every((r) => selectedRowIds.value.includes(r.id))
);

const isSomeVisibleSelected = computed(
  () =>
    !allVisibleSelected.value &&
    paginatedRows.value.some((r) => selectedRowIds.value.includes(r.id))
);

const toggleSelectAll = () => {
  if (allVisibleSelected.value) {
    const visibleIds = new Set(paginatedRows.value.map((r) => r.id));
    selectedRowIds.value = selectedRowIds.value.filter((id) => !visibleIds.has(id));
  } else {
    const set = new Set(selectedRowIds.value);
    paginatedRows.value.forEach((r) => set.add(r.id));
    selectedRowIds.value = Array.from(set);
  }
};

const toggleRowSelection = (id: number) => {
  if (selectedRowIds.value.includes(id)) {
    selectedRowIds.value = selectedRowIds.value.filter((x) => x !== id);
  } else {
    selectedRowIds.value = [...selectedRowIds.value, id];
  }
};

// ─── Row & Gallery Actions ───
const openCreate = () => router.push('/pms/frameworks/create');
const openDetail = (row: PerformanceFrameworkRecord) => router.push(`/pms/frameworks/${row.id}`);
const openEdit = (row: PerformanceFrameworkRecord) => {
  if (row.locked_at) {
    toast.warning('Framework Locked', 'Locked versions are read-only. Create a new version instead.');
    return;
  }
  router.push(`/pms/frameworks/create?editId=${row.id}`);
};

const openCloneModal = (source: PerformanceFrameworkRecord) => {
  cloneSourceId.value = source.id;
  cloneErrors.value = {};
  cloneForm.value = {
    entity_id: '',
    code: `${source.code}_COPY`,
    name: `${source.name} Copy`,
    effective_from: new Date().toISOString().split('T')[0],
    change_reason: `Cloned from ${source.code} v${source.version}`
  };
  showCloneModal.value = true;
};

const handleSaveClone = () => {
  cloneErrors.value = {};
  if (!cloneForm.value.entity_id) cloneErrors.value.entity_id = 'Entity is required.';
  if (!cloneForm.value.code.trim()) cloneErrors.value.code = 'Code is required.';
  if (!cloneForm.value.name.trim()) cloneErrors.value.name = 'Name is required.';
  if (Object.keys(cloneErrors.value).length > 0 || !cloneSourceId.value) return;

  const created = cloneFrameworkVersion(cloneSourceId.value, {
    mode: 'clone_seed',
    targetEntityId: String(cloneForm.value.entity_id),
    newCode: cloneForm.value.code.trim().toUpperCase().replace(/\s+/g, '_'),
    newName: cloneForm.value.name.trim(),
    effectiveFrom: cloneForm.value.effective_from,
    changeReason: cloneForm.value.change_reason.trim()
  });

  if (created) {
    showCloneModal.value = false;
    showSeedGallery.value = false;
    toast.success('Framework Cloned', `${created.name} (v${created.version}) created in draft.`);
    router.push(`/pms/frameworks/${created.id}`);
  }
};

const handleCreateNextVersion = (row: PerformanceFrameworkRecord) => {
  const created = cloneFrameworkVersion(row.id, {
    mode: 'new_version',
    effectiveFrom: new Date().toISOString().split('T')[0],
    changeReason: `Next version created from ${row.code} v${row.version}`
  });
  if (created) {
    toast.success('New Version Created', `${created.code} v${created.version} created in draft.`);
    router.push(`/pms/frameworks/create?editId=${created.id}`);
  }
};

// Published and superseded versions are immutable, so only earlier stages can move.
const canChangePublication = (row: PerformanceFrameworkRecord) =>
  row.publication_state_lookup_value_id === 'draft' ||
  row.publication_state_lookup_value_id === 'pending_approval';

const openPublicationPicker = (row: PerformanceFrameworkRecord) =>
  openStatusModal({
    entityType: 'Performance Framework',
    entityName: row.name,
    current: row.publication_state_lookup_value_id,
    options: publicationStateOptions
      .filter((o) => o.value !== 'superseded')
      .map((o) => ({
        value: o.value,
        label: o.label,
        color: getPublicationStateColor(o.value),
        disabled: o.value === 'draft'
      })),
    onApply: (next) => {
      if (next === 'published') return handlePublish(row);
      if (getBlockingReadinessGaps(row).length > 0) {
        toast.error('Readiness Gate Blocked', 'Satisfy or waive the blocking readiness items first.');
        return;
      }
      row.publication_state_lookup_value_id = 'pending_approval';
      toast.success('Submitted for Approval', `${row.name} sent for publication approval.`);
    }
  });

const handlePublish = (row: PerformanceFrameworkRecord) => {
  const gaps = getBlockingReadinessGaps(row);
  if (gaps.length > 0) {
    toast.error(
      'Readiness Gate Blocked',
      `${gaps.length} blocking readiness item${gaps.length === 1 ? '' : 's'} must be satisfied or waived before publishing.`
    );
    return;
  }
  row.publication_state_lookup_value_id = 'published';
  row.published_at = new Date().toISOString();
  row.published_by_employee_id = '201';
  toast.success('Framework Published', `${row.name} v${row.version} is now published.`);
};

const handleBulkDelete = async () => {
  const deletable = frameworksStore.filter(
    (f) => selectedRowIds.value.includes(f.id) && !f.locked_at && !f.is_system
  );
  if (deletable.length === 0) {
    toast.warning('Protected Records', 'Selected platform seeds or locked versions cannot be deleted.');
    return;
  }
  const ok = await confirmDelete({
    entityType: 'Performance Frameworks',
    count: deletable.length
  });
  if (!ok) return;
  const idsToRemove = new Set(deletable.map((d) => d.id));
  for (let i = frameworksStore.length - 1; i >= 0; i--) {
    if (idsToRemove.has(frameworksStore[i].id)) frameworksStore.splice(i, 1);
  }
  selectedRowIds.value = [];
  toast.success('Frameworks Deleted', `${deletable.length} draft framework(s) deleted.`);
};

const getStructureSummary = (fw: PerformanceFrameworkRecord) => {
  const pCount = fw.uses_perspectives ? getFrameworkPerspectives(fw.id).length : 0;
  const slCount = getFrameworkScorecardLevels(fw.id).length;
  const olCount = getFrameworkObjectiveLevels(fw.id).length;
  if (!fw.uses_perspectives) return `Flat KPI · ${slCount} levels · ${olCount} tiers`;
  return `${pCount} persp · ${slCount} levels · ${olCount} tiers`;
};

const getDirectiveCode = (id: number | null) => {
  if (!id) return '—';
  return directivesStore.find((d) => d.id === id)?.code || '—';
};

const getFrameworkTypeColor = (type: FrameworkType) => {
  if (type === 'balanced_scorecard') return 'primary';
  if (type === 'results_based') return 'indigo';
  if (type === 'kpi') return 'blue';
  if (type === 'okr') return 'purple';
  return 'warning';
};
</script>

<template>
  <div class="list-page">
    <div class="top-bar">
      <AppBreadcrumb :items="breadcrumbItems" />
    </div>

    <!-- Operational Lifecycle KPIs bare on canvas -->
    <div class="metrics-grid">
      <MetricCard
        label="Total Versions"
        :value="kpiMetrics.total"
        subtext="Seeds and tenant clones"
      />
      <MetricCard
        label="Published"
        :value="kpiMetrics.published"
        subtext="Available for periods"
      />
      <MetricCard
        label="Draft & Pending"
        :value="kpiMetrics.draftOrPending"
        subtext="In configuration"
      />
      <MetricCard
        label="Locked Versions"
        :value="kpiMetrics.locked"
        subtext="Pinned by active periods"
      />
    </div>

    <AppDataTable
      title="Performance Frameworks"
      subtitle="Versioned performance rulebooks, feature flags, perspectives, scorecard tiers, and objective levels."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search framework..."
      :columns="tableColumns"
      :sortOptions="sortOptions"
      v-model:currentSort="currentSort"
      v-model:sortOrder="sortOrder"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      :totalEntries="sortedRows.length"
      :filterCount="activeFilterCount"
      :showSort="true"
      @toggleColumn="handleToggleColumn"
      @resetFilter="resetFilters"
    >
      <template #actions>
        <div class="table-header-actions">
          <BaseButton variant="secondary-gray" size="sm" @click="showSeedGallery = true">
            <Sparkles :size="15" />
            <span>Seed Gallery</span>
          </BaseButton>
          <BaseButton variant="primary" size="sm" @click="openCreate">
            <Plus :size="15" />
            <span>Create Framework</span>
          </BaseButton>
        </div>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterType"
            label="Type"
            placeholder="Select Type"
            :options="[{ value: '', label: 'All Types' }, ...frameworkTypeOptions]"
            clearable
            size="sm"
          />
          <FormSelect
            v-model="filterPublication"
            label="Publication"
            placeholder="Select Publication"
            :options="[{ value: '', label: 'All States' }, ...publicationStateOptions]"
            clearable
            size="sm"
          />
          <FormSelect
            v-model="filterScope"
            label="Scope"
            placeholder="Select Scope"
            :options="[
              { value: '', label: 'All Scopes' },
              { value: 'seed', label: 'Platform Seeds' },
              { value: 'tenant', label: 'Tenant Clones' }
            ]"
            clearable
            size="sm"
          />
          <FormSelect
            v-model="filterState"
            label="State"
            placeholder="Select State"
            :options="[
              { value: '', label: 'All States' },
              { value: '1', label: 'Active' },
              { value: '0', label: 'Inactive' }
            ]"
            clearable
            size="sm"
          />
        </div>
      </template>

      <table class="erp-table">
        <thead>
          <tr>
            <th v-if="isColumnVisible('name')" class="th-lead" @click="handleSort('name')">
              <div class="lead-cell-wrap">
                <FormCheckbox
                  size="sm"
                  :model-value="allVisibleSelected"
                  :indeterminate="isSomeVisibleSelected"
                  aria-label="Select all frameworks"
                  @click.stop
                  @update:model-value="toggleSelectAll"
                />
                <span class="th-sort-wrap">
                  Framework
                  <ArrowUp v-if="currentSort === 'name' && sortOrder === 'asc'" :size="14" />
                  <ArrowDown v-if="currentSort === 'name' && sortOrder === 'desc'" :size="14" />
                </span>
              </div>
            </th>
            <th v-if="isColumnVisible('version')" class="th-sortable" @click="handleSort('version')">
              <span class="th-sort-wrap">
                Version
                <ArrowUp v-if="currentSort === 'version' && sortOrder === 'asc'" :size="14" />
                <ArrowDown v-if="currentSort === 'version' && sortOrder === 'desc'" :size="14" />
              </span>
            </th>
            <th
              v-if="isColumnVisible('framework_type')"
              class="th-sortable"
              @click="handleSort('framework_type')"
            >
              <span class="th-sort-wrap">
                Type
                <ArrowUp v-if="currentSort === 'framework_type' && sortOrder === 'asc'" :size="14" />
                <ArrowDown v-if="currentSort === 'framework_type' && sortOrder === 'desc'" :size="14" />
              </span>
            </th>
            <th v-if="isColumnVisible('entity_id')" class="th-sortable" @click="handleSort('entity_id')">
              Scope
            </th>
            <th
              v-if="isColumnVisible('evaluation_period')"
              class="th-sortable"
              @click="handleSort('evaluation_period')"
            >
              Evaluation Rhythm
            </th>
            <th v-if="isColumnVisible('structure')">Structure</th>
            <th
              v-if="isColumnVisible('effective_from')"
              class="th-sortable"
              @click="handleSort('effective_from')"
            >
              Effective From
            </th>
            <th
              v-if="isColumnVisible('publication_state')"
              class="th-sortable"
              @click="handleSort('publication_state')"
            >
              Publication
            </th>
            <th v-if="isColumnVisible('state')" class="th-sortable" @click="handleSort('state')">
              State
            </th>
            <th class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="paginatedRows.length === 0">
            <td :colspan="tableColumns.filter((c) => c.visible !== false).length" class="empty-cell">
              No performance frameworks match the current filters.
            </td>
          </tr>
          <tr
            v-for="row in paginatedRows"
            :key="row.id"
            class="clickable-row"
            @click="openDetail(row)"
          >
            <td v-if="isColumnVisible('name')" class="td-lead">
              <div class="lead-cell-wrap">
                <FormCheckbox
                  size="sm"
                  :model-value="selectedRowIds.includes(row.id)"
                  @click.stop
                  @update:model-value="toggleRowSelection(row.id)"
                />
                <div class="cell-identity">
                  <button
                    type="button"
                    class="cell-name-link"
                    @click.stop="openDetail(row)"
                  >
                    <span>{{ row.name }}</span>
                    <Lock
                      v-if="row.locked_at"
                      :size="13"
                      class="inline-lock-icon"
                      title="Version locked by active period"
                    />
                  </button>
                  <span class="cell-sub tabular-nums">{{ row.code }}</span>
                </div>
              </div>
            </td>
            <td v-if="isColumnVisible('version')" class="tabular-nums">v{{ row.version }}</td>
            <td v-if="isColumnVisible('framework_type')">
              <BaseBadge :color="getFrameworkTypeColor(row.framework_type_lookup_value_id)">
                {{ getOptionLabel(frameworkTypeOptions, row.framework_type_lookup_value_id) }}
              </BaseBadge>
            </td>
            <td v-if="isColumnVisible('entity_id')">
              {{ getEntityLabel(row.entity_id) }}
            </td>
            <td v-if="isColumnVisible('evaluation_period')">
              {{ getOptionLabel(periodTypeOptions, row.evaluation_period_type_lookup_value_id) }}
            </td>
            <td v-if="isColumnVisible('structure')" class="tabular-nums">
              {{ getStructureSummary(row) }}
            </td>
            <td v-if="isColumnVisible('effective_from')" class="tabular-nums">
              {{ formatDisplayDate(row.effective_from) }}
            </td>
            <td v-if="isColumnVisible('publication_state')">
              <BaseBadge
                :clickable="canChangePublication(row)"
                :color="getPublicationStateColor(row.publication_state_lookup_value_id)"
                @click="canChangePublication(row) && openPublicationPicker(row)"
              >
                {{ getOptionLabel(publicationStateOptions, row.publication_state_lookup_value_id) }}
              </BaseBadge>
            </td>
            <td v-if="isColumnVisible('state')">
              <BaseBadge clickable :color="row.state === 1 ? 'success' : 'gray'" @click="openRecordState('Performance Framework', row)">
                {{ row.state === 1 ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>
            <td class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getRowMenuItems(row)" align="right">
                <template #trigger="{ toggle }">
                  <button
                    type="button"
                    class="btn-action-dots"
                    aria-label="Row actions"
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
      :showChangeStatus="false"
      :showActivate="false"
      :showDuplicate="false"
      :showEdit="false"
      :showExport="false"
      :showMore="false"
      @clear="selectedRowIds = []"
      @delete="handleBulkDelete"
    />

    <!-- Seed Gallery & Side-by-Side Comparison Drawer (J1 Stage 1) -->
    <BaseDrawer
      :show="showSeedGallery"
      position="right"
      width="780px"
      title="Platform Seed Gallery"
      subtitle="Compare the five Haleta platform rulebook seeds side by side and clone one for your entity."
      @close="showSeedGallery = false"
    >
      <div class="seed-gallery-body">
        <div class="seed-compare-table-wrap">
          <table class="erp-table seed-compare-table">
            <thead>
              <tr>
                <th>Rulebook Seed</th>
                <th>Type</th>
                <th>Rhythm</th>
                <th>Scoring</th>
                <th>Distribution</th>
                <th>Perspectives</th>
                <th>Weights</th>
                <th>Team Review</th>
                <th>Incentives</th>
                <th class="th-actions">Action</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="seed in platformSeeds" :key="seed.id">
                <td>
                  <div class="cell-identity">
                    <span class="cell-primary">{{ seed.name }}</span>
                    <span class="cell-sub tabular-nums">{{ seed.code }}</span>
                  </div>
                </td>
                <td>
                  <BaseBadge :color="getFrameworkTypeColor(seed.framework_type_lookup_value_id)">
                    {{ getOptionLabel(frameworkTypeOptions, seed.framework_type_lookup_value_id) }}
                  </BaseBadge>
                </td>
                <td>{{ getOptionLabel(periodTypeOptions, seed.evaluation_period_type_lookup_value_id) }}</td>
                <td>{{ getOptionLabel(scoringMethodOptions, seed.default_scoring_method_lookup_value_id) }}</td>
                <td>{{ getOptionLabel(distributionPolicyOptions, seed.distribution_policy_lookup_value_id) }}</td>
                <td>
                  <Check v-if="seed.uses_perspectives" :size="15" class="flag-on" />
                  <Minus v-else :size="15" class="flag-off" />
                </td>
                <td>
                  <Check v-if="seed.uses_weights" :size="15" class="flag-on" />
                  <Minus v-else :size="15" class="flag-off" />
                </td>
                <td>
                  <Check v-if="seed.uses_team_review" :size="15" class="flag-on" />
                  <Minus v-else :size="15" class="flag-off" />
                </td>
                <td>
                  <Check v-if="seed.uses_incentive" :size="15" class="flag-on" />
                  <Minus v-else :size="15" class="flag-off" />
                </td>
                <td class="td-actions">
                  <BaseButton variant="secondary-gray" size="xs" @click="openCloneModal(seed)">
                    Clone
                  </BaseButton>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="seed-cards-grid">
          <div v-for="seed in platformSeeds" :key="`card-${seed.id}`" class="seed-card">
            <div class="seed-card-top">
              <div>
                <div class="seed-card-title">{{ seed.name }}</div>
                <div class="seed-card-code tabular-nums">
                  {{ seed.code }} · Directive: {{ getDirectiveCode(seed.performance_directive_id) }}
                </div>
              </div>
              <BaseButton variant="secondary-gray" size="xs" @click="openCloneModal(seed)">
                <Copy :size="13" />
                <span>Clone</span>
              </BaseButton>
            </div>
            <p class="seed-card-desc">{{ seed.description }}</p>
            <div class="seed-card-meta tabular-nums">
              <span><Layers :size="13" /> {{ getStructureSummary(seed) }}</span>
              <span>Tracking: {{ seed.tracking_depth_lookup_value_id }}</span>
            </div>
          </div>
        </div>
      </div>
    </BaseDrawer>

    <!-- Clone Seed Modal -->
    <QuickCreateModal
      :show="showCloneModal"
      :title="cloneSourceRecord ? `Clone ${cloneSourceRecord.code}` : 'Clone Framework Seed'"
      saveLabel="Clone"
      :showExpand="false"
      @close="showCloneModal = false"
      @save="handleSaveClone"
    >
      <div class="modal-grid-2">
        <FormEntitySelect
          v-model="cloneForm.entity_id"
          label="Entity"
          required
          :options="pmsEntityOptions"
          :error="cloneErrors.entity_id"
        />
        <FormInput
          v-model="cloneForm.name"
          label="Framework Name"
          required
          :error="cloneErrors.name"
        />
        <FormInput
          v-model="cloneForm.code"
          label="Rulebook Code"
          required
          :error="cloneErrors.code"
        />
        <FormInput
          v-model="cloneForm.effective_from"
          type="date"
          label="Effective From"
          required
        />
      </div>
      <div class="modal-full-row">
        <FormInput
          v-model="cloneForm.change_reason"
          label="Change Reason"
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
  width: 100%;
}

.top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.table-header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.filter-panel-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.filter-panel-grid > * {
  flex: 1 1 180px;
  min-width: 180px;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table th {
  background: var(--alias-color-background-primary);
  color: var(--alias-color-text-secondary);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 16px;
  text-align: left;
  padding: 7px 14px;
  border-bottom: 1px solid var(--alias-color-border-subtle);
  white-space: nowrap;
}

.erp-table td {
  color: var(--alias-color-text-secondary);
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 18px;
  padding: 7px 14px;
  border-bottom: 1px solid var(--alias-color-border-subtle);
  text-align: left;
  vertical-align: middle;
}

.erp-table tbody tr {
  height: auto !important;
}

.clickable-row {
  cursor: pointer;
}

.clickable-row:hover {
  background-color: var(--alias-color-background-hover);
}

.th-lead,
.td-lead {
  padding: 7px 14px 7px 24px !important;
  vertical-align: middle !important;
}

.th-actions,
.td-actions {
  width: 80px;
  text-align: center !important;
  padding-right: 24px !important;
}

.lead-cell-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 24px;
}

.lead-cell-wrap :deep(.qmt-checkbox-wrapper) {
  flex-shrink: 0;
  margin: 0 !important;
  padding: 0 !important;
  width: 16px;
  height: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.th-sortable {
  cursor: pointer;
}

.th-sort-wrap {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.cell-identity {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.cell-name-link {
  border: none;
  background: transparent;
  padding: 0;
  margin: 0;
  text-align: left;
  font-family: var(--qmt-font-family-sans);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  line-height: 18px;
  color: var(--alias-color-text-secondary);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: fit-content;
}

.cell-name-link:hover,
.cell-name-link:focus-visible {
  color: var(--alias-color-text-brand-primary);
  text-decoration: underline;
  outline: none;
}

.cell-primary {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 500;
  color: var(--alias-color-text-secondary);
}

.cell-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary);
}

.inline-lock-icon {
  color: var(--alias-color-icon-warning);
  flex-shrink: 0;
}

.empty-cell {
  text-align: center !important;
  padding: 28px 16px !important;
  color: var(--alias-color-text-tertiary) !important;
}

.btn-action-dots {
  width: 32px;
  height: 32px;
  border: none;
  background: transparent;
  border-radius: 8px;
  color: var(--alias-color-icon-secondary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  outline: none !important;
}

.btn-action-dots:hover {
  background: var(--alias-color-background-hover);
}

.dropdown-section {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.dropdown-divider {
  height: 1px;
  background: var(--alias-color-border-subtle);
  margin: 4px 0;
}

.dropdown-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  border: none;
  background: transparent;
  border-radius: var(--qmt-dropdown-item-radius, 8px);
  color: var(--alias-color-text-secondary);
  font-size: var(--qmt-font-size-sm, 13px);
  cursor: pointer;
  text-align: left;
}

.dropdown-item:hover {
  background: var(--alias-color-background-hover);
}

.item-warning svg,
.item-danger svg,
.item-success svg {
  color: var(--alias-color-icon-tertiary);
}

.item-warning:hover {
  background: var(--alias-color-background-warning-surface);
  color: var(--alias-color-text-warning);
}

.item-warning:hover svg {
  color: var(--alias-color-icon-warning);
}

.item-danger:hover {
  background: var(--alias-color-background-error-surface);
  color: var(--alias-color-text-error);
}

.item-danger:hover svg {
  color: var(--alias-color-icon-error);
}

.item-success:hover {
  background: var(--alias-color-background-success-surface);
  color: var(--alias-color-text-success);
}

.item-success:hover svg {
  color: var(--alias-color-icon-success);
}

.seed-gallery-body {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.seed-compare-table-wrap {
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: 12px;
  overflow-x: auto;
}

.flag-on {
  color: var(--alias-color-icon-success);
}

.flag-off {
  color: var(--alias-color-icon-tertiary);
}

.seed-cards-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.seed-card {
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: 12px;
  padding: 16px;
  background: var(--alias-color-background-surface-elevated);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.seed-card-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.seed-card-title {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary);
}

.seed-card-code {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary);
}

.seed-card-desc {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary);
  line-height: 18px;
}

.seed-card-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary);
  padding-top: 6px;
  border-top: 1px solid var(--alias-color-border-subtle);
}

.seed-card-meta span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.modal-full-row {
  margin-top: 16px;
}

@media (max-width: 1024px) {
  .metrics-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .seed-cards-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .metrics-grid,
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
