<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus,
  Layers,
  CheckCircle2,
  Lock,
  Database,
  MoreVertical,
  Eye,
  Edit2,
  CopyPlus,
  Check,
  X,
  ArrowUp,
  ArrowDown,
  Trash2
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../../components/common/ui/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../../components/common/tables/AppDataTable.vue';
import BaseBadge from '../../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../../components/common/overlays/BaseDropdownMenu.vue';
import FormCheckbox from '../../../components/common/forms/FormCheckbox.vue';
import FormEntitySelect from '../../../components/common/forms/FormEntitySelect.vue';
import FormSelect from '../../../components/common/forms/FormSelect.vue';
import MetricCard from '../../../components/common/ui/MetricCard.vue';
import TableFloatingBar from '../../../components/common/tables/TableFloatingBar.vue';
import { useToast } from '../../../composables/useToast';
import { useConfirmDelete } from '../../../composables/useConfirmDelete';
import { useStatusTransitionModal } from '../../../composables/useStatusTransitionModal';
import { formatDisplayDate } from '../../../utils/dateFormat';
import {
  getD1EntityName,
  getD1EntityOptions,
  humanizeCode,
  nextNumericId,
  stateFilterOptions
} from './d1Shared';
import {
  frameworksStore,
  perspectivesStore,
  scorecardLevelsStore,
  objectiveLevelsStore,
  frameworkTypeOptions,
  frameworkPubStateOptions,
  getFrameworkPubColor,
  type PerformanceFrameworkRecord,
  type FrameworkPubState
} from './frameworksData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const PUB_STATE_TRANSITIONS: Record<FrameworkPubState, FrameworkPubState[]> = {
  draft: ['pending_approval', 'published'],
  pending_approval: ['published', 'draft'],
  published: ['superseded'],
  superseded: []
};

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Frameworks' }];

const searchQuery = ref('');
const filterEntity = ref('');
const filterType = ref('');
const filterPubState = ref('');
const filterState = ref('');
const sortKey = ref('name');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);

watch([searchQuery, filterEntity, filterType, filterPubState, filterState], () => {
  currentPage.value = 1;
});

const columns = ref<ColumnDef[]>([
  { key: 'name', label: 'Framework', visible: true, sortable: true, hideable: false },
  { key: 'entity', label: 'Scope', visible: true, sortable: true },
  { key: 'type', label: 'Type', visible: true, sortable: true },
  { key: 'eval', label: 'Evaluation', visible: true, sortable: true },
  { key: 'distribution', label: 'Distribution', visible: true, sortable: true },
  { key: 'scoring', label: 'Scoring', visible: true, sortable: false },
  { key: 'effective', label: 'Effective', visible: true, sortable: true },
  { key: 'status', label: 'Status', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: false, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'name', label: 'Framework' },
  { key: 'eval', label: 'Evaluation' },
  { key: 'effective', label: 'Effective Date' },
  { key: 'status', label: 'Status' },
  { key: 'state', label: 'State' }
];

const isColVisible = (key: string) =>
  columns.value.find((c) => c.key === key)?.visible ?? true;

const activeFilterCount = computed(() =>
  [filterEntity.value, filterType.value, filterPubState.value, filterState.value].filter(Boolean).length
);

const totalCount = computed(() => frameworksStore.value.length);
const publishedCount = computed(
  () => frameworksStore.value.filter((f) => f.publication_state === 'published').length
);
const lockedCount = computed(
  () => frameworksStore.value.filter((f) => Boolean(f.locked_at)).length
);
const seedCount = computed(
  () => frameworksStore.value.filter((f) => f.is_system).length
);

const filteredRows = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const list = frameworksStore.value.filter((row) => {
    if (
      q &&
      !`${row.name} ${row.code} ${getD1EntityName(row.entity_id)} ${row.default_scoring_method || ''}`
        .toLowerCase()
        .includes(q)
    ) {
      return false;
    }
    if (filterEntity.value && String(row.entity_id ?? '') !== filterEntity.value) return false;
    if (filterType.value && row.framework_type !== filterType.value) return false;
    if (filterPubState.value && row.publication_state !== filterPubState.value) return false;
    if (filterState.value && row.state !== filterState.value) return false;
    return true;
  });

  return [...list].sort((a, b) => {
    const dir = sortOrder.value === 'asc' ? 1 : -1;
    if (sortKey.value === 'eval') return a.evaluation_period_type.localeCompare(b.evaluation_period_type) * dir;
    if (sortKey.value === 'effective') return a.effective_from.localeCompare(b.effective_from) * dir;
    if (sortKey.value === 'status') return a.publication_state.localeCompare(b.publication_state) * dir;
    if (sortKey.value === 'state') return a.state.localeCompare(b.state) * dir;
    return a.name.localeCompare(b.name) * dir;
  });
});

const pagedRows = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredRows.value.slice(start, start + perPage.value);
});

const isAllSelected = computed(
  () => pagedRows.value.length > 0 && pagedRows.value.every((r) => selectedRowIds.value.includes(r.id))
);

function toggleSelectAll(checked: boolean) {
  selectedRowIds.value = checked ? pagedRows.value.map((r) => r.id) : [];
}

function toggleRow(id: number, checked: boolean) {
  if (checked && !selectedRowIds.value.includes(id)) {
    selectedRowIds.value.push(id);
  } else if (!checked) {
    selectedRowIds.value = selectedRowIds.value.filter((x) => x !== id);
  }
}

function resetFilters() {
  filterEntity.value = '';
  filterType.value = '';
  filterPubState.value = '';
  filterState.value = '';
  searchQuery.value = '';
}

function handleToggleColumn(key: string) {
  const col = columns.value.find((c) => c.key === key);
  if (col && col.hideable !== false) col.visible = !col.visible;
}

function handleOpenStatusTransition(row: PerformanceFrameworkRecord) {
  const allowedNext = PUB_STATE_TRANSITIONS[row.publication_state] || [];
  if (!allowedNext.length) {
    toast.info(`"${row.name}" is already Superseded and cannot transition further.`);
    return;
  }
  openStatusModal({
    entityType: 'Framework',
    entityName: `${row.name} (v${row.version})`,
    current: row.publication_state,
    currentLabel: humanizeCode(row.publication_state),
    currentColor: getFrameworkPubColor(row.publication_state),
    options: [
      {
        value: row.publication_state,
        label: humanizeCode(row.publication_state),
        color: getFrameworkPubColor(row.publication_state)
      },
      ...allowedNext.map((st) => ({
        value: st,
        label: humanizeCode(st),
        color: getFrameworkPubColor(st),
        requiresReason: st === 'superseded',
        reasonLabel: 'Reason'
      }))
    ],
    onApply: (nextStatus, reason) => {
      const next = nextStatus as FrameworkPubState;
      row.publication_state = next;
      if (next === 'published') {
        row.published_at = new Date().toISOString().slice(0, 10);
        row.published_by_employee_id = 201;
      }
      if (reason) row.change_reason = reason;
      toast.success(`Moved "${row.name}" to ${humanizeCode(next)}.`);
    }
  });
}

function handleOpenStateTransition(row: PerformanceFrameworkRecord) {
  if (row.locked_at) {
    toast.warning('Locked framework versions cannot change state.');
    return;
  }
  openStateModal({
    entityType: 'Framework',
    entityName: `${row.name} (v${row.version})`,
    current: row.state,
    onApply: (nextState) => {
      row.state = nextState;
      toast.success(`"${row.name}" is now ${nextState === 'active' ? 'Active' : 'Inactive'}.`);
    }
  });
}

function cloneFrameworkVersion(row: PerformanceFrameworkRecord) {
  const nextId = nextNumericId(frameworksStore.value);
  const siblings = frameworksStore.value.filter(
    (f) => f.code === row.code && f.entity_id === row.entity_id
  );
  const nextVersion = Math.max(...siblings.map((f) => f.version)) + 1;

  frameworksStore.value.unshift({
    ...row,
    id: nextId,
    cloned_from_id: row.id,
    version: nextVersion,
    publication_state: 'draft',
    locked_at: null,
    published_at: null,
    published_by_employee_id: null,
    is_system: false,
    change_reason: `Cloned from ${row.code} v${row.version}.`,
    effective_from: new Date().toISOString().slice(0, 10)
  });

  const pBase = nextNumericId(perspectivesStore.value);
  perspectivesStore.value
    .filter((p) => p.performance_framework_id === row.id)
    .forEach((p, idx) => {
      perspectivesStore.value.push({ ...p, id: pBase + idx, performance_framework_id: nextId });
    });

  const sBase = nextNumericId(scorecardLevelsStore.value);
  const sIdMap = new Map<number, number>();
  const oldLevels = scorecardLevelsStore.value.filter((l) => l.performance_framework_id === row.id);
  oldLevels.forEach((l, idx) => sIdMap.set(l.id, sBase + idx));
  oldLevels.forEach((l) => {
    scorecardLevelsStore.value.push({
      ...l,
      id: sIdMap.get(l.id)!,
      performance_framework_id: nextId,
      parent_id: l.parent_id ? sIdMap.get(l.parent_id) ?? null : null
    });
  });

  const oBase = nextNumericId(objectiveLevelsStore.value);
  objectiveLevelsStore.value
    .filter((l) => l.performance_framework_id === row.id)
    .forEach((l, idx) => {
      objectiveLevelsStore.value.push({ ...l, id: oBase + idx, performance_framework_id: nextId });
    });

  toast.success(`Cloned ${row.code} to draft v${nextVersion}.`);
}

function publishFramework(row: PerformanceFrameworkRecord) {
  row.publication_state = 'published';
  row.published_at = new Date().toISOString().slice(0, 10);
  row.published_by_employee_id = 201;
  toast.success(`Published "${row.name}" (v${row.version}).`);
}

async function toggleState(row: PerformanceFrameworkRecord) {
  if (row.state === 'active') {
    const ok = await confirmDeactivate({ entityType: 'Framework', entityName: row.name });
    if (!ok) return;
    row.state = 'inactive';
    toast.success(`Deactivated "${row.name}".`);
  } else {
    const ok = await confirmActivate({ entityType: 'Framework', entityName: row.name });
    if (!ok) return;
    row.state = 'active';
    toast.success(`Activated "${row.name}".`);
  }
}

async function handleDelete(row: PerformanceFrameworkRecord) {
  if (row.locked_at || row.is_system) {
    toast.warning('Locked versions and platform seeds cannot be deleted.');
    return;
  }
  const ok = await confirmDelete({ entityType: 'Framework', entityName: row.name, count: 1 });
  if (!ok) return;
  frameworksStore.value = frameworksStore.value.filter((f) => f.id !== row.id);
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== row.id);
  toast.success(`Deleted "${row.name}".`);
}

async function handleBulkDelete() {
  const removable = frameworksStore.value.filter(
    (f) => selectedRowIds.value.includes(f.id) && !f.locked_at && !f.is_system
  );
  if (!removable.length) {
    toast.warning('Selected versions are locked or platform seeds.');
    return;
  }
  const ok = await confirmDelete({
    entityType: 'Framework',
    entityName: 'selected versions',
    count: removable.length
  });
  if (!ok) return;
  const ids = new Set(removable.map((r) => r.id));
  frameworksStore.value = frameworksStore.value.filter((f) => !ids.has(f.id));
  selectedRowIds.value = [];
  toast.success(`Deleted ${removable.length} framework version(s).`);
}

function handleSort(key: string) {
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortKey.value = key;
    sortOrder.value = 'asc';
  }
}

function selectAllFiltered() {
  selectedRowIds.value = filteredRows.value.map((r) => r.id);
}

function getRowActions(row: PerformanceFrameworkRecord): DropdownMenuItem[] {
  const items: DropdownMenuItem[] = [
    { key: 'view', label: 'View', icon: Eye, onClick: () => router.push(`/pms/frameworks/${row.id}`) },
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      disabled: Boolean(row.locked_at),
      onClick: () => router.push(`/pms/frameworks/${row.id}/edit`)
    },
    { key: 'clone', label: 'New Version', icon: CopyPlus, onClick: () => cloneFrameworkVersion(row) }
  ];
  if (row.publication_state === 'draft') {
    items.push({ key: 'publish', label: 'Publish', icon: Check, onClick: () => publishFramework(row) });
  }
  items.push(
    { key: 'div-state', divider: true },
    {
      key: 'state',
      label: row.state === 'active' ? 'Deactivate' : 'Activate',
      icon: row.state === 'active' ? X : Check,
      disabled: Boolean(row.locked_at),
      onClick: () => toggleState(row)
    },
    { key: 'div-del', divider: true },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      disabled: Boolean(row.locked_at || row.is_system),
      onClick: () => handleDelete(row)
    }
  );
  return items;
}
</script>

<template>
  <div class="d1-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <div class="d1-metrics-grid">
      <MetricCard
        label="Total Frameworks"
        :value="totalCount"
        subtext="All rulebook versions"
        :icon="Layers"
        iconTone="brand"
        :trailing-icon="true"
        :show-menu="false"
      />
      <MetricCard
        label="Published"
        :value="publishedCount"
        subtext="Active rulebooks"
        :icon="CheckCircle2"
        iconTone="success"
        :trailing-icon="true"
        :show-menu="false"
      />
      <MetricCard
        label="Locked Versions"
        :value="lockedCount"
        subtext="Pinned by live periods"
        :icon="Lock"
        iconTone="indigo"
        :trailing-icon="true"
        :show-menu="false"
      />
      <MetricCard
        label="Platform Seeds"
        :value="seedCount"
        subtext="Reusable templates"
        :icon="Database"
        iconTone="warning"
        :trailing-icon="true"
        :show-menu="false"
      />
    </div>

    <AppDataTable
      title="Frameworks"
      subtitle="Rulebook versions, perspectives, scorecard tiers, and objective levels."
      searchPlaceholder="Search framework..."
      :searchQuery="searchQuery"
      @update:searchQuery="searchQuery = $event"
      :showFilter="true"
      :filterCount="activeFilterCount"
      :showSort="true"
      :sortOptions="sortOptions"
      :currentSort="sortKey"
      :sortOrder="sortOrder"
      @update:currentSort="sortKey = $event"
      @update:sortOrder="sortOrder = $event"
      :columns="columns"
      @toggleColumn="handleToggleColumn"
      @resetFilter="resetFilters"
      :totalEntries="filteredRows.length"
      :currentPage="currentPage"
      :perPage="perPage"
      @update:currentPage="currentPage = $event"
      @update:perPage="perPage = $event"
    >
      <template #actions>
        <AppButton variant="primary" size="md" @click="router.push('/pms/frameworks/create')">
          <template #icon-left><Plus :size="15" /></template>
          Create Framework
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="d1-filter-grid">
          <FormEntitySelect
            v-model="filterEntity"
            label="Entity"
            placeholder="Select Entity"
            :options="getD1EntityOptions()"
            :ignore-permission-lock="true"
            :teleport="true"
            clearable
          />
          <FormSelect v-model="filterType" label="Type" placeholder="Select Type" :options="frameworkTypeOptions" :teleport="true" clearable />
          <FormSelect v-model="filterPubState" label="Status" placeholder="Select Status" :options="frameworkPubStateOptions" :teleport="true" clearable />
          <FormSelect v-model="filterState" label="State" placeholder="Select State" :options="stateFilterOptions" :teleport="true" clearable />
        </div>
      </template>

      <div class="d1-table-wrap">
        <table class="d1-table">
          <thead>
            <tr>
              <th class="d1-th-lead d1-th-sortable" @click="handleSort('name')">
                <div class="d1-lead-wrap">
                  <div @click.stop>
                    <FormCheckbox :modelValue="isAllSelected" size="sm" @update:modelValue="(v) => toggleSelectAll(Boolean(v))" />
                  </div>
                  <span class="d1-th-inner">
                    Framework
                    <ArrowUp v-if="sortKey === 'name' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                    <ArrowDown v-else-if="sortKey === 'name' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                  </span>
                </div>
              </th>
              <th v-if="isColVisible('entity')">Scope</th>
              <th v-if="isColVisible('type')">Type</th>
              <th v-if="isColVisible('eval')" class="d1-th-sortable" @click="handleSort('eval')">
                <span class="d1-th-inner">
                  Evaluation
                  <ArrowUp v-if="sortKey === 'eval' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'eval' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('distribution')">Distribution</th>
              <th v-if="isColVisible('scoring')">Scoring</th>
              <th v-if="isColVisible('effective')" class="d1-th-sortable" @click="handleSort('effective')">
                <span class="d1-th-inner">
                  Effective
                  <ArrowUp v-if="sortKey === 'effective' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'effective' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('status')" class="d1-th-sortable" @click="handleSort('status')">
                <span class="d1-th-inner">
                  Status
                  <ArrowUp v-if="sortKey === 'status' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'status' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('state')" class="d1-th-sortable" @click="handleSort('state')">
                <span class="d1-th-inner">
                  State
                  <ArrowUp v-if="sortKey === 'state' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'state' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th class="d1-th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!pagedRows.length">
              <td :colspan="columns.filter((c) => c.visible).length" class="d1-empty-row">
                No frameworks match the current filters.
              </td>
            </tr>
            <tr
              v-for="row in pagedRows"
              :key="row.id"
              class="d1-row-clickable"
              @click="router.push(`/pms/frameworks/${row.id}`)"
            >
              <td class="d1-td-lead" @click.stop>
                <div class="d1-lead-wrap">
                  <FormCheckbox :modelValue="selectedRowIds.includes(row.id)" size="sm" @update:modelValue="(v) => toggleRow(row.id, Boolean(v))" />
                  <div class="d1-cell-stack">
                    <span class="d1-cell-primary d1-cell-primary--link" @click="router.push(`/pms/frameworks/${row.id}`)">
                      {{ row.name }}
                    </span>
                    <span class="d1-cell-sub">{{ row.code }} · v{{ row.version }}</span>
                  </div>
                </div>
              </td>
              <td v-if="isColVisible('entity')">{{ getD1EntityName(row.entity_id) }}</td>
              <td v-if="isColVisible('type')">{{ humanizeCode(row.framework_type) }}</td>
              <td v-if="isColVisible('eval')">{{ humanizeCode(row.evaluation_period_type) }}</td>
              <td v-if="isColVisible('distribution')">{{ humanizeCode(row.distribution_policy) }}</td>
              <td v-if="isColVisible('scoring')">{{ humanizeCode(row.default_scoring_method) }}</td>
              <td v-if="isColVisible('effective')" class="d1-tabular">{{ formatDisplayDate(row.effective_from) }}</td>
              <td v-if="isColVisible('status')" @click.stop>
                <BaseBadge
                  clickable
                  :color="getFrameworkPubColor(row.publication_state)"
                  size="sm"
                  :dot="true"
                  title="Click to transition framework status"
                  @click="handleOpenStatusTransition(row)"
                >
                  {{ humanizeCode(row.publication_state) }}
                </BaseBadge>
              </td>
              <td v-if="isColVisible('state')" @click.stop>
                <BaseBadge
                  clickable
                  :color="row.state === 'active' ? 'success' : 'gray'"
                  size="sm"
                  title="Click to toggle state"
                  @click="handleOpenStateTransition(row)"
                >
                  {{ row.state === 'active' ? 'Active' : 'Inactive' }}
                </BaseBadge>
              </td>
              <td class="d1-td-actions" @click.stop>
                <BaseDropdownMenu :items="getRowActions(row)" align="right">
                  <template #trigger="{ toggle }">
                    <button type="button" class="d1-btn-dots" aria-label="Row actions" @click.stop="toggle">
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
      :totalCount="filteredRows.length"
      :showChangeStatus="false"
      :showActivate="false"
      :showDuplicate="false"
      :showEdit="false"
      :showExport="false"
      :showMore="false"
      @selectAll="selectAllFiltered"
      @clear="selectedRowIds = []"
      @delete="handleBulkDelete"
    />
  </div>
</template>

<style scoped src="./d1Styles.css"></style>
