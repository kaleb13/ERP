<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  ArrowDown,
  ArrowUp,
  Building2,
  Check,
  CheckCircle2,
  Edit2,
  GitBranch,
  Layers,
  Monitor,
  MoreVertical,
  Plus,
  Store,
  Trash2,
  X
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../components/common/tables/AppDataTable.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import { useConfirmModal } from '../../composables/useConfirmDelete';
import { useToast } from '../../composables/useToast';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import {
  entityIconOptions,
  entityTypesStore,
  stripHtml,
  type EntityTypeRecord
} from './companySetupData';

const { toast } = useToast();
const { openStateModal } = useStatusTransitionModal();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmModal();

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Entity Types' }];

const iconMap: Record<string, any> = {
  Building2,
  Layers,
  GitBranch,
  Store,
  Monitor
};

// ── KPI Metrics ──────────────────────────────────────────────────────────────
const totalCount = computed(() => entityTypesStore.value.length);
const activeCount = computed(
  () => entityTypesStore.value.filter((t) => t.state === 'active').length
);
const rootCount = computed(
  () => entityTypesStore.value.filter((t) => t.parent_id === null).length
);
const childLevelCount = computed(
  () => entityTypesStore.value.filter((t) => t.parent_id !== null).length
);

// ── Filters, Sort, Columns, Pagination ───────────────────────────────────────
const searchQuery = ref('');
const filterParent = ref('');
const filterState = ref('');
const currentSort = ref('name');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);

const sortOptions: SortOption[] = [
  { key: 'name', label: 'Name' },
  { key: 'parent', label: 'Parent Type' },
  { key: 'state', label: 'State' }
];

const tableColumns = ref<ColumnDef[]>([
  { key: 'name', label: 'Entity Type', visible: true, sortable: true, hideable: false },
  { key: 'description', label: 'Description', visible: true },
  { key: 'parent', label: 'Parent Type', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: true, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, hideable: false }
]);

const visibleColumnCount = computed(
  () => tableColumns.value.filter((c) => c.visible !== false).length
);

const isColVisible = (key: string) =>
  tableColumns.value.find((c) => c.key === key)?.visible !== false;

const handleToggleColumn = (key: string) => {
  const col = tableColumns.value.find((c) => c.key === key);
  if (col && col.hideable !== false) col.visible = !col.visible;
};

const handleSortColumn = (key: string) => {
  if (currentSort.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    currentSort.value = key;
    sortOrder.value = 'asc';
  }
};

const activeFilterCount = computed(
  () => [filterParent.value, filterState.value].filter(Boolean).length
);

const resetFilters = () => {
  filterParent.value = '';
  filterState.value = '';
  currentPage.value = 1;
};

watch([searchQuery, filterParent, filterState], () => {
  currentPage.value = 1;
});

const getParentName = (parentId: number | null) => {
  if (!parentId) return 'Root Level';
  return entityTypesStore.value.find((t) => t.id === parentId)?.name ?? 'Root Level';
};

const parentFilterOptions = computed(() => [
  { value: '', label: 'All Parents' },
  { value: 'root', label: 'Root Level' },
  ...entityTypesStore.value.map((t) => ({ value: String(t.id), label: t.name }))
]);

const filteredTypes = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const list = entityTypesStore.value.filter((row) => {
    if (q) {
      const hay = `${row.name} ${row.code} ${stripHtml(row.description)} ${getParentName(row.parent_id)}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (filterParent.value === 'root' && row.parent_id !== null) return false;
    if (
      filterParent.value &&
      filterParent.value !== 'root' &&
      String(row.parent_id) !== filterParent.value
    ) {
      return false;
    }
    if (filterState.value && row.state !== filterState.value) return false;
    return true;
  });

  const mult = sortOrder.value === 'asc' ? 1 : -1;
  return [...list].sort((a, b) => {
    const valA =
      currentSort.value === 'parent'
        ? getParentName(a.parent_id).toLowerCase()
        : String((a as any)[currentSort.value] ?? '').toLowerCase();
    const valB =
      currentSort.value === 'parent'
        ? getParentName(b.parent_id).toLowerCase()
        : String((b as any)[currentSort.value] ?? '').toLowerCase();
    return valA.localeCompare(valB) * mult;
  });
});

const paginatedTypes = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredTypes.value.slice(start, start + perPage.value);
});

// ── Selection ────────────────────────────────────────────────────────────────
const selectedIds = ref<number[]>([]);

const isAllSelected = computed(
  () =>
    paginatedTypes.value.length > 0 &&
    paginatedTypes.value.every((r) => selectedIds.value.includes(r.id))
);

const isPartiallySelected = computed(
  () =>
    paginatedTypes.value.some((r) => selectedIds.value.includes(r.id)) &&
    !isAllSelected.value
);

const toggleSelectAll = (checked: boolean) => {
  const pageIds = paginatedTypes.value.map((r) => r.id);
  if (checked) {
    selectedIds.value = Array.from(new Set([...selectedIds.value, ...pageIds]));
  } else {
    const removeSet = new Set(pageIds);
    selectedIds.value = selectedIds.value.filter((id) => !removeSet.has(id));
  }
};

const toggleRowSelect = (id: number, checked: boolean) => {
  if (checked) {
    if (!selectedIds.value.includes(id)) selectedIds.value.push(id);
  } else {
    selectedIds.value = selectedIds.value.filter((x) => x !== id);
  }
};

// ── Create / Edit Modal ──────────────────────────────────────────────────────
const showModal = ref(false);
const editingId = ref<number | null>(null);
const modalForm = ref({
  name: '',
  code: '',
  parent_id: '',
  icon: 'Building2',
  description: ''
});
const formErrors = ref<Record<string, string>>({});

const modalParentOptions = computed(() => [
  { value: '', label: 'None (Root Level)' },
  ...entityTypesStore.value
    .filter((t) => t.id !== editingId.value)
    .map((t) => ({ value: String(t.id), label: `${t.name} (${t.code})` }))
]);

const openCreateModal = () => {
  editingId.value = null;
  modalForm.value = {
    name: '',
    code: '',
    parent_id: '',
    icon: 'Building2',
    description: ''
  };
  formErrors.value = {};
  showModal.value = true;
};

const openEditModal = (row: EntityTypeRecord) => {
  editingId.value = row.id;
  modalForm.value = {
    name: row.name,
    code: row.code,
    parent_id: row.parent_id ? String(row.parent_id) : '',
    icon: row.icon || 'Building2',
    description: row.description
  };
  formErrors.value = {};
  showModal.value = true;
};

const saveModal = () => {
  const errs: Record<string, string> = {};
  if (!modalForm.value.name.trim()) errs.name = 'Entity type name is required.';
  formErrors.value = errs;
  if (Object.keys(errs).length > 0) return;

  const derivedCode =
    modalForm.value.code.trim().toUpperCase() ||
    modalForm.value.name
      .trim()
      .replace(/[^A-Za-z0-9]/g, '')
      .slice(0, 3)
      .toUpperCase();

  if (editingId.value !== null) {
    const existing = entityTypesStore.value.find((t) => t.id === editingId.value);
    if (existing) {
      existing.name = modalForm.value.name.trim();
      existing.code = derivedCode;
      existing.parent_id = modalForm.value.parent_id ? Number(modalForm.value.parent_id) : null;
      existing.icon = modalForm.value.icon;
      existing.description = modalForm.value.description;
      toast.success(`Updated entity type "${existing.name}".`);
    }
  } else {
    const nextId = Math.max(0, ...entityTypesStore.value.map((t) => t.id)) + 1;
    const key = modalForm.value.name.trim().toLowerCase().replace(/\s+/g, '_');
    entityTypesStore.value.push({
      id: nextId,
      code: derivedCode,
      name: modalForm.value.name.trim(),
      key,
      parent_id: modalForm.value.parent_id ? Number(modalForm.value.parent_id) : null,
      icon: modalForm.value.icon,
      description: modalForm.value.description || 'Custom enterprise entity level.',
      state: 'active'
    });
    toast.success(`Entity type "${modalForm.value.name.trim()}" created.`);
  }
  showModal.value = false;
};

// ── Row & Bulk Actions ───────────────────────────────────────────────────────
const handleToggleState = async (row: EntityTypeRecord) => {
  const nextState = row.state === 'active' ? 'inactive' : 'active';
  const ok = await (nextState === 'inactive' ? confirmDeactivate : confirmActivate)({
    entityType: 'Entity Type',
    entityName: row.name
  });
  if (!ok) return;
  row.state = nextState;
  toast.success(`${row.name} marked as ${nextState === 'active' ? 'Active' : 'Inactive'}.`);
};

const handleDelete = async (row: EntityTypeRecord) => {
  const ok = await confirmDelete({
    entityType: 'Entity Type',
    entityName: row.name
  });
  if (!ok) return;
  entityTypesStore.value = entityTypesStore.value.filter((t) => t.id !== row.id);
  selectedIds.value = selectedIds.value.filter((id) => id !== row.id);
  toast.success(`Deleted "${row.name}".`);
};

const bulkActivate = async () => {
  if (selectedIds.value.length === 0) return;
  const ok = await confirmActivate({
    entityType: 'Entity Types',
    entityName: `${selectedIds.value.length} selected entity types`,
    count: selectedIds.value.length
  });
  if (!ok) return;
  const set = new Set(selectedIds.value);
  entityTypesStore.value.forEach((t) => {
    if (set.has(t.id)) t.state = 'active';
  });
  toast.success(`${selectedIds.value.length} entity type(s) activated.`);
  selectedIds.value = [];
};

const bulkDeactivate = async () => {
  if (selectedIds.value.length === 0) return;
  const ok = await confirmDeactivate({
    entityType: 'Entity Types',
    entityName: `${selectedIds.value.length} selected entity types`,
    count: selectedIds.value.length
  });
  if (!ok) return;
  const set = new Set(selectedIds.value);
  entityTypesStore.value.forEach((t) => {
    if (set.has(t.id)) t.state = 'inactive';
  });
  toast.success(`${selectedIds.value.length} entity type(s) deactivated.`);
  selectedIds.value = [];
};

const bulkDelete = async () => {
  if (selectedIds.value.length === 0) return;
  const ok = await confirmDelete({
    entityType: 'Entity Types',
    entityName: `${selectedIds.value.length} selected entity types`,
    count: selectedIds.value.length
  });
  if (!ok) return;
  const set = new Set(selectedIds.value);
  const count = selectedIds.value.length;
  entityTypesStore.value = entityTypesStore.value.filter((t) => !set.has(t.id));
  selectedIds.value = [];
  toast.success(`Removed ${count} entity type(s).`);
};

const getActionItems = (row: EntityTypeRecord): DropdownMenuItem[] => [
  {
    key: 'edit',
    label: 'Edit',
    icon: Edit2,
    onClick: () => openEditModal(row)
  },
  {
    key: 'state',
    label: row.state === 'active' ? 'Deactivate' : 'Activate',
    icon: row.state === 'inactive' ? Check : X,
    onClick: () => handleToggleState(row)
  },
  { key: 'div', divider: true },
  {
    key: 'delete',
    label: 'Delete',
    icon: Trash2,
    destructive: true,
    onClick: () => handleDelete(row)
  }
];
</script>

<template>
  <div class="company-setup-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- KPI Summary Cards (Above-the-Metrics Rule: directly on #FAFAFA below breadcrumb) -->
    <div class="metrics-grid">
      <MetricCard
        label="Total Entity Types"
        :value="totalCount"
        subtext="Configured corporate levels"
        :icon="Layers"
        :show-menu="false"
      />
      <MetricCard
        label="Active Levels"
        :value="activeCount"
        subtext="Enabled for entity creation"
        :icon="CheckCircle2"
        :show-menu="false"
      />
      <MetricCard
        label="Root Levels"
        :value="rootCount"
        subtext="Top-level enterprise roots"
        :icon="Building2"
        :show-menu="false"
      />
      <MetricCard
        label="Child Hierarchy Levels"
        :value="childLevelCount"
        subtext="Dependent branch & shop tiers"
        :icon="GitBranch"
        :show-menu="false"
      />
    </div>

    <AppDataTable
      title="Entity Types"
      subtitle="Define enterprise hierarchy levels and parent-child governance rules."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search entity types..."
      :showSearch="true"
      :showFilter="true"
      :filterCount="activeFilterCount"
      :showSort="true"
      :sortOptions="sortOptions"
      v-model:currentSort="currentSort"
      v-model:sortOrder="sortOrder"
      :showColumns="true"
      :columns="tableColumns"
      :showFullscreen="true"
      :totalEntries="filteredTypes.length"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      @toggleColumn="handleToggleColumn"
      @resetFilter="resetFilters"
    >
      <template #actions>
        <AppButton variant="primary" size="sm" @click="openCreateModal">
          <template #icon-left><Plus :size="15" /></template>
          Create Entity Type
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterParent"
            label="Parent Entity Type"
            :options="parentFilterOptions"
            placeholder="All Parents"
            clearable
          />
          <FormSelect
            v-model="filterState"
            label="State"
            :options="[
              { value: '', label: 'All States' },
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' }
            ]"
            placeholder="All States"
            clearable
          />
        </div>
        <div v-if="activeFilterCount > 0" class="filter-panel-footer">
          <AppButton variant="secondary-gray" size="sm" @click="resetFilters">Reset Filters</AppButton>
        </div>
      </template>

      <table class="erp-table">
        <thead>
          <tr>
            <th class="th-checkbox">
              <FormCheckbox
                  :model-value="isAllSelected"
                  :indeterminate="isPartiallySelected" size="sm"
                  @update:model-value="(v) => toggleSelectAll(Boolean(v))"
                >
                  <span class="sr-only">Select all entity types</span>
                </FormCheckbox>
            </th>
            <th class="th-row-num">#</th>
            <th v-if="isColVisible('name')" class="th-lead sortable" @click="handleSortColumn('name')">
              <div class="th-content">

                <span>Entity Type</span>
                <component
                  :is="sortOrder === 'asc' ? ArrowUp : ArrowDown"
                  v-if="currentSort === 'name'"
                  :size="16"
                  class="sort-icon"
                />
              </div>
            </th>
            <th v-if="isColVisible('description')">Description</th>
            <th v-if="isColVisible('parent')" class="sortable" @click="handleSortColumn('parent')">
              <div class="th-content">
                <span>Parent Type</span>
                <component
                  :is="sortOrder === 'asc' ? ArrowUp : ArrowDown"
                  v-if="currentSort === 'parent'"
                  :size="16"
                  class="sort-icon"
                />
              </div>
            </th>
            <th v-if="isColVisible('state')" class="sortable" @click="handleSortColumn('state')">
              <div class="th-content">
                <span>State</span>
                <component
                  :is="sortOrder === 'asc' ? ArrowUp : ArrowDown"
                  v-if="currentSort === 'state'"
                  :size="16"
                  class="sort-icon"
                />
              </div>
            </th>
            <th v-if="isColVisible('actions')" class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="paginatedTypes.length === 0">
            <td :colspan="visibleColumnCount + 2" class="empty-state-cell">
              <div class="empty-state-container">
                <Layers :size="30" class="empty-state-icon" />
                <p class="empty-state-title">No entity types found</p>
                <p class="empty-state-subtext">Adjust your search or filters, or create a new entity type.</p>
              </div>
            </td>
          </tr>
          <tr
            v-for="(row, _rowIdx) in paginatedTypes"
            :key="row.id"
            class="erp-row"
            :class="{ 'row-selected': selectedIds.includes(row.id) }"
            @click="openEditModal(row)"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox
                  :model-value="selectedIds.includes(row.id)" size="sm"
                  @update:model-value="(v) => toggleRowSelect(row.id, Boolean(v))"
                >
                  <span class="sr-only">Select {{ row.name }}</span>
                </FormCheckbox>
            </td>
            <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
            <td v-if="isColVisible('name')" class="td-lead" @click.stop>
              <div class="lead-cell-wrap">

                <div class="entity-type-icon-tile" @click="openEditModal(row)">
                  <component :is="iconMap[row.icon] || Building2" :size="18" />
                </div>
                <div class="lead-text-stack" @click="openEditModal(row)">
                  <span class="cell-primary-title">{{ row.name }}</span>
                  <span class="cell-subtext">{{ row.code }}</span>
                </div>
              </div>
            </td>
            <td v-if="isColVisible('description')">
              <span class="tertiary-single-line">{{ stripHtml(row.description) || '—' }}</span>
            </td>
            <td v-if="isColVisible('parent')">
              <span class="tertiary-plain-text">{{ getParentName(row.parent_id) }}</span>
            </td>
            <td v-if="isColVisible('state')">
              <BaseBadge
                :color="row.state === 'active' ? 'success' : 'gray'"
                size="sm"
                clickable
                @click="openStateModal({
                  entityType: 'Entity Type',
                  entityName: row.name,
                  current: row.state,
                  onApply: (next) => { row.state = next; }
                })"
              >
                {{ row.state === 'active' ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('actions')" class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getActionItems(row)" minWidth="180px">
                <template #trigger="{ toggle, isOpen }">
                  <button
                    type="button"
                    class="btn-action-dots"
                    :class="{ 'is-open': isOpen }"
                    title="Actions"
                    @click.stop="toggle"
                  >
                    <MoreVertical :size="16" />
                  </button>
                </template>
              </BaseDropdownMenu>
            </td>
          </tr>
        </tbody>
      </table>
    </AppDataTable>

    <TableFloatingBar
      :show="selectedIds.length > 0"
      :selectedCount="selectedIds.length"
      :totalCount="filteredTypes.length"
      :showChangeStatus="false"
      :showDuplicate="false"
      :showEdit="false"
      :showActivate="true"
      @selectAll="() => (selectedIds = filteredTypes.map((r) => r.id))"
      @activate="bulkActivate"
      @deactivate="bulkDeactivate"
      @delete="bulkDelete"
      @clear="() => (selectedIds = [])"
    />

    <QuickCreateModal
      :visible="showModal"
      :title="editingId ? 'Edit Entity Type' : 'Create Entity Type'"
      :save-label="editingId ? 'Save Changes' : 'Save'"
      :show-expand="false"
      width="md"
      @close="showModal = false"
      @save="saveModal"
    >
      <div class="modal-form-stack">
        <div class="modal-grid-2">
          <FormInput
            v-model="modalForm.name"
            label="Name"
            placeholder="e.g. Regional Division"
            :error="formErrors.name"
            required
          />
          <FormSelect
            v-model="modalForm.parent_id"
            label="Parent Type"
            :options="modalParentOptions"
            placeholder="Select Parent Entity Type"
          />
        </div>

        <div class="modal-grid-2">
          <FormInput
            v-model="modalForm.code"
            label="Code"
            placeholder="e.g. DIV"
          />
          <FormSelect
            v-model="modalForm.icon"
            label="Icon"
            :options="entityIconOptions"
            placeholder="Select Icon"
          />
        </div>

        <div class="richtext-field">
          <label class="field-label">Description</label>
          <FormRichText v-model="modalForm.description" :max-length="500" />
        </div>
      </div>
    </QuickCreateModal>
  </div>
</template>

<style scoped>
.company-setup-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.filter-panel-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
  padding: 16px;
}

.filter-panel-footer {
  display: flex;
  justify-content: flex-end;
  padding: 10px 16px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-primary, #fafafa);
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

/* Procurement Compact Header Standard (36px, SemiBold 600, #404040) */
.erp-table thead th {
  height: 36px;
  padding: 0 16px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  text-align: left;
  white-space: nowrap;
}

.erp-table thead th.th-lead {
  padding-left: 24px;
}

.erp-table thead th.sortable {
  cursor: pointer;
  user-select: none;
}

.erp-table thead th.sortable:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.th-content {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.sort-icon {
  color: var(--alias-color-icon-secondary, #404040);
  flex-shrink: 0;
}

.erp-table thead th.th-actions {
  text-align: center;
  padding-right: 24px;
  width: 80px;
}

.erp-row {
  height: 68px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.erp-row:last-child {
  border-bottom: none;
}

.erp-row:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.erp-row.row-selected {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.erp-table tbody td {
  padding: 12px 16px;
  vertical-align: middle;
}

.erp-table tbody td.td-lead {
  padding-left: 24px;
}

.erp-table tbody td.td-actions {
  text-align: center;
  padding-right: 24px;
}

.lead-cell-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
}

.entity-type-icon-tile {
  width: 36px;
  height: 36px;
  border-radius: 8px;
  background-color: var(--alias-color-background-hover, #f5f5f5);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  color: var(--alias-color-icon-secondary, #404040);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.lead-text-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-primary-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.tertiary-plain-text {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
}

.tertiary-single-line {
  display: block;
  max-width: 360px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.btn-action-dots {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--alias-color-icon-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.btn-action-dots:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-icon-secondary, #404040);
}

.empty-state-cell {
  padding: 48px 24px !important;
  text-align: center;
}

.empty-state-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.empty-state-icon {
  color: var(--alias-color-icon-tertiary, #737373);
  margin-bottom: 4px;
}

.empty-state-title {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.empty-state-subtext {
  margin: 0;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.modal-form-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.richtext-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-label {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
}

@media (max-width: 1120px) {
  .metrics-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .metrics-grid,
  .filter-panel-grid,
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
