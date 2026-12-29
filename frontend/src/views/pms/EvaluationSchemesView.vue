<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { isPickableReferenceRecord } from './ratingScaleData';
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
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable, {
  type ColumnDef,
  type SortOption
} from '../../components/common/tables/AppDataTable.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, {
  type DropdownMenuItem
} from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormToggle from '../../components/common/forms/FormToggle.vue';
import FormEntitySelect from '../../components/common/forms/FormEntitySelect.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import { useToast } from '../../composables/useToast';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import {
  useStatusTransitionModal,
  type StatusTransitionOption
} from '../../composables/useStatusTransitionModal';
import {
  evaluationSchemesStore,
  evaluationSchemeComponentsStore,
  performanceFrameworksStore,
  pmsEntitiesCatalog,
  evaluationSubjectOptions,
  lookupValueStatusOptions,
  getEvaluationSubjectLabel,
  getEvaluationSubjectBadgeColor,
  getSchemeFrameworkDisplay,
  getSchemePeriodDisplay,
  getSchemeScopeLabel,
  getShareStatusLabel,
  getShareStatusBadgeColor,
  subjectSupportsPersonalSignature,
  getExistingDefaultSchemeForSubject,
  isEvaluationSchemeLocked,
  getSchemeWeightStats,
  mintEvaluationSchemeCode,
  nextEvaluationSchemeId,
  type EvaluationSchemeRecord,
  type EvaluationSubject,
  type LookupValueStatus
} from './evaluationSchemeData';
import { getEvaluationSchemeReferenceSummary } from './pmsReferenceGuards';
import { isFrameworkVersionLocked } from './performanceFrameworkData';
import {
  recordPmsActivityChange,
  removePmsRecordActivityLogs
} from './pmsActivityLogData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStateModal, openStatusModal } = useStatusTransitionModal();

const searchQuery = ref('');
const frameworkFilter = ref<string>('');
const subjectFilter = ref<EvaluationSubject | ''>('');
const scopeFilter = ref<string>('');
const statusFilter = ref<LookupValueStatus | ''>('');
const stateFilter = ref<'active' | 'inactive' | ''>('');

const sortKey = ref('name');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);

const columns = ref<ColumnDef[]>([
  { key: 'scheme', label: 'Scheme Name', visible: true, sortable: true, hideable: false },
  { key: 'framework', label: 'Framework', visible: true, sortable: true },
  { key: 'subject', label: 'Subject', visible: true, sortable: true },
  { key: 'default', label: 'Default', visible: true, sortable: true },
  { key: 'signs', label: 'Signs', visible: true, sortable: true },
  { key: 'components', label: 'Components', visible: true, sortable: true },
  { key: 'period', label: 'Period', visible: false, sortable: true },
  { key: 'scope', label: 'Scope', visible: false, sortable: true },
  { key: 'status', label: 'Status', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: false, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'name', label: 'Scheme Name' },
  { key: 'framework', label: 'Framework' },
  { key: 'subject', label: 'Subject' },
  { key: 'default', label: 'Default' },
  { key: 'components', label: 'Components' },
  { key: 'status', label: 'Status' },
  { key: 'state', label: 'State' }
];

const entityOptions = computed(() =>
  pmsEntitiesCatalog.map((e) => ({
    value: String(e.id),
    label: e.name,
    parentId: e.parent_id !== null && e.parent_id !== undefined ? String(e.parent_id) : null,
    type: e.type
  }))
);

const frameworkOptions = computed(() =>
  performanceFrameworksStore.value
    .filter((f) => f.state === 'active')
    .map((f) => ({ value: String(f.id), label: `${f.name} (v${f.version})` }))
);

/** Quick Create: unlocked frameworks the chosen entity may use (platform seeds + its own lineage). */
const editableFrameworkOptions = computed(() =>
  performanceFrameworksStore.value
    .filter(
      (f) => !isFrameworkVersionLocked(f) && isPickableReferenceRecord(f, quickForm.entity_id || null)
    )
    .map((f) => ({ value: String(f.id), label: `${f.name} (v${f.version})` }))
);

const scopeOptions = computed(() => [
  { value: 'platform', label: 'Platform Seed' },
  ...pmsEntitiesCatalog.map((e) => ({ value: String(e.id), label: e.name }))
]);

const stateOptions = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' }
];

const shareStatusTransitionOptions: StatusTransitionOption[] = [
  {
    value: 'PENDING',
    label: 'Pending',
    color: 'warning',
    description: 'Awaiting sharing review decision'
  },
  {
    value: 'ACCEPT_FOR_ALL',
    label: 'Accept for All',
    color: 'success',
    description: 'Shared across all entities on the platform'
  },
  {
    value: 'ACCEPT_FOR_THIS',
    label: 'Accept for This',
    color: 'blue',
    description: 'Accepted for the owning entity only'
  },
  {
    value: 'REJECT',
    label: 'Reject',
    color: 'error',
    description: 'Declined from shared reference catalog',
    requiresReason: true,
    reasonLabel: 'Rejection Reason'
  }
];

const isColVisible = (key: string) =>
  columns.value.find((c) => c.key === key)?.visible ?? true;

const visibleColCount = computed(() => columns.value.filter((c) => c.visible).length);

function handleToggleColumn(key: string) {
  const col = columns.value.find((c) => c.key === key);
  if (col && col.hideable !== false) col.visible = !col.visible;
}

const activeFilterCount = computed(() => {
  let count = 0;
  if (frameworkFilter.value) count += 1;
  if (subjectFilter.value) count += 1;
  if (scopeFilter.value) count += 1;
  if (statusFilter.value) count += 1;
  if (stateFilter.value) count += 1;
  return count;
});

function resetFilters() {
  frameworkFilter.value = '';
  subjectFilter.value = '';
  scopeFilter.value = '';
  statusFilter.value = '';
  stateFilter.value = '';
  currentPage.value = 1;
}

watch(searchQuery, () => {
  currentPage.value = 1;
});

const filteredRows = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const list = evaluationSchemesStore.value.filter((s) => {
    if (frameworkFilter.value && s.performance_framework_id !== Number(frameworkFilter.value)) {
      return false;
    }
    if (subjectFilter.value && s.subject_lookup_value_id !== subjectFilter.value) return false;
    if (scopeFilter.value === 'platform' && s.entity_id !== null) return false;
    if (
      scopeFilter.value &&
      scopeFilter.value !== 'platform' &&
      s.entity_id !== Number(scopeFilter.value)
    ) {
      return false;
    }
    if (statusFilter.value && s.status_lookup_value_id !== statusFilter.value) return false;
    if (stateFilter.value && s.state !== stateFilter.value) return false;
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.code.toLowerCase().includes(q) ||
      getSchemeFrameworkDisplay(s.performance_framework_id).toLowerCase().includes(q) ||
      getEvaluationSubjectLabel(s.subject_lookup_value_id).toLowerCase().includes(q)
    );
  });

  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return [...list].sort((a, b) => {
    switch (sortKey.value) {
      case 'framework':
        return (
          getSchemeFrameworkDisplay(a.performance_framework_id).localeCompare(
            getSchemeFrameworkDisplay(b.performance_framework_id)
          ) * dir
        );
      case 'subject':
        return (
          getEvaluationSubjectLabel(a.subject_lookup_value_id).localeCompare(
            getEvaluationSubjectLabel(b.subject_lookup_value_id)
          ) * dir
        );
      case 'default':
        return (Number(b.is_default) - Number(a.is_default)) * dir;
      case 'components':
        return (
          (getSchemeWeightStats(a.id).totalComponents -
            getSchemeWeightStats(b.id).totalComponents) *
          dir
        );
      case 'status':
        return (
          getShareStatusLabel(a.status_lookup_value_id).localeCompare(
            getShareStatusLabel(b.status_lookup_value_id)
          ) * dir
        );
      case 'state':
        return a.state.localeCompare(b.state) * dir;
      case 'name':
      default:
        return a.name.localeCompare(b.name) * dir;
    }
  });
});

const paginatedRows = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredRows.value.slice(start, start + perPage.value);
});

const isAllSelected = computed(
  () =>
    paginatedRows.value.length > 0 &&
    paginatedRows.value.every((r) => selectedRowIds.value.includes(r.id))
);

const isPartiallySelected = computed(() => {
  const count = paginatedRows.value.filter((r) => selectedRowIds.value.includes(r.id)).length;
  return count > 0 && count < paginatedRows.value.length;
});

function selectAllFiltered() {
  selectedRowIds.value = filteredRows.value.map((r) => r.id);
}

function toggleSelectAll(checked: boolean) {
  const pageIds = paginatedRows.value.map((r) => r.id);
  if (checked) {
    selectedRowIds.value = Array.from(new Set([...selectedRowIds.value, ...pageIds]));
  } else {
    selectedRowIds.value = selectedRowIds.value.filter((id) => !pageIds.includes(id));
  }
}

function toggleSelectRow(id: number, checked: boolean) {
  if (checked) {
    if (!selectedRowIds.value.includes(id)) selectedRowIds.value = [...selectedRowIds.value, id];
  } else {
    selectedRowIds.value = selectedRowIds.value.filter((x) => x !== id);
  }
}

function toggleColumnSort(key: string) {
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortKey.value = key;
    sortOrder.value = 'asc';
  }
}

function openView(row: EvaluationSchemeRecord) {
  router.push(`/pms/evaluation-schemes/${row.id}`);
}

function openEdit(row: EvaluationSchemeRecord) {
  router.push(`/pms/evaluation-schemes/${row.id}/edit`);
}

/**
 * Row `⋯` Action `Add Component`: navigates straight to Tab 2 (`Components`)
 * because of conditional criteria rules, `min_evaluators`, `missing_rule`, and
 * 2-level block weight math.
 */
function openAddComponentFullPage(row: EvaluationSchemeRecord) {
  if (isEvaluationSchemeLocked(row)) return;
  router.push({
    path: `/pms/evaluation-schemes/${row.id}/edit`,
    query: { tab: 'components', add: '1' }
  });
}

// ─── Quick-Create Modal (`<= 10` Required Parent Fields + Expand Full Form) ──
const showQuickCreateModal = ref(false);
const quickForm = reactive({
  entity_id: '',
  name: '',
  performance_framework_id: '',
  subject_lookup_value_id: '' as EvaluationSubject | '',
  is_default: false,
  requires_subject_signature: true
});
const quickErrors = reactive<Record<string, string>>({});

// A framework owned by another entity is dropped when the entity changes.
watch(
  () => quickForm.entity_id,
  () => {
    if (
      quickForm.performance_framework_id &&
      !editableFrameworkOptions.value.some((o) => o.value === String(quickForm.performance_framework_id))
    ) {
      quickForm.performance_framework_id = '';
    }
  }
);

const quickSupportsSignature = computed(() =>
  subjectSupportsPersonalSignature(quickForm.subject_lookup_value_id)
);

watch(
  () => quickForm.subject_lookup_value_id,
  (nextSubj) => {
    if (!nextSubj) return;
    quickForm.requires_subject_signature = subjectSupportsPersonalSignature(nextSubj);
  }
);

const quickExistingDefaultScheme = computed(() =>
  getExistingDefaultSchemeForSubject(
    quickForm.performance_framework_id,
    quickForm.subject_lookup_value_id,
    null,
    quickForm.entity_id
  )
);

const quickDefaultSchemeDescription = computed(() => {
  if (quickForm.is_default && quickExistingDefaultScheme.value) {
    return `Will replace "${quickExistingDefaultScheme.value.code}" as the default scheme for this subject and entity.`;
  }
  return 'Used when no scheme scope rule in Monitoring Setup matches the subject.';
});

function clearQuickError(key: string) {
  if (quickErrors[key]) delete quickErrors[key];
}

function openCreate() {
  quickForm.entity_id = '';
  quickForm.name = '';
  quickForm.performance_framework_id = '';
  quickForm.subject_lookup_value_id = '';
  quickForm.is_default = false;
  quickForm.requires_subject_signature = false;
  Object.keys(quickErrors).forEach((k) => delete quickErrors[k]);
  showQuickCreateModal.value = true;
}

function handleQuickCreateSave() {
  Object.keys(quickErrors).forEach((k) => delete quickErrors[k]);
  const cleanName = quickForm.name.trim();

  if (!cleanName) quickErrors.name = 'Name is required.';
  if (!quickForm.performance_framework_id) {
    quickErrors.framework = 'Framework is required.';
  } else {
    const fwCheck = Number(quickForm.performance_framework_id);
    const fwRec = performanceFrameworksStore.value.find((f) => f.id === fwCheck);
    if (fwRec && isFrameworkVersionLocked(fwRec)) {
      quickErrors.framework = 'Selected framework version is locked.';
    } else if (
      cleanName &&
      evaluationSchemesStore.value.some(
        (s) =>
          s.performance_framework_id === fwCheck &&
          s.name.trim().toLowerCase() === cleanName.toLowerCase()
      )
    ) {
      quickErrors.name = 'A scheme with this name already exists in this framework.';
    }
  }
  if (!quickForm.subject_lookup_value_id) quickErrors.subject = 'Subject is required.';

  if (Object.keys(quickErrors).length > 0) return;

  const fwId = Number(quickForm.performance_framework_id);
  const subj = quickForm.subject_lookup_value_id as EvaluationSubject;
  const effectiveSigns =
    subjectSupportsPersonalSignature(subj) && quickForm.requires_subject_signature;

  if (quickForm.is_default) {
    const ownerId = quickForm.entity_id ? Number(quickForm.entity_id) : null;
    for (const other of evaluationSchemesStore.value) {
      // One default per framework + subject + owner: an entity default leaves the platform default alone.
      if (
        other.performance_framework_id === fwId &&
        other.subject_lookup_value_id === subj &&
        other.entity_id === ownerId
      ) {
        other.is_default = false;
      }
    }
  }

  const newId = nextEvaluationSchemeId();
  const mintedCode = mintEvaluationSchemeCode(cleanName, fwId);
  evaluationSchemesStore.value.unshift({
    id: newId,
    uuid: `es-${newId}`,
    performance_framework_id: fwId,
    code: mintedCode,
    name: cleanName,
    subject_lookup_value_id: subj,
    entity_id: quickForm.entity_id ? Number(quickForm.entity_id) : null,
    is_default: quickForm.is_default,
    requires_subject_signature: effectiveSigns,
    evaluation_period_type_lookup_value_id: null,
    rating_level_set_id: null,
    status_lookup_value_id: 'PENDING',
    user_id: 1,
    state: 'active'
  });

  showQuickCreateModal.value = false;
  toast.success('Evaluation scheme created.');
}

function handleExpandFullForm() {
  const query: Record<string, string> = {};
  if (quickForm.entity_id) query.entity_id = String(quickForm.entity_id);
  if (quickForm.name.trim()) query.name = quickForm.name.trim();
  if (quickForm.performance_framework_id) {
    query.performance_framework_id = String(quickForm.performance_framework_id);
  }
  if (quickForm.subject_lookup_value_id) query.subject = quickForm.subject_lookup_value_id;
  query.is_default = String(quickForm.is_default);
  query.requires_subject_signature = String(quickForm.requires_subject_signature);
  showQuickCreateModal.value = false;
  router.push({ path: '/pms/evaluation-schemes/create', query });
}

function handleOpenStateTransition(row: EvaluationSchemeRecord) {
  openStateModal({
    entityType: 'Evaluation Scheme',
    entityName: row.name,
    current: row.state,
    onApply: (nextState, reason) => {
      const prev = row.state;
      row.state = nextState;
      if (prev !== nextState) {
        recordPmsActivityChange({
          entityKind: 'evaluation_scheme',
          recordId: row.id,
          category: 'status',
          action: `changed state to ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}`
        });
      }
      toast.success(
        `"${row.name}" is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
}

function handleOpenStatusTransition(row: EvaluationSchemeRecord) {
  openStatusModal({
    entityType: 'Evaluation Scheme Status',
    entityName: row.name,
    current: row.status_lookup_value_id,
    currentLabel: getShareStatusLabel(row.status_lookup_value_id),
    currentColor: getShareStatusBadgeColor(row.status_lookup_value_id),
    options: shareStatusTransitionOptions,
    onApply: (nextStatus, reason) => {
      const prevLabel = getShareStatusLabel(row.status_lookup_value_id);
      const prev = row.status_lookup_value_id;
      row.status_lookup_value_id = nextStatus as LookupValueStatus;
      if (prev !== row.status_lookup_value_id) {
        recordPmsActivityChange({
          entityKind: 'evaluation_scheme',
          recordId: row.id,
          category: 'status',
          action: `changed sharing status from ${prevLabel} to ${getShareStatusLabel(row.status_lookup_value_id)}${reason ? ` (${reason})` : ''}`
        });
      }
      toast.success(
        `Sharing status for "${row.name}" updated to ${getShareStatusLabel(row.status_lookup_value_id)}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
}

async function handleToggleState(row: EvaluationSchemeRecord) {
  const ok =
    row.state === 'active'
      ? await confirmDeactivate({
          entityType: 'Evaluation Scheme',
          entityName: row.name
        })
      : await confirmActivate({
          entityType: 'Evaluation Scheme',
          entityName: row.name
        });
  if (!ok) return;
  row.state = row.state === 'active' ? 'inactive' : 'active';
  recordPmsActivityChange({
    entityKind: 'evaluation_scheme',
    recordId: row.id,
    category: 'status',
    action: `changed state to ${row.state === 'active' ? 'Active' : 'Inactive'}`
  });
  toast.info(`"${row.name}" marked ${row.state === 'active' ? 'Active' : 'Inactive'}.`);
}

async function handleDelete(row: EvaluationSchemeRecord) {
  if (isEvaluationSchemeLocked(row)) {
    toast.error('Schemes owned by a locked framework version cannot be deleted.');
    return;
  }
  const schemeRefs = getEvaluationSchemeReferenceSummary(row.id);
  if (schemeRefs) {
    toast.error(`Cannot delete "${row.name}". ${schemeRefs}`);
    return;
  }
  const ok = await confirmDelete({
    entityType: 'Evaluation Scheme',
    entityName: row.name
  });
  if (!ok) return;
  evaluationSchemesStore.value = evaluationSchemesStore.value.filter((s) => s.id !== row.id);
  evaluationSchemeComponentsStore.value = evaluationSchemeComponentsStore.value.filter(
    (c) => c.evaluation_scheme_id !== row.id
  );
  removePmsRecordActivityLogs('evaluation_scheme', [row.id]);
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== row.id);
  toast.success(`Deleted ${row.name}.`);
}

async function handleBulkDelete() {
  if (selectedRowIds.value.length === 0) return;
  const deletable = evaluationSchemesStore.value.filter(
    (s) =>
      selectedRowIds.value.includes(s.id) &&
      !isEvaluationSchemeLocked(s) &&
      !getEvaluationSchemeReferenceSummary(s.id)
  );
  if (deletable.length === 0) {
    toast.error('Selected schemes belong to locked framework versions or are still referenced by other records.');
    return;
  }
  const count = deletable.length;
  const ok = await confirmDelete({
    entityType: count === 1 ? 'Evaluation Scheme' : 'Evaluation Schemes',
    count
  });
  if (!ok) return;
  const ids = new Set(deletable.map((s) => s.id));
  evaluationSchemesStore.value = evaluationSchemesStore.value.filter((s) => !ids.has(s.id));
  evaluationSchemeComponentsStore.value = evaluationSchemeComponentsStore.value.filter(
    (c) => !ids.has(c.evaluation_scheme_id)
  );
  removePmsRecordActivityLogs('evaluation_scheme', ids);
  selectedRowIds.value = [];
  toast.success(`Deleted ${count} evaluation scheme${count === 1 ? '' : 's'}.`);
}

function getRowActionItems(row: EvaluationSchemeRecord): DropdownMenuItem[] {
  const locked = isEvaluationSchemeLocked(row);
  return [
    { key: 'view', label: 'View', icon: Eye, onClick: () => openView(row) },
    { key: 'edit', label: 'Edit', icon: Edit2, onClick: () => openEdit(row) },
    {
      key: 'add-component',
      label: 'Add Component',
      icon: Plus,
      disabled: locked,
      onClick: () => openAddComponentFullPage(row)
    },
    { key: 'div-state', divider: true },
    {
      key: 'toggle-state',
      label: row.state === 'active' ? 'Deactivate' : 'Activate',
      icon: Power,
      disabled: locked,
      onClick: () => handleToggleState(row)
    },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      // Always clickable: on a locked or referenced record the handler says why it cannot be deleted.
      onClick: () => handleDelete(row)
    }
  ];
}
</script>

<template>
  <div class="list-page">
    <AppBreadcrumb :items="[{ label: 'Evaluation Schemes' }]" :noMargin="true" />

    <AppDataTable
      title="Evaluation Schemes"
      subtitle="Weighted evaluation recipes defining plan achievement, multi-rater criteria blocks, anonymity, and missing-rater fallback rules per subject."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search scheme..."
      :columns="columns"
      v-model:currentSort="sortKey"
      v-model:sortOrder="sortOrder"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      :totalEntries="filteredRows.length"
      :filterCount="activeFilterCount"
      :showSort="true"
      :sortOptions="sortOptions"
      cellDensity="compact"
      headerColor="gray"
      @toggleColumn="handleToggleColumn"
      @resetFilter="resetFilters"
    >
      <template #actions>
        <AppButton variant="primary" size="sm" @click="openCreate">
          <template #icon-left><Plus :size="15" /></template>
          Create Evaluation Scheme
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="frameworkFilter"
            label="Framework"
            placeholder="Select Framework"
            :options="[{ value: '', label: 'All Frameworks' }, ...frameworkOptions]"
            :clearable="true"
            :teleport="true"
            @update:model-value="currentPage = 1"
          />
          <FormSelect
            v-model="subjectFilter"
            label="Subject"
            placeholder="Select Subject"
            :options="[{ value: '', label: 'All Subjects' }, ...evaluationSubjectOptions]"
            :clearable="true"
            :teleport="true"
            @update:model-value="currentPage = 1"
          />
          <FormSelect
            v-model="scopeFilter"
            label="Scope"
            placeholder="Select Scope"
            :options="[{ value: '', label: 'All Scopes' }, ...scopeOptions]"
            :clearable="true"
            :teleport="true"
            @update:model-value="currentPage = 1"
          />
          <FormSelect
            v-model="statusFilter"
            label="Status"
            placeholder="Select Status"
            :options="[{ value: '', label: 'All Statuses' }, ...lookupValueStatusOptions]"
            :clearable="true"
            :teleport="true"
            @update:model-value="currentPage = 1"
          />
          <FormSelect
            v-model="stateFilter"
            label="State"
            placeholder="Select State"
            :options="[{ value: '', label: 'All States' }, ...stateOptions]"
            :clearable="true"
            :teleport="true"
            @update:model-value="currentPage = 1"
          />
        </div>
        <div v-if="activeFilterCount > 0" class="filter-panel-footer">
          <AppButton variant="secondary-gray" size="sm" @click="resetFilters">
            Reset Filters
          </AppButton>
        </div>
      </template>

      <table class="erp-table">
        <thead>
          <tr>
            <th class="th-checkbox">
              <FormCheckbox :modelValue="isAllSelected" :indeterminate="isPartiallySelected" size="sm" aria-label="Select all evaluation schemes on page" @update:modelValue="(v) => toggleSelectAll(Boolean(v))" />
            </th>
            <th class="th-row-num">#</th>
            <th v-if="isColVisible('scheme')" class="th-lead">
              <div class="lead-cell-wrap">
                <button type="button" class="th-sort-btn" @click="toggleColumnSort('name')">
                  <span>Scheme Name</span>
                  <ArrowUp
                    v-if="sortKey === 'name' && sortOrder === 'asc'"
                    :size="16"
                    class="th-sort-icon"
                  />
                  <ArrowDown
                    v-else-if="sortKey === 'name' && sortOrder === 'desc'"
                    :size="16"
                    class="th-sort-icon"
                  />
                </button>
              </div>
            </th>
            <th v-if="isColVisible('framework')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('framework')">
                <span>Framework</span>
                <ArrowUp
                  v-if="sortKey === 'framework' && sortOrder === 'asc'"
                  :size="16"
                  class="th-sort-icon"
                />
                <ArrowDown
                  v-else-if="sortKey === 'framework' && sortOrder === 'desc'"
                  :size="16"
                  class="th-sort-icon"
                />
              </button>
            </th>
            <th v-if="isColVisible('subject')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('subject')">
                <span>Subject</span>
                <ArrowUp
                  v-if="sortKey === 'subject' && sortOrder === 'asc'"
                  :size="16"
                  class="th-sort-icon"
                />
                <ArrowDown
                  v-else-if="sortKey === 'subject' && sortOrder === 'desc'"
                  :size="16"
                  class="th-sort-icon"
                />
              </button>
            </th>
            <th v-if="isColVisible('default')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('default')">
                <span>Default</span>
                <ArrowUp
                  v-if="sortKey === 'default' && sortOrder === 'asc'"
                  :size="16"
                  class="th-sort-icon"
                />
                <ArrowDown
                  v-else-if="sortKey === 'default' && sortOrder === 'desc'"
                  :size="16"
                  class="th-sort-icon"
                />
              </button>
            </th>
            <th v-if="isColVisible('signs')">Signs</th>
            <th v-if="isColVisible('components')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('components')">
                <span>Components</span>
                <ArrowUp
                  v-if="sortKey === 'components' && sortOrder === 'asc'"
                  :size="16"
                  class="th-sort-icon"
                />
                <ArrowDown
                  v-else-if="sortKey === 'components' && sortOrder === 'desc'"
                  :size="16"
                  class="th-sort-icon"
                />
              </button>
            </th>
            <th v-if="isColVisible('period')">Period</th>
            <th v-if="isColVisible('scope')">Scope</th>
            <th v-if="isColVisible('status')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('status')">
                <span>Status</span>
                <ArrowUp
                  v-if="sortKey === 'status' && sortOrder === 'asc'"
                  :size="16"
                  class="th-sort-icon"
                />
                <ArrowDown
                  v-else-if="sortKey === 'status' && sortOrder === 'desc'"
                  :size="16"
                  class="th-sort-icon"
                />
              </button>
            </th>
            <th v-if="isColVisible('state')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('state')">
                <span>State</span>
                <ArrowUp
                  v-if="sortKey === 'state' && sortOrder === 'asc'"
                  :size="16"
                  class="th-sort-icon"
                />
                <ArrowDown
                  v-else-if="sortKey === 'state' && sortOrder === 'desc'"
                  :size="16"
                  class="th-sort-icon"
                />
              </button>
            </th>
            <th v-if="isColVisible('actions')" class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="paginatedRows.length === 0">
            <td :colspan="visibleColCount + 2" class="empty-cell">
              No evaluation schemes match the active filters.
            </td>
          </tr>
          <tr
            v-for="(row, rowIndex) in paginatedRows"
            :key="row.id"
            class="clickable-row"
            :class="{ 'row-selected': selectedRowIds.includes(row.id) }"
            @click="openView(row)"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox :modelValue="selectedRowIds.includes(row.id)" size="sm" :aria-label="`Select ${row.code}`" @update:modelValue="(v) => toggleSelectRow(row.id, Boolean(v))" />
            </td>
            <td class="td-row-num tabular-nums">{{ (currentPage - 1) * perPage + rowIndex + 1 }}</td>
            <td v-if="isColVisible('scheme')" class="td-lead">
              <div class="lead-cell-wrap">
                <div class="lead-text-stack">
                  <span class="cell-primary">{{ row.name }}</span>
                  <span class="cell-subtext tabular-nums">{{ row.code }}</span>
                </div>
              </div>
            </td>
            <td v-if="isColVisible('framework')" class="cell-nowrap">
              {{ getSchemeFrameworkDisplay(row.performance_framework_id) }}
            </td>
            <td v-if="isColVisible('subject')">
              <BaseBadge
                :color="getEvaluationSubjectBadgeColor(row.subject_lookup_value_id)"
                size="sm"
                rounded="pill"
              >
                {{ getEvaluationSubjectLabel(row.subject_lookup_value_id) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('default')">
              <FormToggle :modelValue="row.is_default" size="sm" disabled :label="row.is_default ? 'Yes' : 'No'" />
            </td>
            <td v-if="isColVisible('signs')">
              <FormToggle :modelValue="row.requires_subject_signature" size="sm" disabled :label="row.requires_subject_signature ? 'Yes' : 'No'" />
            </td>
            <td v-if="isColVisible('components')" class="tabular-nums">
              {{ getSchemeWeightStats(row.id).totalComponents }}
              <template v-if="getSchemeWeightStats(row.id).blockCount > 0">
                ({{ getSchemeWeightStats(row.id).blockCount }} blk)
              </template>
            </td>
            <td v-if="isColVisible('period')" class="cell-nowrap">
              {{ getSchemePeriodDisplay(row.evaluation_period_type_lookup_value_id, row.performance_framework_id) }}
            </td>
            <td v-if="isColVisible('scope')" class="cell-nowrap">
              {{ getSchemeScopeLabel(row.entity_id) }}
            </td>
            <td v-if="isColVisible('status')" @click.stop>
              <BaseBadge
                clickable
                :color="getShareStatusBadgeColor(row.status_lookup_value_id)"
                size="sm"
                rounded="pill"
                title="Click to change sharing status"
                @click="handleOpenStatusTransition(row)"
              >
                {{ getShareStatusLabel(row.status_lookup_value_id) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('state')" @click.stop>
              <BaseBadge
                clickable
                :color="row.state === 'active' ? 'success' : 'gray'"
                size="sm"
                rounded="pill"
                title="Click to change record state"
                @click="handleOpenStateTransition(row)"
              >
                {{ row.state === 'active' ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('actions')" class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getRowActionItems(row)" align="right" minWidth="184px">
                <template #trigger="{ toggle }">
                  <button
                    type="button"
                    class="btn-action-dots"
                    aria-label="Evaluation scheme actions"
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
      :totalCount="filteredRows.length"
      :showChangeStatus="false"
      :showActivate="false"
      :showDeactivate="false"
      :showDuplicate="false"
      :showEdit="false"
      :showExport="false"
      :showMore="false"
      @selectAll="selectAllFiltered"
      @delete="handleBulkDelete"
      @close="selectedRowIds = []"
      @clear="selectedRowIds = []"
    />

    <!-- Quick-Create Modal: `+ Create Evaluation Scheme` -->
    <QuickCreateModal
      v-model:show="showQuickCreateModal"
      title="Create Evaluation Scheme"
      save-label="Save"
      :show-expand-button="true"
      width="md"
      @save="handleQuickCreateSave"
      @expand="handleExpandFullForm"
    >
      <div class="modal-form-stack">
        <div class="modal-grid-2">
          <FormEntitySelect
            v-model="quickForm.entity_id"
            label="Entity"
            placeholder="Select Entity"
            :options="entityOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormInput
            v-model="quickForm.name"
            label="Name"
            placeholder=""
            required
            :error="quickErrors.name"
            @update:model-value="clearQuickError('name')"
          />
          <FormSelect
            v-model="quickForm.performance_framework_id"
            label="Framework"
            placeholder="Select Framework"
            :options="editableFrameworkOptions"
            required
            :error="quickErrors.framework"
            :teleport="true"
            @update:model-value="clearQuickError('framework')"
          />
          <FormSelect
            v-model="quickForm.subject_lookup_value_id"
            label="Subject"
            placeholder="Select Subject"
            :options="evaluationSubjectOptions"
            required
            :error="quickErrors.subject"
            :teleport="true"
            @update:model-value="clearQuickError('subject')"
          />
        </div>

        <div class="modal-checkbox-grid">
          <FormCheckbox
            v-model="quickForm.is_default"
            size="sm"
            label="Default Scheme"
            :description="quickDefaultSchemeDescription"
          />
          <FormCheckbox
            v-model="quickForm.requires_subject_signature"
            size="sm"
            label="Subject Signature"
            :disabled="!quickSupportsSignature"
            :description="
              quickSupportsSignature || !quickForm.subject_lookup_value_id
                ? 'Evaluated person must sign to agree or record disagreement reason.'
                : 'Applies only to Employee and Unit Leader personal appraisals.'
            "
          />
        </div>
      </div>
    </QuickCreateModal>
  </div>
</template>

<style scoped>
.list-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  font-family: var(--qmt-font-family-sans);
}

.modal-form-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.modal-checkbox-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  align-items: start;
}

@media (max-width: 640px) {
  .modal-grid-2,
  .modal-checkbox-grid {
    grid-template-columns: 1fr;
  }
}

.erp-table tbody tr:last-child td {
  border-bottom: none;
}

.clickable-row {
  cursor: pointer;
  transition: background-color 0.12s ease;
}

.erp-table thead th.th-lead,
.erp-table tbody td.td-lead,
.th-lead,
.td-lead {
  min-width: 240px;
}

.drawer-hierarchy-td {
  padding-left: 14px !important;
}

.lead-cell-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
}

.lead-text-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.th-sort-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  border: none;
  background: transparent;
  font: inherit;
  color: inherit;
  cursor: pointer;
}

.th-sort-icon {
  color: var(--alias-color-icon-secondary);
}

.th-actions,
.td-actions {
  width: 80px;
  text-align: center;
  padding-right: 24px !important;
  white-space: nowrap;
}

.cell-primary {
  font-size: var(--qmt-font-size-sm);
  font-weight: 500;
  line-height: 18px;
  color: var(--alias-color-text-secondary);
  white-space: nowrap;
}

.cell-subtext {
  font-size: var(--qmt-font-size-xs);
  font-weight: 400;
  line-height: 16px;
  color: var(--alias-color-text-tertiary);
}

.cell-nowrap {
  white-space: nowrap;
}

.policy-text {
  font-size: var(--qmt-font-size-xs);
  color: var(--alias-color-text-secondary);
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

.empty-cell {
  text-align: left;
  padding: 32px 24px !important;
  color: var(--alias-color-text-tertiary) !important;
  font-size: var(--qmt-font-size-sm);
}

.btn-action-dots {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: none;
  border-radius: var(--alias-radius-lg);
  background: transparent;
  color: var(--alias-color-icon-tertiary);
  cursor: pointer;
  outline: none !important;
  box-shadow: none !important;
}

.btn-action-dots:hover {
  background: var(--alias-color-background-hover);
  color: var(--alias-color-icon-secondary);
}

.drawer-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.drawer-card {
  background-color: var(--alias-color-background-surface-elevated);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-xl);
  padding: 20px;
}

.drawer-flush {
  padding: 0;
  overflow: hidden;
}

.table-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 24px;
}

.drawer-table-wrap {
  width: 100%;
  overflow-x: auto;
}

.drawer-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-family: var(--qmt-font-family-sans);
}

.drawer-table th {
  height: 34px;
  padding: 7px 14px;
  font-size: var(--qmt-font-size-xs);
  font-weight: 600;
  line-height: 16px;
  color: var(--alias-color-text-secondary);
  border-top: 1px solid var(--alias-color-border-subtle);
  border-bottom: 1px solid var(--alias-color-border-subtle);
  background-color: var(--alias-color-background-primary);
  white-space: nowrap;
}

.drawer-table td {
  height: 38px;
  padding: 7px 14px;
  font-size: var(--qmt-font-size-sm);
  font-weight: 400;
  line-height: 18px;
  color: var(--alias-color-text-secondary);
  border-bottom: 1px solid var(--alias-color-border-subtle);
  vertical-align: middle;
}

.section-heading {
  margin: 0;
  font-size: var(--qmt-font-size-md);
  font-weight: 600;
  color: var(--alias-color-text-secondary);
}

.drawer-section-count {
  font-size: var(--qmt-font-size-xs);
  font-weight: 500;
  color: var(--alias-color-text-tertiary);
}

.kv-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.kv-item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}

.kv-label {
  font-size: var(--qmt-font-size-xs);
  font-weight: 500;
  color: var(--alias-color-text-tertiary);
}

.kv-value {
  font-size: var(--qmt-font-size-sm);
  font-weight: 400;
  color: var(--alias-color-text-secondary);
}

.kv-strong {
  font-weight: 600;
}
</style>

