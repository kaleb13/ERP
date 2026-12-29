<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import {
  Plus,
  MoreVertical,
  Eye,
  Edit2,
  Trash2,
  Check,
  X,
  ArrowUp,
  ArrowDown,
  ShieldCheck,
  Users,
  Building2,
  CheckCircle2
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
  d1CommitteesCatalog,
  d1UnitsCatalog,
  getD1CommitteeName,
  getD1EntityName,
  getD1EntityOptions,
  getD1UnitName,
  humanizeCode,
  nextNumericId,
  stateFilterOptions
} from './d1Shared';
import {
  mandatesStore,
  mandateRoleOptions,
  mandateHolderTypeOptions,
  evaluationSubjectOptions,
  type PerformanceMandateRecord,
  type MandateRole,
  type MandateHolderType,
  type EvaluationSubject
} from './mandatesData';

const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStateModal } = useStatusTransitionModal();

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Mandates' }];

const searchQuery = ref('');
const filterEntity = ref('');
const filterRole = ref('');
const filterHolderType = ref('');
const filterState = ref('');
const sortKey = ref('role');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);

watch([searchQuery, filterEntity, filterRole, filterHolderType, filterState], () => {
  currentPage.value = 1;
});

const columns = ref<ColumnDef[]>([
  { key: 'holder', label: 'Holder', visible: true, sortable: true, hideable: false },
  { key: 'role', label: 'Mandate Role', visible: true, sortable: true },
  { key: 'entity', label: 'Entity', visible: true, sortable: false },
  { key: 'scope', label: 'Unit Scope', visible: true, sortable: false },
  { key: 'subject', label: 'Subject', visible: true, sortable: false },
  { key: 'effective', label: 'Effective', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: true, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'holder', label: 'Holder' },
  { key: 'role', label: 'Mandate Role' },
  { key: 'effective', label: 'Effective Date' },
  { key: 'state', label: 'State' }
];

const isColVisible = (key: string) => columns.value.find((c) => c.key === key)?.visible ?? true;
const visibleColCount = computed(() => columns.value.filter((c) => c.visible).length);

const activeFilterCount = computed(() =>
  [filterEntity.value, filterRole.value, filterHolderType.value, filterState.value].filter(Boolean).length
);

const totalCount = computed(() => mandatesStore.value.length);
const committeeHeldCount = computed(() => mandatesStore.value.filter((m) => m.committee_id !== null).length);
const unitHeldCount = computed(() => mandatesStore.value.filter((m) => m.organization_unit_id !== null).length);
const activeCount = computed(() => mandatesStore.value.filter((m) => m.state === 'active').length);

function getHolderType(row: PerformanceMandateRecord): MandateHolderType {
  return row.committee_id !== null ? 'committee' : 'organization_unit';
}

function getHolderName(row: PerformanceMandateRecord): string {
  return row.committee_id !== null
    ? getD1CommitteeName(row.committee_id)
    : getD1UnitName(row.organization_unit_id);
}

function getScopeLabel(row: PerformanceMandateRecord): string {
  return row.scope_organization_unit_id ? getD1UnitName(row.scope_organization_unit_id) : 'Whole Entity';
}

function supportsSubjectNarrowing(role: MandateRole | ''): boolean {
  return role === 'evaluation' || role === 'result_approval';
}

const filteredRows = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return mandatesStore.value
    .filter((r) => {
      if (filterEntity.value && String(r.entity_id) !== filterEntity.value) return false;
      if (filterRole.value && r.mandate_role !== filterRole.value) return false;
      if (filterHolderType.value && getHolderType(r) !== filterHolderType.value) return false;
      if (filterState.value && r.state !== filterState.value) return false;
      if (
        q &&
        !`${getHolderName(r)} ${humanizeCode(r.mandate_role)} ${getD1EntityName(r.entity_id)} ${getScopeLabel(r)}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortKey.value === 'holder') return getHolderName(a).localeCompare(getHolderName(b)) * dir;
      if (sortKey.value === 'effective') return a.effective_from.localeCompare(b.effective_from) * dir;
      if (sortKey.value === 'state') return a.state.localeCompare(b.state) * dir;
      return a.mandate_role.localeCompare(b.mandate_role) * dir;
    });
});

const pagedRows = computed(() =>
  filteredRows.value.slice((currentPage.value - 1) * perPage.value, currentPage.value * perPage.value)
);

const isAllPageSelected = computed(
  () => pagedRows.value.length > 0 && pagedRows.value.every((r) => selectedRowIds.value.includes(r.id))
);
const isPagePartial = computed(
  () => !isAllPageSelected.value && pagedRows.value.some((r) => selectedRowIds.value.includes(r.id))
);

function toggleSelectAll(checked: boolean) {
  selectedRowIds.value = checked ? pagedRows.value.map((r) => r.id) : [];
}

function selectAllFiltered() {
  selectedRowIds.value = filteredRows.value.map((r) => r.id);
}

function toggleRow(id: number, checked: boolean) {
  if (checked && !selectedRowIds.value.includes(id)) selectedRowIds.value.push(id);
  else if (!checked) selectedRowIds.value = selectedRowIds.value.filter((x) => x !== id);
}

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
  filterRole.value = '';
  filterHolderType.value = '';
  filterState.value = '';
}

// Inspection Drawer
const drawerMandate = ref<PerformanceMandateRecord | null>(null);
const isDrawerOpen = computed({
  get: () => drawerMandate.value !== null,
  set: (v: boolean) => { if (!v) drawerMandate.value = null; }
});

// QuickCreateModal (<= 10 required fields, zero Code, zero FormTextarea, working @cancel)
const showModal = ref(false);
const editingId = ref<number | null>(null);
const modalError = ref('');
const fieldErrors = reactive<Record<string, string>>({});

const form = reactive({
  entity_id: '',
  mandate_role: '' as MandateRole | '',
  holder_type: 'committee' as MandateHolderType,
  committee_id: '',
  organization_unit_id: '',
  scope_organization_unit_id: '',
  subject_type: '' as EvaluationSubject | '',
  effective_from: '',
  effective_to: ''
});

const committeeOptions = computed(() =>
  d1CommitteesCatalog
    .filter((c) => !form.entity_id || String(c.entity_id) === form.entity_id)
    .map((c) => ({ value: String(c.id), label: c.name }))
);

const unitOptions = computed(() =>
  d1UnitsCatalog
    .filter((u) => !form.entity_id || String(u.entity_id) === form.entity_id)
    .map((u) => ({ value: String(u.id), label: u.name }))
);

function clearErrors() {
  modalError.value = '';
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
}

function openCreate() {
  editingId.value = null;
  clearErrors();
  Object.assign(form, {
    entity_id: '',
    mandate_role: '',
    holder_type: 'committee',
    committee_id: '',
    organization_unit_id: '',
    scope_organization_unit_id: '',
    subject_type: '',
    effective_from: '',
    effective_to: ''
  });
  showModal.value = true;
}

function openEdit(row: PerformanceMandateRecord) {
  drawerMandate.value = null;
  editingId.value = row.id;
  clearErrors();
  Object.assign(form, {
    entity_id: String(row.entity_id),
    mandate_role: row.mandate_role,
    holder_type: getHolderType(row),
    committee_id: row.committee_id ? String(row.committee_id) : '',
    organization_unit_id: row.organization_unit_id ? String(row.organization_unit_id) : '',
    scope_organization_unit_id: row.scope_organization_unit_id ? String(row.scope_organization_unit_id) : '',
    subject_type: row.subject_type || '',
    effective_from: row.effective_from,
    effective_to: row.effective_to || ''
  });
  showModal.value = true;
}

function hasOverlap(candidate: PerformanceMandateRecord): boolean {
  const cStart = candidate.effective_from;
  const cEnd = candidate.effective_to || '9999-12-31';
  return mandatesStore.value.some((m) => {
    if (m.id === candidate.id || m.state !== 'active') return false;
    if (
      m.entity_id !== candidate.entity_id ||
      m.mandate_role !== candidate.mandate_role ||
      m.scope_organization_unit_id !== candidate.scope_organization_unit_id ||
      m.subject_type !== candidate.subject_type
    ) {
      return false;
    }
    const mStart = m.effective_from;
    const mEnd = m.effective_to || '9999-12-31';
    return cStart <= mEnd && mStart <= cEnd;
  });
}

function saveMandate() {
  clearErrors();
  if (!form.entity_id) fieldErrors.entity_id = 'Entity is required.';
  if (!form.mandate_role) fieldErrors.mandate_role = 'Mandate role is required.';
  if (form.holder_type === 'committee' && !form.committee_id) {
    fieldErrors.committee_id = 'Committee is required.';
  }
  if (form.holder_type === 'organization_unit' && !form.organization_unit_id) {
    fieldErrors.organization_unit_id = 'Unit is required.';
  }
  if (!form.effective_from) fieldErrors.effective_from = 'Effective date is required.';
  if (form.effective_to && form.effective_from && form.effective_to < form.effective_from) {
    fieldErrors.effective_to = 'End date must be on or after start date.';
  }
  if (Object.keys(fieldErrors).length) {
    modalError.value = 'Complete all required mandate fields before saving.';
    return;
  }

  const id = editingId.value ?? nextNumericId(mandatesStore.value);
  const prev = mandatesStore.value.find((m) => m.id === id);
  const rec: PerformanceMandateRecord = {
    id,
    entity_id: Number(form.entity_id),
    mandate_role: form.mandate_role as MandateRole,
    committee_id: form.holder_type === 'committee' ? Number(form.committee_id) : null,
    organization_unit_id: form.holder_type === 'organization_unit' ? Number(form.organization_unit_id) : null,
    scope_organization_unit_id: form.scope_organization_unit_id ? Number(form.scope_organization_unit_id) : null,
    subject_type: supportsSubjectNarrowing(form.mandate_role) && form.subject_type ? (form.subject_type as EvaluationSubject) : null,
    effective_from: form.effective_from,
    effective_to: form.effective_to || null,
    state: prev?.state ?? 'active'
  };

  if (hasOverlap(rec)) {
    modalError.value = 'An active mandate already exists for the same entity, role, unit scope, subject, and date range.';
    return;
  }

  const idx = mandatesStore.value.findIndex((m) => m.id === id);
  if (idx >= 0) mandatesStore.value[idx] = rec;
  else mandatesStore.value.unshift(rec);
  showModal.value = false;
  toast.success(editingId.value ? 'Mandate updated.' : 'Mandate created.');
}

function handleOpenStateTransition(row: PerformanceMandateRecord) {
  openStateModal({
    entityType: 'Mandate',
    entityName: `${humanizeCode(row.mandate_role)} — ${getHolderName(row)}`,
    current: row.state,
    onApply: (nextState) => {
      row.state = nextState;
      toast.success(`Mandate is now ${nextState === 'active' ? 'Active' : 'Inactive'}.`);
    }
  });
}

async function toggleState(row: PerformanceMandateRecord) {
  const name = `${humanizeCode(row.mandate_role)} (${getHolderName(row)})`;
  const ok =
    row.state === 'active'
      ? await confirmDeactivate({ entityType: 'Mandate', entityName: name })
      : await confirmActivate({ entityType: 'Mandate', entityName: name });
  if (!ok) return;
  row.state = row.state === 'active' ? 'inactive' : 'active';
  toast.success(`Mandate is now ${row.state === 'active' ? 'Active' : 'Inactive'}.`);
}

async function handleDelete(row: PerformanceMandateRecord) {
  const ok = await confirmDelete({
    entityType: 'Mandate',
    entityName: `${humanizeCode(row.mandate_role)} (${getHolderName(row)})`,
    count: 1
  });
  if (!ok) return;
  mandatesStore.value = mandatesStore.value.filter((m) => m.id !== row.id);
  selectedRowIds.value = selectedRowIds.value.filter((x) => x !== row.id);
  toast.success('Mandate deleted.');
}

async function handleBulkDelete() {
  const ids = new Set(selectedRowIds.value);
  const ok = await confirmDelete({ entityType: 'Mandate', entityName: 'selected mandates', count: ids.size });
  if (!ok) return;
  mandatesStore.value = mandatesStore.value.filter((m) => !ids.has(m.id));
  selectedRowIds.value = [];
  toast.success(`Deleted ${ids.size} mandate(s).`);
}

function getActions(row: PerformanceMandateRecord): DropdownMenuItem[] {
  return [
    { key: 'view', label: 'View', icon: Eye, onClick: () => { drawerMandate.value = row; } },
    { key: 'edit', label: 'Edit', icon: Edit2, onClick: () => openEdit(row) },
    { key: 'div-state', divider: true },
    { key: 'state', label: row.state === 'active' ? 'Deactivate' : 'Activate', icon: row.state === 'active' ? X : Check, onClick: () => toggleState(row) },
    { key: 'div-del', divider: true },
    { key: 'delete', label: 'Delete', icon: Trash2, destructive: true, onClick: () => handleDelete(row) }
  ];
}
</script>

<template>
  <div class="d1-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- 4 Operational MetricCards with distinct semantic iconTones -->
    <div class="d1-metrics-grid">
      <MetricCard label="Total Mandates" :value="totalCount" subtext="Standing role bindings" :icon="ShieldCheck" iconTone="brand" :trailing-icon="true" :show-menu="false" />
      <MetricCard label="Committee Held" :value="committeeHeldCount" subtext="Core governance bodies" :icon="Users" iconTone="indigo" :trailing-icon="true" :show-menu="false" />
      <MetricCard label="Unit Held" :value="unitHeldCount" subtext="Org unit delegates" :icon="Building2" iconTone="info" :trailing-icon="true" :show-menu="false" />
      <MetricCard label="Active" :value="activeCount" subtext="Currently enforced" :icon="CheckCircle2" iconTone="success" :trailing-icon="true" :show-menu="false" />
    </div>

    <AppDataTable
      title="Performance Mandates"
      subtitle="Standing PMS roles assigned to committees or units across effective date ranges."
      searchPlaceholder="Search mandate..."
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
        <AppButton variant="primary" size="md" @click="openCreate">
          <template #icon-left><Plus :size="15" /></template>
          Create Mandate
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="d1-filter-grid">
          <FormEntitySelect v-model="filterEntity" label="Entity" placeholder="Select Entity" :options="getD1EntityOptions()" :ignore-permission-lock="true" :teleport="true" clearable />
          <FormSelect v-model="filterRole" label="Mandate Role" placeholder="Select Role" :options="mandateRoleOptions" :teleport="true" clearable />
          <FormSelect v-model="filterHolderType" label="Holder Type" placeholder="Select Type" :options="mandateHolderTypeOptions" :teleport="true" clearable />
          <FormSelect v-model="filterState" label="State" placeholder="Select State" :options="stateFilterOptions" :teleport="true" clearable />
        </div>
      </template>

      <div class="d1-table-wrap">
        <table class="d1-table">
          <thead>
            <tr>
              <th class="th-checkbox">
                <FormCheckbox :modelValue="isAllPageSelected" :indeterminate="isPagePartial" size="sm" @update:modelValue="(v) => toggleSelectAll(Boolean(v))" />
              </th>
              <th class="th-row-num">#</th>
              <th class="d1-th-lead d1-th-sortable" @click="handleSort('holder')">
                <div class="d1-lead-wrap">
                  <span class="d1-th-inner">
                    Holder
                    <ArrowUp v-if="sortKey === 'holder' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                    <ArrowDown v-else-if="sortKey === 'holder' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                  </span>
                </div>
              </th>
              <th v-if="isColVisible('role')" class="d1-th-sortable" @click="handleSort('role')">
                <span class="d1-th-inner">
                  Mandate Role
                  <ArrowUp v-if="sortKey === 'role' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'role' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('entity')">Entity</th>
              <th v-if="isColVisible('scope')">Unit Scope</th>
              <th v-if="isColVisible('subject')">Subject</th>
              <th v-if="isColVisible('effective')" class="d1-th-sortable" @click="handleSort('effective')">
                <span class="d1-th-inner">
                  Effective
                  <ArrowUp v-if="sortKey === 'effective' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'effective' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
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
              <td :colspan="visibleColCount + 2" class="d1-empty-row">No mandates match the current filters.</td>
            </tr>
            <tr v-for="(row, rowIndex) in pagedRows" :key="row.id" class="d1-row-clickable" @click="drawerMandate = row">
              <td class="td-checkbox" @click.stop>
                <FormCheckbox :modelValue="selectedRowIds.includes(row.id)" size="sm" @update:modelValue="(v) => toggleRow(row.id, Boolean(v))" />
              </td>
              <td class="td-row-num tabular-nums">{{ (currentPage - 1) * perPage + rowIndex + 1 }}</td>
              <td class="d1-td-lead" @click.stop>
                <div class="d1-lead-wrap">
                  <div class="d1-cell-stack">
                    <span class="d1-cell-primary d1-cell-primary--link" @click="drawerMandate = row">{{ getHolderName(row) }}</span>
                    <span class="d1-cell-sub">{{ humanizeCode(getHolderType(row)) }}</span>
                  </div>
                </div>
              </td>
              <td v-if="isColVisible('role')">
                <BaseBadge color="indigo" size="sm">{{ humanizeCode(row.mandate_role) }}</BaseBadge>
              </td>
              <td v-if="isColVisible('entity')">{{ getD1EntityName(row.entity_id) }}</td>
              <td v-if="isColVisible('scope')">{{ getScopeLabel(row) }}</td>
              <td v-if="isColVisible('subject')">{{ row.subject_type ? humanizeCode(row.subject_type) : 'All Subjects' }}</td>
              <td v-if="isColVisible('effective')" class="d1-tabular">
                {{ row.effective_to ? formatDisplayDateRange(row.effective_from, row.effective_to) : formatDisplayDate(row.effective_from) }}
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
      @selectAll="selectAllFiltered"
      @clear="selectedRowIds = []"
      @delete="handleBulkDelete"
    />

    <!-- Right Slide-Over Inspection Drawer -->
    <BaseDrawer
      v-model:show="isDrawerOpen"
      position="right"
      width="640px"
      :title="drawerMandate ? humanizeCode(drawerMandate.mandate_role) : ''"
    >
      <div v-if="drawerMandate" class="d1-drawer-stack">
        <div class="d1-kv-grid">
          <div class="d1-kv-item"><span class="d1-kv-label">Entity</span><span class="d1-kv-value">{{ getD1EntityName(drawerMandate.entity_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Holder Type</span><BaseBadge color="blue" size="sm">{{ humanizeCode(getHolderType(drawerMandate)) }}</BaseBadge></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Holder</span><span class="d1-kv-value">{{ getHolderName(drawerMandate) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Unit Scope</span><span class="d1-kv-value">{{ getScopeLabel(drawerMandate) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Subject Filter</span><span class="d1-kv-value">{{ drawerMandate.subject_type ? humanizeCode(drawerMandate.subject_type) : 'All Subjects' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">State</span><BaseBadge :color="drawerMandate.state === 'active' ? 'success' : 'gray'" size="sm">{{ drawerMandate.state === 'active' ? 'Active' : 'Inactive' }}</BaseBadge></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Effective From</span><span class="d1-kv-value d1-tabular">{{ formatDisplayDate(drawerMandate.effective_from) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Effective To</span><span class="d1-kv-value d1-tabular">{{ drawerMandate.effective_to ? formatDisplayDate(drawerMandate.effective_to) : 'Current' }}</span></div>
        </div>
        <div class="d1-subcard">
          <span class="d1-kv-label">Resolution Rule</span>
          <p class="d1-hero-sub" style="margin: 0">
            Resolves to the nearest ancestor unit scope effective on the action date. Assigning a new holder closes the prior overlapping row.
          </p>
        </div>
      </div>

      <template #footer>
        <div class="d1-drawer-footer">
          <AppButton v-if="drawerMandate" variant="primary" size="md" @click="openEdit(drawerMandate)">
            Edit Mandate
          </AppButton>
        </div>
      </template>
    </BaseDrawer>

    <!-- QuickCreateModal (<= 10 required fields, zero Code, zero FormTextarea, working @cancel) -->
    <QuickCreateModal
      v-model:show="showModal"
      :title="editingId ? 'Edit Mandate' : 'Create Mandate'"
      save-label="Save"
      :show-expand-button="false"
      width="md"
      @save="saveMandate"
      @cancel="showModal = false"
    >
      <div class="d1-modal-stack">
        <BaseAlert
          v-if="modalError"
          type="subtle"
          status="error"
          title="Cannot Save Mandate"
          :description="modalError"
        />

        <div class="d1-modal-grid">
          <FormEntitySelect
            v-model="form.entity_id"
            label="Entity"
            placeholder="Select Entity"
            :options="getD1EntityOptions()"
            :teleport="true"
            required
            :error="fieldErrors.entity_id"
            @update:modelValue="form.committee_id = ''; form.organization_unit_id = ''; form.scope_organization_unit_id = ''; clearErrors()"
          />
          <FormSelect
            v-model="form.mandate_role"
            label="Mandate Role"
            placeholder="Select Role"
            :options="mandateRoleOptions"
            :teleport="true"
            required
            :error="fieldErrors.mandate_role"
            @update:modelValue="if (!supportsSubjectNarrowing(form.mandate_role)) form.subject_type = ''; clearErrors()"
          />
          <FormSelect
            v-model="form.holder_type"
            label="Holder Type"
            placeholder="Select Type"
            :options="mandateHolderTypeOptions"
            :teleport="true"
            required
            @update:modelValue="form.committee_id = ''; form.organization_unit_id = ''; clearErrors()"
          />
          <FormSelect
            v-if="form.holder_type === 'committee'"
            v-model="form.committee_id"
            label="Committee"
            placeholder="Select Committee"
            :options="committeeOptions"
            :teleport="true"
            required
            :error="fieldErrors.committee_id"
          />
          <FormSelect
            v-else
            v-model="form.organization_unit_id"
            label="Unit"
            placeholder="Select Unit"
            :options="unitOptions"
            :teleport="true"
            required
            :error="fieldErrors.organization_unit_id"
          />
          <FormSelect
            v-model="form.scope_organization_unit_id"
            label="Unit Scope"
            placeholder="Select Scope"
            :options="unitOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-if="supportsSubjectNarrowing(form.mandate_role)"
            v-model="form.subject_type"
            label="Subject"
            placeholder="Select Subject"
            :options="evaluationSubjectOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormInput v-model="form.effective_from" type="date" label="Effective From" required :error="fieldErrors.effective_from" />
          <FormInput v-model="form.effective_to" type="date" label="Effective To" :error="fieldErrors.effective_to" />
        </div>
      </div>
    </QuickCreateModal>
  </div>
</template>

<style scoped src="./d1Styles.css"></style>
