<script setup lang="ts">
import { ref, computed } from 'vue';
import {
  RefreshCw,
  MoreVertical,
  Eye,
  AlertCircle,
  ShieldOff,
  FileCheck2
} from 'lucide-vue-next';
import {
  AppBreadcrumb,
  AppDataTable,
  BaseAlert,
  BaseBadge,
  BaseButton,
  BaseDrawer,
  BaseDropdownMenu,
  BaseModal,
  FormEntitySelect,
  FormSelect,
  FormTextarea,
  MetricCard,
  QuickCreateModal
} from '../../../components/common';
import type { BreadcrumbItem } from '../../../components/common/navigation/AppBreadcrumb.vue';
import type { ColumnDef, SortOption } from '../../../components/common/tables/BaseTable.vue';
import type { DropdownMenuItem } from '../../../components/common/overlays/BaseDropdownMenu.vue';
import { useToast } from '../../../composables/useToast';
import { formatDisplayDate } from '../../../utils/dateFormat';
import {
  readinessItemsStore,
  frameworksStore,
  pmsEntityOptions,
  readinessCheckOptions,
  getFrameworkById,
  getEntityLabel,
  getEmployeeLabel,
  getOptionLabel,
  runReadinessCheckEvaluation,
  type PerformanceReadinessItemRecord
} from './pmsFrameworkData';
import { useRecordStatusActions } from './statusActions';

const { toast } = useToast();
const { openStatusModal } = useRecordStatusActions();

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Readiness Checklist' }];

const searchQuery = ref('');
const filterEntity = ref('');
const filterFramework = ref('');
const filterBlocking = ref<'' | 'blocking' | 'warning'>('');
const filterOutcome = ref<'' | 'satisfied' | 'waived' | 'unsatisfied'>('');
const currentSort = ref('order');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);

// ─── Overlays ───
const inspectingItem = ref<PerformanceReadinessItemRecord | null>(null);
const findingItem = ref<PerformanceReadinessItemRecord | null>(null);
const waiverDetailItem = ref<PerformanceReadinessItemRecord | null>(null);

// ─── Waive Check Modal ───
const showWaiveModal = ref(false);
const waivingItemId = ref<number | null>(null);
const waiverReason = ref('');
const waiverError = ref('');

const getRowMenuItems = (row: PerformanceReadinessItemRecord): DropdownMenuItem[] => {
  const items: DropdownMenuItem[] = [
    { key: 'view', label: 'View Details', icon: Eye, onClick: () => (inspectingItem.value = row) }
  ];

  if (!row.is_satisfied && row.detail) {
    items.push({
      key: 'finding',
      label: 'View Finding',
      icon: AlertCircle,
      onClick: () => (findingItem.value = row)
    });
  }

  if (row.is_blocking && !row.is_satisfied && !row.waived_at) {
    items.push({
      key: 'waive',
      label: 'Waive Check',
      icon: ShieldOff,
      tone: 'warning',
      onClick: () => openWaiveModal(row)
    });
  }

  if (row.waived_at) {
    items.push({
      key: 'waiver_details',
      label: 'View Waiver Details',
      icon: FileCheck2,
      onClick: () => (waiverDetailItem.value = row)
    });
  }

  return items;
};

const frameworkOptions = computed(() =>
  frameworksStore.map((f) => ({ value: String(f.id), label: `${f.name} (${f.code} v${f.version})` }))
);

const tableColumns = ref<ColumnDef[]>([
  { key: 'check', label: 'Prerequisite Check', visible: true, sortable: true, hideable: false },
  { key: 'entity_id', label: 'Entity', visible: true, sortable: true },
  { key: 'framework', label: 'Framework', visible: true, sortable: true },
  { key: 'is_blocking', label: 'Severity', visible: true, sortable: true },
  { key: 'outcome', label: 'Outcome', visible: true, sortable: true },
  { key: 'detail', label: 'Finding / Waiver', visible: true, sortable: false },
  { key: 'last_checked_at', label: 'Last Checked', visible: true, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'order', label: 'Display Order' },
  { key: 'check', label: 'Check Name' },
  { key: 'is_blocking', label: 'Severity' },
  { key: 'last_checked_at', label: 'Last Checked' }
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
  if (filterEntity.value) c++;
  if (filterFramework.value) c++;
  if (filterBlocking.value) c++;
  if (filterOutcome.value) c++;
  return c;
});

const resetFilters = () => {
  filterEntity.value = '';
  filterFramework.value = '';
  filterBlocking.value = '';
  filterOutcome.value = '';
  currentPage.value = 1;
};

const kpiMetrics = computed(() => {
  const total = readinessItemsStore.length;
  const satisfied = readinessItemsStore.filter((i) => i.is_satisfied).length;
  const blockingOpen = readinessItemsStore.filter(
    (i) => i.is_blocking && !i.is_satisfied && !i.waived_at
  ).length;
  const waived = readinessItemsStore.filter((i) => Boolean(i.waived_at) && !i.is_satisfied).length;
  return { total, satisfied, blockingOpen, waived };
});

const filteredRows = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return readinessItemsStore.filter((row) => {
    if (q) {
      const checkName = getOptionLabel(readinessCheckOptions, row.check_lookup_value_id);
      const hay = `${checkName} ${row.detail || ''} ${row.waiver_reason || ''} ${getEntityLabel(row.entity_id)}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (filterEntity.value && row.entity_id !== filterEntity.value) return false;
    if (filterFramework.value === 'entity_wide' && row.performance_framework_id !== null) return false;
    if (
      filterFramework.value &&
      filterFramework.value !== 'entity_wide' &&
      String(row.performance_framework_id) !== filterFramework.value
    ) {
      return false;
    }
    if (filterBlocking.value === 'blocking' && !row.is_blocking) return false;
    if (filterBlocking.value === 'warning' && row.is_blocking) return false;
    if (filterOutcome.value === 'satisfied' && !row.is_satisfied) return false;
    if (filterOutcome.value === 'waived' && (!row.waived_at || row.is_satisfied)) return false;
    if (filterOutcome.value === 'unsatisfied' && (row.is_satisfied || row.waived_at)) return false;
    return true;
  });
});

const sortedRows = computed(() => {
  const list = [...filteredRows.value];
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  list.sort((a, b) => {
    let av: string | number = a.order;
    let bv: string | number = b.order;
    if (currentSort.value === 'check') {
      av = getOptionLabel(readinessCheckOptions, a.check_lookup_value_id);
      bv = getOptionLabel(readinessCheckOptions, b.check_lookup_value_id);
    } else if (currentSort.value === 'is_blocking') {
      av = a.is_blocking ? 0 : 1;
      bv = b.is_blocking ? 0 : 1;
    } else if (currentSort.value === 'last_checked_at') {
      av = a.last_checked_at || '';
      bv = b.last_checked_at || '';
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

// ─── Schema-Backed Actions ───
const handleRunAllChecks = () => {
  const count = runReadinessCheckEvaluation(filterEntity.value || undefined);
  toast.success('Checks Completed', `${count} readiness check(s) re-evaluated against live setup.`);
};

// Satisfied is set by the check service; only an open blocking item can be waived.
const canWaive = (row: PerformanceReadinessItemRecord) =>
  row.is_blocking && !row.is_satisfied && !row.waived_at;

const openOutcomePicker = (row: PerformanceReadinessItemRecord) =>
  openStatusModal({
    entityType: 'Readiness Check',
    entityName: getOptionLabel(readinessCheckOptions, row.check_lookup_value_id),
    current: 'unsatisfied',
    currentLabel: 'Unsatisfied',
    currentColor: 'error',
    options: [
      { value: 'waived', label: 'Waived', color: 'purple', requiresReason: true, reasonLabel: 'Waiver Reason' }
    ],
    onApply: (_next, reason) => {
      row.waived_at = new Date().toISOString();
      row.waived_by_employee_id = '201';
      row.waiver_reason = reason;
    }
  });

const openWaiveModal = (row: PerformanceReadinessItemRecord) => {
  waivingItemId.value = row.id;
  waiverReason.value = '';
  waiverError.value = '';
  showWaiveModal.value = true;
};

const handleSaveWaiver = () => {
  if (!waiverReason.value.trim()) {
    waiverError.value = 'Waiver reason is required when waiving a blocking readiness check.';
    return;
  }
  const item = readinessItemsStore.find((i) => i.id === waivingItemId.value);
  if (item) {
    item.waived_at = new Date().toISOString();
    item.waived_by_employee_id = '201';
    item.waiver_reason = waiverReason.value.trim();
    toast.success(
      'Check Waived',
      `${getOptionLabel(readinessCheckOptions, item.check_lookup_value_id)} waived.`
    );
  }
  showWaiveModal.value = false;
};

const getFrameworkLabel = (id: number | null) => {
  if (!id) return 'Entity-Wide';
  const fw = getFrameworkById(id);
  return fw ? `${fw.code} v${fw.version}` : `Framework #${id}`;
};
</script>

<template>
  <div class="list-page">
    <div class="top-bar">
      <AppBreadcrumb :items="breadcrumbItems" />
    </div>

    <div class="metrics-grid">
      <MetricCard label="Total Checks" :value="kpiMetrics.total" subtext="Generated from READINESS_CHECK" />
      <MetricCard label="Satisfied" :value="kpiMetrics.satisfied" subtext="Verified by service" />
      <MetricCard label="Blocking Open" :value="kpiMetrics.blockingOpen" subtext="Blocks go-live & publish" />
      <MetricCard label="Waived" :value="kpiMetrics.waived" subtext="Waived with reason" />
    </div>

    <AppDataTable
      title="Readiness Checklist"
      subtitle="Onboarding prerequisites generated from READINESS_CHECK that an institution must satisfy or waive before transacting."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search check..."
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
        <BaseButton variant="primary" size="sm" @click="handleRunAllChecks">
          <RefreshCw :size="15" />
          <span>Run Checks</span>
        </BaseButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormEntitySelect
            v-model="filterEntity"
            label="Entity"
            :options="pmsEntityOptions"
            ignore-permission-lock
            clearable
            size="sm"
          />
          <FormSelect
            v-model="filterFramework"
            label="Framework"
            placeholder="Select Framework"
            :options="[
              { value: '', label: 'All Scopes' },
              { value: 'entity_wide', label: 'Entity-Wide' },
              ...frameworkOptions
            ]"
            clearable
            size="sm"
          />
          <FormSelect
            v-model="filterBlocking"
            label="Severity"
            placeholder="Select Severity"
            :options="[
              { value: '', label: 'All Severities' },
              { value: 'blocking', label: 'Blocking' },
              { value: 'warning', label: 'Warning' }
            ]"
            clearable
            size="sm"
          />
          <FormSelect
            v-model="filterOutcome"
            label="Outcome"
            placeholder="Select Outcome"
            :options="[
              { value: '', label: 'All Outcomes' },
              { value: 'satisfied', label: 'Satisfied' },
              { value: 'waived', label: 'Waived' },
              { value: 'unsatisfied', label: 'Unsatisfied' }
            ]"
            clearable
            size="sm"
          />
        </div>
      </template>

      <template v-if="kpiMetrics.blockingOpen > 0" #alert>
        <BaseAlert
          status="warning"
          type="subtle"
          title="Go-Live Gate Blocked"
          :description="`${kpiMetrics.blockingOpen} blocking prerequisite${kpiMetrics.blockingOpen === 1 ? '' : 's'} remain unsatisfied and unwaived. An entity may not leave setup until all blocking items are satisfied or waived with a recorded reason.`"
        />
      </template>

      <table class="erp-table">
        <thead>
          <tr>
            <th v-if="isColumnVisible('check')" class="th-lead">Prerequisite Check</th>
            <th v-if="isColumnVisible('entity_id')">Entity</th>
            <th v-if="isColumnVisible('framework')">Framework</th>
            <th v-if="isColumnVisible('is_blocking')">Severity</th>
            <th v-if="isColumnVisible('outcome')">Outcome</th>
            <th v-if="isColumnVisible('detail')">Finding / Waiver</th>
            <th v-if="isColumnVisible('last_checked_at')">Last Checked</th>
            <th class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="paginatedRows.length === 0">
            <td :colspan="tableColumns.filter((c) => c.visible !== false).length" class="empty-cell">
              No readiness items match the current filters.
            </td>
          </tr>
          <tr
            v-for="row in paginatedRows"
            :key="row.id"
            class="clickable-row"
            @click="inspectingItem = row"
          >
            <td v-if="isColumnVisible('check')" class="td-lead">
              <div class="cell-identity">
                <button
                  type="button"
                  class="cell-name-link"
                  @click.stop="inspectingItem = row"
                >
                  {{ getOptionLabel(readinessCheckOptions, row.check_lookup_value_id) }}
                </button>
                <span class="cell-sub tabular-nums">{{ row.check_lookup_value_id }}</span>
              </div>
            </td>
            <td v-if="isColumnVisible('entity_id')">{{ getEntityLabel(row.entity_id) }}</td>
            <td v-if="isColumnVisible('framework')">{{ getFrameworkLabel(row.performance_framework_id) }}</td>
            <td v-if="isColumnVisible('is_blocking')">
              <BaseBadge :color="row.is_blocking ? 'error' : 'warning'">
                {{ row.is_blocking ? 'Blocking' : 'Warning' }}
              </BaseBadge>
            </td>
            <td v-if="isColumnVisible('outcome')">
              <BaseBadge
                :clickable="canWaive(row)"
                :color="row.is_satisfied ? 'success' : row.waived_at ? 'purple' : 'error'"
                @click="canWaive(row) && openOutcomePicker(row)"
              >
                {{ row.is_satisfied ? 'Satisfied' : row.waived_at ? 'Waived' : 'Unsatisfied' }}
              </BaseBadge>
            </td>
            <td v-if="isColumnVisible('detail')">
              {{ row.waiver_reason || row.detail || 'All checks passed' }}
            </td>
            <td v-if="isColumnVisible('last_checked_at')" class="tabular-nums">
              {{ row.last_checked_at ? formatDisplayDate(row.last_checked_at) : 'Never' }}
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

    <!-- Waive Blocking Check Modal -->
    <QuickCreateModal
      :show="showWaiveModal"
      title="Waive Blocking Check"
      saveLabel="Waive Check"
      :showExpand="false"
      @close="showWaiveModal = false"
      @save="handleSaveWaiver"
    >
      <FormTextarea
        v-model="waiverReason"
        label="Waiver Reason"
        required
        :rows="4"
        :error="waiverError"
      />
    </QuickCreateModal>

    <!-- View Finding Modal -->
    <BaseModal
      :show="Boolean(findingItem)"
      :title="findingItem ? `Finding: ${getOptionLabel(readinessCheckOptions, findingItem.check_lookup_value_id)}` : 'Finding'"
      :subtitle="findingItem ? `${getEntityLabel(findingItem.entity_id)} · ${getFrameworkLabel(findingItem.performance_framework_id)}` : ''"
      size="md"
      @close="findingItem = null"
    >
      <div v-if="findingItem" class="modal-stack">
        <BaseAlert
          :status="findingItem.is_blocking ? 'error' : 'warning'"
          type="subtle"
          :title="findingItem.is_blocking ? 'Blocking Finding' : 'Non-Blocking Warning'"
          :description="findingItem.detail || 'Prerequisite is currently unsatisfied.'"
        />
        <div class="kv-grid-2">
          <div class="kv-item">
            <span class="kv-label">Check Code</span>
            <span class="kv-value tabular-nums">{{ findingItem.check_lookup_value_id }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Last Checked</span>
            <span class="kv-value tabular-nums">
              {{ findingItem.last_checked_at ? formatDisplayDate(findingItem.last_checked_at) : 'Never' }}
            </span>
          </div>
        </div>
      </div>
      <template v-if="findingItem && findingItem.is_blocking && !findingItem.waived_at" #footer>
        <BaseButton
          variant="primary"
          size="sm"
          @click="
            const target = findingItem;
            findingItem = null;
            if (target) openWaiveModal(target);
          "
        >
          Waive Check
        </BaseButton>
      </template>
    </BaseModal>

    <!-- View Waiver Details Modal -->
    <BaseModal
      :show="Boolean(waiverDetailItem)"
      :title="waiverDetailItem ? `Waiver Details: ${getOptionLabel(readinessCheckOptions, waiverDetailItem.check_lookup_value_id)}` : 'Waiver Details'"
      :subtitle="waiverDetailItem ? `${getEntityLabel(waiverDetailItem.entity_id)} · ${getFrameworkLabel(waiverDetailItem.performance_framework_id)}` : ''"
      size="md"
      @close="waiverDetailItem = null"
    >
      <div v-if="waiverDetailItem" class="modal-stack">
        <div class="kv-grid-2">
          <div class="kv-item">
            <span class="kv-label">Waived By</span>
            <span class="kv-value">{{ getEmployeeLabel(waiverDetailItem.waived_by_employee_id) }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Waived At</span>
            <span class="kv-value tabular-nums">
              {{ waiverDetailItem.waived_at ? formatDisplayDate(waiverDetailItem.waived_at) : '—' }}
            </span>
          </div>
        </div>
        <div class="drawer-section">
          <span class="kv-label">Waiver Reason</span>
          <p class="drawer-text">{{ waiverDetailItem.waiver_reason || '—' }}</p>
        </div>
      </div>
    </BaseModal>

    <!-- Right Inspection Drawer (View Details) -->
    <BaseDrawer
      :show="Boolean(inspectingItem)"
      position="right"
      width="640px"
      :title="inspectingItem ? getOptionLabel(readinessCheckOptions, inspectingItem.check_lookup_value_id) : ''"
      :subtitle="inspectingItem?.check_lookup_value_id || ''"
      @close="inspectingItem = null"
    >
      <template v-if="inspectingItem" #badge>
        <BaseBadge
          :color="inspectingItem.is_satisfied ? 'success' : inspectingItem.waived_at ? 'purple' : 'error'"
        >
          {{ inspectingItem.is_satisfied ? 'Satisfied' : inspectingItem.waived_at ? 'Waived' : 'Unsatisfied' }}
        </BaseBadge>
      </template>

      <div v-if="inspectingItem" class="drawer-stack">
        <div class="kv-grid-2">
          <div class="kv-item">
            <span class="kv-label">Entity</span>
            <span class="kv-value">{{ getEntityLabel(inspectingItem.entity_id) }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Framework Scope</span>
            <span class="kv-value">{{ getFrameworkLabel(inspectingItem.performance_framework_id) }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Severity</span>
            <span class="kv-value">{{ inspectingItem.is_blocking ? 'Blocking' : 'Warning' }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Display Order</span>
            <span class="kv-value tabular-nums">{{ inspectingItem.order }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Last Checked</span>
            <span class="kv-value tabular-nums">
              {{ inspectingItem.last_checked_at ? formatDisplayDate(inspectingItem.last_checked_at) : 'Never' }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Resolved At</span>
            <span class="kv-value tabular-nums">
              {{ inspectingItem.resolved_at ? formatDisplayDate(inspectingItem.resolved_at) : '—' }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Resolved By</span>
            <span class="kv-value">{{ getEmployeeLabel(inspectingItem.resolved_by_employee_id) }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Waived At</span>
            <span class="kv-value tabular-nums">
              {{ inspectingItem.waived_at ? formatDisplayDate(inspectingItem.waived_at) : '—' }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Waived By</span>
            <span class="kv-value">{{ getEmployeeLabel(inspectingItem.waived_by_employee_id) }}</span>
          </div>
        </div>

        <div v-if="inspectingItem.detail" class="drawer-section">
          <span class="kv-label">Diagnostic Finding</span>
          <p class="drawer-text">{{ inspectingItem.detail }}</p>
        </div>

        <div v-if="inspectingItem.waiver_reason" class="drawer-section">
          <span class="kv-label">Waiver Reason</span>
          <p class="drawer-text">{{ inspectingItem.waiver_reason }}</p>
        </div>
      </div>

      <template
        v-if="inspectingItem && inspectingItem.is_blocking && !inspectingItem.is_satisfied && !inspectingItem.waived_at"
        #footer
      >
        <BaseButton
          variant="primary"
          size="sm"
          @click="
            const target = inspectingItem;
            inspectingItem = null;
            if (target) openWaiveModal(target);
          "
        >
          Waive Check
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

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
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

.drawer-stack,
.modal-stack {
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

@media (max-width: 1024px) {
  .metrics-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .metrics-grid,
  .kv-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
