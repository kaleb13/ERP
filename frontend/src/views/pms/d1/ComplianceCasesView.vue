<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import {
  Plus,
  ClipboardCheck,
  Search,
  AlertTriangle,
  CheckCircle2,
  MoreVertical,
  Eye,
  Edit2,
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
import FormEntitySelect from '../../../components/common/forms/FormEntitySelect.vue';
import FormInput from '../../../components/common/forms/FormInput.vue';
import FormSelect from '../../../components/common/forms/FormSelect.vue';
import MetricCard from '../../../components/common/ui/MetricCard.vue';
import QuickCreateModal from '../../../components/common/overlays/QuickCreateModal.vue';
import { useToast } from '../../../composables/useToast';
import { useStatusTransitionModal } from '../../../composables/useStatusTransitionModal';
import { formatDisplayDate } from '../../../utils/dateFormat';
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
import { directivesStore, getDirectiveName } from './frameworksData';
import {
  complianceCasesStore,
  integrityChecksStore,
  complianceCaseTypeOptions,
  complianceStateOptions,
  complianceSubjectRefTypeOptions,
  COMPLIANCE_STATE_TRANSITIONS,
  getComplianceStateColor,
  type ComplianceCaseRecord,
  type ComplianceCaseType,
  type ComplianceState,
  type ComplianceSubjectRefType
} from './governanceData';

const { toast } = useToast();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Compliance Cases' }];

const searchQuery = ref('');
const filterEntity = ref('');
const filterPeriod = ref('');
const filterDirective = ref('');
const filterType = ref('');
const filterStatus = ref('');
const filterState = ref('');
const sortKey = ref('reported');
const sortOrder = ref<'asc' | 'desc'>('desc');
const currentPage = ref(1);
const perPage = ref(10);

watch([searchQuery, filterEntity, filterPeriod, filterDirective, filterType, filterStatus, filterState], () => {
  currentPage.value = 1;
});

const columns = ref<ColumnDef[]>([
  { key: 'case', label: 'Case', visible: true, sortable: true, hideable: false },
  { key: 'directive', label: 'Directive', visible: true, sortable: false },
  { key: 'answerable', label: 'Unit / Official', visible: true, sortable: false },
  { key: 'due', label: 'Action Due', visible: true, sortable: true },
  { key: 'discipline', label: 'HR Case', visible: true, sortable: false },
  { key: 'status', label: 'Status', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: false, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'reported', label: 'Reported Date' },
  { key: 'case', label: 'Case Type' },
  { key: 'due', label: 'Corrective Due' },
  { key: 'status', label: 'Status' },
  { key: 'state', label: 'State' }
];

const periodOptions = computed(() =>
  performancePeriodsStore.value.map((p) => ({ value: String(p.id), label: `${p.name} (${p.code})` }))
);
const directiveOptions = computed(() => directivesStore.value.map((d) => ({ value: String(d.id), label: d.name })));
const unitOptions = computed(() => d1UnitsCatalog.map((u) => ({ value: String(u.id), label: u.name })));
const employeeOptions = computed(() => d1EmployeesCatalog.map((e) => ({ value: String(e.id), label: e.name })));
const committeeOptions = computed(() => d1CommitteesCatalog.map((c) => ({ value: String(c.id), label: c.name })));
const integrityRefOptions = computed(() =>
  integrityChecksStore.value.map((ic) => ({ value: String(ic.id), label: `${ic.code} — ${humanizeCode(ic.check_type)}` }))
);

const isColVisible = (key: string) => columns.value.find((c) => c.key === key)?.visible ?? true;
const visibleColCount = computed(() => columns.value.filter((c) => c.visible).length);

const activeFilterCount = computed(() =>
  [filterEntity.value, filterPeriod.value, filterDirective.value, filterType.value, filterStatus.value, filterState.value].filter(Boolean).length
);

function getPeriodName(id: number | null): string {
  if (!id) return 'Cross-Period';
  return performancePeriodsStore.value.find((p) => p.id === id)?.name || `Period #${id}`;
}

function getIntegrityCode(id: number | null): string {
  if (!id) return '—';
  return integrityChecksStore.value.find((ic) => ic.id === id)?.code || `Finding #${id}`;
}

const totalCount = computed(() => complianceCasesStore.value.length);
const underReviewCount = computed(() => complianceCasesStore.value.filter((c) => c.case_state === 'under_review' || c.case_state === 'reported').length);
const pendingActionCount = computed(
  () => complianceCasesStore.value.filter((c) => (c.case_state === 'substantiated' || c.case_state === 'referred_to_discipline') && !c.corrective_completed_at).length
);
const closedCount = computed(() => complianceCasesStore.value.filter((c) => c.case_state === 'closed').length);

const filteredRows = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return complianceCasesStore.value
    .filter((r) => {
      if (filterEntity.value && String(r.entity_id) !== filterEntity.value) return false;
      if (filterPeriod.value && String(r.performance_period_id ?? '') !== filterPeriod.value) return false;
      if (filterDirective.value && String(r.performance_directive_id ?? '') !== filterDirective.value) return false;
      if (filterType.value && r.case_type !== filterType.value) return false;
      if (filterStatus.value && r.case_state !== filterStatus.value) return false;
      if (filterState.value && r.state !== filterState.value) return false;
      if (q && !`${r.code} ${humanizeCode(r.case_type)} ${r.description} ${getD1UnitName(r.organization_unit_id)} ${getD1EmployeeName(r.employee_id)}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortKey.value === 'case') return a.case_type.localeCompare(b.case_type) * dir;
      if (sortKey.value === 'due') return (a.corrective_due_date || '').localeCompare(b.corrective_due_date || '') * dir;
      if (sortKey.value === 'status') return a.case_state.localeCompare(b.case_state) * dir;
      if (sortKey.value === 'state') return a.state.localeCompare(b.state) * dir;
      return a.reported_at.localeCompare(b.reported_at) * dir;
    });
});

const pagedRows = computed(() =>
  filteredRows.value.slice((currentPage.value - 1) * perPage.value, currentPage.value * perPage.value)
);

function handleSort(key: string) {
  if (sortKey.value === key) sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  else {
    sortKey.value = key;
    sortOrder.value = key === 'reported' ? 'desc' : 'asc';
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
  filterDirective.value = '';
  filterType.value = '';
  filterStatus.value = '';
  filterState.value = '';
}

function completeCorrectiveAction(row: ComplianceCaseRecord) {
  row.corrective_completed_at = new Date().toISOString().slice(0, 10);
  toast.success(`Marked corrective action completed for "${row.code}".`);
}

function handleStatusTransition(row: ComplianceCaseRecord) {
  const allowedNext = COMPLIANCE_STATE_TRANSITIONS[row.case_state] || [];
  if (!allowedNext.length) {
    toast.info(`"${row.code}" is already finalized (${humanizeCode(row.case_state)}).`);
    return;
  }
  openStatusModal({
    entityType: 'Compliance Case',
    entityName: `${humanizeCode(row.case_type)} (${row.code})`,
    current: row.case_state,
    currentLabel: humanizeCode(row.case_state),
    currentColor: getComplianceStateColor(row.case_state),
    options: [
      { value: row.case_state, label: humanizeCode(row.case_state), color: getComplianceStateColor(row.case_state) },
      ...allowedNext.map((st) => ({
        value: st,
        label: humanizeCode(st),
        color: getComplianceStateColor(st),
        requiresReason: st !== 'under_review',
        reasonLabel: st === 'closed' ? 'Closure Note' : 'Finding / Decision Note'
      }))
    ],
    onApply: (next, reason) => {
      const nextState = next as ComplianceState;
      const today = new Date().toISOString().slice(0, 10);
      row.case_state = nextState;
      if (reason) row.finding = reason;
      if (['substantiated', 'dismissed', 'referred_to_discipline', 'closed'].includes(nextState)) {
        row.decided_at = today;
        row.decided_by_employee_id = 201;
      }
      if (nextState === 'closed' && !row.corrective_completed_at) {
        row.corrective_completed_at = today;
      }
      if (nextState === 'referred_to_discipline' && !row.disciplinary_case_id) {
        row.disciplinary_case_id = 40 + row.id;
      }
      toast.success(`Moved "${row.code}" to ${humanizeCode(nextState)}.`);
    }
  });
}

function handleStateToggle(row: ComplianceCaseRecord) {
  openStateModal({
    entityType: 'Compliance Case',
    entityName: row.code,
    current: row.state,
    onApply: (next) => {
      row.state = next;
      toast.success(`"${row.code}" is now ${next === 'active' ? 'Active' : 'Inactive'}.`);
    }
  });
}

// Drawer & QuickCreateModal
const drawerItem = ref<ComplianceCaseRecord | null>(null);
const isDrawerOpen = computed({
  get: () => drawerItem.value !== null,
  set: (v: boolean) => { if (!v) drawerItem.value = null; }
});

const showModal = ref(false);
const editingId = ref<number | null>(null);
const modalError = ref('');
const form = reactive({
  entity_id: '20',
  performance_period_id: '',
  performance_directive_id: '',
  case_type: 'late_planning' as ComplianceCaseType,
  organization_unit_id: '',
  employee_id: '',
  subject_ref_type: '' as ComplianceSubjectRefType | '',
  subject_ref_id: '',
  performance_integrity_check_id: '',
  reviewed_by_committee_id: '',
  description: '',
  corrective_action: '',
  corrective_due_date: ''
});

function openCreate() {
  editingId.value = null;
  modalError.value = '';
  Object.assign(form, {
    entity_id: '20',
    performance_period_id: String(performancePeriodsStore.value[0]?.id ?? ''),
    performance_directive_id: String(directivesStore.value[0]?.id ?? ''),
    case_type: 'late_planning',
    organization_unit_id: '',
    employee_id: '',
    subject_ref_type: '',
    subject_ref_id: '',
    performance_integrity_check_id: '',
    reviewed_by_committee_id: '',
    description: '',
    corrective_action: '',
    corrective_due_date: ''
  });
  showModal.value = true;
}

function openEdit(row: ComplianceCaseRecord) {
  editingId.value = row.id;
  modalError.value = '';
  Object.assign(form, {
    entity_id: String(row.entity_id),
    performance_period_id: row.performance_period_id ? String(row.performance_period_id) : '',
    performance_directive_id: row.performance_directive_id ? String(row.performance_directive_id) : '',
    case_type: row.case_type,
    organization_unit_id: row.organization_unit_id ? String(row.organization_unit_id) : '',
    employee_id: row.employee_id ? String(row.employee_id) : '',
    subject_ref_type: row.subject_ref_type || '',
    subject_ref_id: row.subject_ref_id ? String(row.subject_ref_id) : '',
    performance_integrity_check_id: row.performance_integrity_check_id ? String(row.performance_integrity_check_id) : '',
    reviewed_by_committee_id: row.reviewed_by_committee_id ? String(row.reviewed_by_committee_id) : '',
    description: row.description,
    corrective_action: row.corrective_action,
    corrective_due_date: row.corrective_due_date || ''
  });
  showModal.value = true;
}

function saveModal() {
  modalError.value = '';
  if (!form.entity_id) {
    modalError.value = 'Entity is required.';
    return;
  }
  if (!form.organization_unit_id && !form.employee_id) {
    modalError.value = 'Specify either the answerable unit or official.';
    return;
  }
  if (!form.description.trim()) {
    modalError.value = 'Case summary is required.';
    return;
  }
  const existing = editingId.value ? complianceCasesStore.value.find((c) => c.id === editingId.value) : null;
  const nextId = existing ? existing.id : nextNumericId(complianceCasesStore.value);
  const payload: ComplianceCaseRecord = {
    id: nextId,
    code: existing?.code || `DCC-2018EC-${String(nextId).padStart(4, '0')}`,
    entity_id: Number(form.entity_id),
    performance_period_id: form.performance_period_id ? Number(form.performance_period_id) : null,
    performance_directive_id: form.performance_directive_id ? Number(form.performance_directive_id) : null,
    case_type: form.case_type,
    case_state: existing?.case_state ?? 'reported',
    organization_unit_id: form.organization_unit_id ? Number(form.organization_unit_id) : null,
    employee_id: form.employee_id ? Number(form.employee_id) : null,
    subject_ref_type: (form.subject_ref_type || null) as ComplianceSubjectRefType | null,
    subject_ref_id: form.subject_ref_id ? Number(form.subject_ref_id) : null,
    performance_integrity_check_id: form.performance_integrity_check_id ? Number(form.performance_integrity_check_id) : null,
    description: form.description.trim(),
    reported_by_employee_id: existing?.reported_by_employee_id ?? 201,
    reported_at: existing?.reported_at ?? new Date().toISOString().slice(0, 10),
    reviewed_by_committee_id: form.reviewed_by_committee_id ? Number(form.reviewed_by_committee_id) : null,
    finding: existing?.finding ?? '',
    corrective_action: form.corrective_action.trim(),
    corrective_due_date: form.corrective_due_date || null,
    corrective_completed_at: existing?.corrective_completed_at ?? null,
    disciplinary_case_id: existing?.disciplinary_case_id ?? null,
    decided_by_employee_id: existing?.decided_by_employee_id ?? null,
    decided_at: existing?.decided_at ?? null,
    state: existing?.state ?? 'active'
  };

  if (existing) {
    const idx = complianceCasesStore.value.findIndex((c) => c.id === existing.id);
    if (idx !== -1) complianceCasesStore.value[idx] = payload;
    if (drawerItem.value?.id === existing.id) drawerItem.value = payload;
    toast.success(`Updated case "${payload.code}".`);
  } else {
    complianceCasesStore.value.unshift(payload);
    toast.success(`Reported compliance case "${payload.code}".`);
  }
  showModal.value = false;
}

function getActions(row: ComplianceCaseRecord): DropdownMenuItem[] {
  const closed = row.case_state === 'closed' || row.case_state === 'dismissed';
  return [
    { key: 'view', label: 'View', icon: Eye, onClick: () => { drawerItem.value = row; } },
    { key: 'edit', label: 'Edit', icon: Edit2, disabled: closed, onClick: () => openEdit(row) },
    ...(row.corrective_action && !row.corrective_completed_at && !closed
      ? [{ key: 'complete', label: 'Complete Action', icon: Check, onClick: () => completeCorrectiveAction(row) }]
      : []),
    { key: 'status', label: 'Update Status', icon: Check, disabled: closed, onClick: () => handleStatusTransition(row) },
    { key: 'div-s', divider: true },
    { key: 'state', label: row.state === 'active' ? 'Deactivate' : 'Activate', icon: row.state === 'active' ? X : Check, onClick: () => handleStateToggle(row) }
  ];
}
</script>

<template>
  <div class="d1-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <div class="d1-metrics-grid">
      <MetricCard label="Total Cases" :value="totalCount" subtext="Directive non-compliance" :icon="ClipboardCheck" iconTone="brand" :trailing-icon="true" :show-menu="false" />
      <MetricCard label="In Review" :value="underReviewCount" subtext="Reported & under review" :icon="Search" iconTone="indigo" :trailing-icon="true" :show-menu="false" />
      <MetricCard
        label="Pending Actions"
        :value="pendingActionCount"
        subtext="Open corrective items"
        :icon="AlertTriangle"
        :iconTone="pendingActionCount > 0 ? 'warning' : 'success'"
        :trailing-icon="true"
        :show-menu="false"
      />
      <MetricCard label="Closed" :value="closedCount" subtext="Remediation verified" :icon="CheckCircle2" iconTone="success" :trailing-icon="true" :show-menu="false" />
    </div>

    <BaseAlert
      v-if="pendingActionCount > 0"
      type="subtle"
      status="warning"
      title="Corrective actions open"
      :description="`${pendingActionCount} substantiated or referred case(s) remain open until corrective action is completed.`"
    >
      <template #title-badge>
        <BaseBadge color="warning" size="sm">{{ pendingActionCount }} Open</BaseBadge>
      </template>
    </BaseAlert>

    <AppDataTable
      title="Directive Compliance Cases"
      subtitle="Failures to execute the performance management system itself, corrective actions, and HR disciplinary referrals."
      searchPlaceholder="Search case..."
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
        <AppButton variant="primary" size="md" @click="openCreate">
          <template #icon-left><Plus :size="15" /></template>
          Report Case
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="d1-filter-grid">
          <FormEntitySelect v-model="filterEntity" label="Entity" placeholder="Select Entity" :options="getD1EntityOptions()" :ignore-permission-lock="true" :teleport="true" clearable />
          <FormSelect v-model="filterPeriod" label="Period" placeholder="Select Period" :options="periodOptions" :teleport="true" clearable />
          <FormSelect v-model="filterDirective" label="Directive" placeholder="Select Directive" :options="directiveOptions" :teleport="true" clearable />
          <FormSelect v-model="filterType" label="Case Type" placeholder="Select Type" :options="complianceCaseTypeOptions" :teleport="true" clearable />
          <FormSelect v-model="filterStatus" label="Status" placeholder="Select Status" :options="complianceStateOptions" :teleport="true" clearable />
          <FormSelect v-model="filterState" label="State" placeholder="Select State" :options="stateFilterOptions" :teleport="true" clearable />
        </div>
      </template>

      <div class="d1-table-wrap">
        <table class="d1-table">
          <thead>
            <tr>
              <th class="d1-th-lead d1-th-sortable" @click="handleSort('case')">
                <span class="d1-th-inner">
                  Case
                  <ArrowUp v-if="sortKey === 'case' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'case' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('directive')">Directive</th>
              <th v-if="isColVisible('answerable')">Unit / Official</th>
              <th v-if="isColVisible('due')" class="d1-th-sortable" @click="handleSort('due')">
                <span class="d1-th-inner">
                  Action Due
                  <ArrowUp v-if="sortKey === 'due' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'due' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('discipline')">HR Case</th>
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
            <tr v-if="!pagedRows.length"><td :colspan="visibleColCount" class="d1-empty-row">No compliance cases match the current filters.</td></tr>
            <tr v-for="row in pagedRows" :key="row.id" class="d1-row-clickable" @click="drawerItem = row">
              <td class="d1-td-lead">
                <div class="d1-cell-stack">
                  <span class="d1-cell-primary d1-cell-primary--link">{{ humanizeCode(row.case_type) }}</span>
                  <span class="d1-cell-sub">{{ row.code }} · {{ getPeriodName(row.performance_period_id) }}</span>
                </div>
              </td>
              <td v-if="isColVisible('directive')">{{ getDirectiveName(row.performance_directive_id) }}</td>
              <td v-if="isColVisible('answerable')">
                <div class="d1-cell-stack">
                  <span class="d1-cell-primary">{{ getD1UnitName(row.organization_unit_id) }}</span>
                  <span class="d1-cell-sub">{{ getD1EmployeeName(row.employee_id) }}</span>
                </div>
              </td>
              <td v-if="isColVisible('due')" class="d1-tabular">{{ row.corrective_due_date ? formatDisplayDate(row.corrective_due_date) : '—' }}</td>
              <td v-if="isColVisible('discipline')">
                <BaseBadge v-if="row.disciplinary_case_id" color="error" size="sm">Case #{{ row.disciplinary_case_id }}</BaseBadge>
                <span v-else>—</span>
              </td>
              <td v-if="isColVisible('status')" @click.stop>
                <BaseBadge
                  :clickable="row.case_state !== 'closed' && row.case_state !== 'dismissed'"
                  :color="getComplianceStateColor(row.case_state)"
                  size="sm"
                  :dot="true"
                  @click="handleStatusTransition(row)"
                >
                  {{ humanizeCode(row.case_state) }}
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

    <BaseDrawer v-model:show="isDrawerOpen" position="right" width="640px" :title="drawerItem ? humanizeCode(drawerItem.case_type) : ''">
      <div v-if="drawerItem" class="d1-drawer-stack">
        <div class="d1-kv-grid">
          <div class="d1-kv-item"><span class="d1-kv-label">Entity</span><span class="d1-kv-value">{{ getD1EntityName(drawerItem.entity_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Period</span><span class="d1-kv-value">{{ getPeriodName(drawerItem.performance_period_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Status</span><BaseBadge :color="getComplianceStateColor(drawerItem.case_state)" size="sm" :dot="true">{{ humanizeCode(drawerItem.case_state) }}</BaseBadge></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Directive</span><span class="d1-kv-value">{{ getDirectiveName(drawerItem.performance_directive_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Unit</span><span class="d1-kv-value">{{ getD1UnitName(drawerItem.organization_unit_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Official</span><span class="d1-kv-value">{{ getD1EmployeeName(drawerItem.employee_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Reported At</span><span class="d1-kv-value d1-tabular">{{ formatDisplayDate(drawerItem.reported_at) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Committee</span><span class="d1-kv-value">{{ getD1CommitteeName(drawerItem.reviewed_by_committee_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Integrity Ref</span><span class="d1-kv-value d1-tabular">{{ getIntegrityCode(drawerItem.performance_integrity_check_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Action Due</span><span class="d1-kv-value d1-tabular">{{ drawerItem.corrective_due_date ? formatDisplayDate(drawerItem.corrective_due_date) : '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Completed At</span><span class="d1-kv-value d1-tabular">{{ drawerItem.corrective_completed_at ? formatDisplayDate(drawerItem.corrective_completed_at) : '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">HR Discipline Case</span><span class="d1-kv-value d1-tabular">{{ drawerItem.disciplinary_case_id ? `Case #${drawerItem.disciplinary_case_id}` : '—' }}</span></div>
        </div>

        <div class="d1-subcard">
          <span class="d1-kv-label">Case Description</span>
          <p class="d1-hero-sub" style="margin: 0">{{ drawerItem.description }}</p>
        </div>
        <div v-if="drawerItem.finding" class="d1-subcard">
          <span class="d1-kv-label">Committee Finding</span>
          <p class="d1-hero-sub" style="margin: 0">{{ drawerItem.finding }}</p>
        </div>
        <div v-if="drawerItem.corrective_action" class="d1-subcard">
          <span class="d1-kv-label">Corrective Action</span>
          <p class="d1-hero-sub" style="margin: 0">{{ drawerItem.corrective_action }}</p>
        </div>
      </div>

      <template #footer>
        <div v-if="drawerItem && drawerItem.case_state !== 'closed' && drawerItem.case_state !== 'dismissed'" class="d1-drawer-footer">
          <AppButton v-if="!drawerItem.corrective_completed_at" variant="secondary-gray" size="md" @click="completeCorrectiveAction(drawerItem)">Complete Action</AppButton>
          <AppButton variant="primary" size="md" @click="handleStatusTransition(drawerItem)">Update Status</AppButton>
        </div>
      </template>
    </BaseDrawer>

    <QuickCreateModal
      v-model:show="showModal"
      :title="editingId ? 'Edit Compliance Case' : 'Report Compliance Case'"
      width="md"
      :show-expand-button="false"
      @save="saveModal"
      @cancel="showModal = false"
    >
      <div class="d1-modal-stack">
        <BaseAlert v-if="modalError" type="subtle" status="error" :title="modalError" />
        <div class="d1-modal-grid">
          <FormEntitySelect v-model="form.entity_id" label="Entity" placeholder="Select Entity" :options="getD1EntityOptions()" :ignore-permission-lock="true" :teleport="true" required />
          <FormSelect v-model="form.case_type" label="Case Type" placeholder="Select Type" :options="complianceCaseTypeOptions" :teleport="true" required />
          <FormSelect v-model="form.performance_period_id" label="Period" placeholder="Select Period" :options="periodOptions" :teleport="true" clearable />
          <FormSelect v-model="form.performance_directive_id" label="Directive" placeholder="Select Directive" :options="directiveOptions" :teleport="true" clearable />
          <FormSelect v-model="form.organization_unit_id" label="Answerable Unit" placeholder="Select Unit" :options="unitOptions" :teleport="true" clearable />
          <FormSelect v-model="form.employee_id" label="Answerable Official" placeholder="Select Official" :options="employeeOptions" :teleport="true" clearable />
          <FormSelect v-model="form.subject_ref_type" label="Subject Record Type" placeholder="Select Type" :options="complianceSubjectRefTypeOptions" :teleport="true" clearable />
          <FormInput v-model="form.subject_ref_id" type="number" label="Subject Record ID" />
          <FormSelect v-model="form.performance_integrity_check_id" label="Integrity Finding" placeholder="Select Finding" :options="integrityRefOptions" :teleport="true" clearable />
          <FormSelect v-model="form.reviewed_by_committee_id" label="Review Committee" placeholder="Select Committee" :options="committeeOptions" :teleport="true" clearable />
          <FormInput v-model="form.description" label="Case Summary" required class="d1-span-2" />
          <FormInput v-model="form.corrective_action" label="Corrective Action" class="d1-span-2" />
          <FormInput v-model="form.corrective_due_date" type="date" label="Corrective Due Date" />
        </div>
      </div>
    </QuickCreateModal>
  </div>
</template>

<style scoped src="./d1Styles.css"></style>
