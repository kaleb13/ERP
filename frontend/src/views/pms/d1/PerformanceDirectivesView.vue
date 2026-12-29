<script setup lang="ts">
import { ref, computed, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus,
  ArrowUp,
  ArrowDown,
  MoreVertical,
  Eye,
  Edit2,
  Power,
  Trash2,
  FileText,
  Download,
  ExternalLink
} from 'lucide-vue-next';
import {
  AppBreadcrumb,
  AppDataTable,
  BaseBadge,
  BaseButton,
  BaseDrawer,
  BaseDropdownMenu,
  BaseModal,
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
import { formatDisplayDate } from '../../../utils/dateFormat';
import {
  directivesStore,
  frameworksStore,
  pmsEntityOptions,
  policySourceTypeOptions,
  lookupValueStatusOptions,
  getDirectiveById,
  getEntityLabel,
  getOptionLabel,
  getLookupStatusColor,
  getPolicyTypeColor,
  getNextId,
  generateCode,
  getDirectiveAttachments,
  canDeleteDirective,
  buildDirectivePdfBlob,
  formatFileSize,
  type CoreDocumentAttachment,
  type PerformanceDirectiveRecord,
  type PolicySourceType,
  type LookupValueStatus
} from './pmsFrameworkData';
import { useRecordStatusActions } from './statusActions';

const router = useRouter();
const { toast } = useToast();
const { openRecordState, openRecordStatus } = useRecordStatusActions();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Performance Directives' }];

// ─── Table State ───
const searchQuery = ref('');
const filterType = ref<PolicySourceType | ''>('');
const filterStatus = ref<LookupValueStatus | ''>('');
const filterState = ref<'' | '1' | '0'>('');
const currentSort = ref('name');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);

const getRowMenuItems = (row: PerformanceDirectiveRecord): DropdownMenuItem[] => {
  const items: DropdownMenuItem[] = [
    { key: 'view', label: 'View Details', icon: Eye, onClick: () => openDetails(row) },
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      onClick: () => router.push(`/pms/directives/create?editId=${row.id}`)
    },
    {
      key: 'toggle',
      label: row.state === 1 ? 'Deactivate' : 'Activate',
      icon: Power,
      tone: row.state === 1 ? 'warning' : 'success',
      onClick: () => handleToggleState(row)
    }
  ];
  if (canDeleteDirective(row)) {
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

// ─── Inspect Drawer & PDF Preview ───
const inspectingRecord = ref<PerformanceDirectiveRecord | null>(null);
const previewingAttachment = ref<CoreDocumentAttachment | null>(null);
const pdfPreviewUrl = ref<string | null>(null);

const revokePreviewUrl = () => {
  if (pdfPreviewUrl.value && pdfPreviewUrl.value.startsWith('blob:')) {
    URL.revokeObjectURL(pdfPreviewUrl.value);
  }
  pdfPreviewUrl.value = null;
};

onUnmounted(revokePreviewUrl);

const openDetails = (row: PerformanceDirectiveRecord) => {
  inspectingRecord.value = row;
};

const closeDetails = () => {
  inspectingRecord.value = null;
  previewingAttachment.value = null;
  revokePreviewUrl();
};

const closePdfPreview = () => {
  previewingAttachment.value = null;
  revokePreviewUrl();
};

const inspectingAttachments = computed<CoreDocumentAttachment[]>(() =>
  inspectingRecord.value ? getDirectiveAttachments(inspectingRecord.value.id) : []
);

const resolveAttachmentUrl = (
  directive: PerformanceDirectiveRecord,
  att: CoreDocumentAttachment
): string => {
  if (att.data_url) return att.data_url;
  const blob = buildDirectivePdfBlob(directive, att);
  return URL.createObjectURL(blob);
};

const handlePreviewAttachment = (att: CoreDocumentAttachment) => {
  if (!inspectingRecord.value) return;
  revokePreviewUrl();
  previewingAttachment.value = att;
  pdfPreviewUrl.value = resolveAttachmentUrl(inspectingRecord.value, att);
};

const handleDownloadAttachment = (att: CoreDocumentAttachment) => {
  if (!inspectingRecord.value) return;
  const url = resolveAttachmentUrl(inspectingRecord.value, att);
  const link = document.createElement('a');
  link.href = url;
  link.download = att.file_name;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  if (url.startsWith('blob:')) {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  toast.success('Download Started', `Downloading ${att.file_name}`);
};

// ─── Tier 1 Quick Create Modal ───
const showQuickCreate = ref(false);
const quickErrors = ref<Record<string, string>>({});
const quickForm = ref({
  entity_id: '',
  name: '',
  instrument_type_lookup_value_id: '' as PolicySourceType | '',
  directive_number: '',
  effective_from: ''
});

const tableColumns = ref<ColumnDef[]>([
  { key: 'name', label: 'Directive Name', visible: true, sortable: true, hideable: false },
  { key: 'instrument_type', label: 'Type', visible: true, sortable: true },
  { key: 'directive_number', label: 'Number', visible: true, sortable: true },
  { key: 'issuing_body', label: 'Issuing Body', visible: true, sortable: true },
  { key: 'entity_id', label: 'Scope', visible: true, sortable: true },
  { key: 'effective_from', label: 'Effective From', visible: true, sortable: true },
  { key: 'effective_to', label: 'Effective To', visible: false, sortable: true },
  { key: 'status', label: 'Status', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: false, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'name', label: 'Directive Name' },
  { key: 'instrument_type', label: 'Type' },
  { key: 'effective_from', label: 'Effective From' },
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
  if (filterType.value) c++;
  if (filterStatus.value) c++;
  if (filterState.value) c++;
  return c;
});

const resetFilters = () => {
  filterType.value = '';
  filterStatus.value = '';
  filterState.value = '';
  currentPage.value = 1;
};

const filteredRows = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return directivesStore.filter((row) => {
    if (q) {
      const hay = `${row.name} ${row.code} ${row.directive_number || ''} ${row.issuing_body || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (filterType.value && row.instrument_type_lookup_value_id !== filterType.value) return false;
    if (filterStatus.value && row.status_lookup_value_id !== filterStatus.value) return false;
    if (filterState.value !== '' && String(row.state) !== filterState.value) return false;
    return true;
  });
});

const sortedRows = computed(() => {
  const list = [...filteredRows.value];
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  list.sort((a, b) => {
    let av = '';
    let bv = '';
    if (currentSort.value === 'name') {
      av = a.name.toLowerCase();
      bv = b.name.toLowerCase();
    } else if (currentSort.value === 'instrument_type') {
      av = a.instrument_type_lookup_value_id;
      bv = b.instrument_type_lookup_value_id;
    } else if (currentSort.value === 'effective_from') {
      av = a.effective_from;
      bv = b.effective_from;
    } else if (currentSort.value === 'status') {
      av = a.status_lookup_value_id;
      bv = b.status_lookup_value_id;
    } else if (currentSort.value === 'directive_number') {
      av = a.directive_number || '';
      bv = b.directive_number || '';
    } else if (currentSort.value === 'issuing_body') {
      av = a.issuing_body || '';
      bv = b.issuing_body || '';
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

// ─── Quick Create & Expand ───
const openQuickCreate = () => {
  quickErrors.value = {};
  quickForm.value = {
    entity_id: '',
    name: '',
    instrument_type_lookup_value_id: '',
    directive_number: '',
    effective_from: ''
  };
  showQuickCreate.value = true;
};

const handleQuickSave = () => {
  quickErrors.value = {};
  if (!quickForm.value.name.trim()) quickErrors.value.name = 'Name is required.';
  if (!quickForm.value.instrument_type_lookup_value_id) {
    quickErrors.value.instrument_type_lookup_value_id = 'Instrument type is required.';
  }
  if (!quickForm.value.effective_from) {
    quickErrors.value.effective_from = 'Effective from date is required.';
  }
  if (Object.keys(quickErrors.value).length > 0) return;

  const nowDate = new Date().toISOString().split('T')[0];
  directivesStore.unshift({
    id: getNextId(directivesStore),
    uuid: `dir-${Date.now()}`,
    code: generateCode('DIR', quickForm.value.name),
    name: quickForm.value.name.trim(),
    directive_number: quickForm.value.directive_number.trim() || null,
    issuing_body: null,
    issued_date: null,
    instrument_type_lookup_value_id: quickForm.value.instrument_type_lookup_value_id as PolicySourceType,
    parent_id: null,
    effective_from: quickForm.value.effective_from,
    effective_to: null,
    superseded_by_id: null,
    summary: null,
    attachment_ref: null,
    entity_id: quickForm.value.entity_id || null,
    is_system: false,
    status_lookup_value_id: quickForm.value.entity_id ? 'ACCEPT_FOR_THIS' : 'PENDING',
    user_id: 14,
    state: 1,
    created_at: nowDate,
    updated_at: nowDate
  });
  showQuickCreate.value = false;
  toast.success('Directive Created', `${quickForm.value.name.trim()} added to the register.`);
};

const expandFullForm = () => {
  showQuickCreate.value = false;
  router.push({
    path: '/pms/directives/create',
    query: {
      entity_id: quickForm.value.entity_id || undefined,
      name: quickForm.value.name || undefined,
      type: quickForm.value.instrument_type_lookup_value_id || undefined,
      number: quickForm.value.directive_number || undefined,
      effective_from: quickForm.value.effective_from || undefined
    }
  });
};

const handleToggleState = async (row: PerformanceDirectiveRecord) => {
  if (row.state === 1) {
    const ok = await confirmDeactivate({ entityType: 'Performance Directive', entityName: row.name });
    if (!ok) return;
    row.state = 0;
    toast.success('Directive Deactivated', `${row.name} marked inactive.`);
  } else {
    const ok = await confirmActivate({ entityType: 'Performance Directive', entityName: row.name });
    if (!ok) return;
    row.state = 1;
    toast.success('Directive Activated', `${row.name} reactivated.`);
  }
};

const handleDelete = async (row: PerformanceDirectiveRecord) => {
  if (!canDeleteDirective(row)) {
    toast.error(
      'Cannot Delete Directive',
      'Platform-seeded or referenced directives cannot be deleted.'
    );
    return;
  }
  const ok = await confirmDelete({ entityType: 'Performance Directive', entityName: row.name });
  if (!ok) return;
  const idx = directivesStore.findIndex((d) => d.id === row.id);
  if (idx !== -1) directivesStore.splice(idx, 1);
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== row.id);
  if (inspectingRecord.value?.id === row.id) closeDetails();
  toast.success('Directive Deleted', `${row.name} removed.`);
};

const handleBulkDelete = async () => {
  const deletable = directivesStore.filter(
    (d) => selectedRowIds.value.includes(d.id) && canDeleteDirective(d)
  );
  if (deletable.length === 0) {
    toast.warning('Protected Records', 'Platform-seeded or referenced directives cannot be deleted.');
    return;
  }
  const ok = await confirmDelete({ entityType: 'Performance Directives', count: deletable.length });
  if (!ok) return;
  const ids = new Set(deletable.map((d) => d.id));
  for (let i = directivesStore.length - 1; i >= 0; i--) {
    if (ids.has(directivesStore[i].id)) directivesStore.splice(i, 1);
  }
  selectedRowIds.value = [];
  toast.success('Directives Deleted', `${deletable.length} directive(s) deleted.`);
};

const linkedFrameworksFor = (directiveId: number) =>
  frameworksStore.filter((f) => f.performance_directive_id === directiveId);
</script>

<template>
  <div class="list-page">
    <div class="top-bar">
      <AppBreadcrumb :items="breadcrumbItems" />
    </div>

    <AppDataTable
      title="Performance Directives"
      subtitle="External directives, national development plans, sector strategies, and group policies governing PMS rulebooks."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search directive..."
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
        <BaseButton variant="primary" size="sm" @click="openQuickCreate">
          <Plus :size="15" />
          <span>Create Directive</span>
        </BaseButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterType"
            label="Type"
            placeholder="Select Type"
            :options="[{ value: '', label: 'All Types' }, ...policySourceTypeOptions]"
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
              <FormCheckbox size="sm" :model-value="allVisibleSelected" :indeterminate="isSomeVisibleSelected" aria-label="Select all directives" @click.stop @update:model-value="toggleSelectAll" />
            </th>
            <th class="th-row-num">#</th>
            <th v-if="isColumnVisible('name')" class="th-lead" @click="handleSort('name')">
              <div class="lead-cell-wrap">
                <span class="th-sort-wrap">
                  Directive Name
                  <ArrowUp v-if="currentSort === 'name' && sortOrder === 'asc'" :size="14" />
                  <ArrowDown v-if="currentSort === 'name' && sortOrder === 'desc'" :size="14" />
                </span>
              </div>
            </th>
            <th
              v-if="isColumnVisible('instrument_type')"
              class="th-sortable"
              @click="handleSort('instrument_type')"
            >
              Type
            </th>
            <th
              v-if="isColumnVisible('directive_number')"
              class="th-sortable"
              @click="handleSort('directive_number')"
            >
              Number
            </th>
            <th
              v-if="isColumnVisible('issuing_body')"
              class="th-sortable"
              @click="handleSort('issuing_body')"
            >
              Issuing Body
            </th>
            <th v-if="isColumnVisible('entity_id')">Scope</th>
            <th
              v-if="isColumnVisible('effective_from')"
              class="th-sortable"
              @click="handleSort('effective_from')"
            >
              Effective From
            </th>
            <th v-if="isColumnVisible('effective_to')">Effective To</th>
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
              No performance directives match the current filters.
            </td>
          </tr>
          <tr
            v-for="(row, rowIndex) in paginatedRows"
            :key="row.id"
            class="clickable-row"
            @click="openDetails(row)"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox size="sm" :model-value="selectedRowIds.includes(row.id)" :aria-label="`Select ${row.name}`" @click.stop @update:model-value="toggleRowSelection(row.id)" />
            </td>
            <td class="td-row-num tabular-nums">{{ (currentPage - 1) * perPage + rowIndex + 1 }}</td>
            <td v-if="isColumnVisible('name')" class="td-lead">
              <div class="lead-cell-wrap">
                <div class="cell-identity">
                  <button
                    type="button"
                    class="cell-name-link"
                    @click.stop="openDetails(row)"
                  >
                    {{ row.name }}
                  </button>
                  <span class="cell-sub tabular-nums">{{ row.code }}</span>
                </div>
              </div>
            </td>
            <td v-if="isColumnVisible('instrument_type')">
              <BaseBadge :color="getPolicyTypeColor(row.instrument_type_lookup_value_id)">
                {{ getOptionLabel(policySourceTypeOptions, row.instrument_type_lookup_value_id) }}
              </BaseBadge>
            </td>
            <td v-if="isColumnVisible('directive_number')" class="tabular-nums">
              {{ row.directive_number || '—' }}
            </td>
            <td v-if="isColumnVisible('issuing_body')">{{ row.issuing_body || '—' }}</td>
            <td v-if="isColumnVisible('entity_id')">{{ getEntityLabel(row.entity_id) }}</td>
            <td v-if="isColumnVisible('effective_from')" class="tabular-nums">
              {{ formatDisplayDate(row.effective_from) }}
            </td>
            <td v-if="isColumnVisible('effective_to')" class="tabular-nums">
              {{ row.effective_to ? formatDisplayDate(row.effective_to) : 'In Force' }}
            </td>
            <td v-if="isColumnVisible('status')">
              <BaseBadge clickable :color="getLookupStatusColor(row.status_lookup_value_id)" @click="openRecordStatus('Performance Directive', row)">
                {{ getOptionLabel(lookupValueStatusOptions, row.status_lookup_value_id) }}
              </BaseBadge>
            </td>
            <td v-if="isColumnVisible('state')">
              <BaseBadge clickable :color="row.state === 1 ? 'success' : 'gray'" @click="openRecordState('Performance Directive', row)">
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

    <!-- Quick Create Modal (Tier 1) -->
    <QuickCreateModal
      :show="showQuickCreate"
      title="Create Directive"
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
          v-model="quickForm.instrument_type_lookup_value_id"
          label="Type"
          placeholder="Select Type"
          required
          :options="policySourceTypeOptions"
          :error="quickErrors.instrument_type_lookup_value_id"
        />
        <FormInput
          v-model="quickForm.directive_number"
          label="Directive Number"
        />
        <FormInput
          v-model="quickForm.effective_from"
          type="date"
          label="Effective From"
          required
          :error="quickErrors.effective_from"
        />
      </div>
    </QuickCreateModal>

    <!-- Right Inspection Drawer -->
    <BaseDrawer
      :show="Boolean(inspectingRecord)"
      position="right"
      width="680px"
      :title="inspectingRecord?.name || ''"
      :subtitle="inspectingRecord?.code || ''"
      @close="closeDetails"
    >
      <template v-if="inspectingRecord" #badge>
        <BaseBadge :color="getLookupStatusColor(inspectingRecord.status_lookup_value_id)">
          {{ getOptionLabel(lookupValueStatusOptions, inspectingRecord.status_lookup_value_id) }}
        </BaseBadge>
      </template>

      <div v-if="inspectingRecord" class="drawer-stack">
        <div class="kv-grid-2">
          <div class="kv-item">
            <span class="kv-label">Instrument Type</span>
            <span class="kv-value">
              {{ getOptionLabel(policySourceTypeOptions, inspectingRecord.instrument_type_lookup_value_id) }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Official Number</span>
            <span class="kv-value tabular-nums">{{ inspectingRecord.directive_number || '—' }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Issuing Body</span>
            <span class="kv-value">{{ inspectingRecord.issuing_body || '—' }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Issued Date</span>
            <span class="kv-value tabular-nums">
              {{ inspectingRecord.issued_date ? formatDisplayDate(inspectingRecord.issued_date) : '—' }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Effective Window</span>
            <span class="kv-value tabular-nums">
              {{ formatDisplayDate(inspectingRecord.effective_from) }} –
              {{ inspectingRecord.effective_to ? formatDisplayDate(inspectingRecord.effective_to) : 'In Force' }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Scope</span>
            <span class="kv-value">{{ getEntityLabel(inspectingRecord.entity_id) }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Parent Instrument</span>
            <span class="kv-value">
              {{ getDirectiveById(inspectingRecord.parent_id)?.name || 'None (Top Instrument)' }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Superseded By</span>
            <span class="kv-value">
              {{ getDirectiveById(inspectingRecord.superseded_by_id)?.name || 'Current' }}
            </span>
          </div>
        </div>

        <div v-if="inspectingRecord.summary" class="drawer-section">
          <span class="kv-label">Summary</span>
          <p class="drawer-text">{{ inspectingRecord.summary }}</p>
        </div>

        <div class="drawer-section">
          <div class="drawer-section-header">
            <span class="kv-label">Documents &amp; Attachments</span>
            <span class="attachment-entity-tag">HR:PerformanceDirective</span>
          </div>
          <div v-if="inspectingAttachments.length === 0" class="drawer-muted">
            No instrument document attached. Edit this directive to upload a PDF document.
          </div>
          <div v-else class="attachments-list">
            <div v-for="att in inspectingAttachments" :key="att.id" class="attachment-card">
              <div class="attachment-info">
                <div class="attachment-icon-box">
                  <FileText :size="16" />
                </div>
                <div class="attachment-meta">
                  <span class="attachment-name">{{ att.file_name }}</span>
                  <span class="attachment-sub tabular-nums">
                    PDF · {{ formatFileSize(att.file_size) }} · Uploaded {{ formatDisplayDate(att.uploaded_at) }}
                  </span>
                </div>
              </div>
              <div class="attachment-actions">
                <BaseButton
                  variant="secondary-gray"
                  size="xs"
                  @click="handlePreviewAttachment(att)"
                >
                  <Eye :size="14" />
                  <span>Preview</span>
                </BaseButton>
                <BaseButton
                  variant="secondary-gray"
                  size="xs"
                  @click="handleDownloadAttachment(att)"
                >
                  <Download :size="14" />
                  <span>Download</span>
                </BaseButton>
              </div>
            </div>
          </div>
        </div>

        <div class="drawer-section">
          <span class="kv-label">Implementing Frameworks</span>
          <div v-if="linkedFrameworksFor(inspectingRecord.id).length === 0" class="drawer-muted">
            No frameworks currently linked to this directive.
          </div>
          <div v-else class="linked-list">
            <button
              v-for="fw in linkedFrameworksFor(inspectingRecord.id)"
              :key="fw.id"
              type="button"
              class="linked-item"
              @click="router.push(`/pms/frameworks/${fw.id}`)"
            >
              <span>{{ fw.name }} ({{ fw.code }} v{{ fw.version }})</span>
              <ExternalLink :size="14" />
            </button>
          </div>
        </div>
      </div>

      <template v-if="inspectingRecord" #footer>
        <BaseButton
          variant="secondary-gray"
          size="sm"
          @click="router.push(`/pms/directives/create?editId=${inspectingRecord.id}`)"
        >
          Edit Directive
        </BaseButton>
      </template>
    </BaseDrawer>

    <!-- PDF Preview Modal -->
    <BaseModal
      :show="Boolean(previewingAttachment && pdfPreviewUrl)"
      :title="previewingAttachment?.file_name || 'Document Preview'"
      :subtitle="inspectingRecord ? `${inspectingRecord.name} (${inspectingRecord.code})` : ''"
      size="xl"
      @close="closePdfPreview"
    >
      <div class="pdf-preview-container">
        <iframe
          v-if="pdfPreviewUrl"
          :src="pdfPreviewUrl"
          class="pdf-preview-frame"
          title="Directive PDF Preview"
        />
      </div>
      <template #footer>
        <BaseButton
          v-if="previewingAttachment"
          variant="primary"
          size="sm"
          @click="handleDownloadAttachment(previewingAttachment)"
        >
          <Download :size="14" />
          <span>Download PDF</span>
        </BaseButton>
      </template>
    </BaseModal>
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

.drawer-muted {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary);
}

.drawer-section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.attachment-entity-tag {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary);
}

.attachments-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.attachment-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid var(--alias-color-border-subtle);
  background: var(--alias-color-background-primary);
}

.attachment-info {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.attachment-icon-box {
  width: 34px;
  height: 34px;
  border-radius: 8px;
  border: 1px solid var(--alias-color-border-subtle);
  background: var(--alias-color-background-surface-elevated);
  color: var(--alias-color-icon-secondary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.attachment-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.attachment-name {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary);
  word-break: break-word;
}

.attachment-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary);
}

.attachment-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.pdf-preview-container {
  width: 100%;
  height: 70vh;
  min-height: 460px;
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: 10px;
  overflow: hidden;
  background: var(--alias-color-background-primary);
}

.pdf-preview-frame {
  width: 100%;
  height: 100%;
  border: none;
}

.linked-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.linked-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--alias-color-border-subtle);
  background: transparent;
  color: var(--alias-color-text-secondary);
  font-size: var(--qmt-font-size-sm, 13px);
  cursor: pointer;
}

.linked-item:hover {
  background: var(--alias-color-background-primary);
}

@media (max-width: 640px) {
  .modal-grid-2,
  .kv-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
