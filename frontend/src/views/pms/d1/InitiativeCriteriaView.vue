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
  Power
} from 'lucide-vue-next';
import {
  AppBreadcrumb,
  AppDataTable,
  BaseAlert,
  BaseBadge,
  BaseButton,
  BaseDrawer,
  BaseDropdownMenu,
  FormCheckbox,
  FormEntitySelect,
  FormInput,
  FormSelect,
  QuickCreateModal,
  TableFloatingBar
} from '../../../components/common';
import type { BreadcrumbItem } from '../../../components/common/navigation/AppBreadcrumb.vue';
import type { ColumnDef, SortOption } from '../../../components/common/tables/BaseTable.vue';
import type { DropdownMenuItem } from '../../../components/common/overlays/BaseDropdownMenu.vue';
import { useToast } from '../../../composables/useToast';
import { useConfirmDelete } from '../../../composables/useConfirmDelete';
import {
  initiativeCriteriaStore,
  frameworksStore,
  pmsEntityOptions,
  lookupValueStatusOptions,
  getFrameworkById,
  getEntityLabel,
  getOptionLabel,
  getLookupStatusColor,
  getNextId,
  generateCode,
  type InitiativeCriterionRecord,
  type LookupValueStatus
} from './pmsFrameworkData';
import { useRecordStatusActions } from './statusActions';

const router = useRouter();
const { toast } = useToast();
const { openRecordState, openRecordStatus } = useRecordStatusActions();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Initiative Criteria' }];

const searchQuery = ref('');
const filterFramework = ref('');
const filterStatus = ref<LookupValueStatus | ''>('');
const filterState = ref<'' | '1' | '0'>('');
const currentSort = ref('weight_percent');
const sortOrder = ref<'asc' | 'desc'>('desc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);
const inspectingRecord = ref<InitiativeCriterionRecord | null>(null);

const getRowMenuItems = (row: InitiativeCriterionRecord): DropdownMenuItem[] => [
  { key: 'view', label: 'View Details', icon: Eye, onClick: () => (inspectingRecord.value = row) },
  {
    key: 'edit',
    label: 'Edit',
    icon: Edit2,
    onClick: () => router.push(`/pms/initiative-criteria/create?editId=${row.id}`)
  },
  {
    key: 'toggle',
    label: row.state === 1 ? 'Deactivate' : 'Activate',
    icon: Power,
    tone: row.state === 1 ? 'warning' : 'success',
    onClick: () => handleToggleState(row)
  }
];

// ─── Quick Create Modal ───
const showQuickCreate = ref(false);
const quickErrors = ref<Record<string, string>>({});
const quickForm = ref({
  entity_id: '',
  performance_framework_id: '',
  name: '',
  weight_percent: '' as number | string,
  max_points: '' as number | string
});

const frameworkOptions = computed(() =>
  frameworksStore.map((f) => ({ value: String(f.id), label: `${f.name} (${f.code} v${f.version})` }))
);

const tableColumns = ref<ColumnDef[]>([
  { key: 'name', label: 'Criterion Name', visible: true, sortable: true, hideable: false },
  { key: 'weight_percent', label: 'Weight (%)', visible: true, sortable: true },
  { key: 'max_points', label: 'Max Points', visible: true, sortable: true },
  { key: 'performance_framework_id', label: 'Framework', visible: true, sortable: true },
  { key: 'entity_id', label: 'Scope', visible: true, sortable: true },
  { key: 'status', label: 'Status', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: false, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'weight_percent', label: 'Weight (%)' },
  { key: 'name', label: 'Criterion Name' },
  { key: 'max_points', label: 'Max Points' },
  { key: 'status', label: 'Status' }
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
  if (filterFramework.value) c++;
  if (filterStatus.value) c++;
  if (filterState.value) c++;
  return c;
});

const resetFilters = () => {
  filterFramework.value = '';
  filterStatus.value = '';
  filterState.value = '';
  currentPage.value = 1;
};

const filteredRows = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return initiativeCriteriaStore.filter((row) => {
    if (q) {
      const hay = `${row.name} ${row.code} ${row.description || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (filterFramework.value === 'any' && row.performance_framework_id !== null) return false;
    if (
      filterFramework.value &&
      filterFramework.value !== 'any' &&
      String(row.performance_framework_id) !== filterFramework.value
    ) {
      return false;
    }
    if (filterStatus.value && row.status_lookup_value_id !== filterStatus.value) return false;
    if (filterState.value !== '' && String(row.state) !== filterState.value) return false;
    return true;
  });
});

// Active weight total for the currently filtered scope (must sum to 100%)
const activeWeightSum = computed(() =>
  filteredRows.value
    .filter((r) => r.state === 1)
    .reduce((sum, r) => sum + Number(r.weight_percent || 0), 0)
);

const sortedRows = computed(() => {
  const list = [...filteredRows.value];
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  list.sort((a, b) => {
    let av: string | number = '';
    let bv: string | number = '';
    if (currentSort.value === 'name') {
      av = a.name.toLowerCase();
      bv = b.name.toLowerCase();
    } else if (currentSort.value === 'weight_percent') {
      av = a.weight_percent;
      bv = b.weight_percent;
    } else if (currentSort.value === 'max_points') {
      av = a.max_points;
      bv = b.max_points;
    } else if (currentSort.value === 'status') {
      av = a.status_lookup_value_id;
      bv = b.status_lookup_value_id;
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
    const visible = new Set(paginatedRows.value.map((r) => r.id));
    selectedRowIds.value = selectedRowIds.value.filter((id) => !visible.has(id));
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

const openQuickCreate = () => {
  quickErrors.value = {};
  quickForm.value = {
    entity_id: '',
    performance_framework_id: '',
    name: '',
    weight_percent: '',
    max_points: ''
  };
  showQuickCreate.value = true;
};

const handleQuickSave = () => {
  quickErrors.value = {};
  if (!quickForm.value.name.trim()) quickErrors.value.name = 'Name is required.';
  if (quickForm.value.weight_percent === '' || Number(quickForm.value.weight_percent) <= 0) {
    quickErrors.value.weight_percent = 'Weight must be greater than 0.';
  }
  if (quickForm.value.max_points === '' || Number(quickForm.value.max_points) <= 0) {
    quickErrors.value.max_points = 'Max points must be greater than 0.';
  }
  if (Object.keys(quickErrors.value).length > 0) return;

  const nowDate = new Date().toISOString().split('T')[0];
  initiativeCriteriaStore.push({
    id: getNextId(initiativeCriteriaStore),
    uuid: `ic-${Date.now()}`,
    performance_framework_id: quickForm.value.performance_framework_id
      ? Number(quickForm.value.performance_framework_id)
      : null,
    code: generateCode('CRIT', quickForm.value.name),
    name: quickForm.value.name.trim(),
    description: null,
    weight_percent: Number(quickForm.value.weight_percent),
    max_points: Number(quickForm.value.max_points),
    entity_id: quickForm.value.entity_id || null,
    status_lookup_value_id: quickForm.value.entity_id ? 'ACCEPT_FOR_THIS' : 'PENDING',
    user_id: 14,
    state: 1,
    created_at: nowDate,
    updated_at: nowDate
  });
  showQuickCreate.value = false;
  toast.success('Criterion Created', `${quickForm.value.name.trim()} added.`);
};

const expandFullForm = () => {
  showQuickCreate.value = false;
  router.push({
    path: '/pms/initiative-criteria/create',
    query: {
      entity_id: quickForm.value.entity_id || undefined,
      framework_id: quickForm.value.performance_framework_id || undefined,
      name: quickForm.value.name || undefined,
      weight: quickForm.value.weight_percent ? String(quickForm.value.weight_percent) : undefined,
      max_points: quickForm.value.max_points ? String(quickForm.value.max_points) : undefined
    }
  });
};

const handleToggleState = async (row: InitiativeCriterionRecord) => {
  if (row.state === 1) {
    const ok = await confirmDeactivate({ entityType: 'Initiative Criterion', entityName: row.name });
    if (!ok) return;
    row.state = 0;
    toast.success('Criterion Deactivated', `${row.name} marked inactive.`);
  } else {
    const ok = await confirmActivate({ entityType: 'Initiative Criterion', entityName: row.name });
    if (!ok) return;
    row.state = 1;
    toast.success('Criterion Activated', `${row.name} reactivated.`);
  }
};

const handleBulkDelete = async () => {
  const ok = await confirmDelete({
    entityType: 'Initiative Criteria',
    count: selectedRowIds.value.length
  });
  if (!ok) return;
  const ids = new Set(selectedRowIds.value);
  for (let i = initiativeCriteriaStore.length - 1; i >= 0; i--) {
    if (ids.has(initiativeCriteriaStore[i].id)) initiativeCriteriaStore.splice(i, 1);
  }
  selectedRowIds.value = [];
  toast.success('Criteria Deleted', `${ids.size} criterion record(s) removed.`);
};

const getFrameworkLabel = (id: number | null) => {
  if (!id) return 'Any Framework';
  const fw = getFrameworkById(id);
  return fw ? `${fw.code} v${fw.version}` : `Framework #${id}`;
};
</script>

<template>
  <div class="list-page">
    <div class="top-bar">
      <AppBreadcrumb :items="breadcrumbItems" />
    </div>

    <AppDataTable
      title="Initiative Criteria"
      subtitle="Weighted criteria used to score and prioritise strategic initiatives so highest-value programmes get funded first."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search criterion..."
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
        <div class="header-right-group">
          <div class="stat-pill">
            <span class="stat-pill-label">Active Weight Sum</span>
            <span class="stat-pill-value tabular-nums">{{ activeWeightSum.toFixed(2) }}%</span>
          </div>
          <BaseButton variant="primary" size="sm" @click="openQuickCreate">
            <Plus :size="15" />
            <span>Create Criterion</span>
          </BaseButton>
        </div>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterFramework"
            label="Framework"
            placeholder="Select Framework"
            :options="[
              { value: '', label: 'All Frameworks' },
              { value: 'any', label: 'Any Framework (Shared)' },
              ...frameworkOptions
            ]"
            clearable
            size="sm"
          />
          <FormSelect
            v-model="filterStatus"
            label="Status"
            placeholder="Select Status"
            :options="[{ value: '', label: 'All Statuses' }, ...lookupValueStatusOptions]"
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

      <template v-if="Math.abs(activeWeightSum - 100) > 0.01 && filteredRows.length > 0" #alert>
        <BaseAlert
          status="warning"
          type="subtle"
          title="Criteria Weight Balance"
          :description="`Active criteria in this scope sum to ${activeWeightSum.toFixed(2)}%. Criteria of one framework or entity should sum to 100.00% before scoring initiatives.`"
        />
      </template>

      <table class="erp-table">
        <thead>
          <tr>
            <th class="th-checkbox">
              <FormCheckbox size="sm" :model-value="allVisibleSelected" :indeterminate="isSomeVisibleSelected" aria-label="Select all initiative criteria" @click.stop @update:model-value="toggleSelectAll" />
            </th>
            <th class="th-row-num">#</th>
            <th v-if="isColumnVisible('name')" class="th-lead" @click="handleSort('name')">
              <div class="lead-cell-wrap">
                <span class="th-sort-wrap">
                  Criterion Name
                  <ArrowUp v-if="currentSort === 'name' && sortOrder === 'asc'" :size="14" />
                  <ArrowDown v-if="currentSort === 'name' && sortOrder === 'desc'" :size="14" />
                </span>
              </div>
            </th>
            <th
              v-if="isColumnVisible('weight_percent')"
              class="th-sortable"
              @click="handleSort('weight_percent')"
            >
              <span class="th-sort-wrap">
                Weight (%)
                <ArrowUp v-if="currentSort === 'weight_percent' && sortOrder === 'asc'" :size="14" />
                <ArrowDown v-if="currentSort === 'weight_percent' && sortOrder === 'desc'" :size="14" />
              </span>
            </th>
            <th
              v-if="isColumnVisible('max_points')"
              class="th-sortable"
              @click="handleSort('max_points')"
            >
              Max Points
            </th>
            <th v-if="isColumnVisible('performance_framework_id')">Framework</th>
            <th v-if="isColumnVisible('entity_id')">Scope</th>
            <th v-if="isColumnVisible('status')" class="th-sortable" @click="handleSort('status')">
              Status
            </th>
            <th v-if="isColumnVisible('state')">State</th>
            <th class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="paginatedRows.length === 0">
            <td :colspan="tableColumns.filter((c) => c.visible !== false).length + 2" class="empty-cell">
              No initiative criteria match the current filters.
            </td>
          </tr>
          <tr
            v-for="(row, rowIndex) in paginatedRows"
            :key="row.id"
            class="clickable-row"
            @click="inspectingRecord = row"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox size="sm" :model-value="selectedRowIds.includes(row.id)" @click.stop @update:model-value="toggleRowSelection(row.id)" />
            </td>
            <td class="td-row-num tabular-nums">{{ (currentPage - 1) * perPage + rowIndex + 1 }}</td>
            <td v-if="isColumnVisible('name')" class="td-lead">
              <div class="lead-cell-wrap">
                <div class="cell-identity">
                  <button
                    type="button"
                    class="cell-name-link"
                    @click.stop="inspectingRecord = row"
                  >
                    {{ row.name }}
                  </button>
                  <span class="cell-sub tabular-nums">{{ row.code }}</span>
                </div>
              </div>
            </td>
            <td v-if="isColumnVisible('weight_percent')" class="tabular-nums">
              {{ Number(row.weight_percent).toFixed(2) }}%
            </td>
            <td v-if="isColumnVisible('max_points')" class="tabular-nums">
              {{ Number(row.max_points).toFixed(2) }}
            </td>
            <td v-if="isColumnVisible('performance_framework_id')">
              {{ getFrameworkLabel(row.performance_framework_id) }}
            </td>
            <td v-if="isColumnVisible('entity_id')">{{ getEntityLabel(row.entity_id) }}</td>
            <td v-if="isColumnVisible('status')">
              <BaseBadge clickable :color="getLookupStatusColor(row.status_lookup_value_id)" @click="openRecordStatus('Initiative Criterion', row)">
                {{ getOptionLabel(lookupValueStatusOptions, row.status_lookup_value_id) }}
              </BaseBadge>
            </td>
            <td v-if="isColumnVisible('state')">
              <BaseBadge clickable :color="row.state === 1 ? 'success' : 'gray'" @click="openRecordState('Initiative Criterion', row)">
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

    <!-- Quick Create Modal -->
    <QuickCreateModal
      :show="showQuickCreate"
      title="Create Criterion"
      @close="showQuickCreate = false"
      @save="handleQuickSave"
      @expand="expandFullForm"
    >
      <div class="modal-grid-2">
        <FormEntitySelect
          v-model="quickForm.entity_id"
          label="Entity"
          :options="pmsEntityOptions"
          clearable
        />
        <FormInput
          v-model="quickForm.name"
          label="Name"
          required
          :error="quickErrors.name"
        />
        <FormSelect
          v-model="quickForm.performance_framework_id"
          label="Framework"
          placeholder="Select Framework"
          :options="frameworkOptions"
          clearable
        />
        <FormInput
          v-model="quickForm.weight_percent"
          type="number"
          label="Weight (%)"
          required
          :error="quickErrors.weight_percent"
        />
        <FormInput
          v-model="quickForm.max_points"
          type="number"
          label="Max Points"
          required
          :error="quickErrors.max_points"
        />
      </div>
    </QuickCreateModal>

    <!-- Right Inspection Drawer -->
    <BaseDrawer
      :show="Boolean(inspectingRecord)"
      position="right"
      width="640px"
      :title="inspectingRecord?.name || ''"
      :subtitle="inspectingRecord?.code || ''"
      @close="inspectingRecord = null"
    >
      <template v-if="inspectingRecord" #badge>
        <BaseBadge :color="getLookupStatusColor(inspectingRecord.status_lookup_value_id)">
          {{ getOptionLabel(lookupValueStatusOptions, inspectingRecord.status_lookup_value_id) }}
        </BaseBadge>
      </template>

      <div v-if="inspectingRecord" class="drawer-stack">
        <div class="kv-grid-2">
          <div class="kv-item">
            <span class="kv-label">Weight</span>
            <span class="kv-value tabular-nums">{{ Number(inspectingRecord.weight_percent).toFixed(2) }}%</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Max Points</span>
            <span class="kv-value tabular-nums">{{ Number(inspectingRecord.max_points).toFixed(2) }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Framework</span>
            <span class="kv-value">{{ getFrameworkLabel(inspectingRecord.performance_framework_id) }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Scope</span>
            <span class="kv-value">{{ getEntityLabel(inspectingRecord.entity_id) }}</span>
          </div>
        </div>

        <div v-if="inspectingRecord.description" class="drawer-section">
          <span class="kv-label">Scoring Guidance</span>
          <p class="drawer-text">{{ inspectingRecord.description }}</p>
        </div>
      </div>

      <template v-if="inspectingRecord" #footer>
        <BaseButton
          variant="secondary-gray"
          size="sm"
          @click="router.push(`/pms/initiative-criteria/create?editId=${inspectingRecord.id}`)"
        >
          Edit Criterion
        </BaseButton>
      </template>
    </BaseDrawer>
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
}

.header-right-group {
  display: flex;
  align-items: center;
  gap: 10px;
}

.stat-pill {
  background: var(--alias-color-background-surface-elevated);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: 8px;
  padding: 5px 12px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.stat-pill-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary);
}

.stat-pill-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary);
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

.clickable-row {
  cursor: pointer;
}

.clickable-row:hover {
  background: var(--alias-color-background-hover);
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
  width: fit-content;
}

.cell-name-link:hover,
.cell-name-link:focus-visible {
  color: var(--alias-color-text-brand-primary);
  text-decoration: underline;
  outline: none;
}

.cell-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary);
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

.modal-grid-2,
.kv-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.drawer-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.drawer-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 12px;
  border-top: 1px solid var(--alias-color-border-subtle);
}

.kv-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.kv-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary);
}

.kv-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary);
}

.drawer-text {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary);
  line-height: 20px;
}

@media (max-width: 640px) {
  .modal-grid-2,
  .kv-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
