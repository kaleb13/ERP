<script setup lang="ts">
import { computed, reactive, ref, watch, onActivated } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Calculator,
  ClipboardCheck,
  Activity,
  Layers,
  Sliders,
  Download,
  Printer,
  FileDown,
  ShieldCheck,
  RotateCcw,
  MoreVertical,
  Users,
  ExternalLink,
  CheckCircle2,
  Plus,
  Trash2,
  Edit2,
  Link2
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
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import BaseTooltip from '../../components/common/ui/BaseTooltip.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate, todayIso } from '../../utils/dateFormat';
import { integrityChecksStore } from './d1/governanceData';
import { extensionRequestsStore, getLateWriteBlocker, expireLapsedExtensions } from './evaluationExceptionData';
import { evaluationSchemesStore, evaluationSchemeComponentsStore } from './evaluationSchemeData';
import {
  findLegacyBatch,
  isSelfApprovalBlocked,
  findEmployee,
  findCommittee,
  currentEmployeeId,
  entityName,
  findPeriod,
  findRatingLevel,
  getFrameworkPolicy,
  getPeriods
} from './evaluationSharedData';
import { performanceSurveysStore } from './performanceSurveyData';
import { getPmsRecordActivityLogs, recordPmsActivityChange, removePmsRecordActivityLogs } from './pmsActivityLogData';
import { getScorecardEvaluationLockInfo, getScorecardEvaluationDeleteBlocker, getScorecardEvaluationReferenceSummary } from './pmsReferenceGuards';
import { getEntityLineageIds } from './ratingScaleData';
import {
  triggerDossierDownload,
  triggerDossierPrint,
  triggerDossierCsvExport,
  type DossierExportSpec
} from './pmsDossierExport';
import {
  scorecardEvaluationsStore,
  findScorecard,
  isEmployeeScorecard,
  getEvaluationMeasures,
  getEvaluationActivities,
  getEvaluationComponents,
  evaluationStateLabel,
  describeSubject,
  getPanelPoints,
  getMeasureRatings,
  averagePanelRatings,
  recomputeEvaluation,
  seedEvaluationLines,
  nextRatingId,
  measureRatingsStore,
  evaluationStateColor,
  findScalePoint,
  activityGroupColor,
  activityGroupLabel,
  getEvaluatorOptions,
  describeEvaluator,
  isPlanDrivenComponent,
  getComponentMismatch,
  getPendingComponents,
  getUnmeasuredRows,
  removeEvaluation,
  type EvaluatorKind,
  type ScorecardEvaluationMeasure,
  type ScorecardEvaluationComponent
} from './scorecardEvaluationData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { confirmDelete } = useConfirmDelete();
const evaluationId = computed(() => Number(route.params.id));
const evaluation = computed(() =>
scorecardEvaluationsStore.value
  .find((scorecardEvaluation) => scorecardEvaluation.id === evaluationId.value) ?? null
);
const scorecard = computed(() => evaluation.value ? findScorecard(evaluation.value.scorecard_id) : null);
const isEmployee = computed(() => isEmployeeScorecard(scorecard.value));
const activeTab = ref('measures');
const railCollapsed = ref(false);
const measures = computed(() => evaluation.value ? getEvaluationMeasures(evaluation.value.id) : []);
const activities = computed(() => evaluation.value ? getEvaluationActivities(evaluation.value.id) : []);
const components = computed(() => evaluation.value ? getEvaluationComponents(evaluation.value.id) : []);

const legacyBatch = computed(() => findLegacyBatch(evaluation.value?.legacy_import_batch_id));
const scheme = computed(() =>
  evaluationSchemesStore.value.find((item) => item.id === evaluation.value?.evaluation_scheme_id) ?? null
);
const scoreMax = computed(() =>
  evaluation.value ? getFrameworkPolicy(evaluation.value.performance_framework_id).score_max : 100
);
const pendingComponents = computed(() =>
  evaluation.value && !isEmployee.value ? getPendingComponents(evaluation.value.id) : []
);
const unmeasuredRows = computed(() => evaluation.value ? getUnmeasuredRows(evaluation.value.id) : []);
const mismatchedCount = computed(() =>
  components.value.filter((component) => componentMismatch(component)).length
);
const usedBy = computed(() =>
  evaluation.value ? getScorecardEvaluationReferenceSummary(evaluation.value.id) : null
);

function componentMismatch(component: ScorecardEvaluationComponent): string | null {
  return evaluation.value ? getComponentMismatch(component, evaluation.value.evaluation_scheme_id) : null;
}

const totalLabel = computed(() => {
  const current = evaluation.value;
  if (!current) return '—';
  if (current.total_score !== null) return `${current.total_score.toFixed(2)}%`;
  if (isEmployee.value) return 'On Appraisal';
  return pendingComponents.value.length > 0 ? 'Awaiting Ratings' : '—';
});

const levelLabel = computed(() => {
  const current = evaluation.value;
  if (!current) return '—';
  if (current.rating_level_id) return findRatingLevel(current.rating_level_id)?.name || '—';
  return isEmployee.value ? 'On Appraisal' : 'Not Assigned';
});

const extensionRequest = computed(() => {
  return evaluation.value?.evaluation_extension_request_id && extensionRequestsStore.value.find((extensionRequest2) => {
    return extensionRequest2.id === evaluation.value?.evaluation_extension_request_id;
  }) || null;
});

const openIntegrityCount = computed(() => evaluation.value ? integrityChecksStore.value.filter((integrityCheck) => {
  return (
    integrityCheck.performance_period_id === evaluation.value?.performance_period_id
    && integrityCheck.check_state !== 'dismissed'
  );
}).length : 0);

const isReopened = computed(() => evaluation.value?.evaluation_state_lookup_value_id === 'reopened');

const isEditable = computed(() =>
!!(evaluation.value && ['draft', 'computed', 'under_review', 'reopened'].includes(evaluation.value.evaluation_state_lookup_value_id))
);

const tabs = computed(() => {
  const items: BaseTabItem[] = [
    { id: 'measures', label: 'Measures', icon: ClipboardCheck, count: measures.value.length },
    { id: 'activities', label: 'Activities', icon: Activity, count: activities.value.length }
  ];
  if (!isEmployee.value) {
    items.push({ id: 'components', label: 'Scheme Mix', icon: Layers, count: components.value.length });
  }
  items.push({ id: 'overview', label: 'Overview', icon: Sliders });
  return items;
});


const breadcrumbs = computed(() => [
  { label: 'Scorecard Evaluations', to: '/pms/scorecard-evaluations' },
  { label: evaluation.value ? evaluation.value.code : 'Evaluation' }
]);

const activityEntries = computed(() =>
  getPmsRecordActivityLogs('scorecard_evaluation', evaluation.value?.id)
);

function plainText(html: string|null|undefined) {
  return html && html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() || '—';
}

const decision = ref('');
const decisionRemark = ref('');
const decisionError = ref('');
const remarkError = ref('');
const isSelfApproval = computed(() =>
  !evaluation.value || !scorecard.value
    ? false
    : isSelfApprovalBlocked(evaluation.value.performance_framework_id, scorecard.value.employee_id)
);
/** Why the result cannot be verified or approved yet (empty when it can). */
// After the evaluation due date, rating, submitting and signing need a covering approved extension.
const lateBlocker = computed(() => {
  const current = evaluation.value;
  // Approved and imported results are sealed: nothing is left to rate, submit or sign.
  if (!current || current.legacy_import_batch_id || current.evaluation_state_lookup_value_id === 'approved') return '';
  return getLateWriteBlocker(current.performance_period_id, scorecard.value?.organization_unit_id, scorecard.value?.employee_id);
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

const signBlocker = computed(() => {
  if (lateBlocker.value) return lateBlocker.value;
  if (isSelfApproval.value) return 'Self-approval is not allowed under this framework.';
  if (pendingComponents.value.length > 0) {
    return `${pendingComponents.value.length} rated component(s) have no result yet, so there is no total to sign.`;
  }
  if (evaluation.value?.plan_score === null) return 'Compute the result before signing it.';
  return '';
});
const showDecision = computed(() =>
  evaluation.value
    ? ['computed', 'under_review', 'verified', 'reopened'].includes(evaluation.value.evaluation_state_lookup_value_id)
    : false
);

const decisionOptions = computed<ApprovalResolutionOption[]>(() => evaluation.value ? evaluation.value.evaluation_state_lookup_value_id === 'verified' ? [
  { value: 'approve', label: 'Approve Final Result' },
  { value: 'reopen', label: 'Return / Reopen', requiresRemark: true }
] : [
  { value: 'verify', label: 'Verify as Unit Head' },
  { value: 'reopen', label: 'Return / Reopen', requiresRemark: true }
] : []);

const approvalSteps = computed<ApprovalWorkflowStep[]>(() => {
  const current = evaluation.value;
  if (!current) {
    return [];
  }
  const evaluationStateLookupValueId = current.evaluation_state_lookup_value_id;
  const employee = findEmployee(current.verified_by_employee_id);
  const employee2 = findEmployee(current.approved_by_employee_id);
  return [
    {
      id: 'compute',
      title: 'Measure Computation',
      subtitle: 'Frozen leaf targets and actuals',
      state: evaluationStateLookupValueId === 'draft' ? 'active' : 'done'
    },
    {
      id: 'verify',
      title: 'Unit Head Verification',
      subtitle: employee ? employee.name : 'Immediate supervisor / unit head',
      timestamp: current.verified_at ? formatDisplayDate(current.verified_at) : undefined,
      state: evaluationStateLookupValueId === 'verified'
        || evaluationStateLookupValueId === 'approved' ? 'done' : evaluationStateLookupValueId === 'reopened' ? 'error' : 'active'
    },
    {
      id: 'approve',
      title: 'Next-Level Result Approval',
      subtitle: employee2 ? employee2.name : current.committee_id ? findCommittee(current.committee_id)?.name : 'Next-level head or result committee',
      timestamp: current.approved_at ? formatDisplayDate(current.approved_at) : undefined,
      state: evaluationStateLookupValueId === 'approved' ? 'done' : evaluationStateLookupValueId === 'verified' ? 'active' : 'queued'
    }
  ];
});

const approvalOutcome = computed<ApprovalStatusSummary | null>(() => {
  const current = evaluation.value;
  if (!current) {
    return null;
  }
  if (current.evaluation_state_lookup_value_id === 'approved') {
    const employee = findEmployee(current.approved_by_employee_id);
    return {
      variant: 'approved',
      sectionTitle: 'Result Approved',
      sectionDescription: 'Official scorecard evaluation result sealed and published.',
      sealHeading: `${current.code} Approved`,
      sealMeta: current.approved_at ? formatDisplayDate(current.approved_at) : undefined,
      signatoryName: employee?.name || 'Management Committee',
      signatoryRole: employee?.title || 'Result Approval Mandate'
    };
  }
  return null;
});

function submitDecision() {
  if (!evaluation.value) {
    return;
  }
  decisionError.value = '';
  remarkError.value = '';
  if (!decision.value) {
    decisionError.value = 'Select a decision.';
    return;
  }
  if (decision.value === 'reopen' && !decisionRemark.value.trim()) {
    remarkError.value = 'Remark is required when reopening.';
    return;
  }
  if (signBlocker.value && decision.value !== 'reopen') {
    toast.error('Result Cannot Be Signed Yet', signBlocker.value);
    return;
  }
  const today = todayIso();
  if (decision.value === 'verify') {
    evaluation.value.evaluation_state_lookup_value_id = 'verified';
    evaluation.value.verified_by_employee_id = currentEmployeeId.value;
    evaluation.value.verified_at = today;
  } else if (decision.value === 'approve') {
    evaluation.value.evaluation_state_lookup_value_id = 'approved';
    evaluation.value.approved_by_employee_id = currentEmployeeId.value;
    evaluation.value.approved_at = today;
  } else if (decision.value === 'reopen') {
    evaluation.value.evaluation_state_lookup_value_id = 'reopened';
  }
  recordPmsActivityChange({
    entityKind: 'scorecard_evaluation',
    recordId: evaluation.value.id,
    action: `${evaluationStateLabel(evaluation.value.evaluation_state_lookup_value_id).toLowerCase()} scorecard evaluation ${evaluation.value.code}`,
    category: 'status'
  });
  decision.value = '';
  decisionRemark.value = '';
  toast.success('Decision Recorded', `${evaluation.value.code} moved to ${evaluationStateLabel(evaluation.value.evaluation_state_lookup_value_id)}.`);
}

function reopenEvaluation() {
  if (evaluation.value) {
    evaluation.value.evaluation_state_lookup_value_id = 'reopened';
    recordPmsActivityChange({
      entityKind: 'scorecard_evaluation',
      recordId: evaluation.value.id,
      action: `reopened ${evaluation.value.code} for activity / measure correction`,
      category: 'status'
    });
    toast.warning('Evaluation Reopened', 'Activity and panel grading rows are unlocked for correction.');
  }
}

function computeResult() {
  const current = evaluation.value;
  if (!current) return;
  if (refuseLateWrite()) return;
  if (getScorecardEvaluationLockInfo(current.id).locked) {
    toast.error(`Cannot Compute ${current.code}`, getScorecardEvaluationLockInfo(current.id).reason);
    return;
  }
  seedEvaluationLines(current);
  current.evaluation_state_lookup_value_id = 'computed';
  recordPmsActivityChange({
    entityKind: 'scorecard_evaluation',
    recordId: current.id,
    action: `computed result for ${current.code}`,
    category: 'status'
  });
  if (pendingComponents.value.length > 0) {
    toast.warning('Plan Score Computed', `${pendingComponents.value.length} rated component(s) still need a result before the total can be worked out.`);
    return;
  }
  toast.success('Evaluation Computed', `${current.code} updated.`);
}

function dossierPayload(): DossierExportSpec {
  const current = evaluation.value;
  const subject = current ? describeSubject(current) : null;
  return {
    title: subject ? `${subject.subjectName} Evaluation` : 'Scorecard Evaluation',
    code: current?.code || 'SEV',
    statusLabel: current ? evaluationStateLabel(current.evaluation_state_lookup_value_id) : '',
    metadata: [
      { label: 'Entity', value: entityName(current?.entity_id) },
      {
        label: 'Period',
        value: findPeriod(current?.performance_period_id)?.name || '—'
      },
      {
        label: 'Plan Score',
        value: current?.plan_score !== null && current?.plan_score !== undefined ? `${current.plan_score.toFixed(2)}%` : '—'
      },
      {
        label: 'Total Score',
        value: current?.total_score !== null && current?.total_score !== undefined ? `${current.total_score.toFixed(2)}%` : 'On Appraisal'
      }
    ],
    tableTitle: 'Placed Measures',
    columns: ['Measure', 'Target', 'Actual', 'Achievement', 'Weight', 'Weighted'],
    rows: measures.value.map((measure) => [
      measure.measure_label, measure.target_value !== null ? String(measure.target_value) : '—', measure.actual_value !== null ? String(measure.actual_value) : '—', measure.achievement_percent !== null ? `${measure.achievement_percent.toFixed(2)}%` : '—',
      `${measure.effective_weight_percent.toFixed(2)}%`,
      measure.weighted_score !== null ? measure.weighted_score.toFixed(3) : '—'
    ])
  };
}

const headerActions = computed<DropdownMenuItem[]>(() => {
  if (!evaluation.value) {
    return [];
  }
  const isSigned = ['verified', 'approved'].includes(evaluation.value.evaluation_state_lookup_value_id);
  const items: DropdownMenuItem[] = [
    { key: 'edit', label: 'Edit', icon: Edit2, onClick: editEvaluation },
    { key: 'download', label: 'Download', icon: Download, onClick: () => triggerDossierDownload(dossierPayload()) },
    { key: 'print', label: 'Print', icon: Printer, onClick: () => triggerDossierPrint(dossierPayload()) },
    { key: 'export', label: 'Export', icon: FileDown, onClick: () => triggerDossierCsvExport(dossierPayload()) },
    {
      key: 'integrity',
      label: 'Integrity Checks',
      icon: ShieldCheck,
      onClick: () => router.push('/pms/integrity-checks')
    }
  ];
  if (evaluation.value.evaluation_state_lookup_value_id === 'draft') {
    items.push({ key: 'compute', label: 'Compute Result', icon: Calculator, tone: 'success', onClick: computeResult });
  }
  if (isSigned && !evaluation.value.legacy_import_batch_id) {
    items.push({ key: 'reopen', label: 'Reopen', icon: RotateCcw, tone: 'warning', onClick: reopenEvaluation });
  }
  items.push({ key: 'delete', label: 'Delete', icon: Trash2, tone: 'danger', onClick: deleteEvaluation });
  return items;
});

function editEvaluation() {
  const current = evaluation.value;
  if (!current) return;
  const lock = getScorecardEvaluationLockInfo(current.id);
  if (lock.locked) {
    toast.error(`Cannot Edit ${current.code}`, lock.reason);
    return;
  }
  router.push(`/pms/scorecard-evaluations/${current.id}/edit`);
}

async function deleteEvaluation() {
  const current = evaluation.value;
  if (!current) return;
  const blocker = getScorecardEvaluationDeleteBlocker(current.id);
  if (blocker) {
    toast.error(`Cannot Delete ${current.code}`, blocker);
    return;
  }
  if (await confirmDelete({ entityType: 'Scorecard Evaluation', entityName: current.code })) {
    const code = current.code;
    removeEvaluation(current.id);
    removePmsRecordActivityLogs('scorecard_evaluation', [current.id]);
    toast.success('Evaluation Deleted', `${code} removed.`);
    router.push('/pms/scorecard-evaluations');
  }
}

// ─── Survey behind a rated component ─────────────────────────────────────────
const surveyModalOpen = ref(false);
const surveyComponent = ref<ScorecardEvaluationComponent | null>(null);
const surveyChoice = ref('');
const surveyError = ref('');

const surveyOptions = computed(() => {
  const current = evaluation.value;
  const component = surveyComponent.value;
  if (!current || !component) return [];
  const criteriaSetId = evaluationSchemeComponentsStore.value
    .find((item) => item.id === component.evaluation_scheme_component_id)?.evaluation_criteria_set_id ?? null;
  const lineage = getEntityLineageIds(current.entity_id);
  // A survey run in the evaluated period or in one of the periods inside it (a half-year of the year).
  const periodIds = new Set([current.performance_period_id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const period of getPeriods()) {
      if (period.parent_id !== null && periodIds.has(period.parent_id) && !periodIds.has(period.id)) {
        periodIds.add(period.id);
        grew = true;
      }
    }
  }
  return performanceSurveysStore.value
    .filter((survey) => survey.id === component.performance_survey_id || (
      survey.state === 'active'
      && lineage.includes(survey.entity_id)
      && periodIds.has(survey.performance_period_id)
      && (criteriaSetId === null || survey.evaluation_criteria_set_id === criteriaSetId)
    ))
    .map((survey) => ({
      value: String(survey.id),
      label: `${survey.name} (${survey.code})${survey.result_score !== null ? ` · ${survey.result_score.toFixed(2)}%` : ' · no result yet'}`
    }));
});

function openSurveyModal(component: ScorecardEvaluationComponent) {
  surveyComponent.value = component;
  surveyChoice.value = component.performance_survey_id ? String(component.performance_survey_id) : '';
  surveyError.value = '';
  surveyModalOpen.value = true;
}

function saveSurveyLink() {
  const current = evaluation.value;
  const component = surveyComponent.value;
  if (!current || !component || !isEditable.value) return;
  const surveyId = surveyChoice.value ? Number(surveyChoice.value) : null;
  if (surveyId && components.value.some((item) => item.id !== component.id && item.performance_survey_id === surveyId)) {
    surveyError.value = 'This survey already feeds another component of this evaluation.';
    return;
  }
  component.performance_survey_id = surveyId;
  // The score always comes from the survey: with no survey the component is unrated again.
  component.raw_score = null;
  recomputeEvaluation(current);
  recordPmsActivityChange({
    entityKind: 'scorecard_evaluation',
    recordId: current.id,
    action: surveyId
      ? `linked survey ${performanceSurveysStore.value.find((item) => item.id === surveyId)?.code ?? ''} to ${component.component_label}`
      : `removed the survey from ${component.component_label}`,
    category: 'line'
  });
  surveyModalOpen.value = false;
  const score = component.raw_score as number | null;
  toast.success('Survey Source Saved', score !== null ? `${component.component_label} scored ${score.toFixed(2)}%.` : `${component.component_label} is waiting for a result.`);
}

const panelOpen = ref(false);
const activeMeasure = ref<ScorecardEvaluationMeasure | null>(null);
const panelErrors = reactive<Record<string, string>>({});
const panelForm = reactive({ evaluatorKind: 'employee' as EvaluatorKind, evaluatorId: '', rating_scale_point_id: '', comment: '' });
const panelPoints = computed(() => getPanelPoints(evaluation.value));

const panelPointOptions = computed(() => panelPoints.value.map((panelPoint) => ({
  value: String(panelPoint.id),
  label: `${panelPoint.name} (Value ${panelPoint.value} · ${panelPoint.score_percent.toFixed(0)}%)`
})));

const panelRatings = computed(() => activeMeasure.value ? getMeasureRatings(activeMeasure.value.id) : []);
const panelAverage = computed(() =>
averagePanelRatings(panelRatings.value.map((panelRating) => panelRating.rating_scale_point_id), panelPoints.value)
);

function openPanel(measure: ScorecardEvaluationMeasure) {
  activeMeasure.value = measure;
  panelForm.evaluatorKind = 'employee';
  panelForm.evaluatorId = '';
  panelForm.rating_scale_point_id = '';
  panelForm.comment = '';
  Object.keys(panelErrors).forEach((key) => delete panelErrors[key]);
  panelOpen.value = true;
}

function onEvaluatorKindChange() {
  panelForm.evaluatorId = '';
  Object.keys(panelErrors).forEach((key) => delete panelErrors[key]);
}

function applyPanelAverage() {
  if (!activeMeasure.value || !evaluation.value) {
    return;
  }
  if (lateBlocker.value) return;
  const current = panelAverage.value;
  activeMeasure.value.level_value = current.meanLevelValue;
  activeMeasure.value.rating_scale_point_id = current.nearestPoint?.id ?? null;
  if (current.meanLevelValue !== null) {
    const topValue = Math.max(0, ...panelPoints.value.map((panelPoint) => panelPoint.value));
    if (topValue > 0) {
      activeMeasure.value.achievement_percent = Math.min(100, Math.round(current.meanLevelValue / topValue * 100 * 100) / 100);
    }
  }
  recomputeEvaluation(evaluation.value);
}

function addPanelRating() {
  if (!activeMeasure.value || !evaluation.value || !isEditable.value) return;
  if (refuseLateWrite()) return;
  Object.keys(panelErrors).forEach((key) => delete panelErrors[key]);
  if (!panelForm.evaluatorId) panelErrors.evaluatorId = 'Evaluator is required.';
  if (!panelForm.rating_scale_point_id) panelErrors.point = 'Level point is required.';
  if (Object.keys(panelErrors).length > 0) return;
  const employeeId = panelForm.evaluatorKind === 'employee' ? Number(panelForm.evaluatorId) : null;
  const committeeId = panelForm.evaluatorKind === 'committee' ? Number(panelForm.evaluatorId) : null;
  const partyId = panelForm.evaluatorKind === 'party' ? Number(panelForm.evaluatorId) : null;
  if (panelRatings.value.some((panelRating) => panelRating.evaluator_employee_id === employeeId
    && panelRating.evaluator_committee_id === committeeId
    && panelRating.evaluator_party_id === partyId)) {
    panelErrors.evaluatorId = 'This panel member has already graded this measure row.';
    return;
  }
  const ratingId = nextRatingId();
  measureRatingsStore.value.push({
    id: ratingId,
    uuid: `semr-${ratingId}`,
    entity_id: evaluation.value.entity_id,
    scorecard_evaluation_measure_id: activeMeasure.value.id,
    evaluator_employee_id: employeeId,
    evaluator_committee_id: committeeId,
    evaluator_party_id: partyId,
    rating_scale_point_id: Number(panelForm.rating_scale_point_id),
    comment: panelForm.comment.trim() || null,
    rated_at: todayIso(),
    state: 'active'
  });
  applyPanelAverage();
  recordPmsActivityChange({
    entityKind: 'scorecard_evaluation',
    recordId: evaluation.value.id,
    action: `recorded panel rating on ${activeMeasure.value.measure_label} (mean ${panelAverage.value.meanLevelValue?.toFixed(2) ?? '—'})`,
    category: 'line'
  });
  panelForm.evaluatorId = '';
  panelForm.rating_scale_point_id = '';
  panelForm.comment = '';
  toast.success('Panel Grade Added', 'Mean level recomputed.');
}

function removePanelRating(ratingId: number) {
  if (refuseLateWrite()) return;
  if (!(!isEditable.value || !evaluation.value)) {
    measureRatingsStore.value = measureRatingsStore.value
      .filter((measureRating) => measureRating.id !== ratingId);
    applyPanelAverage();
  }
}

function updateActivityActual(activityId: number, actual: string|number|null) {
  if (!isReopened.value || !evaluation.value) {
    return;
  }
  if (refuseLateWrite()) return;
  const activity = activities.value.find((activity) => activity.id === activityId);
  if (!activity) {
    return;
  }
  const actual2 = Number(actual);
  if (!(!Number.isFinite(actual2) || actual2 < 0)) {
    activity.actual_value = actual2;
    if (activity.target_value && activity.target_value > 0) {
      activity.achievement_percent = Math.min(100, Math.round(actual2 / activity.target_value * 100 * 100) / 100);
    }
    recomputeEvaluation(evaluation.value);
  }
}

watch(evaluationId, () => {
  panelOpen.value = false;
});
</script>

<template>
  <div v-if="evaluation" class="detail-page">
    <div class="top-bar-row">
      <AppBreadcrumb :items="breadcrumbs" :noMargin="true">
        <template #badge>
          <BaseBadge
            :color="evaluationStateColor(evaluation.evaluation_state_lookup_value_id)"
            size="sm"
          >
            {{ evaluationStateLabel(evaluation.evaluation_state_lookup_value_id) }}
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
              <h1 class="hero-title">{{ describeSubject(evaluation).subjectName }}</h1>
              <p class="hero-sub">
                <span class="tabular-nums">{{ evaluation.code }}</span>
                · {{ describeSubject(evaluation).subjectKindLabel }} · {{ findPeriod(evaluation.performance_period_id)?.name || 'Period' }}
              </p>
            </div>
            <div class="hero-badges">
              <BaseTooltip
                v-if="legacyBatch"
                :text="`Imported read-only from spreadsheet batch ${legacyBatch.code} (${legacyBatch.source_file_name}).`"
              >
                <BaseBadge
                  color="purple"
                  size="sm"
                  clickable
                  @click="router.push('/pms/legacy-import')"
                >
                  Legacy Import · {{ legacyBatch.code }}
                </BaseBadge>
              </BaseTooltip>
              <BaseTooltip
                v-if="extensionRequest"
                :text="`Authorized under late evaluation extension ${extensionRequest.code} granted until ${extensionRequest.granted_until ? formatDisplayDate(extensionRequest.granted_until) : '—'}.`"
              >
                <BaseBadge color="warning" size="sm">Extension · {{ extensionRequest.code }}</BaseBadge>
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
            v-if="isEmployee"
            status="info"
            title="Employee Measured Plan Component"
            description="On an employee scorecard, this record holds the measured plan achievement (0–100) verified by the supervisor. Behavioural ratings, employee signature, and final result band live on the Employee Appraisal."
          >
            <template #button>
              <AppButton variant="secondary-gray" size="sm" @click="router.push('/pms/appraisals')">
                Open Appraisals
              </AppButton>
            </template>
          </BaseAlert>
          <div class="summary-grid">
            <div class="kv-item">
              <span class="kv-label">Plan Score</span>
              <span class="kv-value kv-strong tabular-nums">
                {{ evaluation.plan_score !== null ? `${evaluation.plan_score.toFixed(2)}%` : 'Not Computed' }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Total Score</span>
              <span class="kv-value kv-strong tabular-nums">{{ totalLabel }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Rating Level</span>
              <span class="kv-value kv-strong">{{ levelLabel }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Scheme</span>
              <span class="kv-value">{{ scheme ? `${scheme.name} (${scheme.code})` : '—' }}</span>
            </div>
          </div>
          <BaseAlert
            v-if="pendingComponents.length > 0"
            status="warning"
            title="Total Score Not Available Yet"
            :description="`${pendingComponents.length} rated component(s) have no result. Link each one to its survey on the Scheme Mix tab; no score is assumed in the meantime.`"
          />
          <BaseAlert
            v-if="unmeasuredRows.length > 0"
            status="warning"
            title="Measures Without an Actual"
            :description="`${unmeasuredRows.length} measure(s) have no recorded actual in this period, so they add nothing to the plan score.`"
          />
          <BaseAlert
            v-if="openIntegrityCount > 0"
            status="info"
            title="Open Integrity Checks"
            :description="`${openIntegrityCount} integrity check(s) are open for this period.`"
          >
            <template #button>
              <AppButton variant="secondary-gray" size="sm" @click="router.push('/pms/integrity-checks')">
                Open Integrity Checks
              </AppButton>
            </template>
          </BaseAlert>
          <BaseTabs v-model="activeTab" :tabs="tabs" type="rounded" size="sm" />
        </div>
        <div v-if="activeTab === 'measures'" class="detail-card">
          <div class="section-head">
            <div>
              <h2 class="section-title">Measures</h2>
              <p class="section-desc">
                Open a measure to grade it with the evaluation panel.
              </p>
            </div>
            <div class="section-actions">
              <BaseTooltip text="Download">
                <AppButton
                  variant="secondary-gray"
                  size="sm"
                  :iconOnly="true"
                  aria-label="Download"
                  @click="triggerDossierDownload(dossierPayload())"
                >
                  <Download :size="16" />
                </AppButton>
              </BaseTooltip>
              <BaseTooltip text="Print">
                <AppButton
                  variant="secondary-gray"
                  size="sm"
                  :iconOnly="true"
                  aria-label="Print"
                  @click="triggerDossierPrint(dossierPayload())"
                >
                  <Printer :size="16" />
                </AppButton>
              </BaseTooltip>
            </div>
          </div>
          <div class="table-wrap">
            <table class="erp-table">
              <thead>
                <tr>
                  <th>Measure</th>
                  <th>Actual</th>
                  <th>Level</th>
                  <th>Achievement</th>
                  <th>Weighted</th>
                  <th class="th-icon"><span class="sr-only">Panel grading</span></th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="measures.length === 0">
                  <td colspan="6" class="td-empty">No measures yet. Compute the result to load this scorecard's measures.</td>
                </tr>
                <tr
                  v-for="measure in measures"
                  :key="measure.id"
                  class="tr-clickable"
                  @click="openPanel(measure)"
                >
                  <td>
                    <div class="cell-stack">
                      <span class="cell-primary cell-inline">
                        {{ measure.measure_label }}
                        <BaseBadge v-if="measure.is_bonus" color="purple" size="sm">Bonus</BaseBadge>
                      </span>
                      <span v-if="measure.evaluator_note" class="cell-sub">{{ measure.evaluator_note }}</span>
                    </div>
                  </td>
                  <td class="tabular-nums">
                    <div class="cell-stack">
                      <span class="cell-primary">
                        {{ measure.actual_value !== null ? `${measure.actual_value} ${measure.unit_label}` : '—' }}
                      </span>
                      <span class="cell-sub">
                        {{ measure.target_value !== null ? `Target ${measure.target_value}` : 'No target' }}
                      </span>
                    </div>
                  </td>
                  <td class="tabular-nums">
                    <BaseBadge v-if="measure.level_value !== null" color="indigo" size="sm">
                      {{ measure.level_value.toFixed(2) }} · {{ findScalePoint(measure.rating_scale_point_id)?.name || 'Level' }}
                    </BaseBadge>
                    <span v-else class="cell-sub">{{ measure.achievement_percent !== null ? 'From Actual' : 'Not Measured' }}</span>
                  </td>
                  <td class="tabular-nums">
                    {{ measure.achievement_percent !== null ? `${measure.achievement_percent.toFixed(2)}%` : '—' }}
                  </td>
                  <td class="tabular-nums">
                    <div class="cell-stack">
                      <span class="cell-primary">
                        {{ measure.weighted_score !== null ? measure.weighted_score.toFixed(3) : '—' }}
                      </span>
                      <span class="cell-sub">Weight {{ measure.effective_weight_percent.toFixed(2) }}%</span>
                    </div>
                  </td>
                  <td class="td-icon" @click.stop>
                    <button
                      type="button"
                      class="btn-action-dots"
                      aria-label="Panel grading"
                      @click="openPanel(measure)"
                    >
                      <Users :size="16" />
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <div v-else-if="activeTab === 'activities'" class="detail-card">
          <div class="section-head">
            <div>
              <h2 class="section-title">Activities</h2>
              <p class="section-desc">
                Frozen at computation; editable only when reopened.
              </p>
            </div>
            <BaseBadge :color="isReopened ? 'warning' : 'blue'" size="sm">
              {{ isReopened ? 'Unlocked' : 'Frozen Snapshot' }}
            </BaseBadge>
          </div>
          <div class="table-wrap">
            <table class="erp-table">
              <thead>
                <tr>
                  <th>Activity</th>
                  <th>Group</th>
                  <th>Actual</th>
                  <th>Achievement</th>
                  <th>Points</th>
                  <th>Evidence</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="activities.length === 0">
                  <td colspan="6" class="td-empty">
                    This scorecard computes plan achievement from KPI measures rather than scored activities.
                  </td>
                </tr>
                <tr v-for="activity in activities" :key="activity.id">
                  <td>
                    <div class="cell-stack">
                      <span class="cell-primary">{{ activity.activity_name }}</span>
                      <span v-if="activity.evaluator_note" class="cell-sub">{{ activity.evaluator_note }}</span>
                    </div>
                  </td>
                  <td>
                    <BaseBadge
                      :color="activityGroupColor(activity.activity_group_lookup_value_id)"
                      size="sm"
                    >
                      {{ activityGroupLabel(activity.activity_group_lookup_value_id) }}
                    </BaseBadge>
                  </td>
                  <td class="tabular-nums">
                    <FormInput
                      v-if="isReopened"
                      :model-value="activity.actual_value ?? 0"
                      type="number"
                      size="sm"
                      @update:model-value="updateActivityActual(activity.id, $event)"
                    />
                    <div v-else class="cell-stack">
                      <span class="cell-primary">
                        {{ activity.actual_value !== null ? activity.actual_value.toFixed(2) : '—' }}
                      </span>
                      <span class="cell-sub">
                        {{ activity.target_value !== null ? `Target ${activity.target_value.toFixed(2)}` : 'No target' }}
                      </span>
                    </div>
                  </td>
                  <td class="tabular-nums">
                    {{ activity.achievement_percent !== null ? `${activity.achievement_percent.toFixed(2)}%` : '—' }}
                  </td>
                  <td class="tabular-nums">
                    <div class="cell-stack">
                      <span class="cell-primary">
                        {{ activity.weighted_score !== null ? activity.weighted_score.toFixed(3) : '—' }}
                      </span>
                      <span class="cell-sub">Weight {{ activity.weight_percent.toFixed(2) }}%</span>
                    </div>
                  </td>
                  <td>
                    <AppButton
                      v-if="activity.performance_survey_id"
                      variant="secondary-gray"
                      size="sm"
                      @click="router.push(`/pms/surveys/${activity.performance_survey_id}`)"
                    >
                      {{ performanceSurveysStore.find((item) => item.id === activity.performance_survey_id)?.code || 'Survey' }}
                      <template #icon-right><ExternalLink :size="15" /></template>
                    </AppButton>
                    <span v-else class="cell-sub">—</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <div v-else-if="activeTab === 'components'" class="detail-card">
          <BaseAlert
            v-if="mismatchedCount > 0"
            status="warning"
            title="Rows Differ From the Scheme"
            :description="`${mismatchedCount} stored row(s) no longer match the scheme. They are shown and scored exactly as stored; nothing was changed.`"
          />
          <div class="table-wrap">
            <table class="erp-table">
              <thead>
                <tr>
                  <th>Component</th>
                  <th>Survey Source</th>
                  <th>Weight</th>
                  <th>Raw Score</th>
                  <th>Weighted</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="components.length === 0">
                  <td colspan="5" class="td-empty">
                    No components yet. Compute the result to load the scheme's components.
                  </td>
                </tr>
                <tr v-for="component in components" :key="component.id">
                  <td>
                    <div class="cell-stack">
                      <span class="cell-primary cell-inline">
                        {{ component.component_label }}
                        <BaseTooltip v-if="componentMismatch(component)" :text="componentMismatch(component) || ''">
                          <BaseBadge color="warning" size="sm">Differs From Scheme</BaseBadge>
                        </BaseTooltip>
                      </span>
                      <span v-if="componentMismatch(component)" class="cell-sub">{{ componentMismatch(component) }}</span>
                    </div>
                  </td>
                  <td>
                    <div class="source-cell">
                      <router-link
                        v-if="component.performance_survey_id"
                        class="cell-link tabular-nums"
                        :to="`/pms/surveys/${component.performance_survey_id}`"
                      >
                        {{ performanceSurveysStore.find((item) => item.id === component.performance_survey_id)?.code || 'Survey' }}
                      </router-link>
                      <span v-else class="cell-sub">
                        {{ isPlanDrivenComponent(component) ? 'Plan Score' : 'No Survey Linked' }}
                      </span>
                      <BaseTooltip
                        v-if="!isPlanDrivenComponent(component) && isEditable"
                        :text="component.performance_survey_id ? 'Change Survey' : 'Link Survey'"
                      >
                        <button
                          type="button"
                          class="btn-action-dots"
                          :aria-label="`Survey source for ${component.component_label}`"
                          @click="openSurveyModal(component)"
                        >
                          <Link2 :size="16" />
                        </button>
                      </BaseTooltip>
                    </div>
                  </td>
                  <td class="tabular-nums">{{ component.weight_percent.toFixed(2) }}%</td>
                  <td class="tabular-nums">
                    <BaseBadge v-if="component.raw_score === null" color="warning" size="sm">Not Rated</BaseBadge>
                    <template v-else>{{ component.raw_score.toFixed(2) }}%</template>
                  </td>
                  <td class="tabular-nums">
                    <span class="cell-primary">
                      {{ component.weighted_score !== null ? `${component.weighted_score.toFixed(2)}%` : '—' }}
                    </span>
                  </td>

                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <div v-else class="detail-card">
          <div class="kv-grid-3">
            <div class="kv-item">
              <span class="kv-label">Entity</span>
              <span class="kv-value">{{ entityName(evaluation.entity_id) }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Scorecard</span>
              <span class="kv-value tabular-nums">{{ scorecard?.code || '—' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Period</span>
              <span class="kv-value">{{ findPeriod(evaluation.performance_period_id)?.name || '—' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Result Committee</span>
              <span class="kv-value">{{ findCommittee(evaluation.committee_id)?.name || '—' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Used By</span>
              <span class="kv-value">{{ usedBy ? usedBy.replace('Referenced by ', '').replace(/\.$/, '') : 'Not used yet' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Verified By</span>
              <span class="kv-value">
                {{ findEmployee(evaluation.verified_by_employee_id)?.name || 'Pending' }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Approved By</span>
              <span class="kv-value">
                {{ findEmployee(evaluation.approved_by_employee_id)?.name || 'Pending' }}
              </span>
            </div>
            <div v-if="evaluation.agreement_exception_reason" class="kv-item kv-span-2">
              <span class="kv-label">Unsigned Agreement Exception</span>
              <span class="kv-value">{{ plainText(evaluation.agreement_exception_reason) }}</span>
            </div>
            <div class="kv-item kv-span-3">
              <span class="kv-label">Evaluator Summary</span>
              <span class="kv-value">{{ plainText(evaluation.summary) }}</span>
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
        decision-title="Decision"
        decision-description="Unit head verifies first; next-level head or result committee grants final approval."
        :resolution-options="decisionOptions"
        :resolution-error="decisionError"
        :remark-error="remarkError"
        :destructive-resolutions="['reopen']"
        :submit-disabled="!!signBlocker && decision !== 'reopen'"
        :submit-disabled-reason="signBlocker"
        :status-summary="approvalOutcome"
        steps-title="Evaluation Steps"
        :steps="approvalSteps"
        @submit="submitDecision"
      />
    </div>
    <BaseModal
      v-model:show="panelOpen"
      size="xl"
      :title="activeMeasure ? `Panel Grading · ${activeMeasure.measure_label}` : 'Panel Grading'"
      subtitle="The panel mean resolves to the nearest scale point."
    >
      <template #footer>
        <div class="drawer-footer-bar">
          <BaseButton variant="secondary-gray" size="sm" @click="panelOpen = false">Close</BaseButton>
          <BaseButton
            v-if="isEditable"
            variant="primary"
            size="sm"
            @click="panelOpen = false"
          >
            <template #icon-left><CheckCircle2 :size="15" /></template>
            Done
          </BaseButton>
        </div>
      </template>
      <template #default>
        <div v-if="activeMeasure" class="drawer-stack">
          <div class="drawer-metrics-2">
            <div class="kv-item">
              <span class="kv-label">Panel Mean · {{ panelRatings.length }} grade(s)</span>
              <span class="kv-value kv-strong tabular-nums">
                {{ panelAverage.meanLevelValue !== null ? panelAverage.meanLevelValue.toFixed(2) : 'No Grades' }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Nearest Scale Point · ties go lower</span>
              <span class="kv-value kv-strong">{{ panelAverage.nearestPoint?.name || '—' }}</span>
            </div>
          </div>
          <div v-if="isEditable" class="panel-form-box">
            <div class="drawer-grid-3">
              <FormSelect
                v-model="panelForm.evaluatorKind"
                @update:model-value="onEvaluatorKindChange"
                label="Evaluator Type"
                placeholder="Select Type"
                :options="[{ value: 'employee', label: 'Employee' }, { value: 'committee', label: 'Committee' }, { value: 'party', label: 'External Reviewer' }]"
              />
              <FormSelect
                v-model="panelForm.evaluatorId"
                label="Evaluator"
                placeholder="Select Evaluator"
                required
                :options="getEvaluatorOptions(panelForm.evaluatorKind, evaluation.entity_id)"
                :error="panelErrors.evaluatorId"
              />
              <FormSelect
                v-model="panelForm.rating_scale_point_id"
                label="Level Point"
                placeholder="Select Point"
                required
                :options="panelPointOptions"
                :error="panelErrors.point"
              />
            </div>
            <FormTextarea v-model="panelForm.comment" label="Reason" :rows="2" />
            <div class="panel-add-row">
              <BaseButton variant="primary" size="sm" @click="addPanelRating">
                <template #icon-left><Plus :size="15" /></template>
                Add Grade
              </BaseButton>
            </div>
          </div>
          <div class="table-wrap">
            <table class="erp-table">
              <thead>
                <tr>
                  <th>Evaluator</th>
                  <th>Level</th>
                  <th>Rated Date</th>
                  <th>Reason</th>
                  <th v-if="isEditable" class="th-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="panelRatings.length === 0">
                  <td :colspan="isEditable ? 5 : 4" class="td-empty">
                    No panel member grades recorded for this measure row.
                  </td>
                </tr>
                <tr v-for="panelRating in panelRatings" :key="panelRating.id">
                  <td>
                    <div class="cell-stack">
                      <span class="cell-primary">{{ describeEvaluator(panelRating).label }}</span>
                      <span class="cell-sub">{{ describeEvaluator(panelRating).kindLabel }}</span>
                    </div>
                  </td>
                  <td>
                    <BaseBadge color="indigo" size="sm">
                      {{ findScalePoint(panelRating.rating_scale_point_id)?.name || 'Level' }} ({{ findScalePoint(panelRating.rating_scale_point_id)?.value ?? '—' }})
                    </BaseBadge>
                  </td>
                  <td class="tabular-nums">
                    {{ panelRating.rated_at ? formatDisplayDate(panelRating.rated_at) : '—' }}
                  </td>
                  <td>
                    <span class="cell-primary">{{ panelRating.comment || '—' }}</span>
                  </td>
                  <td v-if="isEditable" class="td-actions">
                    <button
                      type="button"
                      class="btn-action-dots"
                      aria-label="Remove grade"
                      @click="removePanelRating(panelRating.id)"
                    >
                      <Trash2 :size="15" />
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </template>
    </BaseModal>
    <BaseModal
      v-model:show="surveyModalOpen"
      size="md"
      :title="surveyComponent ? `Survey Source · ${surveyComponent.component_label}` : 'Survey Source'"
      subtitle="The component takes its score from the survey result."
    >
      <template #footer>
        <div class="drawer-footer-bar">
          <BaseButton variant="secondary-gray" size="sm" @click="surveyModalOpen = false">Cancel</BaseButton>
          <BaseButton variant="primary" size="sm" @click="saveSurveyLink">Save</BaseButton>
        </div>
      </template>
      <FormSelect
        v-model="surveyChoice"
        label="Survey"
        placeholder="Select Survey"
        clearable
        :options="surveyOptions"
        :error="surveyError"
        :hint="surveyOptions.length === 0 ? 'No survey exists for this period and criteria set yet.' : ''"
      />
    </BaseModal>
  </div>
  <div v-else class="detail-page">
    <AppBreadcrumb :items="breadcrumbs" :noMargin="true" />
    <section class="detail-card">
      <BaseAlert
        type="subtle"
        status="warning"
        title="Evaluation Not Found"
        description="The requested evaluation could not be found."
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

.dossier-main .erp-table thead th:first-child,
.dossier-main .erp-table tbody td:first-child {
  min-width: 150px;
}

.erp-table .th-icon,
.erp-table .td-icon {
  width: 40px;
  min-width: 40px;
  padding-left: 0;
  padding-right: 8px;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

.source-cell {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.cell-link {
  color: var(--alias-color-text-brand-primary);
  font-weight: 500;
  text-decoration: none;
}

.cell-link:hover {
  text-decoration: underline;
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
  gap: 8px;
}

.table-wrap {
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-xl, 12px);
  overflow-x: auto;
}

.table-wrap td:first-child {
  min-width: 180px;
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

.cell-inline {
  display: inline-flex;
  align-items: center;
  gap: 6px;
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

.kv-span-2 {
  grid-column: span 2;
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

.drawer-metrics-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.drawer-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.panel-form-box {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border-radius: var(--alias-radius-xl, 12px);
  border: 1px solid var(--alias-color-border-subtle);
  background: var(--alias-color-background-primary);
}

.panel-add-row {
  display: flex;
  justify-content: flex-end;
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

  .kv-grid-3,
  .drawer-grid-3,
  .drawer-metrics-2 {
    grid-template-columns: 1fr;
  }

  .kv-span-2,
  .kv-span-3 {
    grid-column: span 1;
  }
}
</style>
