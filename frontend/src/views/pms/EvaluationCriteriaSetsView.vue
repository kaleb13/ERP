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
import FormEntitySelect from '../../components/common/forms/FormEntitySelect.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import { useToast } from '../../composables/useToast';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import {
  useStatusTransitionModal,
  type StatusTransitionOption
} from '../../composables/useStatusTransitionModal';
import {
  evaluationCriteriaSetsStore,
  evaluationCriteriaStore,
  performanceFrameworksStore,
  pmsEntitiesCatalog,
  evaluationCriteriaUseOptions,
  competencyCatalogOptions,
  lookupValueStatusOptions,
  getCriteriaUseLabel,
  getCriteriaUseBadgeColor,
  getCriteriaSetScaleLabel,
  getCriteriaSetScaleCode,
  getCriteriaSetFrameworkDisplay,
  getCriteriaSetScopeLabel,
  getCompatibleScaleOptionsForCriteriaUse,
  getScaleNormalizedScoreBounds,
  getShareStatusLabel,
  getShareStatusBadgeColor,
  getSetCriteriaOrdered,
  getSetLeafWeightStats,
  mintCriteriaSetCode,
  nextEvaluationCriteriaSetId,
  nextEvaluationCriterionId,
  type EvaluationCriteriaSetRecord,
  type EvaluationCriteriaUse,
  type CompetencyCatalogKey,
  type LookupValueStatus
} from './evaluationCriteriaSetData';
import { isFrameworkVersionLocked } from './performanceFrameworkData';
import {
  getCriteriaSetLockInfo,
  getCriteriaSetReferenceSummary
} from './pmsReferenceGuards';
import {
  recordPmsActivityChange,
  removePmsRecordActivityLogs
} from './pmsActivityLogData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStateModal, openStatusModal } = useStatusTransitionModal();

const searchQuery = ref('');
const useFilter = ref<EvaluationCriteriaUse | ''>('');
const frameworkFilter = ref<string>('');
const scopeFilter = ref<string>('');
const statusFilter = ref<LookupValueStatus | ''>('');
const stateFilter = ref<'active' | 'inactive' | ''>('');

const sortKey = ref('name');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);

function stripRichHtml(html: string | null | undefined): string {
  if (!html) return '';
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

const columns = ref<ColumnDef[]>([
  { key: 'set', label: 'Criteria Set Name', visible: true, sortable: true, hideable: false },
  { key: 'use', label: 'Purpose', visible: true, sortable: true },
  { key: 'scale', label: 'Scale', visible: true, sortable: true },
  { key: 'framework', label: 'Framework', visible: true, sortable: true },
  { key: 'criteria', label: 'Criteria', visible: true, sortable: true },
  { key: 'weight', label: 'Leaf Weight', visible: true, sortable: false },
  { key: 'scope', label: 'Scope', visible: false, sortable: true },
  { key: 'status', label: 'Status', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: false, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'name', label: 'Criteria Set Name' },
  { key: 'use', label: 'Purpose' },
  { key: 'scale', label: 'Scale' },
  { key: 'framework', label: 'Framework' },
  { key: 'criteria', label: 'Criteria' },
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

const frameworkSelectOptions = computed(() =>
  performanceFrameworksStore.value
    .filter((f) => f.state === 'active')
    .map((f) => ({ value: String(f.id), label: `${f.name} (v${f.version})` }))
);

/** Quick Create: unlocked frameworks the chosen entity may use (platform seeds + its own lineage). */
const editableFrameworkSelectOptions = computed(() =>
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

const frameworkFilterOptions = computed(() => [
  { value: 'all_frameworks', label: 'All frameworks (Unpinned)' },
  ...frameworkSelectOptions.value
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
  if (useFilter.value) count += 1;
  if (frameworkFilter.value) count += 1;
  if (scopeFilter.value) count += 1;
  if (statusFilter.value) count += 1;
  if (stateFilter.value) count += 1;
  return count;
});

function resetFilters() {
  useFilter.value = '';
  frameworkFilter.value = '';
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
  const list = evaluationCriteriaSetsStore.value.filter((s) => {
    if (useFilter.value && s.use_lookup_value_id !== useFilter.value) return false;
    if (frameworkFilter.value === 'all_frameworks' && s.performance_framework_id !== null) {
      return false;
    }
    if (
      frameworkFilter.value &&
      frameworkFilter.value !== 'all_frameworks' &&
      s.performance_framework_id !== Number(frameworkFilter.value)
    ) {
      return false;
    }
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
      stripRichHtml(s.description).toLowerCase().includes(q) ||
      getCriteriaUseLabel(s.use_lookup_value_id).toLowerCase().includes(q) ||
      getCriteriaSetScaleLabel(s.rating_scale_id).toLowerCase().includes(q) ||
      getCriteriaSetFrameworkDisplay(s.performance_framework_id).toLowerCase().includes(q)
    );
  });

  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return [...list].sort((a, b) => {
    switch (sortKey.value) {
      case 'use':
        return (
          getCriteriaUseLabel(a.use_lookup_value_id).localeCompare(
            getCriteriaUseLabel(b.use_lookup_value_id)
          ) * dir
        );
      case 'scale':
        return (
          getCriteriaSetScaleLabel(a.rating_scale_id).localeCompare(
            getCriteriaSetScaleLabel(b.rating_scale_id)
          ) * dir
        );
      case 'framework':
        return (
          getCriteriaSetFrameworkDisplay(a.performance_framework_id).localeCompare(
            getCriteriaSetFrameworkDisplay(b.performance_framework_id)
          ) * dir
        );
      case 'criteria':
        return (
          (getSetLeafWeightStats(a.id).leafCount -
            getSetLeafWeightStats(b.id).leafCount) *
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

function openView(row: EvaluationCriteriaSetRecord) {
  router.push(`/pms/criteria-sets/${row.id}`);
}

function openEdit(row: EvaluationCriteriaSetRecord) {
  router.push(`/pms/criteria-sets/${row.id}/edit`);
}

// ─── Quick-Create Modal (`<= 10` Required Parent Fields + Expand Full Form) ──
const showQuickCreateModal = ref(false);
const quickForm = reactive({
  entity_id: '',
  name: '',
  use_lookup_value_id: '' as EvaluationCriteriaUse | '',
  rating_scale_id: '',
  performance_framework_id: '',
  pass_score: '' as string | number
});
const quickErrors = reactive<Record<string, string>>({});

// A framework owned by another entity is dropped when the entity changes.
watch(
  () => quickForm.entity_id,
  () => {
    if (
      quickForm.performance_framework_id &&
      !editableFrameworkSelectOptions.value.some((o) => o.value === String(quickForm.performance_framework_id))
    ) {
      quickForm.performance_framework_id = '';
    }
  }
);

const quickEntityId = computed<number | null>(() =>
  quickForm.entity_id ? Number(quickForm.entity_id) : null
);

const quickScaleOptions = computed(() =>
  getCompatibleScaleOptionsForCriteriaUse(quickForm.use_lookup_value_id, null, quickEntityId.value)
);

const quickPassScoreBounds = computed(() =>
  getScaleNormalizedScoreBounds(quickForm.rating_scale_id)
);

watch(
  () => [quickForm.use_lookup_value_id, quickForm.entity_id] as const,
  ([nextUse]) => {
    if (!quickForm.rating_scale_id) return;
    const allowed = getCompatibleScaleOptionsForCriteriaUse(nextUse, null, quickEntityId.value);
    if (!allowed.some((o) => o.value === quickForm.rating_scale_id)) {
      quickForm.rating_scale_id = '';
    }
  }
);

function clearQuickError(key: string) {
  if (quickErrors[key]) delete quickErrors[key];
}

function openCreate() {
  quickForm.entity_id = '';
  quickForm.name = '';
  quickForm.use_lookup_value_id = '';
  quickForm.rating_scale_id = '';
  quickForm.performance_framework_id = '';
  quickForm.pass_score = '';
  Object.keys(quickErrors).forEach((k) => delete quickErrors[k]);
  showQuickCreateModal.value = true;
}

function handleQuickCreateSave() {
  Object.keys(quickErrors).forEach((k) => delete quickErrors[k]);
  const cleanName = quickForm.name.trim();

  if (!cleanName) {
    quickErrors.name = 'Name is required.';
  } else if (
    evaluationCriteriaSetsStore.value.some(
      (s) => s.name.trim().toLowerCase() === cleanName.toLowerCase()
    )
  ) {
    quickErrors.name = 'A criteria set with this name already exists.';
  }
  if (!quickForm.use_lookup_value_id) quickErrors.use = 'Purpose is required.';
  if (!quickForm.rating_scale_id) quickErrors.scale = 'Rating scale is required.';

  const maxPass = quickPassScoreBounds.value.maxScore;
  const rawPass = String(quickForm.pass_score ?? '').trim();
  const numPass = rawPass === '' ? null : Number(rawPass);
  if (numPass !== null && (!Number.isFinite(numPass) || numPass <= 0 || numPass > maxPass)) {
    quickErrors.pass_score = `Enter between 0.01 and ${maxPass.toFixed(2)}.`;
  }

  if (Object.keys(quickErrors).length > 0) return;

  const newId = nextEvaluationCriteriaSetId();
  const mintedCode = mintCriteriaSetCode(cleanName);
  evaluationCriteriaSetsStore.value.unshift({
    id: newId,
    uuid: `ecs-${newId}`,
    code: mintedCode,
    name: cleanName,
    description: null,
    use_lookup_value_id: quickForm.use_lookup_value_id as EvaluationCriteriaUse,
    rating_scale_id: Number(quickForm.rating_scale_id),
    performance_framework_id: quickForm.performance_framework_id
      ? Number(quickForm.performance_framework_id)
      : null,
    entity_id: quickForm.entity_id ? Number(quickForm.entity_id) : null,
    pass_score: numPass !== null ? Math.round(numPass * 100) / 100 : null,
    status_lookup_value_id: 'PENDING',
    user_id: 1,
    state: 'active'
  });

  showQuickCreateModal.value = false;
  toast.success('Evaluation criteria set created.');
}

function handleExpandFullForm() {
  const query: Record<string, string> = {};
  if (quickForm.entity_id) query.entity_id = String(quickForm.entity_id);
  if (quickForm.name.trim()) query.name = quickForm.name.trim();
  if (quickForm.use_lookup_value_id) query.use = quickForm.use_lookup_value_id;
  if (quickForm.rating_scale_id) query.rating_scale_id = String(quickForm.rating_scale_id);
  if (quickForm.performance_framework_id) {
    query.performance_framework_id = String(quickForm.performance_framework_id);
  }
  if (String(quickForm.pass_score ?? '').trim() !== '') {
    query.pass_score = String(quickForm.pass_score);
  }
  showQuickCreateModal.value = false;
  router.push({ path: '/pms/criteria-sets/create', query });
}

// ─── Row `⋯` Action: `Add Criterion` Compact Modal ───────────────────────────
const addCriterionTargetSet = ref<EvaluationCriteriaSetRecord | null>(null);
const showAddCriterionModal = computed({
  get: () => addCriterionTargetSet.value !== null,
  set: (val: boolean) => {
    if (!val) addCriterionTargetSet.value = null;
  }
});

const criterionForm = reactive({
  parent_id: '',
  name: '',
  competency_lookup_value_id: '' as CompetencyCatalogKey | '',
  weight_percent: '' as string | number,
  description: ''
});
const criterionErrors = reactive<Record<string, string>>({});

function clearCriterionError(key: string) {
  if (criterionErrors[key]) delete criterionErrors[key];
}

const modalParentCriterionOptions = computed(() => {
  if (!addCriterionTargetSet.value) return [];
  return getSetCriteriaOrdered(addCriterionTargetSet.value.id)
    .filter((c) => c.parent_id === null && c.state === 'active')
    .map((c) => ({ value: String(c.id), label: c.name }));
});

function openAddCriterionModal(row: EvaluationCriteriaSetRecord) {
  const lockInfo = getCriteriaSetLockInfo(row);
  if (lockInfo.locked) {
    toast.error(lockInfo.reason);
    return;
  }
  criterionForm.parent_id = '';
  criterionForm.name = '';
  criterionForm.competency_lookup_value_id = '';
  criterionForm.weight_percent = '';
  criterionForm.description = '';
  Object.keys(criterionErrors).forEach((k) => delete criterionErrors[k]);
  addCriterionTargetSet.value = row;
}

function handleSaveCriterion() {
  const target = addCriterionTargetSet.value;
  if (!target) return;
  const lockInfo = getCriteriaSetLockInfo(target);
  if (lockInfo.locked) {
    toast.error(lockInfo.reason);
    return;
  }

  Object.keys(criterionErrors).forEach((k) => delete criterionErrors[k]);
  const cleanName = criterionForm.name.trim();
  const parentId = criterionForm.parent_id ? Number(criterionForm.parent_id) : null;
  const existing = getSetCriteriaOrdered(target.id);

  if (!cleanName) {
    criterionErrors.name = 'Criterion name is required.';
  } else if (
    existing.some(
      (c) =>
        c.parent_id === parentId &&
        c.name.trim().toLowerCase() === cleanName.toLowerCase()
    )
  ) {
    criterionErrors.name = 'A sibling criterion with this name already exists.';
  }

  const rawWeight = String(criterionForm.weight_percent ?? '').trim();
  const numWeight = Number(rawWeight);
  if (rawWeight === '' || !Number.isFinite(numWeight) || numWeight <= 0 || numWeight > 100) {
    criterionErrors.weight_percent = 'Enter weight between 0.01 and 100.';
  }

  if (Object.keys(criterionErrors).length > 0) return;

  const newId = nextEvaluationCriterionId();
  const roundedWeight = Math.round(numWeight * 100) / 100;
  evaluationCriteriaStore.value.push({
    id: newId,
    uuid: `ec-${target.id}-${newId}`,
    evaluation_criteria_set_id: target.id,
    parent_id: parentId,
    name: cleanName,
    description: criterionForm.description.trim() || null,
    competency_lookup_value_id: criterionForm.competency_lookup_value_id
      ? (criterionForm.competency_lookup_value_id as CompetencyCatalogKey)
      : null,
    weight_percent: roundedWeight,
    order: existing.length + 1,
    state: 'active'
  });

  // Auto-reconcile parent group header weight to the sum of its active sub-criteria
  if (parentId !== null) {
    const parentRec = evaluationCriteriaStore.value.find((c) => c.id === parentId);
    if (parentRec) {
      const childSum = evaluationCriteriaStore.value
        .filter(
          (c) =>
            c.evaluation_criteria_set_id === target.id &&
            c.parent_id === parentId &&
            c.state === 'active'
        )
        .reduce((acc, c) => acc + c.weight_percent, 0);
      parentRec.weight_percent = Math.round(childSum * 100) / 100;
    }
  }

  addCriterionTargetSet.value = null;
  recordPmsActivityChange({
    entityKind: 'criteria_set',
    recordId: target.id,
    category: 'line',
    action: `added criterion "${cleanName} (${roundedWeight.toFixed(2)}%)"`
  });
  toast.success(`Criterion added to "${target.name}".`);
}

function handleOpenStateTransition(row: EvaluationCriteriaSetRecord) {
  openStateModal({
    entityType: 'Evaluation Criteria Set',
    entityName: row.name,
    current: row.state,
    onApply: (nextState, reason) => {
      const prev = row.state;
      row.state = nextState;
      if (prev !== nextState) {
        recordPmsActivityChange({
          entityKind: 'criteria_set',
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

function handleOpenStatusTransition(row: EvaluationCriteriaSetRecord) {
  openStatusModal({
    entityType: 'Criteria Set Status',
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
          entityKind: 'criteria_set',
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

async function handleToggleState(row: EvaluationCriteriaSetRecord) {
  const ok =
    row.state === 'active'
      ? await confirmDeactivate({
          entityType: 'Evaluation Criteria Set',
          entityName: row.name
        })
      : await confirmActivate({
          entityType: 'Evaluation Criteria Set',
          entityName: row.name
        });
  if (!ok) return;
  row.state = row.state === 'active' ? 'inactive' : 'active';
  recordPmsActivityChange({
    entityKind: 'criteria_set',
    recordId: row.id,
    category: 'status',
    action: `changed state to ${row.state === 'active' ? 'Active' : 'Inactive'}`
  });
  toast.info(`"${row.name}" marked ${row.state === 'active' ? 'Active' : 'Inactive'}.`);
}

async function handleDelete(row: EvaluationCriteriaSetRecord) {
  const lockInfo = getCriteriaSetLockInfo(row);
  if (lockInfo.locked) {
    toast.error(lockInfo.reason);
    return;
  }
  const refSummary = getCriteriaSetReferenceSummary(row.id);
  if (refSummary) {
    toast.error(`Cannot delete "${row.name}" — ${refSummary}`);
    return;
  }
  const ok = await confirmDelete({
    entityType: 'Evaluation Criteria Set',
    entityName: row.name
  });
  if (!ok) return;
  evaluationCriteriaSetsStore.value = evaluationCriteriaSetsStore.value.filter(
    (s) => s.id !== row.id
  );
  evaluationCriteriaStore.value = evaluationCriteriaStore.value.filter(
    (c) => c.evaluation_criteria_set_id !== row.id
  );
  removePmsRecordActivityLogs('criteria_set', [row.id]);
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== row.id);
  toast.success(`Deleted ${row.name}.`);
}

async function handleBulkDelete() {
  if (selectedRowIds.value.length === 0) return;
  const deletable = evaluationCriteriaSetsStore.value.filter(
    (s) =>
      selectedRowIds.value.includes(s.id) &&
      !getCriteriaSetLockInfo(s).locked &&
      !getCriteriaSetReferenceSummary(s.id)
  );
  if (deletable.length === 0) {
    toast.error('Selected criteria sets are locked or still referenced by other records.');
    return;
  }
  const count = deletable.length;
  const ok = await confirmDelete({
    entityType: count === 1 ? 'Evaluation Criteria Set' : 'Evaluation Criteria Sets',
    count
  });
  if (!ok) return;
  const ids = new Set(deletable.map((s) => s.id));
  evaluationCriteriaSetsStore.value = evaluationCriteriaSetsStore.value.filter(
    (s) => !ids.has(s.id)
  );
  evaluationCriteriaStore.value = evaluationCriteriaStore.value.filter(
    (c) => !ids.has(c.evaluation_criteria_set_id)
  );
  removePmsRecordActivityLogs('criteria_set', ids);
  selectedRowIds.value = [];
  toast.success(`Deleted ${count} criteria set${count === 1 ? '' : 's'}.`);
}

function getRowActionItems(row: EvaluationCriteriaSetRecord): DropdownMenuItem[] {
  const locked = getCriteriaSetLockInfo(row).locked;
  const referenced = Boolean(getCriteriaSetReferenceSummary(row.id));
  return [
    { key: 'view', label: 'View', icon: Eye, onClick: () => openView(row) },
    { key: 'edit', label: 'Edit', icon: Edit2, onClick: () => openEdit(row) },
    {
      key: 'add-criterion',
      label: 'Add Criterion',
      icon: Plus,
      disabled: locked,
      onClick: () => openAddCriterionModal(row)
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
    <AppBreadcrumb :items="[{ label: 'Criteria Sets' }]" :noMargin="true" />

    <AppDataTable
      title="Criteria Sets"
      subtitle="Reusable weighted behavioural, leadership, stakeholder, and survey evaluation question sets."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search set..."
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
          Create Criteria Set
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="useFilter"
            label="Purpose"
            placeholder="Select Purpose"
            :options="[{ value: '', label: 'All Purposes' }, ...evaluationCriteriaUseOptions]"
            :clearable="true"
            :teleport="true"
            @update:model-value="currentPage = 1"
          />
          <FormSelect
            v-model="frameworkFilter"
            label="Framework"
            placeholder="Select Framework"
            :options="[{ value: '', label: 'All Frameworks' }, ...frameworkFilterOptions]"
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
              <FormCheckbox :modelValue="isAllSelected" :indeterminate="isPartiallySelected" size="sm" aria-label="Select all criteria sets on page" @update:modelValue="(v) => toggleSelectAll(Boolean(v))" />
            </th>
            <th class="th-row-num">#</th>
            <th v-if="isColVisible('set')" class="th-lead">
              <div class="lead-cell-wrap">
                <button type="button" class="th-sort-btn" @click="toggleColumnSort('name')">
                  <span>Criteria Set Name</span>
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
            <th v-if="isColVisible('use')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('use')">
                <span>Purpose</span>
                <ArrowUp
                  v-if="sortKey === 'use' && sortOrder === 'asc'"
                  :size="16"
                  class="th-sort-icon"
                />
                <ArrowDown
                  v-else-if="sortKey === 'use' && sortOrder === 'desc'"
                  :size="16"
                  class="th-sort-icon"
                />
              </button>
            </th>
            <th v-if="isColVisible('scale')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('scale')">
                <span>Scale</span>
                <ArrowUp
                  v-if="sortKey === 'scale' && sortOrder === 'asc'"
                  :size="16"
                  class="th-sort-icon"
                />
                <ArrowDown
                  v-else-if="sortKey === 'scale' && sortOrder === 'desc'"
                  :size="16"
                  class="th-sort-icon"
                />
              </button>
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
            <th v-if="isColVisible('criteria')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('criteria')">
                <span>Criteria</span>
                <ArrowUp
                  v-if="sortKey === 'criteria' && sortOrder === 'asc'"
                  :size="16"
                  class="th-sort-icon"
                />
                <ArrowDown
                  v-else-if="sortKey === 'criteria' && sortOrder === 'desc'"
                  :size="16"
                  class="th-sort-icon"
                />
              </button>
            </th>
            <th v-if="isColVisible('weight')">Leaf Weight</th>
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
              No evaluation criteria sets match the active filters.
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
            <td v-if="isColVisible('set')" class="td-lead">
              <div class="lead-cell-wrap">
                <div class="lead-text-stack">
                  <span class="cell-primary">{{ row.name }}</span>
                  <span class="cell-subtext tabular-nums">{{ row.code }}</span>
                </div>
              </div>
            </td>
            <td v-if="isColVisible('use')">
              <BaseBadge
                :color="getCriteriaUseBadgeColor(row.use_lookup_value_id)"
                size="sm"
                rounded="pill"
              >
                {{ getCriteriaUseLabel(row.use_lookup_value_id) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('scale')" class="cell-nowrap">
              {{ getCriteriaSetScaleCode(row.rating_scale_id) }}
            </td>
            <td v-if="isColVisible('framework')" class="cell-nowrap">
              {{ getCriteriaSetFrameworkDisplay(row.performance_framework_id) }}
            </td>
            <td v-if="isColVisible('criteria')" class="tabular-nums">
              {{ getSetLeafWeightStats(row.id).leafCount }} rated
              <template v-if="getSetLeafWeightStats(row.id).groupCount > 0">
                ({{ getSetLeafWeightStats(row.id).groupCount }} grp)
              </template>
            </td>
            <td v-if="isColVisible('weight')" class="tabular-nums">
              <BaseBadge
                :color="getSetLeafWeightStats(row.id).leafWeightTotal === 100 ? 'success' : 'warning'"
                size="sm"
                rounded="pill"
              >
                {{ getSetLeafWeightStats(row.id).leafWeightTotal.toFixed(2) }}%
              </BaseBadge>
            </td>
            <td v-if="isColVisible('scope')" class="cell-nowrap">
              {{ getCriteriaSetScopeLabel(row.entity_id) }}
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
              <BaseDropdownMenu :items="getRowActionItems(row)" align="right" minWidth="180px">
                <template #trigger="{ toggle }">
                  <button
                    type="button"
                    class="btn-action-dots"
                    aria-label="Criteria set actions"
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

    <!-- Quick-Create Modal: `+ Create Criteria Set` -->
    <QuickCreateModal
      v-model:show="showQuickCreateModal"
      title="Create Criteria Set"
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
            v-model="quickForm.use_lookup_value_id"
            label="Purpose"
            placeholder="Select Purpose"
            :options="evaluationCriteriaUseOptions"
            required
            :error="quickErrors.use"
            :teleport="true"
            @update:model-value="clearQuickError('use')"
          />
          <FormSelect
            v-model="quickForm.rating_scale_id"
            label="Rating Scale"
            placeholder="Select Scale"
            :options="quickScaleOptions"
            required
            :error="quickErrors.scale"
            :teleport="true"
            @update:model-value="clearQuickError('scale')"
          />
          <FormSelect
            v-model="quickForm.performance_framework_id"
            label="Framework"
            placeholder="Select Framework"
            :options="editableFrameworkSelectOptions"
            :clearable="true"
            hint="Leave blank for All frameworks"
            :teleport="true"
          />
          <FormInput
            v-model="quickForm.pass_score"
            type="number"
            :min="0.01"
            :max="quickPassScoreBounds.maxScore"
            :step="1"
            label="Pass Score"
            placeholder=""
            :hint="quickForm.rating_scale_id ? `0.01 – ${quickPassScoreBounds.maxScore.toFixed(2)}` : ''"
            :error="quickErrors.pass_score"
            @update:model-value="clearQuickError('pass_score')"
          />
        </div>
      </div>
    </QuickCreateModal>

    <!-- Row `⋯` Dedicated Modal: `Add Criterion` -->
    <QuickCreateModal
      v-model:show="showAddCriterionModal"
      :title="addCriterionTargetSet ? `Add Criterion — ${addCriterionTargetSet.name}` : 'Add Criterion'"
      save-label="Save"
      :show-expand-button="false"
      width="md"
      @save="handleSaveCriterion"
    >
      <div class="modal-form-stack">
        <div class="modal-grid-2">
          <FormSelect
            v-model="criterionForm.parent_id"
            label="Parent Criterion"
            placeholder="Select Criterion"
            :options="modalParentCriterionOptions"
            :clearable="true"
            hint="Leave blank for a top-level criterion"
            :teleport="true"
          />
          <FormSelect
            v-model="criterionForm.competency_lookup_value_id"
            label="Competency"
            placeholder="Select Competency"
            :options="competencyCatalogOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormInput
            v-model="criterionForm.name"
            label="Criterion Name"
            placeholder=""
            required
            :error="criterionErrors.name"
            @update:model-value="clearCriterionError('name')"
          />
          <FormInput
            v-model="criterionForm.weight_percent"
            type="number"
            :min="0.01"
            :max="100"
            :step="1"
            label="Weight (%)"
            placeholder=""
            required
            :error="criterionErrors.weight_percent"
            @update:model-value="clearCriterionError('weight_percent')"
          />
        </div>
        <FormTextarea
          v-model="criterionForm.description"
          label="Description"
          placeholder=""
          :rows="3"
        />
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

@media (max-width: 640px) {
  .modal-grid-2 {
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

.kv-span-full {
  grid-column: 1 / -1;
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

