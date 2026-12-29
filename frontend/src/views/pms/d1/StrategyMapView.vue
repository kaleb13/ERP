<script setup lang="ts">
import FormToggle from '../../../components/common/forms/FormToggle.vue';
import { computed, reactive, ref, watch } from 'vue';
import {
  Plus,
  Target,
  GitBranch,
  Scale,
  AlertTriangle,
  Network,
  Tag,
  Merge,
  Link2,
  MoreVertical,
  Eye,
  Edit2,
  Check,
  X,
  Trash2,
  ArrowUp,
  ArrowDown,
  ArrowRight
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
import QuickCreateModal from '../../../components/common/overlays/QuickCreateModal.vue';
import TableFloatingBar from '../../../components/common/tables/TableFloatingBar.vue';
import { useToast } from '../../../composables/useToast';
import { useConfirmDelete } from '../../../composables/useConfirmDelete';
import { useStatusTransitionModal } from '../../../composables/useStatusTransitionModal';
import {
  d1EmployeesCatalog,
  getD1EmployeeName,
  humanizeCode,
  nextNumericId,
  stateFilterOptions
} from './d1Shared';
import {
  frameworksStore,
  getPerspectiveName,
  objectiveLevelsStore,
  scorecardLevelsStore
} from './pmsFrameworkData';
import {
  strategicPlansStore,
  planPerspectivesStore,
  strategicThemesStore,
  planAssessmentsStore,
  strategicObjectivesStore,
  objectiveLinksStore,
  objectiveThemesStore,
  objectiveConsolidationsStore,
  objectiveAssessmentsStore,
  objectiveScopeOptions,
  objectiveKindOptions,
  resultLevelOptions,
  objectiveCategoryOptions,
  objectiveCascadeTypeOptions,
  rollupMethodOptions,
  objectiveLinkStrengthOptions,
  linkValidationOptions,
  assessmentImpactOptions,
  getAssessmentTitle,
  getAssessmentTypeColor,
  getLinkStrengthColor,
  getLinkValidationColor,
  getObjectiveLabel,
  getStrategicThemeName,
  type LinkValidation,
  type ObjectiveCascadeType,
  type ObjectiveCategory,
  type ObjectiveKind,
  type ObjectiveLinkStrength,
  type ObjectiveScope,
  type ResultLevel,
  type RollupMethod,
  type AssessmentImpact,
  type StrategicObjectiveRecord,
  type StrategicObjectiveLinkRecord,
  type StrategicObjectiveThemeRecord,
  type StrategicObjectiveConsolidationRecord,
  type StrategicObjectiveAssessmentRecord
} from './strategyData';

const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Strategy Map' }];

type MapTab = 'map' | 'objectives' | 'links' | 'themes' | 'consolidation' | 'assessments';
const activeTab = ref<MapTab>('map');
const selectedPlanId = ref<string>(String(strategicPlansStore.value[0]?.id ?? 1));

const searchQuery = ref('');
const sortKey = ref('order');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedObjIds = ref<number[]>([]);

// Filters
const objPerspFilter = ref('');
const objScopeFilter = ref('');
const objKindFilter = ref('');
const objCategoryFilter = ref('');
const objStateFilter = ref('');
const linkStrengthFilter = ref('');
const linkValidationFilter = ref('');
const tagThemeFilter = ref('');
const tagPrimaryFilter = ref('');
const tagDeliversFilter = ref('');

watch([activeTab, selectedPlanId], () => {
  searchQuery.value = '';
  currentPage.value = 1;
  selectedObjIds.value = [];
  sortKey.value = activeTab.value === 'objectives' ? 'order' : 'id';
  sortOrder.value = 'asc';
});

watch(
  [searchQuery, objPerspFilter, objScopeFilter, objKindFilter, objCategoryFilter, objStateFilter, linkStrengthFilter, linkValidationFilter, tagThemeFilter, tagPrimaryFilter, tagDeliversFilter],
  () => {
    currentPage.value = 1;
  }
);

const planIdNum = computed(() => Number(selectedPlanId.value));
const activePlan = computed(() => strategicPlansStore.value.find((p) => p.id === planIdNum.value) || null);
const activeFramework = computed(() =>
  frameworksStore.find((f) => f.id === activePlan.value?.performance_framework_id) || null
);

const planOptions = computed(() =>
  strategicPlansStore.value.map((p) => ({ value: String(p.id), label: `${p.name} (${p.code})` }))
);

const planPerspectives = computed(() =>
  planPerspectivesStore.value
    .filter((pp) => pp.strategic_plan_id === planIdNum.value && pp.state === 'active')
    .sort((a, b) => a.order - b.order)
);

const planPerspectiveOptions = computed(() =>
  planPerspectives.value.map((pp) => ({
    value: String(pp.id),
    label: `${getPerspectiveName(pp.perspective_id)}${pp.weight_percent !== null ? ` (${pp.weight_percent}%)` : ''}`
  }))
);

const planThemes = computed(() =>
  strategicThemesStore.value
    .filter((t) => t.strategic_plan_id === planIdNum.value)
    .sort((a, b) => a.order - b.order)
);
const planThemeOptions = computed(() => planThemes.value.map((t) => ({ value: String(t.id), label: t.name })));

const planAssessments = computed(() =>
  planAssessmentsStore.value
    .filter((a) => a.strategic_plan_id === planIdNum.value)
    .sort((a, b) => a.order - b.order)
);
const planAssessmentOptions = computed(() =>
  planAssessments.value.map((a) => ({ value: String(a.id), label: `${a.title} (${humanizeCode(a.item_type)})` }))
);

const employeeOptions = computed(() => d1EmployeesCatalog.map((e) => ({ value: String(e.id), label: e.name })));

const frameworkObjLevelOptions = computed(() =>
  objectiveLevelsStore
    .filter((l) => l.performance_framework_id === activeFramework.value?.id)
    .map((l) => ({ value: String(l.id), label: l.name }))
);

const frameworkScorecardLevelOptions = computed(() =>
  scorecardLevelsStore
    .filter((l) => l.performance_framework_id === activeFramework.value?.id)
    .map((l) => ({ value: String(l.id), label: l.name }))
);

const boolFilterOptions = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' }
];

// Plan-scoped collections
const planObjectives = computed(() =>
  strategicObjectivesStore.value
    .filter((o) => o.strategic_plan_id === planIdNum.value)
    .sort((a, b) => a.order - b.order)
);
const planObjIds = computed(() => new Set(planObjectives.value.map((o) => o.id)));

const planLinks = computed(() =>
  objectiveLinksStore.value.filter((l) => l.strategic_plan_id === planIdNum.value)
);

const planObjectiveThemes = computed(() =>
  objectiveThemesStore.value.filter((ot) => planObjIds.value.has(ot.strategic_objective_id))
);

const planConsolidations = computed(() =>
  objectiveConsolidationsStore.value.filter((c) => c.strategic_plan_id === planIdNum.value)
);

const planObjectiveAssessments = computed(() =>
  objectiveAssessmentsStore.value.filter((oa) => planObjIds.value.has(oa.strategic_objective_id))
);

// Options derived from plan objectives
const allPlanObjectiveOptions = computed(() =>
  planObjectives.value.map((o) => ({ value: String(o.id), label: `${o.name} (${o.code})` }))
);
const themeScopeObjectiveOptions = computed(() =>
  planObjectives.value
    .filter((o) => o.scope === 'theme')
    .map((o) => ({ value: String(o.id), label: `${o.name} (${o.code})` }))
);
const corporateScopeObjectiveOptions = computed(() =>
  planObjectives.value
    .filter((o) => o.scope !== 'theme')
    .map((o) => ({ value: String(o.id), label: `${o.name} (${o.code})` }))
);

// Helpers
function getPlanPerspectiveName(planPerspId: number | null): string {
  if (!planPerspId) return 'Unassigned';
  const pp = planPerspectivesStore.value.find((p) => p.id === planPerspId);
  return pp ? getPerspectiveName(pp.perspective_id) : 'Unassigned';
}

function getPerspectiveOrder(planPerspId: number | null): number {
  if (!planPerspId) return 99;
  return planPerspectivesStore.value.find((p) => p.id === planPerspId)?.order ?? 99;
}

function getPrimaryThemeName(objId: number): string {
  const row = objectiveThemesStore.value.find((t) => t.strategic_objective_id === objId && t.is_primary);
  return row ? getStrategicThemeName(row.strategic_theme_id) : '—';
}

function hasDeliversResult(objId: number): boolean {
  return objectiveThemesStore.value.some((t) => t.strategic_objective_id === objId && t.delivers_result);
}

function countOutgoing(objId: number): number {
  return planLinks.value.filter((l) => l.cause_objective_id === objId).length;
}

function countIncoming(objId: number): number {
  return planLinks.value.filter((l) => l.effect_objective_id === objId).length;
}

function countLinkedAssessments(objId: number): number {
  return objectiveAssessmentsStore.value.filter((oa) => oa.strategic_objective_id === objId).length;
}

// Governance warning computations (SQL rules)
const unconsolidatedThemeObjectives = computed(() => {
  const consolidatedIds = new Set(planConsolidations.value.map((c) => c.theme_objective_id));
  return planObjectives.value.filter((o) => o.scope === 'theme' && !consolidatedIds.has(o.id));
});

const unaddressedAssessments = computed(() => {
  const linkedIds = new Set(planObjectiveAssessments.value.map((oa) => oa.strategic_plan_assessment_id));
  return planAssessments.value.filter((a) => !linkedIds.has(a.id));
});

const deadEndObjectives = computed(() => {
  // Reverse adjacency: effect -> causes. Start BFS from delivers_result objectives.
  const rev = new Map<number, number[]>();
  planLinks.value.forEach((l) => {
    const arr = rev.get(l.effect_objective_id) || [];
    arr.push(l.cause_objective_id);
    rev.set(l.effect_objective_id, arr);
  });
  const reachable = new Set<number>();
  const queue: number[] = [];
  planObjectives.value.forEach((o) => {
    if (hasDeliversResult(o.id)) {
      reachable.add(o.id);
      queue.push(o.id);
    }
  });
  while (queue.length) {
    const curr = queue.shift()!;
    for (const prev of rev.get(curr) || []) {
      if (!reachable.has(prev)) {
        reachable.add(prev);
        queue.push(prev);
      }
    }
  }
  return planObjectives.value.filter((o) => o.state === 'active' && o.scope !== 'theme' && !reachable.has(o.id));
});

const corporateWeightSum = computed(() =>
  planObjectives.value
    .filter((o) => o.state === 'active' && o.scope !== 'theme')
    .reduce((sum, o) => sum + Number(o.weight_percent || 0), 0)
);

const tabs = computed<BaseTabItem<MapTab>[]>(() => [
  { id: 'map', label: 'Map Lanes', icon: Network, count: planObjectives.value.length },
  { id: 'objectives', label: 'Objectives', icon: Target, count: planObjectives.value.length },
  { id: 'links', label: 'Causal Links', icon: GitBranch, count: planLinks.value.length },
  { id: 'themes', label: 'Theme Tags', icon: Tag, count: planObjectiveThemes.value.length },
  { id: 'consolidation', label: 'Consolidation', icon: Merge, count: planConsolidations.value.length },
  { id: 'assessments', label: 'Assessment Trace', icon: Link2, count: planObjectiveAssessments.value.length }
]);

// Perspective swimlanes for Map Lanes tab
const mapLanes = computed(() => {
  if (!planPerspectives.value.length) {
    return [
      {
        id: 0,
        name: 'Objectives',
        weight: null as number | null,
        objectives: planObjectives.value
      }
    ];
  }
  const lanes = planPerspectives.value.map((pp) => ({
    id: pp.id,
    name: getPerspectiveName(pp.perspective_id),
    weight: pp.weight_percent,
    objectives: planObjectives.value.filter((o) => o.strategic_plan_perspective_id === pp.id)
  }));
  const unassigned = planObjectives.value.filter((o) => !o.strategic_plan_perspective_id);
  if (unassigned.length) {
    lanes.push({ id: -1, name: 'Unassigned', weight: null, objectives: unassigned });
  }
  return lanes;
});

// Table column definitions
const objColumns = ref<ColumnDef[]>([
  { key: 'name', label: 'Objective Name', visible: true, sortable: true, hideable: false },
  { key: 'perspective', label: 'Perspective', visible: true, sortable: true },
  { key: 'theme', label: 'Primary Theme', visible: true, sortable: false },
  { key: 'scope', label: 'Scope', visible: true, sortable: true },
  { key: 'kind', label: 'Kind', visible: true, sortable: true },
  { key: 'weight', label: 'Weight', visible: true, sortable: true },
  { key: 'owner', label: 'Owner', visible: true, sortable: false },
  { key: 'state', label: 'State', visible: true, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const linkColumns = ref<ColumnDef[]>([
  { key: 'cause', label: 'Cause -> Effect', visible: true, sortable: true, hideable: false },
  { key: 'strength', label: 'Strength', visible: true, sortable: true },
  { key: 'lag', label: 'Lag', visible: true, sortable: true },
  { key: 'hypothesis', label: 'Hypothesis', visible: true, sortable: false },
  { key: 'validation', label: 'Validation', visible: true, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const themeTagColumns = ref<ColumnDef[]>([
  { key: 'objective', label: 'Objective', visible: true, sortable: true, hideable: false },
  { key: 'theme', label: 'Theme', visible: true, sortable: true },
  { key: 'is_primary', label: 'Primary', visible: true, sortable: true },
  { key: 'delivers_result', label: 'Delivers Result', visible: true, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const consolidationColumns = ref<ColumnDef[]>([
  { key: 'theme_obj', label: 'Theme Objective', visible: true, sortable: true, hideable: false },
  { key: 'corp_obj', label: 'Corporate Objective', visible: true, sortable: true },
  { key: 'note', label: 'Note', visible: true, sortable: false },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const assessmentColumns = ref<ColumnDef[]>([
  { key: 'objective', label: 'Objective', visible: true, sortable: true, hideable: false },
  { key: 'finding', label: 'Assessment Finding', visible: true, sortable: false },
  { key: 'contribution', label: 'Contribution', visible: true, sortable: true },
  { key: 'note', label: 'Note', visible: true, sortable: false },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const activeColumns = computed(() => {
  if (activeTab.value === 'objectives') return objColumns.value;
  if (activeTab.value === 'links') return linkColumns.value;
  if (activeTab.value === 'themes') return themeTagColumns.value;
  if (activeTab.value === 'consolidation') return consolidationColumns.value;
  return assessmentColumns.value;
});

const isColVisible = (key: string) => activeColumns.value.find((c) => c.key === key)?.visible ?? true;
const visibleColCount = computed(() => activeColumns.value.filter((c) => c.visible).length);

const activeSortOptions = computed<SortOption[]>(() => {
  if (activeTab.value === 'objectives') {
    return [
      { key: 'order', label: 'Display Order' },
      { key: 'name', label: 'Objective Name' },
      { key: 'perspective', label: 'Perspective' },
      { key: 'scope', label: 'Scope' },
      { key: 'weight', label: 'Weight' },
      { key: 'state', label: 'State' }
    ];
  }
  if (activeTab.value === 'links') {
    return [
      { key: 'cause', label: 'Cause Objective' },
      { key: 'strength', label: 'Strength' },
      { key: 'lag', label: 'Lag Months' },
      { key: 'validation', label: 'Validation' }
    ];
  }
  if (activeTab.value === 'themes') {
    return [
      { key: 'objective', label: 'Objective' },
      { key: 'theme', label: 'Theme' }
    ];
  }
  if (activeTab.value === 'consolidation') {
    return [
      { key: 'theme_obj', label: 'Theme Objective' },
      { key: 'corp_obj', label: 'Corporate Objective' }
    ];
  }
  return [
    { key: 'objective', label: 'Objective' },
    { key: 'contribution', label: 'Contribution' }
  ];
});

const activeFilterCount = computed(() => {
  if (activeTab.value === 'objectives') {
    return [objPerspFilter.value, objScopeFilter.value, objKindFilter.value, objCategoryFilter.value, objStateFilter.value].filter(Boolean).length;
  }
  if (activeTab.value === 'links') {
    return [linkStrengthFilter.value, linkValidationFilter.value].filter(Boolean).length;
  }
  if (activeTab.value === 'themes') {
    return [tagThemeFilter.value, tagPrimaryFilter.value, tagDeliversFilter.value].filter(Boolean).length;
  }
  return 0;
});

// Filtered lists
const filteredObjectives = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return planObjectives.value
    .filter((o) => {
      if (objPerspFilter.value && String(o.strategic_plan_perspective_id ?? '') !== objPerspFilter.value) return false;
      if (objScopeFilter.value && (o.scope || 'corporate') !== objScopeFilter.value) return false;
      if (objKindFilter.value && (o.objective_kind || '') !== objKindFilter.value) return false;
      if (objCategoryFilter.value && (o.category || '') !== objCategoryFilter.value) return false;
      if (objStateFilter.value && o.state !== objStateFilter.value) return false;
      if (q && !`${o.name} ${o.code} ${o.statement} ${getD1EmployeeName(o.owner_employee_id)}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortKey.value === 'name') return a.name.localeCompare(b.name) * dir;
      if (sortKey.value === 'perspective') return (getPerspectiveOrder(a.strategic_plan_perspective_id) - getPerspectiveOrder(b.strategic_plan_perspective_id)) * dir;
      if (sortKey.value === 'scope') return (a.scope || 'corporate').localeCompare(b.scope || 'corporate') * dir;
      if (sortKey.value === 'kind') return (a.objective_kind || '').localeCompare(b.objective_kind || '') * dir;
      if (sortKey.value === 'weight') return ((a.weight_percent ?? -1) - (b.weight_percent ?? -1)) * dir;
      if (sortKey.value === 'state') return a.state.localeCompare(b.state) * dir;
      return (a.order - b.order) * dir;
    });
});

const filteredLinks = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return planLinks.value
    .filter((l) => {
      if (linkStrengthFilter.value && (l.strength || '') !== linkStrengthFilter.value) return false;
      if (linkValidationFilter.value && (l.validation || 'untested') !== linkValidationFilter.value) return false;
      if (q && !`${getObjectiveLabel(l.cause_objective_id)} ${getObjectiveLabel(l.effect_objective_id)} ${l.hypothesis}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortKey.value === 'strength') return (a.strength || '').localeCompare(b.strength || '') * dir;
      if (sortKey.value === 'lag') return ((a.lag_months ?? -1) - (b.lag_months ?? -1)) * dir;
      if (sortKey.value === 'validation') return (a.validation || 'untested').localeCompare(b.validation || 'untested') * dir;
      return getObjectiveLabel(a.cause_objective_id).localeCompare(getObjectiveLabel(b.cause_objective_id)) * dir;
    });
});

const filteredThemeTags = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return planObjectiveThemes.value
    .filter((ot) => {
      if (tagThemeFilter.value && String(ot.strategic_theme_id) !== tagThemeFilter.value) return false;
      if (tagPrimaryFilter.value === 'yes' && !ot.is_primary) return false;
      if (tagPrimaryFilter.value === 'no' && ot.is_primary) return false;
      if (tagDeliversFilter.value === 'yes' && !ot.delivers_result) return false;
      if (tagDeliversFilter.value === 'no' && ot.delivers_result) return false;
      if (q && !`${getObjectiveLabel(ot.strategic_objective_id)} ${getStrategicThemeName(ot.strategic_theme_id)}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortKey.value === 'theme') return getStrategicThemeName(a.strategic_theme_id).localeCompare(getStrategicThemeName(b.strategic_theme_id)) * dir;
      if (sortKey.value === 'is_primary') return (Number(b.is_primary) - Number(a.is_primary)) * dir;
      if (sortKey.value === 'delivers_result') return (Number(b.delivers_result) - Number(a.delivers_result)) * dir;
      return getObjectiveLabel(a.strategic_objective_id).localeCompare(getObjectiveLabel(b.strategic_objective_id)) * dir;
    });
});

const filteredConsolidations = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return planConsolidations.value
    .filter((c) => {
      if (q && !`${getObjectiveLabel(c.theme_objective_id)} ${getObjectiveLabel(c.corporate_objective_id)} ${c.note}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortKey.value === 'corp_obj') return getObjectiveLabel(a.corporate_objective_id).localeCompare(getObjectiveLabel(b.corporate_objective_id)) * dir;
      return getObjectiveLabel(a.theme_objective_id).localeCompare(getObjectiveLabel(b.theme_objective_id)) * dir;
    });
});

const filteredObjAssessments = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return planObjectiveAssessments.value
    .filter((oa) => {
      if (q && !`${getObjectiveLabel(oa.strategic_objective_id)} ${getAssessmentTitle(oa.strategic_plan_assessment_id)} ${oa.note}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortKey.value === 'contribution') return (a.contribution || '').localeCompare(b.contribution || '') * dir;
      return getObjectiveLabel(a.strategic_objective_id).localeCompare(getObjectiveLabel(b.strategic_objective_id)) * dir;
    });
});

const activeTotalEntries = computed(() => {
  if (activeTab.value === 'objectives') return filteredObjectives.value.length;
  if (activeTab.value === 'links') return filteredLinks.value.length;
  if (activeTab.value === 'themes') return filteredThemeTags.value.length;
  if (activeTab.value === 'consolidation') return filteredConsolidations.value.length;
  return filteredObjAssessments.value.length;
});

function slicePage<T>(rows: T[]): T[] {
  return rows.slice((currentPage.value - 1) * perPage.value, currentPage.value * perPage.value);
}

const pagedObjectives = computed(() => slicePage(filteredObjectives.value));
const pagedLinks = computed(() => slicePage(filteredLinks.value));
const pagedThemeTags = computed(() => slicePage(filteredThemeTags.value));
const pagedConsolidations = computed(() => slicePage(filteredConsolidations.value));
const pagedObjAssessments = computed(() => slicePage(filteredObjAssessments.value));

// Selection for Objectives tab
const isAllObjSelected = computed(
  () => pagedObjectives.value.length > 0 && pagedObjectives.value.every((r) => selectedObjIds.value.includes(r.id))
);
const isObjPartial = computed(
  () => pagedObjectives.value.some((r) => selectedObjIds.value.includes(r.id)) && !isAllObjSelected.value
);

function toggleAllObj(checked: boolean) {
  const pageIds = new Set(pagedObjectives.value.map((r) => r.id));
  if (checked) {
    selectedObjIds.value = Array.from(new Set([...selectedObjIds.value, ...pageIds]));
  } else {
    selectedObjIds.value = selectedObjIds.value.filter((id) => !pageIds.has(id));
  }
}

function toggleObjRow(id: number, checked: boolean) {
  if (checked && !selectedObjIds.value.includes(id)) selectedObjIds.value.push(id);
  else if (!checked) selectedObjIds.value = selectedObjIds.value.filter((x) => x !== id);
}

function handleSort(key: string) {
  if (sortKey.value === key) sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  else {
    sortKey.value = key;
    sortOrder.value = 'asc';
  }
}

function handleToggleColumn(key: string) {
  const col = activeColumns.value.find((c) => c.key === key);
  if (col && col.hideable !== false) col.visible = !col.visible;
}

function resetFilters() {
  searchQuery.value = '';
  objPerspFilter.value = '';
  objScopeFilter.value = '';
  objKindFilter.value = '';
  objCategoryFilter.value = '';
  objStateFilter.value = '';
  linkStrengthFilter.value = '';
  linkValidationFilter.value = '';
  tagThemeFilter.value = '';
  tagPrimaryFilter.value = '';
  tagDeliversFilter.value = '';
}

// ─── Inspection Drawer (Objectives) ──────────────────────────────────────────
const drawerObj = ref<StrategicObjectiveRecord | null>(null);
const isDrawerOpen = computed({
  get: () => drawerObj.value !== null,
  set: (v: boolean) => { if (!v) drawerObj.value = null; }
});
const drawerIncomingLinks = computed(() =>
  drawerObj.value ? planLinks.value.filter((l) => l.effect_objective_id === drawerObj.value!.id) : []
);
const drawerOutgoingLinks = computed(() =>
  drawerObj.value ? planLinks.value.filter((l) => l.cause_objective_id === drawerObj.value!.id) : []
);
const drawerThemes = computed(() =>
  drawerObj.value ? planObjectiveThemes.value.filter((t) => t.strategic_objective_id === drawerObj.value!.id) : []
);
const drawerConsolidations = computed(() =>
  drawerObj.value
    ? planConsolidations.value.filter(
        (c) => c.theme_objective_id === drawerObj.value!.id || c.corporate_objective_id === drawerObj.value!.id
      )
    : []
);
const drawerAssessments = computed(() =>
  drawerObj.value
    ? planObjectiveAssessments.value.filter((oa) => oa.strategic_objective_id === drawerObj.value!.id)
    : []
);

// ─── QuickCreateModal state (one reusable modal per action) ─────────────────
const showObjModal = ref(false);
const editingObjId = ref<number | null>(null);
const objModalError = ref('');
const objForm = reactive({
  name: '',
  strategic_plan_perspective_id: '',
  scope: 'corporate' as ObjectiveScope,
  objective_kind: 'outcome' as ObjectiveKind,
  result_level: '' as ResultLevel | '',
  category: '' as ObjectiveCategory | '',
  weight_percent: '',
  cascade_type: 'shared' as ObjectiveCascadeType,
  rollup_method: 'weighted_average' as RollupMethod,
  owner_employee_id: '',
  objective_level_id: '',
  introduced_at_scorecard_level_id: '',
  statement: '',
  expected_result: '',
  order: '1'
});

function openCreateObjective(presetPerspId?: number) {
  editingObjId.value = null;
  objModalError.value = '';
  Object.assign(objForm, {
    name: '',
    strategic_plan_perspective_id: presetPerspId ? String(presetPerspId) : '',
    scope: 'corporate',
    objective_kind: 'outcome',
    result_level: '',
    category: '',
    weight_percent: '',
    cascade_type: 'shared',
    rollup_method: 'weighted_average',
    owner_employee_id: '',
    objective_level_id: '',
    introduced_at_scorecard_level_id: '',
    statement: '',
    expected_result: '',
    order: String(planObjectives.value.length + 1)
  });
  showObjModal.value = true;
}

function openEditObjective(row: StrategicObjectiveRecord) {
  editingObjId.value = row.id;
  objModalError.value = '';
  Object.assign(objForm, {
    name: row.name,
    strategic_plan_perspective_id: row.strategic_plan_perspective_id ? String(row.strategic_plan_perspective_id) : '',
    scope: row.scope || 'corporate',
    objective_kind: row.objective_kind || 'outcome',
    result_level: row.result_level || '',
    category: row.category || '',
    weight_percent: row.weight_percent !== null ? String(row.weight_percent) : '',
    cascade_type: row.cascade_type || 'shared',
    rollup_method: row.rollup_method || 'weighted_average',
    owner_employee_id: row.owner_employee_id ? String(row.owner_employee_id) : '',
    objective_level_id: row.objective_level_id ? String(row.objective_level_id) : '',
    introduced_at_scorecard_level_id: row.introduced_at_scorecard_level_id ? String(row.introduced_at_scorecard_level_id) : '',
    statement: row.statement || '',
    expected_result: row.expected_result || '',
    order: String(row.order)
  });
  showObjModal.value = true;
}

function saveObjective() {
  objModalError.value = '';
  if (!objForm.name.trim()) {
    objModalError.value = 'Objective name is required.';
    return;
  }
  if (activeFramework.value?.uses_perspectives && !objForm.strategic_plan_perspective_id) {
    objModalError.value = 'Perspective is required for this framework.';
    return;
  }
  const wt = objForm.weight_percent !== '' ? Number(objForm.weight_percent) : null;
  if (wt !== null && (wt < 0 || wt > 100)) {
    objModalError.value = 'Weight percent must be between 0 and 100.';
    return;
  }

  const perspId = objForm.strategic_plan_perspective_id ? Number(objForm.strategic_plan_perspective_id) : null;
  const existing = editingObjId.value ? strategicObjectivesStore.value.find((o) => o.id === editingObjId.value) : null;
  const autoCode =
    existing?.code ||
    `${objForm.scope === 'theme' ? 'TH' : 'OBJ'}-${planObjectives.value.length + 1}`;

  const payload: StrategicObjectiveRecord = {
    id: existing ? existing.id : nextNumericId(strategicObjectivesStore.value),
    strategic_plan_id: planIdNum.value,
    strategic_plan_perspective_id: perspId,
    parent_id: existing?.parent_id ?? null,
    objective_level_id: objForm.objective_level_id ? Number(objForm.objective_level_id) : null,
    scope: objForm.scope,
    introduced_at_scorecard_level_id: objForm.introduced_at_scorecard_level_id ? Number(objForm.introduced_at_scorecard_level_id) : null,
    code: autoCode,
    name: objForm.name.trim(),
    statement: objForm.statement.trim(),
    expected_result: objForm.expected_result.trim(),
    objective_kind: objForm.objective_kind,
    result_level: (objForm.result_level || null) as ResultLevel | null,
    category: (objForm.category || null) as ObjectiveCategory | null,
    weight_percent: wt,
    absolute_weight_percent: wt,
    cascade_type: objForm.cascade_type,
    rollup_method: objForm.rollup_method,
    owner_employee_id: objForm.owner_employee_id ? Number(objForm.owner_employee_id) : null,
    assumptions_risks: existing?.assumptions_risks ?? '',
    order: Number(objForm.order || planObjectives.value.length + 1),
    state: existing?.state ?? 'active'
  };

  if (existing) {
    const idx = strategicObjectivesStore.value.findIndex((o) => o.id === existing.id);
    if (idx !== -1) strategicObjectivesStore.value[idx] = payload;
    if (drawerObj.value?.id === existing.id) drawerObj.value = payload;
    toast.success(`Updated "${payload.name}".`);
  } else {
    strategicObjectivesStore.value.push(payload);
    toast.success(`Created "${payload.name}".`);
  }
  showObjModal.value = false;
}

// Link modal
const showLinkModal = ref(false);
const editingLinkId = ref<number | null>(null);
const linkModalError = ref('');
const linkForm = reactive({
  cause_objective_id: '',
  effect_objective_id: '',
  strength: '' as ObjectiveLinkStrength | '',
  lag_months: '',
  hypothesis: '',
  validation: 'untested' as LinkValidation,
  validation_note: ''
});

function openCreateLink(presetCauseId?: number) {
  editingLinkId.value = null;
  linkModalError.value = '';
  Object.assign(linkForm, {
    cause_objective_id: presetCauseId ? String(presetCauseId) : '',
    effect_objective_id: '',
    strength: '',
    lag_months: '',
    hypothesis: '',
    validation: 'untested',
    validation_note: ''
  });
  showLinkModal.value = true;
}

function openEditLink(row: StrategicObjectiveLinkRecord) {
  editingLinkId.value = row.id;
  linkModalError.value = '';
  Object.assign(linkForm, {
    cause_objective_id: String(row.cause_objective_id),
    effect_objective_id: String(row.effect_objective_id),
    strength: row.strength || '',
    lag_months: row.lag_months !== null ? String(row.lag_months) : '',
    hypothesis: row.hypothesis || '',
    validation: row.validation || 'untested',
    validation_note: row.validation_note || ''
  });
  showLinkModal.value = true;
}

function createsCycle(causeId: number, effectId: number, ignoreId: number | null): boolean {
  // Adding edge cause -> effect creates a cycle iff cause is reachable from effect
  const adj = new Map<number, number[]>();
  planLinks.value
    .filter((l) => l.id !== ignoreId)
    .forEach((l) => {
      const arr = adj.get(l.cause_objective_id) || [];
      arr.push(l.effect_objective_id);
      adj.set(l.cause_objective_id, arr);
    });
  const visited = new Set<number>();
  const stack = [effectId];
  while (stack.length) {
    const node = stack.pop()!;
    if (node === causeId) return true;
    if (visited.has(node)) continue;
    visited.add(node);
    for (const next of adj.get(node) || []) stack.push(next);
  }
  return false;
}

function saveLink() {
  linkModalError.value = '';
  const causeId = Number(linkForm.cause_objective_id);
  const effectId = Number(linkForm.effect_objective_id);
  if (!causeId || !effectId) {
    linkModalError.value = 'Both cause and effect objectives are required.';
    return;
  }
  if (causeId === effectId) {
    linkModalError.value = 'An objective cannot link to itself.';
    return;
  }
  const dup = planLinks.value.some(
    (l) => l.id !== editingLinkId.value && l.cause_objective_id === causeId && l.effect_objective_id === effectId
  );
  if (dup) {
    linkModalError.value = 'This cause-effect link already exists.';
    return;
  }
  const causeObj = strategicObjectivesStore.value.find((o) => o.id === causeId);
  const effectObj = strategicObjectivesStore.value.find((o) => o.id === effectId);
  if (
    causeObj &&
    effectObj &&
    getPerspectiveOrder(effectObj.strategic_plan_perspective_id) >
      getPerspectiveOrder(causeObj.strategic_plan_perspective_id)
  ) {
    linkModalError.value = 'Arrows cannot point downward in the perspective hierarchy.';
    return;
  }
  if (createsCycle(causeId, effectId, editingLinkId.value)) {
    linkModalError.value = 'This link would create a circular dependency on the strategy map.';
    return;
  }

  const payload: StrategicObjectiveLinkRecord = {
    id: editingLinkId.value ?? nextNumericId(objectiveLinksStore.value),
    strategic_plan_id: planIdNum.value,
    cause_objective_id: causeId,
    effect_objective_id: effectId,
    strength: linkForm.strength || null,
    lag_months: linkForm.lag_months !== '' ? Number(linkForm.lag_months) : null,
    hypothesis: linkForm.hypothesis.trim(),
    validation: linkForm.validation,
    validation_note: linkForm.validation_note.trim(),
    state: 'active'
  };

  if (editingLinkId.value) {
    const idx = objectiveLinksStore.value.findIndex((l) => l.id === editingLinkId.value);
    if (idx !== -1) objectiveLinksStore.value[idx] = payload;
    toast.success('Updated causal link.');
  } else {
    objectiveLinksStore.value.push(payload);
    toast.success('Added causal link.');
  }
  showLinkModal.value = false;
}

// Theme tag modal
const showTagModal = ref(false);
const tagModalError = ref('');
const tagForm = reactive({
  strategic_objective_id: '',
  strategic_theme_id: '',
  is_primary: true,
  delivers_result: false
});

function openCreateTag(presetObjId?: number) {
  tagModalError.value = '';
  Object.assign(tagForm, {
    strategic_objective_id: presetObjId ? String(presetObjId) : '',
    strategic_theme_id: '',
    is_primary: presetObjId ? !objectiveThemesStore.value.some((t) => t.strategic_objective_id === presetObjId && t.is_primary) : true,
    delivers_result: false
  });
  showTagModal.value = true;
}

function saveTag() {
  tagModalError.value = '';
  const objId = Number(tagForm.strategic_objective_id);
  const themeId = Number(tagForm.strategic_theme_id);
  if (!objId || !themeId) {
    tagModalError.value = 'Objective and theme are required.';
    return;
  }
  if (objectiveThemesStore.value.some((t) => t.strategic_objective_id === objId && t.strategic_theme_id === themeId)) {
    tagModalError.value = 'This objective is already tagged with that theme.';
    return;
  }
  if (tagForm.is_primary) {
    objectiveThemesStore.value
      .filter((t) => t.strategic_objective_id === objId)
      .forEach((t) => { t.is_primary = false; });
  }
  objectiveThemesStore.value.push({
    id: nextNumericId(objectiveThemesStore.value),
    strategic_objective_id: objId,
    strategic_theme_id: themeId,
    is_primary: tagForm.is_primary,
    delivers_result: tagForm.delivers_result,
    state: 'active'
  });
  toast.success('Tagged objective with theme.');
  showTagModal.value = false;
}

// Consolidation modal
const showConsolModal = ref(false);
const consolModalError = ref('');
const consolForm = reactive({
  theme_objective_id: '',
  corporate_objective_id: '',
  note: ''
});

function openCreateConsolidation() {
  consolModalError.value = '';
  Object.assign(consolForm, { theme_objective_id: '', corporate_objective_id: '', note: '' });
  showConsolModal.value = true;
}

function saveConsolidation() {
  consolModalError.value = '';
  const themeObjId = Number(consolForm.theme_objective_id);
  const corpObjId = Number(consolForm.corporate_objective_id);
  if (!themeObjId || !corpObjId) {
    consolModalError.value = 'Both theme objective and corporate objective are required.';
    return;
  }
  if (planConsolidations.value.some((c) => c.theme_objective_id === themeObjId && c.corporate_objective_id === corpObjId)) {
    consolModalError.value = 'This consolidation mapping already exists.';
    return;
  }
  objectiveConsolidationsStore.value.push({
    id: nextNumericId(objectiveConsolidationsStore.value),
    strategic_plan_id: planIdNum.value,
    theme_objective_id: themeObjId,
    corporate_objective_id: corpObjId,
    note: consolForm.note.trim(),
    state: 'active'
  });
  toast.success('Saved consolidation mapping.');
  showConsolModal.value = false;
}

// Assessment link modal
const showAssessModal = ref(false);
const assessModalError = ref('');
const assessForm = reactive({
  strategic_objective_id: '',
  strategic_plan_assessment_id: '',
  contribution: '' as AssessmentImpact | '',
  note: ''
});

function openCreateAssessLink(presetObjId?: number) {
  assessModalError.value = '';
  Object.assign(assessForm, {
    strategic_objective_id: presetObjId ? String(presetObjId) : '',
    strategic_plan_assessment_id: '',
    contribution: '',
    note: ''
  });
  showAssessModal.value = true;
}

function saveAssessLink() {
  assessModalError.value = '';
  const objId = Number(assessForm.strategic_objective_id);
  const assessId = Number(assessForm.strategic_plan_assessment_id);
  if (!objId || !assessId) {
    assessModalError.value = 'Objective and assessment finding are required.';
    return;
  }
  if (objectiveAssessmentsStore.value.some((oa) => oa.strategic_objective_id === objId && oa.strategic_plan_assessment_id === assessId)) {
    assessModalError.value = 'That finding is already linked to this objective.';
    return;
  }
  objectiveAssessmentsStore.value.push({
    id: nextNumericId(objectiveAssessmentsStore.value),
    strategic_objective_id: objId,
    strategic_plan_assessment_id: assessId,
    contribution: assessForm.contribution || null,
    note: assessForm.note.trim(),
    state: 'active'
  });
  toast.success('Linked assessment finding to objective.');
  showAssessModal.value = false;
}

// Status & state transitions
function handleValidationTransition(row: StrategicObjectiveLinkRecord) {
  const current = row.validation || 'untested';
  openStatusModal({
    entityType: 'Causal Link',
    entityName: `${getObjectiveLabel(row.cause_objective_id)} -> ${getObjectiveLabel(row.effect_objective_id)}`,
    current,
    currentLabel: humanizeCode(current),
    currentColor: getLinkValidationColor(current),
    options: linkValidationOptions.map((o) => ({
      value: o.value,
      label: o.label,
      color: getLinkValidationColor(o.value),
      requiresReason: o.value === 'refuted',
      reasonLabel: 'Evidence Note'
    })),
    onApply: (next, reason) => {
      row.validation = next as LinkValidation;
      if (reason) row.validation_note = reason;
      toast.success(`Updated link validation to ${humanizeCode(next)}.`);
    }
  });
}

function handleObjStateTransition(row: StrategicObjectiveRecord) {
  openStateModal({
    entityType: 'Objective',
    entityName: row.name,
    current: row.state,
    onApply: (next) => {
      row.state = next;
      toast.success(`"${row.name}" is now ${next === 'active' ? 'Active' : 'Inactive'}.`);
    }
  });
}

async function toggleObjState(row: StrategicObjectiveRecord) {
  if (row.state === 'active') {
    const ok = await confirmDeactivate({ entityType: 'Objective', entityName: row.name });
    if (!ok) return;
    row.state = 'inactive';
  } else {
    const ok = await confirmActivate({ entityType: 'Objective', entityName: row.name });
    if (!ok) return;
    row.state = 'active';
  }
  toast.success(`"${row.name}" is now ${row.state === 'active' ? 'Active' : 'Inactive'}.`);
}

async function deleteObjective(row: StrategicObjectiveRecord) {
  const ok = await confirmDelete({ entityType: 'Objective', entityName: row.name, count: 1 });
  if (!ok) return;
  strategicObjectivesStore.value = strategicObjectivesStore.value.filter((o) => o.id !== row.id);
  objectiveLinksStore.value = objectiveLinksStore.value.filter(
    (l) => l.cause_objective_id !== row.id && l.effect_objective_id !== row.id
  );
  objectiveThemesStore.value = objectiveThemesStore.value.filter((t) => t.strategic_objective_id !== row.id);
  objectiveConsolidationsStore.value = objectiveConsolidationsStore.value.filter(
    (c) => c.theme_objective_id !== row.id && c.corporate_objective_id !== row.id
  );
  objectiveAssessmentsStore.value = objectiveAssessmentsStore.value.filter((oa) => oa.strategic_objective_id !== row.id);
  selectedObjIds.value = selectedObjIds.value.filter((id) => id !== row.id);
  if (drawerObj.value?.id === row.id) drawerObj.value = null;
  toast.success(`Deleted "${row.name}".`);
}

async function bulkDeleteObjectives() {
  const ok = await confirmDelete({ entityType: 'Objective', entityName: 'selected objectives', count: selectedObjIds.value.length });
  if (!ok) return;
  const ids = new Set(selectedObjIds.value);
  strategicObjectivesStore.value = strategicObjectivesStore.value.filter((o) => !ids.has(o.id));
  objectiveLinksStore.value = objectiveLinksStore.value.filter(
    (l) => !ids.has(l.cause_objective_id) && !ids.has(l.effect_objective_id)
  );
  selectedObjIds.value = [];
  toast.success('Deleted selected objective(s).');
}

async function deleteLink(row: StrategicObjectiveLinkRecord) {
  const ok = await confirmDelete({ entityType: 'Causal Link', entityName: 'this link', count: 1 });
  if (!ok) return;
  objectiveLinksStore.value = objectiveLinksStore.value.filter((l) => l.id !== row.id);
  toast.success('Deleted causal link.');
}

async function deleteTag(row: StrategicObjectiveThemeRecord) {
  const ok = await confirmDelete({ entityType: 'Theme Tag', entityName: getStrategicThemeName(row.strategic_theme_id), count: 1 });
  if (!ok) return;
  objectiveThemesStore.value = objectiveThemesStore.value.filter((t) => t.id !== row.id);
  toast.success('Removed theme tag.');
}

async function deleteConsolidation(row: StrategicObjectiveConsolidationRecord) {
  const ok = await confirmDelete({ entityType: 'Consolidation', entityName: 'this mapping', count: 1 });
  if (!ok) return;
  objectiveConsolidationsStore.value = objectiveConsolidationsStore.value.filter((c) => c.id !== row.id);
  toast.success('Removed consolidation mapping.');
}

async function deleteAssessLink(row: StrategicObjectiveAssessmentRecord) {
  const ok = await confirmDelete({ entityType: 'Assessment Link', entityName: getAssessmentTitle(row.strategic_plan_assessment_id), count: 1 });
  if (!ok) return;
  objectiveAssessmentsStore.value = objectiveAssessmentsStore.value.filter((oa) => oa.id !== row.id);
  toast.success('Removed assessment link.');
}

function getObjectiveActions(row: StrategicObjectiveRecord): DropdownMenuItem[] {
  return [
    { key: 'view', label: 'View', icon: Eye, onClick: () => { drawerObj.value = row; } },
    { key: 'edit', label: 'Edit', icon: Edit2, onClick: () => openEditObjective(row) },
    { key: 'link', label: 'Create Cause Link', icon: GitBranch, onClick: () => openCreateLink(row.id) },
    { key: 'tag', label: 'Tag Theme', icon: Tag, onClick: () => openCreateTag(row.id) },
    { key: 'div-s', divider: true },
    {
      key: 'state',
      label: row.state === 'active' ? 'Deactivate' : 'Activate',
      icon: row.state === 'active' ? X : Check,
      onClick: () => toggleObjState(row)
    },
    { key: 'div-d', divider: true },
    { key: 'delete', label: 'Delete', icon: Trash2, destructive: true, onClick: () => deleteObjective(row) }
  ];
}

function getLinkActions(row: StrategicObjectiveLinkRecord): DropdownMenuItem[] {
  return [
    { key: 'edit', label: 'Edit', icon: Edit2, onClick: () => openEditLink(row) },
    { key: 'val', label: 'Update Validation', icon: Check, onClick: () => handleValidationTransition(row) },
    { key: 'div-d', divider: true },
    { key: 'delete', label: 'Delete', icon: Trash2, destructive: true, onClick: () => deleteLink(row) }
  ];
}

function getSimpleDeleteActions(onDelete: () => void): DropdownMenuItem[] {
  return [{ key: 'delete', label: 'Delete', icon: Trash2, destructive: true, onClick: onDelete }];
}

function handlePrimaryCreate() {
  if (activeTab.value === 'links') openCreateLink();
  else if (activeTab.value === 'themes') openCreateTag();
  else if (activeTab.value === 'consolidation') openCreateConsolidation();
  else if (activeTab.value === 'assessments') openCreateAssessLink();
  else openCreateObjective();
}

const primaryActionLabel = computed(() => {
  if (activeTab.value === 'links') return 'Create Link';
  if (activeTab.value === 'themes') return 'Tag Theme';
  if (activeTab.value === 'consolidation') return 'Map Consolidation';
  if (activeTab.value === 'assessments') return 'Link Finding';
  return 'Create Objective';
});

const tableTitle = computed(() => {
  if (activeTab.value === 'objectives') return 'Strategic Objectives';
  if (activeTab.value === 'links') return 'Causal Links';
  if (activeTab.value === 'themes') return 'Objective Theme Tags';
  if (activeTab.value === 'consolidation') return 'Theme Consolidation';
  return 'Assessment Traceability';
});

const tableSubtitle = computed(() => {
  if (activeTab.value === 'objectives') return 'Objectives grouped by perspective, scope, weight, and cascade role.';
  if (activeTab.value === 'links') return 'If-then causal hypotheses pointing upward through the strategy map.';
  if (activeTab.value === 'themes') return 'Primary and secondary themes tagged to each objective.';
  if (activeTab.value === 'consolidation') return 'Theme-map objectives merged into corporate objectives before approval.';
  return 'Links verifying which strategic objectives answer each SWOT / PESTLE finding.';
});
</script>

<template>
  <div class="d1-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <section class="d1-card">
      <div class="d1-metrics-grid">
        <MetricCard label="Objectives" :value="planObjectives.length" subtext="In selected plan" :icon="Target" iconTone="brand" :trailing-icon="true" :show-menu="false" />
        <MetricCard label="Causal Links" :value="planLinks.length" subtext="Cause-to-effect arrows" :icon="GitBranch" iconTone="indigo" :trailing-icon="true" :show-menu="false" />
        <MetricCard
          label="Corporate Weight"
          :value="activeFramework?.uses_weights ? `${corporateWeightSum}%` : 'Unweighted'"
          subtext="Active corporate total"
          :icon="Scale"
          iconTone="success"
          :trailing-icon="true"
          :show-menu="false"
        />
        <MetricCard
          label="Assessment Gaps"
          :value="unaddressedAssessments.length"
          subtext="Unlinked findings"
          :icon="AlertTriangle"
          :iconTone="unaddressedAssessments.length > 0 ? 'warning' : 'success'"
          :trailing-icon="true"
          :show-menu="false"
        />
      </div>

      <div class="d1-tabs-row" style="justify-content: space-between; gap: 16px; flex-wrap: wrap">
        <BaseTabs v-model="activeTab" :tabs="tabs" type="rounded" size="sm" :showCount="true" />
        <div style="min-width: 280px">
          <FormSelect v-model="selectedPlanId" placeholder="Select Plan" :options="planOptions" />
        </div>
      </div>
    </section>

    <!-- Warning alerts placed strictly ON TOP of tables / cards -->
    <BaseAlert
      v-if="(activeTab === 'map' || activeTab === 'consolidation') && unconsolidatedThemeObjectives.length > 0"
      type="subtle"
      status="warning"
      title="Theme objectives pending consolidation"
      :description="`${unconsolidatedThemeObjectives.length} theme-scoped objective(s) must be consolidated into a corporate objective before plan approval.`"
    >
      <template #title-badge>
        <BaseBadge color="warning" size="sm">{{ unconsolidatedThemeObjectives.length }} Open</BaseBadge>
      </template>
    </BaseAlert>

    <BaseAlert
      v-if="(activeTab === 'map' || activeTab === 'assessments') && unaddressedAssessments.length > 0"
      type="subtle"
      status="warning"
      title="Unaddressed assessment findings"
      :description="`${unaddressedAssessments.length} finding(s) in this plan have no objective answering them yet.`"
    >
      <template #title-badge>
        <BaseBadge color="warning" size="sm">{{ unaddressedAssessments.length }} Gap(s)</BaseBadge>
      </template>
    </BaseAlert>

    <BaseAlert
      v-if="(activeTab === 'map' || activeTab === 'links') && deadEndObjectives.length > 0"
      type="subtle"
      status="info"
      title="Objectives without a path to a strategic result"
      :description="`${deadEndObjectives.length} corporate objective(s) do not yet lead to an objective marked as delivering a theme result.`"
    >
      <template #title-badge>
        <BaseBadge color="blue" size="sm">{{ deadEndObjectives.length }} Check</BaseBadge>
      </template>
    </BaseAlert>

    <!-- TAB 1: MAP LANES -->
    <section v-if="activeTab === 'map'" class="d1-card">
      <div class="d1-section-header">
        <div>
          <h2 class="d1-section-title">Perspective Swimlanes</h2>
          <p class="d1-section-desc">Cause-and-effect map ordered top-down from goal perspectives to capability enablers.</p>
        </div>
        <div class="d1-top-actions">
          <AppButton variant="secondary-gray" size="md" @click="openCreateLink()">
            <template #icon-left><GitBranch :size="15" /></template>
            Create Link
          </AppButton>
          <AppButton variant="primary" size="md" @click="openCreateObjective()">
            <template #icon-left><Plus :size="15" /></template>
            Create Objective
          </AppButton>
        </div>
      </div>

      <div class="d1-map-lanes">
        <div v-for="lane in mapLanes" :key="lane.id" class="d1-map-lane">
          <div class="d1-map-lane-head">
            <div class="d1-hero-meta">
              <span class="d1-section-title">{{ lane.name }}</span>
              <BaseBadge v-if="lane.weight !== null" color="indigo" size="sm">{{ lane.weight }}%</BaseBadge>
              <BaseBadge color="blue" size="sm">{{ lane.objectives.length }} objective(s)</BaseBadge>
            </div>
            <button
              v-if="lane.id > 0"
              type="button"
              class="d1-inline-link"
              @click="openCreateObjective(lane.id)"
            >
              + Create Objective in {{ lane.name }}
            </button>
          </div>

          <div v-if="!lane.objectives.length" class="d1-cell-sub">No objectives placed in this perspective yet.</div>
          <div v-else class="d1-map-nodes">
            <div
              v-for="obj in lane.objectives"
              :key="obj.id"
              class="d1-map-node"
              @click="drawerObj = obj"
            >
              <div class="d1-map-node-meta">
                <span class="d1-tabular">{{ obj.code }}</span>
                <BaseBadge :color="obj.scope === 'theme' ? 'purple' : 'primary'" size="sm">
                  {{ obj.scope === 'theme' ? 'Theme' : 'Corporate' }}
                </BaseBadge>
              </div>
              <div class="d1-map-node-title">{{ obj.name }}</div>
              <div class="d1-map-node-meta">
                <span>{{ getPrimaryThemeName(obj.id) }}</span>
                <span class="d1-tabular">{{ obj.weight_percent !== null ? `${obj.weight_percent}%` : '—' }}</span>
              </div>
              <div class="d1-map-node-meta">
                <span>{{ countIncoming(obj.id) }} in · {{ countOutgoing(obj.id) }} out</span>
                <span>{{ countLinkedAssessments(obj.id) }} finding(s)</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- TABS 2–6: TABULAR WORKSPACES -->
    <AppDataTable
      v-else
      :title="tableTitle"
      :subtitle="tableSubtitle"
      searchPlaceholder="Search..."
      :searchQuery="searchQuery"
      @update:searchQuery="searchQuery = $event"
      :showFilter="activeTab === 'objectives' || activeTab === 'links' || activeTab === 'themes'"
      :filterCount="activeFilterCount"
      :showSort="true"
      :sortOptions="activeSortOptions"
      :currentSort="sortKey"
      :sortOrder="sortOrder"
      @update:currentSort="sortKey = $event"
      @update:sortOrder="sortOrder = $event"
      :columns="activeColumns"
      @toggleColumn="handleToggleColumn"
      @resetFilter="resetFilters"
      :totalEntries="activeTotalEntries"
      :currentPage="currentPage"
      :perPage="perPage"
      @update:currentPage="currentPage = $event"
      @update:perPage="perPage = $event"
    >
      <template #actions>
        <AppButton variant="primary" size="md" @click="handlePrimaryCreate">
          <template #icon-left><Plus :size="15" /></template>
          {{ primaryActionLabel }}
        </AppButton>
      </template>

      <template #filter-panel>
        <div v-if="activeTab === 'objectives'" class="d1-filter-grid">
          <FormSelect v-model="objPerspFilter" label="Perspective" placeholder="Select Perspective" :options="planPerspectiveOptions" :teleport="true" clearable />
          <FormSelect v-model="objScopeFilter" label="Scope" placeholder="Select Scope" :options="objectiveScopeOptions" :teleport="true" clearable />
          <FormSelect v-model="objKindFilter" label="Kind" placeholder="Select Kind" :options="objectiveKindOptions" :teleport="true" clearable />
          <FormSelect v-model="objCategoryFilter" label="Category" placeholder="Select Category" :options="objectiveCategoryOptions" :teleport="true" clearable />
          <FormSelect v-model="objStateFilter" label="State" placeholder="Select State" :options="stateFilterOptions" :teleport="true" clearable />
        </div>
        <div v-else-if="activeTab === 'links'" class="d1-filter-grid">
          <FormSelect v-model="linkStrengthFilter" label="Strength" placeholder="Select Strength" :options="objectiveLinkStrengthOptions" :teleport="true" clearable />
          <FormSelect v-model="linkValidationFilter" label="Validation" placeholder="Select Status" :options="linkValidationOptions" :teleport="true" clearable />
        </div>
        <div v-else-if="activeTab === 'themes'" class="d1-filter-grid">
          <FormSelect v-model="tagThemeFilter" label="Theme" placeholder="Select Theme" :options="planThemeOptions" :teleport="true" clearable />
          <FormSelect v-model="tagPrimaryFilter" label="Primary" placeholder="Select Option" :options="boolFilterOptions" :teleport="true" clearable />
          <FormSelect v-model="tagDeliversFilter" label="Delivers Result" placeholder="Select Option" :options="boolFilterOptions" :teleport="true" clearable />
        </div>
      </template>

      <!-- OBJECTIVES TABLE -->
      <div v-if="activeTab === 'objectives'" class="d1-table-wrap">
        <table class="d1-table">
          <thead>
            <tr>
              <th class="th-checkbox">
                <FormCheckbox :modelValue="isAllObjSelected" :indeterminate="isObjPartial" size="sm" @update:modelValue="(v) => toggleAllObj(Boolean(v))" />
              </th>
              <th class="th-row-num">#</th>
              <th class="d1-th-lead d1-th-sortable" @click="handleSort('name')">
                <div class="d1-lead-wrap">
                  <span class="d1-th-inner">
                    Objective Name
                    <ArrowUp v-if="sortKey === 'name' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                    <ArrowDown v-else-if="sortKey === 'name' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                  </span>
                </div>
              </th>
              <th v-if="isColVisible('perspective')" class="d1-th-sortable" @click="handleSort('perspective')">
                <span class="d1-th-inner">
                  Perspective
                  <ArrowUp v-if="sortKey === 'perspective' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'perspective' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('theme')">Primary Theme</th>
              <th v-if="isColVisible('scope')" class="d1-th-sortable" @click="handleSort('scope')">
                <span class="d1-th-inner">
                  Scope
                  <ArrowUp v-if="sortKey === 'scope' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'scope' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('kind')" class="d1-th-sortable" @click="handleSort('kind')">
                <span class="d1-th-inner">
                  Kind
                  <ArrowUp v-if="sortKey === 'kind' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'kind' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('weight')" class="d1-th-sortable" @click="handleSort('weight')">
                <span class="d1-th-inner">
                  Weight
                  <ArrowUp v-if="sortKey === 'weight' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'weight' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('owner')">Owner</th>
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
            <tr v-if="!pagedObjectives.length"><td :colspan="visibleColCount + 2" class="d1-empty-row">No objectives match the current filters.</td></tr>
            <tr v-for="(row, rowIndex) in pagedObjectives" :key="row.id" class="d1-row-clickable" @click="drawerObj = row">
              <td class="td-checkbox" @click.stop>
                <FormCheckbox :modelValue="selectedObjIds.includes(row.id)" size="sm" @update:modelValue="(v) => toggleObjRow(row.id, Boolean(v))" />
              </td>
              <td class="td-row-num tabular-nums">{{ (currentPage - 1) * perPage + rowIndex + 1 }}</td>
              <td class="d1-td-lead" @click.stop>
                <div class="d1-lead-wrap">
                  <div class="d1-cell-stack">
                    <span class="d1-cell-primary d1-cell-primary--link" @click="drawerObj = row">{{ row.name }}</span>
                    <span class="d1-cell-sub">{{ row.code }} · {{ row.cascade_type ? humanizeCode(row.cascade_type) : 'Unset' }}</span>
                  </div>
                </div>
              </td>
              <td v-if="isColVisible('perspective')">{{ getPlanPerspectiveName(row.strategic_plan_perspective_id) }}</td>
              <td v-if="isColVisible('theme')">{{ getPrimaryThemeName(row.id) }}</td>
              <td v-if="isColVisible('scope')">
                <BaseBadge :color="row.scope === 'theme' ? 'purple' : 'primary'" size="sm">{{ row.scope === 'theme' ? 'Theme Map' : 'Corporate' }}</BaseBadge>
              </td>
              <td v-if="isColVisible('kind')">{{ humanizeCode(row.objective_kind) }}</td>
              <td v-if="isColVisible('weight')" class="d1-tabular">{{ row.weight_percent !== null ? `${row.weight_percent}%` : '—' }}</td>
              <td v-if="isColVisible('owner')">{{ getD1EmployeeName(row.owner_employee_id) }}</td>
              <td v-if="isColVisible('state')" @click.stop>
                <BaseBadge clickable :color="row.state === 'active' ? 'success' : 'gray'" size="sm" @click="handleObjStateTransition(row)">
                  {{ row.state === 'active' ? 'Active' : 'Inactive' }}
                </BaseBadge>
              </td>
              <td class="d1-td-actions" @click.stop>
                <BaseDropdownMenu :items="getObjectiveActions(row)" align="right">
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

      <!-- CAUSAL LINKS TABLE -->
      <div v-else-if="activeTab === 'links'" class="d1-table-wrap">
        <table class="d1-table">
          <thead>
            <tr>
              <th class="d1-th-lead d1-th-sortable" @click="handleSort('cause')">
                <span class="d1-th-inner">
                  Cause -> Effect
                  <ArrowUp v-if="sortKey === 'cause' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'cause' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('strength')" class="d1-th-sortable" @click="handleSort('strength')">
                <span class="d1-th-inner">
                  Strength
                  <ArrowUp v-if="sortKey === 'strength' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'strength' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('lag')" class="d1-th-sortable" @click="handleSort('lag')">
                <span class="d1-th-inner">
                  Lag
                  <ArrowUp v-if="sortKey === 'lag' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'lag' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('hypothesis')">Hypothesis</th>
              <th v-if="isColVisible('validation')" class="d1-th-sortable" @click="handleSort('validation')">
                <span class="d1-th-inner">
                  Validation
                  <ArrowUp v-if="sortKey === 'validation' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'validation' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th class="d1-th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!pagedLinks.length"><td :colspan="visibleColCount" class="d1-empty-row">No causal links match the current filters.</td></tr>
            <tr v-for="row in pagedLinks" :key="row.id">
              <td class="d1-td-lead">
                <div class="d1-th-inner" style="flex-wrap: wrap">
                  <span class="d1-cell-primary">{{ getObjectiveLabel(row.cause_objective_id) }}</span>
                  <ArrowRight :size="14" class="d1-sort-icon" />
                  <span class="d1-cell-primary">{{ getObjectiveLabel(row.effect_objective_id) }}</span>
                </div>
              </td>
              <td v-if="isColVisible('strength')">
                <BaseBadge :color="getLinkStrengthColor(row.strength)" size="sm">{{ humanizeCode(row.strength) }}</BaseBadge>
              </td>
              <td v-if="isColVisible('lag')" class="d1-tabular">{{ row.lag_months !== null ? `${row.lag_months} mo` : '—' }}</td>
              <td v-if="isColVisible('hypothesis')">{{ row.hypothesis || '—' }}</td>
              <td v-if="isColVisible('validation')" @click.stop>
                <BaseBadge clickable :color="getLinkValidationColor(row.validation)" size="sm" :dot="true" @click="handleValidationTransition(row)">
                  {{ humanizeCode(row.validation || 'untested') }}
                </BaseBadge>
              </td>
              <td class="d1-td-actions" @click.stop>
                <BaseDropdownMenu :items="getLinkActions(row)" align="right">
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

      <!-- THEME TAGS TABLE -->
      <div v-else-if="activeTab === 'themes'" class="d1-table-wrap">
        <table class="d1-table">
          <thead>
            <tr>
              <th class="d1-th-lead d1-th-sortable" @click="handleSort('objective')">
                <span class="d1-th-inner">
                  Objective
                  <ArrowUp v-if="sortKey === 'objective' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'objective' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('theme')" class="d1-th-sortable" @click="handleSort('theme')">
                <span class="d1-th-inner">
                  Theme
                  <ArrowUp v-if="sortKey === 'theme' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'theme' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('is_primary')">Primary</th>
              <th v-if="isColVisible('delivers_result')">Delivers Result</th>
              <th class="d1-th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!pagedThemeTags.length"><td :colspan="visibleColCount" class="d1-empty-row">No objective-theme tags found.</td></tr>
            <tr v-for="row in pagedThemeTags" :key="row.id">
              <td class="d1-td-lead"><span class="d1-cell-primary">{{ getObjectiveLabel(row.strategic_objective_id) }}</span></td>
              <td v-if="isColVisible('theme')"><BaseBadge color="indigo" size="sm">{{ getStrategicThemeName(row.strategic_theme_id) }}</BaseBadge></td>
              <td v-if="isColVisible('is_primary')">
                <FormToggle :model-value="Boolean(row.is_primary)" size="sm" disabled :label="row.is_primary ? 'Yes' : 'No'" :aria-label="`Primary theme for ${row.id}`" />
              </td>
              <td v-if="isColVisible('delivers_result')">
                <FormToggle :model-value="Boolean(row.delivers_result)" size="sm" disabled :label="row.delivers_result ? 'Yes' : 'No'" :aria-label="`Delivers result for ${row.id}`" />
              </td>
              <td class="d1-td-actions" @click.stop>
                <BaseDropdownMenu :items="getSimpleDeleteActions(() => deleteTag(row))" align="right">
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

      <!-- CONSOLIDATION TABLE -->
      <div v-else-if="activeTab === 'consolidation'" class="d1-table-wrap">
        <table class="d1-table">
          <thead>
            <tr>
              <th class="d1-th-lead d1-th-sortable" @click="handleSort('theme_obj')">
                <span class="d1-th-inner">
                  Theme Objective
                  <ArrowUp v-if="sortKey === 'theme_obj' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'theme_obj' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('corp_obj')" class="d1-th-sortable" @click="handleSort('corp_obj')">
                <span class="d1-th-inner">
                  Corporate Objective
                  <ArrowUp v-if="sortKey === 'corp_obj' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'corp_obj' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('note')">Note</th>
              <th class="d1-th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!pagedConsolidations.length"><td :colspan="visibleColCount" class="d1-empty-row">No consolidation mappings recorded.</td></tr>
            <tr v-for="row in pagedConsolidations" :key="row.id">
              <td class="d1-td-lead"><span class="d1-cell-primary">{{ getObjectiveLabel(row.theme_objective_id) }}</span></td>
              <td v-if="isColVisible('corp_obj')">{{ getObjectiveLabel(row.corporate_objective_id) }}</td>
              <td v-if="isColVisible('note')">{{ row.note || '—' }}</td>
              <td class="d1-td-actions" @click.stop>
                <BaseDropdownMenu :items="getSimpleDeleteActions(() => deleteConsolidation(row))" align="right">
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

      <!-- ASSESSMENT TRACEABILITY TABLE -->
      <div v-else class="d1-table-wrap">
        <table class="d1-table">
          <thead>
            <tr>
              <th class="d1-th-lead d1-th-sortable" @click="handleSort('objective')">
                <span class="d1-th-inner">
                  Objective
                  <ArrowUp v-if="sortKey === 'objective' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'objective' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('finding')">Assessment Finding</th>
              <th v-if="isColVisible('contribution')" class="d1-th-sortable" @click="handleSort('contribution')">
                <span class="d1-th-inner">
                  Contribution
                  <ArrowUp v-if="sortKey === 'contribution' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'contribution' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('note')">Note</th>
              <th class="d1-th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!pagedObjAssessments.length"><td :colspan="visibleColCount" class="d1-empty-row">No assessment links recorded.</td></tr>
            <tr v-for="row in pagedObjAssessments" :key="row.id">
              <td class="d1-td-lead"><span class="d1-cell-primary">{{ getObjectiveLabel(row.strategic_objective_id) }}</span></td>
              <td v-if="isColVisible('finding')">{{ getAssessmentTitle(row.strategic_plan_assessment_id) }}</td>
              <td v-if="isColVisible('contribution')">
                <BaseBadge v-if="row.contribution" :color="row.contribution === 'high' ? 'error' : row.contribution === 'medium' ? 'warning' : 'blue'" size="sm">
                  {{ humanizeCode(row.contribution) }}
                </BaseBadge>
                <span v-else>—</span>
              </td>
              <td v-if="isColVisible('note')">{{ row.note || '—' }}</td>
              <td class="d1-td-actions" @click.stop>
                <BaseDropdownMenu :items="getSimpleDeleteActions(() => deleteAssessLink(row))" align="right">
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
      :show="activeTab === 'objectives' && selectedObjIds.length > 0"
      :selectedCount="selectedObjIds.length"
      :totalCount="filteredObjectives.length"
      :showChangeStatus="false"
      :showActivate="false"
      :showDuplicate="false"
      :showEdit="false"
      :showExport="false"
      :showMore="false"
      @selectAll="selectedObjIds = filteredObjectives.map((o) => o.id)"
      @clear="selectedObjIds = []"
      @delete="bulkDeleteObjectives"
    />

    <!-- OBJECTIVE INSPECTION DRAWER -->
    <BaseDrawer v-model:show="isDrawerOpen" position="right" width="640px" :title="drawerObj?.name || ''">
      <div v-if="drawerObj" class="d1-drawer-stack">
        <div class="d1-kv-grid">
          <div class="d1-kv-item"><span class="d1-kv-label">Code</span><span class="d1-kv-value d1-tabular">{{ drawerObj.code }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Perspective</span><span class="d1-kv-value">{{ getPlanPerspectiveName(drawerObj.strategic_plan_perspective_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Scope</span><BaseBadge :color="drawerObj.scope === 'theme' ? 'purple' : 'primary'" size="sm">{{ drawerObj.scope === 'theme' ? 'Theme Map' : 'Corporate' }}</BaseBadge></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Kind</span><span class="d1-kv-value">{{ humanizeCode(drawerObj.objective_kind) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Result Level</span><span class="d1-kv-value">{{ humanizeCode(drawerObj.result_level) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Category</span><span class="d1-kv-value">{{ humanizeCode(drawerObj.category) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Weight</span><span class="d1-kv-value d1-tabular">{{ drawerObj.weight_percent !== null ? `${drawerObj.weight_percent}%` : '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Cascade Type</span><span class="d1-kv-value">{{ humanizeCode(drawerObj.cascade_type) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Rollup Method</span><span class="d1-kv-value">{{ humanizeCode(drawerObj.rollup_method) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Owner</span><span class="d1-kv-value">{{ getD1EmployeeName(drawerObj.owner_employee_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Order</span><span class="d1-kv-value d1-tabular">{{ drawerObj.order }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">State</span><BaseBadge :color="drawerObj.state === 'active' ? 'success' : 'gray'" size="sm">{{ drawerObj.state === 'active' ? 'Active' : 'Inactive' }}</BaseBadge></div>
        </div>

        <div v-if="drawerObj.statement" class="d1-subcard">
          <span class="d1-kv-label">Statement</span>
          <p class="d1-hero-sub" style="margin: 0">{{ drawerObj.statement }}</p>
        </div>
        <div v-if="drawerObj.expected_result" class="d1-subcard">
          <span class="d1-kv-label">Expected Result</span>
          <p class="d1-hero-sub" style="margin: 0">{{ drawerObj.expected_result }}</p>
        </div>
        <div v-if="drawerObj.assumptions_risks" class="d1-subcard">
          <span class="d1-kv-label">Assumptions & Risks</span>
          <p class="d1-hero-sub" style="margin: 0">{{ drawerObj.assumptions_risks }}</p>
        </div>

        <div v-if="drawerThemes.length" class="d1-subcard">
          <span class="d1-kv-label">Theme Tags</span>
          <div class="d1-hero-meta">
            <BaseBadge v-for="t in drawerThemes" :key="t.id" :color="t.is_primary ? 'primary' : 'indigo'" size="sm">
              {{ getStrategicThemeName(t.strategic_theme_id) }}{{ t.delivers_result ? ' · Result' : '' }}
            </BaseBadge>
          </div>
        </div>

        <div v-if="drawerIncomingLinks.length || drawerOutgoingLinks.length" class="d1-subcard">
          <span class="d1-kv-label">Causal Connections</span>
          <div v-for="l in drawerIncomingLinks" :key="`in-${l.id}`" class="d1-kv-value">
            Driven by: {{ getObjectiveLabel(l.cause_objective_id) }} ({{ humanizeCode(l.strength) }}, {{ l.lag_months ?? 0 }} mo)
          </div>
          <div v-for="l in drawerOutgoingLinks" :key="`out-${l.id}`" class="d1-kv-value">
            Drives: {{ getObjectiveLabel(l.effect_objective_id) }} ({{ humanizeCode(l.strength) }}, {{ l.lag_months ?? 0 }} mo)
          </div>
        </div>

        <div v-if="drawerConsolidations.length" class="d1-subcard">
          <span class="d1-kv-label">Consolidation</span>
          <div v-for="c in drawerConsolidations" :key="c.id" class="d1-kv-value">
            {{ getObjectiveLabel(c.theme_objective_id) }} -> {{ getObjectiveLabel(c.corporate_objective_id) }}
          </div>
        </div>

        <div v-if="drawerAssessments.length" class="d1-subcard">
          <span class="d1-kv-label">Assessment Findings Answered</span>
          <div v-for="oa in drawerAssessments" :key="oa.id" class="d1-hero-meta">
            <BaseBadge
              :color="getAssessmentTypeColor(planAssessments.find((a) => a.id === oa.strategic_plan_assessment_id)?.item_type || 'policy_alignment')"
              size="sm"
            >
              {{ humanizeCode(oa.contribution || 'medium') }}
            </BaseBadge>
            <span class="d1-kv-value">{{ getAssessmentTitle(oa.strategic_plan_assessment_id) }}</span>
          </div>
        </div>
      </div>

      <template #footer>
        <div v-if="drawerObj" class="d1-drawer-footer">
          <AppButton variant="secondary-gray" size="md" @click="openCreateTag(drawerObj.id)">Tag Theme</AppButton>
          <AppButton variant="secondary-gray" size="md" @click="openCreateAssessLink(drawerObj.id)">Link Finding</AppButton>
          <AppButton variant="secondary-gray" size="md" @click="openCreateLink(drawerObj.id)">Create Link</AppButton>
          <AppButton variant="primary" size="md" @click="openEditObjective(drawerObj)">Edit</AppButton>
        </div>
      </template>
    </BaseDrawer>

    <!-- OBJECTIVE MODAL -->
    <QuickCreateModal
      v-model:show="showObjModal"
      :title="editingObjId ? 'Edit Objective' : 'Create Objective'"
      width="lg"
      :show-expand-button="false"
      @save="saveObjective"
      @cancel="showObjModal = false"
    >
      <div class="d1-modal-stack">
        <BaseAlert v-if="objModalError" type="subtle" status="error" :title="objModalError" />
        <div class="d1-modal-grid">
          <FormInput v-model="objForm.name" label="Objective Name" required class="d1-span-2" />
          <FormSelect v-model="objForm.strategic_plan_perspective_id" label="Perspective" placeholder="Select Perspective" :options="planPerspectiveOptions" :teleport="true" :required="Boolean(activeFramework?.uses_perspectives)" />
          <FormSelect v-model="objForm.scope" label="Scope" placeholder="Select Scope" :options="objectiveScopeOptions" :teleport="true" />
          <FormSelect v-model="objForm.objective_kind" label="Kind" placeholder="Select Kind" :options="objectiveKindOptions" :teleport="true" />
          <FormSelect v-model="objForm.result_level" label="Result Level" placeholder="Select Level" :options="resultLevelOptions" :teleport="true" clearable />
          <FormSelect v-model="objForm.category" label="Category" placeholder="Select Category" :options="objectiveCategoryOptions" :teleport="true" clearable />
          <FormInput v-model="objForm.weight_percent" type="number" label="Weight (%)" />
          <FormSelect v-model="objForm.cascade_type" label="Cascade Type" placeholder="Select Type" :options="objectiveCascadeTypeOptions" :teleport="true" />
          <FormSelect v-model="objForm.rollup_method" label="Rollup Method" placeholder="Select Method" :options="rollupMethodOptions" :teleport="true" />
          <FormSelect v-model="objForm.owner_employee_id" label="Owner" placeholder="Select Owner" :options="employeeOptions" :teleport="true" clearable />
          <FormSelect v-model="objForm.objective_level_id" label="Objective Level" placeholder="Select Level" :options="frameworkObjLevelOptions" :teleport="true" clearable />
          <FormSelect v-model="objForm.introduced_at_scorecard_level_id" label="Introduced At Tier" placeholder="Select Tier" :options="frameworkScorecardLevelOptions" :teleport="true" clearable />
          <FormInput v-model="objForm.order" type="number" label="Display Order" />
          <FormInput v-model="objForm.expected_result" label="Expected Result" class="d1-span-2" />
        </div>
      </div>
    </QuickCreateModal>

    <!-- CAUSAL LINK MODAL -->
    <QuickCreateModal
      v-model:show="showLinkModal"
      :title="editingLinkId ? 'Edit Causal Link' : 'Create Causal Link'"
      width="md"
      :show-expand-button="false"
      @save="saveLink"
      @cancel="showLinkModal = false"
    >
      <div class="d1-modal-stack">
        <BaseAlert v-if="linkModalError" type="subtle" status="error" :title="linkModalError" />
        <div class="d1-modal-grid">
          <FormSelect v-model="linkForm.cause_objective_id" label="Cause Objective" placeholder="Select Cause" :options="allPlanObjectiveOptions" :teleport="true" required class="d1-span-2" />
          <FormSelect v-model="linkForm.effect_objective_id" label="Effect Objective" placeholder="Select Effect" :options="allPlanObjectiveOptions" :teleport="true" required class="d1-span-2" />
          <FormSelect v-model="linkForm.strength" label="Strength" placeholder="Select Strength" :options="objectiveLinkStrengthOptions" :teleport="true" />
          <FormInput v-model="linkForm.lag_months" type="number" label="Lag (Months)" />
          <FormSelect v-model="linkForm.validation" label="Validation Status" placeholder="Select Status" :options="linkValidationOptions" :teleport="true" />
          <FormInput v-model="linkForm.hypothesis" label="Hypothesis" class="d1-span-2" />
        </div>
      </div>
    </QuickCreateModal>

    <!-- THEME TAG MODAL -->
    <QuickCreateModal
      v-model:show="showTagModal"
      title="Tag Strategic Theme"
      width="md"
      :show-expand-button="false"
      @save="saveTag"
      @cancel="showTagModal = false"
    >
      <div class="d1-modal-stack">
        <BaseAlert v-if="tagModalError" type="subtle" status="error" :title="tagModalError" />
        <div class="d1-modal-grid">
          <FormSelect v-model="tagForm.strategic_objective_id" label="Objective" placeholder="Select Objective" :options="allPlanObjectiveOptions" :teleport="true" required class="d1-span-2" />
          <FormSelect v-model="tagForm.strategic_theme_id" label="Theme" placeholder="Select Theme" :options="planThemeOptions" :teleport="true" required class="d1-span-2" />
          <FormCheckbox v-model="tagForm.is_primary" label="Primary Theme" description="One primary theme per objective" />
          <FormCheckbox v-model="tagForm.delivers_result" label="Delivers Result" description="Top of theme map" />
        </div>
      </div>
    </QuickCreateModal>

    <!-- CONSOLIDATION MODAL -->
    <QuickCreateModal
      v-model:show="showConsolModal"
      title="Map Theme Consolidation"
      width="md"
      :show-expand-button="false"
      @save="saveConsolidation"
      @cancel="showConsolModal = false"
    >
      <div class="d1-modal-stack">
        <BaseAlert v-if="consolModalError" type="subtle" status="error" :title="consolModalError" />
        <div class="d1-modal-grid">
          <FormSelect v-model="consolForm.theme_objective_id" label="Theme Objective" placeholder="Select Objective" :options="themeScopeObjectiveOptions" :teleport="true" required class="d1-span-2" />
          <FormSelect v-model="consolForm.corporate_objective_id" label="Corporate Objective" placeholder="Select Objective" :options="corporateScopeObjectiveOptions" :teleport="true" required class="d1-span-2" />
          <FormInput v-model="consolForm.note" label="Note" class="d1-span-2" />
        </div>
      </div>
    </QuickCreateModal>

    <!-- ASSESSMENT LINK MODAL -->
    <QuickCreateModal
      v-model:show="showAssessModal"
      title="Link Assessment Finding"
      width="md"
      :show-expand-button="false"
      @save="saveAssessLink"
      @cancel="showAssessModal = false"
    >
      <div class="d1-modal-stack">
        <BaseAlert v-if="assessModalError" type="subtle" status="error" :title="assessModalError" />
        <div class="d1-modal-grid">
          <FormSelect v-model="assessForm.strategic_objective_id" label="Objective" placeholder="Select Objective" :options="allPlanObjectiveOptions" :teleport="true" required class="d1-span-2" />
          <FormSelect v-model="assessForm.strategic_plan_assessment_id" label="Assessment Finding" placeholder="Select Finding" :options="planAssessmentOptions" :teleport="true" required class="d1-span-2" />
          <FormSelect v-model="assessForm.contribution" label="Contribution" placeholder="Select Impact" :options="assessmentImpactOptions" :teleport="true" />
          <FormInput v-model="assessForm.note" label="Note" />
        </div>
      </div>
    </QuickCreateModal>
  </div>
</template>

<style scoped src="./d1Styles.css"></style>
