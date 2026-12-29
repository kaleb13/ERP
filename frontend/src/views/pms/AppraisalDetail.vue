<script setup lang="ts">
import { computed, reactive, ref, watch, onMounted, onActivated } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Play,
  Layers,
  Sparkles,
  FileCheck,
  Sliders,
  Download,
  Printer,
  FileDown,
  MoreVertical,
  CheckCircle2,
  Plus,
  Trash2,
  Edit2
} from 'lucide-vue-next';
import ActivityLogSection from '../../components/common/ui/ActivityLogSection.vue';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import ApprovalWorkflowRail, { type ApprovalWorkflowStep, type ApprovalResolutionOption, type ApprovalStatusSummary } from '../../components/common/workflow/ApprovalWorkflowRail.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseButton from '../../components/common/ui/BaseButton.vue';
import BaseModal from '../../components/common/overlays/BaseModal.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs from '../../components/common/navigation/BaseTabs.vue';
import BaseTooltip from '../../components/common/ui/BaseTooltip.vue';
import FormFileUpload from '../../components/common/forms/FormFileUpload.vue';
import FormRadio from '../../components/common/forms/FormRadio.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import FormToggle from '../../components/common/forms/FormToggle.vue';
import { getAppraisalLockInfo, getAppraisalDeleteBlocker } from './pmsReferenceGuards';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate, todayIso } from '../../utils/dateFormat';
import {
  appraisalsStore,
  getAppraisalComponents,
  getAppraisalFindings,
  getScorecardFindings,
  getFinalScore,
  findSchemeComponent,
  appraisalStateLabel,
  getCriterionRatings,
  criterionRatingsStore,
  nextCriterionRatingId,
  recomputeAppraisal,
  removeAppraisal,
  nextFindingId,
  performanceFindingsStore,
  describeRater,
  componentStateLabel,
  appraisalStateColor,
  evaluationBasisColor,
  evaluationBasisLabel,
  componentStateColor,
  findingDomainLabel,
  findingKindOptions,
  findingDomainOptions,
  type FindingKind,
  type FindingDomain,
  type FindingSource,
  type EmployeeAgreement,
  type AppraisalComponent
} from './appraisalData';
import { evaluationCriteriaSetsStore, competencyCatalogOptions } from './evaluationCriteriaSetData';
import { specialCasesStore, getLateWriteBlocker, expireLapsedExtensions } from './evaluationExceptionData';
import { getComponentTypeLabel, getEvaluatorSourceLabel } from './evaluationSchemeData';
import {
  findLegacyBatch,
  isSelfApprovalBlocked,
  findEmployee,
  currentEmployeeId,
  entityName,
  findPeriod,
  findRatingLevel,
  findUnit,
  findJobPosition,
  findJobGrade
} from './evaluationSharedData';
import { evaluatorSourceOptions } from './outcomeRulesData';
import { getLeafCriteria, getCriteriaSetPoints, weightedScore } from './performanceSurveyData';
import { getPmsRecordActivityLogs, recordPmsActivityChange, removePmsRecordActivityLogs } from './pmsActivityLogData';
import {
  triggerDossierDownload,
  triggerDossierPrint,
  triggerDossierCsvExport,
  type DossierExportSpec
} from './pmsDossierExport';
import { scorecardEvaluationsStore } from './scorecardEvaluationData';

interface RubricEntry {
  pointId: string;
  comment: string;
}

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const appraisalId = computed(() => Number(route.params.id));
const appraisal = computed(() =>
appraisalsStore.value.find((appraisal2) => appraisal2.id === appraisalId.value) ?? null
);
const TAB_IDS = ['components', 'findings', 'signatures', 'overview'];
const activeTab = ref(
  TAB_IDS.includes(String(route.query.tab)) ? String(route.query.tab) : 'components'
);
const railCollapsed = ref(false);
const showPlanningFindings = ref(true);
const components = computed(() => appraisal.value ? getAppraisalComponents(appraisal.value.id) : []);
const findings = computed(() => appraisal.value ? getAppraisalFindings(appraisal.value.id) : []);

const scorecardFindings = computed(() => getScorecardFindings(appraisal.value?.scorecard_id));

const strengths = computed(() =>
findings.value.filter((finding) => finding.kind_lookup_value_id === 'strength')
);
const gaps = computed(() => findings.value.filter((finding) => finding.kind_lookup_value_id === 'gap'));
const finalScore = computed(() => appraisal.value ? getFinalScore(appraisal.value) : null);

const legacyBatch = computed(() => findLegacyBatch(appraisal.value?.legacy_import_batch_id));

const specialCase = computed(() => {
  return appraisal.value?.performance_special_case_id && specialCasesStore.value.find((specialCase2) => {
    return specialCase2.id === appraisal.value?.performance_special_case_id;
  }) || null;
});

const isCompleted = computed(() => appraisal.value?.appraisal_state_lookup_value_id === 'completed');

// After the evaluation due date, rating, submitting and signing need a covering approved extension.
const lateBlocker = computed(() => {
  const current = appraisal.value;
  if (!current || isCompleted.value) return '';
  return getLateWriteBlocker(current.performance_period_id, current.organization_unit_id, current.employee_id);
});

function refuseLateWrite(): boolean {
  if (!lateBlocker.value) return false;
  toast.error('Evaluation Window Closed', lateBlocker.value);
  return true;
}

// Pages are kept alive, so this runs on every visit, not only the first.
onActivated(() => {
  expireLapsedExtensions();
});


const tabs = computed(() => [
  { id: 'components', label: 'Components', icon: Layers, count: components.value.length },
  { id: 'findings', label: 'Findings', icon: Sparkles, count: findings.value.length },
  { id: 'signatures', label: 'Signatures', icon: FileCheck },
  { id: 'overview', label: 'Overview', icon: Sliders }
]);

const breadcrumbs = computed(() => [{ label: 'Appraisals', to: '/pms/appraisals' }, { label: appraisal.value ? appraisal.value.code : 'Appraisal' }]);

const activityEntries = computed(() => getPmsRecordActivityLogs('appraisal', appraisal.value?.id));

function plainText(html: string|null|undefined) {
  return html && html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() || '—';
}

const decision = ref('');
const decisionRemark = ref('');
const decisionError = ref('');
const isSelfApproval = computed(() =>
  appraisal.value
    ? isSelfApprovalBlocked(appraisal.value.performance_framework_id, appraisal.value.employee_id)
    : false
);
const showDecision = computed(() =>
  appraisal.value
    ? ['self_review', 'team_review', 'supervisor_review', 'calibration', 'acknowledged'].includes(appraisal.value.appraisal_state_lookup_value_id)
    : false
);

const decisionOptions = computed<ApprovalResolutionOption[]>(() => {
  if (!appraisal.value) {
    return [];
  }
  const appraisalStateLookupValueId = appraisal.value.appraisal_state_lookup_value_id;
  return (
    appraisalStateLookupValueId === 'acknowledged'
      ? [{ value: 'complete', label: 'Approve and Complete' }]
      : appraisalStateLookupValueId === 'supervisor_review' || appraisalStateLookupValueId === 'calibration'
      ? [{ value: 'send_ack', label: 'Sign and Request Acknowledgment' }]
      : [{ value: 'advance_sup', label: 'Advance to Supervisor Review' }]
  );
});

const approvalSteps = computed<ApprovalWorkflowStep[]>(() => {
  const current = appraisal.value;
  if (!current) {
    return [];
  }
  const appraisalStateLookupValueId = current.appraisal_state_lookup_value_id;
  return [
    {
      id: 'raters',
      title: 'Component Ratings',
      subtitle: 'Plan, team, committee, supervisor, and self slices',
      state: ['not_started', 'self_review', 'team_review'].includes(appraisalStateLookupValueId) ? 'active' : 'done'
    },
    {
      id: 'supervisor',
      title: 'Appraiser Sign-Off',
      subtitle: findEmployee(current.appraiser_employee_id)?.name || 'Immediate supervisor',
      timestamp: current.appraiser_signed_at ? formatDisplayDate(current.appraiser_signed_at) : undefined,
      state: current.appraiser_signed_at ? 'done' : appraisalStateLookupValueId === 'supervisor_review' || appraisalStateLookupValueId === 'calibration' ? 'active' : 'queued'
    },
    {
      id: 'employee',
      title: 'Employee Acknowledgment',
      subtitle: findEmployee(current.employee_id)?.name || 'Evaluated employee',
      timestamp: current.employee_signed_at ? formatDisplayDate(current.employee_signed_at) : undefined,
      state: appraisalStateLookupValueId === 'disputed' ? 'error' : current.employee_signed_at ? 'done' : appraisalStateLookupValueId === 'awaiting_acknowledgment' ? 'active' : 'queued'
    },
    {
      id: 'final',
      title: 'Final Workflow Approval',
      subtitle: findEmployee(current.approved_by_employee_id)?.name || 'Next-level approver',
      timestamp: current.approved_at ? formatDisplayDate(current.approved_at) : undefined,
      state: appraisalStateLookupValueId === 'completed' ? 'done' : appraisalStateLookupValueId === 'acknowledged' ? 'active' : 'queued'
    }
  ];
});

const approvalOutcome = computed<ApprovalStatusSummary | null>(() => {
  const current = appraisal.value;
  if (!current) {
    return null;
  }
  if (current.appraisal_state_lookup_value_id === 'completed') {
    const employee = findEmployee(current.approved_by_employee_id);
    return {
      variant: 'approved',
      sectionTitle: 'Appraisal Completed',
      sectionDescription: 'Final score and rating band sealed for HR outcomes and annual rollup.',
      sealHeading: `${current.code} Completed`,
      sealMeta: current.approved_at ? formatDisplayDate(current.approved_at) : undefined,
      signatoryName: employee?.name || 'Bureau Head',
      signatoryRole: employee?.title || 'Final Approver'
    };
  }
  return current.appraisal_state_lookup_value_id === 'disputed' ? {
    variant: 'rejected',
    sectionTitle: 'Disputed by Employee',
    sectionDescription: 'Employee recorded formal disagreement; eligible for PMS Appeal.',
    quote: current.disagreement_reason || undefined
  } : null;
});

function submitDecision() {
  if (!appraisal.value) {
    return;
  }
  decisionError.value = '';
  if (!decision.value) {
    decisionError.value = 'Select a workflow action.';
    return;
  }
  if (refuseLateWrite()) return;
  if (isSelfApproval.value && decision.value === 'complete') {
    toast.error('Self-Approval Blocked', 'Framework governance forbids approving your own appraisal.');
    return;
  }
  const today = todayIso();
  if (decision.value === 'advance_sup') {
    appraisal.value.appraisal_state_lookup_value_id = 'supervisor_review';
  } else if (decision.value === 'send_ack') {
    appraisal.value.appraiser_signed_at = appraisal.value.appraiser_signed_at || today;
    appraisal.value.appraisal_state_lookup_value_id = 'awaiting_acknowledgment';
  } else if (decision.value === 'complete') {
    appraisal.value.approved_by_employee_id = currentEmployeeId.value;
    appraisal.value.approved_at = today;
    appraisal.value.appraisal_state_lookup_value_id = 'completed';
  }
  recordPmsActivityChange({
    entityKind: 'appraisal',
    recordId: appraisal.value.id,
    action: `moved ${appraisal.value.code} to ${appraisalStateLabel(appraisal.value.appraisal_state_lookup_value_id)}`,
    category: 'status'
  });
  decision.value = '';
  decisionRemark.value = '';
  toast.success('Workflow Updated', `${appraisal.value.code} is now ${appraisalStateLabel(appraisal.value.appraisal_state_lookup_value_id)}.`);
}

const ratingOpen = ref(false);
const activeComponent = ref<AppraisalComponent | null>(null);
const ratingErrors = reactive<Record<string, string>>({});
const ratingForm = reactive({ comments: '', ratings: {} as Record<number, RubricEntry> });

const activeCriteriaSetId = computed(() => {
  if (!activeComponent.value) {
    return null;
  }
  const schemeComponent = findSchemeComponent(activeComponent.value.evaluation_scheme_component_id);
  return schemeComponent?.evaluation_criteria_set_id ?? null;
});

const activeLeafCriteria = computed(() =>
activeCriteriaSetId.value ? getLeafCriteria(activeCriteriaSetId.value) : []
);
const activeScalePoints = computed(() =>
activeCriteriaSetId.value ? getCriteriaSetPoints(activeCriteriaSetId.value) : []
);
const activePointOptions = computed(() =>
activeScalePoints.value
  .map((activeScalePoint) => ({ value: String(activeScalePoint.id), label: `${activeScalePoint.name} (${activeScalePoint.score_percent.toFixed(0)}%)` }))
);

function openComponent(component: AppraisalComponent) {
  const schemeComponent = findSchemeComponent(component.evaluation_scheme_component_id);
  if (!schemeComponent?.evaluation_criteria_set_id) {
    if (component.scorecard_evaluation_id) {
      router.push(`/pms/scorecard-evaluations/${component.scorecard_evaluation_id}`);
    }
    return;
  }
  activeComponent.value = component;
  ratingForm.comments = component.comments || '';
  const entries: Record<number, RubricEntry> = {};
  for (const criterion of getLeafCriteria(schemeComponent.evaluation_criteria_set_id)) {
    entries[criterion.id] = { pointId: '', comment: '' };
  }
  for (const criterionRating of getCriterionRatings(component.id)) {
    entries[criterionRating.evaluation_criterion_id] = { pointId: String(criterionRating.rating_scale_point_id), comment: criterionRating.comment || '' };
  }
  ratingForm.ratings = entries;
  Object.keys(ratingErrors).forEach((key) => delete ratingErrors[key]);
  ratingOpen.value = true;
}

function criterionScore(criterionId: number, weightPercent: number) {
  const pointId = Number(ratingForm.ratings[criterionId]?.pointId);
  if (!pointId) {
    return 0;
  }
  const activeScalePoint = activeScalePoints.value
    .find((activeScalePoint) => activeScalePoint.id === pointId);
  return activeScalePoint ? weightedScore(activeScalePoint.score_percent, weightPercent) : 0;
}

const ratedCount = computed(() => activeLeafCriteria.value.filter((criterion) => {
  return !!ratingForm.ratings[criterion.id]?.pointId;
}).length);

const draftScore = computed(() => {
  const total = activeLeafCriteria.value
    .reduce((sum, criterion) => sum + criterionScore(criterion.id, criterion.weight_percent), 0);
  return Math.round(total * 100) / 100;
});

function submitRating() {
  if (refuseLateWrite()) return;
  if (!(!appraisal.value || !activeComponent.value || isCompleted.value)) {
    Object.keys(ratingErrors).forEach((key) => delete ratingErrors[key]);
    if (activeLeafCriteria.value.length > 0 && ratedCount.value < activeLeafCriteria.value.length) {
      ratingErrors.incomplete = `Rate all ${activeLeafCriteria.value.length} leaf criteria before submitting.`;
      return;
    }
    // A re-submitted rating updates its row in place, so its id (and anything pointing at it)
    // stays; only criteria rated for the first time get a new row.
    const componentId = activeComponent.value.id;
    const ratedCriterionIds = new Set<number>();
    for (const criterion of activeLeafCriteria.value) {
      const rating = ratingForm.ratings[criterion.id];
      const pointId = Number(rating?.pointId);
      if (!pointId) {
        continue;
      }
      ratedCriterionIds.add(criterion.id);
      const stored = criterionRatingsStore.value.find((criterionRating) =>
        criterionRating.appraisal_component_id === componentId
        && criterionRating.evaluation_criterion_id === criterion.id);
      if (stored) {
        stored.rating_scale_point_id = pointId;
        stored.weight_percent = criterion.weight_percent;
        stored.weighted_score = criterionScore(criterion.id, criterion.weight_percent);
        stored.comment = rating?.comment?.trim() || null;
        continue;
      }
      const criterionRatingId = nextCriterionRatingId();
      criterionRatingsStore.value.push({
        id: criterionRatingId,
        uuid: `acr-${criterionRatingId}`,
        entity_id: appraisal.value.entity_id,
        appraisal_component_id: componentId,
        evaluation_criterion_id: criterion.id,
        rating_scale_point_id: pointId,
        weight_percent: criterion.weight_percent,
        weighted_score: criterionScore(criterion.id, criterion.weight_percent),
        comment: rating?.comment?.trim() || null,
        state: 'active'
      });
    }
    criterionRatingsStore.value = criterionRatingsStore.value.filter((criterionRating) =>
      criterionRating.appraisal_component_id !== componentId || ratedCriterionIds.has(criterionRating.evaluation_criterion_id));
    activeComponent.value.raw_score = draftScore.value;
    activeComponent.value.component_state_lookup_value_id = 'submitted';
    activeComponent.value.comments = ratingForm.comments.trim() || null;
    activeComponent.value.submitted_at = todayIso();
    recomputeAppraisal(appraisal.value);
    recordPmsActivityChange({
      entityKind: 'appraisal',
      recordId: appraisal.value.id,
      action: `submitted criteria component (${draftScore.value.toFixed(2)}%) on ${appraisal.value.code}`,
      category: 'line'
    });
    ratingOpen.value = false;
    toast.success('Component Submitted', `Component raw score: ${draftScore.value.toFixed(2)}%.`);
  }
}

function toggleWaived(component: AppraisalComponent) {
  if (appraisal.value && isCompleted.value) {
    toast.error('Appraisal Is Completed', getAppraisalLockInfo(appraisal.value.id).reason);
    return;
  }
  if (!(!appraisal.value || isCompleted.value)) {
    component.component_state_lookup_value_id =
      component.component_state_lookup_value_id === 'waived'
        ? 'pending'
        : 'waived';
    recomputeAppraisal(appraisal.value);
    recordPmsActivityChange({
      entityKind: 'appraisal',
      recordId: appraisal.value.id,
      action: `${component.component_state_lookup_value_id === 'waived' ? 'waived' : 'restored'} a component on ${appraisal.value.code}`,
      category: 'line'
    });
  }
}

const findingOpen = ref(false);
const findingErrors = reactive<Record<string, string>>({});

const findingForm = reactive({
  kind_lookup_value_id: 'strength',
  source_lookup_value_id: 'supervisor',
  domain_lookup_value_id: '',
  competency_lookup_value_id: '',
  description: ''
});

function openFinding() {
  findingForm.kind_lookup_value_id = 'strength';
  findingForm.source_lookup_value_id = 'supervisor';
  findingForm.domain_lookup_value_id = '';
  findingForm.competency_lookup_value_id = '';
  findingForm.description = '';
  Object.keys(findingErrors).forEach((key) => delete findingErrors[key]);
  findingOpen.value = true;
}

function saveFinding() {
  if (!appraisal.value) {
    return;
  }
  Object.keys(findingErrors).forEach((key) => delete findingErrors[key]);
  if (!findingForm.description.trim()) {
    findingErrors.description = 'Description is required.';
    return;
  }
  const findingId = nextFindingId();
  performanceFindingsStore.value.push({
    id: findingId,
    uuid: `pf-${findingId}`,
    entity_id: appraisal.value.entity_id,
    scorecard_id: null,
    appraisal_id: appraisal.value.id,
    source_lookup_value_id: findingForm.source_lookup_value_id as FindingSource,
    kind_lookup_value_id: findingForm.kind_lookup_value_id as FindingKind,
    domain_lookup_value_id: (findingForm.domain_lookup_value_id || null) as FindingDomain | null,
    competency_lookup_value_id: findingForm.competency_lookup_value_id || null,
    description: findingForm.description.trim(),
    order: findings.value.length + 1,
    user_id: currentEmployeeId.value,
    state: 'active'
  });
  recordPmsActivityChange({
    entityKind: 'appraisal',
    recordId: appraisal.value.id,
    action: `added evaluation ${findingForm.kind_lookup_value_id} finding on ${appraisal.value.code}`,
    category: 'line'
  });
  findingOpen.value = false;
  toast.success('Finding Added', 'Evaluation finding saved.');
}

function removeFinding(findingId: number) {
  if (!(isCompleted.value || !appraisal.value)) {
    performanceFindingsStore.value = performanceFindingsStore.value.filter((performanceFinding) => {
      return !(performanceFinding.id === findingId && performanceFinding.appraisal_id === appraisal.value?.id);
    });
  }
}

const signatureForm = reactive({
  employee_agreement_lookup_value_id: 'agreed',
  employee_comment: '',
  exceptional_accomplishments: '',
  disagreement_reason: ''
});

const signatureErrors = reactive<Record<string, string>>({});

function syncSignatureForm() {
  if (appraisal.value) {
    signatureForm.employee_agreement_lookup_value_id =
      appraisal.value.employee_agreement_lookup_value_id
      || 'agreed';
    signatureForm.employee_comment = appraisal.value.employee_comment || '';
    signatureForm.exceptional_accomplishments = appraisal.value.exceptional_accomplishments || '';
    signatureForm.disagreement_reason = appraisal.value.disagreement_reason || '';
  }
}

watch(appraisal, syncSignatureForm, { immediate: true });

function signAsAppraiser() {
  if (!appraisal.value || isCompleted.value) {
    return;
  }
  if (refuseLateWrite()) return;
  const today = todayIso();
  appraisal.value.appraiser_signed_at = today;
  if (['not_started', 'self_review', 'team_review', 'supervisor_review'].includes(appraisal.value.appraisal_state_lookup_value_id)) {
    appraisal.value.appraisal_state_lookup_value_id = 'awaiting_acknowledgment';
  }
  recordPmsActivityChange({
    entityKind: 'appraisal',
    recordId: appraisal.value.id,
    action: `appraiser signed ${appraisal.value.code}`,
    category: 'status'
  });
  toast.success('Appraiser Signed', 'Appraiser legal timestamp recorded.');
}

function signAsEmployee() {
  if (!appraisal.value || isCompleted.value) {
    return;
  }
  if (refuseLateWrite()) return;
  Object.keys(signatureErrors).forEach((key) => delete signatureErrors[key]);
  if (
    signatureForm.employee_agreement_lookup_value_id === 'disagreed'
    && !signatureForm.disagreement_reason.trim()
  ) {
    signatureErrors.disagreement_reason = 'Disagreement reason is required when contesting an appraisal result.';
    return;
  }
  const today = todayIso();
  appraisal.value.employee_agreement_lookup_value_id = signatureForm.employee_agreement_lookup_value_id as EmployeeAgreement;
  appraisal.value.employee_comment = signatureForm.employee_comment.trim() || null;
  appraisal.value.exceptional_accomplishments = signatureForm.exceptional_accomplishments.trim() || null;
  appraisal.value.disagreement_reason =
    signatureForm.employee_agreement_lookup_value_id === 'disagreed'
      ? signatureForm.disagreement_reason.trim()
      : null;
  appraisal.value.employee_signed_at = today;
  appraisal.value.appraisal_state_lookup_value_id =
    signatureForm.employee_agreement_lookup_value_id === 'disagreed'
      ? 'disputed'
      : 'acknowledged';
  recordPmsActivityChange({
    entityKind: 'appraisal',
    recordId: appraisal.value.id,
    action: `employee signed (${signatureForm.employee_agreement_lookup_value_id}) on ${appraisal.value.code}`,
    category: 'status'
  });
  if (signatureForm.employee_agreement_lookup_value_id === 'disagreed') {
    toast.warning('Disagreement Recorded', `Appraisal moved to ${appraisalStateLabel(appraisal.value.appraisal_state_lookup_value_id)}.`);
  } else {
    toast.success('Employee Acknowledged', `Appraisal moved to ${appraisalStateLabel(appraisal.value.appraisal_state_lookup_value_id)}.`);
  }
}

function dossierPayload(): DossierExportSpec {
  const current = appraisal.value;
  const employee = findEmployee(current?.employee_id);
  return {
    title: employee ? `${employee.name} Appraisal` : 'Appraisal',
    code: current?.code || 'APR',
    statusLabel: current ? appraisalStateLabel(current.appraisal_state_lookup_value_id) : '',
    metadata: [
      { label: 'Entity', value: entityName(current?.entity_id) },
      { label: 'Employee', value: employee?.name || '—' },
      {
        label: 'Period',
        value: findPeriod(current?.performance_period_id)?.name || '—'
      },
      { label: 'Final Score', value: finalScore.value !== null ? `${finalScore.value.toFixed(2)}%` : '—' },
      {
        label: 'Band',
        value: current?.rating_level_id && findRatingLevel(current.rating_level_id)?.name || '—'
      }
    ],
    tableTitle: 'Appraisal Components',
    columns: ['Component', 'Evaluator', 'State', 'Weight', 'Raw Score', 'Weighted'],
    rows: components.value.map((component) => {
      const schemeComponent = findSchemeComponent(component.evaluation_scheme_component_id);
      const rater = describeRater(component, true);
      return [
        `${getComponentTypeLabel(schemeComponent?.component_type_lookup_value_id)} (${getEvaluatorSourceLabel(schemeComponent?.evaluator_source_lookup_value_id)})`,
        rater.raterLabel, componentStateLabel(component.component_state_lookup_value_id),
        `${component.weight_percent.toFixed(2)}%`,
        component.raw_score !== null ? `${component.raw_score.toFixed(2)}%` : '—', component.weighted_score !== null ? `${component.weighted_score.toFixed(2)}%` : '—'
      ];
    })
  };
}

const headerActions = computed<DropdownMenuItem[]>(() => appraisal.value ? [
  {
    key: 'edit',
    label: 'Edit',
    icon: Edit2,
    onClick: editAppraisal
  },
  { key: 'download', label: 'Download', icon: Download, onClick: () => triggerDossierDownload(dossierPayload()) },
  { key: 'print', label: 'Print', icon: Printer, onClick: () => triggerDossierPrint(dossierPayload()) },
  { key: 'export', label: 'Export', icon: FileDown, onClick: () => triggerDossierCsvExport(dossierPayload()) },
  ...(appraisal.value.appraisal_state_lookup_value_id === 'not_started'
    ? [{ key: 'start', label: 'Start Self Review', icon: Play, tone: 'success' as const, onClick: startSelfReview }]
    : []),
  { key: 'delete', label: 'Delete', icon: Trash2, tone: 'danger' as const, onClick: deleteAppraisal }
] : []);

const { confirmDelete } = useConfirmDelete();

function editAppraisal() {
  const current = appraisal.value;
  if (!current) return;
  const lock = getAppraisalLockInfo(current.id);
  if (lock.locked) {
    toast.error(`Cannot Edit ${current.code}`, lock.reason);
    return;
  }
  router.push(`/pms/appraisals/${current.id}/edit`);
}

async function deleteAppraisal() {
  const current = appraisal.value;
  if (!current) return;
  const blocker = getAppraisalDeleteBlocker(current.id);
  if (blocker) {
    toast.error(`Cannot Delete ${current.code}`, blocker);
    return;
  }
  if (await confirmDelete({ entityType: 'Appraisal', entityName: current.code })) {
    const code = current.code;
    removeAppraisal(current.id);
    removePmsRecordActivityLogs('appraisal', [current.id]);
    toast.success('Appraisal Deleted', `${code} removed.`);
    router.push('/pms/appraisals');
  }
}

function startSelfReview() {
  const current = appraisal.value;
  if (!current) return;
  if (refuseLateWrite()) return;
  current.appraisal_state_lookup_value_id = 'self_review';
  recordPmsActivityChange({
    entityKind: 'appraisal',
    recordId: current.id,
    action: `started self review on ${current.code}`,
    category: 'status'
  });
  toast.success('Self Review Started', `${current.code} updated.`);
}

onMounted(() => {
  if (route.query.addFinding === '1') {
    activeTab.value = 'findings';
    openFinding();
  }
});
</script>

<template>
  <div v-if="appraisal" class="detail-page">
    <div class="top-bar-row">
      <AppBreadcrumb :items="breadcrumbs" :noMargin="true">
        <template #badge>
          <BaseBadge
            :color="appraisalStateColor(appraisal.appraisal_state_lookup_value_id)"
            size="sm"
          >
            {{ appraisalStateLabel(appraisal.appraisal_state_lookup_value_id) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>
      <div class="top-bar-actions">
        <BaseDropdownMenu :items="headerActions" align="right">
          <template #trigger="{ toggle }">
            <AppButton variant="secondary-gray" size="sm" :iconOnly="true" aria-label="More actions" @click="toggle">
              <MoreVertical :size="18" />
            </AppButton>
          </template>
        </BaseDropdownMenu>
      </div>
    </div>
    <div class="split-layout" :class="{ 'is-rail-collapsed': railCollapsed }">
      <div class="dossier-main">
        <div class="detail-card">
          <div class="hero-head">
            <div>
              <h1 class="hero-title">
                {{ findEmployee(appraisal.employee_id)?.name || 'Employee Appraisal' }}
              </h1>
              <p class="hero-sub">
                <span class="tabular-nums">{{ appraisal.code }}</span>
                · {{ findUnit(appraisal.organization_unit_id)?.name || 'Unit' }} · {{ findPeriod(appraisal.performance_period_id)?.name || 'Period' }}
              </p>
            </div>
            <div class="hero-badges">
              <BaseBadge
                :color="evaluationBasisColor(appraisal.evaluation_basis_lookup_value_id)"
                size="sm"
              >
                {{ evaluationBasisLabel(appraisal.evaluation_basis_lookup_value_id) }}
              </BaseBadge>
              <BaseTooltip
                v-if="legacyBatch"
                :text="`Imported read-only from legacy batch ${legacyBatch.code}.`"
              >
                <BaseBadge
                  color="purple"
                  size="sm"
                  clickable
                  @click="router.push('/pms/legacy-import')"
                >
                  Legacy · {{ legacyBatch.code }}
                </BaseBadge>
              </BaseTooltip>
              <BaseTooltip
                v-if="appraisal.calibrated_score !== null && appraisal.calibration_note"
                :text="appraisal.calibration_note"
              >
                <BaseBadge color="warning" size="sm">Calibrated Score</BaseBadge>
              </BaseTooltip>
            </div>
          </div>
          <BaseAlert
            v-if="lateBlocker"
            status="warning"
            title="Evaluation Window Closed"
            :description="lateBlocker"
          />
          <BaseAlert
            v-if="specialCase"
            status="info"
            :title="`Special Case Applied · ${specialCase.code}`"
            :description="specialCase.applied_rule_note || 'Evaluation basis and qualifying service months come from this applied special case.'"
          >
            <template #button>
              <AppButton
                variant="secondary-gray"
                size="sm"
                @click="router.push('/pms/evaluation-exceptions')"
              >
                Open
              </AppButton>
            </template>
          </BaseAlert>
          <div class="summary-grid">
            <div class="kv-item">
              <span class="kv-label">
                Final Score{{ appraisal.calibrated_score !== null && appraisal.total_score !== null ? ` · before calibration ${appraisal.total_score.toFixed(2)}%` : '' }}
              </span>
              <span class="kv-value kv-strong tabular-nums">{{ finalScore !== null ? `${finalScore.toFixed(2)}%` : 'Not Scored' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Plan Score</span>
              <span class="kv-value kv-strong tabular-nums">{{ appraisal.plan_score !== null ? `${appraisal.plan_score.toFixed(2)}%` : '—' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Criteria Score</span>
              <span class="kv-value kv-strong tabular-nums">{{ appraisal.criteria_score !== null ? `${appraisal.criteria_score.toFixed(2)}%` : '—' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">
                Rating Level
              </span>
              <span class="kv-value kv-strong">{{ appraisal.rating_level_id ? findRatingLevel(appraisal.rating_level_id)?.name || '—' : 'Not Assigned' }}</span>
            </div>
          </div>
          <BaseTabs v-model="activeTab" :tabs="tabs" type="rounded" size="sm" />
        </div>
        <div v-if="activeTab === 'components'" class="detail-card">
          <div class="section-head">
            <div>
              <h2 class="section-title">Components</h2>
              <p class="section-desc">
                Open a criteria component to rate it.
              </p>
            </div>
          </div>
          <div class="table-wrap">
            <table class="erp-table">
              <thead>
                <tr>
                  <th>Component</th>
                  <th>Evaluator</th>
                  <th>Source</th>
                  <th>Status</th>
                  <th>Weighted</th>
                  <th class="th-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="components.length === 0">
                  <td colspan="6" class="td-empty">
                    {{ appraisal.evaluation_basis_lookup_value_id === 'carried_forward' ? 'This appraisal carries forward the prior period result.' : 'No components rated yet.' }}
                  </td>
                </tr>
                <tr
                  v-for="component in components"
                  :key="component.id"
                  class="tr-clickable"
                  @click="openComponent(component)"
                >
                  <td>
                    <div class="cell-stack">
                      <span class="cell-primary">
                        {{ getComponentTypeLabel(findSchemeComponent(component.evaluation_scheme_component_id)?.component_type_lookup_value_id) }}
                      </span>
                      <span class="cell-sub">
                        {{ getEvaluatorSourceLabel(findSchemeComponent(component.evaluation_scheme_component_id)?.evaluator_source_lookup_value_id) }}
                      </span>
                    </div>
                  </td>
                  <td>
                    <div class="cell-stack">
                      <span class="cell-primary">
                        {{ describeRater(component).raterLabel }}
                      </span>
                      <span class="cell-sub">{{ describeRater(component).commentText }}</span>
                    </div>
                  </td>
                  <td @click.stop>
                    <RouterLink
                      v-if="component.scorecard_evaluation_id"
                      class="cell-link tabular-nums"
                      :to="`/pms/scorecard-evaluations/${component.scorecard_evaluation_id}`"
                    >
                      {{ scorecardEvaluationsStore.find((item) => item.id === component.scorecard_evaluation_id)?.code || 'Scorecard Result' }}
                    </RouterLink>
                    <span v-else class="cell-sub source-code">
                      {{ evaluationCriteriaSetsStore.find((item) => item.id === findSchemeComponent(component.evaluation_scheme_component_id)?.evaluation_criteria_set_id)?.code || 'Rubric' }}
                    </span>
                  </td>
                  <td>
                    <BaseBadge
                      :color="componentStateColor(component.component_state_lookup_value_id)"
                      size="sm"
                    >
                      {{ componentStateLabel(component.component_state_lookup_value_id) }}
                    </BaseBadge>
                  </td>
                  <td class="tabular-nums">
                    <div class="cell-stack">
                      <span class="cell-primary">
                        {{ component.weighted_score !== null ? `${component.weighted_score.toFixed(2)}%` : '—' }}
                      </span>
                      <span class="cell-sub">
                        {{ component.raw_score !== null ? `${component.raw_score.toFixed(2)}% × ` : 'Weight ' }}{{ component.weight_percent.toFixed(2) }}%
                      </span>
                    </div>
                  </td>
                  <td class="td-actions" @click.stop>
                    <BaseDropdownMenu
                      :items="[{ key: 'rate', label: component.scorecard_evaluation_id ? 'Open' : 'Rate', icon: Edit2, onClick: () => openComponent(component) }, { key: 'waive', label: component.component_state_lookup_value_id === 'waived' ? 'Restore' : 'Waive', icon: CheckCircle2, onClick: () => toggleWaived(component) }]"
                      align="right"
                    >
                      <template #trigger="{ toggle }">
                        <button
                          type="button"
                          class="btn-action-dots"
                          aria-label="Component actions"
                          @click="toggle"
                        >
                          <MoreVertical :size="18" />
                        </button>
                      </template>
                    </BaseDropdownMenu>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <div v-else-if="activeTab === 'findings'" class="detail-card">
          <div class="section-head">
            <div>
              <h2 class="section-title">Findings</h2>
              <p class="section-desc">
                Strengths and gaps that feed the development plan.
              </p>
            </div>
            <div class="section-actions">
              <FormToggle
                v-if="scorecardFindings.length > 0"
                v-model="showPlanningFindings"
                size="sm"
                label="Self-Assessment"
              />
              <AppButton v-if="!isCompleted"
                variant="primary"
                size="sm"
                @click="openFinding"
              >
                <template #icon-left><Plus :size="15" /></template>
                Add Finding
              </AppButton>
            </div>
          </div>
          <div class="findings-grid-2">
            <div class="finding-panel">
              <div class="finding-panel-head">
                <span class="section-title">Strengths</span>
                <BaseBadge color="success" size="sm">{{ strengths.length }}</BaseBadge>
              </div>
              <p v-if="strengths.length === 0" class="cell-sub">No evaluation strengths recorded yet.</p>
              <div v-for="strength in strengths" :key="strength.id" class="finding-item">
                <div class="finding-meta">
                  <BaseBadge color="primary" size="sm">
                    {{ findingDomainLabel(strength.domain_lookup_value_id) }}
                  </BaseBadge>
                  <span class="cell-sub">{{ getEvaluatorSourceLabel(strength.source_lookup_value_id) }}</span>
                  <button v-if="!isCompleted"
                    type="button"
                    class="btn-action-dots"
                    aria-label="Delete finding"
                    @click="removeFinding(strength.id)"
                  >
                    <Trash2 :size="14" />
                  </button>
                </div>
                <p class="finding-desc">{{ strength.description }}</p>
              </div>
            </div>
            <div class="finding-panel">
              <div class="finding-panel-head">
                <span class="section-title">Performance Gaps</span>
                <BaseBadge color="warning" size="sm">{{ gaps.length }}</BaseBadge>
              </div>
              <p v-if="gaps.length === 0" class="cell-sub">No evaluation performance gaps recorded.</p>
              <div v-for="gap in gaps" :key="gap.id" class="finding-item">
                <div class="finding-meta">
                  <BaseBadge color="warning" size="sm">
                    {{ findingDomainLabel(gap.domain_lookup_value_id) }}
                  </BaseBadge>
                  <span class="cell-sub">{{ getEvaluatorSourceLabel(gap.source_lookup_value_id) }}</span>
                  <button v-if="!isCompleted"
                    type="button"
                    class="btn-action-dots"
                    aria-label="Delete finding"
                    @click="removeFinding(gap.id)"
                  >
                    <Trash2 :size="14" />
                  </button>
                </div>
                <p class="finding-desc">{{ gap.description }}</p>
              </div>
            </div>
          </div>
          <div
            v-if="showPlanningFindings && scorecardFindings.length > 0"
            class="planning-context-box"
          >
            <div class="finding-panel-head">
              <span class="section-title">Planning Self-Assessment</span>
              <BaseBadge color="blue" size="sm">Scorecard Planning</BaseBadge>
            </div>
            <div class="table-wrap">
              <table class="erp-table">
                <thead>
                  <tr>
                    <th>Kind</th>
                    <th>Domain</th>
                    <th>Description</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="scorecardFinding in scorecardFindings" :key="scorecardFinding.id">
                    <td>
                      <BaseBadge
                        :color="scorecardFinding.kind_lookup_value_id === 'strength' ? 'success' : 'warning'"
                        size="sm"
                      >
                        {{ scorecardFinding.kind_lookup_value_id === 'strength' ? 'Strength' : 'Gap' }}
                      </BaseBadge>
                    </td>
                    <td>{{ findingDomainLabel(scorecardFinding.domain_lookup_value_id) }}</td>
                    <td>{{ scorecardFinding.description }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
        <div v-else-if="activeTab === 'signatures'" class="detail-card">
          <div class="findings-grid-2">
            <div class="finding-panel">
              <div class="finding-panel-head">
                <span class="section-title">Appraiser Signature</span>
                <BaseBadge
                  :color="appraisal.appraiser_signed_at ? 'success' : 'warning'"
                  size="sm"
                >
                  {{ appraisal.appraiser_signed_at ? `Signed ${formatDisplayDate(appraisal.appraiser_signed_at)}` : 'Pending Signature' }}
                </BaseBadge>
              </div>
              <p class="cell-sub">
                Signatory: {{ findEmployee(appraisal.appraiser_employee_id)?.name || 'Immediate Supervisor' }}
              </p>
              <p class="finding-desc">{{ plainText(appraisal.appraiser_summary) }}</p>
              <div>
                <BaseButton
                  v-if="!appraisal.appraiser_signed_at && !isCompleted"
                  variant="primary"
                  size="sm"
                  @click="signAsAppraiser"
                >
                  <template #icon-left><CheckCircle2 :size="15" /></template>
                  Sign
                </BaseButton>
              </div>
            </div>
            <div class="finding-panel">
              <div class="finding-panel-head">
                <span class="section-title">Employee Acknowledgment</span>
                <BaseBadge
                  :color="appraisal.employee_agreement_lookup_value_id === 'disagreed' ? 'error' : appraisal.employee_signed_at ? 'success' : 'warning'"
                  size="sm"
                >
                  {{ appraisal.employee_signed_at ? `${appraisal.employee_agreement_lookup_value_id === 'disagreed' ? 'Disagreed' : 'Agreed'} · ${formatDisplayDate(appraisal.employee_signed_at)}` : 'Awaiting Employee' }}
                </BaseBadge>
              </div>
              <div class="radio-row">
                <FormRadio
                  v-model="signatureForm.employee_agreement_lookup_value_id"
                  value="agreed"
                  name="emp_agreement"
                  label="Agree with Result"
                  description="Confirms result and acknowledges feedback."
                  :disabled="isCompleted"
                />
                <FormRadio
                  v-model="signatureForm.employee_agreement_lookup_value_id"
                  value="disagreed"
                  name="emp_agreement"
                  label="Disagree"
                  description="Moves appraisal to Disputed for appeal clock."
                  :disabled="isCompleted"
                />
              </div>
              <FormTextarea
                v-if="signatureForm.employee_agreement_lookup_value_id === 'disagreed'"
                v-model="signatureForm.disagreement_reason"
                label="Disagreement Reason"
                required
                :rows="3"
                :disabled="isCompleted"
                :error="signatureErrors.disagreement_reason"
              />
              <FormTextarea
                v-model="signatureForm.exceptional_accomplishments"
                label="Exceptional Accomplishments"
                :rows="2"
                :disabled="isCompleted"
              />
              <FormTextarea
                v-model="signatureForm.employee_comment"
                label="Employee Remarks"
                :rows="2"
                :disabled="isCompleted"
              />
              <div>
                <BaseButton v-if="!isCompleted"
                  :variant="signatureForm.employee_agreement_lookup_value_id === 'disagreed' ? 'error' : 'primary'"
                  size="sm"
                  @click="signAsEmployee"
                >
                  <template #icon-left><CheckCircle2 :size="15" /></template>
                  {{ signatureForm.employee_agreement_lookup_value_id === 'disagreed' ? 'Dispute' : 'Sign' }}
                </BaseButton>
              </div>
            </div>
          </div>
          <FormFileUpload
            v-model="appraisal.signed_sheet_attachments"
            label="Signed Sheet"
            :disabled="isCompleted"
            accept=".pdf,.jpg,.png"
          />
        </div>
        <div v-else class="detail-card">
          <div class="kv-grid-3">
            <div class="kv-item">
              <span class="kv-label">Entity</span>
              <span class="kv-value">{{ entityName(appraisal.entity_id) }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Months in Service</span>
              <span class="kv-value tabular-nums">{{ appraisal.months_in_service !== null ? appraisal.months_in_service.toFixed(1) : '—' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Evaluation Basis</span>
              <span class="kv-value">{{ evaluationBasisLabel(appraisal.evaluation_basis_lookup_value_id) }}</span>
            </div>
            <div v-if="appraisal.carried_from_appraisal_id" class="kv-item">
              <span class="kv-label">Carried Forward From</span>
              <RouterLink class="cell-link tabular-nums" :to="`/pms/appraisals/${appraisal.carried_from_appraisal_id}`">
                {{ appraisalsStore.find((item) => item.id === appraisal?.carried_from_appraisal_id)?.code || '—' }}
              </RouterLink>
            </div>
            <div class="kv-item">
              <span class="kv-label">Position</span>
              <span class="kv-value">{{ findJobPosition(appraisal.job_position_id)?.name || '—' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Grade</span>
              <span class="kv-value">{{ findJobGrade(appraisal.job_grade_id)?.name || '—' }}</span>
            </div>
            <div v-if="appraisal.calibration_note" class="kv-item kv-span-3">
              <span class="kv-label">Calibration Note</span>
              <span class="kv-value">{{ appraisal.calibration_note }}</span>
            </div>
            <div class="kv-item kv-span-3">
              <span class="kv-label">Improvement Focus (Next Period)</span>
              <span class="kv-value">{{ plainText(appraisal.improvement_note) }}</span>
            </div>
          </div>
        </div>
        <ActivityLogSection :entries="activityEntries" />
      </div>
      <ApprovalWorkflowRail
        v-model:collapsed="railCollapsed"
        v-model:resolution="decision"
        v-model:remark="decisionRemark"
        :can-decide="showDecision"
        decision-title="Appraisal Progression"
        decision-description="Advance review stages, collect bilateral signatures, and grant final workflow approval."
        :resolution-options="decisionOptions"
        :resolution-error="decisionError"
        :submit-disabled="!!lateBlocker || (isSelfApproval && decision === 'complete')"
        :submit-disabled-reason="lateBlocker || 'Self-approval is forbidden by framework governance.'"
        :status-summary="approvalOutcome"
        steps-title="Appraisal Lifecycle"
        :steps="approvalSteps"
        @submit="submitDecision"
      />
    </div>
    <BaseModal
      v-model:show="ratingOpen"
      size="xl"
      title="Rate Criteria"
      :subtitle="activeCriteriaSetId && evaluationCriteriaSetsStore.find((item) => item.id === activeCriteriaSetId)?.name || ''"
    >
      <template #footer>
        <div class="drawer-footer-bar">
          <BaseButton variant="secondary-gray" size="sm" @click="ratingOpen = false">Close</BaseButton>
          <BaseButton v-if="!isCompleted" variant="primary" size="sm" @click="submitRating">Submit</BaseButton>
        </div>
      </template>
      <template #default>
        <div class="drawer-stack">
          <div class="drawer-metrics-2">
            <div class="kv-item">
              <span class="kv-label">Criteria Rated</span>
              <span class="kv-value kv-strong tabular-nums">{{ ratedCount }} / {{ activeLeafCriteria.length }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Component Score</span>
              <span class="kv-value kv-strong tabular-nums">{{ draftScore.toFixed(2) }}%</span>
            </div>
          </div>
          <BaseAlert
            v-if="ratingErrors.incomplete"
            status="error"
            title="Incomplete Rubric"
            :description="ratingErrors.incomplete"
          />
          <div class="table-wrap">
            <table class="erp-table">
              <thead>
                <tr>
                  <th>Criterion</th>
                  <th>Weight</th>
                  <th>Scale Point</th>
                  <th>Weighted</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="criterion in activeLeafCriteria" :key="criterion.id">
                  <td>
                    <div class="cell-stack">
                      <span class="cell-primary">{{ criterion.name }}</span>
                      <span v-if="criterion.description" class="cell-sub">{{ criterion.description }}</span>
                    </div>
                  </td>
                  <td class="tabular-nums">{{ criterion.weight_percent.toFixed(2) }}%</td>
                  <td class="rubric-select-cell">
                    <FormSelect
                      v-if="ratingForm.ratings[criterion.id]"
                      v-model="ratingForm.ratings[criterion.id].pointId"
                      size="sm"
                      placeholder="Select Point"
                      :disabled="isCompleted"
                      :options="activePointOptions"
                    />
                  </td>
                  <td class="tabular-nums">
                    {{ criterionScore(criterion.id, criterion.weight_percent).toFixed(3) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <FormTextarea
            v-model="ratingForm.comments"
            label="Evaluator Comments"
            :rows="3"
            :disabled="isCompleted"
          />
        </div>
      </template>
    </BaseModal>
    <QuickCreateModal
      v-model:show="findingOpen"
      title="Add Evaluation Finding"
      submitLabel="Save"
      @submit="saveFinding"
    >
      <div class="drawer-grid-2">
        <FormSelect
          v-model="findingForm.kind_lookup_value_id"
          label="Kind"
          placeholder="Select Kind"
          required
          :options="findingKindOptions"
        />
        <FormSelect
          v-model="findingForm.source_lookup_value_id"
          label="Source"
          placeholder="Select Source"
          required
          :options="evaluatorSourceOptions"
        />
        <FormSelect
          v-model="findingForm.domain_lookup_value_id"
          label="Domain"
          placeholder="Select Domain"
          clearable
          :options="findingDomainOptions"
        />
        <FormSelect
          v-model="findingForm.competency_lookup_value_id"
          label="Competency"
          placeholder="Select Competency"
          clearable
          :options="competencyCatalogOptions"
        />
      </div>
      <FormTextarea
        v-model="findingForm.description"
        label="Finding Description"
        required
        :rows="3"
        :error="findingErrors.description"
      />
    </QuickCreateModal>
  </div>
  <div v-else class="detail-page">
    <AppBreadcrumb :items="breadcrumbs" :noMargin="true" />
    <section class="detail-card">
      <BaseAlert
        type="subtle"
        status="warning"
        title="Appraisal Not Found"
        description="The requested appraisal could not be found."
      />
    </section>
  </div>
</template>

<style scoped>
.detail-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
}

.top-bar-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.top-bar-actions {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.split-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  gap: 24px;
  align-items: start;
}

.split-layout.is-rail-collapsed {
  grid-template-columns: minmax(0, 1fr) 68px;
}

.dossier-main {
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
}

.detail-card {
  background: var(--alias-color-background-surface-elevated);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.hero-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.hero-badges {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.hero-title {
  margin: 0;
  color: var(--alias-color-text-secondary);
  font-size: var(--qmt-font-size-xl);
  font-weight: 600;
}

.hero-sub {
  margin: 4px 0 0;
  color: var(--alias-color-text-tertiary);
  font-size: var(--qmt-font-size-sm);
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px 20px;
}

.kv-strong {
  font-size: var(--qmt-font-size-lg);
  font-weight: 600;
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.section-title {
  margin: 0;
  color: var(--alias-color-text-secondary);
  font-size: var(--qmt-font-size-md);
  font-weight: 600;
}

.section-desc {
  margin: 2px 0 0;
  color: var(--alias-color-text-tertiary);
  font-size: var(--qmt-font-size-sm);
}

.section-actions {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.table-wrap {
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-xl, 12px);
  overflow-x: auto;
}

.table-wrap td:first-child {
  min-width: 120px;
}

/* Tighter side padding keeps the six columns inside the card at a 1366px laptop width. */
.table-wrap th:not(:first-child),
.table-wrap td:not(:first-child) {
  padding-left: 8px !important;
  padding-right: 8px !important;
}

.table-wrap th:first-child,
.table-wrap td:first-child {
  padding-left: 16px !important;
}

.source-code {
  display: block;
}

.cell-link {
  color: var(--alias-color-text-brand-primary);
  font-weight: 500;
  text-decoration: none;
}

.cell-link:hover {
  text-decoration: underline;
}

.table-wrap .tabular-nums {
  white-space: nowrap;
}

.cell-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-primary {
  color: var(--alias-color-text-secondary);
  font-size: var(--qmt-font-size-sm);
  font-weight: 500;
}

.cell-sub {
  color: var(--alias-color-text-tertiary);
  font-size: var(--qmt-font-size-xs);
}

.tr-clickable {
  cursor: pointer;
}

.td-empty {
  text-align: left;
  padding: 24px 16px;
  color: var(--alias-color-text-tertiary);
  font-size: var(--qmt-font-size-sm);
}

.findings-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  align-items: start;
}

.finding-panel {
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-xl, 12px);
  background: var(--alias-color-background-primary);
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.finding-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.finding-item {
  background: var(--alias-color-background-surface-elevated);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-lg, 10px);
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.finding-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.finding-desc {
  margin: 0;
  color: var(--alias-color-text-secondary);
  font-size: var(--qmt-font-size-sm);
}

.planning-context-box {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 8px;
}

.radio-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.kv-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px 20px;
}

.kv-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.kv-span-3 {
  grid-column: span 3;
}

.kv-label {
  color: var(--alias-color-text-tertiary);
  font-size: var(--qmt-font-size-xs);
  font-weight: 500;
}

.kv-value {
  color: var(--alias-color-text-secondary);
  font-size: var(--qmt-font-size-sm);
  font-weight: 500;
}

.drawer-stack {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.drawer-metrics-2,
.drawer-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.rubric-select-cell {
  min-width: 190px;
}

.drawer-footer-bar {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  width: 100%;
}

@media (max-width: 1120px) {
  .split-layout,
  .split-layout.is-rail-collapsed {
    grid-template-columns: 1fr;
  }

  .summary-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .findings-grid-2,
  .radio-row,
  .kv-grid-3,
  .drawer-grid-2,
  .drawer-metrics-2 {
    grid-template-columns: 1fr;
  }

  .kv-span-3 {
    grid-column: span 1;
  }
}
</style>
