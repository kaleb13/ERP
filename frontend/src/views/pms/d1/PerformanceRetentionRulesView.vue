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
  Power,
  Trash2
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
  FormSelect,
  TableFloatingBar
} from '../../../components/common';
import type { BreadcrumbItem } from '../../../components/common/navigation/AppBreadcrumb.vue';
import type { ColumnDef, SortOption } from '../../../components/common/tables/BaseTable.vue';
import type { DropdownMenuItem } from '../../../components/common/overlays/BaseDropdownMenu.vue';
import { useToast } from '../../../composables/useToast';
import { useConfirmDelete } from '../../../composables/useConfirmDelete';
import {
  retentionRulesStore,
  retentionAnchorOptions,
  retentionDisposalOptions,
  lookupValueStatusOptions,
  getFrameworkById,
  getDirectiveById,
  getEntityLabel,
  getOptionLabel,
  getLookupStatusColor,
  getDisposalColor,
  formatRetentionPolicySentence,
  type PerformanceRecordRetentionRuleRecord,
  type RetentionDisposal,
  type LookupValueStatus
} from './pmsFrameworkData';
import { useRecordStatusActions } from './statusActions';

const router = useRouter();
const { toast } = useToast();
const { openRecordState, openRecordStatus } = useRecordStatusActions();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Record Retention Rules' }];

const searchQuery = ref('');
const filterDisposal = ref<RetentionDisposal | ''>('');
const filterStatus = ref<LookupValueStatus | ''>('');
const filterState = ref<'' | '1' | '0'>('');
const currentSort = ref('name');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);
const inspectingRule = ref<PerformanceRecordRetentionRuleRecord | null>(null);

const getRowMenuItems = (row: PerformanceRecordRetentionRuleRecord): DropdownMenuItem[] => {
  const items: DropdownMenuItem[] = [
    { key: 'view', label: 'View', icon: Eye, onClick: () => (inspectingRule.value = row) },
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      onClick: () => router.push(`/pms/retention-rules/create?editId=${row.id}`)
    },
    {
      key: 'toggle',
      label: row.state === 1 ? 'Deactivate' : 'Activate',
      icon: Power,
      tone: row.state === 1 ? 'warning' : 'success',
      onClick: () => handleToggleState(row)
    }
  ];
  if (!row.is_system) {
    items.push({
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      onClick: () => handleDelete(row)
    });
  }
  return items;
};

const tableColumns = ref<ColumnDef[]>([
  { key: 'name', label: 'Rule Name', visible: true, sortable: true, hideable: false },
  { key: 'record_class', label: 'Record Class', visible: true, sortable: true },
  { key: 'retention_years', label: 'Retention', visible: true, sortable: true },
  { key: 'retention_from', label: 'Anchor', visible: true, sortable: true },
  { key: 'disposal_action', label: 'Disposal', visible: true, sortable: true },
  { key: 'is_legal_hold_exempt', label: 'Legal Hold', visible: true, sortable: false },
  { key: 'entity_id', label: 'Scope', visible: true, sortable: true },
  { key: 'status', label: 'Status', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: false, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'name', label: 'Rule Name' },
  { key: 'record_class', label: 'Record Class' },
  { key: 'retention_years', label: 'Retention Years' },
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
  if (filterDisposal.value) c++;
  if (filterStatus.value) c++;
  if (filterState.value) c++;
  return c;
});

const resetFilters = () => {
  filterDisposal.value = '';
  filterStatus.value = '';
  filterState.value = '';
  currentPage.value = 1;
};

const filteredRows = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return retentionRulesStore.filter((row) => {
    if (q) {
      const hay = `${row.name} ${row.code} ${row.record_class} ${row.note || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (filterDisposal.value && row.disposal_action_lookup_value_id !== filterDisposal.value) {
      return false;
    }
    if (filterStatus.value && row.status_lookup_value_id !== filterStatus.value) return false;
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
    } else if (currentSort.value === 'record_class') {
      av = a.record_class.toLowerCase();
      bv = b.record_class.toLowerCase();
    } else if (currentSort.value === 'retention_years') {
      av = a.retention_years;
      bv = b.retention_years;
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

const handleToggleState = async (row: PerformanceRecordRetentionRuleRecord) => {
  if (row.state === 1) {
    const ok = await confirmDeactivate({ entityType: 'Retention Rule', entityName: row.name });
    if (!ok) return;
    row.state = 0;
    toast.success('Rule Deactivated', `${row.name} marked inactive.`);
  } else {
    const ok = await confirmActivate({ entityType: 'Retention Rule', entityName: row.name });
    if (!ok) return;
    row.state = 1;
    toast.success('Rule Activated', `${row.name} reactivated.`);
  }
};

const handleDelete = async (row: PerformanceRecordRetentionRuleRecord) => {
  if (row.is_system) {
    toast.error('Protected Rule', 'Platform-default retention rules cannot be deleted.');
    return;
  }
  const ok = await confirmDelete({ entityType: 'Retention Rule', entityName: row.name });
  if (!ok) return;
  const idx = retentionRulesStore.findIndex((r) => r.id === row.id);
  if (idx !== -1) retentionRulesStore.splice(idx, 1);
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== row.id);
  toast.success('Rule Deleted', `${row.name} removed.`);
};

const handleBulkDelete = async () => {
  const deletable = retentionRulesStore.filter(
    (r) => selectedRowIds.value.includes(r.id) && !r.is_system
  );
  if (deletable.length === 0) {
    toast.warning('Protected Rules', 'Platform-default retention rules cannot be deleted.');
    return;
  }
  const ok = await confirmDelete({ entityType: 'Retention Rules', count: deletable.length });
  if (!ok) return;
  const ids = new Set(deletable.map((r) => r.id));
  for (let i = retentionRulesStore.length - 1; i >= 0; i--) {
    if (ids.has(retentionRulesStore[i].id)) retentionRulesStore.splice(i, 1);
  }
  selectedRowIds.value = [];
  toast.success('Rules Deleted', `${deletable.length} rule(s) removed.`);
};
</script>

<template>
  <div class="list-page">
    <div class="top-bar">
      <AppBreadcrumb :items="breadcrumbItems" />
    </div>

    <AppDataTable
      title="Record Retention Rules"
      subtitle="Statutory and organisational retention windows, anchor dates, disposal actions, and legal-hold protections."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search rule..."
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
        <BaseButton variant="primary" size="sm" @click="router.push('/pms/retention-rules/create')">
          <Plus :size="15" />
          <span>Create Rule</span>
        </BaseButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterDisposal"
            label="Disposal Action"
            placeholder="Select Action"
            :options="[{ value: '', label: 'All Actions' }, ...retentionDisposalOptions]"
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

      <table class="erp-table">
        <thead>
          <tr>
            <th class="th-checkbox">
              <FormCheckbox size="sm" :model-value="allVisibleSelected" @click.stop @update:model-value="toggleSelectAll" />
            </th>
            <th class="th-row-num">#</th>
            <th v-if="isColumnVisible('name')" class="th-lead" @click="handleSort('name')">
              <div class="lead-cell-wrap">
                <span class="th-sort-wrap">
                  Rule Name
                  <ArrowUp v-if="currentSort === 'name' && sortOrder === 'asc'" :size="14" />
                  <ArrowDown v-if="currentSort === 'name' && sortOrder === 'desc'" :size="14" />
                </span>
              </div>
            </th>
            <th v-if="isColumnVisible('record_class')" class="th-sortable" @click="handleSort('record_class')">
              Record Class
            </th>
            <th v-if="isColumnVisible('retention_years')" class="th-sortable" @click="handleSort('retention_years')">
              Retention
            </th>
            <th v-if="isColumnVisible('retention_from')">Anchor</th>
            <th v-if="isColumnVisible('disposal_action')">Disposal</th>
            <th v-if="isColumnVisible('is_legal_hold_exempt')">Legal Hold</th>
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
              No retention rules match the current filters.
            </td>
          </tr>
          <tr
            v-for="(row, rowIndex) in paginatedRows"
            :key="row.id"
            class="clickable-row"
            @click="inspectingRule = row"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox size="sm" :model-value="selectedRowIds.includes(row.id)" @click.stop @update:model-value="toggleRowSelection(row.id)" />
            </td>
            <td class="td-row-num tabular-nums">{{ (currentPage - 1) * perPage + rowIndex + 1 }}</td>
            <td v-if="isColumnVisible('name')" class="td-lead">
              <div class="lead-cell-wrap">
                <div class="cell-identity">
                  <span class="cell-primary">{{ row.name }}</span>
                  <span class="cell-sub tabular-nums">{{ row.code }}</span>
                </div>
              </div>
            </td>
            <td v-if="isColumnVisible('record_class')">{{ row.record_class }}</td>
            <td v-if="isColumnVisible('retention_years')" class="tabular-nums">
              {{ row.retention_years }} yr{{ row.retention_years === 1 ? '' : 's' }}
            </td>
            <td v-if="isColumnVisible('retention_from')">
              {{ getOptionLabel(retentionAnchorOptions, row.retention_from_lookup_value_id) }}
            </td>
            <td v-if="isColumnVisible('disposal_action')">
              <BaseBadge :color="getDisposalColor(row.disposal_action_lookup_value_id)">
                {{ getOptionLabel(retentionDisposalOptions, row.disposal_action_lookup_value_id) }}
              </BaseBadge>
            </td>
            <td v-if="isColumnVisible('is_legal_hold_exempt')">
              {{ row.is_legal_hold_exempt ? 'Exempt' : 'Protected' }}
            </td>
            <td v-if="isColumnVisible('entity_id')">{{ getEntityLabel(row.entity_id) }}</td>
            <td v-if="isColumnVisible('status')">
              <BaseBadge clickable :color="getLookupStatusColor(row.status_lookup_value_id)" @click="openRecordStatus('Retention Rule', row)">
                {{ getOptionLabel(lookupValueStatusOptions, row.status_lookup_value_id) }}
              </BaseBadge>
            </td>
            <td v-if="isColumnVisible('state')">
              <BaseBadge clickable :color="row.state === 1 ? 'success' : 'gray'" @click="openRecordState('Retention Rule', row)">
                {{ row.state === 1 ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>
            <td class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getRowMenuItems(row)" align="right">
                <template #trigger>
                  <button type="button" class="btn-action-dots" aria-label="Row actions">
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

    <!-- Right Inspection Drawer -->
    <BaseDrawer
      :show="Boolean(inspectingRule)"
      position="right"
      width="640px"
      :title="inspectingRule?.name || ''"
      :subtitle="inspectingRule?.code || ''"
      @close="inspectingRule = null"
    >
      <template v-if="inspectingRule" #badge>
        <BaseBadge :color="getDisposalColor(inspectingRule.disposal_action_lookup_value_id)">
          {{ getOptionLabel(retentionDisposalOptions, inspectingRule.disposal_action_lookup_value_id) }}
        </BaseBadge>
      </template>

      <div v-if="inspectingRule" class="drawer-stack">
        <BaseAlert
          status="info"
          type="subtle"
          title="Policy Rule Summary"
          :description="formatRetentionPolicySentence(inspectingRule)"
        />

        <div class="kv-grid-2">
          <div class="kv-item">
            <span class="kv-label">Record Class</span>
            <span class="kv-value">{{ inspectingRule.record_class }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Retention Period</span>
            <span class="kv-value tabular-nums">{{ inspectingRule.retention_years }} years</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Retention Clock Anchor</span>
            <span class="kv-value">
              {{ getOptionLabel(retentionAnchorOptions, inspectingRule.retention_from_lookup_value_id) }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Legal Hold</span>
            <span class="kv-value">
              {{ inspectingRule.is_legal_hold_exempt ? 'Exempt from hold' : 'Protected during grievances/appeals' }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Framework</span>
            <span class="kv-value">
              {{ getFrameworkById(inspectingRule.performance_framework_id)?.name || 'Any Framework' }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Imposing Directive</span>
            <span class="kv-value">
              {{ getDirectiveById(inspectingRule.performance_directive_id)?.name || 'None' }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Scope</span>
            <span class="kv-value">{{ getEntityLabel(inspectingRule.entity_id) }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Status</span>
            <span class="kv-value">
              {{ getOptionLabel(lookupValueStatusOptions, inspectingRule.status_lookup_value_id) }}
            </span>
          </div>
        </div>

        <div v-if="inspectingRule.note" class="drawer-section">
          <span class="kv-label">Legal Basis Note</span>
          <p class="drawer-text">{{ inspectingRule.note }}</p>
        </div>
      </div>

      <template v-if="inspectingRule" #footer>
        <BaseButton
          variant="secondary-gray"
          size="sm"
          @click="router.push(`/pms/retention-rules/create?editId=${inspectingRule.id}`)"
        >
          Edit Rule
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
}

.cell-primary {
  font-weight: 500;
  color: var(--alias-color-text-secondary);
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

.drawer-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.kv-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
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
  .kv-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
