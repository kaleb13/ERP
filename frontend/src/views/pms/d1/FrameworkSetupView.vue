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
  FileText,
  Scale,
  Archive
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../../components/common/ui/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../../components/common/tables/AppDataTable.vue';
import BaseAlert from '../../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../../components/common/ui/BaseBadge.vue';
import BaseDrawer from '../../../components/common/overlays/BaseDrawer.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs, { type BaseTabItem } from '../../../components/common/navigation/BaseTabs.vue';
import FormCheckbox from '../../../components/common/forms/FormCheckbox.vue';
import FormEntitySelect from '../../../components/common/forms/FormEntitySelect.vue';
import FormInput from '../../../components/common/forms/FormInput.vue';
import FormSelect from '../../../components/common/forms/FormSelect.vue';
import MetricCard from '../../../components/common/ui/MetricCard.vue';
import QuickCreateModal from '../../../components/common/overlays/QuickCreateModal.vue';
import TableFloatingBar from '../../../components/common/tables/TableFloatingBar.vue';
import { useToast } from '../../../composables/useToast';
import { useConfirmDelete } from '../../../composables/useConfirmDelete';
import { useStatusTransitionModal, type StatusTransitionOption } from '../../../composables/useStatusTransitionModal';
import { formatDisplayDate, formatDisplayDateRange } from '../../../utils/dateFormat';
import {
  getD1EntityName,
  getD1EntityOptions,
  getShareStatusColor,
  getShareStatusLabel,
  humanizeCode,
  lookupShareStatusOptions,
  nextNumericId,
  stateFilterOptions,
  type LookupShareStatus
} from './d1Shared';
import {
  directivesStore,
  initiativeCriteriaStore,
  retentionRulesStore,
  frameworksStore,
  directiveTypeOptions,
  retentionAnchorOptions,
  retentionActionOptions,
  getDirectiveName,
  getFrameworkName,
  type PerformanceDirectiveRecord,
  type InitiativeCriterionRecord,
  type RetentionRuleRecord,
  type DirectiveType,
  type RetentionAnchor,
  type RetentionAction
} from './frameworksData';

type SetupTabId = 'directives' | 'criteria' | 'retention';

const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Framework Setup' }];
const activeTab = ref<SetupTabId>('directives');
const searchQuery = ref('');
const sortKey = ref('name');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);

// Filters per tab
const dirEntityFilter = ref('');
const dirTypeFilter = ref('');
const dirStatusFilter = ref('');
const dirStateFilter = ref('');

const critFwFilter = ref('');
const critStatusFilter = ref('');
const critStateFilter = ref('');

const retAnchorFilter = ref('');
const retDisposalFilter = ref('');
const retStatusFilter = ref('');
const retStateFilter = ref('');

watch(activeTab, () => {
  searchQuery.value = '';
  sortKey.value = 'name';
  sortOrder.value = 'asc';
  currentPage.value = 1;
  selectedRowIds.value = [];
});

watch(
  [
    searchQuery,
    dirEntityFilter,
    dirTypeFilter,
    dirStatusFilter,
    dirStateFilter,
    critFwFilter,
    critStatusFilter,
    critStateFilter,
    retAnchorFilter,
    retDisposalFilter,
    retStatusFilter,
    retStateFilter
  ],
  () => {
    currentPage.value = 1;
  }
);

const shareStatusOptions: StatusTransitionOption[] = [
  { value: 'PENDING', label: 'Pending', color: 'warning', description: 'Awaiting governance review' },
  { value: 'ACCEPT_FOR_ALL', label: 'Accept for All', color: 'success', description: 'Shared across all entities' },
  { value: 'ACCEPT_FOR_THIS', label: 'Accept for This', color: 'blue', description: 'Scoped to owning entity only' },
  { value: 'REJECT', label: 'Reject', color: 'error', description: 'Declined from catalog', requiresReason: true, reasonLabel: 'Reason' }
];

const criteriaWeightSum = computed(() =>
  initiativeCriteriaStore.value
    .filter((c) => c.state === 'active')
    .reduce((sum, c) => sum + Number(c.weight_percent || 0), 0)
);

const activeDirectivesCount = computed(
  () => directivesStore.value.filter((d) => d.state === 'active').length
);
const activeCriteriaCount = computed(
  () => initiativeCriteriaStore.value.filter((c) => c.state === 'active').length
);
const activeRetentionCount = computed(
  () => retentionRulesStore.value.filter((r) => r.state === 'active').length
);

const tabs = computed<BaseTabItem<SetupTabId>[]>(() => [
  { id: 'directives', label: 'Directives', icon: FileText, count: directivesStore.value.length },
  {
    id: 'criteria',
    label: 'Initiative Criteria',
    icon: Scale,
    count: initiativeCriteriaStore.value.length,
    countColor: criteriaWeightSum.value !== 100 ? 'warning' : undefined
  },
  { id: 'retention', label: 'Retention Rules', icon: Archive, count: retentionRulesStore.value.length }
]);

const directiveCols = ref<ColumnDef[]>([
  { key: 'name', label: 'Directive', visible: true, sortable: true, hideable: false },
  { key: 'type', label: 'Type', visible: true, sortable: true },
  { key: 'scope', label: 'Scope', visible: true, sortable: false },
  { key: 'issuing_body', label: 'Issuing Body', visible: true, sortable: true },
  { key: 'effective', label: 'Effective', visible: true, sortable: true },
  { key: 'status', label: 'Status', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: false, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const criteriaCols = ref<ColumnDef[]>([
  { key: 'name', label: 'Criterion', visible: true, sortable: true, hideable: false },
  { key: 'framework', label: 'Framework', visible: true, sortable: false },
  { key: 'weight', label: 'Weight (%)', visible: true, sortable: true },
  { key: 'max_points', label: 'Max Points', visible: true, sortable: true },
  { key: 'status', label: 'Status', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: false, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const retentionCols = ref<ColumnDef[]>([
  { key: 'name', label: 'Rule', visible: true, sortable: true, hideable: false },
  { key: 'record_class', label: 'Record Class', visible: true, sortable: true },
  { key: 'years', label: 'Retention', visible: true, sortable: true },
  { key: 'anchor', label: 'Clock Start', visible: true, sortable: false },
  { key: 'disposal', label: 'Disposal', visible: true, sortable: false },
  { key: 'status', label: 'Status', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: false, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const directiveSortOptions: SortOption[] = [
  { key: 'name', label: 'Directive' },
  { key: 'type', label: 'Type' },
  { key: 'issuing_body', label: 'Issuing Body' },
  { key: 'effective', label: 'Effective Date' },
  { key: 'status', label: 'Status' }
];

const criteriaSortOptions: SortOption[] = [
  { key: 'name', label: 'Criterion' },
  { key: 'weight', label: 'Weight (%)' },
  { key: 'max_points', label: 'Max Points' },
  { key: 'status', label: 'Status' }
];

const retentionSortOptions: SortOption[] = [
  { key: 'name', label: 'Rule' },
  { key: 'record_class', label: 'Record Class' },
  { key: 'years', label: 'Retention Years' },
  { key: 'status', label: 'Status' }
];

const activeSortOptions = computed(() =>
  activeTab.value === 'directives'
    ? directiveSortOptions
    : activeTab.value === 'criteria'
    ? criteriaSortOptions
    : retentionSortOptions
);

const activeFilterCount = computed(() => {
  if (activeTab.value === 'directives') {
    return [dirEntityFilter.value, dirTypeFilter.value, dirStatusFilter.value, dirStateFilter.value].filter(Boolean).length;
  }
  if (activeTab.value === 'criteria') {
    return [critFwFilter.value, critStatusFilter.value, critStateFilter.value].filter(Boolean).length;
  }
  return [retAnchorFilter.value, retDisposalFilter.value, retStatusFilter.value, retStateFilter.value].filter(Boolean).length;
});

function resetFilters() {
  searchQuery.value = '';
  dirEntityFilter.value = '';
  dirTypeFilter.value = '';
  dirStatusFilter.value = '';
  dirStateFilter.value = '';
  critFwFilter.value = '';
  critStatusFilter.value = '';
  critStateFilter.value = '';
  retAnchorFilter.value = '';
  retDisposalFilter.value = '';
  retStatusFilter.value = '';
  retStateFilter.value = '';
}

function handleSort(key: string) {
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortKey.value = key;
    sortOrder.value = 'asc';
  }
}

const filteredDirectives = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return directivesStore.value
    .filter((r) => {
      if (q && !`${r.name} ${r.code} ${r.directive_number} ${r.issuing_body}`.toLowerCase().includes(q)) return false;
      if (dirEntityFilter.value && String(r.entity_id ?? '') !== dirEntityFilter.value) return false;
      if (dirTypeFilter.value && r.instrument_type !== dirTypeFilter.value) return false;
      if (dirStatusFilter.value && r.status !== dirStatusFilter.value) return false;
      if (dirStateFilter.value && r.state !== dirStateFilter.value) return false;
      return true;
    })
    .sort((a, b) => {
      if (sortKey.value === 'type') return a.instrument_type.localeCompare(b.instrument_type) * dir;
      if (sortKey.value === 'issuing_body') return a.issuing_body.localeCompare(b.issuing_body) * dir;
      if (sortKey.value === 'effective') return a.effective_from.localeCompare(b.effective_from) * dir;
      if (sortKey.value === 'status') return a.status.localeCompare(b.status) * dir;
      return a.name.localeCompare(b.name) * dir;
    });
});

const filteredCriteria = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return initiativeCriteriaStore.value
    .filter((r) => {
      if (q && !`${r.name} ${r.code} ${r.description}`.toLowerCase().includes(q)) return false;
      if (critFwFilter.value && String(r.performance_framework_id ?? '') !== critFwFilter.value) return false;
      if (critStatusFilter.value && r.status !== critStatusFilter.value) return false;
      if (critStateFilter.value && r.state !== critStateFilter.value) return false;
      return true;
    })
    .sort((a, b) => {
      if (sortKey.value === 'weight') return (a.weight_percent - b.weight_percent) * dir;
      if (sortKey.value === 'max_points') return (a.max_points - b.max_points) * dir;
      if (sortKey.value === 'status') return a.status.localeCompare(b.status) * dir;
      return a.name.localeCompare(b.name) * dir;
    });
});

const filteredRetention = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return retentionRulesStore.value
    .filter((r) => {
      if (q && !`${r.name} ${r.code} ${r.record_class} ${r.note}`.toLowerCase().includes(q)) return false;
      if (retAnchorFilter.value && r.retention_from !== retAnchorFilter.value) return false;
      if (retDisposalFilter.value && r.disposal_action !== retDisposalFilter.value) return false;
      if (retStatusFilter.value && r.status !== retStatusFilter.value) return false;
      if (retStateFilter.value && r.state !== retStateFilter.value) return false;
      return true;
    })
    .sort((a, b) => {
      if (sortKey.value === 'record_class') return a.record_class.localeCompare(b.record_class) * dir;
      if (sortKey.value === 'years') return (a.retention_years - b.retention_years) * dir;
      if (sortKey.value === 'status') return a.status.localeCompare(b.status) * dir;
      return a.name.localeCompare(b.name) * dir;
    });
});

const pagedDirectives = computed(() =>
  filteredDirectives.value.slice((currentPage.value - 1) * perPage.value, currentPage.value * perPage.value)
);
const pagedCriteria = computed(() =>
  filteredCriteria.value.slice((currentPage.value - 1) * perPage.value, currentPage.value * perPage.value)
);
const pagedRetention = computed(() =>
  filteredRetention.value.slice((currentPage.value - 1) * perPage.value, currentPage.value * perPage.value)
);

const activeColumns = computed(() =>
  activeTab.value === 'directives'
    ? directiveCols.value
    : activeTab.value === 'criteria'
    ? criteriaCols.value
    : retentionCols.value
);

const isColVisible = (key: string) => activeColumns.value.find((c) => c.key === key)?.visible ?? false;
const visibleColCount = computed(() => activeColumns.value.filter((c) => c.visible).length);

const activeFilteredRows = computed<Array<{ id: number }>>(() =>
  activeTab.value === 'directives'
    ? filteredDirectives.value
    : activeTab.value === 'criteria'
    ? filteredCriteria.value
    : filteredRetention.value
);

const activePagedRows = computed<Array<{ id: number }>>(() =>
  activeTab.value === 'directives'
    ? pagedDirectives.value
    : activeTab.value === 'criteria'
    ? pagedCriteria.value
    : pagedRetention.value
);

const isAllPageSelected = computed(
  () => activePagedRows.value.length > 0 && activePagedRows.value.every((r) => selectedRowIds.value.includes(r.id))
);
const isPagePartial = computed(
  () => !isAllPageSelected.value && activePagedRows.value.some((r) => selectedRowIds.value.includes(r.id))
);

function toggleSelectAll(checked: boolean) {
  selectedRowIds.value = checked ? activePagedRows.value.map((r) => r.id) : [];
}

function selectAllFiltered() {
  selectedRowIds.value = activeFilteredRows.value.map((r) => r.id);
}

function toggleRow(id: number, checked: boolean) {
  if (checked && !selectedRowIds.value.includes(id)) selectedRowIds.value.push(id);
  else if (!checked) selectedRowIds.value = selectedRowIds.value.filter((x) => x !== id);
}

const frameworkOptions = computed(() =>
  frameworksStore.value.map((f) => ({ value: String(f.id), label: `${f.name} (v${f.version})` }))
);
const parentDirectiveOptions = computed(() =>
  directivesStore.value
    .filter((d) => d.id !== editingId.value)
    .map((d) => ({ value: String(d.id), label: d.name }))
);

// Right slide-over drawer inspection
const drawerDirective = ref<PerformanceDirectiveRecord | null>(null);
const drawerCriterion = ref<InitiativeCriterionRecord | null>(null);
const drawerRetention = ref<RetentionRuleRecord | null>(null);

const isDrawerOpen = computed({
  get: () => Boolean(drawerDirective.value || drawerCriterion.value || drawerRetention.value),
  set: (v: boolean) => {
    if (!v) {
      drawerDirective.value = null;
      drawerCriterion.value = null;
      drawerRetention.value = null;
    }
  }
});

const drawerTitle = computed(
  () => drawerDirective.value?.name || drawerCriterion.value?.name || drawerRetention.value?.name || ''
);

// QuickCreateModal: <= 10 required fields, zero editable Code, zero FormTextarea
const showModal = ref(false);
const editingId = ref<number | null>(null);
const modalError = ref('');
const modalFieldErrors = reactive<Record<string, string>>({});

const directiveForm = reactive({
  entity_id: '',
  name: '',
  directive_number: '',
  instrument_type: '' as DirectiveType | '',
  issuing_body: '',
  issued_date: '',
  parent_id: '',
  effective_from: '',
  effective_to: ''
});

const criterionForm = reactive({
  entity_id: '',
  performance_framework_id: '',
  name: '',
  weight_percent: '',
  max_points: '10'
});

const retentionForm = reactive({
  entity_id: '',
  name: '',
  record_class: '',
  retention_years: '7',
  retention_from: '' as RetentionAnchor | '',
  disposal_action: '' as RetentionAction | '',
  performance_framework_id: '',
  performance_directive_id: '',
  is_legal_hold_exempt: false
});

const modalTitle = computed(() => {
  const prefix = editingId.value ? 'Edit' : 'Create';
  if (activeTab.value === 'directives') return `${prefix} Directive`;
  if (activeTab.value === 'criteria') return `${prefix} Criterion`;
  return `${prefix} Retention Rule`;
});

function clearModalErrors() {
  modalError.value = '';
  Object.keys(modalFieldErrors).forEach((k) => delete modalFieldErrors[k]);
}

function genCode(prefix: string, name: string, id: number): string {
  const slug = name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 14);
  return slug ? `${prefix}_${slug}` : `${prefix}_${String(id).padStart(3, '0')}`;
}

function openCreate() {
  editingId.value = null;
  clearModalErrors();
  Object.assign(directiveForm, {
    entity_id: '',
    name: '',
    directive_number: '',
    instrument_type: '',
    issuing_body: '',
    issued_date: '',
    parent_id: '',
    effective_from: '',
    effective_to: ''
  });
  Object.assign(criterionForm, {
    entity_id: '',
    performance_framework_id: '',
    name: '',
    weight_percent: '',
    max_points: '10'
  });
  Object.assign(retentionForm, {
    entity_id: '',
    name: '',
    record_class: '',
    retention_years: '7',
    retention_from: '',
    disposal_action: '',
    performance_framework_id: '',
    performance_directive_id: '',
    is_legal_hold_exempt: false
  });
  showModal.value = true;
}

function editDirective(row: PerformanceDirectiveRecord) {
  isDrawerOpen.value = false;
  editingId.value = row.id;
  clearModalErrors();
  Object.assign(directiveForm, {
    entity_id: row.entity_id ? String(row.entity_id) : '',
    name: row.name,
    directive_number: row.directive_number,
    instrument_type: row.instrument_type,
    issuing_body: row.issuing_body,
    issued_date: row.issued_date || '',
    parent_id: row.parent_id ? String(row.parent_id) : '',
    effective_from: row.effective_from,
    effective_to: row.effective_to || ''
  });
  showModal.value = true;
}

function editCriterion(row: InitiativeCriterionRecord) {
  isDrawerOpen.value = false;
  editingId.value = row.id;
  clearModalErrors();
  Object.assign(criterionForm, {
    entity_id: row.entity_id ? String(row.entity_id) : '',
    performance_framework_id: row.performance_framework_id ? String(row.performance_framework_id) : '',
    name: row.name,
    weight_percent: String(row.weight_percent),
    max_points: String(row.max_points)
  });
  showModal.value = true;
}

function editRetention(row: RetentionRuleRecord) {
  isDrawerOpen.value = false;
  editingId.value = row.id;
  clearModalErrors();
  Object.assign(retentionForm, {
    entity_id: row.entity_id ? String(row.entity_id) : '',
    name: row.name,
    record_class: row.record_class,
    retention_years: String(row.retention_years),
    retention_from: row.retention_from,
    disposal_action: row.disposal_action,
    performance_framework_id: row.performance_framework_id ? String(row.performance_framework_id) : '',
    performance_directive_id: row.performance_directive_id ? String(row.performance_directive_id) : '',
    is_legal_hold_exempt: row.is_legal_hold_exempt
  });
  showModal.value = true;
}

function saveModal() {
  clearModalErrors();

  if (activeTab.value === 'directives') {
    if (!directiveForm.name.trim()) modalFieldErrors.name = 'Name is required.';
    if (!directiveForm.instrument_type) modalFieldErrors.instrument_type = 'Type is required.';
    if (!directiveForm.effective_from) modalFieldErrors.effective_from = 'Effective date is required.';
    if (Object.keys(modalFieldErrors).length) {
      modalError.value = 'Complete all required directive fields before saving.';
      return;
    }
    const id = editingId.value ?? nextNumericId(directivesStore.value);
    const prev = directivesStore.value.find((d) => d.id === id);
    const rec: PerformanceDirectiveRecord = {
      id,
      code: prev?.code ?? genCode('DIR', directiveForm.name, id),
      name: directiveForm.name.trim(),
      directive_number: directiveForm.directive_number.trim(),
      issuing_body: directiveForm.issuing_body.trim(),
      issued_date: directiveForm.issued_date || null,
      instrument_type: directiveForm.instrument_type as DirectiveType,
      parent_id: directiveForm.parent_id ? Number(directiveForm.parent_id) : null,
      effective_from: directiveForm.effective_from,
      effective_to: directiveForm.effective_to || null,
      superseded_by_id: prev?.superseded_by_id ?? null,
      summary: prev?.summary ?? '',
      entity_id: directiveForm.entity_id ? Number(directiveForm.entity_id) : null,
      is_system: prev?.is_system ?? false,
      status: prev?.status ?? 'PENDING',
      state: prev?.state ?? 'active'
    };
    const idx = directivesStore.value.findIndex((d) => d.id === id);
    if (idx >= 0) directivesStore.value[idx] = rec;
    else directivesStore.value.unshift(rec);
  } else if (activeTab.value === 'criteria') {
    if (!criterionForm.name.trim()) modalFieldErrors.name = 'Name is required.';
    if (!criterionForm.weight_percent || Number(criterionForm.weight_percent) <= 0) {
      modalFieldErrors.weight_percent = 'Weight must be greater than 0.';
    }
    if (!criterionForm.max_points || Number(criterionForm.max_points) <= 0) {
      modalFieldErrors.max_points = 'Max points must be greater than 0.';
    }
    if (Object.keys(modalFieldErrors).length) {
      modalError.value = 'Complete all required criterion fields before saving.';
      return;
    }
    const id = editingId.value ?? nextNumericId(initiativeCriteriaStore.value);
    const prev = initiativeCriteriaStore.value.find((c) => c.id === id);
    const rec: InitiativeCriterionRecord = {
      id,
      performance_framework_id: criterionForm.performance_framework_id ? Number(criterionForm.performance_framework_id) : null,
      code: prev?.code ?? genCode('CRIT', criterionForm.name, id),
      name: criterionForm.name.trim(),
      description: prev?.description ?? '',
      weight_percent: Number(criterionForm.weight_percent),
      max_points: Number(criterionForm.max_points),
      entity_id: criterionForm.entity_id ? Number(criterionForm.entity_id) : null,
      status: prev?.status ?? 'PENDING',
      state: prev?.state ?? 'active'
    };
    const idx = initiativeCriteriaStore.value.findIndex((c) => c.id === id);
    if (idx >= 0) initiativeCriteriaStore.value[idx] = rec;
    else initiativeCriteriaStore.value.unshift(rec);
  } else {
    if (!retentionForm.name.trim()) modalFieldErrors.name = 'Name is required.';
    if (!retentionForm.record_class.trim()) modalFieldErrors.record_class = 'Record class is required.';
    if (!retentionForm.retention_from) modalFieldErrors.retention_from = 'Clock start is required.';
    if (!retentionForm.disposal_action) modalFieldErrors.disposal_action = 'Disposal action is required.';
    if (Object.keys(modalFieldErrors).length) {
      modalError.value = 'Complete all required retention rule fields before saving.';
      return;
    }
    const id = editingId.value ?? nextNumericId(retentionRulesStore.value);
    const prev = retentionRulesStore.value.find((r) => r.id === id);
    const rec: RetentionRuleRecord = {
      id,
      code: prev?.code ?? genCode('RET', retentionForm.name, id),
      name: retentionForm.name.trim(),
      record_class: retentionForm.record_class.trim(),
      retention_years: Number(retentionForm.retention_years || 7),
      performance_framework_id: retentionForm.performance_framework_id ? Number(retentionForm.performance_framework_id) : null,
      retention_from: retentionForm.retention_from as RetentionAnchor,
      disposal_action: retentionForm.disposal_action as RetentionAction,
      is_legal_hold_exempt: retentionForm.is_legal_hold_exempt,
      note: prev?.note ?? '',
      performance_directive_id: retentionForm.performance_directive_id ? Number(retentionForm.performance_directive_id) : null,
      entity_id: retentionForm.entity_id ? Number(retentionForm.entity_id) : null,
      is_system: prev?.is_system ?? false,
      status: prev?.status ?? 'PENDING',
      state: prev?.state ?? 'active'
    };
    const idx = retentionRulesStore.value.findIndex((r) => r.id === id);
    if (idx >= 0) retentionRulesStore.value[idx] = rec;
    else retentionRulesStore.value.unshift(rec);
  }

  showModal.value = false;
  toast.success('Configuration saved.');
}

function openShareStatus(row: { name: string; status: LookupShareStatus }, label: string) {
  openStatusModal({
    entityType: label,
    entityName: row.name,
    current: row.status,
    currentLabel: getShareStatusLabel(row.status),
    currentColor: getShareStatusColor(row.status),
    options: shareStatusOptions,
    onApply: (nextStatus) => {
      row.status = nextStatus as LookupShareStatus;
      toast.success(`Updated "${row.name}" to ${getShareStatusLabel(row.status)}.`);
    }
  });
}

function openRowState(row: { name: string; state: 'active' | 'inactive' }, label: string) {
  openStateModal({
    entityType: label,
    entityName: row.name,
    current: row.state,
    onApply: (nextState) => {
      row.state = nextState;
      toast.success(`"${row.name}" is now ${nextState === 'active' ? 'Active' : 'Inactive'}.`);
    }
  });
}

async function toggleState(row: { name: string; state: 'active' | 'inactive' }, label: string) {
  const ok =
    row.state === 'active'
      ? await confirmDeactivate({ entityType: label, entityName: row.name })
      : await confirmActivate({ entityType: label, entityName: row.name });
  if (!ok) return;
  row.state = row.state === 'active' ? 'inactive' : 'active';
  toast.success(`"${row.name}" is now ${row.state === 'active' ? 'Active' : 'Inactive'}.`);
}

async function deleteRow(kind: SetupTabId, id: number, name: string, isSystem = false) {
  if (isSystem) {
    toast.warning('Platform-seeded records cannot be deleted.');
    return;
  }
  const ok = await confirmDelete({ entityType: 'Record', entityName: name, count: 1 });
  if (!ok) return;
  if (kind === 'directives') directivesStore.value = directivesStore.value.filter((d) => d.id !== id);
  if (kind === 'criteria') initiativeCriteriaStore.value = initiativeCriteriaStore.value.filter((c) => c.id !== id);
  if (kind === 'retention') retentionRulesStore.value = retentionRulesStore.value.filter((r) => r.id !== id);
  selectedRowIds.value = selectedRowIds.value.filter((x) => x !== id);
  toast.success(`Deleted "${name}".`);
}

async function handleBulkDelete() {
  const ids = new Set(selectedRowIds.value);
  const ok = await confirmDelete({ entityType: 'Record', entityName: 'selected records', count: ids.size });
  if (!ok) return;
  if (activeTab.value === 'directives') {
    directivesStore.value = directivesStore.value.filter((d) => !ids.has(d.id) || d.is_system);
  } else if (activeTab.value === 'criteria') {
    initiativeCriteriaStore.value = initiativeCriteriaStore.value.filter((c) => !ids.has(c.id));
  } else {
    retentionRulesStore.value = retentionRulesStore.value.filter((r) => !ids.has(r.id) || r.is_system);
  }
  selectedRowIds.value = [];
  toast.success('Removed eligible selected records.');
}

function handleToggleColumn(key: string) {
  const col = activeColumns.value.find((c) => c.key === key);
  if (col && col.hideable !== false) col.visible = !col.visible;
}

function directiveActions(row: PerformanceDirectiveRecord): DropdownMenuItem[] {
  return [
    { key: 'view', label: 'View', icon: Eye, onClick: () => { drawerDirective.value = row; } },
    { key: 'edit', label: 'Edit', icon: Edit2, onClick: () => editDirective(row) },
    { key: 'div-state', divider: true },
    { key: 'state', label: row.state === 'active' ? 'Deactivate' : 'Activate', icon: row.state === 'active' ? X : Check, onClick: () => toggleState(row, 'Directive') },
    { key: 'div-del', divider: true },
    { key: 'delete', label: 'Delete', icon: Trash2, destructive: true, disabled: row.is_system, onClick: () => deleteRow('directives', row.id, row.name, row.is_system) }
  ];
}

function criterionActions(row: InitiativeCriterionRecord): DropdownMenuItem[] {
  return [
    { key: 'view', label: 'View', icon: Eye, onClick: () => { drawerCriterion.value = row; } },
    { key: 'edit', label: 'Edit', icon: Edit2, onClick: () => editCriterion(row) },
    { key: 'div-state', divider: true },
    { key: 'state', label: row.state === 'active' ? 'Deactivate' : 'Activate', icon: row.state === 'active' ? X : Check, onClick: () => toggleState(row, 'Criterion') },
    { key: 'div-del', divider: true },
    { key: 'delete', label: 'Delete', icon: Trash2, destructive: true, onClick: () => deleteRow('criteria', row.id, row.name) }
  ];
}

function retentionActions(row: RetentionRuleRecord): DropdownMenuItem[] {
  return [
    { key: 'view', label: 'View', icon: Eye, onClick: () => { drawerRetention.value = row; } },
    { key: 'edit', label: 'Edit', icon: Edit2, onClick: () => editRetention(row) },
    { key: 'div-state', divider: true },
    { key: 'state', label: row.state === 'active' ? 'Deactivate' : 'Activate', icon: row.state === 'active' ? X : Check, onClick: () => toggleState(row, 'Retention Rule') },
    { key: 'div-del', divider: true },
    { key: 'delete', label: 'Delete', icon: Trash2, destructive: true, disabled: row.is_system, onClick: () => deleteRow('retention', row.id, row.name, row.is_system) }
  ];
}
</script>

<template>
  <div class="d1-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- Top Card matching MonitoringSetupView.vue: 4 iconless MetricCards + BaseTabs size="sm" -->
    <section class="d1-card">
      <div class="d1-metrics-grid">
        <MetricCard label="Directives" :value="activeDirectivesCount" subtext="External instruments" :show-menu="false" />
        <MetricCard label="Initiative Criteria" :value="activeCriteriaCount" subtext="Ranking rules" :show-menu="false" />
        <MetricCard label="Criteria Weight" :value="`${criteriaWeightSum}%`" subtext="Target total 100%" :show-menu="false" />
        <MetricCard label="Retention Rules" :value="activeRetentionCount" subtext="Archive & disposal" :show-menu="false" />
      </div>

      <BaseTabs v-model="activeTab" :tabs="tabs" type="rounded" size="sm" :showCount="true" />
    </section>

    <BaseAlert
      v-if="activeTab === 'criteria' && criteriaWeightSum !== 100"
      type="subtle"
      status="warning"
      :title="`Criteria Weight Gap (${criteriaWeightSum}% / 100%)`"
      description="Active initiative ranking criteria should total 100% before scoring strategic initiatives."
    >
      <template #title-badge>
        <BaseBadge color="warning" size="sm">Gap {{ 100 - criteriaWeightSum }}%</BaseBadge>
      </template>
    </BaseAlert>

    <AppDataTable
      :title="activeTab === 'directives' ? 'Performance Directives' : activeTab === 'criteria' ? 'Initiative Criteria' : 'Record Retention Rules'"
      :subtitle="activeTab === 'directives' ? 'External directives, strategies, and board policies governing frameworks.' : activeTab === 'criteria' ? 'Weighted criteria used to rank strategic initiatives for funding.' : 'Retention periods, clock anchors, and disposal actions per record class.'"
      :searchPlaceholder="activeTab === 'directives' ? 'Search directive...' : activeTab === 'criteria' ? 'Search criterion...' : 'Search rule...'"
      :searchQuery="searchQuery"
      @update:searchQuery="searchQuery = $event"
      :showFilter="true"
      :filterCount="activeFilterCount"
      :showSort="true"
      :sortOptions="activeSortOptions"
      v-model:currentSort="sortKey"
      v-model:sortOrder="sortOrder"
      :columns="activeColumns"
      @toggleColumn="handleToggleColumn"
      @resetFilter="resetFilters"
      :totalEntries="activeFilteredRows.length"
      :currentPage="currentPage"
      :perPage="perPage"
      @update:currentPage="currentPage = $event"
      @update:perPage="perPage = $event"
    >
      <template #actions>
        <AppButton variant="primary" size="md" @click="openCreate">
          <template #icon-left><Plus :size="15" /></template>
          {{ activeTab === 'directives' ? 'Create Directive' : activeTab === 'criteria' ? 'Create Criterion' : 'Create Rule' }}
        </AppButton>
      </template>

      <template #filter-panel>
        <div v-if="activeTab === 'directives'" class="d1-filter-grid">
          <FormEntitySelect v-model="dirEntityFilter" label="Entity" placeholder="Select Entity" :options="getD1EntityOptions()" :ignore-permission-lock="true" :teleport="true" clearable />
          <FormSelect v-model="dirTypeFilter" label="Type" placeholder="Select Type" :options="directiveTypeOptions" :teleport="true" clearable />
          <FormSelect v-model="dirStatusFilter" label="Status" placeholder="Select Status" :options="lookupShareStatusOptions" :teleport="true" clearable />
          <FormSelect v-model="dirStateFilter" label="State" placeholder="Select State" :options="stateFilterOptions" :teleport="true" clearable />
        </div>
        <div v-else-if="activeTab === 'criteria'" class="d1-filter-grid">
          <FormSelect v-model="critFwFilter" label="Framework" placeholder="Select Framework" :options="frameworkOptions" :teleport="true" clearable />
          <FormSelect v-model="critStatusFilter" label="Status" placeholder="Select Status" :options="lookupShareStatusOptions" :teleport="true" clearable />
          <FormSelect v-model="critStateFilter" label="State" placeholder="Select State" :options="stateFilterOptions" :teleport="true" clearable />
        </div>
        <div v-else class="d1-filter-grid">
          <FormSelect v-model="retAnchorFilter" label="Clock Start" placeholder="Select Anchor" :options="retentionAnchorOptions" :teleport="true" clearable />
          <FormSelect v-model="retDisposalFilter" label="Disposal" placeholder="Select Action" :options="retentionActionOptions" :teleport="true" clearable />
          <FormSelect v-model="retStatusFilter" label="Status" placeholder="Select Status" :options="lookupShareStatusOptions" :teleport="true" clearable />
          <FormSelect v-model="retStateFilter" label="State" placeholder="Select State" :options="stateFilterOptions" :teleport="true" clearable />
        </div>
      </template>

      <!-- TAB 1: DIRECTIVES -->
      <div v-if="activeTab === 'directives'" class="d1-table-wrap">
        <table class="d1-table">
          <thead>
            <tr>
              <th class="d1-th-lead d1-th-sortable" @click="handleSort('name')">
                <div class="d1-lead-wrap">
                  <div @click.stop>
                    <FormCheckbox :modelValue="isAllPageSelected" :indeterminate="isPagePartial" size="sm" @update:modelValue="(v) => toggleSelectAll(Boolean(v))" />
                  </div>
                  <span class="d1-th-inner">
                    Directive
                    <ArrowUp v-if="sortKey === 'name' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                    <ArrowDown v-else-if="sortKey === 'name' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                  </span>
                </div>
              </th>
              <th v-if="isColVisible('type')" class="d1-th-sortable" @click="handleSort('type')">
                <span class="d1-th-inner">
                  Type
                  <ArrowUp v-if="sortKey === 'type' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'type' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('scope')">Scope</th>
              <th v-if="isColVisible('issuing_body')" class="d1-th-sortable" @click="handleSort('issuing_body')">
                <span class="d1-th-inner">
                  Issuing Body
                  <ArrowUp v-if="sortKey === 'issuing_body' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'issuing_body' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('effective')" class="d1-th-sortable" @click="handleSort('effective')">
                <span class="d1-th-inner">
                  Effective
                  <ArrowUp v-if="sortKey === 'effective' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'effective' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('status')" class="d1-th-sortable" @click="handleSort('status')">
                <span class="d1-th-inner">
                  Status
                  <ArrowUp v-if="sortKey === 'status' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'status' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('state')">State</th>
              <th class="d1-th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!pagedDirectives.length"><td :colspan="visibleColCount" class="d1-empty-row">No directives found.</td></tr>
            <tr v-for="row in pagedDirectives" :key="row.id" class="d1-row-clickable" @click="drawerDirective = row">
              <td class="d1-td-lead" @click.stop>
                <div class="d1-lead-wrap">
                  <FormCheckbox :modelValue="selectedRowIds.includes(row.id)" size="sm" @update:modelValue="(v) => toggleRow(row.id, Boolean(v))" />
                  <div class="d1-cell-stack">
                    <span class="d1-cell-primary d1-cell-primary--link" @click="drawerDirective = row">{{ row.name }}</span>
                    <span class="d1-cell-sub">{{ row.code }}{{ row.directive_number ? ` · ${row.directive_number}` : '' }}</span>
                  </div>
                </div>
              </td>
              <td v-if="isColVisible('type')"><BaseBadge color="indigo" size="sm">{{ humanizeCode(row.instrument_type) }}</BaseBadge></td>
              <td v-if="isColVisible('scope')">{{ getD1EntityName(row.entity_id) }}</td>
              <td v-if="isColVisible('issuing_body')">{{ row.issuing_body || '—' }}</td>
              <td v-if="isColVisible('effective')" class="d1-tabular">{{ formatDisplayDate(row.effective_from) }}</td>
              <td v-if="isColVisible('status')" @click.stop>
                <BaseBadge clickable :color="getShareStatusColor(row.status)" size="sm" @click="openShareStatus(row, 'Directive')">
                  {{ getShareStatusLabel(row.status) }}
                </BaseBadge>
              </td>
              <td v-if="isColVisible('state')" @click.stop>
                <BaseBadge clickable :color="row.state === 'active' ? 'success' : 'gray'" size="sm" @click="openRowState(row, 'Directive')">
                  {{ row.state === 'active' ? 'Active' : 'Inactive' }}
                </BaseBadge>
              </td>
              <td class="d1-td-actions" @click.stop>
                <BaseDropdownMenu :items="directiveActions(row)" align="right">
                  <template #trigger="{ toggle }">
                    <button type="button" class="d1-btn-dots" aria-label="Row actions" @click.stop="toggle"><MoreVertical :size="18" /></button>
                  </template>
                </BaseDropdownMenu>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- TAB 2: INITIATIVE CRITERIA -->
      <div v-else-if="activeTab === 'criteria'" class="d1-table-wrap">
        <table class="d1-table">
          <thead>
            <tr>
              <th class="d1-th-lead d1-th-sortable" @click="handleSort('name')">
                <div class="d1-lead-wrap">
                  <div @click.stop>
                    <FormCheckbox :modelValue="isAllPageSelected" :indeterminate="isPagePartial" size="sm" @update:modelValue="(v) => toggleSelectAll(Boolean(v))" />
                  </div>
                  <span class="d1-th-inner">
                    Criterion
                    <ArrowUp v-if="sortKey === 'name' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                    <ArrowDown v-else-if="sortKey === 'name' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                  </span>
                </div>
              </th>
              <th v-if="isColVisible('framework')">Framework</th>
              <th v-if="isColVisible('weight')" class="d1-th-sortable" @click="handleSort('weight')">
                <span class="d1-th-inner">
                  Weight (%)
                  <ArrowUp v-if="sortKey === 'weight' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'weight' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('max_points')" class="d1-th-sortable" @click="handleSort('max_points')">
                <span class="d1-th-inner">
                  Max Points
                  <ArrowUp v-if="sortKey === 'max_points' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'max_points' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('status')" class="d1-th-sortable" @click="handleSort('status')">
                <span class="d1-th-inner">
                  Status
                  <ArrowUp v-if="sortKey === 'status' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'status' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('state')">State</th>
              <th class="d1-th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!pagedCriteria.length"><td :colspan="visibleColCount" class="d1-empty-row">No criteria found.</td></tr>
            <tr v-for="row in pagedCriteria" :key="row.id" class="d1-row-clickable" @click="drawerCriterion = row">
              <td class="d1-td-lead" @click.stop>
                <div class="d1-lead-wrap">
                  <FormCheckbox :modelValue="selectedRowIds.includes(row.id)" size="sm" @update:modelValue="(v) => toggleRow(row.id, Boolean(v))" />
                  <div class="d1-cell-stack">
                    <span class="d1-cell-primary d1-cell-primary--link" @click="drawerCriterion = row">{{ row.name }}</span>
                    <span class="d1-cell-sub">{{ row.code }}</span>
                  </div>
                </div>
              </td>
              <td v-if="isColVisible('framework')">{{ row.performance_framework_id ? getFrameworkName(row.performance_framework_id) : 'All Frameworks' }}</td>
              <td v-if="isColVisible('weight')" class="d1-tabular">{{ row.weight_percent }}%</td>
              <td v-if="isColVisible('max_points')" class="d1-tabular">{{ row.max_points }}</td>
              <td v-if="isColVisible('status')" @click.stop>
                <BaseBadge clickable :color="getShareStatusColor(row.status)" size="sm" @click="openShareStatus(row, 'Criterion')">
                  {{ getShareStatusLabel(row.status) }}
                </BaseBadge>
              </td>
              <td v-if="isColVisible('state')" @click.stop>
                <BaseBadge clickable :color="row.state === 'active' ? 'success' : 'gray'" size="sm" @click="openRowState(row, 'Criterion')">
                  {{ row.state === 'active' ? 'Active' : 'Inactive' }}
                </BaseBadge>
              </td>
              <td class="d1-td-actions" @click.stop>
                <BaseDropdownMenu :items="criterionActions(row)" align="right">
                  <template #trigger="{ toggle }">
                    <button type="button" class="d1-btn-dots" aria-label="Row actions" @click.stop="toggle"><MoreVertical :size="18" /></button>
                  </template>
                </BaseDropdownMenu>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- TAB 3: RETENTION RULES -->
      <div v-else class="d1-table-wrap">
        <table class="d1-table">
          <thead>
            <tr>
              <th class="d1-th-lead d1-th-sortable" @click="handleSort('name')">
                <div class="d1-lead-wrap">
                  <div @click.stop>
                    <FormCheckbox :modelValue="isAllPageSelected" :indeterminate="isPagePartial" size="sm" @update:modelValue="(v) => toggleSelectAll(Boolean(v))" />
                  </div>
                  <span class="d1-th-inner">
                    Rule
                    <ArrowUp v-if="sortKey === 'name' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                    <ArrowDown v-else-if="sortKey === 'name' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                  </span>
                </div>
              </th>
              <th v-if="isColVisible('record_class')" class="d1-th-sortable" @click="handleSort('record_class')">
                <span class="d1-th-inner">
                  Record Class
                  <ArrowUp v-if="sortKey === 'record_class' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'record_class' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('years')" class="d1-th-sortable" @click="handleSort('years')">
                <span class="d1-th-inner">
                  Retention
                  <ArrowUp v-if="sortKey === 'years' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'years' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('anchor')">Clock Start</th>
              <th v-if="isColVisible('disposal')">Disposal</th>
              <th v-if="isColVisible('status')" class="d1-th-sortable" @click="handleSort('status')">
                <span class="d1-th-inner">
                  Status
                  <ArrowUp v-if="sortKey === 'status' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'status' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('state')">State</th>
              <th class="d1-th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!pagedRetention.length"><td :colspan="visibleColCount" class="d1-empty-row">No retention rules found.</td></tr>
            <tr v-for="row in pagedRetention" :key="row.id" class="d1-row-clickable" @click="drawerRetention = row">
              <td class="d1-td-lead" @click.stop>
                <div class="d1-lead-wrap">
                  <FormCheckbox :modelValue="selectedRowIds.includes(row.id)" size="sm" @update:modelValue="(v) => toggleRow(row.id, Boolean(v))" />
                  <div class="d1-cell-stack">
                    <span class="d1-cell-primary d1-cell-primary--link" @click="drawerRetention = row">{{ row.name }}</span>
                    <span class="d1-cell-sub">{{ row.code }} · {{ getD1EntityName(row.entity_id) }}</span>
                  </div>
                </div>
              </td>
              <td v-if="isColVisible('record_class')">{{ row.record_class }}</td>
              <td v-if="isColVisible('years')" class="d1-tabular">{{ row.retention_years }} years</td>
              <td v-if="isColVisible('anchor')">{{ humanizeCode(row.retention_from) }}</td>
              <td v-if="isColVisible('disposal')"><BaseBadge color="blue" size="sm">{{ humanizeCode(row.disposal_action) }}</BaseBadge></td>
              <td v-if="isColVisible('status')" @click.stop>
                <BaseBadge clickable :color="getShareStatusColor(row.status)" size="sm" @click="openShareStatus(row, 'Retention Rule')">
                  {{ getShareStatusLabel(row.status) }}
                </BaseBadge>
              </td>
              <td v-if="isColVisible('state')" @click.stop>
                <BaseBadge clickable :color="row.state === 'active' ? 'success' : 'gray'" size="sm" @click="openRowState(row, 'Retention Rule')">
                  {{ row.state === 'active' ? 'Active' : 'Inactive' }}
                </BaseBadge>
              </td>
              <td class="d1-td-actions" @click.stop>
                <BaseDropdownMenu :items="retentionActions(row)" align="right">
                  <template #trigger="{ toggle }">
                    <button type="button" class="d1-btn-dots" aria-label="Row actions" @click.stop="toggle"><MoreVertical :size="18" /></button>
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
      :totalCount="activeFilteredRows.length"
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
    <BaseDrawer v-model:show="isDrawerOpen" position="right" width="640px" :title="drawerTitle">
      <div v-if="drawerDirective" class="d1-drawer-stack">
        <div class="d1-kv-grid">
          <div class="d1-kv-item"><span class="d1-kv-label">Code</span><span class="d1-kv-value d1-tabular">{{ drawerDirective.code }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Number</span><span class="d1-kv-value d1-tabular">{{ drawerDirective.directive_number || '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Type</span><BaseBadge color="indigo" size="sm">{{ humanizeCode(drawerDirective.instrument_type) }}</BaseBadge></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Scope</span><span class="d1-kv-value">{{ getD1EntityName(drawerDirective.entity_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Issuing Body</span><span class="d1-kv-value">{{ drawerDirective.issuing_body || '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Issued Date</span><span class="d1-kv-value d1-tabular">{{ drawerDirective.issued_date ? formatDisplayDate(drawerDirective.issued_date) : '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Effective Window</span><span class="d1-kv-value d1-tabular">{{ drawerDirective.effective_to ? formatDisplayDateRange(drawerDirective.effective_from, drawerDirective.effective_to) : formatDisplayDate(drawerDirective.effective_from) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Parent</span><span class="d1-kv-value">{{ drawerDirective.parent_id ? getDirectiveName(drawerDirective.parent_id) : '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Superseded By</span><span class="d1-kv-value">{{ drawerDirective.superseded_by_id ? getDirectiveName(drawerDirective.superseded_by_id) : '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Platform Seed</span><span class="d1-kv-value">{{ drawerDirective.is_system ? 'Yes' : 'No' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Status</span><BaseBadge :color="getShareStatusColor(drawerDirective.status)" size="sm">{{ getShareStatusLabel(drawerDirective.status) }}</BaseBadge></div>
          <div class="d1-kv-item"><span class="d1-kv-label">State</span><BaseBadge :color="drawerDirective.state === 'active' ? 'success' : 'gray'" size="sm">{{ drawerDirective.state === 'active' ? 'Active' : 'Inactive' }}</BaseBadge></div>
        </div>
        <div v-if="drawerDirective.summary" class="d1-subcard">
          <span class="d1-kv-label">Summary</span>
          <p class="d1-hero-sub" style="margin: 0">{{ drawerDirective.summary }}</p>
        </div>
      </div>

      <div v-else-if="drawerCriterion" class="d1-drawer-stack">
        <div class="d1-kv-grid">
          <div class="d1-kv-item"><span class="d1-kv-label">Code</span><span class="d1-kv-value d1-tabular">{{ drawerCriterion.code }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Scope</span><span class="d1-kv-value">{{ getD1EntityName(drawerCriterion.entity_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Framework</span><span class="d1-kv-value">{{ drawerCriterion.performance_framework_id ? getFrameworkName(drawerCriterion.performance_framework_id) : 'All Frameworks' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Weight (%)</span><span class="d1-kv-value d1-tabular">{{ drawerCriterion.weight_percent }}%</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Max Points</span><span class="d1-kv-value d1-tabular">{{ drawerCriterion.max_points }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Status</span><BaseBadge :color="getShareStatusColor(drawerCriterion.status)" size="sm">{{ getShareStatusLabel(drawerCriterion.status) }}</BaseBadge></div>
        </div>
        <div v-if="drawerCriterion.description" class="d1-subcard">
          <span class="d1-kv-label">Scoring Guide</span>
          <p class="d1-hero-sub" style="margin: 0">{{ drawerCriterion.description }}</p>
        </div>
      </div>

      <div v-else-if="drawerRetention" class="d1-drawer-stack">
        <div class="d1-kv-grid">
          <div class="d1-kv-item"><span class="d1-kv-label">Code</span><span class="d1-kv-value d1-tabular">{{ drawerRetention.code }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Record Class</span><span class="d1-kv-value">{{ drawerRetention.record_class }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Retention</span><span class="d1-kv-value d1-tabular">{{ drawerRetention.retention_years }} years</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Clock Start</span><span class="d1-kv-value">{{ humanizeCode(drawerRetention.retention_from) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Disposal</span><BaseBadge color="blue" size="sm">{{ humanizeCode(drawerRetention.disposal_action) }}</BaseBadge></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Legal Hold Exempt</span><span class="d1-kv-value">{{ drawerRetention.is_legal_hold_exempt ? 'Yes' : 'No' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Framework</span><span class="d1-kv-value">{{ drawerRetention.performance_framework_id ? getFrameworkName(drawerRetention.performance_framework_id) : 'All Frameworks' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Directive</span><span class="d1-kv-value">{{ drawerRetention.performance_directive_id ? getDirectiveName(drawerRetention.performance_directive_id) : '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Status</span><BaseBadge :color="getShareStatusColor(drawerRetention.status)" size="sm">{{ getShareStatusLabel(drawerRetention.status) }}</BaseBadge></div>
        </div>
        <div v-if="drawerRetention.note" class="d1-subcard">
          <span class="d1-kv-label">Legal Basis</span>
          <p class="d1-hero-sub" style="margin: 0">{{ drawerRetention.note }}</p>
        </div>
      </div>

      <template #footer>
        <div class="d1-drawer-footer">
          <AppButton
            v-if="drawerDirective"
            variant="primary"
            size="md"
            @click="editDirective(drawerDirective)"
          >
            Edit Directive
          </AppButton>
          <AppButton
            v-else-if="drawerCriterion"
            variant="primary"
            size="md"
            @click="editCriterion(drawerCriterion)"
          >
            Edit Criterion
          </AppButton>
          <AppButton
            v-else-if="drawerRetention"
            variant="primary"
            size="md"
            @click="editRetention(drawerRetention)"
          >
            Edit Rule
          </AppButton>
        </div>
      </template>
    </BaseDrawer>

    <!-- QuickCreateModal (<= 10 required fields, zero Code, zero FormTextarea, working @cancel) -->
    <QuickCreateModal
      v-model:show="showModal"
      :title="modalTitle"
      save-label="Save"
      :show-expand-button="false"
      width="md"
      @save="saveModal"
      @cancel="showModal = false"
    >
      <div class="d1-modal-stack">
        <BaseAlert
          v-if="modalError"
          type="subtle"
          status="error"
          title="Cannot Save"
          :description="modalError"
        />

        <div v-if="activeTab === 'directives'" class="d1-modal-grid">
          <FormEntitySelect v-model="directiveForm.entity_id" label="Entity" placeholder="Select Entity" :options="getD1EntityOptions()" :clearable="true" :teleport="true" />
          <FormInput v-model="directiveForm.name" label="Name" required :error="modalFieldErrors.name" />
          <FormInput v-model="directiveForm.directive_number" label="Number" />
          <FormSelect v-model="directiveForm.instrument_type" label="Type" placeholder="Select Type" :options="directiveTypeOptions" :teleport="true" required :error="modalFieldErrors.instrument_type" />
          <FormInput v-model="directiveForm.issuing_body" label="Issuing Body" />
          <FormSelect v-model="directiveForm.parent_id" label="Parent" placeholder="Select Directive" :options="parentDirectiveOptions" :clearable="true" :teleport="true" />
          <FormInput v-model="directiveForm.issued_date" type="date" label="Issued Date" />
          <FormInput v-model="directiveForm.effective_from" type="date" label="Effective From" required :error="modalFieldErrors.effective_from" />
          <FormInput v-model="directiveForm.effective_to" type="date" label="Effective To" class="d1-span-2" />
        </div>

        <div v-else-if="activeTab === 'criteria'" class="d1-modal-grid">
          <FormEntitySelect v-model="criterionForm.entity_id" label="Entity" placeholder="Select Entity" :options="getD1EntityOptions()" :clearable="true" :teleport="true" />
          <FormSelect v-model="criterionForm.performance_framework_id" label="Framework" placeholder="Select Framework" :options="frameworkOptions" :clearable="true" :teleport="true" />
          <FormInput v-model="criterionForm.name" label="Name" required :error="modalFieldErrors.name" />
          <FormInput v-model="criterionForm.weight_percent" type="number" label="Weight (%)" required :error="modalFieldErrors.weight_percent" />
          <FormInput v-model="criterionForm.max_points" type="number" label="Max Points" required :error="modalFieldErrors.max_points" class="d1-span-2" />
        </div>

        <div v-else class="d1-modal-grid">
          <FormEntitySelect v-model="retentionForm.entity_id" label="Entity" placeholder="Select Entity" :options="getD1EntityOptions()" :clearable="true" :teleport="true" />
          <FormInput v-model="retentionForm.name" label="Name" required :error="modalFieldErrors.name" />
          <FormInput v-model="retentionForm.record_class" label="Record Class" required :error="modalFieldErrors.record_class" />
          <FormInput v-model="retentionForm.retention_years" type="number" label="Years" required />
          <FormSelect v-model="retentionForm.retention_from" label="Clock Start" placeholder="Select Anchor" :options="retentionAnchorOptions" :teleport="true" required :error="modalFieldErrors.retention_from" />
          <FormSelect v-model="retentionForm.disposal_action" label="Disposal" placeholder="Select Action" :options="retentionActionOptions" :teleport="true" required :error="modalFieldErrors.disposal_action" />
          <FormSelect v-model="retentionForm.performance_framework_id" label="Framework" placeholder="Select Framework" :options="frameworkOptions" :clearable="true" :teleport="true" />
          <FormSelect v-model="retentionForm.performance_directive_id" label="Directive" placeholder="Select Directive" :options="parentDirectiveOptions" :clearable="true" :teleport="true" />
          <FormCheckbox v-model="retentionForm.is_legal_hold_exempt" label="Legal Hold Exempt" description="Allow disposal even while under active appeal" class="d1-span-2" />
        </div>
      </div>
    </QuickCreateModal>
  </div>
</template>

<style scoped src="./d1Styles.css"></style>
