<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  ShieldOff,
  MoreVertical,
  Eye,
  RefreshCw,
  Check,
  X,
  ArrowUp,
  ArrowDown
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../../components/common/ui/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../../components/common/tables/AppDataTable.vue';
import BaseAlert from '../../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../../components/common/ui/BaseBadge.vue';
import BaseDrawer from '../../../components/common/overlays/BaseDrawer.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../../components/common/overlays/BaseDropdownMenu.vue';
import FormCheckbox from '../../../components/common/forms/FormCheckbox.vue';
import FormEntitySelect from '../../../components/common/forms/FormEntitySelect.vue';
import FormSelect from '../../../components/common/forms/FormSelect.vue';
import MetricCard from '../../../components/common/ui/MetricCard.vue';
import { useToast } from '../../../composables/useToast';
import { useStatusTransitionModal } from '../../../composables/useStatusTransitionModal';
import { formatDisplayDate } from '../../../utils/dateFormat';
import {
  getD1EmployeeName,
  getD1EntityName,
  getD1EntityOptions,
  humanizeCode,
  stateFilterOptions
} from './d1Shared';
import {
  frameworksStore,
  readinessItemsStore,
  readinessStateOptions,
  getFrameworkName,
  getReadinessCheckLabel,
  getReadinessColor,
  getReadinessStatus,
  type PerformanceReadinessItemRecord
} from './frameworksData';

const { toast } = useToast();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Readiness' }];

const searchQuery = ref('');
const filterEntity = ref('');
const filterFramework = ref('');
const filterStatus = ref('');
const filterSeverity = ref('');
const filterState = ref('');
const sortKey = ref('order');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);

watch([searchQuery, filterEntity, filterFramework, filterStatus, filterSeverity, filterState], () => {
  currentPage.value = 1;
});

const columns = ref<ColumnDef[]>([
  { key: 'check', label: 'Prerequisite', visible: true, sortable: true, hideable: false },
  { key: 'entity', label: 'Entity', visible: true, sortable: false },
  { key: 'framework', label: 'Framework', visible: true, sortable: false },
  { key: 'blocking', label: 'Blocking', visible: true, sortable: true },
  { key: 'checked', label: 'Last Checked', visible: true, sortable: true },
  { key: 'status', label: 'Status', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: false, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'order', label: 'Display Order' },
  { key: 'check', label: 'Prerequisite' },
  { key: 'blocking', label: 'Severity' },
  { key: 'checked', label: 'Last Checked' },
  { key: 'status', label: 'Status' }
];

const severityOptions = [
  { value: 'blocking', label: 'Blocking' },
  { value: 'warning', label: 'Warning' }
];

const frameworkOptions = computed(() =>
  frameworksStore.value.map((f) => ({ value: String(f.id), label: `${f.name} (v${f.version})` }))
);

const isColVisible = (key: string) => columns.value.find((c) => c.key === key)?.visible ?? true;
const visibleColCount = computed(() => columns.value.filter((c) => c.visible).length);

const activeFilterCount = computed(() =>
  [filterEntity.value, filterFramework.value, filterStatus.value, filterSeverity.value, filterState.value].filter(Boolean).length
);

const totalCount = computed(() => readinessItemsStore.value.length);
const satisfiedCount = computed(() => readinessItemsStore.value.filter((i) => i.is_satisfied).length);
const waivedCount = computed(() => readinessItemsStore.value.filter((i) => !i.is_satisfied && Boolean(i.waived_at)).length);
const blockingOpenCount = computed(
  () => readinessItemsStore.value.filter((i) => i.is_blocking && !i.is_satisfied && !i.waived_at).length
);

const filteredRows = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return readinessItemsStore.value
    .filter((r) => {
      const st = getReadinessStatus(r);
      if (filterEntity.value && String(r.entity_id) !== filterEntity.value) return false;
      if (filterFramework.value && String(r.performance_framework_id ?? '') !== filterFramework.value) return false;
      if (filterStatus.value && st !== filterStatus.value) return false;
      if (filterSeverity.value === 'blocking' && !r.is_blocking) return false;
      if (filterSeverity.value === 'warning' && r.is_blocking) return false;
      if (filterState.value && r.state !== filterState.value) return false;
      if (
        q &&
        !`${getReadinessCheckLabel(r.check_key)} ${r.detail} ${getD1EntityName(r.entity_id)}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortKey.value === 'check') {
        return getReadinessCheckLabel(a.check_key).localeCompare(getReadinessCheckLabel(b.check_key)) * dir;
      }
      if (sortKey.value === 'blocking') return (Number(b.is_blocking) - Number(a.is_blocking)) * dir;
      if (sortKey.value === 'checked') return (a.last_checked_at || '').localeCompare(b.last_checked_at || '') * dir;
      if (sortKey.value === 'status') return getReadinessStatus(a).localeCompare(getReadinessStatus(b)) * dir;
      if (sortKey.value === 'state') return a.state.localeCompare(b.state) * dir;
      return (a.order - b.order) * dir;
    });
});

const pagedRows = computed(() =>
  filteredRows.value.slice((currentPage.value - 1) * perPage.value, currentPage.value * perPage.value)
);

function handleSort(key: string) {
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortKey.value = key;
    sortOrder.value = 'asc';
  }
}

function handleToggleColumn(key: string) {
  const col = columns.value.find((c) => c.key === key);
  if (col && col.hideable !== false) col.visible = !col.visible;
}

function resetFilters() {
  searchQuery.value = '';
  filterEntity.value = '';
  filterFramework.value = '';
  filterStatus.value = '';
  filterSeverity.value = '';
  filterState.value = '';
}

function runAllChecks() {
  const today = new Date().toISOString().slice(0, 10);
  readinessItemsStore.value.forEach((item) => {
    item.last_checked_at = today;
  });
  toast.success(`Re-evaluated ${readinessItemsStore.value.length} readiness check(s).`);
}

function recheckItem(row: PerformanceReadinessItemRecord) {
  row.last_checked_at = new Date().toISOString().slice(0, 10);
  toast.success(`Re-checked "${getReadinessCheckLabel(row.check_key)}".`);
}

function clearWaiver(row: PerformanceReadinessItemRecord) {
  row.waived_at = null;
  row.waived_by_employee_id = null;
  row.waiver_reason = '';
  toast.success(`Cleared waiver for "${getReadinessCheckLabel(row.check_key)}".`);
}

function handleStatusAction(row: PerformanceReadinessItemRecord) {
  const st = getReadinessStatus(row);
  if (row.is_satisfied) {
    toast.info('Satisfied checks are controlled automatically by the service.');
    return;
  }
  openStatusModal({
    entityType: 'Readiness Check',
    entityName: getReadinessCheckLabel(row.check_key),
    current: st,
    currentLabel: humanizeCode(st),
    currentColor: getReadinessColor(st),
    options: [
      { value: st, label: humanizeCode(st), color: getReadinessColor(st) },
      ...(row.waived_at
        ? [
            {
              value: row.is_blocking ? 'blocking' : 'warning',
              label: 'Clear Waiver',
              color: row.is_blocking ? ('error' as const) : ('warning' as const),
              description: 'Re-open this prerequisite as unsatisfied'
            }
          ]
        : [
            {
              value: 'waived',
              label: 'Waive',
              color: 'indigo' as const,
              description: 'Temporarily permit go-live with an audited reason',
              requiresReason: true,
              reasonLabel: 'Waiver Reason'
            }
          ])
    ],
    onApply: (nextStatus, reason) => {
      if (nextStatus === 'waived') {
        row.waived_at = new Date().toISOString().slice(0, 10);
        row.waived_by_employee_id = 201;
        row.waiver_reason = reason || '';
        toast.success(`Waived "${getReadinessCheckLabel(row.check_key)}".`);
      } else {
        clearWaiver(row);
      }
    }
  });
}

function handleStateToggle(row: PerformanceReadinessItemRecord) {
  openStateModal({
    entityType: 'Readiness Check',
    entityName: getReadinessCheckLabel(row.check_key),
    current: row.state,
    onApply: (nextState) => {
      row.state = nextState;
      toast.success(`"${getReadinessCheckLabel(row.check_key)}" is now ${nextState === 'active' ? 'Active' : 'Inactive'}.`);
    }
  });
}

const drawerItem = ref<PerformanceReadinessItemRecord | null>(null);
const isDrawerOpen = computed({
  get: () => drawerItem.value !== null,
  set: (v: boolean) => { if (!v) drawerItem.value = null; }
});

function getActions(row: PerformanceReadinessItemRecord): DropdownMenuItem[] {
  const items: DropdownMenuItem[] = [
    { key: 'view', label: 'View', icon: Eye, onClick: () => { drawerItem.value = row; } },
    { key: 'recheck', label: 'Re-Check', icon: RefreshCw, onClick: () => recheckItem(row) }
  ];
  if (!row.is_satisfied) {
    items.push({ key: 'div-act', divider: true });
    if (row.waived_at) {
      items.push({ key: 'clear-waiver', label: 'Clear Waiver', icon: X, onClick: () => clearWaiver(row) });
    } else {
      items.push({ key: 'waive', label: 'Waive', icon: Check, onClick: () => handleStatusAction(row) });
    }
  }
  return items;
}
</script>

<template>
  <div class="d1-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <div class="d1-metrics-grid">
      <MetricCard label="Total Checks" :value="totalCount" subtext="Generated prerequisites" :icon="ShieldCheck" iconTone="brand" :trailing-icon="true" :show-menu="false" />
      <MetricCard label="Satisfied" :value="satisfiedCount" subtext="Verified by service" :icon="CheckCircle2" iconTone="success" :trailing-icon="true" :show-menu="false" />
      <MetricCard label="Waived" :value="waivedCount" subtext="Audited exceptions" :icon="ShieldOff" iconTone="indigo" :trailing-icon="true" :show-menu="false" />
      <MetricCard label="Blocking Open" :value="blockingOpenCount" subtext="Must clear before go-live" :icon="AlertTriangle" iconTone="error" :trailing-icon="true" :show-menu="false" />
    </div>

    <BaseAlert
      v-if="blockingOpenCount > 0"
      type="subtle"
      status="error"
      title="Blocking prerequisites open"
      :description="`${blockingOpenCount} blocking item(s) remain unsatisfied and unwaived. An entity cannot leave setup until they are resolved or waived.`"
    >
      <template #title-badge>
        <BaseBadge color="error" size="sm">{{ blockingOpenCount }} Blocking</BaseBadge>
      </template>
    </BaseAlert>

    <AppDataTable
      title="Readiness Checklist"
      subtitle="System-generated setup prerequisites verified automatically or waived with an audited reason."
      searchPlaceholder="Search check..."
      :searchQuery="searchQuery"
      @update:searchQuery="searchQuery = $event"
      :showFilter="true"
      :filterCount="activeFilterCount"
      :showSort="true"
      :sortOptions="sortOptions"
      v-model:currentSort="sortKey"
      v-model:sortOrder="sortOrder"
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
        <AppButton variant="primary" size="md" @click="runAllChecks">
          <template #icon-left><RefreshCw :size="15" /></template>
          Run Checks
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="d1-filter-grid">
          <FormEntitySelect v-model="filterEntity" label="Entity" placeholder="Select Entity" :options="getD1EntityOptions()" :ignore-permission-lock="true" :teleport="true" clearable />
          <FormSelect v-model="filterFramework" label="Framework" placeholder="Select Framework" :options="frameworkOptions" :teleport="true" clearable />
          <FormSelect v-model="filterStatus" label="Status" placeholder="Select Status" :options="readinessStateOptions" :teleport="true" clearable />
          <FormSelect v-model="filterSeverity" label="Severity" placeholder="Select Severity" :options="severityOptions" :teleport="true" clearable />
          <FormSelect v-model="filterState" label="State" placeholder="Select State" :options="stateFilterOptions" :teleport="true" clearable />
        </div>
      </template>

      <div class="d1-table-wrap">
        <table class="d1-table">
          <thead>
            <tr>
              <th class="d1-th-lead d1-th-sortable" @click="handleSort('check')">
                <span class="d1-th-inner">
                  Prerequisite
                  <ArrowUp v-if="sortKey === 'check' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'check' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('entity')">Entity</th>
              <th v-if="isColVisible('framework')">Framework</th>
              <th v-if="isColVisible('blocking')" class="d1-th-sortable" @click="handleSort('blocking')">
                <span class="d1-th-inner">
                  Blocking
                  <ArrowUp v-if="sortKey === 'blocking' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'blocking' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('checked')" class="d1-th-sortable" @click="handleSort('checked')">
                <span class="d1-th-inner">
                  Last Checked
                  <ArrowUp v-if="sortKey === 'checked' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'checked' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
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
              <td :colspan="visibleColCount" class="d1-empty-row">No readiness checks match the current filters.</td>
            </tr>
            <tr v-for="row in pagedRows" :key="row.id" class="d1-row-clickable" @click="drawerItem = row">
              <td class="d1-td-lead">
                <div class="d1-cell-stack">
                  <span class="d1-cell-primary d1-cell-primary--link">{{ getReadinessCheckLabel(row.check_key) }}</span>
                  <span v-if="row.detail" class="d1-cell-sub">{{ row.detail }}</span>
                </div>
              </td>
              <td v-if="isColVisible('entity')">{{ getD1EntityName(row.entity_id) }}</td>
              <td v-if="isColVisible('framework')">{{ row.performance_framework_id ? getFrameworkName(row.performance_framework_id) : 'Entity-wide' }}</td>
              <td v-if="isColVisible('blocking')">
                <div class="d1-lead-wrap" style="gap: 8px">
                  <FormCheckbox :modelValue="row.is_blocking" size="sm" disabled :aria-label="`Blocking for ${row.check_key}`" />
                  <span>{{ row.is_blocking ? 'Yes' : 'No' }}</span>
                </div>
              </td>
              <td v-if="isColVisible('checked')" class="d1-tabular">{{ row.last_checked_at ? formatDisplayDate(row.last_checked_at) : '—' }}</td>
              <td v-if="isColVisible('status')" @click.stop>
                <BaseBadge
                  :clickable="!row.is_satisfied"
                  :color="getReadinessColor(getReadinessStatus(row))"
                  size="sm"
                  :dot="true"
                  :title="row.is_satisfied ? 'Verified automatically by service' : 'Click to waive or clear waiver'"
                  @click="handleStatusAction(row)"
                >
                  {{ humanizeCode(getReadinessStatus(row)) }}
                </BaseBadge>
              </td>
              <td v-if="isColVisible('state')" @click.stop>
                <BaseBadge clickable :color="row.state === 'active' ? 'success' : 'gray'" size="sm" @click="handleStateToggle(row)">
                  {{ row.state === 'active' ? 'Active' : 'Inactive' }}
                </BaseBadge>
              </td>
              <td class="d1-td-actions" @click.stop>
                <BaseDropdownMenu :items="getActions(row)" align="right">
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

    <BaseDrawer
      v-model:show="isDrawerOpen"
      position="right"
      width="640px"
      :title="drawerItem ? getReadinessCheckLabel(drawerItem.check_key) : ''"
    >
      <div v-if="drawerItem" class="d1-drawer-stack">
        <div class="d1-kv-grid">
          <div class="d1-kv-item"><span class="d1-kv-label">Entity</span><span class="d1-kv-value">{{ getD1EntityName(drawerItem.entity_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Framework</span><span class="d1-kv-value">{{ drawerItem.performance_framework_id ? getFrameworkName(drawerItem.performance_framework_id) : 'Entity-wide' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Status</span><BaseBadge :color="getReadinessColor(getReadinessStatus(drawerItem))" size="sm" :dot="true">{{ humanizeCode(getReadinessStatus(drawerItem)) }}</BaseBadge></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Blocking</span><span class="d1-kv-value">{{ drawerItem.is_blocking ? 'Yes' : 'No' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Satisfied</span><span class="d1-kv-value">{{ drawerItem.is_satisfied ? 'Yes' : 'No' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Display Order</span><span class="d1-kv-value d1-tabular">{{ drawerItem.order }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Last Checked</span><span class="d1-kv-value d1-tabular">{{ drawerItem.last_checked_at ? formatDisplayDate(drawerItem.last_checked_at) : '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Resolved By</span><span class="d1-kv-value">{{ getD1EmployeeName(drawerItem.resolved_by_employee_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Resolved At</span><span class="d1-kv-value d1-tabular">{{ drawerItem.resolved_at ? formatDisplayDate(drawerItem.resolved_at) : '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Waived By</span><span class="d1-kv-value">{{ getD1EmployeeName(drawerItem.waived_by_employee_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Waived At</span><span class="d1-kv-value d1-tabular">{{ drawerItem.waived_at ? formatDisplayDate(drawerItem.waived_at) : '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">State</span><BaseBadge :color="drawerItem.state === 'active' ? 'success' : 'gray'" size="sm">{{ drawerItem.state === 'active' ? 'Active' : 'Inactive' }}</BaseBadge></div>
        </div>

        <div v-if="drawerItem.detail" class="d1-subcard">
          <span class="d1-kv-label">Finding Detail</span>
          <p class="d1-hero-sub" style="margin: 0">{{ drawerItem.detail }}</p>
        </div>

        <div v-if="drawerItem.waiver_reason" class="d1-subcard">
          <span class="d1-kv-label">Waiver Reason</span>
          <p class="d1-hero-sub" style="margin: 0">{{ drawerItem.waiver_reason }}</p>
        </div>
      </div>

      <template #footer>
        <div v-if="drawerItem" class="d1-drawer-footer">
          <AppButton variant="secondary-gray" size="md" @click="recheckItem(drawerItem)">Re-Check</AppButton>
          <AppButton
            v-if="!drawerItem.is_satisfied && drawerItem.waived_at"
            variant="secondary-gray"
            size="md"
            @click="clearWaiver(drawerItem)"
          >
            Clear Waiver
          </AppButton>
          <AppButton
            v-else-if="!drawerItem.is_satisfied"
            variant="primary"
            size="md"
            @click="handleStatusAction(drawerItem)"
          >
            Waive
          </AppButton>
        </div>
      </template>
    </BaseDrawer>
  </div>
</template>

<style scoped src="./d1Styles.css"></style>
