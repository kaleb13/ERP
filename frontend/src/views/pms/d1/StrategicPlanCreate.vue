<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Target,
  Layers,
  Compass,
  Search,
  MessageSquare,
  Users,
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
import SaveStateBadge from '../../../components/common/ui/SaveStateBadge.vue';
import { useEditUndo } from '../../../composables/useEditUndo';
import { useToast } from '../../../composables/useToast';
import { ratingScalePointsStore } from '../ratingScaleData';
import {
  d1CommitteesCatalog,
  d1EmployeesCatalog,
  d1UnitsCatalog,
  getD1EntityOptions,
  nextNumericId,
  stateFilterOptions
} from './d1Shared';
import {
  directivesStore,
  frameworksStore,
  perspectiveColourOptions,
  perspectivesStore
} from './pmsFrameworkData';
import {
  strategicPlansStore,
  planPerspectivesStore,
  strategicThemesStore,
  planAssessmentsStore,
  assessmentItemLinksStore,
  planStatementsStore,
  stakeholderSegmentsStore,
  stakeholderValuePropositionsStore,
  stakeholderSegmentRatingsStore,
  valueDisciplineOptions,
  themeCategoryOptions,
  assessmentMethodOptions,
  assessmentItemTypeOptions,
  pestleFactorOptions,
  assessmentCategoryOptions,
  assessmentImpactOptions,
  planStatementTypeOptions,
  stakeholderSegmentTypeOptions,
  valuePropositionTypeOptions,
  valueAttributeOptions,
  stakeholderAttributeOptions,
  currencyOptions,
  type ValueDiscipline,
  type ThemeCategory,
  type AssessmentMethod,
  type AssessmentItemType,
  type PestleFactor,
  type AssessmentCategory,
  type AssessmentImpact,
  type PlanStatementType,
  type StakeholderSegmentType,
  type ValuePropositionType,
  type ValueAttribute,
  type StakeholderAttribute
} from './strategyData';
import { fieldProblems, focusProblemTarget, rowTargets, useProblemChecklist, type ChecklistProblem } from '../../../composables/useProblemChecklist';
import ProblemChecklist from '../../../components/common/feedback/ProblemChecklist.vue';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => editId.value !== null);
const existing = computed(() =>
  editId.value !== null ? strategicPlansStore.value.find((p) => p.id === editId.value) || null : null
);
const isImmutable = computed(() => Boolean(existing.value?.locked_at) || existing.value?.plan_state === 'closed');

const activeTab = ref<'details' | 'perspectives' | 'themes' | 'assessment' | 'statements' | 'stakeholders'>('details');
const isSaved = ref(false);
const isDraft = ref(false);
const isHydrating = ref(false);
const fieldErrors = reactive<Record<string, string>>({});

function defaultForm() {
  return {
    entity_id: '',
    name: '',
    performance_framework_id: '',
    value_discipline: '' as ValueDiscipline | '',
    period_start: '',
    period_end: '',
    sponsor_employee_id: '',
    owner_employee_id: '',
    organization_unit_id: '',
    preparation_committee_id: '',
    committee_id: '',
    cascading_committee_id: '',
    parent_id: '',
    revised_from_id: '' as string,
    revision_effective_from: '',
    revision_reason: '',
    initiative_budget_ceiling: '',
    initiative_budget_currency: 'ETB',
    max_active_initiatives: '',
    first_results_due: '',
    description: ''
  };
}

const form = reactive(defaultForm());

let tempSeq = 1;
const nextTempId = () => -(tempSeq++);

const makeEmptyPerspective = (order = 1) => ({
  id: nextTempId(),
  perspective_id: '',
  weight_percent: '',
  order,
  state: 'active'
});

const makeEmptyTheme = (order = 1) => ({
  id: nextTempId(),
  code: '',
  name: '',
  category: '',
  owner_employee_id: '',
  colour: perspectiveColourOptions[0]?.value ?? '',
  order,
  strategic_result: '',
  description: '',
  state: 'active'
});

const makeEmptyAssessment = (order = 1) => ({
  id: nextTempId(),
  method: 'swot',
  item_type: 'strength',
  title: '',
  impact: '',
  likelihood: '',
  pestle_factor: '',
  category: '',
  sub_category: '',
  time_frame_from: '',
  time_frame_to: '',
  contingency_plan: '',
  strategic_theme_id: '',
  performance_directive_id: '',
  perspective_id: '',
  stakeholder_segment_id: '',
  organization_unit_id: '',
  priority: '',
  order,
  body: '',
  evidence: '',
  state: 'active'
});

const makeEmptyAssessmentLink = () => ({
  id: nextTempId(),
  strategic_plan_assessment_id: '',
  source_assessment_id: '',
  note: '',
  state: 'active'
});

const makeEmptyStatement = (order = 1) => ({
  id: nextTempId(),
  statement_type: 'mission',
  title: '',
  body: '',
  company_value: '',
  horizon_date: '',
  order,
  state: 'active'
});

const makeEmptySegment = (order = 1) => ({
  id: nextTempId(),
  code: '',
  name: '',
  segment_type: 'customer',
  is_customer: true,
  owner_employee_id: '',
  size_estimate: '',
  influence_rank: '',
  order,
  description: '',
  state: 'active'
});

const makeEmptyProposition = (order = 1) => ({
  id: nextTempId(),
  stakeholder_segment_id: '',
  proposition_type: 'expectation',
  attribute: '',
  product_service: '',
  statement: '',
  perspective_id: '',
  priority: '',
  is_published: false,
  published_at: '',
  published_until: '',
  service_standard: '',
  order,
  state: 'active'
});

const makeEmptyRating = () => ({
  id: nextTempId(),
  stakeholder_segment_id: '',
  attribute: '',
  rating_scale_point_id: '',
  note: '',
  state: 'active'
});

const perspectiveRows = ref<Array<Record<string, any>>>([]);
const themeRows = ref<Array<Record<string, any>>>([]);
const assessmentRows = ref<Array<Record<string, any>>>([]);
const assessmentLinkRows = ref<Array<Record<string, any>>>([]);
const statementRows = ref<Array<Record<string, any>>>([]);
const segmentRows = ref<Array<Record<string, any>>>([]);
const propositionRows = ref<Array<Record<string, any>>>([]);
const ratingRows = ref<Array<Record<string, any>>>([]);

const selectedFramework = computed(() =>
  frameworksStore.find((f) => String(f.id) === form.performance_framework_id) || null
);

const frameworkOptions = computed(() =>
  frameworksStore.map((f) => ({ value: String(f.id), label: `${f.name} (v${f.version})` }))
);

const employeeOptions = computed(() =>
  d1EmployeesCatalog.map((e) => ({ value: String(e.id), label: e.name }))
);

const unitOptions = computed(() =>
  d1UnitsCatalog.map((u) => ({ value: String(u.id), label: u.name }))
);

const committeeOptions = computed(() =>
  d1CommitteesCatalog.map((c) => ({ value: String(c.id), label: c.name }))
);

const parentPlanOptions = computed(() =>
  strategicPlansStore.value
    .filter((p) => p.id !== editId.value)
    .map((p) => ({ value: String(p.id), label: p.name }))
);

const directiveOptions = computed(() =>
  directivesStore.map((d) => ({ value: String(d.id), label: d.name }))
);

const frameworkPerspectiveOptions = computed(() => {
  const fwId = selectedFramework.value?.id;
  const list = fwId
    ? perspectivesStore.filter((p) => p.performance_framework_id === fwId)
    : perspectivesStore;
  return list.map((p) => ({ value: String(p.id), label: p.name }));
});

const themeRefOptions = computed(() =>
  themeRows.value
    .filter((t) => String(t.name || '').trim())
    .map((t) => ({ value: String(t.id), label: t.name }))
);

const segmentRefOptions = computed(() =>
  segmentRows.value
    .filter((s) => String(s.name || '').trim())
    .map((s) => ({ value: String(s.id), label: s.name }))
);

const compositeAssessmentOptions = computed(() =>
  assessmentRows.value
    .filter((a) => String(a.title || '').trim() && ['pain', 'enabler', 'strategic_issue'].includes(a.item_type))
    .map((a) => ({ value: String(a.id), label: a.title }))
);

const sourceAssessmentOptions = computed(() =>
  assessmentRows.value
    .filter((a) => String(a.title || '').trim() && ['strength', 'weakness', 'opportunity', 'threat'].includes(a.item_type))
    .map((a) => ({ value: String(a.id), label: a.title }))
);

const hmlRatingPointOptions = computed(() =>
  ratingScalePointsStore.value
    .filter((pt) => pt.rating_scale_id === 2)
    .sort((a, b) => a.order - b.order)
    .map((pt) => ({ value: String(pt.id), label: pt.name }))
);

const weightTarget = computed(() => selectedFramework.value?.weight_total ?? 100);
const hasSelectedPerspective = computed(() => perspectiveRows.value.some((r) => Boolean(r.perspective_id)));
const perspectiveWeightSum = computed(() =>
  perspectiveRows.value.reduce((sum, r) => sum + Number(r.weight_percent || 0), 0)
);
const namedAssessmentCount = computed(() =>
  assessmentRows.value.filter((r) => String(r.title || '').trim()).length
);

const perspectiveCols = computed<DynamicTableColumn[]>(() => [
  { key: 'perspective_id', label: 'Perspective', type: 'select', options: frameworkPerspectiveOptions.value, unique: true, minWidth: '240px' },
  { key: 'weight_percent', label: 'Weight', type: 'number', unit: '%', width: '140px', min: 0, max: 100 },
  { key: 'order', label: 'Order', type: 'number', width: '110px', min: 1 }
]);

const themeCols = computed<DynamicTableColumn[]>(() => [
  { key: 'name', label: 'Name', type: 'text', minWidth: '220px' },
  { key: 'category', label: 'Category', type: 'select', options: themeCategoryOptions, width: '170px' },
  { key: 'owner_employee_id', label: 'Owner', type: 'select', options: employeeOptions.value, width: '180px' },
  { key: 'order', label: 'Order', type: 'number', width: '100px', min: 1 }
]);

const assessmentCols = computed<DynamicTableColumn[]>(() => [
  { key: 'title', label: 'Finding', type: 'text', minWidth: '260px' },
  { key: 'method', label: 'Method', type: 'select', options: assessmentMethodOptions, width: '150px' },
  { key: 'item_type', label: 'Item Type', type: 'select', options: assessmentItemTypeOptions, width: '170px' },
  { key: 'impact', label: 'Impact', type: 'select', options: assessmentImpactOptions, width: '130px' }
]);

const assessmentLinkCols = computed<DynamicTableColumn[]>(() => [
  { key: 'strategic_plan_assessment_id', label: 'Composite Finding', type: 'select', options: compositeAssessmentOptions.value, minWidth: '240px' },
  { key: 'source_assessment_id', label: 'Source Finding', type: 'select', options: sourceAssessmentOptions.value, minWidth: '240px' },
  { key: 'note', label: 'Note', type: 'text', minWidth: '200px' }
]);

const statementCols = computed<DynamicTableColumn[]>(() => [
  { key: 'statement_type', label: 'Type', type: 'select', options: planStatementTypeOptions, width: '180px' },
  { key: 'title', label: 'Name', type: 'text', minWidth: '180px' },
  { key: 'body', label: 'Statement', type: 'text', minWidth: '280px' },
  { key: 'order', label: 'Order', type: 'number', width: '100px', min: 1 }
]);

const segmentCols = computed<DynamicTableColumn[]>(() => [
  { key: 'name', label: 'Segment Name', type: 'text', minWidth: '220px' },
  { key: 'segment_type', label: 'Type', type: 'select', options: stakeholderSegmentTypeOptions, width: '160px' },
  { key: 'is_customer', label: 'Customer', type: 'checkbox', width: '110px' },
  { key: 'influence_rank', label: 'Influence Rank', type: 'number', width: '130px', min: 1 }
]);

const propositionCols = computed<DynamicTableColumn[]>(() => [
  { key: 'stakeholder_segment_id', label: 'Segment', type: 'select', options: segmentRefOptions.value, width: '190px' },
  { key: 'proposition_type', label: 'Type', type: 'select', options: valuePropositionTypeOptions, width: '150px' },
  { key: 'statement', label: 'Statement', type: 'text', minWidth: '260px' },
  { key: 'is_published', label: 'Published', type: 'checkbox', width: '110px' }
]);

const ratingCols = computed<DynamicTableColumn[]>(() => [
  { key: 'stakeholder_segment_id', label: 'Segment', type: 'select', options: segmentRefOptions.value, width: '210px' },
  { key: 'attribute', label: 'Attribute', type: 'select', options: stakeholderAttributeOptions, width: '200px' },
  { key: 'rating_scale_point_id', label: 'Rating', type: 'select', options: hmlRatingPointOptions.value, width: '150px' }
]);

const tabs = computed<BaseTabItem<typeof activeTab.value>[]>(() => [
  { id: 'details', label: 'Details', icon: Target },
  { id: 'perspectives', label: 'Perspectives', icon: Layers, count: perspectiveRows.value.length },
  { id: 'themes', label: 'Themes', icon: Compass, count: themeRows.value.length },
  { id: 'assessment', label: 'Assessment', icon: Search, count: assessmentRows.value.length },
  { id: 'statements', label: 'Statements', icon: MessageSquare, count: statementRows.value.length },
  { id: 'stakeholders', label: 'Stakeholders', icon: Users, count: segmentRows.value.length }
]);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Strategic Plans', to: '/pms/strategic-plans' },
  { label: isEditMode.value ? `Edit ${existing.value?.name || 'Plan'}` : 'Create Plan' }
]);

const topMoreMenuItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'save-draft',
    label: 'Save as Draft',
    icon: Save,
    disabled: isImmutable.value,
    onClick: () => save(true)
  }
]);

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isDraft,
  isHydrating,
  captureState: () => ({
    form: { ...form },
    perspectives: JSON.parse(JSON.stringify(perspectiveRows.value)),
    themes: JSON.parse(JSON.stringify(themeRows.value)),
    assessments: JSON.parse(JSON.stringify(assessmentRows.value)),
    links: JSON.parse(JSON.stringify(assessmentLinkRows.value)),
    statements: JSON.parse(JSON.stringify(statementRows.value)),
    segments: JSON.parse(JSON.stringify(segmentRows.value)),
    propositions: JSON.parse(JSON.stringify(propositionRows.value)),
    ratings: JSON.parse(JSON.stringify(ratingRows.value))
  }),
  restoreState: (snap) => {
    Object.assign(form, snap.form);
    perspectiveRows.value = snap.perspectives;
    themeRows.value = snap.themes;
    assessmentRows.value = snap.assessments;
    assessmentLinkRows.value = snap.links;
    statementRows.value = snap.statements;
    segmentRows.value = snap.segments;
    propositionRows.value = snap.propositions;
    ratingRows.value = snap.ratings;
  },
  onAfterUndo: () => {
    Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  }
});

if (existing.value) {
  isHydrating.value = true;
  const p = existing.value;
  Object.assign(form, {
    entity_id: String(p.entity_id),
    name: p.name,
    performance_framework_id: String(p.performance_framework_id),
    value_discipline: p.value_discipline || '',
    period_start: p.period_start,
    period_end: p.period_end,
    sponsor_employee_id: p.sponsor_employee_id ? String(p.sponsor_employee_id) : '',
    owner_employee_id: p.owner_employee_id ? String(p.owner_employee_id) : '',
    organization_unit_id: p.organization_unit_id ? String(p.organization_unit_id) : '',
    preparation_committee_id: p.preparation_committee_id ? String(p.preparation_committee_id) : '',
    committee_id: p.committee_id ? String(p.committee_id) : '',
    cascading_committee_id: p.cascading_committee_id ? String(p.cascading_committee_id) : '',
    parent_id: p.parent_id ? String(p.parent_id) : '',
    revised_from_id: p.revised_from_id ? String(p.revised_from_id) : '',
    revision_effective_from: p.revision_effective_from || '',
    revision_reason: p.revision_reason || '',
    initiative_budget_ceiling: p.initiative_budget_ceiling !== null ? String(p.initiative_budget_ceiling) : '',
    initiative_budget_currency: p.initiative_budget_currency || 'ETB',
    max_active_initiatives: p.max_active_initiatives !== null ? String(p.max_active_initiatives) : '',
    first_results_due: p.first_results_due || '',
    description: p.description || ''
  });

  const existingP = planPerspectivesStore.value.filter((r) => r.strategic_plan_id === p.id);
  perspectiveRows.value = existingP.length
    ? existingP.map((r) => ({
        id: r.id,
        perspective_id: String(r.perspective_id),
        weight_percent: r.weight_percent !== null ? String(r.weight_percent) : '',
        order: r.order,
        state: r.state
      }))
    : [];

  const existingT = strategicThemesStore.value.filter((r) => r.strategic_plan_id === p.id);
  themeRows.value = existingT.length
    ? existingT.map((r) => ({
        id: r.id,
        code: r.code,
        name: r.name,
        category: r.category || '',
        owner_employee_id: r.owner_employee_id ? String(r.owner_employee_id) : '',
        colour: r.colour || perspectiveColourOptions[0]?.value || '',
        order: r.order,
        strategic_result: r.strategic_result || '',
        description: r.description || '',
        state: r.state
      }))
    : [];

  const existingSeg = stakeholderSegmentsStore.value.filter((r) => r.strategic_plan_id === p.id);
  const segIds = new Set(existingSeg.map((s) => s.id));
  segmentRows.value = existingSeg.length
    ? existingSeg.map((r) => ({
        id: r.id,
        code: r.code,
        name: r.name,
        segment_type: r.segment_type,
        is_customer: r.is_customer,
        owner_employee_id: r.owner_employee_id ? String(r.owner_employee_id) : '',
        size_estimate: r.size_estimate !== null ? String(r.size_estimate) : '',
        influence_rank: r.influence_rank !== null ? String(r.influence_rank) : '',
        order: r.order,
        description: r.description || '',
        state: r.state
      }))
    : [];

  const existingVp = stakeholderValuePropositionsStore.value.filter((vp) => segIds.has(vp.stakeholder_segment_id));
  propositionRows.value = existingVp.length
    ? existingVp.map((vp) => ({
        id: vp.id,
        stakeholder_segment_id: String(vp.stakeholder_segment_id),
        proposition_type: vp.proposition_type,
        attribute: vp.attribute || '',
        product_service: vp.product_service || '',
        statement: vp.statement || '',
        perspective_id: vp.perspective_id ? String(vp.perspective_id) : '',
        priority: vp.priority !== null ? String(vp.priority) : '',
        is_published: vp.is_published,
        published_at: vp.published_at || '',
        published_until: vp.published_until || '',
        service_standard: vp.service_standard || '',
        order: vp.order,
        state: vp.state
      }))
    : [];

  const existingRt = stakeholderSegmentRatingsStore.value.filter((rt) => segIds.has(rt.stakeholder_segment_id));
  ratingRows.value = existingRt.length
    ? existingRt.map((rt) => ({
        id: rt.id,
        stakeholder_segment_id: String(rt.stakeholder_segment_id),
        attribute: rt.attribute,
        rating_scale_point_id: String(rt.rating_scale_point_id),
        note: rt.note || '',
        state: rt.state
      }))
    : [];

  const existingA = planAssessmentsStore.value.filter((r) => r.strategic_plan_id === p.id);
  const aIds = new Set(existingA.map((a) => a.id));
  assessmentRows.value = existingA.length
    ? existingA.map((r) => ({
        id: r.id,
        method: r.method,
        item_type: r.item_type,
        title: r.title,
        impact: r.impact || '',
        likelihood: r.likelihood || '',
        pestle_factor: r.pestle_factor || '',
        category: r.category || '',
        sub_category: r.sub_category || '',
        time_frame_from: r.time_frame_from || '',
        time_frame_to: r.time_frame_to || '',
        contingency_plan: r.contingency_plan || '',
        strategic_theme_id: r.strategic_theme_id ? String(r.strategic_theme_id) : '',
        performance_directive_id: r.performance_directive_id ? String(r.performance_directive_id) : '',
        perspective_id: r.perspective_id ? String(r.perspective_id) : '',
        stakeholder_segment_id: r.stakeholder_segment_id ? String(r.stakeholder_segment_id) : '',
        organization_unit_id: r.organization_unit_id ? String(r.organization_unit_id) : '',
        priority: r.priority !== null ? String(r.priority) : '',
        order: r.order,
        body: r.body || '',
        evidence: r.evidence || '',
        state: r.state
      }))
    : [];

  const existingLinks = assessmentItemLinksStore.value.filter((l) => aIds.has(l.strategic_plan_assessment_id));
  assessmentLinkRows.value = existingLinks.length
    ? existingLinks.map((l) => ({
        id: l.id,
        strategic_plan_assessment_id: String(l.strategic_plan_assessment_id),
        source_assessment_id: String(l.source_assessment_id),
        note: l.note || '',
        state: l.state
      }))
    : [];

  const existingSt = planStatementsStore.value.filter((r) => r.strategic_plan_id === p.id);
  statementRows.value = existingSt.length
    ? existingSt.map((r) => ({
        id: r.id,
        statement_type: r.statement_type,
        title: r.title || '',
        body: r.body || '',
        company_value: r.company_value || '',
        horizon_date: r.horizon_date || '',
        order: r.order,
        state: r.state
      }))
    : [];

  captureBaseline();
  isDraft.value = p.plan_state === 'draft';
  isHydrating.value = false;
}

watch(
  () => form.performance_framework_id,
  (newFwId, oldFwId) => {
    if (isHydrating.value || !newFwId || newFwId === oldFwId || isEditMode.value) return;
    const fwPersps = perspectivesStore
      .filter((p) => String(p.performance_framework_id) === newFwId)
      .sort((a, b) => a.order - b.order);
    if (fwPersps.length) {
      perspectiveRows.value = fwPersps.map((p, idx) => ({
        id: nextTempId(),
        perspective_id: String(p.id),
        weight_percent: p.default_weight_percent !== null ? String(p.default_weight_percent) : '',
        order: idx + 1,
        state: 'active'
      }));
    }
  }
);

function clearError(field: string) {
  delete fieldErrors[field];
}

function clearForm() {
  clearProblems();
  Object.assign(form, defaultForm());
  perspectiveRows.value = [];
  themeRows.value = [];
  assessmentRows.value = [];
  assessmentLinkRows.value = [];
  statementRows.value = [];
  segmentRows.value = [];
  propositionRows.value = [];
  ratingRows.value = [];
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectErrors(asDraft: boolean): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.entity_id) errors.entity_id = 'Entity is required.';
  if (!form.name.trim()) errors.name = 'Plan name is required.';
  if (!asDraft) {
    if (!form.performance_framework_id) errors.performance_framework_id = 'Framework is required.';
    if (!form.period_start) errors.period_start = 'Start date is required.';
    if (!form.period_end) errors.period_end = 'End date is required.';
    if (form.period_start && form.period_end && form.period_end < form.period_start) {
      errors.period_end = 'End date must follow start date.';
    }
    if (form.initiative_budget_ceiling && !form.initiative_budget_currency) {
      errors.initiative_budget_currency = 'Currency is required with a budget ceiling.';
    }
    if (form.revised_from_id && !form.revision_reason.trim()) {
      errors.revision_reason = 'Revision reason is required.';
    }
  }
  return errors;
}

const isBlank = (value: unknown) => String(value ?? '').trim() === '';

/** Values a new row starts with; a row holding only these has not been filled in yet. */
const rowDefaults: Record<string, unknown> = {
  colour: perspectiveColourOptions[0]?.value ?? '',
  method: 'swot',
  item_type: 'strength',
  statement_type: 'mission',
  segment_type: 'customer',
  is_customer: true,
  proposition_type: 'expectation'
};
function isRowStarted(row: Record<string, any>): boolean {
  return Object.entries(row).some(
    ([key, value]) =>
      !['id', 'state', 'order'].includes(key) &&
      value !== false &&
      !isBlank(value) &&
      value !== rowDefaults[key]
  );
}

/** The tab each line table sits on. */
const sectionTab = {
  perspectives: 'perspectives',
  themes: 'themes',
  assessment: 'assessment',
  links: 'assessment',
  statements: 'statements',
  segments: 'stakeholders',
  propositions: 'stakeholders',
  ratings: 'stakeholders'
} as const;
const revisionOpen = ref(false);

/** One problem per bad row: names every empty field, else the first rule the row breaks. */
function rowProblem(
  section: keyof typeof sectionTab,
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
        activeTab.value = sectionTab[section];
        focusProblemTarget(...rowTargets(section, index, key));
      }
    }
  ];
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectProblems(asDraft: boolean): ChecklistProblem[] {
  const problems = fieldProblems(collectErrors(asDraft), (field) => {
    activeTab.value = 'details';
    if (field === 'revision_reason') revisionOpen.value = true;
  });
  if (asDraft) return problems;

  perspectiveRows.value.forEach((r, idx) => {
    if (!isRowStarted(r)) return;
    problems.push(
      ...rowProblem('perspectives', r.id, idx, [
        [isBlank(r.perspective_id), 'perspective_id', 'Perspective']
      ])
    );
  });
  themeRows.value.forEach((r, idx) => {
    if (!isRowStarted(r)) return;
    problems.push(
      ...rowProblem('themes', r.id, idx, [
        [isBlank(r.name), 'name', 'Name']
      ])
    );
  });
  assessmentRows.value.forEach((r, idx) => {
    if (!isRowStarted(r)) return;
    problems.push(
      ...rowProblem('assessment', r.id, idx, [
        [isBlank(r.title), 'title', 'Finding']
      ])
    );
  });
  assessmentLinkRows.value.forEach((r, idx) => {
    if (!isRowStarted(r)) return;
    problems.push(
      ...rowProblem('links', r.id, idx, [
        [isBlank(r.strategic_plan_assessment_id), 'strategic_plan_assessment_id', 'Composite Finding'],
        [isBlank(r.source_assessment_id), 'source_assessment_id', 'Source Finding']
      ])
    );
  });
  statementRows.value.forEach((r, idx) => {
    if (!isRowStarted(r)) return;
    problems.push(
      ...rowProblem('statements', r.id, idx, [
        [isBlank(r.statement_type), 'statement_type', 'Type'],
        [isBlank(r.body), 'body', 'Statement']
      ])
    );
  });
  segmentRows.value.forEach((r, idx) => {
    if (!isRowStarted(r)) return;
    problems.push(
      ...rowProblem('segments', r.id, idx, [
        [isBlank(r.name), 'name', 'Segment Name']
      ])
    );
  });
  propositionRows.value.forEach((r, idx) => {
    if (!isRowStarted(r)) return;
    problems.push(
      ...rowProblem('propositions', r.id, idx, [
        [isBlank(r.stakeholder_segment_id), 'stakeholder_segment_id', 'Segment'],
        [isBlank(r.statement), 'statement', 'Statement']
      ])
    );
  });
  ratingRows.value.forEach((r, idx) => {
    if (!isRowStarted(r)) return;
    problems.push(
      ...rowProblem('ratings', r.id, idx, [
        [isBlank(r.stakeholder_segment_id), 'stakeholder_segment_id', 'Segment'],
        [isBlank(r.attribute), 'attribute', 'Attribute'],
        [isBlank(r.rating_scale_point_id), 'rating_scale_point_id', 'Rating']
      ])
    );
  });
  return problems;
}

const {
  items: problemItems,
  isOpen: hasProblems,
  asDraft: problemsAsDraft,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist((asDraft) => collectProblems(asDraft));

/** An inline error goes away once its field is fixed, in step with the checklist. */
watch(
  form,
  () => {
    const left: Record<string, string> = collectErrors(problemsAsDraft.value);
    Object.keys(fieldErrors).forEach((key) => {
      if (!left[key]) delete fieldErrors[key];
    });
  },
  { deep: true }
);

function validate(asDraft: boolean): boolean {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  Object.assign(fieldErrors, collectErrors(asDraft));
  if (checkProblems(asDraft)) return true;
  activeTab.value =
    Object.keys(fieldErrors).length > 0
      ? 'details'
      : sectionTab[problemItems.value[0].id.split('-')[0] as keyof typeof sectionTab];
  return false;
}

function toCodeToken(name: string, fallback: string): string {
  const token = name.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '').slice(0, 6);
  return token || fallback;
}

function save(asDraft: boolean) {
  if (isImmutable.value) return;
  if (!validate(asDraft)) return;

  const planId = existing.value ? existing.value.id : nextNumericId(strategicPlansStore.value);
  const yearTag = (form.period_start || new Date().toISOString().slice(0, 10)).slice(0, 4);
  const generatedCode = existing.value?.code || `SP-${toCodeToken(form.name, 'PLAN')}-${yearTag}`;

  const record = {
    id: planId,
    code: generatedCode,
    name: form.name.trim(),
    description: form.description.trim(),
    entity_id: Number(form.entity_id),
    performance_framework_id: Number(form.performance_framework_id || frameworksStore[0]?.id || 1),
    value_discipline: (form.value_discipline || null) as ValueDiscipline | null,
    plan_state: asDraft ? ('draft' as const) : existing.value?.plan_state && existing.value.plan_state !== 'draft' ? existing.value.plan_state : ('consultation' as const),
    period_start: form.period_start || new Date().toISOString().slice(0, 10),
    period_end: form.period_end || form.period_start || new Date().toISOString().slice(0, 10),
    sponsor_employee_id: form.sponsor_employee_id ? Number(form.sponsor_employee_id) : null,
    owner_employee_id: form.owner_employee_id ? Number(form.owner_employee_id) : null,
    organization_unit_id: form.organization_unit_id ? Number(form.organization_unit_id) : null,
    preparation_committee_id: form.preparation_committee_id ? Number(form.preparation_committee_id) : null,
    committee_id: form.committee_id ? Number(form.committee_id) : null,
    cascading_committee_id: form.cascading_committee_id ? Number(form.cascading_committee_id) : null,
    parent_id: form.parent_id ? Number(form.parent_id) : null,
    revised_from_id: form.revised_from_id ? Number(form.revised_from_id) : null,
    revision_reason: form.revision_reason.trim(),
    revision_initiated_by_employee_id: existing.value?.revision_initiated_by_employee_id ?? (form.revised_from_id ? 201 : null),
    revision_effective_from: form.revision_effective_from || null,
    locked_at: existing.value?.locked_at ?? null,
    locked_by_employee_id: existing.value?.locked_by_employee_id ?? null,
    initiative_budget_ceiling: form.initiative_budget_ceiling !== '' ? Number(form.initiative_budget_ceiling) : null,
    initiative_budget_currency: form.initiative_budget_ceiling !== '' ? form.initiative_budget_currency || 'ETB' : null,
    max_active_initiatives: form.max_active_initiatives !== '' ? Number(form.max_active_initiatives) : null,
    first_results_due: form.first_results_due || null,
    approved_at: existing.value?.approved_at ?? null,
    state: existing.value?.state ?? ('active' as const)
  };

  if (existing.value) {
    const idx = strategicPlansStore.value.findIndex((p) => p.id === planId);
    if (idx !== -1) strategicPlansStore.value[idx] = record;
  } else {
    strategicPlansStore.value.unshift(record);
  }

  // Perspectives
  const pBase = nextNumericId(planPerspectivesStore.value);
  planPerspectivesStore.value = [
    ...planPerspectivesStore.value.filter((r) => r.strategic_plan_id !== planId),
    ...perspectiveRows.value
      .filter((r) => r.perspective_id)
      .map((r, idx) => ({
        id: r.id > 0 ? r.id : pBase + idx,
        strategic_plan_id: planId,
        perspective_id: Number(r.perspective_id),
        weight_percent: r.weight_percent !== '' ? Number(r.weight_percent) : null,
        order: Number(r.order || idx + 1),
        state: (r.state === 'inactive' ? 'inactive' : 'active') as 'active' | 'inactive'
      }))
  ];

  // Themes (keep temp -> real ID map)
  const themeIdMap = new Map<string, number>();
  let tNext = nextNumericId(strategicThemesStore.value);
  const newThemes = themeRows.value
    .filter((r) => String(r.name || '').trim())
    .map((r, idx) => {
      const id = r.id > 0 ? r.id : tNext++;
      themeIdMap.set(String(r.id), id);
      return {
        id,
        strategic_plan_id: planId,
        code: r.code || `T${idx + 1}`,
        name: String(r.name).trim(),
        description: String(r.description || '').trim(),
        strategic_result: String(r.strategic_result || '').trim(),
        category: (r.category || null) as ThemeCategory | null,
        owner_employee_id: r.owner_employee_id ? Number(r.owner_employee_id) : null,
        colour: r.colour || perspectiveColourOptions[0]?.value || '',
        order: Number(r.order || idx + 1),
        state: (r.state === 'inactive' ? 'inactive' : 'active') as 'active' | 'inactive'
      };
    });
  strategicThemesStore.value = [
    ...strategicThemesStore.value.filter((r) => r.strategic_plan_id !== planId),
    ...newThemes
  ];

  // Stakeholder segments (keep temp -> real ID map)
  const prevSegIds = new Set(
    stakeholderSegmentsStore.value.filter((s) => s.strategic_plan_id === planId).map((s) => s.id)
  );
  const segIdMap = new Map<string, number>();
  let sNext = nextNumericId(stakeholderSegmentsStore.value);
  const newSegments = segmentRows.value
    .filter((r) => String(r.name || '').trim())
    .map((r, idx) => {
      const id = r.id > 0 ? r.id : sNext++;
      segIdMap.set(String(r.id), id);
      return {
        id,
        strategic_plan_id: planId,
        code: r.code || `SEG-${toCodeToken(String(r.name), String(idx + 1))}`,
        name: String(r.name).trim(),
        description: String(r.description || '').trim(),
        segment_type: (r.segment_type || 'customer') as StakeholderSegmentType,
        is_customer: Boolean(r.is_customer),
        size_estimate: r.size_estimate !== '' ? Number(r.size_estimate) : null,
        influence_rank: r.influence_rank !== '' ? Number(r.influence_rank) : null,
        owner_employee_id: r.owner_employee_id ? Number(r.owner_employee_id) : null,
        order: Number(r.order || idx + 1),
        state: (r.state === 'inactive' ? 'inactive' : 'active') as 'active' | 'inactive'
      };
    });
  stakeholderSegmentsStore.value = [
    ...stakeholderSegmentsStore.value.filter((r) => r.strategic_plan_id !== planId),
    ...newSegments
  ];

  // Value propositions
  let vpNext = nextNumericId(stakeholderValuePropositionsStore.value);
  const newProps = propositionRows.value
    .filter((r) => r.stakeholder_segment_id && String(r.statement || '').trim() && segIdMap.has(String(r.stakeholder_segment_id)))
    .map((r, idx) => ({
      id: r.id > 0 ? r.id : vpNext++,
      stakeholder_segment_id: segIdMap.get(String(r.stakeholder_segment_id))!,
      proposition_type: (r.proposition_type || 'expectation') as ValuePropositionType,
      attribute: (r.attribute || null) as ValueAttribute | null,
      product_service: String(r.product_service || '').trim(),
      statement: String(r.statement).trim(),
      perspective_id: r.perspective_id ? Number(r.perspective_id) : null,
      priority: r.priority !== '' ? Number(r.priority) : null,
      is_published: Boolean(r.is_published),
      published_at: r.published_at || null,
      published_until: r.published_until || null,
      service_standard: String(r.service_standard || '').trim(),
      order: Number(r.order || idx + 1),
      state: (r.state === 'inactive' ? 'inactive' : 'active') as 'active' | 'inactive'
    }));
  stakeholderValuePropositionsStore.value = [
    ...stakeholderValuePropositionsStore.value.filter((vp) => !prevSegIds.has(vp.stakeholder_segment_id)),
    ...newProps
  ];

  // Segment ratings
  let rtNext = nextNumericId(stakeholderSegmentRatingsStore.value);
  const newRatings = ratingRows.value
    .filter((r) => r.stakeholder_segment_id && r.attribute && r.rating_scale_point_id && segIdMap.has(String(r.stakeholder_segment_id)))
    .map((r) => ({
      id: r.id > 0 ? r.id : rtNext++,
      stakeholder_segment_id: segIdMap.get(String(r.stakeholder_segment_id))!,
      attribute: r.attribute as StakeholderAttribute,
      rating_scale_point_id: Number(r.rating_scale_point_id),
      note: String(r.note || '').trim(),
      state: (r.state === 'inactive' ? 'inactive' : 'active') as 'active' | 'inactive'
    }));
  stakeholderSegmentRatingsStore.value = [
    ...stakeholderSegmentRatingsStore.value.filter((rt) => !prevSegIds.has(rt.stakeholder_segment_id)),
    ...newRatings
  ];

  // Assessment findings
  const prevAssessmentIds = new Set(
    planAssessmentsStore.value.filter((a) => a.strategic_plan_id === planId).map((a) => a.id)
  );
  const assessIdMap = new Map<string, number>();
  let aNext = nextNumericId(planAssessmentsStore.value);
  const newAssessments = assessmentRows.value
    .filter((r) => String(r.title || '').trim())
    .map((r, idx) => {
      const id = r.id > 0 ? r.id : aNext++;
      assessIdMap.set(String(r.id), id);
      return {
        id,
        strategic_plan_id: planId,
        method: (r.method || 'swot') as AssessmentMethod,
        item_type: (r.item_type || 'strength') as AssessmentItemType,
        pestle_factor: r.method === 'pestle' && r.pestle_factor ? (r.pestle_factor as PestleFactor) : null,
        category: ['strength', 'weakness'].includes(r.item_type) && r.category ? (r.category as AssessmentCategory) : null,
        sub_category: String(r.sub_category || '').trim(),
        time_frame_from: r.item_type === 'opportunity' && r.time_frame_from ? r.time_frame_from : null,
        time_frame_to: r.item_type === 'opportunity' && r.time_frame_to ? r.time_frame_to : null,
        contingency_plan: ['opportunity', 'threat'].includes(r.item_type) ? String(r.contingency_plan || '').trim() : '',
        strategic_theme_id: r.strategic_theme_id ? themeIdMap.get(String(r.strategic_theme_id)) ?? null : null,
        performance_directive_id: r.performance_directive_id ? Number(r.performance_directive_id) : null,
        perspective_id: r.perspective_id ? Number(r.perspective_id) : null,
        stakeholder_segment_id: r.stakeholder_segment_id ? segIdMap.get(String(r.stakeholder_segment_id)) ?? null : null,
        organization_unit_id: r.organization_unit_id ? Number(r.organization_unit_id) : null,
        title: String(r.title).trim(),
        body: String(r.body || '').trim(),
        evidence: String(r.evidence || '').trim(),
        impact: (r.impact || null) as AssessmentImpact | null,
        likelihood: ['opportunity', 'threat'].includes(r.item_type) && r.likelihood ? (r.likelihood as AssessmentImpact) : null,
        priority: r.priority !== '' ? Number(r.priority) : null,
        source_assessment_id: null,
        order: Number(r.order || idx + 1),
        state: (r.state === 'inactive' ? 'inactive' : 'active') as 'active' | 'inactive'
      };
    });
  planAssessmentsStore.value = [
    ...planAssessmentsStore.value.filter((r) => r.strategic_plan_id !== planId),
    ...newAssessments
  ];

  // Assessment links
  let lNext = nextNumericId(assessmentItemLinksStore.value);
  const newLinks = assessmentLinkRows.value
    .filter(
      (l) =>
        l.strategic_plan_assessment_id &&
        l.source_assessment_id &&
        l.strategic_plan_assessment_id !== l.source_assessment_id &&
        assessIdMap.has(String(l.strategic_plan_assessment_id)) &&
        assessIdMap.has(String(l.source_assessment_id))
    )
    .map((l) => ({
      id: l.id > 0 ? l.id : lNext++,
      strategic_plan_assessment_id: assessIdMap.get(String(l.strategic_plan_assessment_id))!,
      source_assessment_id: assessIdMap.get(String(l.source_assessment_id))!,
      note: String(l.note || '').trim(),
      state: (l.state === 'inactive' ? 'inactive' : 'active') as 'active' | 'inactive'
    }));
  assessmentItemLinksStore.value = [
    ...assessmentItemLinksStore.value.filter((l) => !prevAssessmentIds.has(l.strategic_plan_assessment_id)),
    ...newLinks
  ];

  // Statements
  let stNext = nextNumericId(planStatementsStore.value);
  const newStatements = statementRows.value
    .filter((r) => String(r.body || '').trim())
    .map((r, idx) => ({
      id: r.id > 0 ? r.id : stNext++,
      strategic_plan_id: planId,
      statement_type: (r.statement_type || 'mission') as PlanStatementType,
      title: String(r.title || '').trim(),
      body: String(r.body).trim(),
      company_value: String(r.company_value || '').trim(),
      horizon_date: r.horizon_date || null,
      order: Number(r.order || idx + 1),
      state: (r.state === 'inactive' ? 'inactive' : 'active') as 'active' | 'inactive'
    }));
  planStatementsStore.value = [
    ...planStatementsStore.value.filter((r) => r.strategic_plan_id !== planId),
    ...newStatements
  ];

  isDraft.value = asDraft;
  isSaved.value = true;
  toast.success(asDraft ? `Saved "${record.name}" as draft.` : `Saved "${record.name}".`);
  router.push('/pms/strategic-plans');
}
</script>

<template>
  <div class="d1-page">
    <!-- Transparent Top Breadcrumb Bar (3-dot menu holds Save as Draft) -->
    <div class="d1-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="isDraft" />
        </template>
      </AppBreadcrumb>
      <div class="d1-top-actions">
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
          :is-undo="canUndo"
          size="md"
          :disabled="isImmutable"
          @clear="clearForm"
          @undo="undoChanges"
        />

        <AppButton variant="primary" size="md" :disabled="isImmutable" @click="save(false)">
          Save
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      :action-label="problemsAsDraft ? 'Save as Draft' : 'Save'"
      @select="goToProblem"
      @action="save(problemsAsDraft)"
      @close="clearProblems"
    />

    <!-- Primary Tabs OUTSIDE the card on the page canvas -->
    <div class="d1-tabs-row">
      <BaseTabs v-model="activeTab" :tabs="tabs" type="rounded" :showCount="true" />
    </div>

    <!-- TAB 1: DETAILS -->
    <template v-if="activeTab === 'details'">
      <BaseAlert
        v-if="isImmutable"
        type="subtle"
        status="info"
        :title="existing?.plan_state === 'closed' ? 'Plan Closed' : 'Plan Locked'"
        description="This strategic plan is immutable. Use Create Revision from the directory or detail page to make changes."
      >
        <template #title-badge>
          <BaseBadge color="blue" size="sm">{{ existing?.plan_state === 'closed' ? 'Closed' : 'Locked' }}</BaseBadge>
        </template>
      </BaseAlert>

      <section class="d1-card">
        <div class="d1-form-grid">
          <FormEntitySelect
            v-model="form.entity_id"
            label="Entity"
            placeholder="Select Entity"
            :options="getD1EntityOptions()"
            :ignore-permission-lock="true"
            required
            :error="fieldErrors.entity_id"
            data-problem="entity_id"
            :disabled="isImmutable"
            @update:modelValue="clearError('entity_id')"
          />
          <FormInput v-model="form.name" label="Name" required :error="fieldErrors.name" data-problem="name" :disabled="isImmutable" @update:modelValue="clearError('name')" />
          <FormSelect
            v-model="form.performance_framework_id"
            label="Framework"
            placeholder="Select Framework"
            :options="frameworkOptions"
            required
            :error="fieldErrors.performance_framework_id"
            data-problem="performance_framework_id"
            :disabled="isImmutable"
            @update:modelValue="clearError('performance_framework_id')"
          />
          <FormInput v-model="form.period_start" type="date" label="Period Start" required :error="fieldErrors.period_start" data-problem="period_start" :disabled="isImmutable" @update:modelValue="clearError('period_start')" />
          <FormInput v-model="form.period_end" type="date" label="Period End" required :error="fieldErrors.period_end" data-problem="period_end" :disabled="isImmutable" @update:modelValue="clearError('period_end')" />
          <FormSelect v-model="form.value_discipline" label="Value Discipline" placeholder="Select Discipline" :options="valueDisciplineOptions" clearable :disabled="isImmutable" />
          <FormSelect v-model="form.sponsor_employee_id" label="Executive Sponsor" placeholder="Select Sponsor" :options="employeeOptions" clearable :disabled="isImmutable" />
          <FormSelect v-model="form.owner_employee_id" label="Plan Owner" placeholder="Select Owner" :options="employeeOptions" clearable :disabled="isImmutable" />
          <FormSelect v-model="form.organization_unit_id" label="Planning Unit" placeholder="Select Unit" :options="unitOptions" clearable :disabled="isImmutable" />
          <FormSelect v-model="form.parent_id" label="Parent Plan" placeholder="Select Plan" :options="parentPlanOptions" clearable :disabled="isImmutable" />
        </div>
      </section>

      <section class="d1-card">
        <div class="d1-form-grid">
          <FormSelect v-model="form.preparation_committee_id" label="Drafting Committee" placeholder="Select Committee" :options="committeeOptions" clearable :disabled="isImmutable" />
          <FormSelect v-model="form.committee_id" label="Approving Committee" placeholder="Select Committee" :options="committeeOptions" clearable :disabled="isImmutable" />
          <FormSelect v-model="form.cascading_committee_id" label="Cascading Committee" placeholder="Select Committee" :options="committeeOptions" clearable :disabled="isImmutable" />
          <FormInput v-model="form.initiative_budget_ceiling" type="number" label="Initiative Budget Ceiling" :disabled="isImmutable" />
          <FormSelect
            v-model="form.initiative_budget_currency"
            label="Budget Currency"
            placeholder="Select Currency"
            :options="currencyOptions"
            :required="Boolean(form.initiative_budget_ceiling)"
            :error="fieldErrors.initiative_budget_currency"
            data-problem="initiative_budget_currency"
            :disabled="isImmutable"
            @update:modelValue="clearError('initiative_budget_currency')"
          />
          <FormInput v-model="form.max_active_initiatives" type="number" label="Max Active Initiatives" :disabled="isImmutable" />
          <FormInput v-model="form.first_results_due" type="date" label="First Results Due" :disabled="isImmutable" />
        </div>
      </section>

      <BaseCollapsible v-if="form.revised_from_id" v-model="revisionOpen" title="Revision & Lineage" chevronPosition="inline" radius="lg">
        <div class="d1-form-grid">
          <FormInput v-model="form.revision_effective_from" type="date" label="Revision Effective From" :disabled="isImmutable" />
          <div class="d1-span-2">
            <FormRichText v-model="form.revision_reason" placeholder="" :max-length="5000" :error="fieldErrors.revision_reason" data-problem="revision_reason" :disabled="isImmutable" @update:modelValue="clearError('revision_reason')" />
          </div>
        </div>
      </BaseCollapsible>

      <BaseCollapsible title="Description" chevronPosition="inline" :default-open="false" radius="lg">
        <FormRichText v-model="form.description" placeholder="" :max-length="5000" :disabled="isImmutable" />
      </BaseCollapsible>
    </template>

    <!-- TAB 2: PERSPECTIVES -->
    <template v-else-if="activeTab === 'perspectives'">
      <BaseAlert
        v-if="hasSelectedPerspective && (!selectedFramework || (selectedFramework.uses_perspectives && selectedFramework.uses_weights)) && perspectiveWeightSum !== weightTarget"
        type="subtle"
        status="warning"
        :title="`Weight Balance (${perspectiveWeightSum}% / ${weightTarget}%)`"
        description="Drafts may be saved incomplete, but selected perspective weights must reconcile before submitting."
      >
        <template #title-badge>
          <BaseBadge color="warning" size="sm">
            Gap {{ (weightTarget - perspectiveWeightSum).toFixed(0) }}%
          </BaseBadge>
        </template>
      </BaseAlert>

      <section class="d1-card" data-problem="perspectives">
        <div class="d1-section-header">
          <div>
            <h2 class="d1-section-title">Plan Perspectives</h2>
            <p class="d1-section-desc">Choose the framework perspectives this plan activates, with target weights and map order.</p>
          </div>
          <div class="d1-stat-box">
            <span class="d1-stat-label">Weight Sum</span>
            <span class="d1-stat-value">{{ perspectiveWeightSum }}%</span>
          </div>
        </div>
        <DynamicSubTable
          v-model="perspectiveRows"
          :columns="perspectiveCols"
          entityName="Perspective"
          entityNamePlural="Perspectives"
          :newRowFactory="() => makeEmptyPerspective(perspectiveRows.length + 1)"
        >
          <template #expand-modal="{ row }">
            <div class="d1-modal-grid">
              <FormSelect v-model="row.perspective_id" label="Perspective" placeholder="Select Perspective" :options="frameworkPerspectiveOptions" :teleport="true" required />
              <FormInput v-model="row.weight_percent" type="number" label="Weight (%)" />
              <FormInput v-model="row.order" type="number" label="Display Order" />
              <FormSelect v-model="row.state" label="State" placeholder="Select State" :options="stateFilterOptions" :teleport="true" />
            </div>
          </template>
        </DynamicSubTable>
      </section>
    </template>

    <!-- TAB 3: THEMES -->
    <section v-else-if="activeTab === 'themes'" class="d1-card" data-problem="themes">
      <div class="d1-section-header">
        <div>
          <h2 class="d1-section-title">Strategic Themes</h2>
          <p class="d1-section-desc">Pillars or LogFrame result areas grouping objectives across perspectives.</p>
        </div>
        <div class="d1-stat-box">
          <span class="d1-stat-label">Themes</span>
          <span class="d1-stat-value">{{ themeRows.length }}</span>
        </div>
      </div>
      <DynamicSubTable
        v-model="themeRows"
        :columns="themeCols"
        entityName="Theme"
        entityNamePlural="Themes"
        :newRowFactory="() => makeEmptyTheme(themeRows.length + 1)"
      >
        <template #expand-modal="{ row }">
          <div class="d1-modal-grid">
            <FormInput v-model="row.name" label="Name" required />
            <FormSelect v-model="row.category" label="Category" placeholder="Select Category" :options="themeCategoryOptions" :teleport="true" clearable />
            <FormSelect v-model="row.owner_employee_id" label="Owner" placeholder="Select Owner" :options="employeeOptions" :teleport="true" clearable />
            <FormSelect v-model="row.colour" label="Colour" placeholder="Select Colour" :options="perspectiveColourOptions" :teleport="true" />
            <FormInput v-model="row.order" type="number" label="Display Order" />
            <FormSelect v-model="row.state" label="State" placeholder="Select State" :options="stateFilterOptions" :teleport="true" />
            <FormTextarea v-model="row.strategic_result" label="Strategic Result" class="d1-span-2" />
            <FormTextarea v-model="row.description" label="Description" class="d1-span-2" />
          </div>
        </template>
      </DynamicSubTable>
    </section>

    <!-- TAB 4: ASSESSMENT -->
    <template v-else-if="activeTab === 'assessment'">
      <BaseAlert
        v-if="selectedFramework?.framework_type_lookup_value_id === 'balanced_scorecard' && namedAssessmentCount === 0"
        type="subtle"
        status="warning"
        title="Assessment Required Before Consultation"
        description="On balanced scorecard frameworks, add at least one SWOT, PESTLE, or policy-review finding before leaving consultation."
      >
        <template #title-badge>
          <BaseBadge color="warning" size="sm">0 Findings</BaseBadge>
        </template>
      </BaseAlert>

      <section class="d1-card" data-problem="assessment">
        <div class="d1-section-header">
          <div>
            <h2 class="d1-section-title">Assessment Findings</h2>
            <p class="d1-section-desc">SWOT, PESTLE, mandate, and policy findings opening the strategic plan.</p>
          </div>
          <div class="d1-stat-box">
            <span class="d1-stat-label">Findings</span>
            <span class="d1-stat-value">{{ assessmentRows.length }}</span>
          </div>
        </div>
        <DynamicSubTable
          v-model="assessmentRows"
          :columns="assessmentCols"
          entityName="Finding"
          entityNamePlural="Findings"
          :newRowFactory="() => makeEmptyAssessment(assessmentRows.length + 1)"
        >
          <template #expand-modal="{ row }">
            <div class="d1-modal-grid">
              <FormInput v-model="row.title" label="Finding Name" required class="d1-span-2" />
              <FormSelect v-model="row.method" label="Method" placeholder="Select Method" :options="assessmentMethodOptions" :teleport="true" />
              <FormSelect v-model="row.item_type" label="Item Type" placeholder="Select Type" :options="assessmentItemTypeOptions" :teleport="true" />
              <FormSelect v-if="row.method === 'pestle'" v-model="row.pestle_factor" label="PESTLE Factor" placeholder="Select Factor" :options="pestleFactorOptions" :teleport="true" clearable />
              <FormSelect v-if="['strength', 'weakness'].includes(row.item_type)" v-model="row.category" label="Internal Category" placeholder="Select Category" :options="assessmentCategoryOptions" :teleport="true" clearable />
              <FormInput v-model="row.sub_category" label="Sub-Category" />
              <FormSelect v-model="row.impact" label="Impact" placeholder="Select Impact" :options="assessmentImpactOptions" :teleport="true" clearable />
              <FormSelect v-if="['opportunity', 'threat'].includes(row.item_type)" v-model="row.likelihood" label="Likelihood" placeholder="Select Likelihood" :options="assessmentImpactOptions" :teleport="true" clearable />
              <FormInput v-if="row.item_type === 'opportunity'" v-model="row.time_frame_from" type="date" label="Window Opens" />
              <FormInput v-if="row.item_type === 'opportunity'" v-model="row.time_frame_to" type="date" label="Window Closes" />
              <FormSelect v-model="row.strategic_theme_id" label="Theme" placeholder="Select Theme" :options="themeRefOptions" :teleport="true" clearable />
              <FormSelect v-model="row.performance_directive_id" label="Directive" placeholder="Select Directive" :options="directiveOptions" :teleport="true" clearable />
              <FormSelect v-model="row.perspective_id" label="Perspective" placeholder="Select Perspective" :options="frameworkPerspectiveOptions" :teleport="true" clearable />
              <FormSelect v-model="row.stakeholder_segment_id" label="Segment" placeholder="Select Segment" :options="segmentRefOptions" :teleport="true" clearable />
              <FormSelect v-model="row.organization_unit_id" label="Unit" placeholder="Select Unit" :options="unitOptions" :teleport="true" clearable />
              <FormInput v-model="row.priority" type="number" label="Priority Rank" />
              <FormInput v-model="row.order" type="number" label="Display Order" />
              <FormSelect v-model="row.state" label="State" placeholder="Select State" :options="stateFilterOptions" :teleport="true" />
              <FormTextarea v-model="row.body" label="Finding Detail" class="d1-span-2" />
              <FormTextarea v-model="row.evidence" label="Evidence" class="d1-span-2" />
              <FormTextarea v-if="['opportunity', 'threat'].includes(row.item_type)" v-model="row.contingency_plan" label="Contingency Plan" class="d1-span-2" />
            </div>
          </template>
        </DynamicSubTable>
      </section>

      <section class="d1-card" data-problem="links">
        <div class="d1-section-header">
          <div>
            <h2 class="d1-section-title">Composite Finding Links</h2>
            <p class="d1-section-desc">Link pains, enablers, and strategic issues back to underlying SWOT findings.</p>
          </div>
          <div class="d1-stat-box">
            <span class="d1-stat-label">Links</span>
            <span class="d1-stat-value">{{ assessmentLinkRows.length }}</span>
          </div>
        </div>
        <DynamicSubTable
          v-model="assessmentLinkRows"
          :columns="assessmentLinkCols"
          entityName="Link"
          entityNamePlural="Links"
          :newRowFactory="() => makeEmptyAssessmentLink()"
        >
          <template #expand-modal="{ row }">
            <div class="d1-modal-grid">
              <FormSelect v-model="row.strategic_plan_assessment_id" label="Composite Finding" placeholder="Select Finding" :options="compositeAssessmentOptions" :teleport="true" required />
              <FormSelect v-model="row.source_assessment_id" label="Source Finding" placeholder="Select Finding" :options="sourceAssessmentOptions" :teleport="true" required />
              <FormSelect v-model="row.state" label="State" placeholder="Select State" :options="stateFilterOptions" :teleport="true" />
              <FormTextarea v-model="row.note" label="Note" class="d1-span-2" />
            </div>
          </template>
        </DynamicSubTable>
      </section>
    </template>

    <!-- TAB 5: STATEMENTS -->
    <section v-else-if="activeTab === 'statements'" class="d1-card" data-problem="statements">
      <div class="d1-section-header">
        <div>
          <h2 class="d1-section-title">Guiding Statements</h2>
          <p class="d1-section-desc">Mission, vision, core values, destination statements, BHAG, and mandates.</p>
        </div>
        <div class="d1-stat-box">
          <span class="d1-stat-label">Statements</span>
          <span class="d1-stat-value">{{ statementRows.length }}</span>
        </div>
      </div>
      <DynamicSubTable
        v-model="statementRows"
        :columns="statementCols"
        entityName="Statement"
        entityNamePlural="Statements"
        :newRowFactory="() => makeEmptyStatement(statementRows.length + 1)"
      >
        <template #expand-modal="{ row }">
          <div class="d1-modal-grid">
            <FormSelect v-model="row.statement_type" label="Statement Type" placeholder="Select Type" :options="planStatementTypeOptions" :teleport="true" required />
            <FormInput v-model="row.title" label="Name" />
            <FormInput v-model="row.company_value" label="HR Company Value" />
            <FormInput v-model="row.horizon_date" type="date" label="Horizon Date" />
            <FormInput v-model="row.order" type="number" label="Display Order" />
            <FormSelect v-model="row.state" label="State" placeholder="Select State" :options="stateFilterOptions" :teleport="true" />
            <FormTextarea v-model="row.body" label="Statement Body" required class="d1-span-2" />
          </div>
        </template>
      </DynamicSubTable>
    </section>

    <!-- TAB 6: STAKEHOLDERS -->
    <template v-else>
      <section class="d1-card" data-problem="segments">
        <div class="d1-section-header">
          <div>
            <h2 class="d1-section-title">Stakeholder Segments</h2>
            <p class="d1-section-desc">Customer, beneficiary, regulator, donor, and partner groups served or answered to.</p>
          </div>
          <div class="d1-stat-box">
            <span class="d1-stat-label">Segments</span>
            <span class="d1-stat-value">{{ segmentRows.length }}</span>
          </div>
        </div>
        <DynamicSubTable
          v-model="segmentRows"
          :columns="segmentCols"
          entityName="Segment"
          entityNamePlural="Segments"
          :newRowFactory="() => makeEmptySegment(segmentRows.length + 1)"
        >
          <template #expand-modal="{ row }">
            <div class="d1-modal-grid">
              <FormInput v-model="row.name" label="Segment Name" required />
              <FormSelect v-model="row.segment_type" label="Segment Type" placeholder="Select Type" :options="stakeholderSegmentTypeOptions" :teleport="true" />
              <FormSelect v-model="row.owner_employee_id" label="Owner" placeholder="Select Owner" :options="employeeOptions" :teleport="true" clearable />
              <FormInput v-model="row.size_estimate" type="number" label="Size Estimate" />
              <FormInput v-model="row.influence_rank" type="number" label="Influence Rank" />
              <FormInput v-model="row.order" type="number" label="Display Order" />
              <FormSelect v-model="row.state" label="State" placeholder="Select State" :options="stateFilterOptions" :teleport="true" />
              <FormCheckbox v-model="row.is_customer" label="Customer Perspective" description="Placed in the Customer perspective" />
              <FormTextarea v-model="row.description" label="Description" class="d1-span-2" />
            </div>
          </template>
        </DynamicSubTable>
      </section>

      <section class="d1-card" data-problem="propositions">
        <div class="d1-section-header">
          <div>
            <h2 class="d1-section-title">Value Propositions</h2>
            <p class="d1-section-desc">Expectations, promises, requirements, and dissatisfiers per stakeholder segment.</p>
          </div>
          <div class="d1-stat-box">
            <span class="d1-stat-label">Propositions</span>
            <span class="d1-stat-value">{{ propositionRows.length }}</span>
          </div>
        </div>
        <DynamicSubTable
          v-model="propositionRows"
          :columns="propositionCols"
          entityName="Proposition"
          entityNamePlural="Propositions"
          :newRowFactory="() => makeEmptyProposition(propositionRows.length + 1)"
        >
          <template #expand-modal="{ row }">
            <div class="d1-modal-grid">
              <FormSelect v-model="row.stakeholder_segment_id" label="Segment" placeholder="Select Segment" :options="segmentRefOptions" :teleport="true" required />
              <FormSelect v-model="row.proposition_type" label="Type" placeholder="Select Type" :options="valuePropositionTypeOptions" :teleport="true" />
              <FormSelect v-model="row.attribute" label="Value Attribute" placeholder="Select Attribute" :options="valueAttributeOptions" :teleport="true" clearable />
              <FormInput v-model="row.product_service" label="Product / Service" />
              <FormSelect v-model="row.perspective_id" label="Perspective" placeholder="Select Perspective" :options="frameworkPerspectiveOptions" :teleport="true" clearable />
              <FormInput v-model="row.priority" type="number" label="Priority" />
              <FormInput v-model="row.order" type="number" label="Display Order" />
              <FormSelect v-model="row.state" label="State" placeholder="Select State" :options="stateFilterOptions" :teleport="true" />
              <FormCheckbox v-model="row.is_published" label="Published Charter" description="Visible to the stakeholder group" class="d1-span-2" />
              <FormInput v-if="row.is_published" v-model="row.published_at" type="date" label="Published At" />
              <FormInput v-if="row.is_published" v-model="row.published_until" type="date" label="Published Until" />
              <FormInput v-model="row.service_standard" label="Service Standard" class="d1-span-2" />
              <FormTextarea v-model="row.statement" label="Statement" required class="d1-span-2" />
            </div>
          </template>
        </DynamicSubTable>
      </section>

      <section class="d1-card" data-problem="ratings">
        <div class="d1-section-header">
          <div>
            <h2 class="d1-section-title">Segment Ratings</h2>
            <p class="d1-section-desc">High / Medium / Low ratings per stakeholder attribute from the shared HML scale.</p>
          </div>
          <div class="d1-stat-box">
            <span class="d1-stat-label">Ratings</span>
            <span class="d1-stat-value">{{ ratingRows.length }}</span>
          </div>
        </div>
        <DynamicSubTable
          v-model="ratingRows"
          :columns="ratingCols"
          entityName="Rating"
          entityNamePlural="Ratings"
          :newRowFactory="() => makeEmptyRating()"
        >
          <template #expand-modal="{ row }">
            <div class="d1-modal-grid">
              <FormSelect v-model="row.stakeholder_segment_id" label="Segment" placeholder="Select Segment" :options="segmentRefOptions" :teleport="true" required />
              <FormSelect v-model="row.attribute" label="Attribute" placeholder="Select Attribute" :options="stakeholderAttributeOptions" :teleport="true" required />
              <FormSelect v-model="row.rating_scale_point_id" label="Rating" placeholder="Select Rating" :options="hmlRatingPointOptions" :teleport="true" required />
              <FormSelect v-model="row.state" label="State" placeholder="Select State" :options="stateFilterOptions" :teleport="true" />
              <FormTextarea v-model="row.note" label="Note" class="d1-span-2" />
            </div>
          </template>
        </DynamicSubTable>
      </section>
    </template>
  </div>
</template>

<style scoped src="./d1Styles.css"></style>
