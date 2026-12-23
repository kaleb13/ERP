<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus,
  ArrowUp,
  ArrowDown,
  MoreVertical,
  Eye,
  Edit2,
  Trash2,
  Lock
} from 'lucide-vue-next';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable, {
  type ColumnDef,
  type SortOption
} from '../../components/common/tables/AppDataTable.vue';
import BaseBadge, { type BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, {
  type DropdownMenuItem
} from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import { useToast } from '../../composables/useToast';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import {
  performanceFrameworksStore,
  getFrameworkTypeLabel,
  getFrameworkScopeLabel,
  isFrameworkVersionLocked,
  type PerformanceFrameworkRecord
} from './performanceFrameworkData';
import {
  getFrameworkConsequenceRules,
  getFrameworkTopPerformerRules,
  getFrameworkAppealStageRules,
  hasOutcomeRuleConfiguration,
  removeOutcomeRuleConfiguration
} from './outcomeRulesData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete } = useConfirmDelete();

const searchQuery = ref('');
const frameworkFilter = ref<string>('');
const versionStatusFilter = ref<'active' | 'draft' | 'locked' | ''>('');

const sortKey = ref('name');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);

const columns = ref<ColumnDef[]>([
  { key: 'framework', label: 'Framework', visible: true, sortable: true, hideable: false },
  { key: 'consequences', label: 'Consequence Rules', visible: true, sortable: true },
  { key: 'topPerformers', label: 'Top Performer Rules', visible: true, sortable: true },
  { key: 'appeals', label: 'Appeal Stages', visible: true, sortable: true },
  { key: 'scope', label: 'Scope', visible: false, sortable: true },
  { key: 'versionStatus', label: 'Version Status', visible: true, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'name', label: 'Framework' },
  { key: 'consequences', label: 'Consequence Rules' },
  { key: 'topPerformers', label: 'Top Performer Rules' },
  { key: 'appeals', label: 'Appeal Stages' },
  { key: 'scope', label: 'Scope' },
  { key: 'versionStatus', label: 'Version Status' }
];

const versionStatusOptions = [
  { value: 'active', label: 'Active' },
  { value: 'draft', label: 'Draft' },
  { value: 'locked', label: 'Locked' }
];

type VersionStatusKey = 'active' | 'draft' | 'locked';

function resolveVersionStatus(fw: PerformanceFrameworkRecord): VersionStatusKey {
  if (isFrameworkVersionLocked(fw)) return 'locked';
  if (fw.publication_state_lookup_value_id === 'draft') return 'draft';
  return 'active';
}

function getVersionStatusLabel(fw: PerformanceFrameworkRecord): string {
  const st = resolveVersionStatus(fw);
  if (st === 'locked') return 'Locked';
  if (st === 'draft') return 'Draft';
  return 'Active';
}

function getVersionStatusColor(fw: PerformanceFrameworkRecord): BadgeColor {
  const st = resolveVersionStatus(fw);
  if (st === 'locked') return 'blue';
  if (st === 'draft') return 'warning';
  return 'success';
}

const configuredFrameworks = computed(() =>
  performanceFrameworksStore.value.filter((fw) => hasOutcomeRuleConfiguration(fw.id))
);

const frameworkFilterOptions = computed(() =>
  configuredFrameworks.value.map((fw) => ({
    value: String(fw.id),
    label: `${fw.name} (${fw.code} · v${fw.version})`
  }))
);

const isColVisible = (key: string) =>
  columns.value.find((c) => c.key === key)?.visible ?? true;

const visibleColCount = computed(() => columns.value.filter((c) => c.visible).length);

function handleToggleColumn(key: string) {
  const col = columns.value.find((c) => c.key === key);
  if (col && col.hideable !== false) col.visible = !col.visible;
}

const activeFilterCount = computed(() => {
  let count = 0;
  if (frameworkFilter.value) count += 1;
  if (versionStatusFilter.value) count += 1;
  return count;
});

function resetFilters() {
  frameworkFilter.value = '';
  versionStatusFilter.value = '';
  currentPage.value = 1;
}

watch(searchQuery, () => {
  currentPage.value = 1;
});

const filteredRows = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const list = configuredFrameworks.value.filter((fw) => {
    if (frameworkFilter.value && fw.id !== Number(frameworkFilter.value)) return false;
    if (versionStatusFilter.value && resolveVersionStatus(fw) !== versionStatusFilter.value) {
      return false;
    }
    if (!q) return true;
    return (
      fw.name.toLowerCase().includes(q) ||
      fw.code.toLowerCase().includes(q) ||
      `v${fw.version}`.includes(q) ||
      getFrameworkTypeLabel(fw.framework_type_lookup_value_id).toLowerCase().includes(q) ||
      getFrameworkScopeLabel(fw.entity_id).toLowerCase().includes(q)
    );
  });

  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return [...list].sort((a, b) => {
    switch (sortKey.value) {
      case 'consequences':
        return (
          (getFrameworkConsequenceRules(a.id).length -
            getFrameworkConsequenceRules(b.id).length) *
          dir
        );
      case 'topPerformers':
        return (
          (getFrameworkTopPerformerRules(a.id).length -
            getFrameworkTopPerformerRules(b.id).length) *
          dir
        );
      case 'appeals':
        return (
          (getFrameworkAppealStageRules(a.id).length -
            getFrameworkAppealStageRules(b.id).length) *
          dir
        );
      case 'scope':
        return (
          getFrameworkScopeLabel(a.entity_id).localeCompare(
            getFrameworkScopeLabel(b.entity_id)
          ) * dir
        );
      case 'versionStatus':
        return (
          getVersionStatusLabel(a).localeCompare(getVersionStatusLabel(b)) * dir
        );
      case 'name':
      default: {
        const cmp = a.name.localeCompare(b.name);
        if (cmp !== 0) return cmp * dir;
        return (b.version - a.version) * dir;
      }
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

function selectAllFiltered() {
  selectedRowIds.value = filteredRows.value.map((r) => r.id);
}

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

function openCreate() {
  router.push('/pms/outcome-rules/create');
}

function openView(row: PerformanceFrameworkRecord) {
  router.push(`/pms/outcome-rules/${row.id}`);
}

function openEdit(row: PerformanceFrameworkRecord) {
  if (isFrameworkVersionLocked(row)) {
    router.push(`/pms/outcome-rules/${row.id}`);
    return;
  }
  router.push(`/pms/outcome-rules/${row.id}/edit`);
}

async function handleDelete(row: PerformanceFrameworkRecord) {
  if (isFrameworkVersionLocked(row)) {
    toast.error('Locked framework outcome rules cannot be deleted.');
    return;
  }
  const ok = await confirmDelete({
    entityType: 'Outcome Rules Configuration',
    entityName: `${row.name} (v${row.version})`
  });
  if (!ok) return;
  removeOutcomeRuleConfiguration(row.id);
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== row.id);
  toast.success(`Removed outcome rules for ${row.name} (v${row.version}).`);
}

async function handleBulkDelete() {
  if (selectedRowIds.value.length === 0) return;
  const deletable = configuredFrameworks.value.filter(
    (fw) => selectedRowIds.value.includes(fw.id) && !isFrameworkVersionLocked(fw)
  );
  if (deletable.length === 0) {
    toast.error('Selected configurations belong to locked framework versions.');
    return;
  }
  const count = deletable.length;
  const ok = await confirmDelete({
    entityType: count === 1 ? 'Outcome Rules Configuration' : 'Outcome Rules Configurations',
    count
  });
  if (!ok) return;
  for (const fw of deletable) {
    removeOutcomeRuleConfiguration(fw.id);
  }
  selectedRowIds.value = [];
  toast.success(`Removed ${count} outcome rule configuration${count === 1 ? '' : 's'}.`);
}

function getRowActionItems(row: PerformanceFrameworkRecord): DropdownMenuItem[] {
  const locked = isFrameworkVersionLocked(row);
  return [
    { key: 'view', label: 'View', icon: Eye, onClick: () => openView(row) },
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      disabled: locked,
      onClick: () => openEdit(row)
    },
    { key: 'div-danger', divider: true },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      disabled: locked,
      onClick: () => handleDelete(row)
    }
  ];
}
</script>

<template>
  <div class="list-page">
    <AppBreadcrumb :items="[{ label: 'Outcome Rules' }]" :noMargin="true" />

    <AppDataTable
      title="Outcome Rules"
      subtitle="Framework-scoped consequence rules, top-performer selection windows, and multi-stage appeal ladders."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search framework..."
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
          Create Outcome Rules
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="frameworkFilter"
            label="Framework"
            placeholder="Select Framework"
            :options="[{ value: '', label: 'All Frameworks' }, ...frameworkFilterOptions]"
            :clearable="true"
            :teleport="true"
            @update:model-value="currentPage = 1"
          />
          <FormSelect
            v-model="versionStatusFilter"
            label="Version Status"
            placeholder="Select Status"
            :options="[{ value: '', label: 'All Statuses' }, ...versionStatusOptions]"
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
            <th v-if="isColVisible('framework')" class="th-lead">
              <div class="lead-cell-wrap">
                <span class="lead-check-wrap" @click.stop>
                  <FormCheckbox
                    :modelValue="isAllSelected"
                    :indeterminate="isPartiallySelected"
                    size="sm"
                    aria-label="Select all outcome rule configurations on page"
                    @update:modelValue="(v) => toggleSelectAll(Boolean(v))"
                  />
                </span>
                <button type="button" class="th-sort-btn" @click="toggleColumnSort('name')">
                  <span>Framework</span>
                  <ArrowUp
                    v-if="sortKey === 'name' && sortOrder === 'asc'"
                    :size="16"
                    class="th-sort-icon"
                  />
                  <ArrowDown
                    v-else-if="sortKey === 'name' && sortOrder === 'desc'"
                    :size="16"
                    class="th-sort-icon"
                  />
                </button>
              </div>
            </th>
            <th v-if="isColVisible('consequences')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('consequences')">
                <span>Consequence Rules</span>
                <ArrowUp
                  v-if="sortKey === 'consequences' && sortOrder === 'asc'"
                  :size="16"
                  class="th-sort-icon"
                />
                <ArrowDown
                  v-else-if="sortKey === 'consequences' && sortOrder === 'desc'"
                  :size="16"
                  class="th-sort-icon"
                />
              </button>
            </th>
            <th v-if="isColVisible('topPerformers')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('topPerformers')">
                <span>Top Performer Rules</span>
                <ArrowUp
                  v-if="sortKey === 'topPerformers' && sortOrder === 'asc'"
                  :size="16"
                  class="th-sort-icon"
                />
                <ArrowDown
                  v-else-if="sortKey === 'topPerformers' && sortOrder === 'desc'"
                  :size="16"
                  class="th-sort-icon"
                />
              </button>
            </th>
            <th v-if="isColVisible('appeals')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('appeals')">
                <span>Appeal Stages</span>
                <ArrowUp
                  v-if="sortKey === 'appeals' && sortOrder === 'asc'"
                  :size="16"
                  class="th-sort-icon"
                />
                <ArrowDown
                  v-else-if="sortKey === 'appeals' && sortOrder === 'desc'"
                  :size="16"
                  class="th-sort-icon"
                />
              </button>
            </th>
            <th v-if="isColVisible('scope')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('scope')">
                <span>Scope</span>
                <ArrowUp
                  v-if="sortKey === 'scope' && sortOrder === 'asc'"
                  :size="16"
                  class="th-sort-icon"
                />
                <ArrowDown
                  v-else-if="sortKey === 'scope' && sortOrder === 'desc'"
                  :size="16"
                  class="th-sort-icon"
                />
              </button>
            </th>
            <th v-if="isColVisible('versionStatus')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('versionStatus')">
                <span>Version Status</span>
                <ArrowUp
                  v-if="sortKey === 'versionStatus' && sortOrder === 'asc'"
                  :size="16"
                  class="th-sort-icon"
                />
                <ArrowDown
                  v-else-if="sortKey === 'versionStatus' && sortOrder === 'desc'"
                  :size="16"
                  class="th-sort-icon"
                />
              </button>
            </th>
            <th v-if="isColVisible('actions')" class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="paginatedRows.length === 0">
            <td :colspan="visibleColCount" class="empty-cell">
              No outcome rule configurations match the active filters.
            </td>
          </tr>
          <tr
            v-for="row in paginatedRows"
            :key="row.id"
            class="clickable-row"
            :class="{ 'row-selected': selectedRowIds.includes(row.id) }"
            @click="openView(row)"
          >
            <td v-if="isColVisible('framework')" class="td-lead">
              <div class="lead-cell-wrap">
                <span class="lead-check-wrap" @click.stop>
                  <FormCheckbox
                    :modelValue="selectedRowIds.includes(row.id)"
                    size="sm"
                    :aria-label="`Select ${row.code} v${row.version}`"
                    @update:modelValue="(v) => toggleSelectRow(row.id, Boolean(v))"
                  />
                </span>
                <div class="lead-text-stack">
                  <span class="cell-primary">{{ row.name }}</span>
                  <span class="cell-subtext tabular-nums">{{ row.code }} · v{{ row.version }}</span>
                </div>
              </div>
            </td>
            <td v-if="isColVisible('consequences')" class="tabular-nums">
              {{ getFrameworkConsequenceRules(row.id).length }}
            </td>
            <td v-if="isColVisible('topPerformers')" class="tabular-nums">
              {{ getFrameworkTopPerformerRules(row.id).length }}
            </td>
            <td v-if="isColVisible('appeals')" class="tabular-nums">
              {{ getFrameworkAppealStageRules(row.id).length }}
            </td>
            <td v-if="isColVisible('scope')" class="cell-nowrap">
              {{ getFrameworkScopeLabel(row.entity_id) }}
            </td>
            <td v-if="isColVisible('versionStatus')">
              <BaseBadge :color="getVersionStatusColor(row)" size="sm">
                <template v-if="isFrameworkVersionLocked(row)" #icon-left>
                  <Lock :size="12" />
                </template>
                {{ getVersionStatusLabel(row) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('actions')" class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getRowActionItems(row)" align="right" minWidth="168px">
                <template #trigger="{ toggle }">
                  <button
                    type="button"
                    class="btn-action-dots"
                    aria-label="Outcome rule actions"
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
  </div>
</template>

<style scoped>
.list-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  font-family: var(--qmt-font-family-sans);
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
}

.btn-action-dots:hover {
  background: var(--alias-color-background-hover);
  color: var(--alias-color-icon-secondary);
}
</style>

