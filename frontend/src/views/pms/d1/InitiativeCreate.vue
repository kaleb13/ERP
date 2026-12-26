<script setup lang="ts">
import { computed, reactive, ref, watch, unref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Briefcase,
  Banknote,
  Target,
  Flag,
  Package,
  Users,
  Award,
  MoreVertical,
  Save
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../../components/common/ui/AppButton.vue';
import BaseAlert from '../../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../../components/common/ui/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs, { type BaseTabItem } from '../../../components/common/navigation/BaseTabs.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../../components/common/tables/DynamicSubTable.vue';
import FormCheckbox from '../../../components/common/forms/FormCheckbox.vue';
import FormClearUndoButton from '../../../components/common/forms/FormClearUndoButton.vue';
import FormEntitySelect from '../../../components/common/forms/FormEntitySelect.vue';
import FormInput from '../../../components/common/forms/FormInput.vue';
import FormRichText from '../../../components/common/forms/FormRichText.vue';
import FormSelect from '../../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../../components/common/forms/FormTextarea.vue';
import MoneyValue from '../../../components/common/ui/MoneyValue.vue';
import SaveStateBadge from '../../../components/common/ui/SaveStateBadge.vue';
import { useEditUndo } from '../../../composables/useEditUndo';
import { useToast } from '../../../composables/useToast';
import { ratingScalePointsStore } from '../ratingScaleData';
import {
  d1CommitteesCatalog,
  d1EmployeesCatalog,
  d1PositionsCatalog,
  d1UnitsCatalog,
  getD1EntityOptions,
  nextNumericId,
  stateFilterOptions
} from './d1Shared';
import { initiativeCriteriaStore } from './pmsFrameworkData';
import {
  currencyOptions,
  planAssessmentsStore,
  strategicObjectivesStore,
  strategicPlansStore
} from './strategyData';
import {
  measuresStore,
  initiativesStore,
  initiativeBudgetLinesStore,
  initiativeObjectiveLinksStore,
  initiativeMilestonesStore,
  initiativeRequirementsStore,
  initiativeResponsibilitiesStore,
  initiativeScoresStore,
  initiativeTypeOptions,
  initiativeOriginOptions,
  initiativeCutImpactOptions,
  budgetNatureOptions,
  milestoneStateOptions,
  requirementTypeOptions,
  responsibilityRoleOptions,
  responsibilityHolderTypeOptions,
  measureUnitOptions,
  getResponsibilityHolderType,
  type BudgetNature,
  type InitiativeCutImpact,
  type InitiativeOrigin,
  type InitiativeRequirementType,
  type InitiativeResponsibilityRole,
  type InitiativeType,
  type MilestoneState,
  type StrategicInitiativeRecord
} from './measuresData';
import { fieldProblems, focusProblemTarget, rowTargets, useProblemChecklist, type ChecklistProblem } from '../../../composables/useProblemChecklist';
import ProblemChecklist from '../../../components/common/feedback/ProblemChecklist.vue';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => editId.value !== null);
const existing = computed(() =>
  editId.value !== null ? initiativesStore.value.find((i) => i.id === editId.value) || null : null
);
const isTerminal = computed(() =>
  existing.value ? ['completed', 'cancelled', 'eliminated'].includes(existing.value.initiative_state) : false
);

type TabKey = 'details' | 'budget' | 'objectives' | 'milestones' | 'requirements' | 'responsibilities' | 'scores';
const activeTab = ref<TabKey>('details');
const isSaved = ref(false);
const isDraft = ref(false);
const isHydrating = ref(false);
const fieldErrors = reactive<Record<string, string>>({});

function defaultForm() {
  return {
    entity_id: '',
    name: '',
    strategic_plan_id: '',
    initiative_type: '' as InitiativeType | '',
    origin: '' as InitiativeOrigin | '',
    assessment_item_id: '',
    parent_id: '',
    start_date: '',
    end_date: '',
    currency: 'ETB',
    net_present_value: '',
    internal_rate_of_return: '',
    payback_months: '',
    net_fte_impact: '',
    cut_impact: '' as InitiativeCutImpact | '',
    scope: '',
    rationale: '',
    deliverables: '',
    dependencies: '',
    risks: '',
    internal_impact: '',
    external_impact: '',
    post_audit_note: '',
    decision_note: ''
  };
}

const form = reactive(defaultForm());

const makeBudgetRow = () => ({
  id: Date.now() + Math.random(),
  fiscal_year_start: '',
  budget_nature: '',
  requested_amount: '',
  approved_amount: '',
  spent_amount: '',
  currency: form.currency || 'ETB',
  note: '',
  state: 'active'
});

const makeObjectiveRow = () => ({
  id: Date.now() + Math.random(),
  strategic_objective_id: '',
  measure_id: '',
  impact_rating_scale_point_id: '',
  budget_share_percent: '',
  impact_note: '',
  state: 'active'
});

const makeMilestoneRow = (order = 1) => ({
  id: Date.now() + Math.random(),
  name: '',
  due_date: '',
  weight_percent: '',
  milestone_state: 'pending',
  responsible_employee_id: '',
  deliverable: '',
  order,
  state: 'active'
});

const makeRequirementRow = (order = 1) => ({
  id: Date.now() + Math.random(),
  requirement_type: '',
  name: '',
  needed_by: '',
  is_secured: false,
  quantity: '',
  unit: '',
  amount: '',
  currency: form.currency || 'ETB',
  employee_id: '',
  role: '',
  allocation_percent: '',
  organization_unit_id: '',
  committee_id: '',
  start_date: '',
  end_date: '',
  description: '',
  note: '',
  order,
  state: 'active'
});

const makeResponsibilityRow = () => ({
  id: Date.now() + Math.random(),
  role: 'implementing',
  holder_type: 'organization_unit',
  organization_unit_id: '',
  employee_id: '',
  job_position_id: '',
  committee_id: '',
  party_name: '',
  is_primary: true,
  effective_from: form.start_date || new Date().toISOString().slice(0, 10),
  effective_to: '',
  assignment_state: 'proposed',
  responsibility: '',
  decision_note: '',
  state: 'active'
});

const makeScoreRow = () => ({
  id: Date.now() + Math.random(),
  initiative_criterion_id: '',
  points: '',
  note: '',
  state: 'active'
});

const budgetRows = ref<Array<Record<string, any>>>([]);
const objectiveRows = ref<Array<Record<string, any>>>([]);
const milestoneRows = ref<Array<Record<string, any>>>([]);
const requirementRows = ref<Array<Record<string, any>>>([]);
const responsibilityRows = ref<Array<Record<string, any>>>([]);
const scoreRows = ref<Array<Record<string, any>>>([]);

const planOptions = computed(() =>
  strategicPlansStore.value.map((p) => ({ value: String(p.id), label: `${p.name} (${p.code})` }))
);
const parentInitiativeOptions = computed(() =>
  initiativesStore.value
    .filter((i) => i.id !== editId.value)
    .map((i) => ({ value: String(i.id), label: `${i.name} (${i.code})` }))
);
const assessmentOptions = computed(() =>
  planAssessmentsStore.value
    .filter((a) => !form.strategic_plan_id || String(a.strategic_plan_id) === form.strategic_plan_id)
    .map((a) => ({ value: String(a.id), label: a.title }))
);
const objectiveOptions = computed(() =>
  strategicObjectivesStore.value
    .filter((o) => !form.strategic_plan_id || String(o.strategic_plan_id) === form.strategic_plan_id)
    .map((o) => ({ value: String(o.id), label: `${o.name} (${o.code})` }))
);
const measureOptions = computed(() =>
  measuresStore.value.map((m) => ({ value: String(m.id), label: `${m.name} (${m.code})` }))
);
const hmlOptions = computed(() =>
  ratingScalePointsStore.value
    .filter((p) => p.rating_scale_id === 2)
    .sort((a, b) => a.order - b.order)
    .map((p) => ({ value: String(p.id), label: p.name }))
);
const criterionOptions = computed(() =>
  initiativeCriteriaStore
    .filter((c) => c.state === 1)
    .map((c) => ({ value: String(c.id), label: `${c.name} (${c.weight_percent}%)` }))
);
const employeeOptions = computed(() => d1EmployeesCatalog.map((e) => ({ value: String(e.id), label: e.name })));
const unitOptions = computed(() => d1UnitsCatalog.map((u) => ({ value: String(u.id), label: u.name })));
const positionOptions = computed(() => d1PositionsCatalog.map((p) => ({ value: String(p.id), label: p.name })));
const committeeOptions = computed(() => d1CommitteesCatalog.map((c) => ({ value: String(c.id), label: c.name })));
const assignStateOptions = [
  { value: 'proposed', label: 'Proposed' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' }
];

const totalRequestedBudget = computed(() =>
  budgetRows.value.reduce((sum, r) => sum + Number(r.requested_amount || 0), 0)
);
const hasLinkedObjective = computed(() => objectiveRows.value.some((r) => Boolean(r.strategic_objective_id)));
const totalWeightedScore = computed(() => {
  return (
    Math.round(
      scoreRows.value.reduce((sum, r) => {
        const crit = initiativeCriteriaStore.find((c) => String(c.id) === String(r.initiative_criterion_id));
        if (!crit || r.points === '') return sum;
        return sum + (Number(r.points) * crit.weight_percent) / 100;
      }, 0) * 1000
    ) / 1000
  );
});

const budgetCols: DynamicTableColumn[] = [
  { key: 'fiscal_year_start', label: 'Fiscal Year Start', type: 'date', width: '160px' },
  { key: 'budget_nature', label: 'Nature', type: 'select', options: budgetNatureOptions, width: '140px' },
  { key: 'requested_amount', label: 'Requested', type: 'number', min: 0, width: '160px' },
  { key: 'approved_amount', label: 'Approved', type: 'number', min: 0, width: '160px' }
];

const objectiveCols = computed<DynamicTableColumn[]>(() => [
  { key: 'strategic_objective_id', label: 'Objective', type: 'select', options: objectiveOptions.value, unique: true, minWidth: '240px' },
  { key: 'measure_id', label: 'Measure', type: 'select', options: measureOptions.value, width: '200px' },
  { key: 'impact_rating_scale_point_id', label: 'Impact', type: 'select', options: hmlOptions.value, width: '130px' },
  { key: 'budget_share_percent', label: 'Budget Share', type: 'number', unit: '%', min: 0, max: 100, width: '140px' }
]);

const milestoneCols = computed<DynamicTableColumn[]>(() => [
  { key: 'name', label: 'Milestone Name', type: 'text', minWidth: '240px' },
  { key: 'weight_percent', label: 'Weight', type: 'number', unit: '%', min: 0, max: 100, width: '120px' },
  { key: 'due_date', label: 'Due Date', type: 'date', width: '160px' },
  { key: 'milestone_state', label: 'Status', type: 'select', options: milestoneStateOptions, width: '140px' }
]);

const requirementCols: DynamicTableColumn[] = [
  { key: 'name', label: 'Requirement Name', type: 'text', minWidth: '220px' },
  { key: 'requirement_type', label: 'Type', type: 'select', options: requirementTypeOptions, width: '170px' },
  { key: 'needed_by', label: 'Needed By', type: 'date', width: '160px' },
  { key: 'is_secured', label: 'Secured', type: 'checkbox', width: '110px' }
];

const responsibilityCols = computed<DynamicTableColumn[]>(() => [
  { key: 'role', label: 'Role', type: 'select', options: responsibilityRoleOptions, width: '180px' },
  { key: 'holder_type', label: 'Holder Type', type: 'select', options: responsibilityHolderTypeOptions, width: '180px' },
  { key: 'holder', label: 'Holder', type: 'custom', minWidth: '220px' },
  ...(responsibilityRows.value.some((r) => r.holder_type === 'party')
    ? [
        {
          key: 'party_name',
          label: 'External Party Name',
          type: 'text' as const,
          minWidth: '200px',
          disabled: (row: Record<string, any>) => row.holder_type !== 'party'
        }
      ]
    : []),
  { key: 'is_primary', label: 'Primary', type: 'checkbox', width: '110px' },
  { key: 'assignment_state', label: 'Status', type: 'select', options: assignStateOptions, width: '130px' }
]);

const scoreCols = computed<DynamicTableColumn[]>(() => [
  { key: 'initiative_criterion_id', label: 'Criterion', type: 'select', options: criterionOptions.value, unique: true, minWidth: '260px' },
  { key: 'points', label: 'Points (0–10)', type: 'number', min: 0, max: 10, width: '150px' },
  { key: 'note', label: 'Note', type: 'text', minWidth: '220px' }
]);

const tabs = computed<BaseTabItem<TabKey>[]>(() => [
  { id: 'details', label: 'Details', icon: Briefcase },
  { id: 'budget', label: 'Budget', icon: Banknote, count: budgetRows.value.length },
  { id: 'objectives', label: 'Objectives', icon: Target, count: objectiveRows.value.length },
  { id: 'milestones', label: 'Milestones', icon: Flag, count: milestoneRows.value.length },
  { id: 'requirements', label: 'Requirements', icon: Package, count: requirementRows.value.length },
  { id: 'responsibilities', label: 'Responsibilities', icon: Users, count: responsibilityRows.value.length },
  { id: 'scores', label: 'Ranking', icon: Award, count: scoreRows.value.length }
]);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Initiatives', to: '/pms/initiatives' },
  { label: isEditMode.value ? `Edit ${existing.value?.name || 'Initiative'}` : 'Create Initiative' }
]);

const topMoreMenuItems = computed<DropdownMenuItem[]>(() => [
  { key: 'save-proposed', label: 'Save as Proposed', icon: Save, disabled: isTerminal.value, onClick: () => save(true) }
]);

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isDraft,
  isHydrating,
  captureState: () => ({
    form: { ...form },
    budget: JSON.parse(JSON.stringify(budgetRows.value)),
    objectives: JSON.parse(JSON.stringify(objectiveRows.value)),
    milestones: JSON.parse(JSON.stringify(milestoneRows.value)),
    requirements: JSON.parse(JSON.stringify(requirementRows.value)),
    responsibilities: JSON.parse(JSON.stringify(responsibilityRows.value)),
    scores: JSON.parse(JSON.stringify(scoreRows.value))
  }),
  restoreState: (snap) => {
    Object.assign(form, snap.form);
    budgetRows.value = snap.budget;
    objectiveRows.value = snap.objectives;
    milestoneRows.value = snap.milestones;
    requirementRows.value = snap.requirements;
    responsibilityRows.value = snap.responsibilities;
    scoreRows.value = snap.scores;
  },
  onAfterUndo: () => {
    Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  }
});

if (existing.value) {
  isHydrating.value = true;
  const i = existing.value;
  Object.assign(form, {
    entity_id: String(i.entity_id),
    name: i.name,
    strategic_plan_id: String(i.strategic_plan_id),
    initiative_type: i.initiative_type,
    origin: i.origin || '',
    assessment_item_id: i.assessment_item_id ? String(i.assessment_item_id) : '',
    parent_id: i.parent_id ? String(i.parent_id) : '',
    start_date: i.start_date || '',
    end_date: i.end_date || '',
    currency: i.currency || 'ETB',
    net_present_value: i.net_present_value !== null ? String(i.net_present_value) : '',
    internal_rate_of_return: i.internal_rate_of_return !== null ? String(i.internal_rate_of_return) : '',
    payback_months: i.payback_months !== null ? String(i.payback_months) : '',
    net_fte_impact: i.net_fte_impact !== null ? String(i.net_fte_impact) : '',
    cut_impact: i.cut_impact || '',
    scope: i.scope || '',
    rationale: i.rationale || '',
    deliverables: i.deliverables || '',
    dependencies: i.dependencies || '',
    risks: i.risks || '',
    internal_impact: i.internal_impact || '',
    external_impact: i.external_impact || '',
    post_audit_note: i.post_audit_note || '',
    decision_note: i.decision_note || ''
  });

  const b = initiativeBudgetLinesStore.value.filter((r) => r.strategic_initiative_id === i.id);
  budgetRows.value = b.length
    ? b.map((r) => ({ ...r, budget_nature: r.budget_nature || 'capital', requested_amount: String(r.requested_amount), approved_amount: r.approved_amount !== null ? String(r.approved_amount) : '', spent_amount: r.spent_amount !== null ? String(r.spent_amount) : '' }))
    : [];

  const o = initiativeObjectiveLinksStore.value.filter((r) => r.strategic_initiative_id === i.id);
  objectiveRows.value = o.length
    ? o.map((r) => ({ id: r.id, strategic_objective_id: String(r.strategic_objective_id), measure_id: r.measure_id ? String(r.measure_id) : '', impact_rating_scale_point_id: r.impact_rating_scale_point_id ? String(r.impact_rating_scale_point_id) : '', budget_share_percent: r.budget_share_percent !== null ? String(r.budget_share_percent) : '', impact_note: r.impact_note || '', state: r.state }))
    : [];

  const m = initiativeMilestonesStore.value.filter((r) => r.strategic_initiative_id === i.id);
  milestoneRows.value = m.length
    ? m.map((r) => ({ ...r, weight_percent: r.weight_percent !== null ? String(r.weight_percent) : '', due_date: r.due_date || '', responsible_employee_id: r.responsible_employee_id ? String(r.responsible_employee_id) : '' }))
    : [];

  const rq = initiativeRequirementsStore.value.filter((r) => r.strategic_initiative_id === i.id);
  requirementRows.value = rq.length
    ? rq.map((r) => ({ ...r, quantity: r.quantity !== null ? String(r.quantity) : '', unit: r.unit || '', amount: r.amount !== null ? String(r.amount) : '', currency: r.currency || form.currency, employee_id: r.employee_id ? String(r.employee_id) : '', allocation_percent: r.allocation_percent !== null ? String(r.allocation_percent) : '', organization_unit_id: r.organization_unit_id ? String(r.organization_unit_id) : '', committee_id: r.committee_id ? String(r.committee_id) : '', needed_by: r.needed_by || '', start_date: r.start_date || '', end_date: r.end_date || '' }))
    : [];

  const rs = initiativeResponsibilitiesStore.value.filter((r) => r.strategic_initiative_id === i.id);
  responsibilityRows.value = rs.length
    ? rs.map((r) => ({ ...r, holder_type: getResponsibilityHolderType(r), organization_unit_id: r.organization_unit_id ? String(r.organization_unit_id) : '', employee_id: r.employee_id ? String(r.employee_id) : '', job_position_id: r.job_position_id ? String(r.job_position_id) : '', committee_id: r.committee_id ? String(r.committee_id) : '', effective_to: r.effective_to || '' }))
    : [];

  const sc = initiativeScoresStore.value.filter((r) => r.strategic_initiative_id === i.id);
  scoreRows.value = sc.length
    ? sc.map((r) => ({ id: r.id, initiative_criterion_id: String(r.initiative_criterion_id), points: String(r.points), note: r.note || '', state: r.state }))
    : [];

  captureBaseline();
  isDraft.value = i.initiative_state === 'proposed';
  isHydrating.value = false;
}

function clearError(field: string) {
  delete fieldErrors[field];
}

function clearForm() {
  clearProblems();
  Object.assign(form, defaultForm());
  budgetRows.value = [];
  objectiveRows.value = [];
  milestoneRows.value = [];
  requirementRows.value = [];
  responsibilityRows.value = [];
  scoreRows.value = [];
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectErrors(asProposed: boolean): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.entity_id) errors.entity_id = 'Entity is required.';
  if (!form.name.trim()) errors.name = 'Initiative name is required.';
  if (!form.strategic_plan_id) errors.strategic_plan_id = 'Strategic plan is required.';
  if (!form.initiative_type) errors.initiative_type = 'Initiative type is required.';
  if (!asProposed && form.start_date && form.end_date && form.end_date < form.start_date) {
    errors.end_date = 'End date must follow start date.';
  }
  if (totalRequestedBudget.value > 0 && !form.currency) {
    errors.currency = 'Currency is required when a budget exists.';
  }
  return errors;
}

const isBlank = (value: unknown) => String(value ?? '').trim() === '';

/** Values a new row starts with; a row holding only these has not been filled in yet. */
const prefilledKeys = ['id', 'state', 'currency', 'order', 'milestone_state'];
function isRowStarted(row: Record<string, any>): boolean {
  return Object.entries(row).some(
    ([key, value]) => !prefilledKeys.includes(key) && value !== false && !isBlank(value)
  );
}

/** The one input that names who holds a responsibility, by holder type. */
const holderFields: Record<string, [key: string, label: string]> = {
  organization_unit: ['organization_unit_id', 'Organization Unit'],
  employee: ['employee_id', 'Employee'],
  job_position: ['job_position_id', 'Job Position'],
  committee: ['committee_id', 'Committee']
};

/** Choices for the Holder cell, by holder type. */
const holderOptions = computed<Record<string, any[]>>(() => ({
  organization_unit: unref(unitOptions),
  employee: unref(employeeOptions),
  job_position: unref(positionOptions),
  committee: unref(committeeOptions)
}));
const holderKeyOf = (row: Record<string, any>) => holderFields[row.holder_type]?.[0] ?? 'party_name';

/** One problem per bad row: names every empty field, else the first rule the row breaks. */
function rowProblem(
  section: Exclude<TabKey, 'details'>,
  id: number | string,
  index: number,
  missing: Array<[isMissing: boolean, key: string, label: string]>,
  broken: Array<[key: string, text: string | undefined]> = []
): ChecklistProblem[] {
  const empty = missing.filter(([isMissing]) => isMissing);
  const rule = broken.find(([, text]) => Boolean(text));
  if (empty.length === 0 && !rule) return [];
  const labels = empty.map(([, , label]) => label).join(', ').replace(/, ([^,]+)$/, ' and $1');
  const key = empty.length > 0 ? empty[0][1] : rule![0];
  const text = empty.length > 0 ? `fill in ${labels}` : rule![1]!.replace(/\.$/, '');
  return [
    {
      id: `${section}-${id}`,
      text: `Line ${index + 1}: ${text}.`,
      go: () => {
        activeTab.value = section;
        focusProblemTarget(...rowTargets(section, index, key));
      }
    }
  ];
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectProblems(asProposed: boolean): ChecklistProblem[] {
  const problems = fieldProblems(collectErrors(asProposed), () => {
    activeTab.value = 'details';
  });

  if (!asProposed) {
    budgetRows.value.forEach((r, idx) => {
      if (!isRowStarted(r)) return;
      problems.push(
        ...rowProblem('budget', r.id, idx, [
          [isBlank(r.requested_amount), 'requested_amount', 'Requested']
        ])
      );
    });
    objectiveRows.value.forEach((r, idx) => {
      if (!isRowStarted(r)) return;
      problems.push(
        ...rowProblem('objectives', r.id, idx, [
          [isBlank(r.strategic_objective_id), 'strategic_objective_id', 'Objective']
        ])
      );
    });
    milestoneRows.value.forEach((r, idx) => {
      if (!isRowStarted(r)) return;
      problems.push(
        ...rowProblem('milestones', r.id, idx, [[isBlank(r.name), 'name', 'Milestone Name']])
      );
    });
  }

  requirementRows.value.forEach((r, idx) => {
    if (!isRowStarted(r) || (asProposed && isBlank(r.name))) return;
    problems.push(
      ...rowProblem('requirements', r.id, idx, [
        [isBlank(r.name), 'name', 'Requirement Name'],
        [isBlank(r.requirement_type), 'requirement_type', 'Type']
      ])
    );
  });

  if (!asProposed) {
    responsibilityRows.value.forEach((r, idx) => {
      const inTable = rowProblem('responsibilities', r.id, idx, [
        [isBlank(r.role), 'role', 'Role'],
        [isBlank(r.holder_type), 'holder_type', 'Holder Type']
      ]);
      const [holderKey, holderLabel] = holderFields[r.holder_type] ?? [
        'party_name',
        'External Party Name'
      ];
      if (inTable.length > 0) {
        problems.push(...inTable);
      } else if (isBlank(r[holderKey])) {
        problems.push({
          id: `responsibilities-${r.id}`,
          text: `Line ${idx + 1}: fill in ${holderLabel}.`,
          go: () => {
            activeTab.value = 'responsibilities';
            focusProblemTarget(...rowTargets('responsibilities', idx, holderKey === 'party_name' ? 'party_name' : 'holder'));
          }
        });
      }
    });
    scoreRows.value.forEach((r, idx) => {
      if (!isRowStarted(r)) return;
      problems.push(
        ...rowProblem('scores', r.id, idx, [
          [isBlank(r.initiative_criterion_id), 'initiative_criterion_id', 'Criterion'],
          [isBlank(r.points), 'points', 'Points']
        ])
      );
    });
  }
  return problems;
}

const {
  items: problemItems,
  isOpen: hasProblems,
  asDraft: problemsAsDraft,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist((asProposed) => collectProblems(asProposed));

/** An inline error goes away once its field is fixed, in step with the checklist. */
watch(
  [form, budgetRows],
  () => {
    const left: Record<string, string> = collectErrors(problemsAsDraft.value);
    Object.keys(fieldErrors).forEach((key) => {
      if (!left[key]) delete fieldErrors[key];
    });
  },
  { deep: true }
);

function validate(asProposed: boolean): boolean {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  Object.assign(fieldErrors, collectErrors(asProposed));
  if (checkProblems(asProposed)) return true;
  activeTab.value =
    Object.keys(fieldErrors).length > 0
      ? 'details'
      : (problemItems.value[0].id.split('-')[0] as TabKey);
  return false;
}

function save(asProposed: boolean) {
  if (isTerminal.value) return;
  if (!validate(asProposed)) return;

  const initId = existing.value ? existing.value.id : nextNumericId(initiativesStore.value);
  const yearTag = (form.start_date || new Date().toISOString().slice(0, 10)).slice(0, 4);
  const autoCode = existing.value?.code || `INI-${yearTag}-${String(initId).padStart(4, '0')}`;

  const computedProgress = (() => {
    const valid = milestoneRows.value.filter((m) => String(m.name || '').trim());
    if (!valid.length) return existing.value?.progress_percent ?? 0;
    const totalW = valid.reduce((s, m) => s + Number(m.weight_percent || 0), 0);
    if (totalW > 0) {
      return Math.round(valid.filter((m) => m.milestone_state === 'done').reduce((s, m) => s + Number(m.weight_percent || 0), 0) / totalW * 100);
    }
    return Math.round(valid.filter((m) => m.milestone_state === 'done').length / valid.length * 100);
  })();

  const payload: StrategicInitiativeRecord = {
    id: initId,
    code: autoCode,
    name: form.name.trim(),
    scope: form.scope.trim(),
    rationale: form.rationale.trim(),
    deliverables: form.deliverables.trim(),
    origin: (form.origin || null) as InitiativeOrigin | null,
    assessment_item_id: form.assessment_item_id ? Number(form.assessment_item_id) : null,
    entity_id: Number(form.entity_id),
    strategic_plan_id: Number(form.strategic_plan_id),
    parent_id: form.parent_id ? Number(form.parent_id) : null,
    initiative_type: form.initiative_type as InitiativeType,
    initiative_state: asProposed ? 'proposed' : existing.value?.initiative_state ?? 'proposed',
    start_date: form.start_date || null,
    end_date: form.end_date || null,
    currency: form.currency || 'ETB',
    net_present_value: form.net_present_value !== '' ? Number(form.net_present_value) : null,
    internal_rate_of_return: form.internal_rate_of_return !== '' ? Number(form.internal_rate_of_return) : null,
    payback_months: form.payback_months !== '' ? Number(form.payback_months) : null,
    net_fte_impact: form.net_fte_impact !== '' ? Number(form.net_fte_impact) : null,
    dependencies: form.dependencies.trim(),
    risks: form.risks.trim(),
    internal_impact: form.internal_impact.trim(),
    external_impact: form.external_impact.trim(),
    cut_impact: (form.cut_impact || null) as InitiativeCutImpact | null,
    priority_score: totalWeightedScore.value > 0 ? totalWeightedScore.value : existing.value?.priority_score ?? null,
    progress_percent: computedProgress,
    post_audit_note: form.post_audit_note.trim(),
    decision_note: form.decision_note.trim(),
    state: existing.value?.state ?? 'active'
  };

  if (existing.value) {
    const idx = initiativesStore.value.findIndex((i) => i.id === initId);
    if (idx !== -1) initiativesStore.value[idx] = payload;
  } else {
    initiativesStore.value.unshift(payload);
  }

  const bBase = nextNumericId(initiativeBudgetLinesStore.value);
  initiativeBudgetLinesStore.value = [
    ...initiativeBudgetLinesStore.value.filter((r) => r.strategic_initiative_id !== initId),
    ...budgetRows.value
      .filter((r) => r.requested_amount !== '')
      .map((r, idx) => ({
        id: bBase + idx,
        strategic_initiative_id: initId,
        fiscal_year_start: r.fiscal_year_start || null,
        budget_nature: (r.budget_nature || null) as BudgetNature | null,
        requested_amount: Number(r.requested_amount),
        approved_amount: r.approved_amount !== '' ? Number(r.approved_amount) : null,
        spent_amount: r.spent_amount !== '' ? Number(r.spent_amount) : null,
        currency: r.currency || form.currency || 'ETB',
        note: String(r.note || '').trim(),
        state: (r.state === 'inactive' ? 'inactive' : 'active') as 'active' | 'inactive'
      }))
  ];

  const oBase = nextNumericId(initiativeObjectiveLinksStore.value);
  initiativeObjectiveLinksStore.value = [
    ...initiativeObjectiveLinksStore.value.filter((r) => r.strategic_initiative_id !== initId),
    ...objectiveRows.value
      .filter((r) => r.strategic_objective_id)
      .map((r, idx) => ({
        id: oBase + idx,
        strategic_objective_id: Number(r.strategic_objective_id),
        strategic_initiative_id: initId,
        measure_id: r.measure_id ? Number(r.measure_id) : null,
        impact_rating_scale_point_id: r.impact_rating_scale_point_id ? Number(r.impact_rating_scale_point_id) : null,
        impact_note: String(r.impact_note || '').trim(),
        budget_share_percent: r.budget_share_percent !== '' ? Number(r.budget_share_percent) : null,
        state: (r.state === 'inactive' ? 'inactive' : 'active') as 'active' | 'inactive'
      }))
  ];

  const mBase = nextNumericId(initiativeMilestonesStore.value);
  initiativeMilestonesStore.value = [
    ...initiativeMilestonesStore.value.filter((r) => r.strategic_initiative_id !== initId),
    ...milestoneRows.value
      .filter((r) => String(r.name || '').trim())
      .map((r, idx) => ({
        id: mBase + idx,
        strategic_initiative_id: initId,
        name: String(r.name).trim(),
        deliverable: String(r.deliverable || '').trim(),
        weight_percent: r.weight_percent !== '' ? Number(r.weight_percent) : null,
        due_date: r.due_date || null,
        completed_at: r.milestone_state === 'done' ? new Date().toISOString().slice(0, 10) : null,
        milestone_state: (r.milestone_state || 'pending') as MilestoneState,
        responsible_employee_id: r.responsible_employee_id ? Number(r.responsible_employee_id) : null,
        order: Number(r.order || idx + 1),
        state: (r.state === 'inactive' ? 'inactive' : 'active') as 'active' | 'inactive'
      }))
  ];

  const rqBase = nextNumericId(initiativeRequirementsStore.value);
  initiativeRequirementsStore.value = [
    ...initiativeRequirementsStore.value.filter((r) => r.strategic_initiative_id !== initId),
    ...requirementRows.value
      .filter((r) => String(r.name || '').trim())
      .map((r, idx) => ({
        id: rqBase + idx,
        strategic_initiative_id: initId,
        requirement_type: (r.requirement_type || 'other') as InitiativeRequirementType,
        name: String(r.name).trim(),
        description: String(r.description || '').trim(),
        quantity: r.quantity !== '' ? Number(r.quantity) : null,
        unit: r.unit || null,
        amount: r.amount !== '' ? Number(r.amount) : null,
        currency: r.amount !== '' ? r.currency || form.currency || 'ETB' : null,
        employee_id: r.requirement_type === 'personnel' && r.employee_id ? Number(r.employee_id) : null,
        role: r.requirement_type === 'personnel' ? String(r.role || '').trim() : '',
        allocation_percent: r.requirement_type === 'personnel' && r.allocation_percent !== '' ? Number(r.allocation_percent) : null,
        organization_unit_id: r.organization_unit_id ? Number(r.organization_unit_id) : null,
        committee_id: r.committee_id ? Number(r.committee_id) : null,
        needed_by: r.needed_by || null,
        start_date: r.start_date || null,
        end_date: r.end_date || null,
        is_secured: Boolean(r.is_secured),
        secured_at: r.is_secured ? new Date().toISOString().slice(0, 10) : null,
        note: String(r.note || '').trim(),
        order: Number(r.order || idx + 1),
        state: (r.state === 'inactive' ? 'inactive' : 'active') as 'active' | 'inactive'
      }))
  ];

  const rsBase = nextNumericId(initiativeResponsibilitiesStore.value);
  initiativeResponsibilitiesStore.value = [
    ...initiativeResponsibilitiesStore.value.filter((r) => r.strategic_initiative_id !== initId),
    ...responsibilityRows.value
      .filter((r) => r.organization_unit_id || r.employee_id || r.job_position_id || r.committee_id || String(r.party_name || '').trim())
      .map((r, idx) => ({
        id: rsBase + idx,
        strategic_initiative_id: initId,
        role: (r.role || 'implementing') as InitiativeResponsibilityRole,
        organization_unit_id: r.holder_type === 'organization_unit' && r.organization_unit_id ? Number(r.organization_unit_id) : null,
        employee_id: r.holder_type === 'employee' && r.employee_id ? Number(r.employee_id) : null,
        job_position_id: r.holder_type === 'job_position' && r.job_position_id ? Number(r.job_position_id) : null,
        committee_id: r.holder_type === 'committee' && r.committee_id ? Number(r.committee_id) : null,
        party_name: r.holder_type === 'party' ? String(r.party_name || '').trim() : '',
        is_primary: Boolean(r.is_primary),
        responsibility: String(r.responsibility || '').trim(),
        effective_from: r.effective_from || form.start_date || new Date().toISOString().slice(0, 10),
        effective_to: r.effective_to || null,
        assignment_state: (r.assignment_state || 'proposed') as 'proposed' | 'approved' | 'rejected',
        approved_at: r.assignment_state === 'approved' ? new Date().toISOString().slice(0, 10) : null,
        decision_note: String(r.decision_note || '').trim(),
        state: (r.state === 'inactive' ? 'inactive' : 'active') as 'active' | 'inactive'
      }))
  ];

  const scBase = nextNumericId(initiativeScoresStore.value);
  initiativeScoresStore.value = [
    ...initiativeScoresStore.value.filter((r) => r.strategic_initiative_id !== initId),
    ...scoreRows.value
      .filter((r) => r.initiative_criterion_id && r.points !== '')
      .map((r, idx) => {
        const crit = initiativeCriteriaStore.find((c) => String(c.id) === String(r.initiative_criterion_id));
        const pts = Number(r.points);
        const w = crit ? Math.round(((pts * crit.weight_percent) / 100) * 1000) / 1000 : 0;
        return {
          id: scBase + idx,
          strategic_initiative_id: initId,
          initiative_criterion_id: Number(r.initiative_criterion_id),
          points: pts,
          weighted_score: w,
          note: String(r.note || '').trim(),
          state: (r.state === 'inactive' ? 'inactive' : 'active') as 'active' | 'inactive'
        };
      })
  ];

  isDraft.value = asProposed;
  isSaved.value = true;
  toast.success(`Saved "${payload.name}".`);
  router.push('/pms/initiatives');
}
</script>

<template>
  <div class="d1-page">
    <div class="d1-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="isDraft" />
        </template>
      </AppBreadcrumb>
      <div class="d1-top-actions">
        <BaseDropdownMenu :items="topMoreMenuItems" align="right" minWidth="196px">
          <template #trigger="{ toggle }">
            <AppButton variant="secondary-gray" size="md" :iconOnly="true" aria-label="More save options" @click="toggle">
              <MoreVertical :size="18" />
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <FormClearUndoButton :is-undo="canUndo" size="md" :disabled="isTerminal" @clear="clearForm" @undo="undoChanges" />

        <AppButton variant="primary" size="md" :disabled="isTerminal" @click="save(false)">
          Save
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      :action-label="problemsAsDraft ? 'Save as Proposed' : 'Save'"
      @select="goToProblem"
      @action="save(problemsAsDraft)"
      @close="clearProblems"
    />

    <!-- Create Form (no metrics) -> primary BaseTabs OUTSIDE card on canvas -->
    <div class="d1-tabs-row">
      <BaseTabs v-model="activeTab" :tabs="tabs" type="rounded" :showCount="true" />
    </div>

    <BaseAlert
      v-if="isTerminal"
      type="subtle"
      status="info"
      title="Initiative Read-Only"
      description="Completed, cancelled, or eliminated initiatives are locked for audit history."
    >
      <template #title-badge>
        <BaseBadge color="blue" size="sm">Closed</BaseBadge>
      </template>
    </BaseAlert>

    <!-- TAB 1: DETAILS -->
    <template v-if="activeTab === 'details'">
      <section class="d1-card">
        <div class="d1-form-grid">
          <FormEntitySelect v-model="form.entity_id" label="Entity" placeholder="Select Entity" :options="getD1EntityOptions()" :ignore-permission-lock="true" required :error="fieldErrors.entity_id" data-problem="entity_id" :disabled="isTerminal" @update:modelValue="clearError('entity_id')" />
          <FormInput v-model="form.name" label="Name" required :error="fieldErrors.name" data-problem="name" :disabled="isTerminal" @update:modelValue="clearError('name')" />
          <FormSelect v-model="form.strategic_plan_id" label="Strategic Plan" placeholder="Select Plan" :options="planOptions" required :error="fieldErrors.strategic_plan_id" data-problem="strategic_plan_id" :disabled="isTerminal" @update:modelValue="clearError('strategic_plan_id')" />
          <FormSelect v-model="form.initiative_type" label="Initiative Type" placeholder="Select Type" :options="initiativeTypeOptions" required :error="fieldErrors.initiative_type" data-problem="initiative_type" :disabled="isTerminal" @update:modelValue="clearError('initiative_type')" />
          <FormSelect v-model="form.origin" label="Origin" placeholder="Select Origin" :options="initiativeOriginOptions" clearable :disabled="isTerminal" />
          <FormSelect v-model="form.assessment_item_id" label="Assessment Finding" placeholder="Select Finding" :options="assessmentOptions" clearable :disabled="isTerminal" />
          <FormSelect v-model="form.parent_id" label="Parent Programme" placeholder="Select Programme" :options="parentInitiativeOptions" clearable :disabled="isTerminal" />
          <FormInput v-model="form.start_date" type="date" label="Start Date" :disabled="isTerminal" />
          <FormInput v-model="form.end_date" type="date" label="End Date" :error="fieldErrors.end_date" data-problem="end_date" :disabled="isTerminal" @update:modelValue="clearError('end_date')" />
        </div>
      </section>

      <section class="d1-card">
        <div class="d1-form-grid">
          <FormSelect v-model="form.currency" label="Currency" placeholder="Select Currency" :options="currencyOptions" :error="fieldErrors.currency" data-problem="currency" :disabled="isTerminal" @update:modelValue="clearError('currency')" />
          <FormInput v-model="form.net_present_value" type="number" label="NPV" :disabled="isTerminal" />
          <FormInput v-model="form.internal_rate_of_return" type="number" label="IRR (%)" :disabled="isTerminal" />
          <FormInput v-model="form.payback_months" type="number" label="Payback (Months)" :disabled="isTerminal" />
          <FormInput v-model="form.net_fte_impact" type="number" label="Net FTE Impact" :disabled="isTerminal" />
          <FormSelect v-model="form.cut_impact" label="Cut Impact" placeholder="Select Impact" :options="initiativeCutImpactOptions" clearable :disabled="isTerminal" />
        </div>
      </section>

      <BaseCollapsible title="Scope" chevronPosition="inline" :default-open="false" radius="lg">
        <FormRichText v-model="form.scope" placeholder="" :max-length="5000" :disabled="isTerminal" />
      </BaseCollapsible>
      <BaseCollapsible title="Rationale" chevronPosition="inline" :default-open="false" radius="lg">
        <FormRichText v-model="form.rationale" placeholder="" :max-length="5000" :disabled="isTerminal" />
      </BaseCollapsible>
      <BaseCollapsible title="Deliverables" chevronPosition="inline" :default-open="false" radius="lg">
        <FormRichText v-model="form.deliverables" placeholder="" :max-length="5000" :disabled="isTerminal" />
      </BaseCollapsible>
      <BaseCollapsible title="Dependencies & Risks" chevronPosition="inline" :default-open="false" radius="lg">
        <div class="d1-form-grid">
          <FormInput v-model="form.dependencies" label="Dependencies" class="d1-span-full" :disabled="isTerminal" />
          <FormInput v-model="form.risks" label="Risks & Mitigation" class="d1-span-full" :disabled="isTerminal" />
          <FormInput v-model="form.internal_impact" label="Internal Impact" class="d1-span-full" :disabled="isTerminal" />
          <FormInput v-model="form.external_impact" label="External Impact" class="d1-span-full" :disabled="isTerminal" />
        </div>
      </BaseCollapsible>
    </template>

    <!-- TAB 2: BUDGET LINES -->
    <section v-else-if="activeTab === 'budget'" class="d1-card" data-problem="budget">
      <div class="d1-section-header">
        <div>
          <h2 class="d1-section-title">Budget Lines</h2>
          <p class="d1-section-desc">Requested, approved, and spent amounts by fiscal year and nature (operating or capital).</p>
        </div>
        <div class="d1-stat-box">
          <span class="d1-stat-label">Requested</span>
          <span class="d1-stat-value"><MoneyValue :amount="totalRequestedBudget" :currency="form.currency || 'ETB'" /></span>
        </div>
      </div>
      <DynamicSubTable v-model="budgetRows" :columns="budgetCols" entityName="Budget Line" entityNamePlural="Budget Lines" :newRowFactory="makeBudgetRow">
        <template #expand-modal="{ row }">
          <div class="d1-modal-grid">
            <FormInput v-model="row.fiscal_year_start" type="date" label="Fiscal Year Start" />
            <FormSelect v-model="row.budget_nature" label="Nature" placeholder="Select Nature" :options="budgetNatureOptions" :teleport="true" />
            <FormInput v-model="row.requested_amount" type="number" label="Requested Amount" required />
            <FormInput v-model="row.approved_amount" type="number" label="Approved Amount" />
            <FormInput v-model="row.spent_amount" type="number" label="Spent Amount" />
            <FormSelect v-model="row.currency" label="Currency" placeholder="Select Currency" :options="currencyOptions" :teleport="true" />
            <FormSelect v-model="row.state" label="State" placeholder="Select State" :options="stateFilterOptions" :teleport="true" />
            <FormTextarea v-model="row.note" label="Note" class="d1-span-2" />
          </div>
        </template>
      </DynamicSubTable>
    </section>

    <!-- TAB 3: OBJECTIVES -->
    <template v-else-if="activeTab === 'objectives'">
      <BaseAlert
        v-if="!hasLinkedObjective"
        type="subtle"
        status="warning"
        title="No strategic objective linked"
        description="Initiatives that support no strategic objective are candidates for elimination."
      >
        <template #title-badge>
          <BaseBadge color="warning" size="sm">Check</BaseBadge>
        </template>
      </BaseAlert>

      <section class="d1-card" data-problem="objectives">
        <div class="d1-section-header">
          <div>
            <h2 class="d1-section-title">Objective x Initiative Matrix</h2>
            <p class="d1-section-desc">Link objectives, target measures, strategic impact rating, and budget share.</p>
          </div>
          <div class="d1-stat-box">
            <span class="d1-stat-label">Objectives</span>
            <span class="d1-stat-value">{{ objectiveRows.length }}</span>
          </div>
        </div>
        <DynamicSubTable v-model="objectiveRows" :columns="objectiveCols" entityName="Objective Link" entityNamePlural="Objective Links" :newRowFactory="makeObjectiveRow">
          <template #expand-modal="{ row }">
            <div class="d1-modal-grid">
              <FormSelect v-model="row.strategic_objective_id" label="Objective" placeholder="Select Objective" :options="objectiveOptions" :teleport="true" required class="d1-span-2" />
              <FormSelect v-model="row.measure_id" label="Measure" placeholder="Select Measure" :options="measureOptions" :teleport="true" clearable />
              <FormSelect v-model="row.impact_rating_scale_point_id" label="Impact Rating" placeholder="Select Rating" :options="hmlOptions" :teleport="true" clearable />
              <FormInput v-model="row.budget_share_percent" type="number" label="Budget Share (%)" />
              <FormSelect v-model="row.state" label="State" placeholder="Select State" :options="stateFilterOptions" :teleport="true" />
              <FormTextarea v-model="row.impact_note" label="Impact Note" class="d1-span-2" />
            </div>
          </template>
        </DynamicSubTable>
      </section>
    </template>

    <!-- TAB 4: MILESTONES -->
    <section v-else-if="activeTab === 'milestones'" class="d1-card" data-problem="milestones">
      <div class="d1-section-header">
        <div>
          <h2 class="d1-section-title">Milestones</h2>
          <p class="d1-section-desc">Deliverables and weights that automatically roll up initiative progress.</p>
        </div>
        <div class="d1-stat-box">
          <span class="d1-stat-label">Milestones</span>
          <span class="d1-stat-value">{{ milestoneRows.length }}</span>
        </div>
      </div>
      <DynamicSubTable v-model="milestoneRows" :columns="milestoneCols" entityName="Milestone" entityNamePlural="Milestones" :newRowFactory="() => makeMilestoneRow(milestoneRows.length + 1)">
        <template #expand-modal="{ row }">
          <div class="d1-modal-grid">
            <FormInput v-model="row.name" label="Milestone Name" required class="d1-span-2" />
            <FormInput v-model="row.weight_percent" type="number" label="Weight (%)" />
            <FormInput v-model="row.due_date" type="date" label="Due Date" />
            <FormSelect v-model="row.milestone_state" label="Status" placeholder="Select Status" :options="milestoneStateOptions" :teleport="true" />
            <FormSelect v-model="row.responsible_employee_id" label="Responsible" placeholder="Select Employee" :options="employeeOptions" :teleport="true" clearable />
            <FormInput v-model="row.order" type="number" label="Display Order" />
            <FormSelect v-model="row.state" label="State" placeholder="Select State" :options="stateFilterOptions" :teleport="true" />
            <FormTextarea v-model="row.deliverable" label="Deliverable" class="d1-span-2" />
          </div>
        </template>
      </DynamicSubTable>
    </section>

    <!-- TAB 5: REQUIREMENTS -->
    <section v-else-if="activeTab === 'requirements'" class="d1-card" data-problem="requirements">
      <div class="d1-section-header">
        <div>
          <h2 class="d1-section-title">Resource Requirements</h2>
          <p class="d1-section-desc">Personnel, space, equipment, vendors, approvals, and training needed before execution.</p>
        </div>
        <div class="d1-stat-box">
          <span class="d1-stat-label">Items</span>
          <span class="d1-stat-value">{{ requirementRows.length }}</span>
        </div>
      </div>
      <DynamicSubTable v-model="requirementRows" :columns="requirementCols" entityName="Requirement" entityNamePlural="Requirements" :newRowFactory="() => makeRequirementRow(requirementRows.length + 1)">
        <template #expand-modal="{ row }">
          <div class="d1-modal-grid">
            <FormInput v-model="row.name" label="Requirement Name" required />
            <FormSelect v-model="row.requirement_type" label="Type" placeholder="Select Type" :options="requirementTypeOptions" :teleport="true" />
            <FormInput v-model="row.quantity" type="number" label="Quantity" />
            <FormSelect v-model="row.unit" label="Unit" placeholder="Select Unit" :options="measureUnitOptions" :teleport="true" clearable />
            <FormInput v-model="row.amount" type="number" label="Estimated Amount" />
            <FormSelect v-model="row.currency" label="Currency" placeholder="Select Currency" :options="currencyOptions" :teleport="true" />
            <template v-if="row.requirement_type === 'personnel'">
              <FormSelect v-model="row.employee_id" label="Committed Employee" placeholder="Select Employee" :options="employeeOptions" :teleport="true" clearable />
              <FormInput v-model="row.role" label="Initiative Role" />
              <FormInput v-model="row.allocation_percent" type="number" label="Time Allocation (%)" />
            </template>
            <FormSelect v-model="row.organization_unit_id" label="Providing Unit" placeholder="Select Unit" :options="unitOptions" :teleport="true" clearable />
            <FormSelect v-model="row.committee_id" label="Approving Committee" placeholder="Select Committee" :options="committeeOptions" :teleport="true" clearable />
            <FormInput v-model="row.needed_by" type="date" label="Needed By" />
            <FormInput v-model="row.start_date" type="date" label="Start Date" />
            <FormInput v-model="row.end_date" type="date" label="End Date" />
            <FormInput v-model="row.order" type="number" label="Display Order" />
            <FormCheckbox v-model="row.is_secured" label="Secured" description="Confirmed in place" />
            <FormSelect v-model="row.state" label="State" placeholder="Select State" :options="stateFilterOptions" :teleport="true" />
            <FormTextarea v-model="row.description" label="Description" class="d1-span-2" />
            <FormTextarea v-model="row.note" label="Note" class="d1-span-2" />
          </div>
        </template>
      </DynamicSubTable>
    </section>

    <!-- TAB 6: RESPONSIBILITIES -->
    <section v-else-if="activeTab === 'responsibilities'" class="d1-card" data-problem="responsibilities">
      <div class="d1-section-header">
        <div>
          <h2 class="d1-section-title">Responsibilities</h2>
          <p class="d1-section-desc">Executive owner, leader, implementing unit, supporters, and external funders.</p>
        </div>
        <div class="d1-stat-box">
          <span class="d1-stat-label">Parties</span>
          <span class="d1-stat-value">{{ responsibilityRows.length }}</span>
        </div>
      </div>
      <DynamicSubTable v-model="responsibilityRows" :columns="responsibilityCols" entityName="Responsibility" entityNamePlural="Responsibilities" :newRowFactory="makeResponsibilityRow">
        <template #cell-holder="{ row, index }">
          <FormSelect
            v-model="row[holderKeyOf(row)]"
            variant="cell"
            placeholder="Select Holder"
            :options="holderOptions[row.holder_type] ?? []"
            :searchable="true"
            :disabled="!row.holder_type || row.holder_type === 'party'"
            :teleport="true"
            :data-cell-row="index"
            data-cell-key="holder"
          />
        </template>
        <template #expand-modal="{ row }">
          <div class="d1-modal-grid">
            <FormSelect v-model="row.role" label="Role" placeholder="Select Role" :options="responsibilityRoleOptions" :teleport="true" required />
            <FormSelect v-model="row.holder_type" label="Holder Type" placeholder="Select Type" :options="responsibilityHolderTypeOptions" :teleport="true" required />
            <FormSelect v-if="row.holder_type === 'organization_unit'" v-model="row.organization_unit_id" label="Organization Unit" placeholder="Select Unit" :options="unitOptions" :teleport="true" required class="d1-span-2" />
            <FormSelect v-else-if="row.holder_type === 'employee'" v-model="row.employee_id" label="Employee" placeholder="Select Employee" :options="employeeOptions" :teleport="true" required class="d1-span-2" />
            <FormSelect v-else-if="row.holder_type === 'job_position'" v-model="row.job_position_id" label="Job Position" placeholder="Select Position" :options="positionOptions" :teleport="true" required class="d1-span-2" />
            <FormSelect v-else-if="row.holder_type === 'committee'" v-model="row.committee_id" label="Committee" placeholder="Select Committee" :options="committeeOptions" :teleport="true" required class="d1-span-2" />
            <FormInput v-else v-model="row.party_name" label="External Party Name" required class="d1-span-2" />
            <FormInput v-model="row.effective_from" type="date" label="Effective From" />
            <FormInput v-model="row.effective_to" type="date" label="Effective To" />
            <FormSelect v-model="row.assignment_state" label="Status" placeholder="Select Status" :options="assignStateOptions" :teleport="true" />
            <FormCheckbox v-model="row.is_primary" label="Primary Holder" description="One primary holder per role" />
            <FormTextarea v-model="row.responsibility" label="Responsibility Scope" class="d1-span-2" />
            <FormTextarea v-model="row.decision_note" label="Decision Note" class="d1-span-2" />
          </div>
        </template>
      </DynamicSubTable>
    </section>

    <!-- TAB 7: RANKING SCORES -->
    <section v-else class="d1-card" data-problem="scores">
      <div class="d1-section-header">
        <div>
          <h2 class="d1-section-title">Weighted Ranking Scores</h2>
          <p class="d1-section-desc">Score against the active initiative ranking criteria configured in Framework Setup.</p>
        </div>
        <div class="d1-stat-box">
          <span class="d1-stat-label">Priority Total</span>
          <span class="d1-stat-value">{{ totalWeightedScore.toFixed(3) }}</span>
        </div>
      </div>
      <DynamicSubTable v-model="scoreRows" :columns="scoreCols" entityName="Score" entityNamePlural="Scores" :newRowFactory="makeScoreRow">
        <template #expand-modal="{ row }">
          <div class="d1-modal-grid">
            <FormSelect v-model="row.initiative_criterion_id" label="Criterion" placeholder="Select Criterion" :options="criterionOptions" :teleport="true" required class="d1-span-2" />
            <FormInput v-model="row.points" type="number" label="Points (0–10)" required />
            <FormSelect v-model="row.state" label="State" placeholder="Select State" :options="stateFilterOptions" :teleport="true" />
            <FormTextarea v-model="row.note" label="Note" class="d1-span-2" />
          </div>
        </template>
      </DynamicSubTable>
    </section>
  </div>
</template>

<style scoped src="./d1Styles.css"></style>
