<script setup lang="ts">
import FormToggle from '../../../components/common/forms/FormToggle.vue';
import { computed, reactive, ref, watch } from 'vue';
import {
  Plus,
  Target,
  TrendingUp,
  Flag,
  AlertTriangle,
  MoreVertical,
  Eye,
  Edit2,
  CopyPlus,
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
import BaseTabs, { type BaseTabItem } from '../../../components/common/navigation/BaseTabs.vue';
import FormCheckbox from '../../../components/common/forms/FormCheckbox.vue';
import FormInput from '../../../components/common/forms/FormInput.vue';
import FormSelect from '../../../components/common/forms/FormSelect.vue';
import MetricCard from '../../../components/common/ui/MetricCard.vue';
import MoneyValue from '../../../components/common/ui/MoneyValue.vue';
import QuickCreateModal from '../../../components/common/overlays/QuickCreateModal.vue';
import TableFloatingBar from '../../../components/common/tables/TableFloatingBar.vue';
import { useToast } from '../../../composables/useToast';
import { useConfirmDelete } from '../../../composables/useConfirmDelete';
import { useStatusTransitionModal } from '../../../composables/useStatusTransitionModal';
import { formatDisplayDate, formatDisplayDateRange } from '../../../utils/dateFormat';
import { humanizeCode, nextNumericId, stateFilterOptions } from './d1Shared';
import { strategicPlansStore, strategicObjectivesStore, getObjectiveById, getObjectiveLabel } from './strategyData';
import {
  measuresStore,
  objectiveMeasuresStore,
  measureTargetsStore,
  targetTypeOptions,
  targetOperatorOptions,
  targetBasisOptions,
  targetSourceOptions,
  getMeasureCode,
  getMeasureName,
  getTargetTypeColor,
  type MeasureTargetRow,
  type ObjectiveMeasureRecord,
  type TargetBasis,
  type TargetOperator,
  type TargetSource,
  type TargetType
} from './measuresData';

const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStateModal } = useStatusTransitionModal();

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Objective Targets' }];

const activeTab = ref<'bindings' | 'targets'>('bindings');
const selectedPlanId = ref<string>('all');
const searchQuery = ref('');
const sortKey = ref('order');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedBindingIds = ref<number[]>([]);

// Filters
const filterObjective = ref('');
const filterMeasure = ref('');
const filterCumulative = ref('');
const filterState = ref('');
const filterBinding = ref('');
const filterTargetType = ref('');
const filterSource = ref('');
const showSuperseded = ref('current');

watch([activeTab, selectedPlanId], () => {
  searchQuery.value = '';
  currentPage.value = 1;
  selectedBindingIds.value = [];
  sortKey.value = activeTab.value === 'bindings' ? 'order' : 'period';
  sortOrder.value = 'asc';
});

watch(
  [searchQuery, filterObjective, filterMeasure, filterCumulative, filterState, filterBinding, filterTargetType, filterSource, showSuperseded],
  () => {
    currentPage.value = 1;
  }
);

const planOptions = computed(() => [
  { value: 'all', label: 'All Strategic Plans' },
  ...strategicPlansStore.value.map((p) => ({ value: String(p.id), label: `${p.name} (${p.code})` }))
]);

const scopedObjectives = computed(() =>
  selectedPlanId.value === 'all'
    ? strategicObjectivesStore.value
    : strategicObjectivesStore.value.filter((o) => String(o.strategic_plan_id) === selectedPlanId.value)
);
const scopedObjIds = computed(() => new Set(scopedObjectives.value.map((o) => o.id)));

const scopedBindings = computed(() =>
  objectiveMeasuresStore.value.filter((b) => scopedObjIds.value.has(b.strategic_objective_id))
);
const scopedBindingIds = computed(() => new Set(scopedBindings.value.map((b) => b.id)));

const scopedTargets = computed(() =>
  measureTargetsStore.value.filter((t) => scopedBindingIds.value.has(t.strategic_objective_measure_id))
);
const currentTargets = computed(() => scopedTargets.value.filter((t) => !t.superseded_at));

const objectiveOptions = computed(() =>
  scopedObjectives.value.map((o) => ({ value: String(o.id), label: `${o.name} (${o.code})` }))
);
const allObjectiveOptions = computed(() =>
  strategicObjectivesStore.value.map((o) => ({ value: String(o.id), label: `${o.name} (${o.code})` }))
);
const measureOptions = computed(() =>
  measuresStore.value.map((m) => ({ value: String(m.id), label: `${m.name} (${m.code})` }))
);
const bindingOptions = computed(() =>
  scopedBindings.value.map((b) => ({
    value: String(b.id),
    label: `${getObjectiveLabel(b.strategic_objective_id)} · ${getMeasureName(b.measure_id)}`
  }))
);

const boolOptions = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' }
];
const historyOptions = [
  { value: 'current', label: 'Current Only' },
  { value: 'all', label: 'Include Superseded' }
];

// Helpers
function getMeasureRecord(id: number) {
  return measuresStore.value.find((m) => m.id === id) || null;
}

function getBindingById(id: number) {
  return objectiveMeasuresStore.value.find((b) => b.id === id) || null;
}

function getTargetsForBinding(bindingId: number, includeSuperseded = false): MeasureTargetRow[] {
  return measureTargetsStore.value
    .filter((t) => t.strategic_objective_measure_id === bindingId && (includeSuperseded || !t.superseded_at))
    .sort((a, b) => a.period_start.localeCompare(b.period_start));
}

// SQL governance checks
const bindingsMissingTargets = computed(() =>
  scopedBindings.value.filter((b) => {
    const m = getMeasureRecord(b.measure_id);
    if (m?.is_diagnostic || b.state === 'inactive') return false;
    return !getTargetsForBinding(b.id).length;
  })
);

const objectivesMissingMeasures = computed(() => {
  const covered = new Set(scopedBindings.value.filter((b) => b.state === 'active').map((b) => b.strategic_objective_id));
  return scopedObjectives.value.filter((o) => o.state === 'active' && o.scope !== 'theme' && !covered.has(o.id));
});

const horizonOrBhagCount = computed(
  () => currentTargets.value.filter((t) => t.target_type === 'horizon' || t.target_type === 'bhag').length
);

const tabs = computed<BaseTabItem<typeof activeTab.value>[]>(() => [
  { id: 'bindings', label: 'Objective Measures', icon: Target, count: scopedBindings.value.length },
  { id: 'targets', label: 'Target Ramps', icon: TrendingUp, count: currentTargets.value.length }
]);

// Columns
const bindingCols = ref<ColumnDef[]>([
  { key: 'measure', label: 'Measure & Objective', visible: true, sortable: true, hideable: false },
  { key: 'weight', label: 'Weight', visible: true, sortable: true },
  { key: 'baseline', label: 'Baseline', visible: true, sortable: true },
  { key: 'cumulative', label: 'Cumulative', visible: true, sortable: false },
  { key: 'targets', label: 'Targets', visible: true, sortable: false },
  { key: 'state', label: 'State', visible: true, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const targetCols = ref<ColumnDef[]>([
  { key: 'binding', label: 'Objective Measure', visible: true, sortable: true, hideable: false },
  { key: 'type', label: 'Type', visible: true, sortable: true },
  { key: 'period', label: 'Period', visible: true, sortable: true },
  { key: 'target', label: 'Target Value', visible: true, sortable: true },
  { key: 'source', label: 'Source', visible: true, sortable: true },
  { key: 'status', label: 'Version', visible: true, sortable: false },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const activeCols = computed(() => (activeTab.value === 'bindings' ? bindingCols.value : targetCols.value));
const isColVisible = (key: string) => activeCols.value.find((c) => c.key === key)?.visible ?? true;
const visibleColCount = computed(() => activeCols.value.filter((c) => c.visible).length);

const activeSortOptions = computed<SortOption[]>(() =>
  activeTab.value === 'bindings'
    ? [
        { key: 'order', label: 'Display Order' },
        { key: 'measure', label: 'Measure' },
        { key: 'weight', label: 'Weight (%)' },
        { key: 'baseline', label: 'Baseline' },
        { key: 'state', label: 'State' }
      ]
    : [
        { key: 'period', label: 'Period Start' },
        { key: 'binding', label: 'Measure' },
        { key: 'type', label: 'Target Type' },
        { key: 'target', label: 'Target Value' },
        { key: 'source', label: 'Source' }
      ]
);

const activeFilterCount = computed(() =>
  activeTab.value === 'bindings'
    ? [selectedPlanId.value !== 'all' ? 'plan' : '', filterObjective.value, filterMeasure.value, filterCumulative.value, filterState.value].filter(Boolean).length
    : [selectedPlanId.value !== 'all' ? 'plan' : '', filterBinding.value, filterTargetType.value, filterSource.value, showSuperseded.value !== 'current' ? 'all' : ''].filter(Boolean).length
);

const filteredBindings = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return scopedBindings.value
    .filter((b) => {
      if (filterObjective.value && String(b.strategic_objective_id) !== filterObjective.value) return false;
      if (filterMeasure.value && String(b.measure_id) !== filterMeasure.value) return false;
      if (filterCumulative.value === 'yes' && !b.targets_cumulative) return false;
      if (filterCumulative.value === 'no' && b.targets_cumulative) return false;
      if (filterState.value && b.state !== filterState.value) return false;
      if (q && !`${getObjectiveLabel(b.strategic_objective_id)} ${getMeasureName(b.measure_id)} ${getMeasureCode(b.measure_id)}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortKey.value === 'measure') return getMeasureName(a.measure_id).localeCompare(getMeasureName(b.measure_id)) * dir;
      if (sortKey.value === 'weight') return ((a.weight_percent ?? -1) - (b.weight_percent ?? -1)) * dir;
      if (sortKey.value === 'baseline') return ((a.baseline_value ?? -1) - (b.baseline_value ?? -1)) * dir;
      if (sortKey.value === 'state') return a.state.localeCompare(b.state) * dir;
      return (a.order - b.order) * dir;
    });
});

const filteredTargets = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return scopedTargets.value
    .filter((t) => {
      if (showSuperseded.value === 'current' && t.superseded_at) return false;
      if (filterBinding.value && String(t.strategic_objective_measure_id) !== filterBinding.value) return false;
      if (filterTargetType.value && t.target_type !== filterTargetType.value) return false;
      if (filterSource.value && (t.source || '') !== filterSource.value) return false;
      const b = getBindingById(t.strategic_objective_measure_id);
      if (q && !`${b ? getMeasureName(b.measure_id) : ''} ${b ? getObjectiveLabel(b.strategic_objective_id) : ''} ${t.rationale}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortKey.value === 'binding') {
        const mb = getBindingById(b.strategic_objective_measure_id);
        const ma = getBindingById(a.strategic_objective_measure_id);
        return getMeasureName(ma?.measure_id).localeCompare(getMeasureName(mb?.measure_id)) * dir;
      }
      if (sortKey.value === 'type') return a.target_type.localeCompare(b.target_type) * dir;
      if (sortKey.value === 'target') return ((a.target_value ?? -1) - (b.target_value ?? -1)) * dir;
      if (sortKey.value === 'source') return (a.source || '').localeCompare(b.source || '') * dir;
      return a.period_start.localeCompare(b.period_start) * dir;
    });
});

const pagedBindings = computed(() =>
  filteredBindings.value.slice((currentPage.value - 1) * perPage.value, currentPage.value * perPage.value)
);
const pagedTargets = computed(() =>
  filteredTargets.value.slice((currentPage.value - 1) * perPage.value, currentPage.value * perPage.value)
);

const isAllSelected = computed(
  () => pagedBindings.value.length > 0 && pagedBindings.value.every((r) => selectedBindingIds.value.includes(r.id))
);
const isPartialSelected = computed(
  () => pagedBindings.value.some((r) => selectedBindingIds.value.includes(r.id)) && !isAllSelected.value
);

function toggleSelectAll(checked: boolean) {
  const pageIds = new Set(pagedBindings.value.map((r) => r.id));
  if (checked) selectedBindingIds.value = Array.from(new Set([...selectedBindingIds.value, ...pageIds]));
  else selectedBindingIds.value = selectedBindingIds.value.filter((id) => !pageIds.has(id));
}

function toggleRow(id: number, checked: boolean) {
  if (checked && !selectedBindingIds.value.includes(id)) selectedBindingIds.value.push(id);
  else if (!checked) selectedBindingIds.value = selectedBindingIds.value.filter((x) => x !== id);
}

function handleSort(key: string) {
  if (sortKey.value === key) sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  else {
    sortKey.value = key;
    sortOrder.value = 'asc';
  }
}

function handleToggleColumn(key: string) {
  const col = activeCols.value.find((c) => c.key === key);
  if (col && col.hideable !== false) col.visible = !col.visible;
}

function resetFilters() {
  selectedPlanId.value = 'all';
  searchQuery.value = '';
  filterObjective.value = '';
  filterMeasure.value = '';
  filterCumulative.value = '';
  filterState.value = '';
  filterBinding.value = '';
  filterTargetType.value = '';
  filterSource.value = '';
  showSuperseded.value = 'current';
}

// ─── Drawer & Modals ─────────────────────────────────────────────────────────
const drawerBinding = ref<ObjectiveMeasureRecord | null>(null);
const isDrawerOpen = computed({
  get: () => drawerBinding.value !== null,
  set: (v: boolean) => { if (!v) drawerBinding.value = null; }
});

// Binding modal
const showBindingModal = ref(false);
const editingBindingId = ref<number | null>(null);
const bindingModalError = ref('');
const bindingForm = reactive({
  strategic_objective_id: '',
  measure_id: '',
  weight_percent: '',
  baseline_value: '',
  baseline_date: '',
  baseline_text: '',
  baseline_note: '',
  targets_cumulative: false,
  order: '1'
});

function openCreateBinding() {
  editingBindingId.value = null;
  bindingModalError.value = '';
  Object.assign(bindingForm, {
    strategic_objective_id: '',
    measure_id: '',
    weight_percent: '',
    baseline_value: '',
    baseline_date: '',
    baseline_text: '',
    baseline_note: '',
    targets_cumulative: false,
    order: String(scopedBindings.value.length + 1)
  });
  showBindingModal.value = true;
}

function openEditBinding(row: ObjectiveMeasureRecord) {
  editingBindingId.value = row.id;
  bindingModalError.value = '';
  Object.assign(bindingForm, {
    strategic_objective_id: String(row.strategic_objective_id),
    measure_id: String(row.measure_id),
    weight_percent: row.weight_percent !== null ? String(row.weight_percent) : '',
    baseline_value: row.baseline_value !== null ? String(row.baseline_value) : '',
    baseline_date: row.baseline_date || '',
    baseline_text: row.baseline_text || '',
    baseline_note: row.baseline_note || '',
    targets_cumulative: row.targets_cumulative,
    order: String(row.order)
  });
  showBindingModal.value = true;
}

function saveBinding() {
  bindingModalError.value = '';
  const objId = Number(bindingForm.strategic_objective_id);
  const measureId = Number(bindingForm.measure_id);
  if (!objId || !measureId) {
    bindingModalError.value = 'Objective and measure are required.';
    return;
  }
  const dup = objectiveMeasuresStore.value.some(
    (b) => b.id !== editingBindingId.value && b.strategic_objective_id === objId && b.measure_id === measureId
  );
  if (dup) {
    bindingModalError.value = 'This measure is already linked to the selected objective.';
    return;
  }
  const existing = editingBindingId.value ? objectiveMeasuresStore.value.find((b) => b.id === editingBindingId.value) : null;
  const obj = getObjectiveById(objId);
  const plan = obj ? strategicPlansStore.value.find((p) => p.id === obj.strategic_plan_id) : null;

  const payload: ObjectiveMeasureRecord = {
    id: existing ? existing.id : nextNumericId(objectiveMeasuresStore.value),
    entity_id: plan?.entity_id ?? 20,
    strategic_objective_id: objId,
    measure_id: measureId,
    weight_percent: bindingForm.weight_percent !== '' ? Number(bindingForm.weight_percent) : null,
    baseline_value: bindingForm.baseline_value !== '' ? Number(bindingForm.baseline_value) : null,
    baseline_date: bindingForm.baseline_date || null,
    baseline_text: bindingForm.baseline_text.trim(),
    baseline_note: bindingForm.baseline_note.trim(),
    targets_cumulative: bindingForm.targets_cumulative,
    order: Number(bindingForm.order || scopedBindings.value.length + 1),
    state: existing?.state ?? 'active'
  };

  if (existing) {
    const idx = objectiveMeasuresStore.value.findIndex((b) => b.id === existing.id);
    if (idx !== -1) objectiveMeasuresStore.value[idx] = payload;
    if (drawerBinding.value?.id === existing.id) drawerBinding.value = payload;
    toast.success('Updated objective measure binding.');
  } else {
    objectiveMeasuresStore.value.unshift(payload);
    toast.success('Linked measure to objective.');
  }
  showBindingModal.value = false;
}

// Target / Revision modal
const showTargetModal = ref(false);
const revisingTarget = ref<MeasureTargetRow | null>(null);
const targetModalError = ref('');
const targetForm = reactive({
  strategic_objective_measure_id: '',
  target_type: 'incremental' as TargetType,
  period_start: '',
  period_end: '',
  target_operator: 'at_least' as TargetOperator,
  target_basis: 'absolute' as TargetBasis,
  target_delta_percent: '',
  target_value: '',
  target_value_max: '',
  source: '' as TargetSource | '',
  benchmark_value: '',
  change_reason: ''
});

function openCreateTarget(presetBindingId?: number) {
  revisingTarget.value = null;
  targetModalError.value = '';
  Object.assign(targetForm, {
    strategic_objective_measure_id: presetBindingId ? String(presetBindingId) : '',
    target_type: 'incremental',
    period_start: '',
    period_end: '',
    target_operator: 'at_least',
    target_basis: 'absolute',
    target_delta_percent: '',
    target_value: '',
    target_value_max: '',
    source: '',
    benchmark_value: '',
    change_reason: ''
  });
  showTargetModal.value = true;
}

function openReviseTarget(row: MeasureTargetRow) {
  revisingTarget.value = row;
  targetModalError.value = '';
  Object.assign(targetForm, {
    strategic_objective_measure_id: String(row.strategic_objective_measure_id),
    target_type: row.target_type,
    period_start: row.period_start,
    period_end: row.period_end,
    target_operator: row.target_operator || 'at_least',
    target_basis: row.target_basis || 'absolute',
    target_delta_percent: row.target_delta_percent !== null ? String(row.target_delta_percent) : '',
    target_value: row.target_value !== null ? String(row.target_value) : '',
    target_value_max: row.target_value_max !== null ? String(row.target_value_max) : '',
    source: row.source || '',
    benchmark_value: row.benchmark_value !== null ? String(row.benchmark_value) : '',
    change_reason: ''
  });
  showTargetModal.value = true;
}

function saveTarget() {
  targetModalError.value = '';
  const bindingId = Number(targetForm.strategic_objective_measure_id);
  if (!bindingId) {
    targetModalError.value = 'Objective measure is required.';
    return;
  }
  if (!targetForm.period_start || !targetForm.period_end) {
    targetModalError.value = 'Period start and end dates are required.';
    return;
  }
  if (targetForm.period_end < targetForm.period_start) {
    targetModalError.value = 'Period end date must follow start date.';
    return;
  }
  if (targetForm.target_value === '') {
    targetModalError.value = 'Target value is required.';
    return;
  }
  if (targetForm.target_operator === 'between' && targetForm.target_value_max === '') {
    targetModalError.value = 'Upper target bound is required for between operator.';
    return;
  }
  if (revisingTarget.value && !targetForm.change_reason.trim()) {
    targetModalError.value = 'Change reason is required when revising a target.';
    return;
  }

  const today = new Date().toISOString().slice(0, 10);
  const binding = getBindingById(bindingId);
  if (revisingTarget.value) {
    revisingTarget.value.superseded_at = today;
  } else {
    const dup = measureTargetsStore.value.some(
      (t) =>
        !t.superseded_at &&
        t.strategic_objective_measure_id === bindingId &&
        t.target_type === targetForm.target_type &&
        t.period_start === targetForm.period_start
    );
    if (dup) {
      targetModalError.value = 'An active target already exists for this type and period start. Revise it instead.';
      return;
    }
  }

  measureTargetsStore.value.push({
    id: nextNumericId(measureTargetsStore.value),
    entity_id: binding?.entity_id ?? 20,
    strategic_objective_measure_id: bindingId,
    target_type: targetForm.target_type,
    period_start: targetForm.period_start,
    period_end: targetForm.period_end,
    target_operator: targetForm.target_operator,
    target_basis: targetForm.target_basis,
    target_delta_percent: targetForm.target_delta_percent !== '' ? Number(targetForm.target_delta_percent) : null,
    target_text: '',
    target_value: Number(targetForm.target_value),
    target_value_max: targetForm.target_operator === 'between' && targetForm.target_value_max !== '' ? Number(targetForm.target_value_max) : null,
    rationale: revisingTarget.value?.rationale || '',
    source: (targetForm.source || null) as TargetSource | null,
    budget_value: revisingTarget.value?.budget_value ?? null,
    prior_year_value: revisingTarget.value?.prior_year_value ?? null,
    benchmark_value: targetForm.benchmark_value !== '' ? Number(targetForm.benchmark_value) : null,
    benchmark_note: revisingTarget.value?.benchmark_note || '',
    revised_from_id: revisingTarget.value?.id ?? null,
    superseded_at: null,
    change_reason: targetForm.change_reason.trim(),
    state: 'active'
  });

  toast.success(revisingTarget.value ? 'Revised target and preserved history.' : 'Added target row.');
  showTargetModal.value = false;
}

function handleBindingStateClick(row: ObjectiveMeasureRecord) {
  openStateModal({
    entityType: 'Objective Measure',
    entityName: getMeasureName(row.measure_id),
    current: row.state,
    onApply: (next) => {
      row.state = next;
      toast.success(`Binding is now ${next === 'active' ? 'Active' : 'Inactive'}.`);
    }
  });
}

async function toggleBindingState(row: ObjectiveMeasureRecord) {
  if (row.state === 'active') {
    const ok = await confirmDeactivate({ entityType: 'Objective Measure', entityName: getMeasureName(row.measure_id) });
    if (!ok) return;
    row.state = 'inactive';
  } else {
    const ok = await confirmActivate({ entityType: 'Objective Measure', entityName: getMeasureName(row.measure_id) });
    if (!ok) return;
    row.state = 'active';
  }
  toast.success(`Binding is now ${row.state === 'active' ? 'Active' : 'Inactive'}.`);
}

async function deleteBinding(row: ObjectiveMeasureRecord) {
  const ok = await confirmDelete({ entityType: 'Objective Measure', entityName: getMeasureName(row.measure_id), count: 1 });
  if (!ok) return;
  objectiveMeasuresStore.value = objectiveMeasuresStore.value.filter((b) => b.id !== row.id);
  measureTargetsStore.value = measureTargetsStore.value.filter((t) => t.strategic_objective_measure_id !== row.id);
  selectedBindingIds.value = selectedBindingIds.value.filter((id) => id !== row.id);
  if (drawerBinding.value?.id === row.id) drawerBinding.value = null;
  toast.success('Removed objective measure binding.');
}

async function bulkDeleteBindings() {
  const ok = await confirmDelete({ entityType: 'Objective Measure', entityName: 'selected bindings', count: selectedBindingIds.value.length });
  if (!ok) return;
  const ids = new Set(selectedBindingIds.value);
  objectiveMeasuresStore.value = objectiveMeasuresStore.value.filter((b) => !ids.has(b.id));
  measureTargetsStore.value = measureTargetsStore.value.filter((t) => !ids.has(t.strategic_objective_measure_id));
  selectedBindingIds.value = [];
  toast.success('Removed selected binding(s).');
}

function getBindingActions(row: ObjectiveMeasureRecord): DropdownMenuItem[] {
  return [
    { key: 'view', label: 'View', icon: Eye, onClick: () => { drawerBinding.value = row; } },
    { key: 'edit', label: 'Edit', icon: Edit2, onClick: () => openEditBinding(row) },
    { key: 'add-target', label: 'Create Target', icon: Plus, onClick: () => openCreateTarget(row.id) },
    { key: 'div-s', divider: true },
    {
      key: 'state',
      label: row.state === 'active' ? 'Deactivate' : 'Activate',
      icon: row.state === 'active' ? X : Check,
      onClick: () => toggleBindingState(row)
    },
    { key: 'div-d', divider: true },
    { key: 'delete', label: 'Delete', icon: Trash2, destructive: true, onClick: () => deleteBinding(row) }
  ];
}

function getTargetActions(row: MeasureTargetRow): DropdownMenuItem[] {
  return [
    {
      key: 'revise',
      label: 'Revise Target',
      icon: CopyPlus,
      disabled: Boolean(row.superseded_at),
      onClick: () => openReviseTarget(row)
    }
  ];
}
</script>

<template>
  <div class="d1-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <section class="d1-card">
      <div class="d1-metrics-grid">
        <MetricCard label="Linked Measures" :value="scopedBindings.length" subtext="Objective bindings" :icon="Target" iconTone="brand" :trailing-icon="true" :show-menu="false" />
        <MetricCard label="Active Targets" :value="currentTargets.length" subtext="Current target rows" :icon="TrendingUp" iconTone="indigo" :trailing-icon="true" :show-menu="false" />
        <MetricCard label="Horizon / BHAG" :value="horizonOrBhagCount" subtext="Long-range anchors" :icon="Flag" iconTone="success" :trailing-icon="true" :show-menu="false" />
        <MetricCard
          label="Missing Targets"
          :value="bindingsMissingTargets.length"
          subtext="Non-diagnostic gaps"
          :icon="AlertTriangle"
          :iconTone="bindingsMissingTargets.length > 0 ? 'warning' : 'success'"
          :trailing-icon="true"
          :show-menu="false"
        />
      </div>

      <BaseTabs v-model="activeTab" :tabs="tabs" type="rounded" size="sm" :showCount="true" />
    </section>

    <!-- Alert banners strictly ON TOP of AppDataTable -->
    <BaseAlert
      v-if="bindingsMissingTargets.length > 0"
      type="subtle"
      status="warning"
      title="Measures missing targets"
      :description="`${bindingsMissingTargets.length} non-diagnostic binding(s) need at least one horizon or yearly incremental target before plan approval.`"
    >
      <template #title-badge>
        <BaseBadge color="warning" size="sm">{{ bindingsMissingTargets.length }} Open</BaseBadge>
      </template>
    </BaseAlert>

    <BaseAlert
      v-if="objectivesMissingMeasures.length > 0"
      type="subtle"
      status="info"
      title="Objectives without assigned measures"
      :description="`${objectivesMissingMeasures.length} active corporate objective(s) have no measure linked yet.`"
    >
      <template #title-badge>
        <BaseBadge color="blue" size="sm">{{ objectivesMissingMeasures.length }} Check</BaseBadge>
      </template>
    </BaseAlert>

    <AppDataTable
      :title="activeTab === 'bindings' ? 'Objective Measures' : 'Long-Range Target Ramps'"
      :subtitle="activeTab === 'bindings' ? 'Measures chosen for strategic objectives with weights and baselines.' : 'Incremental yearly, horizon, stretch, and BHAG target versions.'"
      searchPlaceholder="Search objective or measure..."
      :searchQuery="searchQuery"
      @update:searchQuery="searchQuery = $event"
      :showFilter="true"
      :filterCount="activeFilterCount"
      :showSort="true"
      :sortOptions="activeSortOptions"
      :currentSort="sortKey"
      :sortOrder="sortOrder"
      @update:currentSort="sortKey = $event"
      @update:sortOrder="sortOrder = $event"
      :columns="activeCols"
      @toggleColumn="handleToggleColumn"
      @resetFilter="resetFilters"
      :totalEntries="activeTab === 'bindings' ? filteredBindings.length : filteredTargets.length"
      :currentPage="currentPage"
      :perPage="perPage"
      @update:currentPage="currentPage = $event"
      @update:perPage="perPage = $event"
    >
      <template #actions>
        <AppButton variant="primary" size="md" @click="activeTab === 'bindings' ? openCreateBinding() : openCreateTarget()">
          <template #icon-left><Plus :size="15" /></template>
          {{ activeTab === 'bindings' ? 'Link Measure' : 'Create Target' }}
        </AppButton>
      </template>

      <template #filter-panel>
        <div v-if="activeTab === 'bindings'" class="d1-filter-grid">
          <FormSelect v-model="selectedPlanId" label="Strategic Plan" placeholder="Select Plan" :options="planOptions" :teleport="true" />
          <FormSelect v-model="filterObjective" label="Objective" placeholder="Select Objective" :options="objectiveOptions" :teleport="true" clearable />
          <FormSelect v-model="filterMeasure" label="Measure" placeholder="Select Measure" :options="measureOptions" :teleport="true" clearable />
          <FormSelect v-model="filterCumulative" label="Cumulative" placeholder="Select Option" :options="boolOptions" :teleport="true" clearable />
          <FormSelect v-model="filterState" label="State" placeholder="Select State" :options="stateFilterOptions" :teleport="true" clearable />
        </div>
        <div v-else class="d1-filter-grid">
          <FormSelect v-model="selectedPlanId" label="Strategic Plan" placeholder="Select Plan" :options="planOptions" :teleport="true" />
          <FormSelect v-model="filterBinding" label="Binding" placeholder="Select Measure" :options="bindingOptions" :teleport="true" clearable />
          <FormSelect v-model="filterTargetType" label="Target Type" placeholder="Select Type" :options="targetTypeOptions" :teleport="true" clearable />
          <FormSelect v-model="filterSource" label="Source" placeholder="Select Source" :options="targetSourceOptions" :teleport="true" clearable />
          <FormSelect v-model="showSuperseded" label="History" placeholder="Select Scope" :options="historyOptions" :teleport="true" />
        </div>
      </template>

      <!-- BINDINGS TABLE -->
      <div v-if="activeTab === 'bindings'" class="d1-table-wrap">
        <table class="d1-table">
          <thead>
            <tr>
              <th class="th-checkbox">
                <FormCheckbox :modelValue="isAllSelected" :indeterminate="isPartialSelected" size="sm" @update:modelValue="(v) => toggleSelectAll(Boolean(v))" />
              </th>
              <th class="th-row-num">#</th>
              <th class="d1-th-lead d1-th-sortable" @click="handleSort('measure')">
                <div class="d1-lead-wrap">
                  <span class="d1-th-inner">
                    Measure & Objective
                    <ArrowUp v-if="sortKey === 'measure' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                    <ArrowDown v-else-if="sortKey === 'measure' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                  </span>
                </div>
              </th>
              <th v-if="isColVisible('weight')" class="d1-th-sortable" @click="handleSort('weight')">
                <span class="d1-th-inner">
                  Weight
                  <ArrowUp v-if="sortKey === 'weight' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'weight' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('baseline')" class="d1-th-sortable" @click="handleSort('baseline')">
                <span class="d1-th-inner">
                  Baseline
                  <ArrowUp v-if="sortKey === 'baseline' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'baseline' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('cumulative')">Cumulative</th>
              <th v-if="isColVisible('targets')">Targets</th>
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
            <tr v-if="!pagedBindings.length"><td :colspan="visibleColCount + 2" class="d1-empty-row">No measure bindings match the current filters.</td></tr>
            <tr v-for="(row, rowIndex) in pagedBindings" :key="row.id" class="d1-row-clickable" @click="drawerBinding = row">
              <td class="td-checkbox" @click.stop>
                <FormCheckbox :modelValue="selectedBindingIds.includes(row.id)" size="sm" @update:modelValue="(v) => toggleRow(row.id, Boolean(v))" />
              </td>
              <td class="td-row-num tabular-nums">{{ (currentPage - 1) * perPage + rowIndex + 1 }}</td>
              <td class="d1-td-lead" @click.stop>
                <div class="d1-lead-wrap">
                  <div class="d1-cell-stack">
                    <span class="d1-cell-primary d1-cell-primary--link" @click="drawerBinding = row">{{ getMeasureName(row.measure_id) }}</span>
                    <span class="d1-cell-sub">{{ getMeasureCode(row.measure_id) }} · {{ getObjectiveLabel(row.strategic_objective_id) }}</span>
                  </div>
                </div>
              </td>
              <td v-if="isColVisible('weight')" class="d1-tabular">{{ row.weight_percent !== null ? `${row.weight_percent}%` : '—' }}</td>
              <td v-if="isColVisible('baseline')">
                <MoneyValue
                  v-if="row.baseline_value !== null && getMeasureRecord(row.measure_id)?.unit === 'currency'"
                  :amount="row.baseline_value"
                  :currency="getMeasureRecord(row.measure_id)?.currency || 'ETB'"
                />
                <span v-else-if="row.baseline_value !== null" class="d1-tabular">{{ row.baseline_value.toLocaleString('en-US') }}</span>
                <span v-else>{{ row.baseline_text || '—' }}</span>
              </td>
              <td v-if="isColVisible('cumulative')">
                <FormToggle :model-value="Boolean(row.targets_cumulative)" size="sm" disabled :label="row.targets_cumulative ? 'Yes' : 'No'" :aria-label="`Cumulative for ${row.id}`" />
              </td>
              <td v-if="isColVisible('targets')">
                <BaseBadge :color="getTargetsForBinding(row.id).length ? 'indigo' : 'warning'" size="sm">
                  {{ getTargetsForBinding(row.id).length }} target(s)
                </BaseBadge>
              </td>
              <td v-if="isColVisible('state')" @click.stop>
                <BaseBadge clickable :color="row.state === 'active' ? 'success' : 'gray'" size="sm" @click="handleBindingStateClick(row)">
                  {{ row.state === 'active' ? 'Active' : 'Inactive' }}
                </BaseBadge>
              </td>
              <td class="d1-td-actions" @click.stop>
                <BaseDropdownMenu :items="getBindingActions(row)" align="right">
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

      <!-- TARGETS TABLE -->
      <div v-else class="d1-table-wrap">
        <table class="d1-table">
          <thead>
            <tr>
              <th class="d1-th-lead d1-th-sortable" @click="handleSort('binding')">
                <span class="d1-th-inner">
                  Objective Measure
                  <ArrowUp v-if="sortKey === 'binding' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'binding' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('type')" class="d1-th-sortable" @click="handleSort('type')">
                <span class="d1-th-inner">
                  Type
                  <ArrowUp v-if="sortKey === 'type' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'type' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('period')" class="d1-th-sortable" @click="handleSort('period')">
                <span class="d1-th-inner">
                  Period
                  <ArrowUp v-if="sortKey === 'period' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'period' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('target')" class="d1-th-sortable" @click="handleSort('target')">
                <span class="d1-th-inner">
                  Target Value
                  <ArrowUp v-if="sortKey === 'target' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'target' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('source')" class="d1-th-sortable" @click="handleSort('source')">
                <span class="d1-th-inner">
                  Source
                  <ArrowUp v-if="sortKey === 'source' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'source' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('status')">Version</th>
              <th class="d1-th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!pagedTargets.length"><td :colspan="visibleColCount" class="d1-empty-row">No target rows match the current filters.</td></tr>
            <tr v-for="row in pagedTargets" :key="row.id">
              <td class="d1-td-lead">
                <div class="d1-cell-stack">
                  <span class="d1-cell-primary">{{ getMeasureName(getBindingById(row.strategic_objective_measure_id)?.measure_id) }}</span>
                  <span class="d1-cell-sub">{{ getObjectiveLabel(getBindingById(row.strategic_objective_measure_id)?.strategic_objective_id) }}</span>
                </div>
              </td>
              <td v-if="isColVisible('type')"><BaseBadge :color="getTargetTypeColor(row.target_type)" size="sm">{{ humanizeCode(row.target_type) }}</BaseBadge></td>
              <td v-if="isColVisible('period')" class="d1-tabular">{{ formatDisplayDateRange(row.period_start, row.period_end) }}</td>
              <td v-if="isColVisible('target')">
                <MoneyValue
                  v-if="row.target_value !== null && getMeasureRecord(getBindingById(row.strategic_objective_measure_id)?.measure_id || 0)?.unit === 'currency'"
                  :amount="row.target_value"
                  :currency="getMeasureRecord(getBindingById(row.strategic_objective_measure_id)?.measure_id || 0)?.currency || 'ETB'"
                />
                <span v-else-if="row.target_value !== null" class="d1-tabular">{{ row.target_value.toLocaleString('en-US') }}{{ row.target_value_max !== null ? ` – ${row.target_value_max}` : '' }}</span>
                <span v-else>{{ row.target_text || '—' }}</span>
              </td>
              <td v-if="isColVisible('source')">{{ row.source ? humanizeCode(row.source) : '—' }}</td>
              <td v-if="isColVisible('status')">
                <BaseBadge :color="row.superseded_at ? 'gray' : 'success'" size="sm">
                  {{ row.superseded_at ? 'Superseded' : 'Current' }}
                </BaseBadge>
              </td>
              <td class="d1-td-actions" @click.stop>
                <BaseDropdownMenu :items="getTargetActions(row)" align="right">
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
      :show="activeTab === 'bindings' && selectedBindingIds.length > 0"
      :selectedCount="selectedBindingIds.length"
      :totalCount="filteredBindings.length"
      :showChangeStatus="false"
      :showActivate="false"
      :showDuplicate="false"
      :showEdit="false"
      :showExport="false"
      :showMore="false"
      @selectAll="selectedBindingIds = filteredBindings.map((r) => r.id)"
      @clear="selectedBindingIds = []"
      @delete="bulkDeleteBindings"
    />

    <!-- BINDING INSPECTION DRAWER -->
    <BaseDrawer v-model:show="isDrawerOpen" position="right" width="640px" :title="drawerBinding ? getMeasureName(drawerBinding.measure_id) : ''">
      <div v-if="drawerBinding" class="d1-drawer-stack">
        <div class="d1-kv-grid">
          <div class="d1-kv-item"><span class="d1-kv-label">Objective</span><span class="d1-kv-value">{{ getObjectiveLabel(drawerBinding.strategic_objective_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Measure Code</span><span class="d1-kv-value d1-tabular">{{ getMeasureCode(drawerBinding.measure_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Weight</span><span class="d1-kv-value d1-tabular">{{ drawerBinding.weight_percent !== null ? `${drawerBinding.weight_percent}%` : '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Baseline</span><span class="d1-kv-value d1-tabular">{{ drawerBinding.baseline_value ?? (drawerBinding.baseline_text || '—') }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Baseline Date</span><span class="d1-kv-value d1-tabular">{{ drawerBinding.baseline_date ? formatDisplayDate(drawerBinding.baseline_date) : '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Cumulative</span><span class="d1-kv-value"><FormToggle :model-value="Boolean(drawerBinding.targets_cumulative)" size="sm" disabled :label="drawerBinding.targets_cumulative ? 'Yes' : 'No'" /></span></div>
        </div>

        <div v-if="drawerBinding.baseline_note" class="d1-subcard">
          <span class="d1-kv-label">Baseline Note</span>
          <p class="d1-hero-sub" style="margin: 0">{{ drawerBinding.baseline_note }}</p>
        </div>

        <div class="d1-subcard">
          <span class="d1-kv-label">Target Ramp & History</span>
          <div v-if="!getTargetsForBinding(drawerBinding.id, true).length" class="d1-cell-sub">No targets defined yet.</div>
          <div v-for="t in getTargetsForBinding(drawerBinding.id, true)" :key="t.id" class="d1-flag-item">
            <div class="d1-cell-stack">
              <span class="d1-cell-primary">{{ humanizeCode(t.target_type) }} · {{ formatDisplayDateRange(t.period_start, t.period_end) }}</span>
              <span class="d1-cell-sub">Target {{ t.target_value ?? t.target_text }}{{ t.superseded_at ? ' · Superseded' : '' }}</span>
            </div>
            <BaseBadge :color="t.superseded_at ? 'gray' : getTargetTypeColor(t.target_type)" size="sm">
              {{ t.superseded_at ? 'Old' : 'Current' }}
            </BaseBadge>
          </div>
        </div>
      </div>

      <template #footer>
        <div v-if="drawerBinding" class="d1-drawer-footer">
          <AppButton variant="secondary-gray" size="md" @click="openCreateTarget(drawerBinding.id)">Create Target</AppButton>
          <AppButton variant="primary" size="md" @click="openEditBinding(drawerBinding)">Edit</AppButton>
        </div>
      </template>
    </BaseDrawer>

    <!-- BINDING MODAL -->
    <QuickCreateModal
      v-model:show="showBindingModal"
      :title="editingBindingId ? 'Edit Objective Measure' : 'Link Measure to Objective'"
      width="md"
      :show-expand-button="false"
      @save="saveBinding"
      @cancel="showBindingModal = false"
    >
      <div class="d1-modal-stack">
        <BaseAlert v-if="bindingModalError" type="subtle" status="error" :title="bindingModalError" />
        <div class="d1-modal-grid">
          <FormSelect v-model="bindingForm.strategic_objective_id" label="Objective" placeholder="Select Objective" :options="allObjectiveOptions" :teleport="true" required class="d1-span-2" />
          <FormSelect v-model="bindingForm.measure_id" label="Measure" placeholder="Select Measure" :options="measureOptions" :teleport="true" required class="d1-span-2" />
          <FormInput v-model="bindingForm.weight_percent" type="number" label="Weight (%)" />
          <FormInput v-model="bindingForm.order" type="number" label="Display Order" />
          <FormInput v-model="bindingForm.baseline_value" type="number" label="Baseline Value" />
          <FormInput v-model="bindingForm.baseline_date" type="date" label="Baseline Date" />
          <FormInput v-model="bindingForm.baseline_text" label="Baseline Text" />
          <FormInput v-model="bindingForm.baseline_note" label="Baseline Note" />
          <FormCheckbox v-model="bindingForm.targets_cumulative" label="Cumulative Targets" description="Yearly targets are running totals" class="d1-span-2" />
        </div>
      </div>
    </QuickCreateModal>

    <!-- TARGET / REVISION MODAL -->
    <QuickCreateModal
      v-model:show="showTargetModal"
      :title="revisingTarget ? 'Revise Target' : 'Create Target'"
      width="md"
      :show-expand-button="false"
      @save="saveTarget"
      @cancel="showTargetModal = false"
    >
      <div class="d1-modal-stack">
        <BaseAlert v-if="targetModalError" type="subtle" status="error" :title="targetModalError" />
        <div class="d1-modal-grid">
          <FormSelect v-model="targetForm.strategic_objective_measure_id" label="Objective Measure" placeholder="Select Measure" :options="bindingOptions" :teleport="true" required :disabled="Boolean(revisingTarget)" class="d1-span-2" />
          <FormSelect v-model="targetForm.target_type" label="Target Type" placeholder="Select Type" :options="targetTypeOptions" :teleport="true" required />
          <FormSelect v-model="targetForm.source" label="Source" placeholder="Select Source" :options="targetSourceOptions" :teleport="true" clearable />
          <FormInput v-model="targetForm.period_start" type="date" label="Period Start" required />
          <FormInput v-model="targetForm.period_end" type="date" label="Period End" required />
          <FormSelect v-model="targetForm.target_operator" label="Operator" placeholder="Select Operator" :options="targetOperatorOptions" :teleport="true" />
          <FormSelect v-model="targetForm.target_basis" label="Basis" placeholder="Select Basis" :options="targetBasisOptions" :teleport="true" />
          <FormInput v-model="targetForm.target_value" type="number" label="Target Value" required />
          <FormInput v-if="targetForm.target_operator === 'between'" v-model="targetForm.target_value_max" type="number" label="Upper Bound" required />
          <FormInput v-else v-model="targetForm.benchmark_value" type="number" label="Benchmark Value" />
          <FormInput v-model="targetForm.target_delta_percent" type="number" label="Delta (%)" />
          <FormInput v-if="revisingTarget" v-model="targetForm.change_reason" label="Change Reason" required class="d1-span-2" />
        </div>
      </div>
    </QuickCreateModal>
  </div>
</template>

<style scoped src="./d1Styles.css"></style>
