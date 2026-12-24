<script setup lang="ts">
import { ref, reactive, computed, watch, nextTick } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Target, Layers, ClipboardList, Award, MoreVertical, Save, Plus, Trash2
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseButton from '../../components/common/ui/BaseButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseTooltip from '../../components/common/ui/BaseTooltip.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseModal from '../../components/common/overlays/BaseModal.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import {
  performancePeriodsStore,
  pmsEntitiesCatalog,
  getEntityById,
  getPeriodFramework
} from './performancePeriodData';
import {
  scorecardsStore,
  scorecardPerspectivesStore,
  scorecardObjectivesStore,
  scorecardMeasuresStore,
  scorecardApprovalsStore,
  scorecardMeasureTargetsStore,
  scorecardMeasureStandardsStore,
  pmsMeasuresDictionary,
  pmsOrgUnitsCatalog,
  pmsEmployeesCatalog,
  pmsCommitteesCatalog,
  pmsTeamsCatalog,
  pmsInitiativesCatalog,
  pmsThemesCatalog,
  pmsEvaluationSchemesCatalog,
  pmsFormTemplatesCatalog,
  objectiveOriginOptions,
  rollupMethodOptions,
  measureUnitOptions,
  measurePolarityOptions,
  measureScoringOptions,
  measureFrequencyOptions,
  rollupRelationOptions,
  getScorecardLevelById,
  getScorecardPerspectives,
  getScorecardObjectives,
  getScorecardMeasures,
  generateScorecardCode,
  findScorecardsForSubject,
  scorecardLevelRefs,
  scorecardPerspectiveRefs,
  objectiveLevelIdFor,
  getScorecardStateLabel,
  isScorecardEditable,
  findNewerVersion,
  retireReturnedVersion,
  carryOverScorecardChildren,
  removeScorecardChildren,
  type ScorecardObjectiveOrigin,
  type RollupMethod,
  type MeasureUnitType,
  type MeasurePolarity,
  type MeasureScoringMethod,
  type MeasureFrequency,
  type MeasureRollupRelation,
  type TargetBucket
} from './scorecardData';
import { frameworksStore } from './d1/pmsFrameworkData';
import { ratingScalesStore, getActiveScalePoints } from './ratingScaleData';
import { getSchemeComponentsOrdered, getComponentTypeLabel } from './evaluationSchemeData';

const todayIso = () => new Date().toISOString().slice(0, 10);

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const reviseId = computed(() => (route.query.reviseId ? Number(route.query.reviseId) : null));
const isEditMode = computed(() => editId.value !== null);
const isReviseMode = computed(() => reviseId.value !== null);

const sourceScorecard = computed(() => {
  const id = editId.value ?? reviseId.value;
  return id !== null ? scorecardsStore.value.find((s) => s.id === id) || null : null;
});

type TabId = 'details' | 'perspectives' | 'objectives' | 'measures';
const activeTab = ref<TabId>('details');

const isSaved = ref(false);
const isDraft = ref(false);
const isHydrating = ref(false);

const fieldErrors = reactive<Record<string, string>>({});
function clearFieldError(key: string) {
  if (fieldErrors[key]) delete fieldErrors[key];
}

function stripRichHtml(html: string | null | undefined): string {
  return (html || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}

const form = reactive({
  name: '',
  entity_id: '',
  performance_period_id: '',
  scorecard_level_id: '',
  parent_id: '',
  organization_unit_id: '',
  employee_id: '',
  performance_team_id: '',
  committee_id: '',
  strategic_initiative_id: '',
  strategic_theme_id: '',
  supervisor_employee_id: '',
  evaluation_scheme_id: '',
  performance_form_template_id: '',
  monitoring_modality: '',
  revision_reason: ''
});

interface PerspectiveDraftRow {
  id: number;
  perspective_id: string;
  weight_percent: number | '';
}

interface ObjectiveDraftRow {
  id: number;
  perspective_id: string;
  code: string;
  name: string;
  weight_percent: number | '';
  origin: ScorecardObjectiveOrigin;
  rollup_method: RollupMethod;
  assigned_by_employee_id: string;
  committee_id: string;
  evaluation_scheme_component_id: string;
  is_mandatory: boolean;
  statement: string;
}

interface MeasureDraftRow {
  id: number;
  objective_code: string;
  measure_id: string;
  name: string;
  unit: MeasureUnitType | '';
  polarity: MeasurePolarity | '';
  scoring_method: MeasureScoringMethod | '';
  frequency: MeasureFrequency | '';
  weight_percent: number | '';
  baseline_value: number | '';
  target_value: number | '';
  threshold_value: number | '';
  stretch_value: number | '';
  rollup_relation: MeasureRollupRelation;
  requires_evidence: boolean;
  is_bonus: boolean;
  remark: string;
}

/** ScorecardMeasureTarget and ScorecardMeasureStandard rows point at a measure row by its draft id. */
interface TargetDraftRow {
  id: number;
  measure_row_id: string;
  bucket: TargetBucket | '';
  bucket_start: string;
  bucket_end: string;
  target_value: number | '';
  is_cumulative: boolean;
}

interface StandardDraftRow {
  id: number;
  measure_row_id: string;
  rating_scale_point_id: string;
  min_value: number | '';
  max_value: number | '';
  standard_text: string;
}

const selectedPeriod = computed(
  () =>
    performancePeriodsStore.value.find((p) => String(p.id) === form.performance_period_id) ||
    performancePeriodsStore.value[0]
);

const pinnedFramework = computed(() =>
  getPeriodFramework(selectedPeriod.value?.performance_framework_id || 1)
);

const usesPerspectives = computed(() => pinnedFramework.value.uses_perspectives);

const selectedLevel = computed(() =>
  form.scorecard_level_id ? getScorecardLevelById(Number(form.scorecard_level_id)) : null
);

const availablePerspectives = computed(() =>
  scorecardPerspectiveRefs().filter((p) => p.performance_framework_id === pinnedFramework.value?.id)
);

const createDefaultPerspectiveRow = (): PerspectiveDraftRow => {
  return {
    id: Date.now() + Math.random(),
    perspective_id: '',
    weight_percent: ''
  };
};

const createDefaultObjectiveRow = (): ObjectiveDraftRow => {
  const nextNum = objectiveRows.value.length + 1;
  return {
    id: Date.now() + Math.random(),
    perspective_id: '',
    code: `OBJ-${nextNum}`,
    name: '',
    weight_percent: '',
    origin: 'planned',
    rollup_method: 'average',
    assigned_by_employee_id: '',
    committee_id: '',
    evaluation_scheme_component_id: '',
    is_mandatory: false,
    statement: ''
  };
};

const createDefaultMeasureRow = (): MeasureDraftRow => {
  return {
    id: Date.now() + Math.random(),
    objective_code: '',
    measure_id: '',
    name: '',
    unit: '',
    polarity: '',
    scoring_method: '',
    frequency: '',
    weight_percent: '',
    baseline_value: '',
    target_value: '',
    threshold_value: '',
    stretch_value: '',
    rollup_relation: 'cascaded',
    requires_evidence: true,
    is_bonus: false,
    remark: ''
  };
};

interface ChildObjectiveSection {
  id: number;
  parent_code: string;
  isOpen?: boolean;
  rows: ObjectiveDraftRow[];
}

const createDefaultChildObjectiveRow = (
  parentCode: string,
  existingRows: ObjectiveDraftRow[] = []
): ObjectiveDraftRow => {
  const nextNum = existingRows.length + 1;
  return {
    id: Date.now() + Math.random(),
    perspective_id: '',
    code: parentCode ? `${parentCode}.${nextNum}` : `SUB-${nextNum}`,
    name: '',
    weight_percent: '',
    origin: 'planned',
    rollup_method: 'average',
    assigned_by_employee_id: '',
    committee_id: '',
    evaluation_scheme_component_id: '',
    is_mandatory: false,
    statement: ''
  };
};

const perspectiveRows = ref<PerspectiveDraftRow[]>([]);
const objectiveRows = ref<ObjectiveDraftRow[]>([]);
const childSections = ref<ChildObjectiveSection[]>([]);
const measureRows = ref<MeasureDraftRow[]>([]);
const targetRows = ref<TargetDraftRow[]>([]);
const standardRows = ref<StandardDraftRow[]>([]);

const createDefaultTargetRow = (): TargetDraftRow => ({
  id: Date.now() + Math.random(),
  measure_row_id: '',
  bucket: '',
  bucket_start: '',
  bucket_end: '',
  target_value: '',
  is_cumulative: false
});

const createDefaultStandardRow = (): StandardDraftRow => ({
  id: Date.now() + Math.random(),
  measure_row_id: '',
  rating_scale_point_id: '',
  min_value: '',
  max_value: '',
  standard_text: ''
});

// Targets and standards go with their measure when it is removed
watch(
  () => measureRows.value.map((m) => String(m.id)).join('|'),
  () => {
    const ids = new Set(measureRows.value.map((m) => String(m.id)));
    const kept = (r: { measure_row_id: string }) => !r.measure_row_id || ids.has(r.measure_row_id);
    if (!targetRows.value.every(kept)) targetRows.value = targetRows.value.filter(kept);
    if (!standardRows.value.every(kept)) standardRows.value = standardRows.value.filter(kept);
  }
);

const parentObjectiveOptions = computed(() =>
  objectiveRows.value
    .filter((o) => o.code.trim())
    .map((o) => ({
      value: o.code.trim(),
      label: o.name.trim() || 'Untitled Objective'
    }))
);

const isChildPickerOpen = ref(false);
const selectedPickerCodes = ref<string[]>([]);

const lockedParentCodes = computed(() =>
  new Set(childSections.value.map((s) => s.parent_code.trim()).filter(Boolean))
);

const availableParentsForPicker = computed(() =>
  parentObjectiveOptions.value.filter((opt) => !lockedParentCodes.value.has(opt.value))
);

const canAddChildSection = computed(() => availableParentsForPicker.value.length > 0);

const addChildDisabledReason = computed(() => {
  if (parentObjectiveOptions.value.length === 0) {
    return 'Add at least one top-level objective first.';
  }
  if (!canAddChildSection.value) {
    return 'All top-level objectives already have a child section.';
  }
  return '';
});

const isObjectiveLockedByChildren = (row: ObjectiveDraftRow) => {
  const code = (row?.code || '').trim();
  return Boolean(code) && lockedParentCodes.value.has(code);
};

const getParentObjectiveByCode = (code: string) =>
  objectiveRows.value.find((o) => o.code.trim() === code.trim()) || null;

const getSectionTitle = (section: ChildObjectiveSection, idx: number) => {
  if (!section.parent_code) return `Child Section ${idx + 1}`;
  const parent = getParentObjectiveByCode(section.parent_code);
  return parent?.name.trim() || 'Untitled Objective';
};

const getSectionTotalWeight = (section: ChildObjectiveSection) =>
  Number(section.rows.reduce((sum, r) => sum + (Number(r.weight_percent) || 0), 0).toFixed(2));

const openChildPickerModal = () => {
  if (!canAddChildSection.value) return;
  selectedPickerCodes.value = [];
  isChildPickerOpen.value = true;
};

const togglePickerCode = (code: string, checked: boolean) => {
  const exists = selectedPickerCodes.value.includes(code);
  if (checked && !exists) {
    selectedPickerCodes.value.push(code);
  } else if (!checked && exists) {
    selectedPickerCodes.value = selectedPickerCodes.value.filter((c) => c !== code);
  }
};

const confirmAddChildSections = () => {
  selectedPickerCodes.value.forEach((code) => {
    if (lockedParentCodes.value.has(code)) return;
    childSections.value.push({
      id: Date.now() + Math.random(),
      parent_code: code,
      isOpen: true,
      rows: []
    });
  });
  selectedPickerCodes.value = [];
  isChildPickerOpen.value = false;
};

const removeChildSection = (index: number) => {
  childSections.value.splice(index, 1);
};

const totalChildObjectives = computed(() =>
  childSections.value.reduce((sum, s) => sum + s.rows.length, 0)
);

const cloneChildSections = (): ChildObjectiveSection[] =>
  childSections.value.map((s) => ({
    id: s.id,
    parent_code: s.parent_code,
    isOpen: s.isOpen,
    rows: s.rows.map((r) => ({ ...r }))
  }));

watch(parentObjectiveOptions, (opts) => {
  const validCodes = new Set(opts.map((o) => o.value));
  childSections.value.forEach((section) => {
    if (section.parent_code && !validCodes.has(section.parent_code)) {
      section.parent_code = '';
    }
  });
});

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isDraft,
  isHydrating,
  captureState: () => ({
    form: { ...form },
    perspectiveRows: perspectiveRows.value,
    objectiveRows: objectiveRows.value,
    childSections: cloneChildSections(),
    measureRows: measureRows.value,
    targetRows: targetRows.value,
    standardRows: standardRows.value
  }),
  restoreState: (snap) => {
    Object.assign(form, snap.form);
    perspectiveRows.value = snap.perspectiveRows;
    objectiveRows.value = snap.objectiveRows;
    childSections.value = snap.childSections;
    measureRows.value = snap.measureRows;
    targetRows.value = snap.targetRows;
    standardRows.value = snap.standardRows;
  },
  onAfterUndo: () => {
    Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  }
});

const tabs = computed<BaseTabItem<TabId>[]>(() => {
  const list: BaseTabItem<TabId>[] = [
    { id: 'details', label: 'Details', icon: Target }
  ];
  if (usesPerspectives.value) {
    list.push({
      id: 'perspectives',
      label: 'Perspectives',
      icon: Layers,
      count: perspectiveRows.value.length
    });
  }
  list.push(
    {
      id: 'objectives',
      label: 'Objectives',
      icon: ClipboardList,
      count: objectiveRows.value.length + totalChildObjectives.value
    },
    {
      id: 'measures',
      label: 'Measures',
      icon: Award,
      count: measureRows.value.length
    }
  );
  return list;
});

const breadcrumbItems = computed<BreadcrumbItem[]>(() => {
  const label = isReviseMode.value
    ? `Create Version (${sourceScorecard.value?.code || 'Scorecard'})`
    : isEditMode.value
    ? `Edit ${sourceScorecard.value?.code || 'Scorecard'}`
    : 'Create Scorecard';
  return [{ label: 'Scorecards', to: '/pms/scorecards' }, { label }];
});

// ─── Select Options ──────────────────────────────────────────────────────────

const entityOptions = computed(() =>
  pmsEntitiesCatalog.map((e) => ({ value: String(e.id), label: e.name }))
);

const periodOptions = computed(() =>
  performancePeriodsStore.value
    .filter((p) => !form.entity_id || String(p.entity_id) === form.entity_id)
    .map((p) => ({ value: String(p.id), label: `${p.name} (${p.code})` }))
);

const levelOptions = computed(() =>
  scorecardLevelRefs()
    .filter(
      (l) =>
        !form.performance_period_id ||
        l.performance_framework_id === pinnedFramework.value.id
    )
    .map((l) => ({ value: String(l.id), label: l.name }))
);

const parentScorecardOptions = computed(() =>
  scorecardsStore.value
    .filter(
      (s) =>
        s.id !== editId.value &&
        (!form.entity_id || String(s.entity_id) === form.entity_id)
    )
    .map((s) => ({ value: String(s.id), label: `${s.name} (${s.code})` }))
);

const orgUnitOptions = computed(() =>
  pmsOrgUnitsCatalog
    .filter((u) => !form.entity_id || String(u.entity_id) === form.entity_id)
    .map((u) => ({ value: String(u.id), label: `${u.name} (${u.code})` }))
);

const employeeOptions = computed(() =>
  pmsEmployeesCatalog
    .filter((e) => !form.entity_id || String(e.entity_id) === form.entity_id)
    .map((e) => ({ value: String(e.id), label: `${e.name} (${e.code})` }))
);

const supervisorOptions = computed(() =>
  pmsEmployeesCatalog
    .filter((e) => !form.entity_id || String(e.entity_id) === form.entity_id)
    .map((e) => ({ value: String(e.id), label: `${e.name} — ${e.title}` }))
);

const teamOptions = computed(() =>
  pmsTeamsCatalog
    .filter((t) => !form.entity_id || String(t.entity_id) === form.entity_id)
    .map((t) => ({ value: String(t.id), label: `${t.name} (${t.code})` }))
);

const committeeOptions = computed(() =>
  pmsCommitteesCatalog
    .filter((c) => !form.entity_id || String(c.entity_id) === form.entity_id)
    .map((c) => ({ value: String(c.id), label: `${c.name} (${c.code})` }))
);

const initiativeOptions = computed(() =>
  pmsInitiativesCatalog
    .filter((i) => !form.entity_id || String(i.entity_id) === form.entity_id)
    .map((i) => ({ value: String(i.id), label: `${i.name} (${i.code})` }))
);

const themeOptions = computed(() =>
  pmsThemesCatalog
    .filter((t) => !form.entity_id || String(t.entity_id) === form.entity_id)
    .map((t) => ({ value: String(t.id), label: `${t.name} (${t.code})` }))
);

const schemeOptions = computed(() =>
  pmsEvaluationSchemesCatalog
    .filter(
      (s) =>
        !form.performance_period_id ||
        s.performance_framework_id === pinnedFramework.value.id
    )
    .map((s) => ({ value: String(s.id), label: `${s.name} (${s.code})` }))
);

const schemeComponentOptions = computed(() => {
  if (!form.evaluation_scheme_id) return [];
  return getSchemeComponentsOrdered(Number(form.evaluation_scheme_id)).map((c) => ({
    value: String(c.id),
    label: `${getComponentTypeLabel(c.component_type_lookup_value_id)} (${c.weight_percent}%)`
  }));
});

const templateOptions = computed(() =>
  pmsFormTemplatesCatalog
    .filter(
      (t) =>
        !form.performance_period_id ||
        t.performance_framework_id === pinnedFramework.value.id
    )
    .map((t) => ({ value: String(t.id), label: `${t.name} (${t.code})` }))
);

const perspectiveSelectOptions = computed(() =>
  availablePerspectives.value.map((p) => ({
    value: String(p.id),
    label:
      p.min_weight_percent !== null && p.max_weight_percent !== null
        ? `${p.name} (${p.min_weight_percent}%–${p.max_weight_percent}%)`
        : p.name
  }))
);

const objectiveCodeOptions = computed(() => {
  const opts: Array<{ value: string; label: string }> = [];
  objectiveRows.value.forEach((o, idx) => {
    const code = o.code.trim() || `OBJ-${idx + 1}`;
    const parentLabel = o.name.trim() || 'Untitled Objective';
    opts.push({
      value: code,
      label: parentLabel
    });
    const section = childSections.value.find((s) => s.parent_code === code);
    if (section) {
      section.rows.forEach((c, cIdx) => {
        const childCode = c.code.trim() || `${code}.${cIdx + 1}`;
        opts.push({
          value: childCode,
          label: `${parentLabel} › ${c.name.trim() || 'Untitled Child'}`
        });
      });
    }
  });
  return opts;
});

const dictionaryMeasureOptions = computed(() =>
  pmsMeasuresDictionary.map((m) => ({
    value: String(m.id),
    label: `${m.code} — ${m.name}`
  }))
);

// ─── DynamicSubTable Column Definitions (3–5 Left-Aligned Scanning Columns) ──

const perspectiveColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'perspective_id',
    label: 'Perspective',
    minWidth: '280px',
    type: 'select',
    options: perspectiveSelectOptions.value,
    placeholder: 'Select Perspective',
    unique: true
  },
  {
    key: 'weight_percent',
    label: 'Weight (%)',
    minWidth: '160px',
    type: 'number',
    min: 0,
    max: 100,
    step: 0.5,
    unit: '%',
    disabled: () => Boolean(selectedLevel.value?.perspectives_locked)
  }
]);

const objectiveColumns = computed<DynamicTableColumn[]>(() => {
  const cols: DynamicTableColumn[] = [
    {
      key: 'name',
      label: 'Objective',
      minWidth: '280px',
      type: 'text'
    }
  ];
  if (usesPerspectives.value) {
    cols.push({
      key: 'perspective_id',
      label: 'Perspective',
      minWidth: '200px',
      type: 'select',
      options: perspectiveSelectOptions.value,
      placeholder: 'Select Perspective'
    });
  }
  cols.push(
    {
      key: 'weight_percent',
      label: 'Weight (%)',
      minWidth: '130px',
      type: 'number',
      min: 0,
      max: 100,
      step: 0.5,
      unit: '%'
    },
    {
      key: 'is_mandatory',
      label: 'Mandatory',
      minWidth: '120px',
      type: 'checkbox',
      modalLabel: 'Mandatory Objective',
      modalDescription: 'Pushed to scorecards at this tier and cannot be removed.'
    }
  );
  return cols;
});

/** A measure must say which objective it measures; it is never attached to one by guess. */
function getMeasureObjectiveError(row: Record<string, any>): string | undefined {
  if (!String(row.name ?? '').trim()) return undefined;
  return objectiveCodeOptions.value.some((o) => o.value === row.objective_code)
    ? undefined
    : 'Select an objective';
}

const measureColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'objective_code',
    label: 'Objective',
    minWidth: '200px',
    type: 'select',
    options: objectiveCodeOptions.value,
    placeholder: 'Select Objective',
    error: getMeasureObjectiveError
  },
  {
    key: 'name',
    label: 'Measure',
    minWidth: '230px',
    type: 'text'
  },
  {
    key: 'unit',
    label: 'Unit',
    minWidth: '140px',
    type: 'select',
    options: measureUnitOptions,
    placeholder: 'Select Unit'
  },
  {
    key: 'target_value',
    label: 'Target',
    minWidth: '120px',
    type: 'number',
    step: 0.5,
    unit: (row) => {
      switch (row.unit) {
        case 'percent': return '%';
        case 'currency': return 'ETB';
        case 'days': return 'days';
        case 'hours': return 'hrs';
        case 'ratio': return 'x';
        case 'milestone': return 'MS';
        default: return '';
      }
    }
  },
  {
    key: 'weight_percent',
    label: 'Weight (%)',
    minWidth: '120px',
    type: 'number',
    min: 0,
    max: 100,
    step: 0.5,
    unit: '%'
  }
]);

// ─── Time-phased Targets & Rating Standards ──────────────────────────────────

/** Ordered finest first, so a bucket's position can be compared with the reading frequency. */
const bucketOptions: Array<{ value: TargetBucket; label: string }> = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'quarter', label: 'Quarter' },
  { value: 'half_year', label: 'Half-Year' },
  { value: 'year', label: 'Annual' }
];

const frequencyBucket: Record<MeasureFrequency, TargetBucket> = {
  weekly: 'week',
  monthly: 'month',
  quarterly: 'quarter',
  half_yearly: 'half_year',
  yearly: 'year'
};

const bucketRank = (bucket: TargetBucket) => bucketOptions.findIndex((b) => b.value === bucket);

const findMeasureRow = (rowId: string) => measureRows.value.find((m) => String(m.id) === rowId);

const namedMeasureOptions = computed(() =>
  measureRows.value
    .filter((m) => m.name.trim())
    .map((m) => ({ value: String(m.id), label: m.name.trim() }))
);

function bucketOptionsFor(row: Record<string, any>) {
  const frequency = findMeasureRow(row.measure_row_id)?.frequency;
  if (!frequency) return bucketOptions;
  const finest = bucketRank(frequencyBucket[frequency]);
  return bucketOptions.filter((b) => bucketRank(b.value) >= finest);
}

const usesStandards = computed(() =>
  Boolean(frameworksStore.find((f) => f.id === pinnedFramework.value.id)?.uses_measure_standards)
);

const isBandedMeasure = (rowId: string) =>
  usesStandards.value && findMeasureRow(rowId)?.scoring_method === 'banded_level';

const bandedMeasureOptions = computed(() =>
  namedMeasureOptions.value.filter((o) => isBandedMeasure(o.value))
);

const achievementPoints = computed(() =>
  ratingScalesStore.value
    .filter((s) => s.use_lookup_value_id === 'achievement_level' && s.state === 'active')
    .flatMap((s) => getActiveScalePoints(s.id))
);

const levelPointOptions = computed(() =>
  achievementPoints.value.map((p) => ({ value: String(p.id), label: p.name }))
);

function getBucketError(row: Record<string, any>): string | undefined {
  if (!row.bucket) return undefined;
  if (!bucketOptionsFor(row).some((b) => b.value === row.bucket)) {
    return 'Finer than the reading frequency';
  }
  const repeated = targetRows.value.some(
    (t) =>
      t.id !== row.id &&
      t.measure_row_id === row.measure_row_id &&
      t.bucket === row.bucket &&
      t.bucket_start === row.bucket_start
  );
  return repeated && row.bucket_start ? 'This window is already listed' : undefined;
}

function getStartError(row: Record<string, any>): string | undefined {
  const start = selectedPeriod.value?.period_start;
  return row.bucket_start && start && row.bucket_start < start ? 'Before the period starts' : undefined;
}

function getEndError(row: Record<string, any>): string | undefined {
  if (!row.bucket_end) return undefined;
  if (row.bucket_start && row.bucket_end < row.bucket_start) return 'Before the start date';
  const end = selectedPeriod.value?.period_end;
  return end && row.bucket_end > end ? 'After the period ends' : undefined;
}

function getStandardMeasureError(row: Record<string, any>): string | undefined {
  if (!row.measure_row_id || isBandedMeasure(row.measure_row_id)) return undefined;
  return 'Standards apply to Banded measures only';
}

function getLevelError(row: Record<string, any>): string | undefined {
  if (!row.rating_scale_point_id) return undefined;
  return standardRows.value.some(
    (s) =>
      s.id !== row.id &&
      s.measure_row_id === row.measure_row_id &&
      s.rating_scale_point_id === row.rating_scale_point_id
  )
    ? 'This level is already listed'
    : undefined;
}

const hasValue = (v: number | '' | null) => v !== '' && v !== null;

function getRangeError(row: Record<string, any>): string | undefined {
  const bounded = hasValue(row.min_value) || hasValue(row.max_value);
  if (!bounded) return undefined;
  const low = hasValue(row.min_value) ? Number(row.min_value) : -Infinity;
  const high = hasValue(row.max_value) ? Number(row.max_value) : Infinity;
  if (low > high) return 'Below the minimum';
  const overlaps = standardRows.value.some(
    (s) =>
      s.id !== row.id &&
      s.measure_row_id === row.measure_row_id &&
      (hasValue(s.min_value) || hasValue(s.max_value)) &&
      low <= (hasValue(s.max_value) ? Number(s.max_value) : Infinity) &&
      high >= (hasValue(s.min_value) ? Number(s.min_value) : -Infinity)
  );
  return overlaps ? 'Overlaps another level' : undefined;
}

const targetColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'measure_row_id',
    label: 'Measure',
    minWidth: '230px',
    type: 'select',
    options: namedMeasureOptions.value,
    placeholder: 'Select Measure'
  },
  {
    key: 'bucket',
    label: 'Bucket',
    minWidth: '150px',
    type: 'select',
    options: bucketOptions,
    rowOptions: bucketOptionsFor,
    placeholder: 'Select Bucket',
    error: getBucketError
  },
  { key: 'bucket_start', label: 'Start', minWidth: '160px', type: 'date', error: getStartError },
  { key: 'bucket_end', label: 'End', minWidth: '160px', type: 'date', error: getEndError },
  { key: 'target_value', label: 'Target', minWidth: '130px', type: 'number', step: 0.5 }
]);

const standardColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'measure_row_id',
    label: 'Measure',
    minWidth: '230px',
    type: 'select',
    options: bandedMeasureOptions.value,
    placeholder: 'Select Measure',
    error: getStandardMeasureError
  },
  {
    key: 'rating_scale_point_id',
    label: 'Level',
    minWidth: '140px',
    type: 'select',
    options: levelPointOptions.value,
    placeholder: 'Select Level',
    error: getLevelError
  },
  { key: 'min_value', label: 'Min', minWidth: '110px', type: 'number', step: 0.5 },
  { key: 'max_value', label: 'Max', minWidth: '110px', type: 'number', step: 0.5, error: getRangeError },
  { key: 'standard_text', label: 'Criteria', minWidth: '240px', type: 'text' }
]);

function findTargetProblem(): string | null {
  for (const t of targetRows.value) {
    if (!t.measure_row_id || !t.bucket || !t.bucket_start || !t.bucket_end || !hasValue(t.target_value)) {
      return 'Complete the measure, bucket, dates, and target on every target row.';
    }
    const error = getBucketError(t) || getStartError(t) || getEndError(t);
    if (error) return `Target row: ${error.toLowerCase()}.`;
  }
  return null;
}

function findStandardProblem(): string | null {
  for (const s of standardRows.value) {
    const hasCriteria = hasValue(s.min_value) || hasValue(s.max_value) || s.standard_text.trim();
    if (!s.measure_row_id || !s.rating_scale_point_id || !hasCriteria) {
      return 'Every standard needs a measure, a level, and a range or criteria.';
    }
    const error = getStandardMeasureError(s) || getLevelError(s) || getRangeError(s);
    if (error) return `Standard row: ${error.toLowerCase()}.`;
  }
  return null;
}

/** Threshold, target and stretch must run in the direction the polarity says is better. */
function isOutOfOrder(m: MeasureDraftRow): boolean {
  if (m.polarity === 'within_range' || !hasValue(m.target_value)) return false;
  const sign = m.polarity === 'lower_is_better' ? -1 : 1;
  const target = Number(m.target_value) * sign;
  return (
    (hasValue(m.threshold_value) && Number(m.threshold_value) * sign > target) ||
    (hasValue(m.stretch_value) && Number(m.stretch_value) * sign < target)
  );
}

// ─── Weight Totals (Rule 7: Live Balance Meter; Submit Requires 100%) ────────

const totalPerspectiveWeight = computed(() =>
  Number(
    perspectiveRows.value.reduce((sum, r) => sum + (Number(r.weight_percent) || 0), 0).toFixed(2)
  )
);

const totalObjectiveWeight = computed(() =>
  Number(
    objectiveRows.value.reduce((sum, r) => sum + (Number(r.weight_percent) || 0), 0).toFixed(2)
  )
);

const totalMeasureWeight = computed(() =>
  Number(
    measureRows.value
      .filter((r) => !r.is_bonus)
      .reduce((sum, r) => sum + (Number(r.weight_percent) || 0), 0)
      .toFixed(2)
  )
);

function seedDefaultPerspectivesForFramework() {
  const list = availablePerspectives.value;
  if (list.length === 0) {
    perspectiveRows.value = [];
    return;
  }
  perspectiveRows.value = list.map((p, idx) => ({
    id: Date.now() + idx,
    perspective_id: String(p.id),
    weight_percent: p.default_weight_percent
  }));
}

// Create opens with empty tables; perspectives are derived once a period is picked
function seedDefaultNewRows() {
  perspectiveRows.value = [];
  objectiveRows.value = [];
  measureRows.value = [];
  targetRows.value = [];
  standardRows.value = [];
}

function onEntityChanged() {
  clearFieldError('entity_id');
  form.performance_period_id = '';
  form.scorecard_level_id = '';
  form.parent_id = '';
  form.organization_unit_id = '';
  form.employee_id = '';
  form.performance_team_id = '';
  form.committee_id = '';
  form.strategic_initiative_id = '';
  form.strategic_theme_id = '';
  form.supervisor_employee_id = '';
}

function onPeriodChanged() {
  clearFieldError('performance_period_id');
  form.scorecard_level_id = '';
  form.evaluation_scheme_id = '';
  form.performance_form_template_id = '';
  if (!isEditMode.value && !isReviseMode.value) {
    seedDefaultPerspectivesForFramework();
  }
}

function onEmployeeSubjectChanged(val: string | number | null) {
  clearFieldError('subject');
  const emp = pmsEmployeesCatalog.find((e) => String(e.id) === String(val || ''));
  if (emp) {
    form.organization_unit_id = String(emp.organization_unit_id);
  }
}

function onDictionaryMeasurePicked(row: MeasureDraftRow, val: string | number | null) {
  const dict = pmsMeasuresDictionary.find((m) => String(m.id) === String(val || ''));
  if (!dict) return;
  row.name = dict.name;
  row.unit = dict.unit;
  row.polarity = dict.polarity;
  row.frequency = dict.frequency;
  row.scoring_method = dict.scoring_method;
}

function hydrateForm() {
  isHydrating.value = true;
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);

  if (sourceScorecard.value) {
    const s = sourceScorecard.value;
    form.name = s.name;
    form.entity_id = String(s.entity_id);
    form.performance_period_id = String(s.performance_period_id);
    form.scorecard_level_id = String(s.scorecard_level_id);
    form.parent_id = s.parent_id ? String(s.parent_id) : '';
    form.organization_unit_id = s.organization_unit_id ? String(s.organization_unit_id) : '';
    form.employee_id = s.employee_id ? String(s.employee_id) : '';
    form.performance_team_id = s.performance_team_id ? String(s.performance_team_id) : '';
    form.committee_id = s.committee_id ? String(s.committee_id) : '';
    form.strategic_initiative_id = s.strategic_initiative_id
      ? String(s.strategic_initiative_id)
      : '';
    form.strategic_theme_id = s.strategic_theme_id ? String(s.strategic_theme_id) : '';
    form.supervisor_employee_id = s.supervisor_employee_id
      ? String(s.supervisor_employee_id)
      : '';
    form.evaluation_scheme_id = s.evaluation_scheme_id ? String(s.evaluation_scheme_id) : '';
    form.performance_form_template_id = s.performance_form_template_id
      ? String(s.performance_form_template_id)
      : '';
    form.monitoring_modality = s.monitoring_modality || '';
    form.revision_reason = isReviseMode.value ? '' : s.revision_reason || '';

    const persps = getScorecardPerspectives(s.id);
    perspectiveRows.value =
      persps.length > 0
        ? persps.map((p) => ({
            id: p.id,
            perspective_id: String(p.perspective_id),
            weight_percent: p.weight_percent
          }))
        : [];

    const objs = getScorecardObjectives(s.id);
    const perspIdByCardPersp = new Map(persps.map((p) => [p.id, String(p.perspective_id)]));
    const topObjs = objs.filter((o) => o.parent_id === null);
    const topCodeById = new Map(topObjs.map((o) => [o.id, o.code]));
    objectiveRows.value =
      topObjs.length > 0
        ? topObjs.map((o) => ({
            id: o.id,
            perspective_id: o.scorecard_perspective_id
              ? perspIdByCardPersp.get(o.scorecard_perspective_id) || ''
              : '',
            code: o.code,
            name: o.name,
            weight_percent: o.weight_percent,
            origin: o.origin,
            rollup_method: o.rollup_method || 'average',
            assigned_by_employee_id: o.assigned_by_employee_id ? String(o.assigned_by_employee_id) : '',
            committee_id: o.committee_id ? String(o.committee_id) : '',
            evaluation_scheme_component_id: o.evaluation_scheme_component_id
              ? String(o.evaluation_scheme_component_id)
              : '',
            is_mandatory: o.is_mandatory,
            statement: o.statement
          }))
        : [];

    const groupedChildren: Record<string, ObjectiveDraftRow[]> = {};
    objs
      .filter((o) => o.parent_id !== null)
      .forEach((o) => {
        const parentCode = o.parent_id ? topCodeById.get(o.parent_id) : undefined;
        if (!parentCode) return;
        if (!groupedChildren[parentCode]) groupedChildren[parentCode] = [];
        groupedChildren[parentCode].push({
          id: o.id,
          perspective_id: o.scorecard_perspective_id
            ? perspIdByCardPersp.get(o.scorecard_perspective_id) || ''
            : '',
          code: o.code,
          name: o.name,
          weight_percent: o.weight_percent,
          origin: o.origin,
          rollup_method: o.rollup_method || 'average',
          assigned_by_employee_id: o.assigned_by_employee_id ? String(o.assigned_by_employee_id) : '',
          committee_id: o.committee_id ? String(o.committee_id) : '',
          evaluation_scheme_component_id: o.evaluation_scheme_component_id
            ? String(o.evaluation_scheme_component_id)
            : '',
          is_mandatory: o.is_mandatory,
          statement: o.statement
        });
      });
    childSections.value = Object.entries(groupedChildren).map(([parentCode, rows], idx) => ({
      id: Date.now() + idx + 1,
      parent_code: parentCode,
      isOpen: false,
      rows
    }));

    const objCodeById = new Map(objs.map((o) => [o.id, o.code]));
    const meas = getScorecardMeasures(s.id);
    measureRows.value =
      meas.length > 0
        ? meas.map((m) => ({
            id: m.id,
            objective_code: objCodeById.get(m.scorecard_objective_id) || '',
            measure_id: m.measure_id ? String(m.measure_id) : '',
            name: m.name,
            unit: m.unit,
            polarity: m.polarity,
            scoring_method: m.scoring_method,
            frequency: m.frequency,
            weight_percent: m.weight_percent,
            baseline_value: m.baseline_value ?? 0,
            target_value: m.target_value ?? 0,
            threshold_value: m.threshold_value ?? '',
            stretch_value: m.stretch_value ?? '',
            rollup_relation: m.rollup_relation,
            requires_evidence: m.requires_evidence,
            is_bonus: m.is_bonus,
            remark: m.remark || ''
          }))
        : [];

    const measureIds = new Set(meas.map((m) => m.id));
    targetRows.value = scorecardMeasureTargetsStore.value
      .filter((t) => measureIds.has(t.scorecard_measure_id))
      .map((t) => ({
        id: t.id,
        measure_row_id: String(t.scorecard_measure_id),
        bucket: t.bucket,
        bucket_start: t.bucket_start,
        bucket_end: t.bucket_end,
        target_value: t.target_value,
        is_cumulative: t.is_cumulative
      }));
    standardRows.value = scorecardMeasureStandardsStore.value
      .filter((r) => measureIds.has(r.scorecard_measure_id))
      .sort((a, b) => a.order - b.order)
      .map((r) => ({
        id: r.id,
        measure_row_id: String(r.scorecard_measure_id),
        rating_scale_point_id: String(
          achievementPoints.value.find((p) => p.value === r.level_points)?.id ?? ''
        ),
        min_value: r.min_value ?? '',
        max_value: r.max_value ?? '',
        standard_text: r.standard_text ?? ''
      }));

    if (isReviseMode.value) {
      isDraft.value = false;
      isSaved.value = false;
    } else {
      isDraft.value = s.scorecard_state === 'draft';
      isSaved.value = true;
      captureBaseline();
    }
  } else {
    form.name = '';
    form.entity_id = '';
    form.performance_period_id = '';
    form.scorecard_level_id = '';
    form.parent_id = '';
    form.organization_unit_id = '';
    form.employee_id = '';
    form.performance_team_id = '';
    form.committee_id = '';
    form.strategic_initiative_id = '';
    form.strategic_theme_id = '';
    form.supervisor_employee_id = '';
    form.evaluation_scheme_id = '';
    form.performance_form_template_id = '';
    form.monitoring_modality = '';
    form.revision_reason = '';
    seedDefaultNewRows();
    childSections.value = [];
    isDraft.value = false;
    isSaved.value = false;
  }

  nextTick(() => {
    isHydrating.value = false;
  });
}

watch([editId, reviseId], hydrateForm, { immediate: true });

/** A link or a typed address must not open a plan that can no longer be changed. */
function guardSource() {
  const source = sourceScorecard.value;
  if (!source || (!isEditMode.value && reviseId.value === null)) return;
  const newer = findNewerVersion(source);
  if (newer) {
    toast.info(`Version ${newer.version} of ${source.code} already exists. Opened it instead.`);
    router.replace(`/pms/scorecards/${newer.id}`);
    return;
  }
  const canRevise = ['agreed', 'locked', 'in_progress'].includes(source.scorecard_state);
  if (isEditMode.value ? isScorecardEditable(source.scorecard_state) : canRevise) return;
  toast.info(
    canRevise
      ? `${source.code} is ${getScorecardStateLabel(source.scorecard_state)}. Use Create Version to change it.`
      : `${source.code} is ${getScorecardStateLabel(source.scorecard_state)} and cannot be changed.`
  );
  router.replace(`/pms/scorecards/${source.id}`);
}

watch([editId, reviseId], guardSource, { immediate: true });

watch(
  [form, perspectiveRows, objectiveRows, childSections, measureRows, targetRows, standardRows],
  () => {
    if (!isHydrating.value) {
      isSaved.value = false;
    }
  },
  { deep: true }
);

function clearForm() {
  isHydrating.value = true;
  form.name = '';
  form.entity_id = '';
  form.performance_period_id = '';
  form.scorecard_level_id = '';
  form.parent_id = '';
  form.organization_unit_id = '';
  form.employee_id = '';
  form.performance_team_id = '';
  form.committee_id = '';
  form.strategic_initiative_id = '';
  form.strategic_theme_id = '';
  form.supervisor_employee_id = '';
  form.evaluation_scheme_id = '';
  form.performance_form_template_id = '';
  form.monitoring_modality = '';
  form.revision_reason = '';
  seedDefaultNewRows();
  childSections.value = [];
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  activeTab.value = 'details';
  isSaved.value = false;
  isDraft.value = false;
  nextTick(() => {
    isHydrating.value = false;
  });
  toast.info('Form cleared.');
}

const topMoreMenuItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'save-draft',
    label: 'Save as Draft',
    icon: Save,
    onClick: () => persistScorecard(true)
  }
]);

const sameSubjectCards = computed(() => {
  const subject = selectedLevel.value?.subject;
  if (!subject) return [];
  const subjectIds: Record<string, string> = {
    organization_unit: form.organization_unit_id,
    employee: form.employee_id,
    team: form.performance_team_id,
    committee: form.committee_id,
    initiative: form.strategic_initiative_id,
    strategic_theme: form.strategic_theme_id
  };
  return findScorecardsForSubject(
    Number(form.performance_period_id),
    Number(form.scorecard_level_id),
    subject,
    Number(subjectIds[subject]) || null
  );
});

/** A live plan already covering this subject. Versions of the plan being worked on do not count. */
const duplicateCard = computed(
  () =>
    sameSubjectCards.value.find(
      (card) => card.scorecard_state !== 'cancelled' && card.code !== sourceScorecard.value?.code
    ) ?? null
);

function validateHeader(asDraft: boolean): boolean {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);

  if (!form.name.trim()) fieldErrors.name = 'Scorecard title is required.';
  if (!form.entity_id) fieldErrors.entity_id = 'Operating entity is required.';
  if (!form.performance_period_id) fieldErrors.performance_period_id = 'Performance period is required.';
  if (!form.scorecard_level_id) fieldErrors.scorecard_level_id = 'Scorecard level is required.';

  const subj = selectedLevel.value?.subject;
  if (subj === 'organization_unit' && !form.organization_unit_id) {
    fieldErrors.subject = 'Select an organization unit.';
  } else if (subj === 'employee' && !form.employee_id) {
    fieldErrors.subject = 'Select an employee.';
  } else if (subj === 'team' && !form.performance_team_id) {
    fieldErrors.subject = 'Select a performance team.';
  } else if (subj === 'committee' && !form.committee_id) {
    fieldErrors.subject = 'Select a committee.';
  } else if (subj === 'initiative' && !form.strategic_initiative_id) {
    fieldErrors.subject = 'Select a strategic initiative.';
  } else if (subj === 'strategic_theme' && !form.strategic_theme_id) {
    fieldErrors.subject = 'Select a strategic theme.';
  }

  if (Object.keys(fieldErrors).length > 0) {
    activeTab.value = 'details';
    toast.error('Please complete the required scorecard details.');
    return false;
  }

  if (duplicateCard.value) {
    activeTab.value = 'details';
    toast.error(`${duplicateCard.value.code} already covers this subject for the period.`);
    return false;
  }

  if (isReviseMode.value && !asDraft && !stripRichHtml(form.revision_reason)) {
    activeTab.value = 'details';
    fieldErrors.revision_reason = 'Revision reason is required when submitting a mid-period revision.';
    toast.error('Provide a revision reason before submitting.');
    return false;
  }

  if (measureRows.value.some((m) => getMeasureObjectiveError(m))) {
    activeTab.value = 'measures';
    toast.error('Choose an objective for every measure.');
    return false;
  }

  if (measureRows.value.some((m) => m.name.trim() && (!m.unit || !m.polarity || !m.scoring_method || !m.frequency))) {
    activeTab.value = 'measures';
    toast.error('Choose a unit, polarity, scoring method, and frequency for every measure.');
    return false;
  }

  const rowProblem = findTargetProblem() || findStandardProblem();
  if (rowProblem) {
    activeTab.value = 'measures';
    toast.error(rowProblem);
    return false;
  }

  // Rule 7: Drafts may have incomplete weights; Submit enforces 100.00% balance
  if (!asDraft) {
    if (usesPerspectives.value && perspectiveRows.value.some((p) => !p.perspective_id)) {
      activeTab.value = 'perspectives';
      toast.error('Choose a perspective for every row.');
      return false;
    }
    if (usesPerspectives.value && Math.abs(totalPerspectiveWeight.value - 100) > 0.01) {
      activeTab.value = 'perspectives';
      toast.error(`Perspective weights must total 100% before submitting (currently ${totalPerspectiveWeight.value}%).`);
      return false;
    }
    const nonEmptyObjectives = objectiveRows.value.filter((o) => o.name.trim());
    if (nonEmptyObjectives.length === 0) {
      activeTab.value = 'objectives';
      toast.error('Add at least one objective before submitting.');
      return false;
    }
    if (Math.abs(totalObjectiveWeight.value - 100) > 0.01) {
      activeTab.value = 'objectives';
      toast.error(`Objective weights must total 100% before submitting (currently ${totalObjectiveWeight.value}%).`);
      return false;
    }
    for (const section of childSections.value) {
      const pCode = section.parent_code.trim();
      if (!pCode) continue;
      const children = section.rows.filter((c) => c.name.trim());
      if (children.length > 0) {
        const childTotal = Number(
          children.reduce((sum, r) => sum + (Number(r.weight_percent) || 0), 0).toFixed(2)
        );
        if (Math.abs(childTotal - 100) > 0.01) {
          activeTab.value = 'objectives';
          toast.error(
            `Child objectives under ${pCode} must total 100% before submitting (currently ${childTotal}%).`
          );
          return false;
        }
      }
    }
    const nonEmptyMeasures = measureRows.value.filter((m) => m.name.trim());
    if (nonEmptyMeasures.length === 0) {
      activeTab.value = 'measures';
      toast.error('Add at least one measure before submitting.');
      return false;
    }
    if (nonEmptyMeasures.some((m) => String(m.target_value) === '')) {
      activeTab.value = 'measures';
      toast.error('Enter a target for every measure.');
      return false;
    }
    const disordered = nonEmptyMeasures.find(isOutOfOrder);
    if (disordered) {
      activeTab.value = 'measures';
      toast.error(`Check threshold, target, and stretch on ${disordered.name.trim()}.`);
      return false;
    }
    if (Math.abs(totalMeasureWeight.value - 100) > 0.01) {
      activeTab.value = 'measures';
      toast.error(`Non-bonus measure weights must total 100% before submitting (currently ${totalMeasureWeight.value}%).`);
      return false;
    }
  }

  return true;
}

function persistScorecard(asDraft: boolean) {
  if (!validateHeader(asDraft)) return;

  const subj = selectedLevel.value?.subject;
  const emp = subj === 'employee'
    ? pmsEmployeesCatalog.find((e) => String(e.id) === form.employee_id) || null
    : null;
  const team = subj === 'team'
    ? pmsTeamsCatalog.find((t) => String(t.id) === form.performance_team_id) || null
    : null;

  const resolvedOrgUnitId =
    subj === 'organization_unit'
      ? Number(form.organization_unit_id)
      : subj === 'employee'
      ? emp?.organization_unit_id ?? null
      : subj === 'team'
      ? team?.organization_unit_id ?? null
      : null;

  const targetState = asDraft ? 'draft' : 'submitted';
  let cardId: number;
  let cardCode: string;

  if (isEditMode.value && sourceScorecard.value && sourceScorecard.value.scorecard_state !== 'returned') {
    const existing = sourceScorecard.value;
    cardId = existing.id;
    cardCode = existing.code;
    existing.name = form.name.trim();
    existing.entity_id = Number(form.entity_id);
    existing.performance_period_id = Number(form.performance_period_id);
    existing.scorecard_level_id = Number(form.scorecard_level_id);
    existing.parent_id = form.parent_id ? Number(form.parent_id) : null;
    existing.organization_unit_id = resolvedOrgUnitId;
    existing.employee_id = subj === 'employee' ? Number(form.employee_id) : null;
    existing.job_position_id = emp?.job_position_id ?? null;
    existing.performance_team_id = subj === 'team' ? Number(form.performance_team_id) : null;
    existing.committee_id = subj === 'committee' ? Number(form.committee_id) : null;
    existing.strategic_initiative_id =
      subj === 'initiative' ? Number(form.strategic_initiative_id) : null;
    existing.strategic_theme_id =
      subj === 'strategic_theme' ? Number(form.strategic_theme_id) : null;
    existing.supervisor_employee_id = form.supervisor_employee_id
      ? Number(form.supervisor_employee_id)
      : null;
    existing.evaluation_scheme_id = form.evaluation_scheme_id
      ? Number(form.evaluation_scheme_id)
      : null;
    existing.performance_form_template_id = form.performance_form_template_id
      ? Number(form.performance_form_template_id)
      : null;
    existing.monitoring_modality = stripRichHtml(form.monitoring_modality) || null;
    existing.scorecard_state = targetState;
    existing.revision_reason = stripRichHtml(form.revision_reason) || existing.revision_reason;
    existing.logs.unshift({
      id: Date.now(),
      category: 'workflow',
      actor: 'Marta Tadesse',
      action: asDraft ? `saved draft changes on ${cardCode}.` : `submitted ${cardCode} for approval.`,
      changed_at: todayIso()
    });
  } else {
    // New scorecard OR new version (returned plan resubmitted or mid-period revision per SQL lines 2080-2081)
    cardId = Math.max(0, ...scorecardsStore.value.map((s) => s.id)) + 1;
    const isNewVersion = isReviseMode.value || sourceScorecard.value?.scorecard_state === 'returned';
    cardCode = isNewVersion && sourceScorecard.value
      ? sourceScorecard.value.code
      : generateScorecardCode(Number(form.performance_period_id));
    // A cancelled plan keeps its version number, so its replacement takes the next one.
    const nextVersion =
      Math.max(
        isNewVersion && sourceScorecard.value ? sourceScorecard.value.version : 0,
        ...sameSubjectCards.value.map((card) => card.version)
      ) + 1;

    scorecardsStore.value.unshift({
      id: cardId,
      code: cardCode,
      name: form.name.trim(),
      entity_id: Number(form.entity_id),
      performance_period_id: Number(form.performance_period_id),
      scorecard_level_id: Number(form.scorecard_level_id),
      strategic_plan_id: selectedPeriod.value?.strategic_plan_id ?? null,
      parent_id: form.parent_id ? Number(form.parent_id) : null,
      organization_unit_id: resolvedOrgUnitId,
      committee_id: subj === 'committee' ? Number(form.committee_id) : null,
      performance_team_id: subj === 'team' ? Number(form.performance_team_id) : null,
      strategic_initiative_id: subj === 'initiative' ? Number(form.strategic_initiative_id) : null,
      strategic_theme_id: subj === 'strategic_theme' ? Number(form.strategic_theme_id) : null,
      employee_id: subj === 'employee' ? Number(form.employee_id) : null,
      job_position_id: emp?.job_position_id ?? null,
      supervisor_employee_id: form.supervisor_employee_id
        ? Number(form.supervisor_employee_id)
        : null,
      evaluation_scheme_id: form.evaluation_scheme_id
        ? Number(form.evaluation_scheme_id)
        : null,
      scorecard_state: targetState,
      version: nextVersion,
      revised_from_id: isNewVersion && sourceScorecard.value ? sourceScorecard.value.id : null,
      revision_reason: isReviseMode.value ? stripRichHtml(form.revision_reason) || null : null,
      performance_form_template_id: form.performance_form_template_id
        ? Number(form.performance_form_template_id)
        : null,
      plan_adequacy: 'not_checked',
      adequacy_note: null,
      adequacy_checked_at: null,
      adequacy_checked_by_employee_id: null,
      monitoring_modality: stripRichHtml(form.monitoring_modality) || null,
      locked_at: null,
      locked_by_employee_id: null,
      reviewed_by_employee_id: null,
      reviewed_at: null,
      returned_reason: null,
      approved_by_employee_id: null,
      approved_at: null,
      state: 'active',
      logs: [
        {
          id: Date.now(),
          category: isNewVersion ? 'revision' : 'workflow',
          actor: 'Marta Tadesse',
          action: asDraft
            ? `saved ${cardCode} (v${nextVersion}) as Draft.`
            : `submitted ${cardCode} (v${nextVersion}) for adequacy check and approval.`,
          changed_at: todayIso()
        }
      ]
    });
  }

  const savedCard = scorecardsStore.value.find((c) => c.id === cardId);
  if (!asDraft && savedCard) retireReturnedVersion(savedCard);

  // Rows are updated in place so values this form does not show (threshold, stretch,
  // description, targets, links) survive a save.
  const sourceCardId = sourceScorecard.value?.id ?? null;
  const keepIds = sourceCardId === cardId;
  const previousPersps = sourceCardId ? [...getScorecardPerspectives(sourceCardId)] : [];
  const previousObjs = sourceCardId ? [...getScorecardObjectives(sourceCardId)] : [];
  const previousMeas = sourceCardId ? [...getScorecardMeasures(sourceCardId)] : [];
  const objectiveIdMap = new Map<number, number>();
  const measureIdMap = new Map<number, number>();
  const nextIdAfter = (rows: Array<{ id: number }>) => Math.max(0, ...rows.map((r) => r.id)) + 1;
  let nextPerspId = nextIdAfter(scorecardPerspectivesStore.value);
  let nextObjId = nextIdAfter(scorecardObjectivesStore.value);
  let nextMeasId = nextIdAfter(scorecardMeasuresStore.value);

  // Persist child Perspectives
  scorecardPerspectivesStore.value = scorecardPerspectivesStore.value.filter(
    (p) => p.scorecard_id !== cardId
  );
  const perspRecordIdByRefId = new Map<string, number>();
  if (usesPerspectives.value) {
    perspectiveRows.value.filter((p) => p.perspective_id).forEach((p, idx) => {
      const prev = previousPersps.find((x) => x.id === p.id);
      const recId = keepIds && prev ? prev.id : nextPerspId++;
      perspRecordIdByRefId.set(p.perspective_id, recId);
      scorecardPerspectivesStore.value.push({
        id: recId,
        scorecard_id: cardId,
        perspective_id: Number(p.perspective_id),
        weight_percent: Number(p.weight_percent) || 0,
        order: idx + 1
      });
    });
  }

  // Persist child Objectives & Measures
  const oldObjIds = new Set(
    scorecardObjectivesStore.value.filter((o) => o.scorecard_id === cardId).map((o) => o.id)
  );
  scorecardMeasuresStore.value = scorecardMeasuresStore.value.filter(
    (m) => !oldObjIds.has(m.scorecard_objective_id)
  );
  scorecardObjectivesStore.value = scorecardObjectivesStore.value.filter(
    (o) => o.scorecard_id !== cardId
  );

  const objIdByCode = new Map<string, number>();
  objectiveRows.value
    .filter((o) => o.name.trim() || asDraft)
    .forEach((o, idx) => {
      const prev = previousObjs.find((x) => x.id === o.id);
      const recId = keepIds && prev ? prev.id : nextObjId++;
      if (prev) objectiveIdMap.set(prev.id, recId);
      const code = o.code.trim() || `OBJ-${idx + 1}`;
      objIdByCode.set(code, recId);
      scorecardObjectivesStore.value.push({
        id: recId,
        scorecard_id: cardId,
        scorecard_perspective_id: o.perspective_id
          ? perspRecordIdByRefId.get(o.perspective_id) ?? null
          : null,
        parent_id: null,
        objective_level_id: prev?.objective_level_id ?? objectiveLevelIdFor(pinnedFramework.value.id, 1),
        code,
        name: o.name.trim() || `Draft Objective ${idx + 1}`,
        statement: o.statement.trim(),
        weight_percent: Number(o.weight_percent) || 0,
        absolute_weight_percent: Number(o.weight_percent) || 0,
        rollup_method: o.rollup_method || 'average',
        realignment_required: prev?.realignment_required ?? false,
        realignment_note: prev?.realignment_note ?? null,
        origin: o.origin,
        assigned_by_employee_id:
          o.origin === 'unplanned_assignment' && o.assigned_by_employee_id
            ? Number(o.assigned_by_employee_id)
            : null,
        committee_id:
          o.origin === 'committee_work' && o.committee_id ? Number(o.committee_id) : null,
        evaluation_scheme_component_id: o.evaluation_scheme_component_id
          ? Number(o.evaluation_scheme_component_id)
          : null,
        is_mandatory: o.is_mandatory,
        order: idx + 1
      });
    });

  // Persist child objectives from each parent section card
  childSections.value.forEach((section) => {
    const parentCode = section.parent_code.trim();
    if (!parentCode) return;
    const parentRecId = objIdByCode.get(parentCode);
    if (!parentRecId) return;
    const parentRow = objectiveRows.value.find((o) => o.code.trim() === parentCode);
    const parentWeight = Number(parentRow?.weight_percent) || 0;
    section.rows
      .filter((c) => c.name.trim() || asDraft)
      .forEach((c, cIdx) => {
        const prev = previousObjs.find((x) => x.id === c.id);
        const recId = keepIds && prev ? prev.id : nextObjId++;
        if (prev) objectiveIdMap.set(prev.id, recId);
        const childCode = c.code.trim() || `${parentCode}.${cIdx + 1}`;
        const childWeight = Number(c.weight_percent) || 0;
        objIdByCode.set(childCode, recId);
        scorecardObjectivesStore.value.push({
          id: recId,
          scorecard_id: cardId,
          scorecard_perspective_id: c.perspective_id
            ? perspRecordIdByRefId.get(c.perspective_id) ?? null
            : null,
          parent_id: parentRecId,
          objective_level_id: prev?.objective_level_id ?? objectiveLevelIdFor(pinnedFramework.value.id, 2),
          code: childCode,
          name: c.name.trim() || `Draft Child Objective ${cIdx + 1}`,
          statement: c.statement.trim(),
          weight_percent: childWeight,
          absolute_weight_percent: Number(((parentWeight * childWeight) / 100).toFixed(2)),
          rollup_method: c.rollup_method || 'average',
          realignment_required: prev?.realignment_required ?? false,
          realignment_note: prev?.realignment_note ?? null,
          origin: c.origin,
          assigned_by_employee_id:
            c.origin === 'unplanned_assignment' && c.assigned_by_employee_id
              ? Number(c.assigned_by_employee_id)
              : null,
          committee_id:
            c.origin === 'committee_work' && c.committee_id ? Number(c.committee_id) : null,
          evaluation_scheme_component_id: c.evaluation_scheme_component_id
            ? Number(c.evaluation_scheme_component_id)
            : null,
          is_mandatory: c.is_mandatory,
          order: cIdx + 1
        });
      });
  });

  const fallbackObjId = Array.from(objIdByCode.values())[0] || nextObjId;
  const recIdByRowId = new Map<string, number>();
  measureRows.value
    .filter((m) => m.name.trim() || asDraft)
    .forEach((m, idx) => {
      const prev = previousMeas.find((x) => x.id === m.id);
      const recId = keepIds && prev ? prev.id : nextMeasId++;
      if (prev) measureIdMap.set(prev.id, recId);
      recIdByRowId.set(String(m.id), recId);
      scorecardMeasuresStore.value.push({
        id: recId,
        scorecard_objective_id: objIdByCode.get(m.objective_code) ?? fallbackObjId,
        measure_id: m.measure_id ? Number(m.measure_id) : null,
        name: m.name.trim() || `Draft Indicator ${idx + 1}`,
        description: prev?.description ?? '',
        unit: m.unit as MeasureUnitType,
        polarity: m.polarity as MeasurePolarity,
        scoring_method: m.scoring_method as MeasureScoringMethod,
        frequency: m.frequency as MeasureFrequency,
        parent_scorecard_measure_id: prev?.parent_scorecard_measure_id ?? null,
        weight_percent: Number(m.weight_percent) || 0,
        baseline_value:
          prev?.baseline_value === null && !Number(m.baseline_value) ? null : Number(m.baseline_value) || 0,
        target_operator:
          prev && prev.polarity === m.polarity
            ? prev.target_operator
            : m.polarity === 'lower_is_better'
              ? 'at_most'
              : 'at_least',
        target_value: Number(m.target_value) || 0,
        threshold_value: hasValue(m.threshold_value) ? Number(m.threshold_value) : null,
        stretch_value: hasValue(m.stretch_value) ? Number(m.stretch_value) : null,
        target_text: prev?.target_text ?? null,
        rollup_relation: m.rollup_relation,
        excluded_from_rollup:
          prev && prev.rollup_relation === m.rollup_relation
            ? prev.excluded_from_rollup
            : m.rollup_relation === 'supporting',
        requires_evidence: m.requires_evidence,
        is_bonus: m.is_bonus,
        remark: m.remark.trim() || null,
        order: idx + 1
      });
    });

  if (keepIds) {
    const gone = <T extends { id: number }>(rows: T[], kept: Map<number, number>) =>
      new Set(rows.filter((r) => !kept.has(r.id)).map((r) => r.id));
    removeScorecardChildren(gone(previousObjs, objectiveIdMap), gone(previousMeas, measureIdMap));
  } else {
    carryOverScorecardChildren(objectiveIdMap, measureIdMap);
  }

  // The form is the source of truth for targets and standards of the rows it saved
  const savedMeasureIds = new Set(recIdByRowId.values());
  const otherTargets = scorecardMeasureTargetsStore.value.filter(
    (t) => !savedMeasureIds.has(t.scorecard_measure_id)
  );
  let nextTargetId = nextIdAfter(scorecardMeasureTargetsStore.value);
  scorecardMeasureTargetsStore.value = [
    ...otherTargets,
    ...targetRows.value
      .filter((t) => recIdByRowId.has(t.measure_row_id))
      .map((t) => ({
        id: nextTargetId++,
        scorecard_measure_id: recIdByRowId.get(t.measure_row_id) as number,
        bucket: t.bucket as TargetBucket,
        bucket_start: t.bucket_start,
        bucket_end: t.bucket_end,
        target_value: Number(t.target_value),
        is_cumulative: t.is_cumulative
      }))
  ];
  const otherStandards = scorecardMeasureStandardsStore.value.filter(
    (r) => !savedMeasureIds.has(r.scorecard_measure_id)
  );
  let nextStandardId = nextIdAfter(scorecardMeasureStandardsStore.value);
  scorecardMeasureStandardsStore.value = [
    ...otherStandards,
    ...standardRows.value
      .filter((s) => recIdByRowId.has(s.measure_row_id))
      .map((s) => {
        const point = achievementPoints.value.find((p) => String(p.id) === s.rating_scale_point_id);
        return {
          id: nextStandardId++,
          scorecard_measure_id: recIdByRowId.get(s.measure_row_id) as number,
          level_label: point?.name ?? '',
          level_points: point?.value ?? 0,
          min_value: hasValue(s.min_value) ? Number(s.min_value) : null,
          max_value: hasValue(s.max_value) ? Number(s.max_value) : null,
          standard_text: s.standard_text.trim() || null,
          order: point?.order ?? 1
        };
      })
  ];

  // Seed pending workflow approval step when submitted
  if (!asDraft) {
    scorecardApprovalsStore.value = scorecardApprovalsStore.value.filter(
      (a) => a.scorecard_id !== cardId
    );
    const sup = pmsEmployeesCatalog.find((e) => String(e.id) === form.supervisor_employee_id);
    scorecardApprovalsStore.value.push({
      id: Date.now(),
      scorecard_id: cardId,
      step_order: 1,
      step_name: 'Supervisor Adequacy & Plan Approval',
      approver_name: sup ? sup.name : 'Plan Approval Committee',
      approver_role: sup ? sup.title : 'Approving Authority',
      approval_state: 'pending',
      approved_at: null,
      remarks: null
    });
  }

  isHydrating.value = true;
  isDraft.value = asDraft;
  isSaved.value = true;
  nextTick(() => {
    isHydrating.value = false;
  });

  toast.success(
    asDraft ? `Saved ${cardCode} as Draft.` : `Submitted ${cardCode} for approval.`
  );
  router.push('/pms/scorecards');
}
</script>

<template>
  <div class="create-page">
    <!-- Transparent Canvas Top Bar -->
    <div class="create-header-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="isDraft" />
        </template>
      </AppBreadcrumb>

      <div class="header-actions">
        <BaseDropdownMenu :items="topMoreMenuItems" align="right" minWidth="184px">
          <template #trigger="{ toggle }">
            <AppButton
              variant="secondary-gray"
              size="md"
              :iconOnly="true"
              aria-label="More save options"
              @click="toggle"
            >
              <MoreVertical :size="18" />
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <FormClearUndoButton
          v-if="!isReviseMode"
          :is-undo="canUndo"
          size="md"
          @clear="clearForm"
          @undo="undoChanges"
        />

        <AppButton variant="primary" size="md" @click="persistScorecard(false)">
          Submit
        </AppButton>
      </div>
    </div>

    <div class="tabs-row">
      <BaseTabs v-model="activeTab" :tabs="tabs" type="rounded" :showCount="true" />
    </div>

    <!-- TAB 1: SCORECARD DETAILS (Zero Section Titles, Strict 3-Column Grid) -->
    <div v-if="activeTab === 'details'" class="form-stack">
      <section class="form-card">
        <BaseAlert
          v-if="isReviseMode && sourceScorecard"
          type="subtle"
          status="info"
          :title="`Create Version v${sourceScorecard.version + 1} (${sourceScorecard.code})`"
          description="The current version stays in effect until this one is locked. Its history is kept."
        >
          <template #title-badge>
            <BaseBadge color="blue" size="sm">Version v{{ sourceScorecard.version + 1 }}</BaseBadge>
          </template>
        </BaseAlert>

        <BaseAlert
          v-if="duplicateCard"
          type="subtle"
          status="warning"
          title="Scorecard Already Exists"
          :description="`${duplicateCard.code} (${duplicateCard.name}) already covers this level and subject for the period.`"
        >
          <template #button>
            <AppButton
              variant="secondary-gray"
              size="md"
              @click="router.push(`/pms/scorecards/${duplicateCard.id}`)"
            >
              Open Scorecard
            </AppButton>
          </template>
        </BaseAlert>

        <div class="form-grid-3">
          <!-- Row 1: Entity-First Cascading Order -->
          <FormEntitySelect
            v-model="form.entity_id"
            label="Entity"
            placeholder="Select Entity"
            :options="entityOptions"
            :error="fieldErrors.entity_id"
            :teleport="true"
            required
            @update:model-value="onEntityChanged"
          />

          <FormInput
            v-model="form.name"
            label="Title"
            :error="fieldErrors.name"
            required
            @update:model-value="clearFieldError('name')"
          />

          <FormSelect
            v-model="form.performance_period_id"
            label="Period"
            placeholder="Select Period"
            :options="periodOptions"
            :error="fieldErrors.performance_period_id"
            :teleport="true"
            required
            @update:model-value="onPeriodChanged"
          />

          <!-- Row 2: Scorecard Level, Dynamic Subject Picker (All 6 Subjects), Parent -->
          <FormSelect
            v-model="form.scorecard_level_id"
            label="Level"
            placeholder="Select Level"
            :options="levelOptions"
            :error="fieldErrors.scorecard_level_id"
            :teleport="true"
            required
            @update:model-value="clearFieldError('scorecard_level_id'); clearFieldError('subject')"
          />

          <FormSelect
            v-if="!selectedLevel"
            model-value=""
            label="Subject"
            placeholder="Select Subject"
            :options="[]"
            disabled
          />
          <FormInput
            v-else-if="selectedLevel.subject === 'entity'"
            :model-value="getEntityById(Number(form.entity_id))?.name || 'Selected Entity'"
            label="Subject"
            disabled
          />
          <FormSelect
            v-else-if="selectedLevel.subject === 'organization_unit'"
            v-model="form.organization_unit_id"
            label="Unit"
            placeholder="Select Unit"
            :options="orgUnitOptions"
            :error="fieldErrors.subject"
            :teleport="true"
            required
            @update:model-value="clearFieldError('subject')"
          />
          <FormSelect
            v-else-if="selectedLevel.subject === 'employee'"
            v-model="form.employee_id"
            label="Employee"
            placeholder="Select Employee"
            :options="employeeOptions"
            :error="fieldErrors.subject"
            :searchable="true"
            :teleport="true"
            required
            @update:model-value="onEmployeeSubjectChanged"
          />
          <FormSelect
            v-else-if="selectedLevel.subject === 'team'"
            v-model="form.performance_team_id"
            label="Team"
            placeholder="Select Team"
            :options="teamOptions"
            :error="fieldErrors.subject"
            :teleport="true"
            required
            @update:model-value="clearFieldError('subject')"
          />
          <FormSelect
            v-else-if="selectedLevel.subject === 'committee'"
            v-model="form.committee_id"
            label="Committee"
            placeholder="Select Committee"
            :options="committeeOptions"
            :error="fieldErrors.subject"
            :teleport="true"
            required
            @update:model-value="clearFieldError('subject')"
          />
          <FormSelect
            v-else-if="selectedLevel.subject === 'initiative'"
            v-model="form.strategic_initiative_id"
            label="Initiative"
            placeholder="Select Initiative"
            :options="initiativeOptions"
            :error="fieldErrors.subject"
            :teleport="true"
            required
            @update:model-value="clearFieldError('subject')"
          />
          <FormSelect
            v-else
            v-model="form.strategic_theme_id"
            label="Theme"
            placeholder="Select Theme"
            :options="themeOptions"
            :error="fieldErrors.subject"
            :teleport="true"
            required
            @update:model-value="clearFieldError('subject')"
          />

          <FormSelect
            v-model="form.parent_id"
            label="Parent"
            placeholder="Select Scorecard"
            :options="parentScorecardOptions"
            :clearable="true"
            :teleport="true"
          />

          <!-- Row 3: Governance & Print Template -->
          <FormSelect
            v-model="form.supervisor_employee_id"
            label="Supervisor"
            placeholder="Select Supervisor"
            :options="supervisorOptions"
            :searchable="true"
            :clearable="true"
            :teleport="true"
          />

          <FormSelect
            v-model="form.evaluation_scheme_id"
            label="Scheme"
            placeholder="Select Scheme"
            :options="schemeOptions"
            :clearable="true"
            :teleport="true"
          />

          <FormSelect
            v-model="form.performance_form_template_id"
            label="Template"
            placeholder="Select Template"
            :options="templateOptions"
            :clearable="true"
            :teleport="true"
          />
        </div>
      </section>

      <!-- Mid-Period Revision Reason (Required only when isReviseMode) -->
      <section v-if="isReviseMode" class="form-card">
        <FormRichText
          v-model="form.revision_reason"
          label="Revision Reason"
          required
          :error="fieldErrors.revision_reason"
          placeholder=""
          :max-length="5000"
          @update:model-value="clearFieldError('revision_reason')"
        />
      </section>

      <!-- Collapsed-by-Default Monitoring Narrative -->
      <BaseCollapsible title="Monitoring" :default-open="false" radius="lg">
        <FormRichText
          v-model="form.monitoring_modality"
          placeholder=""
          :max-length="5000"
        />
      </BaseCollapsible>
    </div>

    <!-- TAB 2: PERSPECTIVES (ScorecardPerspective DynamicSubTable) -->
    <section v-else-if="activeTab === 'perspectives'" class="subtable-card">
      <div class="subtable-header-row">
        <div class="subtable-heading">
          <h3 class="subtable-title">Perspectives</h3>
          <p class="subtable-subtitle">
            Allocate weights across the pinned framework perspectives within their statutory ranges.
          </p>
        </div>
        <div class="subtable-stat-outline">
          <span class="subtable-stat-label">Total Weight</span>
          <span class="subtable-stat-value tabular-nums">{{ totalPerspectiveWeight }}%</span>
        </div>
      </div>

      <BaseAlert
        v-if="perspectiveRows.length > 0 && Math.abs(totalPerspectiveWeight - 100) > 0.01"
        type="subtle"
        status="warning"
        :title="`Perspective Weight Gap (${totalPerspectiveWeight}% / 100%)`"
        description="Drafts may be saved with incomplete weights, but perspective weights must total 100% before submitting."
      >
        <template #title-badge>
          <BaseBadge color="warning" size="sm">
            Gap {{ (100 - totalPerspectiveWeight).toFixed(1) }}%
          </BaseBadge>
        </template>
      </BaseAlert>

      <BaseAlert
        v-else-if="selectedLevel?.perspectives_locked"
        type="subtle"
        status="info"
        title="Locked Perspective Weights"
        description="This scorecard tier inherits locked institutional perspective weights from the framework."
      >
        <template #title-badge>
          <BaseBadge color="blue" size="sm">Locked Tier</BaseBadge>
        </template>
      </BaseAlert>

      <DynamicSubTable
        v-model="perspectiveRows"
        :columns="perspectiveColumns"
        entityName="Perspective"
        entityNamePlural="Perspectives"
        :canAddRow="!selectedLevel?.perspectives_locked"
        :canDelete="!selectedLevel?.perspectives_locked"
        :newRowFactory="createDefaultPerspectiveRow"
      >
        <template #expand-modal="{ row, getRowOptions }">
          <div class="modal-grid-2">
            <FormSelect
              v-model="row.perspective_id"
              label="Perspective"
              placeholder="Select Perspective"
              :options="getRowOptions('perspective_id')"
              :disabled="Boolean(selectedLevel?.perspectives_locked)"
              :teleport="true"
              required
            />
            <FormInput
              v-model="row.weight_percent"
              type="number"
              label="Weight (%)"
              :disabled="Boolean(selectedLevel?.perspectives_locked)"
              required
            />
          </div>
        </template>
      </DynamicSubTable>
    </section>

    <!-- TAB 3: OBJECTIVES (Top-level Objectives + Optional Child Objectives) -->
    <div v-else-if="activeTab === 'objectives'" class="form-stack">
      <section class="subtable-card">
        <div class="subtable-header-row">
          <div class="subtable-heading">
            <h3 class="subtable-title">Objectives</h3>
            <p class="subtable-subtitle">
              Define top-level cascaded, committee, or operational goals and distribute 100% objective weight.
            </p>
          </div>
          <div class="subtable-stat-outline">
            <span class="subtable-stat-label">Total Weight</span>
            <span class="subtable-stat-value tabular-nums">{{ totalObjectiveWeight }}%</span>
          </div>
        </div>

        <BaseAlert
          v-if="objectiveRows.length > 0 && Math.abs(totalObjectiveWeight - 100) > 0.01"
          type="subtle"
          status="warning"
          :title="`Objective Weight Gap (${totalObjectiveWeight}% / 100%)`"
          description="Drafts may be saved incomplete, but objective weights must reconcile to 100% on submission."
        >
          <template #title-badge>
            <BaseBadge color="warning" size="sm">
              Gap {{ (100 - totalObjectiveWeight).toFixed(1) }}%
            </BaseBadge>
          </template>
        </BaseAlert>

        <DynamicSubTable
          v-model="objectiveRows"
          :columns="objectiveColumns"
          entityName="Objective"
          entityNamePlural="Objectives"
          :newRowFactory="createDefaultObjectiveRow"
          :is-row-locked="isObjectiveLockedByChildren"
          row-locked-title="Remove its child objective section first to delete this objective."
        >
          <template #expand-modal="{ row }">
            <div class="modal-form-stack">
              <div class="modal-grid-2">
                <FormInput v-model="row.name" label="Objective" required />
                <FormSelect
                  v-if="usesPerspectives"
                  v-model="row.perspective_id"
                  label="Perspective"
                  placeholder="Select Perspective"
                  :options="perspectiveSelectOptions"
                  :teleport="true"
                />
                <FormSelect
                  v-model="row.origin"
                  label="Origin"
                  placeholder="Select Origin"
                  :options="objectiveOriginOptions"
                  :teleport="true"
                />
                <FormSelect
                  v-if="row.origin === 'unplanned_assignment'"
                  v-model="row.assigned_by_employee_id"
                  label="Assigned By"
                  placeholder="Select Employee"
                  :options="employeeOptions"
                  :searchable="true"
                  :clearable="true"
                  :teleport="true"
                />
                <FormSelect
                  v-if="row.origin === 'committee_work'"
                  v-model="row.committee_id"
                  label="Committee"
                  placeholder="Select Committee"
                  :options="committeeOptions"
                  :clearable="true"
                  :teleport="true"
                />
                <FormSelect
                  v-model="row.rollup_method"
                  label="Rollup Method"
                  placeholder="Select Method"
                  :options="rollupMethodOptions"
                  :teleport="true"
                />
                <FormSelect
                  v-if="schemeComponentOptions.length > 0"
                  v-model="row.evaluation_scheme_component_id"
                  label="Scheme Component"
                  placeholder="Select Component"
                  :options="schemeComponentOptions"
                  :clearable="true"
                  :teleport="true"
                />
                <FormInput
                  v-model="row.weight_percent"
                  type="number"
                  label="Weight (%)"
                  required
                />
              </div>

              <FormCheckbox
                v-model="row.is_mandatory"
                label="Mandatory Objective"
                description="Pushed to scorecards at this tier and cannot be removed."
              />

              <FormTextarea
                v-model="row.statement"
                label="Statement"
                :rows="3"
              />
            </div>
          </template>
        </DynamicSubTable>
      </section>

      <BaseCollapsible
        v-for="(section, idx) in childSections"
        :key="section.id"
        v-model="section.isOpen"
        :title="getSectionTitle(section, idx)"
        chevron-position="inline"
        :default-open="Boolean(section.isOpen)"
        radius="lg"
      >
        <template #header-right>
          <div class="child-section-header-actions" @click.stop>
            <div class="subtable-stat-outline">
              <span class="subtable-stat-label">Total Weight</span>
              <span class="subtable-stat-value tabular-nums">{{ getSectionTotalWeight(section) }}%</span>
            </div>
            <BaseTooltip
              text="Remove child section"
              placement="top"
              theme="dark"
              :arrow="true"
            >
              <span
                role="button"
                tabindex="0"
                class="btn-delete-child-section"
                aria-label="Remove Child Section"
                @click.stop="removeChildSection(idx)"
                @keydown.enter.stop.prevent="removeChildSection(idx)"
                @keydown.space.stop.prevent="removeChildSection(idx)"
              >
                <Trash2 :size="16" />
              </span>
            </BaseTooltip>
          </div>
        </template>

        <div class="form-stack">
          <BaseAlert
            v-if="section.rows.length > 0 && Math.abs(getSectionTotalWeight(section) - 100) > 0.01"
            type="subtle"
            status="warning"
            :title="`Child Weight Gap (${getSectionTotalWeight(section)}% / 100%)`"
            description="Child objectives under this parent must reconcile to 100% on submission."
          >
            <template #title-badge>
              <BaseBadge color="warning" size="sm">
                Gap {{ (100 - getSectionTotalWeight(section)).toFixed(1) }}%
              </BaseBadge>
            </template>
          </BaseAlert>

          <DynamicSubTable
            :key="`${section.id}-${section.parent_code}`"
            v-model="section.rows"
            :columns="objectiveColumns"
            entityName="Child Objective"
            entityNamePlural="Child Objectives"
            :newRowFactory="() => createDefaultChildObjectiveRow(section.parent_code, section.rows)"
          >
            <template #expand-modal="{ row }">
              <div class="modal-form-stack">
                <div class="modal-grid-2">
                  <FormInput v-model="row.name" label="Objective" required />
                  <FormSelect
                    v-if="usesPerspectives"
                    v-model="row.perspective_id"
                    label="Perspective"
                    placeholder="Select Perspective"
                    :options="perspectiveSelectOptions"
                    :teleport="true"
                  />
                  <FormSelect
                    v-model="row.origin"
                    label="Origin"
                    placeholder="Select Origin"
                    :options="objectiveOriginOptions"
                    :teleport="true"
                  />
                  <FormSelect
                    v-if="row.origin === 'unplanned_assignment'"
                    v-model="row.assigned_by_employee_id"
                    label="Assigned By"
                    placeholder="Select Employee"
                    :options="employeeOptions"
                    :searchable="true"
                    :clearable="true"
                    :teleport="true"
                  />
                  <FormSelect
                    v-if="row.origin === 'committee_work'"
                    v-model="row.committee_id"
                    label="Committee"
                    placeholder="Select Committee"
                    :options="committeeOptions"
                    :clearable="true"
                    :teleport="true"
                  />
                  <FormSelect
                    v-model="row.rollup_method"
                    label="Rollup Method"
                    placeholder="Select Method"
                    :options="rollupMethodOptions"
                    :teleport="true"
                  />
                  <FormSelect
                    v-if="schemeComponentOptions.length > 0"
                    v-model="row.evaluation_scheme_component_id"
                    label="Scheme Component"
                    placeholder="Select Component"
                    :options="schemeComponentOptions"
                    :clearable="true"
                    :teleport="true"
                  />
                  <FormInput
                    v-model="row.weight_percent"
                    type="number"
                    label="Weight (%)"
                    required
                  />
                </div>

                <FormCheckbox
                  v-model="row.is_mandatory"
                  label="Mandatory Objective"
                  description="Pushed to scorecards at this tier and cannot be removed."
                />

                <FormTextarea
                  v-model="row.statement"
                  label="Statement"
                  :rows="3"
                />
              </div>
            </template>
          </DynamicSubTable>
        </div>
      </BaseCollapsible>

      <section class="add-child-card">
        <div class="subtable-heading">
          <h3 class="subtable-title">Child Objectives</h3>
          <p v-if="parentObjectiveOptions.length === 0" class="subtable-subtitle">
            Add at least one top-level objective above to start adding child objectives.
          </p>
          <p v-else-if="!canAddChildSection" class="subtable-subtitle">
            All top-level objectives already have a child objectives section.
          </p>
          <p v-else class="subtable-subtitle">
            Break down any top-level objective into weighted child objectives totaling 100%.
          </p>
        </div>
        <BaseTooltip
          v-if="addChildDisabledReason"
          :text="addChildDisabledReason"
          placement="top"
          theme="dark"
          :arrow="true"
        >
          <span class="tooltip-trigger-wrap">
            <BaseButton
              type="button"
              variant="secondary-gray"
              size="md"
              :disabled="true"
            >
              <Plus :size="16" />
              <span>Add Child</span>
            </BaseButton>
          </span>
        </BaseTooltip>
        <BaseButton
          v-else
          type="button"
          variant="secondary-gray"
          size="md"
          @click="openChildPickerModal"
        >
          <Plus :size="16" />
          <span>Add Child</span>
        </BaseButton>
      </section>

      <BaseModal
        v-model="isChildPickerOpen"
        title="Add Child"
        subtitle="Select one or more top-level objectives to add child tables for."
        size="sm"
      >
        <div class="child-picker-list">
          <div
            v-for="opt in availableParentsForPicker"
            :key="opt.value"
            class="child-picker-item"
          >
            <FormCheckbox
              :model-value="selectedPickerCodes.includes(opt.value)"
              :label="opt.label"
              @update:model-value="(val) => togglePickerCode(opt.value, Boolean(val))"
            />
          </div>
        </div>
        <template #footer>
          <BaseButton
            type="button"
            variant="secondary-gray"
            size="md"
            @click="isChildPickerOpen = false"
          >
            Cancel
          </BaseButton>
          <BaseButton
            type="button"
            variant="primary"
            size="md"
            :disabled="selectedPickerCodes.length === 0"
            @click="confirmAddChildSections"
          >
            Save
          </BaseButton>
        </template>
      </BaseModal>
    </div>

    <!-- TAB 4: MEASURES & TARGETS (ScorecardMeasure, its Targets and Standards) -->
    <div v-else class="form-stack">
    <section class="subtable-card">
      <div class="subtable-header-row">
        <div class="subtable-heading">
          <h3 class="subtable-title">Measures</h3>
          <p class="subtable-subtitle">
            Place dictionary KPIs or ad-hoc indicators under each objective with baseline, target, and weight.
          </p>
        </div>
        <div class="subtable-stat-outline">
          <span class="subtable-stat-label">Total Weight</span>
          <span class="subtable-stat-value tabular-nums">{{ totalMeasureWeight }}%</span>
        </div>
      </div>

      <BaseAlert
        v-if="measureRows.length > 0 && Math.abs(totalMeasureWeight - 100) > 0.01"
        type="subtle"
        status="warning"
        :title="`Measure Weight Gap (${totalMeasureWeight}% / 100%)`"
        description="Non-bonus measurement rows must reconcile to 100% before submitting the scorecard."
      >
        <template #title-badge>
          <BaseBadge color="warning" size="sm">
            Gap {{ (100 - totalMeasureWeight).toFixed(1) }}%
          </BaseBadge>
        </template>
      </BaseAlert>

      <DynamicSubTable
        v-model="measureRows"
        :columns="measureColumns"
        entityName="Measure"
        entityNamePlural="Measures"
        :newRowFactory="createDefaultMeasureRow"
      >
        <template #expand-modal="{ row }">
          <div class="modal-form-stack">
            <div class="modal-grid-2">
              <FormSelect
                v-model="row.objective_code"
                label="Objective"
                placeholder="Select Objective"
                :options="objectiveCodeOptions"
                :teleport="true"
                required
              />
              <FormSelect
                v-model="row.measure_id"
                label="Dictionary KPI"
                placeholder="Select Measure"
                :options="dictionaryMeasureOptions"
                :searchable="true"
                :clearable="true"
                :teleport="true"
                @update:model-value="(v) => onDictionaryMeasurePicked(row, v)"
              />
              <FormInput v-model="row.name" label="Measure" required />
              <FormSelect
                v-model="row.unit"
                label="Unit"
                placeholder="Select Unit"
                :options="measureUnitOptions"
                :teleport="true"
              />
              <FormSelect
                v-model="row.polarity"
                label="Polarity"
                placeholder="Select Polarity"
                :options="measurePolarityOptions"
                :teleport="true"
              />
              <FormSelect
                v-model="row.scoring_method"
                label="Method"
                placeholder="Select Method"
                :options="measureScoringOptions"
                :teleport="true"
              />
              <FormSelect
                v-model="row.frequency"
                label="Frequency"
                placeholder="Select Frequency"
                :options="measureFrequencyOptions"
                :teleport="true"
              />
              <FormSelect
                v-model="row.rollup_relation"
                label="Rollup"
                placeholder="Select Relation"
                :options="rollupRelationOptions"
                :teleport="true"
              />
              <FormInput v-model="row.baseline_value" type="number" label="Baseline" />
              <FormInput v-model="row.target_value" type="number" label="Target" required />
              <FormInput v-model="row.threshold_value" type="number" label="Threshold" />
              <FormInput v-model="row.stretch_value" type="number" label="Stretch" />
              <FormInput v-model="row.weight_percent" type="number" label="Weight (%)" required />
            </div>

            <div class="modal-checkbox-grid">
              <FormCheckbox
                v-model="row.requires_evidence"
                label="Requires Evidence"
                description="Readings must attach documentary proof before sign-off."
              />
              <FormCheckbox
                v-model="row.is_bonus"
                label="Bonus Measure"
                description="Weight sits outside the 100% total and adds capped bonus points."
              />
            </div>

            <FormTextarea
              v-model="row.remark"
              label="Remark"
              :rows="2"
            />
          </div>
        </template>
      </DynamicSubTable>
    </section>

    <section class="subtable-card">
      <div class="subtable-header-row">
        <div class="subtable-heading">
          <h3 class="subtable-title">Targets</h3>
          <p class="subtable-subtitle">
            Split a measure's target by quarter, month, or another window inside the period.
          </p>
        </div>
      </div>

      <DynamicSubTable
        v-model="targetRows"
        :columns="targetColumns"
        entityName="Target"
        entityNamePlural="Targets"
        :canAddRow="namedMeasureOptions.length > 0"
        :newRowFactory="createDefaultTargetRow"
      >
        <template #expand-modal="{ row, getRowOptions }">
          <div class="modal-form-stack">
            <div class="modal-grid-2">
              <FormSelect
                v-model="row.measure_row_id"
                label="Measure"
                placeholder="Select Measure"
                :options="namedMeasureOptions"
                :teleport="true"
                required
              />
              <FormSelect
                v-model="row.bucket"
                label="Bucket"
                placeholder="Select Bucket"
                :options="getRowOptions('bucket')"
                :teleport="true"
                required
              />
              <FormInput v-model="row.bucket_start" type="date" label="Start" required />
              <FormInput v-model="row.bucket_end" type="date" label="End" required />
              <FormInput v-model="row.target_value" type="number" label="Target" required />
            </div>
            <FormCheckbox
              v-model="row.is_cumulative"
              label="Cumulative"
              description="The target is a running total up to the end of this window."
            />
          </div>
        </template>
      </DynamicSubTable>
    </section>

    <section v-if="bandedMeasureOptions.length > 0 || standardRows.length > 0" class="subtable-card">
      <div class="subtable-header-row">
        <div class="subtable-heading">
          <h3 class="subtable-title">Standards</h3>
          <p class="subtable-subtitle">
            Set the value range or criteria that earns each level of a Banded measure.
          </p>
        </div>
      </div>

      <DynamicSubTable
        v-model="standardRows"
        :columns="standardColumns"
        entityName="Standard"
        entityNamePlural="Standards"
        :canAddRow="bandedMeasureOptions.length > 0"
        :newRowFactory="createDefaultStandardRow"
      />
    </section>
    </div>
  </div>
</template>

<style scoped>
.create-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  font-family: var(--qmt-font-family-sans);
}

.create-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: transparent;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.tabs-row {
  display: flex;
  align-items: center;
}

.form-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-card,
.subtable-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

.subtable-header-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.subtable-heading {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.subtable-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  line-height: 24px;
  color: var(--alias-color-text-secondary, #404040);
}

.subtable-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
}

/* Unified Top-Right White Outlined Stat Pill */
.subtable-stat-outline {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  padding: 6px 12px;
}

.subtable-stat-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.subtable-stat-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

.add-child-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 16px 24px;
}

.tooltip-trigger-wrap {
  display: inline-flex;
  cursor: not-allowed;
}

.child-section-header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.btn-delete-child-section {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
  transition: color 0.15s ease, background-color 0.15s ease;
}

.btn-delete-child-section:hover {
  color: var(--alias-color-icon-error, #e7000b);
  background-color: var(--alias-color-background-error-subtle, #ffe2e2);
}

.child-picker-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.child-picker-item {
  padding: 2px 0;
}

.modal-form-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.modal-checkbox-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px 16px;
}

@media (max-width: 900px) {
  .form-grid-3,
  .modal-grid-2,
  .modal-checkbox-grid {
    grid-template-columns: 1fr;
  }
}
</style>
