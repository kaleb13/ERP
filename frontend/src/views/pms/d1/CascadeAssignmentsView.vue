<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import {
  Plus,
  GitBranch,
  CheckCircle2,
  Clock,
  AlertTriangle,
  MoreVertical,
  Eye,
  Edit2,
  Check,
  X,
  Trash2,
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
import FormInput from '../../../components/common/forms/FormInput.vue';
import FormSelect from '../../../components/common/forms/FormSelect.vue';
import MetricCard from '../../../components/common/ui/MetricCard.vue';
import QuickCreateModal from '../../../components/common/overlays/QuickCreateModal.vue';
import TableFloatingBar from '../../../components/common/tables/TableFloatingBar.vue';
import { useToast } from '../../../composables/useToast';
import { useConfirmDelete } from '../../../composables/useConfirmDelete';
import { useStatusTransitionModal } from '../../../composables/useStatusTransitionModal';
import { formatDisplayDate, formatDisplayDateRange } from '../../../utils/dateFormat';
import {
  d1PositionsCatalog,
  d1UnitsCatalog,
  getD1EntityName,
  getD1PositionName,
  getD1UnitName,
  humanizeCode,
  nextNumericId,
  stateFilterOptions
} from './d1Shared';
import { scorecardLevelsStore } from './frameworksData';
import {
  strategicPlansStore,
  strategicObjectivesStore,
  objectiveAssignmentsStore,
  assignmentRoleOptions,
  cascadeSignificanceOptions,
  cascadeAssignmentStateOptions,
  assignmentTargetTypeOptions,
  staffCategoryOptions,
  ASSIGNMENT_STATE_TRANSITIONS,
  getAssignmentStateColor,
  getAssignmentTargetType,
  getObjectiveById,
  getObjectiveLabel,
  getObjectiveShareTotal,
  getStrategicPlanName,
  type AssignmentRole,
  type AssignmentTargetType,
  type CascadeAssignmentState,
  type CascadeSignificance,
  type StrategicObjectiveAssignmentRecord
} from './strategyData';

const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Cascading' }];

const selectedPlanId = ref<string>('all');
const searchQuery = ref('');
const filterObjective = ref('');
const filterTargetType = ref('');
const filterRole = ref('');
const filterSignificance = ref('');
const filterStatus = ref('');
const filterState = ref('');
const sortKey = ref('objective');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);

watch([selectedPlanId, searchQuery, filterObjective, filterTargetType, filterRole, filterSignificance, filterStatus, filterState], () => {
  currentPage.value = 1;
});

watch(selectedPlanId, () => {
  filterObjective.value = '';
  selectedRowIds.value = [];
});

const columns = ref<ColumnDef[]>([
  { key: 'objective', label: 'Objective', visible: true, sortable: true, hideable: false },
  { key: 'target', label: 'Assigned Target', visible: true, sortable: false },
  { key: 'role', label: 'Role', visible: true, sortable: true },
  { key: 'allocation', label: 'Allocation', visible: true, sortable: true },
  { key: 'significance', label: 'Significance', visible: true, sortable: true },
  { key: 'period', label: 'Effective Period', visible: true, sortable: true },
  { key: 'status', label: 'Status', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: false, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'objective', label: 'Objective' },
  { key: 'role', label: 'Role' },
  { key: 'allocation', label: 'Allocation (%)' },
  { key: 'significance', label: 'Significance' },
  { key: 'period', label: 'Effective From' },
  { key: 'status', label: 'Status' },
  { key: 'state', label: 'State' }
];

const isColVisible = (key: string) => columns.value.find((c) => c.key === key)?.visible ?? true;
const visibleColCount = computed(() => columns.value.filter((c) => c.visible).length);

const planOptions = computed(() => [
  { value: 'all', label: 'All Strategic Plans' },
  ...strategicPlansStore.value.map((p) => ({ value: String(p.id), label: `${p.name} (${p.code})` }))
]);

const scopedObjectives = computed(() => {
  if (selectedPlanId.value === 'all') return strategicObjectivesStore.value;
  return strategicObjectivesStore.value.filter((o) => String(o.strategic_plan_id) === selectedPlanId.value);
});

const objectiveOptions = computed(() =>
  scopedObjectives.value.map((o) => ({ value: String(o.id), label: `${o.name} (${o.code})` }))
);

const allObjectiveOptions = computed(() =>
  strategicObjectivesStore.value.map((o) => ({ value: String(o.id), label: `${o.name} (${o.code})` }))
);

const unitOptions = computed(() => d1UnitsCatalog.map((u) => ({ value: String(u.id), label: u.name })));
const positionOptions = computed(() => d1PositionsCatalog.map((p) => ({ value: String(p.id), label: p.name })));
const scorecardLevelOptions = computed(() =>
  scorecardLevelsStore.value.map((l) => ({ value: String(l.id), label: `${l.name} (${l.code})` }))
);

const activeFilterCount = computed(() =>
  [selectedPlanId.value !== 'all' ? 'plan' : '', filterObjective.value, filterTargetType.value, filterRole.value, filterSignificance.value, filterStatus.value, filterState.value].filter(Boolean).length
);

function getScorecardLevelName(id: number | null): string {
  if (!id) return '—';
  return scorecardLevelsStore.value.find((l) => l.id === id)?.name || `Level #${id}`;
}

function getTargetLabel(row: StrategicObjectiveAssignmentRecord): string {
  if (row.organization_unit_id !== null) return getD1UnitName(row.organization_unit_id);
  if (row.scorecard_level_id !== null) return getScorecardLevelName(row.scorecard_level_id);
  if (row.job_position_id !== null) return getD1PositionName(row.job_position_id);
  return humanizeCode(row.staff_category);
}

function getTargetTypeLabel(type: AssignmentTargetType): string {
  return assignmentTargetTypeOptions.find((o) => o.value === type)?.label || type;
}

function getRoleColor(role: AssignmentRole): 'primary' | 'indigo' | 'blue' {
  if (role === 'lead') return 'primary';
  if (role === 'contributor') return 'indigo';
  return 'blue';
}

const scopedRows = computed(() => {
  if (selectedPlanId.value === 'all') return objectiveAssignmentsStore.value;
  const objIds = new Set(scopedObjectives.value.map((o) => o.id));
  return objectiveAssignmentsStore.value.filter((a) => objIds.has(a.strategic_objective_id));
});

// Check SQL allocation rule: non-common objectives with active allocations must sum to 100%
const allocationGaps = computed(() => {
  const checked = new Set<number>();
  const gaps: Array<{ objectiveId: number; name: string; total: number }> = [];
  scopedRows.value.forEach((row) => {
    const objId = row.strategic_objective_id;
    if (checked.has(objId)) return;
    checked.add(objId);
    const obj = getObjectiveById(objId);
    if (!obj || obj.cascade_type === 'common') return;
    const hasAllocation = scopedRows.value.some(
      (r) => r.strategic_objective_id === objId && r.state === 'active' && r.assignment_state !== 'rejected' && r.allocation_percent !== null
    );
    if (!hasAllocation) return;
    const total = getObjectiveShareTotal(objId);
    if (total !== 100) {
      gaps.push({ objectiveId: objId, name: obj.name, total });
    }
  });
  return gaps;
});

const totalCount = computed(() => scopedRows.value.length);
const approvedCount = computed(() => scopedRows.value.filter((a) => a.assignment_state === 'approved').length);
const proposedCount = computed(() => scopedRows.value.filter((a) => a.assignment_state === 'proposed').length);

const filteredRows = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return scopedRows.value
    .filter((r) => {
      if (filterObjective.value && String(r.strategic_objective_id) !== filterObjective.value) return false;
      if (filterTargetType.value && getAssignmentTargetType(r) !== filterTargetType.value) return false;
      if (filterRole.value && r.role !== filterRole.value) return false;
      if (filterSignificance.value && (r.significance || '') !== filterSignificance.value) return false;
      if (filterStatus.value && r.assignment_state !== filterStatus.value) return false;
      if (filterState.value && r.state !== filterState.value) return false;
      if (q && !`${getObjectiveLabel(r.strategic_objective_id)} ${getTargetLabel(r)} ${r.note}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortKey.value === 'role') return a.role.localeCompare(b.role) * dir;
      if (sortKey.value === 'allocation') return ((a.allocation_percent ?? -1) - (b.allocation_percent ?? -1)) * dir;
      if (sortKey.value === 'significance') return (a.significance || '').localeCompare(b.significance || '') * dir;
      if (sortKey.value === 'period') return a.effective_from.localeCompare(b.effective_from) * dir;
      if (sortKey.value === 'status') return a.assignment_state.localeCompare(b.assignment_state) * dir;
      if (sortKey.value === 'state') return a.state.localeCompare(b.state) * dir;
      return getObjectiveLabel(a.strategic_objective_id).localeCompare(getObjectiveLabel(b.strategic_objective_id)) * dir;
    });
});

const pagedRows = computed(() =>
  filteredRows.value.slice((currentPage.value - 1) * perPage.value, currentPage.value * perPage.value)
);

const isAllSelected = computed(
  () => pagedRows.value.length > 0 && pagedRows.value.every((r) => selectedRowIds.value.includes(r.id))
);
const isPartialSelected = computed(
  () => pagedRows.value.some((r) => selectedRowIds.value.includes(r.id)) && !isAllSelected.value
);

function toggleSelectAll(checked: boolean) {
  const pageIds = new Set(pagedRows.value.map((r) => r.id));
  if (checked) {
    selectedRowIds.value = Array.from(new Set([...selectedRowIds.value, ...pageIds]));
  } else {
    selectedRowIds.value = selectedRowIds.value.filter((id) => !pageIds.has(id));
  }
}

function toggleRow(id: number, checked: boolean) {
  if (checked && !selectedRowIds.value.includes(id)) selectedRowIds.value.push(id);
  else if (!checked) selectedRowIds.value = selectedRowIds.value.filter((x) => x !== id);
}

function handleSort(key: string) {
  if (sortKey.value === key) sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  else {
    sortKey.value = key;
    sortOrder.value = 'asc';
  }
}

function handleToggleColumn(key: string) {
  const col = columns.value.find((c) => c.key === key);
  if (col && col.hideable !== false) col.visible = !col.visible;
}

function resetFilters() {
  selectedPlanId.value = 'all';
  searchQuery.value = '';
  filterObjective.value = '';
  filterTargetType.value = '';
  filterRole.value = '';
  filterSignificance.value = '';
  filterStatus.value = '';
  filterState.value = '';
}

// ─── Status & State Transitions ──────────────────────────────────────────────
function handleStatusTransition(row: StrategicObjectiveAssignmentRecord) {
  const allowedNext = ASSIGNMENT_STATE_TRANSITIONS[row.assignment_state] || [];
  openStatusModal({
    entityType: 'Cascade Assignment',
    entityName: `${getObjectiveLabel(row.strategic_objective_id)} -> ${getTargetLabel(row)}`,
    current: row.assignment_state,
    currentLabel: humanizeCode(row.assignment_state),
    currentColor: getAssignmentStateColor(row.assignment_state),
    options: [
      { value: row.assignment_state, label: humanizeCode(row.assignment_state), color: getAssignmentStateColor(row.assignment_state) },
      ...allowedNext.map((st) => ({
        value: st,
        label: humanizeCode(st),
        color: getAssignmentStateColor(st),
        requiresReason: st === 'rejected',
        reasonLabel: 'Rejection Note'
      }))
    ],
    onApply: (next, reason) => {
      const nextState = next as CascadeAssignmentState;
      row.assignment_state = nextState;
      if (nextState === 'approved') {
        row.approved_at = new Date().toISOString().slice(0, 10);
      } else {
        row.approved_at = null;
      }
      if (reason) row.note = reason;
      toast.success(`Assignment moved to ${humanizeCode(nextState)}.`);
    }
  });
}

function handleStateTransition(row: StrategicObjectiveAssignmentRecord) {
  openStateModal({
    entityType: 'Cascade Assignment',
    entityName: getTargetLabel(row),
    current: row.state,
    onApply: (next) => {
      row.state = next;
      toast.success(`Assignment is now ${next === 'active' ? 'Active' : 'Inactive'}.`);
    }
  });
}

async function toggleState(row: StrategicObjectiveAssignmentRecord) {
  if (row.state === 'active') {
    const ok = await confirmDeactivate({ entityType: 'Cascade Assignment', entityName: getTargetLabel(row) });
    if (!ok) return;
    row.state = 'inactive';
  } else {
    const ok = await confirmActivate({ entityType: 'Cascade Assignment', entityName: getTargetLabel(row) });
    if (!ok) return;
    row.state = 'active';
  }
  toast.success(`Assignment is now ${row.state === 'active' ? 'Active' : 'Inactive'}.`);
}

async function handleDelete(row: StrategicObjectiveAssignmentRecord) {
  if (row.assignment_state === 'approved') {
    toast.warning('Approved assignments cannot be deleted because cascaded scorecards may reference them.');
    return;
  }
  const ok = await confirmDelete({ entityType: 'Cascade Assignment', entityName: getTargetLabel(row), count: 1 });
  if (!ok) return;
  objectiveAssignmentsStore.value = objectiveAssignmentsStore.value.filter((a) => a.id !== row.id);
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== row.id);
  if (drawerItem.value?.id === row.id) drawerItem.value = null;
  toast.success('Deleted assignment.');
}

async function handleBulkDelete() {
  const removable = objectiveAssignmentsStore.value.filter(
    (a) => selectedRowIds.value.includes(a.id) && a.assignment_state !== 'approved'
  );
  if (!removable.length) {
    toast.warning('Approved assignments cannot be deleted.');
    return;
  }
  const ok = await confirmDelete({ entityType: 'Cascade Assignment', entityName: 'selected assignments', count: removable.length });
  if (!ok) return;
  const ids = new Set(removable.map((r) => r.id));
  objectiveAssignmentsStore.value = objectiveAssignmentsStore.value.filter((a) => !ids.has(a.id));
  selectedRowIds.value = [];
  toast.success(`Deleted ${removable.length} assignment(s).`);
}

// ─── Drawer & QuickCreateModal ───────────────────────────────────────────────
const drawerItem = ref<StrategicObjectiveAssignmentRecord | null>(null);
const isDrawerOpen = computed({
  get: () => drawerItem.value !== null,
  set: (v: boolean) => { if (!v) drawerItem.value = null; }
});

const showModal = ref(false);
const editingId = ref<number | null>(null);
const modalError = ref('');
const form = reactive({
  strategic_objective_id: '',
  target_type: 'unit' as AssignmentTargetType,
  organization_unit_id: '',
  scorecard_level_id: '',
  job_position_id: '',
  staff_category: '',
  role: 'lead' as AssignmentRole,
  allocation_percent: '',
  significance: '' as CascadeSignificance | '',
  effective_from: '',
  effective_to: '',
  note: ''
});

const selectedModalObj = computed(() =>
  strategicObjectivesStore.value.find((o) => String(o.id) === form.strategic_objective_id) || null
);

watch(
  () => form.target_type,
  (t) => {
    if (t !== 'unit') form.organization_unit_id = '';
    if (t !== 'scorecard_level') form.scorecard_level_id = '';
    if (t !== 'position') form.job_position_id = '';
    if (t !== 'staff_category') form.staff_category = '';
  }
);

function openCreate() {
  editingId.value = null;
  modalError.value = '';
  const firstObj = scopedObjectives.value[0];
  const firstPlan = firstObj ? strategicPlansStore.value.find((p) => p.id === firstObj.strategic_plan_id) : null;
  Object.assign(form, {
    strategic_objective_id: firstObj ? String(firstObj.id) : '',
    target_type: 'unit',
    organization_unit_id: '',
    scorecard_level_id: '',
    job_position_id: '',
    staff_category: '',
    role: 'lead',
    allocation_percent: '',
    significance: 'significant',
    effective_from: firstPlan?.period_start || new Date().toISOString().slice(0, 10),
    effective_to: '',
    note: ''
  });
  showModal.value = true;
}

function openEdit(row: StrategicObjectiveAssignmentRecord) {
  editingId.value = row.id;
  modalError.value = '';
  const tType = getAssignmentTargetType(row);
  Object.assign(form, {
    strategic_objective_id: String(row.strategic_objective_id),
    target_type: tType,
    organization_unit_id: row.organization_unit_id ? String(row.organization_unit_id) : '',
    scorecard_level_id: row.scorecard_level_id ? String(row.scorecard_level_id) : '',
    job_position_id: row.job_position_id ? String(row.job_position_id) : '',
    staff_category: row.staff_category || '',
    role: row.role,
    allocation_percent: row.allocation_percent !== null ? String(row.allocation_percent) : '',
    significance: row.significance || '',
    effective_from: row.effective_from,
    effective_to: row.effective_to || '',
    note: row.note || ''
  });
  showModal.value = true;
}

function saveModal() {
  modalError.value = '';
  const objId = Number(form.strategic_objective_id);
  if (!objId) {
    modalError.value = 'Objective is required.';
    return;
  }
  const unitId = form.target_type === 'unit' && form.organization_unit_id ? Number(form.organization_unit_id) : null;
  const lvlId = form.target_type === 'scorecard_level' && form.scorecard_level_id ? Number(form.scorecard_level_id) : null;
  const posId = form.target_type === 'position' && form.job_position_id ? Number(form.job_position_id) : null;
  const staffCat = form.target_type === 'staff_category' && form.staff_category ? form.staff_category : null;

  const targetCount = [unitId, lvlId, posId, staffCat].filter((v) => v !== null).length;
  if (targetCount !== 1) {
    modalError.value = 'Select exactly one assigned target for this row.';
    return;
  }
  if (!form.effective_from) {
    modalError.value = 'Effective from date is required.';
    return;
  }
  if (form.effective_to && form.effective_to < form.effective_from) {
    modalError.value = 'Effective to date must follow effective from date.';
    return;
  }
  const isCommon = selectedModalObj.value?.cascade_type === 'common';
  const alloc = !isCommon && form.allocation_percent !== '' ? Number(form.allocation_percent) : null;
  if (alloc !== null && (alloc < 0 || alloc > 100)) {
    modalError.value = 'Allocation percent must be between 0 and 100.';
    return;
  }

  const dup = objectiveAssignmentsStore.value.some(
    (a) =>
      a.id !== editingId.value &&
      a.strategic_objective_id === objId &&
      a.organization_unit_id === unitId &&
      a.scorecard_level_id === lvlId &&
      a.job_position_id === posId &&
      a.staff_category === staffCat &&
      a.effective_from === form.effective_from
  );
  if (dup) {
    modalError.value = 'An identical assignment already exists for that objective, target, and effective date.';
    return;
  }

  const obj = getObjectiveById(objId);
  const plan = obj ? strategicPlansStore.value.find((p) => p.id === obj.strategic_plan_id) : null;
  const existing = editingId.value ? objectiveAssignmentsStore.value.find((a) => a.id === editingId.value) : null;

  const payload: StrategicObjectiveAssignmentRecord = {
    id: existing ? existing.id : nextNumericId(objectiveAssignmentsStore.value),
    entity_id: plan?.entity_id ?? 20,
    strategic_objective_id: objId,
    organization_unit_id: unitId,
    scorecard_level_id: lvlId,
    job_position_id: posId,
    staff_category: staffCat,
    role: form.role,
    allocation_percent: alloc,
    significance: (form.significance || null) as CascadeSignificance | null,
    effective_from: form.effective_from,
    effective_to: form.effective_to || null,
    assignment_state: existing?.assignment_state ?? 'proposed',
    approved_at: existing?.approved_at ?? null,
    note: form.note.trim(),
    state: existing?.state ?? 'active'
  };

  if (existing) {
    const idx = objectiveAssignmentsStore.value.findIndex((a) => a.id === existing.id);
    if (idx !== -1) objectiveAssignmentsStore.value[idx] = payload;
    if (drawerItem.value?.id === existing.id) drawerItem.value = payload;
    toast.success('Updated cascade assignment.');
  } else {
    objectiveAssignmentsStore.value.unshift(payload);
    toast.success('Proposed cascade assignment.');
  }
  showModal.value = false;
}

function getActions(row: StrategicObjectiveAssignmentRecord): DropdownMenuItem[] {
  const items: DropdownMenuItem[] = [
    { key: 'view', label: 'View', icon: Eye, onClick: () => { drawerItem.value = row; } },
    { key: 'edit', label: 'Edit', icon: Edit2, onClick: () => openEdit(row) }
  ];
  if (row.assignment_state === 'proposed') {
    items.push(
      { key: 'div-a', divider: true },
      {
        key: 'approve',
        label: 'Approve',
        icon: Check,
        onClick: () => {
          row.assignment_state = 'approved';
          row.approved_at = new Date().toISOString().slice(0, 10);
          toast.success('Approved cascade assignment.');
        }
      },
      { key: 'reject', label: 'Reject', icon: X, onClick: () => handleStatusTransition(row) }
    );
  }
  items.push(
    { key: 'div-s', divider: true },
    {
      key: 'state',
      label: row.state === 'active' ? 'Deactivate' : 'Activate',
      icon: row.state === 'active' ? X : Check,
      onClick: () => toggleState(row)
    },
    { key: 'div-d', divider: true },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      disabled: row.assignment_state === 'approved',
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
      <MetricCard label="Assignments" :value="totalCount" subtext="Matrix allocations" :icon="GitBranch" iconTone="brand" :trailing-icon="true" :show-menu="false" />
      <MetricCard label="Approved" :value="approvedCount" subtext="Ready to cascade" :icon="CheckCircle2" iconTone="success" :trailing-icon="true" :show-menu="false" />
      <MetricCard label="Proposed" :value="proposedCount" subtext="Awaiting committee" :icon="Clock" iconTone="warning" :trailing-icon="true" :show-menu="false" />
      <MetricCard
        label="Allocation Gaps"
        :value="allocationGaps.length"
        subtext="Objectives != 100%"
        :icon="AlertTriangle"
        :iconTone="allocationGaps.length > 0 ? 'error' : 'success'"
        :trailing-icon="true"
        :show-menu="false"
      />
    </div>

    <!-- Alert banner strictly ON TOP of AppDataTable -->
    <BaseAlert
      v-if="allocationGaps.length > 0"
      type="subtle"
      status="warning"
      title="Objective allocations do not total 100%"
      :description="allocationGaps.map((g) => `${g.name} (${g.total}%)`).join(' · ')"
    >
      <template #title-badge>
        <BaseBadge color="warning" size="sm">{{ allocationGaps.length }} Gap(s)</BaseBadge>
      </template>
    </BaseAlert>

    <AppDataTable
      title="Cascade Assignments"
      subtitle="Committee matrix assigning strategic objectives to units, tiers, positions, or staff categories."
      searchPlaceholder="Search objective or target..."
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
          Create Assignment
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="d1-filter-grid">
          <FormSelect v-model="selectedPlanId" label="Strategic Plan" placeholder="Select Plan" :options="planOptions" :teleport="true" />
          <FormSelect v-model="filterObjective" label="Objective" placeholder="Select Objective" :options="objectiveOptions" :teleport="true" clearable />
          <FormSelect v-model="filterTargetType" label="Target Type" placeholder="Select Type" :options="assignmentTargetTypeOptions" :teleport="true" clearable />
          <FormSelect v-model="filterRole" label="Role" placeholder="Select Role" :options="assignmentRoleOptions" :teleport="true" clearable />
          <FormSelect v-model="filterSignificance" label="Significance" placeholder="Select Level" :options="cascadeSignificanceOptions" :teleport="true" clearable />
          <FormSelect v-model="filterStatus" label="Status" placeholder="Select Status" :options="cascadeAssignmentStateOptions" :teleport="true" clearable />
          <FormSelect v-model="filterState" label="State" placeholder="Select State" :options="stateFilterOptions" :teleport="true" clearable />
        </div>
      </template>

      <div class="d1-table-wrap">
        <table class="d1-table">
          <thead>
            <tr>
              <th class="d1-th-lead d1-th-sortable" @click="handleSort('objective')">
                <div class="d1-lead-wrap">
                  <div @click.stop>
                    <FormCheckbox :modelValue="isAllSelected" :indeterminate="isPartialSelected" size="sm" @update:modelValue="(v) => toggleSelectAll(Boolean(v))" />
                  </div>
                  <span class="d1-th-inner">
                    Objective
                    <ArrowUp v-if="sortKey === 'objective' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                    <ArrowDown v-else-if="sortKey === 'objective' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                  </span>
                </div>
              </th>
              <th v-if="isColVisible('target')">Assigned Target</th>
              <th v-if="isColVisible('role')" class="d1-th-sortable" @click="handleSort('role')">
                <span class="d1-th-inner">
                  Role
                  <ArrowUp v-if="sortKey === 'role' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'role' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('allocation')" class="d1-th-sortable" @click="handleSort('allocation')">
                <span class="d1-th-inner">
                  Allocation
                  <ArrowUp v-if="sortKey === 'allocation' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'allocation' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('significance')" class="d1-th-sortable" @click="handleSort('significance')">
                <span class="d1-th-inner">
                  Significance
                  <ArrowUp v-if="sortKey === 'significance' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'significance' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('period')" class="d1-th-sortable" @click="handleSort('period')">
                <span class="d1-th-inner">
                  Effective Period
                  <ArrowUp v-if="sortKey === 'period' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'period' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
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
            <tr v-if="!pagedRows.length"><td :colspan="visibleColCount" class="d1-empty-row">No cascade assignments match the current filters.</td></tr>
            <tr v-for="row in pagedRows" :key="row.id" class="d1-row-clickable" @click="drawerItem = row">
              <td class="d1-td-lead" @click.stop>
                <div class="d1-lead-wrap">
                  <FormCheckbox :modelValue="selectedRowIds.includes(row.id)" size="sm" @update:modelValue="(v) => toggleRow(row.id, Boolean(v))" />
                  <div class="d1-cell-stack">
                    <span class="d1-cell-primary d1-cell-primary--link" @click="drawerItem = row">{{ getObjectiveLabel(row.strategic_objective_id) }}</span>
                    <span class="d1-cell-sub">{{ getObjectiveById(row.strategic_objective_id)?.code }} · {{ getD1EntityName(row.entity_id) }}</span>
                  </div>
                </div>
              </td>
              <td v-if="isColVisible('target')">
                <div class="d1-cell-stack">
                  <span class="d1-cell-primary">{{ getTargetLabel(row) }}</span>
                  <span class="d1-cell-sub">{{ getTargetTypeLabel(getAssignmentTargetType(row)) }}</span>
                </div>
              </td>
              <td v-if="isColVisible('role')"><BaseBadge :color="getRoleColor(row.role)" size="sm">{{ humanizeCode(row.role) }}</BaseBadge></td>
              <td v-if="isColVisible('allocation')" class="d1-tabular">{{ row.allocation_percent !== null ? `${row.allocation_percent}%` : 'Common' }}</td>
              <td v-if="isColVisible('significance')">{{ row.significance ? humanizeCode(row.significance) : '—' }}</td>
              <td v-if="isColVisible('period')" class="d1-tabular">{{ row.effective_to ? formatDisplayDateRange(row.effective_from, row.effective_to) : `${formatDisplayDate(row.effective_from)} – Open` }}</td>
              <td v-if="isColVisible('status')" @click.stop>
                <BaseBadge clickable :color="getAssignmentStateColor(row.assignment_state)" size="sm" :dot="true" @click="handleStatusTransition(row)">
                  {{ humanizeCode(row.assignment_state) }}
                </BaseBadge>
              </td>
              <td v-if="isColVisible('state')" @click.stop>
                <BaseBadge clickable :color="row.state === 'active' ? 'success' : 'gray'" size="sm" @click="handleStateTransition(row)">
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
      @selectAll="selectedRowIds = filteredRows.map((r) => r.id)"
      @clear="selectedRowIds = []"
      @delete="handleBulkDelete"
    />

    <!-- INSPECTION DRAWER -->
    <BaseDrawer v-model:show="isDrawerOpen" position="right" width="640px" :title="drawerItem ? getObjectiveLabel(drawerItem.strategic_objective_id) : ''">
      <div v-if="drawerItem" class="d1-drawer-stack">
        <div class="d1-kv-grid">
          <div class="d1-kv-item"><span class="d1-kv-label">Strategic Plan</span><span class="d1-kv-value">{{ getStrategicPlanName(getObjectiveById(drawerItem.strategic_objective_id)?.strategic_plan_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Entity</span><span class="d1-kv-value">{{ getD1EntityName(drawerItem.entity_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Status</span><BaseBadge :color="getAssignmentStateColor(drawerItem.assignment_state)" size="sm" :dot="true">{{ humanizeCode(drawerItem.assignment_state) }}</BaseBadge></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Target Type</span><span class="d1-kv-value">{{ getTargetTypeLabel(getAssignmentTargetType(drawerItem)) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Assigned Target</span><span class="d1-kv-value">{{ getTargetLabel(drawerItem) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Role</span><BaseBadge :color="getRoleColor(drawerItem.role)" size="sm">{{ humanizeCode(drawerItem.role) }}</BaseBadge></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Allocation</span><span class="d1-kv-value d1-tabular">{{ drawerItem.allocation_percent !== null ? `${drawerItem.allocation_percent}%` : 'Common (shared)' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Significance</span><span class="d1-kv-value">{{ drawerItem.significance ? humanizeCode(drawerItem.significance) : '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Approved At</span><span class="d1-kv-value d1-tabular">{{ drawerItem.approved_at ? formatDisplayDate(drawerItem.approved_at) : '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Effective From</span><span class="d1-kv-value d1-tabular">{{ formatDisplayDate(drawerItem.effective_from) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Effective To</span><span class="d1-kv-value d1-tabular">{{ drawerItem.effective_to ? formatDisplayDate(drawerItem.effective_to) : 'Open' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">State</span><BaseBadge :color="drawerItem.state === 'active' ? 'success' : 'gray'" size="sm">{{ drawerItem.state === 'active' ? 'Active' : 'Inactive' }}</BaseBadge></div>
        </div>

        <div v-if="drawerItem.note" class="d1-subcard">
          <span class="d1-kv-label">Committee Remark</span>
          <p class="d1-hero-sub" style="margin: 0">{{ drawerItem.note }}</p>
        </div>
      </div>

      <template #footer>
        <div v-if="drawerItem" class="d1-drawer-footer">
          <AppButton v-if="drawerItem.assignment_state === 'proposed'" variant="secondary-gray" size="md" @click="handleStatusTransition(drawerItem)">Review Status</AppButton>
          <AppButton variant="primary" size="md" @click="openEdit(drawerItem)">Edit</AppButton>
        </div>
      </template>
    </BaseDrawer>

    <!-- CREATE / EDIT MODAL -->
    <QuickCreateModal
      v-model:show="showModal"
      :title="editingId ? 'Edit Cascade Assignment' : 'Create Cascade Assignment'"
      width="md"
      :show-expand-button="false"
      @save="saveModal"
      @cancel="showModal = false"
    >
      <div class="d1-modal-stack">
        <BaseAlert v-if="modalError" type="subtle" status="error" :title="modalError" />
        <div class="d1-modal-grid">
          <FormSelect v-model="form.strategic_objective_id" label="Objective" placeholder="Select Objective" :options="allObjectiveOptions" :teleport="true" required class="d1-span-2" />
          <FormSelect v-model="form.target_type" label="Target Type" placeholder="Select Type" :options="assignmentTargetTypeOptions" :teleport="true" required />
          <FormSelect v-if="form.target_type === 'unit'" v-model="form.organization_unit_id" label="Organization Unit" placeholder="Select Unit" :options="unitOptions" :teleport="true" required />
          <FormSelect v-else-if="form.target_type === 'scorecard_level'" v-model="form.scorecard_level_id" label="Scorecard Level" placeholder="Select Level" :options="scorecardLevelOptions" :teleport="true" required />
          <FormSelect v-else-if="form.target_type === 'position'" v-model="form.job_position_id" label="Job Position" placeholder="Select Position" :options="positionOptions" :teleport="true" required />
          <FormSelect v-else v-model="form.staff_category" label="Staff Category" placeholder="Select Category" :options="staffCategoryOptions" :teleport="true" required />
          <FormSelect v-model="form.role" label="Role" placeholder="Select Role" :options="assignmentRoleOptions" :teleport="true" required />
          <FormInput
            v-model="form.allocation_percent"
            type="number"
            label="Allocation (%)"
            :disabled="selectedModalObj?.cascade_type === 'common'"
          />
          <FormSelect v-model="form.significance" label="Significance" placeholder="Select Level" :options="cascadeSignificanceOptions" :teleport="true" clearable />
          <FormInput v-model="form.effective_from" type="date" label="Effective From" required />
          <FormInput v-model="form.effective_to" type="date" label="Effective To" />
          <FormInput v-model="form.note" label="Committee Note" class="d1-span-2" />
        </div>
      </div>
    </QuickCreateModal>
  </div>
</template>

<style scoped src="./d1Styles.css"></style>
