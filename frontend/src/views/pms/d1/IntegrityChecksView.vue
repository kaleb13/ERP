<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import {
  Plus,
  RefreshCw,
  AlertCircle,
  ShieldAlert,
  Search,
  CheckCircle2,
  MoreVertical,
  Eye,
  RotateCcw,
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
import FormToggle from '../../../components/common/forms/FormToggle.vue';
import FormEntitySelect from '../../../components/common/forms/FormEntitySelect.vue';
import FormInput from '../../../components/common/forms/FormInput.vue';
import FormSelect from '../../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../../components/common/forms/FormTextarea.vue';
import MetricCard from '../../../components/common/ui/MetricCard.vue';
import QuickCreateModal from '../../../components/common/overlays/QuickCreateModal.vue';
import { useToast } from '../../../composables/useToast';
import { useStatusTransitionModal } from '../../../composables/useStatusTransitionModal';
import { formatDisplayDate, todayIso } from '../../../utils/dateFormat';
import { performancePeriodsStore } from '../performancePeriodData';
import {
  d1CommitteesCatalog,
  d1EmployeesCatalog,
  d1UnitsCatalog,
  getD1CommitteeName,
  getD1EmployeeName,
  getD1EntityName,
  getD1EntityOptions,
  getD1UnitName,
  humanizeCode,
  nextNumericId,
  stateFilterOptions
} from './d1Shared';
import {
  integrityChecksStore,
  integrityCheckTypeOptions,
  integritySeverityOptions,
  integrityStateOptions,
  INTEGRITY_STATE_TRANSITIONS,
  getIntegrityStateColor,
  getSeverityColor,
  type IntegrityCheckRecord,
  type IntegrityCheckType,
  type IntegritySeverity,
  type IntegrityState
} from './governanceData';

const { toast } = useToast();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Integrity Checks' }];

const searchQuery = ref('');
const filterEntity = ref('');
const filterPeriod = ref('');
const filterType = ref('');
const filterSeverity = ref('');
const filterStatus = ref('');
const filterDetection = ref('');
const filterState = ref('');
const sortKey = ref('detected');
const sortOrder = ref<'asc' | 'desc'>('desc');
const currentPage = ref(1);
const perPage = ref(10);

watch(
  [searchQuery, filterEntity, filterPeriod, filterType, filterSeverity, filterStatus, filterDetection, filterState],
  () => {
    currentPage.value = 1;
  }
);

const columns = ref<ColumnDef[]>([
  { key: 'finding', label: 'Finding', visible: true, sortable: true, hideable: false },
  { key: 'period', label: 'Period', visible: true, sortable: false },
  { key: 'subject', label: 'Subject', visible: true, sortable: false },
  { key: 'severity', label: 'Severity', visible: true, sortable: true },
  { key: 'auto', label: 'Automatic', visible: true, sortable: false },
  { key: 'detected', label: 'Detected', visible: true, sortable: true },
  { key: 'status', label: 'Status', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: false, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'detected', label: 'Detected Date' },
  { key: 'finding', label: 'Check Type' },
  { key: 'severity', label: 'Severity' },
  { key: 'status', label: 'Status' },
  { key: 'state', label: 'State' }
];

const periodOptions = computed(() =>
  performancePeriodsStore.value.map((p) => ({ value: String(p.id), label: `${p.name} (${p.code})` }))
);
const unitOptions = computed(() => d1UnitsCatalog.map((u) => ({ value: String(u.id), label: u.name })));
const employeeOptions = computed(() => d1EmployeesCatalog.map((e) => ({ value: String(e.id), label: e.name })));
const committeeOptions = computed(() => d1CommitteesCatalog.map((c) => ({ value: String(c.id), label: c.name })));
const detectionOptions = [
  { value: 'auto', label: 'Automatic Scan' },
  { value: 'manual', label: 'Manual Raise' }
];

const isColVisible = (key: string) => columns.value.find((c) => c.key === key)?.visible ?? true;
const visibleColCount = computed(() => columns.value.filter((c) => c.visible).length);

const activeFilterCount = computed(() =>
  [filterEntity.value, filterPeriod.value, filterType.value, filterSeverity.value, filterStatus.value, filterDetection.value, filterState.value].filter(Boolean).length
);

function getPeriodName(id: number): string {
  return performancePeriodsStore.value.find((p) => p.id === id)?.name || `Period #${id}`;
}

function getSubjectLabel(row: IntegrityCheckRecord): string {
  const parts: string[] = [];
  if (row.organization_unit_id) parts.push(getD1UnitName(row.organization_unit_id));
  if (row.employee_id) parts.push(getD1EmployeeName(row.employee_id));
  if (!parts.length && row.scorecard_code) parts.push(row.scorecard_code);
  return parts.join(' · ') || '—';
}

const totalCount = computed(() => integrityChecksStore.value.length);
const blockingHighCount = computed(
  () =>
    integrityChecksStore.value.filter(
      (r) => r.severity === 'high' && ['open', 'under_review', 'upheld'].includes(r.check_state)
    ).length
);
const underReviewCount = computed(() => integrityChecksStore.value.filter((r) => r.check_state === 'under_review').length);
const resolvedCount = computed(
  () => integrityChecksStore.value.filter((r) => r.check_state === 'corrected' || r.check_state === 'dismissed').length
);

const filteredRows = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  const sevRank: Record<IntegritySeverity, number> = { high: 3, medium: 2, low: 1 };
  return integrityChecksStore.value
    .filter((r) => {
      if (filterEntity.value && String(r.entity_id) !== filterEntity.value) return false;
      if (filterPeriod.value && String(r.performance_period_id) !== filterPeriod.value) return false;
      if (filterType.value && r.check_type !== filterType.value) return false;
      if (filterSeverity.value && r.severity !== filterSeverity.value) return false;
      if (filterStatus.value && r.check_state !== filterStatus.value) return false;
      if (filterDetection.value === 'auto' && !r.is_automatic) return false;
      if (filterDetection.value === 'manual' && r.is_automatic) return false;
      if (filterState.value && r.state !== filterState.value) return false;
      if (q && !`${r.code} ${humanizeCode(r.check_type)} ${r.finding} ${getSubjectLabel(r)}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortKey.value === 'finding') return a.check_type.localeCompare(b.check_type) * dir;
      if (sortKey.value === 'severity') return (sevRank[a.severity] - sevRank[b.severity]) * dir;
      if (sortKey.value === 'status') return a.check_state.localeCompare(b.check_state) * dir;
      if (sortKey.value === 'state') return a.state.localeCompare(b.state) * dir;
      return a.detected_at.localeCompare(b.detected_at) * dir;
    });
});

const pagedRows = computed(() =>
  filteredRows.value.slice((currentPage.value - 1) * perPage.value, currentPage.value * perPage.value)
);

function handleSort(key: string) {
  if (sortKey.value === key) sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  else {
    sortKey.value = key;
    sortOrder.value = key === 'detected' || key === 'severity' ? 'desc' : 'asc';
  }
}

function handleToggleColumn(key: string) {
  const col = columns.value.find((c) => c.key === key);
  if (col && col.hideable !== false) col.visible = !col.visible;
}

function resetFilters() {
  searchQuery.value = '';
  filterEntity.value = '';
  filterPeriod.value = '';
  filterType.value = '';
  filterSeverity.value = '';
  filterStatus.value = '';
  filterDetection.value = '';
  filterState.value = '';
}

function runConsistencyScan() {
  toast.success(`Consistency scan complete: ${integrityChecksStore.value.length} finding(s) tracked.`);
}

function handleStatusTransition(row: IntegrityCheckRecord) {
  const allowedNext = INTEGRITY_STATE_TRANSITIONS[row.check_state] || [];
  if (!allowedNext.length) {
    toast.info(`"${row.code}" is already resolved (${humanizeCode(row.check_state)}).`);
    return;
  }
  openStatusModal({
    entityType: 'Integrity Finding',
    entityName: humanizeCode(row.check_type),
    current: row.check_state,
    currentLabel: humanizeCode(row.check_state),
    currentColor: getIntegrityStateColor(row.check_state),
    options: [
      { value: row.check_state, label: humanizeCode(row.check_state), color: getIntegrityStateColor(row.check_state) },
      ...allowedNext.map((st) => ({
        value: st,
        label: humanizeCode(st),
        color: getIntegrityStateColor(st),
        requiresReason: st === 'dismissed' || st === 'corrected',
        reasonLabel: 'Resolution Note'
      }))
    ],
    onApply: (next, reason) => {
      const nextState = next as IntegrityState;
      const today = todayIso();
      row.check_state = nextState;
      if (reason) row.resolution = reason;
      if (nextState === 'dismissed' || nextState === 'corrected') {
        row.resolved_at = today;
        row.resolved_by_employee_id = 201;
      }
      toast.success(`Moved "${row.code}" to ${humanizeCode(nextState)}.`);
    }
  });
}

function handleStateToggle(row: IntegrityCheckRecord) {
  openStateModal({
    entityType: 'Integrity Finding',
    entityName: row.code,
    current: row.state,
    onApply: (next) => {
      row.state = next;
      toast.success(`"${row.code}" is now ${next === 'active' ? 'Active' : 'Inactive'}.`);
    }
  });
}

function returnEvaluation(row: IntegrityCheckRecord) {
  row.returned_evaluation_at = todayIso();
  if (row.check_state === 'open') row.check_state = 'under_review';
  toast.success(`Returned evaluation for correction (${row.code}).`);
}

// Drawer & QuickCreateModal
const drawerItem = ref<IntegrityCheckRecord | null>(null);
const isDrawerOpen = computed({
  get: () => drawerItem.value !== null,
  set: (v: boolean) => { if (!v) drawerItem.value = null; }
});

const showModal = ref(false);
const formErrors = reactive<Record<string, string>>({});
const form = reactive({
  entity_id: '',
  performance_period_id: '',
  check_type: '' as IntegrityCheckType | '',
  severity: '' as IntegritySeverity | '',
  organization_unit_id: '',
  employee_id: '',
  scorecard_code: '',
  raised_by_committee_id: '',
  finding: '',
  evidence: ''
});

function clearFormErrors() {
  Object.keys(formErrors).forEach((key) => delete formErrors[key]);
}

function openCreate() {
  clearFormErrors();
  Object.assign(form, {
    entity_id: '',
    performance_period_id: '',
    check_type: '',
    severity: '',
    organization_unit_id: '',
    employee_id: '',
    scorecard_code: '',
    raised_by_committee_id: '',
    finding: '',
    evidence: ''
  });
  showModal.value = true;
}

function saveModal() {
  clearFormErrors();
  if (!form.entity_id) formErrors.entity_id = 'Entity is required.';
  if (!form.performance_period_id) formErrors.performance_period_id = 'Period is required.';
  if (!form.check_type) formErrors.check_type = 'Check type is required.';
  if (!form.severity) formErrors.severity = 'Severity is required.';
  if (!form.organization_unit_id && !form.employee_id && !form.scorecard_code.trim()) {
    formErrors.subject = 'Select a unit or employee, or enter a reference.';
  }
  if (!form.finding.trim()) formErrors.finding = 'Finding is required.';
  if (Object.keys(formErrors).length > 0) return;
  const nextId = nextNumericId(integrityChecksStore.value);
  integrityChecksStore.value.unshift({
    id: nextId,
    code: `PIC-2018EC-${String(nextId).padStart(4, '0')}`,
    entity_id: Number(form.entity_id),
    performance_period_id: Number(form.performance_period_id),
    check_type: form.check_type as IntegrityCheckType,
    check_state: 'open',
    severity: form.severity as IntegritySeverity,
    organization_unit_id: form.organization_unit_id ? Number(form.organization_unit_id) : null,
    employee_id: form.employee_id ? Number(form.employee_id) : null,
    scorecard_code: form.scorecard_code.trim(),
    finding: form.finding.trim(),
    evidence: form.evidence.trim(),
    detected_at: todayIso(),
    detected_by_employee_id: 201,
    is_automatic: false,
    raised_by_committee_id: form.raised_by_committee_id ? Number(form.raised_by_committee_id) : null,
    returned_evaluation_at: null,
    resolution: '',
    resolved_by_employee_id: null,
    resolved_at: null,
    state: 'active'
  });
  toast.success('Raised integrity finding.');
  showModal.value = false;
}

function getActions(row: IntegrityCheckRecord): DropdownMenuItem[] {
  const isResolved = row.check_state === 'corrected' || row.check_state === 'dismissed';
  return [
    { key: 'view', label: 'View', icon: Eye, onClick: () => { drawerItem.value = row; } },
    { key: 'status', label: 'Update Status', icon: Check, disabled: isResolved, onClick: () => handleStatusTransition(row) },
    { key: 'return', label: 'Return Evaluation', icon: RotateCcw, disabled: isResolved, onClick: () => returnEvaluation(row) },
    { key: 'div-s', divider: true },
    { key: 'state', label: row.state === 'active' ? 'Deactivate' : 'Activate', icon: row.state === 'active' ? X : Check, onClick: () => handleStateToggle(row) }
  ];
}
</script>

<template>
  <div class="d1-page">
    <!-- Clean standalone breadcrumb -->
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- Single-table directory (no top tabs) -> 4 bare MetricCards -->
    <div class="d1-metrics-grid">
      <MetricCard label="Total Findings" :value="totalCount" subtext="Consistency anomalies" :icon="AlertCircle" iconTone="brand" :trailing-icon="true" :show-menu="false" />
      <MetricCard
        label="High-Severity Open"
        :value="blockingHighCount"
        subtext="Blocks consequences"
        :icon="ShieldAlert"
        :iconTone="blockingHighCount > 0 ? 'error' : 'success'"
        :trailing-icon="true"
        :show-menu="false"
      />
      <MetricCard label="Under Review" :value="underReviewCount" subtext="Committee examination" :icon="Search" iconTone="warning" :trailing-icon="true" :show-menu="false" />
      <MetricCard label="Resolved" :value="resolvedCount" subtext="Corrected or dismissed" :icon="CheckCircle2" iconTone="success" :trailing-icon="true" :show-menu="false" />
    </div>

    <!-- Alert banner strictly ON TOP of AppDataTable -->
    <BaseAlert
      v-if="blockingHighCount > 0"
      type="subtle"
      status="error"
      title="High-severity findings block consequences"
      :description="`${blockingHighCount} open or upheld high-severity finding(s) block linked performance consequences until dismissed or corrected.`"
    >
      <template #title-badge>
        <BaseBadge color="error" size="sm">{{ blockingHighCount }} Blocking</BaseBadge>
      </template>
    </BaseAlert>

    <AppDataTable
      title="Integrity Checks"
      subtitle="Automatic scan detections and manual integrity findings across scorecards, evaluations, and calibrations."
      searchPlaceholder="Search finding..."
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
        <AppButton variant="secondary-gray" size="sm" @click="runConsistencyScan">
          <template #icon-left><RefreshCw :size="15" /></template>
          Run Scan
        </AppButton>
        <AppButton variant="primary" size="sm" @click="openCreate">
          <template #icon-left><Plus :size="15" /></template>
          Create Finding
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="d1-filter-grid">
          <FormEntitySelect v-model="filterEntity" label="Entity" placeholder="Select Entity" :options="getD1EntityOptions()" :ignore-permission-lock="true" :teleport="true" clearable />
          <FormSelect v-model="filterPeriod" label="Period" placeholder="Select Period" :options="periodOptions" :teleport="true" clearable />
          <FormSelect v-model="filterType" label="Check Type" placeholder="Select Type" :options="integrityCheckTypeOptions" :teleport="true" clearable />
          <FormSelect v-model="filterSeverity" label="Severity" placeholder="Select Severity" :options="integritySeverityOptions" :teleport="true" clearable />
          <FormSelect v-model="filterStatus" label="Status" placeholder="Select Status" :options="integrityStateOptions" :teleport="true" clearable />
          <FormSelect v-model="filterDetection" label="Detection" placeholder="Select Source" :options="detectionOptions" :teleport="true" clearable />
          <FormSelect v-model="filterState" label="State" placeholder="Select State" :options="stateFilterOptions" :teleport="true" clearable />
        </div>
        <div v-if="activeFilterCount > 0" class="filter-panel-footer">
          <AppButton variant="secondary-gray" size="sm" @click="resetFilters">Reset Filters</AppButton>
        </div>
      </template>

      <div class="d1-table-wrap">
        <table class="d1-table">
          <thead>
            <tr>
              <th class="d1-th-lead d1-th-sortable" @click="handleSort('finding')">
                <span class="d1-th-inner">
                  Finding
                  <ArrowUp v-if="sortKey === 'finding' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'finding' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('period')">Period</th>
              <th v-if="isColVisible('subject')">Subject</th>
              <th v-if="isColVisible('severity')" class="d1-th-sortable" @click="handleSort('severity')">
                <span class="d1-th-inner">
                  Severity
                  <ArrowUp v-if="sortKey === 'severity' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'severity' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('auto')">Automatic</th>
              <th v-if="isColVisible('detected')" class="d1-th-sortable" @click="handleSort('detected')">
                <span class="d1-th-inner">
                  Detected
                  <ArrowUp v-if="sortKey === 'detected' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'detected' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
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
            <tr v-if="!pagedRows.length"><td :colspan="visibleColCount" class="d1-empty-row">No integrity findings match the current filters.</td></tr>
            <tr v-for="row in pagedRows" :key="row.id" class="d1-row-clickable" @click="drawerItem = row">
              <td class="d1-td-lead">
                <div class="d1-cell-stack">
                  <span class="d1-cell-primary">{{ humanizeCode(row.check_type) }}</span>
                  <span class="d1-cell-sub">{{ row.code }} · {{ row.finding }}</span>
                </div>
              </td>
              <td v-if="isColVisible('period')">{{ getPeriodName(row.performance_period_id) }}</td>
              <td v-if="isColVisible('subject')">{{ getSubjectLabel(row) }}</td>
              <td v-if="isColVisible('severity')"><BaseBadge :color="getSeverityColor(row.severity)" size="sm">{{ humanizeCode(row.severity) }}</BaseBadge></td>
              <td v-if="isColVisible('auto')">
                <FormToggle :modelValue="row.is_automatic" size="sm" disabled :aria-label="`Automatic for ${row.code}`" :label="row.is_automatic ? 'Yes' : 'No'" />
              </td>
              <td v-if="isColVisible('detected')" class="d1-tabular">{{ formatDisplayDate(row.detected_at) }}</td>
              <td v-if="isColVisible('status')" @click.stop>
                <BaseBadge
                  :clickable="row.check_state !== 'corrected' && row.check_state !== 'dismissed'"
                  :color="getIntegrityStateColor(row.check_state)"
                  size="sm"
                  :dot="true"
                  @click="handleStatusTransition(row)"
                >
                  {{ humanizeCode(row.check_state) }}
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

    <BaseDrawer v-model:show="isDrawerOpen" position="right" width="680px" :title="drawerItem ? humanizeCode(drawerItem.check_type) : ''" :subtitle="drawerItem?.code">
      <div v-if="drawerItem" class="d1-drawer-stack">
        <div class="d1-kv-grid">
          <div class="d1-kv-item"><span class="d1-kv-label">Entity</span><span class="d1-kv-value">{{ getD1EntityName(drawerItem.entity_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Period</span><span class="d1-kv-value">{{ getPeriodName(drawerItem.performance_period_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Status</span><BaseBadge :color="getIntegrityStateColor(drawerItem.check_state)" size="sm" :dot="true">{{ humanizeCode(drawerItem.check_state) }}</BaseBadge></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Severity</span><BaseBadge :color="getSeverityColor(drawerItem.severity)" size="sm">{{ humanizeCode(drawerItem.severity) }}</BaseBadge></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Unit</span><span class="d1-kv-value">{{ getD1UnitName(drawerItem.organization_unit_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Employee</span><span class="d1-kv-value">{{ getD1EmployeeName(drawerItem.employee_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Reference</span><span class="d1-kv-value d1-tabular">{{ drawerItem.scorecard_code || '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Detection</span><span class="d1-kv-value">{{ drawerItem.is_automatic ? 'Automatic Scan' : getD1EmployeeName(drawerItem.detected_by_employee_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Detected At</span><span class="d1-kv-value d1-tabular">{{ formatDisplayDate(drawerItem.detected_at) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Committee</span><span class="d1-kv-value">{{ getD1CommitteeName(drawerItem.raised_by_committee_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Returned Evaluation</span><span class="d1-kv-value d1-tabular">{{ drawerItem.returned_evaluation_at ? formatDisplayDate(drawerItem.returned_evaluation_at) : '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Resolved At</span><span class="d1-kv-value d1-tabular">{{ drawerItem.resolved_at ? formatDisplayDate(drawerItem.resolved_at) : '—' }}</span></div>
        </div>

        <div class="d1-subcard">
          <span class="d1-kv-label">Finding</span>
          <p class="d1-hero-sub" style="margin: 0">{{ drawerItem.finding }}</p>
        </div>
        <div v-if="drawerItem.evidence" class="d1-subcard">
          <span class="d1-kv-label">Evidence</span>
          <p class="d1-hero-sub" style="margin: 0">{{ drawerItem.evidence }}</p>
        </div>
        <div v-if="drawerItem.resolution" class="d1-subcard">
          <span class="d1-kv-label">Resolution</span>
          <p class="d1-hero-sub" style="margin: 0">{{ drawerItem.resolution }}</p>
        </div>
      </div>

      <template #footer>
        <div v-if="drawerItem && drawerItem.check_state !== 'corrected' && drawerItem.check_state !== 'dismissed'" class="d1-drawer-footer">
          <AppButton variant="secondary-gray" size="md" @click="returnEvaluation(drawerItem)">Return Evaluation</AppButton>
          <AppButton variant="primary" size="md" @click="handleStatusTransition(drawerItem)">Submit</AppButton>
        </div>
      </template>
    </BaseDrawer>

    <QuickCreateModal
      v-model:show="showModal"
      title="Create Finding"
      width="md"
      :show-expand-button="false"
      @save="saveModal"
      @cancel="showModal = false"
    >
      <div class="d1-modal-stack">
        <div class="d1-modal-grid">
          <FormEntitySelect v-model="form.entity_id" label="Entity" placeholder="Select Entity" :options="getD1EntityOptions()" :ignore-permission-lock="true" :teleport="true" required :error="formErrors.entity_id" />
          <FormSelect v-model="form.performance_period_id" label="Period" placeholder="Select Period" :options="periodOptions" :teleport="true" required :error="formErrors.performance_period_id" />
          <FormSelect v-model="form.check_type" label="Check Type" placeholder="Select Type" :options="integrityCheckTypeOptions" :teleport="true" required :error="formErrors.check_type" />
          <FormSelect v-model="form.severity" label="Severity" placeholder="Select Severity" :options="integritySeverityOptions" :teleport="true" required :error="formErrors.severity" />
          <FormSelect v-model="form.organization_unit_id" label="Unit" placeholder="Select Unit" :options="unitOptions" :teleport="true" clearable :error="formErrors.subject" />
          <FormSelect v-model="form.employee_id" label="Employee" placeholder="Select Employee" :options="employeeOptions" :teleport="true" clearable />
          <FormInput v-model="form.scorecard_code" label="Reference" />
          <FormSelect v-model="form.raised_by_committee_id" label="Committee" placeholder="Select Committee" :options="committeeOptions" :teleport="true" clearable />
          <FormTextarea v-model="form.finding" label="Finding" required :rows="2" :error="formErrors.finding" class="d1-span-2" />
          <FormTextarea v-model="form.evidence" label="Evidence" :rows="2" class="d1-span-2" />
        </div>
      </div>
    </QuickCreateModal>
  </div>
</template>

<style scoped src="./d1Styles.css"></style>
<style scoped>
.d1-table .d1-tabular {
  white-space: nowrap;
}

.filter-panel-footer {
  display: flex;
  justify-content: flex-end;
  width: 100%;
}
</style>
