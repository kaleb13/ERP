<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Target,
  GitBranch,
  Layers,
  MoreVertical,
  Edit2,
  Send,
  CheckCircle2,
  Lock,
  CopyPlus,
  Printer,
  Filter,
  Copy,
  Check,
  Plus,
  ExternalLink
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import ApprovalWorkflowRail, {
  type ApprovalResolutionOption,
  type ApprovalStatusSummary,
  type ApprovalWorkflowStep
} from '../../components/common/workflow/ApprovalWorkflowRail.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDrawer from '../../components/common/overlays/BaseDrawer.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs, { type TabItem } from '../../components/common/navigation/BaseTabs.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { useToast } from '../../composables/useToast';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { formatDisplayDate, formatDisplayDateRange } from '../../utils/dateFormat';
import { getEntityById, getPeriodFramework } from './performancePeriodData';
import {
  performanceAgreementsStore,
  generateAgreementCode,
  getLatestAgreementForScorecard
} from './performanceAgreementData';
import {
  scorecardsStore,
  scorecardObjectivesStore,
  scorecardObjectiveLinksStore,
  scorecardMeasuresStore,
  scorecardMeasureTargetsStore,
  scorecardMeasureStandardsStore,
  scorecardMeasureRollupSourcesStore,
  scorecardMeasureAssignmentsStore,
  scorecardApprovalsStore,
  pmsMeasuresDictionary,
  pmsEmployeesCatalog,
  pmsCommitteesCatalog,
  pmsJobPositionsCatalog,
  pmsEvaluationSchemesCatalog,
  pmsFormTemplatesCatalog,
  alignmentTypeOptions,
  objectiveOriginOptions,
  measureUnitOptions,
  measurePolarityOptions,
  measureScoringOptions,
  measureFrequencyOptions,
  rollupRelationOptions,
  getScorecardPerspectives,
  getScorecardObjectives,
  getScorecardMeasures,
  getScorecardTotalWeight,
  hasScorecardRealignmentFlag,
  getScorecardLevelById,
  getPerspectiveRefById,
  getEmployeeRefById,
  getOrgUnitRefById,
  getPeriodRefById,
  getScorecardStateLabel,
  getScorecardStateColor,
  getSubjectTypeBadgeColor,
  getAlignmentBadgeColor,
  getAssignmentStateColor,
  getAdequacyBadgeColor,
  getAdequacyLabel,
  resolveScorecardSubjectDisplay,
  formatMeasureTargetSummary,
  type ScorecardMeasureRecord,
  type ScorecardMeasureAssignmentRecord,
  type TargetBucket,
  retireReturnedVersion,
  isScorecardEditable,
  closeReplacedVersion
} from './scorecardData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { confirmAction } = useConfirmDelete();

const scorecardId = computed(() => Number(route.params.id));
const scorecard = computed(
  () => scorecardsStore.value.find((s) => s.id === scorecardId.value) || null
);

// ─── Derived Entities & Lookups ──────────────────────────────────────────────

const period = computed(() =>
  scorecard.value ? getPeriodRefById(scorecard.value.performance_period_id) : null
);

const framework = computed(() =>
  period.value ? getPeriodFramework(period.value.performance_framework_id) : null
);

const level = computed(() =>
  scorecard.value ? getScorecardLevelById(scorecard.value.scorecard_level_id) : null
);

const subjectDisplay = computed(() =>
  scorecard.value ? resolveScorecardSubjectDisplay(scorecard.value) : null
);

const parentScorecard = computed(() =>
  scorecard.value?.parent_id
    ? scorecardsStore.value.find((s) => s.id === scorecard.value?.parent_id) || null
    : null
);

const revisedFromScorecard = computed(() =>
  scorecard.value?.revised_from_id
    ? scorecardsStore.value.find((s) => s.id === scorecard.value?.revised_from_id) || null
    : null
);

const perspectives = computed(() =>
  scorecard.value ? getScorecardPerspectives(scorecard.value.id) : []
);

const objectives = computed(() =>
  scorecard.value ? getScorecardObjectives(scorecard.value.id) : []
);

const measures = computed(() =>
  scorecard.value ? getScorecardMeasures(scorecard.value.id) : []
);

const totalObjectiveWeight = computed(() =>
  scorecard.value ? getScorecardTotalWeight(scorecard.value.id) : 0
);

const totalMeasureWeight = computed(() =>
  Number(
    measures.value
      .filter((m) => !m.is_bonus)
      .reduce((sum, m) => sum + Number(m.weight_percent || 0), 0)
      .toFixed(2)
  )
);

const hasRealignment = computed(() =>
  scorecard.value ? hasScorecardRealignmentFlag(scorecard.value.id) : false
);

const realignmentNote = computed(() => {
  const flagged = objectives.value.find((o) => o.realignment_required);
  if (!flagged) return '';
  return (
    flagged.realignment_note ||
    `Objective ${flagged.code} (${flagged.name}) requires target realignment after an upstream parent scorecard change.`
  );
});

// Flatten Objective + Placed Measures for Tab 1 (every objective & measure visible)
interface ObjectiveMeasureRow {
  rowKey: string;
  objectiveId: number;
  objectiveCode: string;
  objectiveName: string;
  objectiveOriginLabel: string;
  objectiveWeight: number;
  realignmentRequired: boolean;
  measure: ScorecardMeasureRecord | null;
}

const objectiveMeasureRows = computed<ObjectiveMeasureRow[]>(() => {
  const rows: ObjectiveMeasureRow[] = [];
  for (const obj of objectives.value) {
    const originLabel =
      objectiveOriginOptions.find((o) => o.value === obj.origin)?.label || obj.origin;
    const objMeasures = measures.value
      .filter((m) => m.scorecard_objective_id === obj.id)
      .sort((a, b) => a.order - b.order);

    if (objMeasures.length === 0) {
      rows.push({
        rowKey: `obj-${obj.id}-empty`,
        objectiveId: obj.id,
        objectiveCode: obj.code,
        objectiveName: obj.name,
        objectiveOriginLabel: originLabel,
        objectiveWeight: obj.weight_percent,
        realignmentRequired: obj.realignment_required,
        measure: null
      });
    } else {
      for (const m of objMeasures) {
        rows.push({
          rowKey: `obj-${obj.id}-m-${m.id}`,
          objectiveId: obj.id,
          objectiveCode: obj.code,
          objectiveName: obj.name,
          objectiveOriginLabel: originLabel,
          objectiveWeight: obj.weight_percent,
          realignmentRequired: obj.realignment_required,
          measure: m
        });
      }
    }
  }
  return rows;
});

// Tab 2: Parent Objective Alignments (ScorecardObjectiveLink) & Cascade Assignments (ScorecardMeasureAssignment)
const objectiveLinks = computed(() => {
  const objIds = new Set(objectives.value.map((o) => o.id));
  return scorecardObjectiveLinksStore.value.filter(
    (link) =>
      objIds.has(link.scorecard_objective_id) ||
      objIds.has(link.parent_scorecard_objective_id)
  );
});

const measureAssignments = computed(() => {
  const measureIds = new Set(measures.value.map((m) => m.id));
  return scorecardMeasureAssignmentsStore.value.filter(
    (a) =>
      measureIds.has(a.scorecard_measure_id) ||
      (a.cascaded_scorecard_measure_id !== null &&
        measureIds.has(a.cascaded_scorecard_measure_id))
  );
});

// ─── Primary Rounded Pill Tabs ───────────────────────────────────────────────

type ScorecardDetailTab = 'measures' | 'cascade' | 'perspectives';
const detailTab = ref<ScorecardDetailTab>('measures');

const detailTabs = computed<TabItem[]>(() => {
  const items: TabItem[] = [
    {
      id: 'measures',
      label: 'Measures',
      icon: Target,
      count: measures.value.length
    },
    {
      id: 'cascade',
      label: 'Cascading',
      icon: GitBranch,
      count: objectiveLinks.value.length + measureAssignments.value.length
    }
  ];
  if (perspectives.value.length > 0) {
    items.push({
      id: 'perspectives',
      label: 'Perspectives',
      icon: Layers,
      count: perspectives.value.length
    });
  }
  return items;
});

watch(scorecardId, () => {
  detailTab.value = 'measures';
  showMeasureDrawer.value = false;
  showVersionCompareModal.value = false;
  resolution.value = '';
  remark.value = '';
  decisionErrors.resolution = '';
  decisionErrors.remark = '';
});

// ─── Top Bar Breadcrumb & Lifecycle Actions (Zero Floating CRUD Buttons) ─────

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Scorecards', to: '/pms/scorecards' },
  { label: scorecard.value ? scorecard.value.code : 'Scorecard' }
]);

const isActiveRecord = computed(
  () => Boolean(scorecard.value && scorecard.value.state === 'active')
);

const canReviseVersion = computed(() => {
  if (!scorecard.value || !isActiveRecord.value) return false;
  return ['agreed', 'locked', 'in_progress'].includes(scorecard.value.scorecard_state);
});

const moreMenuItems = computed<DropdownMenuItem[]>(() => {
  if (!scorecard.value) return [];
  const items: DropdownMenuItem[] = [];
  if (isActiveRecord.value && isScorecardEditable(scorecard.value.scorecard_state)) {
    items.push({
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      onClick: () => router.push(`/pms/scorecards/${scorecard.value?.id}/edit`)
    });
  }
  if (canReviseVersion.value) {
    items.push({
      key: 'new-version',
      label: 'Create Version',
      icon: CopyPlus,
      onClick: () => router.push(`/pms/scorecards/create?reviseId=${scorecard.value?.id}`)
    });
  }
  items.push({
    key: 'print',
    label: 'Print',
    icon: Printer,
    onClick: () => window.print()
  });
  return items;
});

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

async function confirmStep(title: string, message: string): Promise<boolean> {
  if (!scorecard.value) return false;
  return confirmAction({
    tone: 'warning',
    title,
    entityType: 'Scorecard',
    entityName: `${scorecard.value.name} (${scorecard.value.code})`,
    message,
    confirmLabel: 'Submit'
  });
}

async function submitDraftScorecard() {
  if (!scorecard.value) return;
  if (perspectives.value.length > 0) {
    const perspSum = Number(
      perspectives.value
        .reduce((sum, p) => sum + Number(p.weight_percent || 0), 0)
        .toFixed(2)
    );
    if (perspSum !== 100) {
      toast.warning(
        `Perspective weights currently total ${perspSum}%. Complete all 100% weights before submitting.`
      );
      return;
    }
  }
  if (totalObjectiveWeight.value !== 100 || totalMeasureWeight.value !== 100) {
    toast.warning(
      `Objective weights (${totalObjectiveWeight.value}%) and measure weights (${totalMeasureWeight.value}%) must both equal 100% before submission.`
    );
    return;
  }
  const unbalancedParent = objectives.value.find((parent) => {
    const children = objectives.value.filter((o) => o.parent_id === parent.id);
    const sum = children.reduce((total, o) => total + Number(o.weight_percent || 0), 0);
    return children.length > 0 && Math.abs(sum - 100) > 0.01;
  });
  if (unbalancedParent) {
    toast.warning(
      `Child objectives under ${unbalancedParent.code} must total 100% before submission.`
    );
    return;
  }

  if (!(await confirmStep('Submit for approval?', 'The plan goes to the supervisor for approval and can no longer be edited unless it is returned.'))) {
    return;
  }

  scorecard.value.scorecard_state = 'submitted';
  retireReturnedVersion(scorecard.value);
  scorecard.value.returned_reason = null;

  const hasPendingStep = scorecardApprovalsStore.value.some(
    (s) => s.scorecard_id === scorecard.value?.id && s.approval_state === 'pending'
  );
  if (!hasPendingStep) {
    const sup = getEmployeeRefById(scorecard.value.supervisor_employee_id);
    const existingSteps = scorecardApprovalsStore.value.filter(
      (s) => s.scorecard_id === scorecard.value?.id
    );
    scorecardApprovalsStore.value.push({
      id: Date.now(),
      scorecard_id: scorecard.value.id,
      step_order: existingSteps.length + 1,
      step_name: 'Supervisor Approval',
      approver_name: sup ? sup.name : 'Assigned Supervisor',
      approver_role: sup ? sup.title : 'Approving Supervisor',
      approval_state: 'pending',
      approved_at: null,
      remarks: null
    });
  }

  scorecard.value.logs.unshift({
    id: Date.now(),
    category: 'workflow',
    actor: subjectDisplay.value?.subjectName || 'Plan Owner',
    action: `submitted scorecard ${scorecard.value.code} (100% balanced weight) for approval.`,
    changed_at: todayIso()
  });
  toast.success(`${scorecard.value.code} submitted for approval.`);
}

async function markScorecardAgreed() {
  if (!scorecard.value) return;
  if (!isAgreementSigned.value) {
    toast.warning('Both parties must sign the performance agreement first.');
    return;
  }
  if (!(await confirmStep('Record the agreement?', 'This marks the approved plan as agreed by both parties. The next step locks it.'))) {
    return;
  }
  scorecard.value.scorecard_state = 'agreed';
  scorecard.value.logs.unshift({
    id: Date.now(),
    category: 'workflow',
    actor: subjectDisplay.value?.subjectName || 'Plan Owner',
    action: `counter-signed bilateral performance agreement on ${scorecard.value.code}.`,
    changed_at: todayIso()
  });
  toast.success(`${scorecard.value.code} marked as Agreed.`);
}

async function lockAndStartExecution() {
  if (!scorecard.value) return;
  const replaces = scorecard.value.revised_from_id !== null ? ' The version it replaces closes.' : '';
  if (!(await confirmStep('Lock and start execution?', `The plan locks and execution starts. Later changes need a new version.${replaces}`))) {
    return;
  }
  const stamp = todayIso();
  scorecard.value.locked_at = stamp;
  scorecard.value.locked_by_employee_id = scorecard.value.supervisor_employee_id;
  scorecard.value.scorecard_state = 'in_progress';
  closeReplacedVersion(scorecard.value);
  const sup = getEmployeeRefById(scorecard.value.supervisor_employee_id);
  scorecard.value.logs.unshift({
    id: Date.now(),
    category: 'workflow',
    actor: sup ? sup.name : 'Plan & Change Coordinator',
    action: `locked scorecard ${scorecard.value.code} and started period execution.`,
    changed_at: stamp
  });
  toast.success(`${scorecard.value.code} locked and moved to In Progress.`);
}

// ─── Right-Hand ApprovalWorkflowRail (ScorecardApproval) ─────────────────────

const isRailCollapsed = ref(false);
const resolution = ref('');
const remark = ref('');
const decisionErrors = reactive({
  resolution: '',
  remark: ''
});

const canDecide = computed(() => {
  if (!scorecard.value || !isActiveRecord.value) return false;
  return (
    scorecard.value.scorecard_state === 'submitted' ||
    scorecard.value.scorecard_state === 'reviewed'
  );
});

const resolutionOptions = computed<ApprovalResolutionOption[]>(() => {
  if (!scorecard.value) return [];
  const opts: ApprovalResolutionOption[] = [
    { value: 'approve', label: 'Approve' }
  ];
  if (scorecard.value.scorecard_state === 'submitted') {
    opts.push({ value: 'review', label: 'Mark Reviewed' });
  }
  opts.push({ value: 'return', label: 'Return' });
  return opts;
});

const approvalRecords = computed(() => {
  if (!scorecard.value) return [];
  return scorecardApprovalsStore.value
    .filter((a) => a.scorecard_id === scorecard.value?.id)
    .sort((a, b) => a.step_order - b.step_order);
});

const approvalSteps = computed<ApprovalWorkflowStep[]>(() => {
  if (!scorecard.value) return [];
  if (approvalRecords.value.length > 0) {
    let seenActive = false;
    return approvalRecords.value.map((step) => {
      let state: ApprovalWorkflowStep['state'] = 'queued';
      if (step.approval_state === 'approved') {
        state = 'done';
      } else if (step.approval_state === 'rejected') {
        state = 'error';
      } else if (!seenActive && canDecide.value) {
        state = 'active';
        seenActive = true;
      }
      return {
        id: step.id,
        title: step.step_name,
        subtitle: `${step.approver_name} · ${step.approver_role}`,
        timestamp: step.approved_at ? formatDisplayDate(step.approved_at) : undefined,
        remarks: step.remarks || undefined,
        state
      };
    });
  }

  const sup = getEmployeeRefById(scorecard.value.supervisor_employee_id);
  const doneStates = ['approved', 'agreed', 'locked', 'in_progress', 'evaluated', 'closed'];
  return [
    {
      id: 'default-step-1',
      title: 'Supervisor Adequacy & Plan Approval',
      subtitle: sup ? `${sup.name} · ${sup.title}` : 'Assigned Approver',
      timestamp: scorecard.value.approved_at
        ? formatDisplayDate(scorecard.value.approved_at)
        : undefined,
      state: doneStates.includes(scorecard.value.scorecard_state)
        ? 'done'
        : scorecard.value.scorecard_state === 'returned'
        ? 'error'
        : 'queued'
    }
  ];
});

const railStatusSummary = computed<ApprovalStatusSummary | null>(() => {
  if (!scorecard.value || canDecide.value) return null;
  const s = scorecard.value.scorecard_state;
  const approver = getEmployeeRefById(scorecard.value.approved_by_employee_id);
  const supervisor = getEmployeeRefById(scorecard.value.supervisor_employee_id);
  const lastStep = approvalRecords.value[approvalRecords.value.length - 1];

  if (['approved', 'agreed', 'locked', 'in_progress', 'evaluated', 'closed'].includes(s)) {
    return {
      variant: 'approved',
      sectionTitle: 'Approval Verdict',
      sectionDescription: 'Plan weights, cascading alignment, and job adequacy are verified.',
      sealHeading:
        s === 'in_progress' || s === 'locked'
          ? 'Approved & Locked for Execution'
          : s === 'agreed'
          ? 'Approved & Counter-Signed'
          : 'Scorecard Approved',
      sealMeta: scorecard.value.approved_at
        ? `Approved ${formatDisplayDate(scorecard.value.approved_at)}`
        : undefined,
      signatoryName: approver?.name || lastStep?.approver_name || supervisor?.name,
      signatoryRole: approver?.title || lastStep?.approver_role || supervisor?.title,
      quote: scorecard.value.adequacy_note || lastStep?.remarks || undefined
    };
  }

  if (s === 'returned') {
    return {
      variant: 'returned',
      sectionTitle: 'Returned for Revision',
      sectionDescription: 'Update objectives or measure targets and resubmit for approval.',
      sealHeading: 'Changes Requested',
      signatoryName: supervisor?.name || lastStep?.approver_name,
      signatoryRole: supervisor?.title || lastStep?.approver_role,
      quote: scorecard.value.returned_reason || lastStep?.remarks || undefined
    };
  }

  if (s === 'cancelled') {
    return {
      variant: 'rejected',
      sectionTitle: 'Scorecard Cancelled',
      sectionDescription: 'This scorecard version is no longer active for the period.',
      sealHeading: 'Cancelled'
    };
  }

  return {
    variant: 'waiting',
    sectionTitle: 'Awaiting Submission',
    sectionDescription:
      'Complete perspective, objective, and measure weights to 100% and submit this scorecard to start approval.'
  };
});

function submitDecision() {
  if (!scorecard.value) return;
  decisionErrors.resolution = '';
  decisionErrors.remark = '';

  if (!resolution.value) {
    decisionErrors.resolution = 'Select a decision resolution.';
    return;
  }
  if (resolution.value === 'return' && !remark.value.trim()) {
    decisionErrors.remark = 'Provide a revision remark explaining what must be adjusted.';
    return;
  }

  const stamp = todayIso();
  const sup = getEmployeeRefById(scorecard.value.supervisor_employee_id);
  const actorName = sup ? sup.name : 'Approving Supervisor';
  const pendingStep = scorecardApprovalsStore.value.find(
    (st) => st.scorecard_id === scorecard.value?.id && st.approval_state === 'pending'
  );

  if (resolution.value === 'approve') {
    scorecard.value.scorecard_state = 'approved';
    scorecard.value.plan_adequacy = 'adequate';
    scorecard.value.adequacy_checked_at = stamp;
    scorecard.value.adequacy_checked_by_employee_id = scorecard.value.supervisor_employee_id;
    if (remark.value.trim()) {
      scorecard.value.adequacy_note = remark.value.trim();
    }
    scorecard.value.approved_at = stamp;
    scorecard.value.approved_by_employee_id = scorecard.value.supervisor_employee_id;
    scorecard.value.returned_reason = null;

    if (pendingStep) {
      pendingStep.approval_state = 'approved';
      pendingStep.approved_at = stamp;
      pendingStep.remarks = remark.value.trim();
    }

    scorecard.value.logs.unshift({
      id: Date.now(),
      category: 'workflow',
      actor: actorName,
      action: `verified job adequacy and approved scorecard ${scorecard.value.code}.`,
      changed_at: stamp
    });
    toast.success(`${scorecard.value.code} approved.`);
  } else if (resolution.value === 'review') {
    scorecard.value.scorecard_state = 'reviewed';
    scorecard.value.reviewed_at = stamp;
    scorecard.value.reviewed_by_employee_id = scorecard.value.supervisor_employee_id;
    scorecard.value.logs.unshift({
      id: Date.now(),
      category: 'workflow',
      actor: actorName,
      action: `completed technical review on ${scorecard.value.code}${
        remark.value.trim() ? ` (${remark.value.trim()})` : ''
      }.`,
      changed_at: stamp
    });
    toast.success(`${scorecard.value.code} marked as Reviewed.`);
  } else if (resolution.value === 'return') {
    scorecard.value.scorecard_state = 'returned';
    scorecard.value.returned_reason = remark.value.trim();
    if (pendingStep) {
      pendingStep.approval_state = 'rejected';
      pendingStep.approved_at = stamp;
      pendingStep.remarks = remark.value.trim();
    }
    scorecard.value.logs.unshift({
      id: Date.now(),
      category: 'workflow',
      actor: actorName,
      action: `returned ${scorecard.value.code} for revision (${remark.value.trim()}).`,
      changed_at: stamp
    });
    toast.warning(`${scorecard.value.code} returned for revision.`);
  }

  resolution.value = '';
  remark.value = '';
}

// ─── Right Slide-Over Measure Inspector Drawer (700px) ───────────────────────

const showMeasureDrawer = ref(false);
const selectedMeasure = ref<ScorecardMeasureRecord | null>(null);

function openMeasureDrawer(measure: ScorecardMeasureRecord | null) {
  if (!measure) return;
  selectedMeasure.value = measure;
  showMeasureDrawer.value = true;
}

const selectedMeasureObjective = computed(() => {
  if (!selectedMeasure.value) return null;
  return (
    scorecardObjectivesStore.value.find(
      (o) => o.id === selectedMeasure.value?.scorecard_objective_id
    ) || null
  );
});

const selectedMeasureDictionary = computed(() => {
  if (!selectedMeasure.value?.measure_id) return null;
  return (
    pmsMeasuresDictionary.find((d) => d.id === selectedMeasure.value?.measure_id) || null
  );
});

const selectedMeasureTargets = computed(() => {
  if (!selectedMeasure.value) return [];
  return scorecardMeasureTargetsStore.value.filter(
    (t) => t.scorecard_measure_id === selectedMeasure.value?.id
  );
});

const selectedMeasureStandards = computed(() => {
  if (!selectedMeasure.value) return [];
  return scorecardMeasureStandardsStore.value
    .filter((s) => s.scorecard_measure_id === selectedMeasure.value?.id)
    .sort((a, b) => a.order - b.order);
});

const selectedMeasureRollupSources = computed(() => {
  if (!selectedMeasure.value) return [];
  return scorecardMeasureRollupSourcesStore.value.filter(
    (r) => r.parent_scorecard_measure_id === selectedMeasure.value?.id
  );
});

// ─── Display Helpers ─────────────────────────────────────────────────────────

function getScoringMethodLabel(val: string): string {
  return measureScoringOptions.find((o) => o.value === val)?.label || val;
}

function getUnitLabel(val: string): string {
  return measureUnitOptions.find((o) => o.value === val)?.label || val;
}

function getPolarityLabel(val: string): string {
  return measurePolarityOptions.find((o) => o.value === val)?.label || val;
}

function getFrequencyLabel(val: string): string {
  return measureFrequencyOptions.find((o) => o.value === val)?.label || val;
}

function getRollupRelationLabel(val: string): string {
  return rollupRelationOptions.find((o) => o.value === val)?.label || val;
}

function getAlignmentLabel(val: string): string {
  return alignmentTypeOptions.find((o) => o.value === val)?.label || val;
}

function formatBucketLabel(bucket: TargetBucket): string {
  const labels: Record<TargetBucket, string> = {
    year: 'Annual',
    half_year: 'Half-Year',
    quarter: 'Quarter',
    month: 'Month',
    week: 'Week',
    day: 'Day'
  };
  return labels[bucket] || bucket;
}

function formatRollupMethodLabel(method: string): string {
  const labels: Record<string, string> = {
    average: 'Simple Average',
    weighted_average: 'Weighted Average',
    sum: 'Sum',
    highest: 'Highest',
    lowest: 'Lowest',
    none: 'None'
  };
  return labels[method] || method;
}

function formatMeasureNumericValue(m: ScorecardMeasureRecord, val: number | null): string {
  if (val === null || val === undefined) return '—';
  if (m.unit === 'percent') return `${val}%`;
  if (m.unit === 'days') return `${val} days`;
  if (m.unit === 'hours') return `${val} hrs`;
  if (m.unit === 'currency') return `ETB ${val.toLocaleString()}`;
  return val.toLocaleString();
}

function formatStandardRange(minVal: number | null, maxVal: number | null): string {
  if (minVal !== null && maxVal !== null) {
    return minVal === maxVal ? `${minVal}` : `${minVal} – ${maxVal}`;
  }
  if (minVal !== null) return `≥ ${minVal}`;
  if (maxVal !== null) return `≤ ${maxVal}`;
  return 'Qualitative';
}

function resolveObjectiveById(objId: number) {
  const obj = scorecardObjectivesStore.value.find((o) => o.id === objId);
  if (!obj) return { code: `#${objId}`, name: 'Objective', scorecardCode: '—', scorecardId: 0 };
  const sc = scorecardsStore.value.find((s) => s.id === obj.scorecard_id);
  return {
    code: obj.code,
    name: obj.name,
    scorecardCode: sc ? sc.code : '—',
    scorecardId: sc ? sc.id : 0
  };
}

function resolveMeasureNameById(measureId: number): { name: string; ownerSub: string } {
  const m = scorecardMeasuresStore.value.find((x) => x.id === measureId);
  if (!m) return { name: `Measure #${measureId}`, ownerSub: '—' };
  const obj = scorecardObjectivesStore.value.find((o) => o.id === m.scorecard_objective_id);
  const sc = obj ? scorecardsStore.value.find((s) => s.id === obj.scorecard_id) : null;
  const subject = sc ? resolveScorecardSubjectDisplay(sc).subjectName : '—';
  return {
    name: m.name,
    ownerSub: sc ? `${sc.code} · ${subject}` : subject
  };
}

function resolveAssignmentTarget(a: ScorecardMeasureAssignmentRecord): {
  primary: string;
  secondary: string;
} {
  if (a.employee_id) {
    const emp = getEmployeeRefById(a.employee_id);
    if (emp) return { primary: emp.name, secondary: `${emp.code} · ${emp.title}` };
  }
  if (a.organization_unit_id) {
    const ou = getOrgUnitRefById(a.organization_unit_id);
    if (ou) return { primary: ou.name, secondary: `${ou.code} · Organization Unit` };
  }
  if (a.job_position_id) {
    const pos = pmsJobPositionsCatalog.find((p) => p.id === a.job_position_id);
    if (pos) return { primary: pos.name, secondary: `${pos.code} · Job Position` };
  }
  return { primary: 'Unassigned', secondary: '—' };
}

function formatAssignmentStateLabel(s: string): string {
  if (s === 'approved') return 'Approved';
  if (s === 'proposed') return 'Proposed';
  return 'Rejected';
}

function formatPerspectiveRole(role?: string): string {
  if (role === 'goal') return 'Primary Goal';
  if (role === 'constraint') return 'Stewardship Constraint';
  if (role === 'enabler') return 'Operational Enabler';
  return '—';
}

function formatPerspectiveRange(minW: number | null | undefined, maxW: number | null | undefined): string {
  if (minW !== null && minW !== undefined && maxW !== null && maxW !== undefined) {
    return `${minW}% – ${maxW}%`;
  }
  return 'Unconstrained';
}

function stripHtml(raw: string | null): string {
  if (!raw) return '—';
  return raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() || '—';
}

// ─── Governance Lookups ──────────────────────────────────────────────────────

const supervisorRef = computed(() =>
  scorecard.value ? getEmployeeRefById(scorecard.value.supervisor_employee_id) : null
);

const adequacyCheckerRef = computed(() =>
  scorecard.value ? getEmployeeRefById(scorecard.value.adequacy_checked_by_employee_id) : null
);

const evaluationSchemeRef = computed(() =>
  scorecard.value?.evaluation_scheme_id
    ? pmsEvaluationSchemesCatalog.find((e) => e.id === scorecard.value?.evaluation_scheme_id) ||
      null
    : null
);

const formTemplateRef = computed(() =>
  scorecard.value?.performance_form_template_id
    ? pmsFormTemplatesCatalog.find(
        (t) => t.id === scorecard.value?.performance_form_template_id
      ) || null
    : null
);

// ─── Version Comparison Modal (Canonical Side-by-Side Comparison) ────────────

const showVersionCompareModal = ref(false);

// ─── Contextual Performance Agreement Link & Bottom Create Drawer ────────────

const linkedAgreement = computed(() =>
  scorecard.value ? getLatestAgreementForScorecard(scorecard.value.id) : null
);

/** Signed by the subject and counter-signed by the supervisor. */
const isAgreementSigned = computed(() => linkedAgreement.value?.agreement_state === 'signed');

const showAgreementDrawer = ref(false);
const agreementDrawerForm = reactive({
  subject_employee_id: '',
  supervisor_employee_id: '',
  committee_id: '',
  due_date: '',
  implementation_approach: '',
  support_commitments: ''
});
const agreementDrawerErrors = reactive<Record<string, string>>({});

const drawerEmployeeOptions = computed(() => {
  const entId = scorecard.value?.entity_id;
  return pmsEmployeesCatalog
    .filter((e) => !entId || e.entity_id === entId)
    .map((e) => ({ value: String(e.id), label: `${e.name} (${e.title})` }));
});

const drawerCommitteeOptions = computed(() => {
  const entId = scorecard.value?.entity_id;
  return pmsCommitteesCatalog
    .filter((c) => !entId || c.entity_id === entId)
    .map((c) => ({ value: String(c.id), label: `${c.name} (${c.code})` }));
});

function openCreateAgreementDrawer() {
  if (!scorecard.value) return;
  Object.keys(agreementDrawerErrors).forEach((k) => delete agreementDrawerErrors[k]);
  agreementDrawerForm.subject_employee_id = scorecard.value.employee_id
    ? String(scorecard.value.employee_id)
    : scorecard.value.supervisor_employee_id
    ? String(scorecard.value.supervisor_employee_id)
    : '';
  agreementDrawerForm.supervisor_employee_id = scorecard.value.supervisor_employee_id
    ? String(scorecard.value.supervisor_employee_id)
    : '';
  agreementDrawerForm.committee_id = scorecard.value.committee_id
    ? String(scorecard.value.committee_id)
    : '';
  agreementDrawerForm.due_date = period.value?.agreement_due_date || todayIso();
  agreementDrawerForm.implementation_approach = '';
  agreementDrawerForm.support_commitments = '';
  showAgreementDrawer.value = true;
}

function expandAgreementFullForm() {
  if (!scorecard.value) return;
  showAgreementDrawer.value = false;
  router.push({
    path: '/pms/agreements/create',
    query: {
      scorecardId: String(scorecard.value.id),
      subject_employee_id: agreementDrawerForm.subject_employee_id,
      supervisor_employee_id: agreementDrawerForm.supervisor_employee_id,
      committee_id: agreementDrawerForm.committee_id,
      due_date: agreementDrawerForm.due_date,
      implementation_approach: agreementDrawerForm.implementation_approach,
      support_commitments: agreementDrawerForm.support_commitments
    }
  });
}

function submitAgreementFromDrawer() {
  if (!scorecard.value) return;
  Object.keys(agreementDrawerErrors).forEach((k) => delete agreementDrawerErrors[k]);
  if (!agreementDrawerForm.subject_employee_id) {
    agreementDrawerErrors.subject_employee_id = 'Select the committing subject.';
  }
  if (!agreementDrawerForm.supervisor_employee_id) {
    agreementDrawerErrors.supervisor_employee_id = 'Select the supervisor or chair.';
  }
  if (!agreementDrawerForm.due_date) {
    agreementDrawerErrors.due_date = 'Select the agreement due date.';
  }
  if (Object.keys(agreementDrawerErrors).length > 0) return;

  const stamp = todayIso();
  const newCode = generateAgreementCode(scorecard.value.performance_period_id);
  const newId =
    performanceAgreementsStore.value.reduce((max, a) => Math.max(max, a.id), 0) + 1;
  const supName =
    getEmployeeRefById(Number(agreementDrawerForm.supervisor_employee_id))?.name ||
    'Plan Coordinator';

  performanceAgreementsStore.value.unshift({
    id: newId,
    code: newCode,
    entity_id: scorecard.value.entity_id,
    scorecard_id: scorecard.value.id,
    performance_period_id: scorecard.value.performance_period_id,
    subject_employee_id: Number(agreementDrawerForm.subject_employee_id),
    supervisor_employee_id: Number(agreementDrawerForm.supervisor_employee_id),
    committee_id: agreementDrawerForm.committee_id
      ? Number(agreementDrawerForm.committee_id)
      : null,
    agreement_state: 'awaiting_subject',
    due_date: agreementDrawerForm.due_date,
    subject_signed_at: null,
    declined_at: null,
    decline_reason: null,
    supervisor_signed_at: null,
    implementation_approach:
      stripHtml(agreementDrawerForm.implementation_approach) !== '—'
        ? agreementDrawerForm.implementation_approach
        : null,
    support_commitments:
      stripHtml(agreementDrawerForm.support_commitments) !== '—'
        ? agreementDrawerForm.support_commitments
        : null,
    version: 1,
    performance_form_template_id: scorecard.value.performance_form_template_id,
    amended_from_id: null,
    signed_attachment_name: null,
    state: 'active',
    logs: [
      {
        id: Date.now(),
        category: 'lifecycle',
        actor: supName,
        action: `issued performance agreement ${newCode} from scorecard ${scorecard.value.code}.`,
        changed_at: stamp
      }
    ]
  });

  scorecard.value.logs.unshift({
    id: Date.now(),
    category: 'workflow',
    actor: supName,
    action: `created bilateral performance agreement ${newCode} for signature.`,
    changed_at: stamp
  });

  showAgreementDrawer.value = false;
  toast.success(`${newCode} created and issued for signature.`);
}

const previousVersionObjectivesCount = computed(() =>
  revisedFromScorecard.value ? getScorecardObjectives(revisedFromScorecard.value.id).length : 0
);

const previousVersionMeasuresCount = computed(() =>
  revisedFromScorecard.value ? getScorecardMeasures(revisedFromScorecard.value.id).length : 0
);

// ─── Canonical Transparent-Canvas Activity Log (Figma 10679:31692) ───────────

const activityFilter = ref<'all' | 'workflow' | 'cascade' | 'revision'>('all');

const activityFilterItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'all',
    label: 'All Activity',
    icon: activityFilter.value === 'all' ? Check : undefined,
    onClick: () => {
      activityFilter.value = 'all';
    }
  },
  {
    key: 'workflow',
    label: 'Approval & Locking',
    icon: activityFilter.value === 'workflow' ? Check : undefined,
    onClick: () => {
      activityFilter.value = 'workflow';
    }
  },
  {
    key: 'cascade',
    label: 'Cascading & Alignment',
    icon: activityFilter.value === 'cascade' ? Check : undefined,
    onClick: () => {
      activityFilter.value = 'cascade';
    }
  },
  {
    key: 'revision',
    label: 'Mid-Period Revisions',
    icon: activityFilter.value === 'revision' ? Check : undefined,
    onClick: () => {
      activityFilter.value = 'revision';
    }
  }
]);

const activityMoreItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'copy-log',
    label: 'Copy Activity Log',
    icon: Copy,
    onClick: () => {
      const summary = filteredActivityLogs.value
        .map((e) => `${e.actor} ${e.action} — ${formatDisplayDate(e.changed_at)}`)
        .join('\n');
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(summary).catch(() => {});
      }
      toast.info('Activity log copied to clipboard.');
    }
  }
]);

const filteredActivityLogs = computed(() => {
  if (!scorecard.value) return [];
  if (activityFilter.value === 'all') return scorecard.value.logs;
  return scorecard.value.logs.filter((e) => e.category === activityFilter.value);
});
</script>

<template>
  <div v-if="scorecard && level && subjectDisplay" class="detail-page">
    <!-- Transparent Top Breadcrumb Bar with Sealed Single Status Badge -->
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <BaseBadge :color="getScorecardStateColor(scorecard.scorecard_state)" size="sm">
            {{ getScorecardStateLabel(scorecard.scorecard_state) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div class="top-actions">
        <BaseDropdownMenu :items="moreMenuItems" align="right" minWidth="196px">
          <template #trigger="{ toggle }">
            <AppButton
              variant="secondary-gray"
              size="md"
              :iconOnly="true"
              aria-label="More actions"
              @click="toggle"
            >
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <AppButton
          v-if="isActiveRecord && scorecard.scorecard_state === 'draft'"
          variant="primary"
          size="md"
          @click="submitDraftScorecard"
        >
          <template #icon-left><Send :size="14" /></template>
          Submit
        </AppButton>

        <AppButton
          v-else-if="
            isActiveRecord &&
            scorecard.scorecard_state === 'approved' &&
            level.requires_agreement &&
            isAgreementSigned
          "
          variant="primary"
          size="md"
          @click="markScorecardAgreed"
        >
          <template #icon-left><CheckCircle2 :size="15" /></template>
          Submit
        </AppButton>

        <AppButton
          v-else-if="
            isActiveRecord &&
            (scorecard.scorecard_state === 'agreed' ||
              (scorecard.scorecard_state === 'approved' && !level.requires_agreement))
          "
          variant="primary"
          size="md"
          @click="lockAndStartExecution"
        >
          <template #icon-left><Lock :size="14" /></template>
          Submit
        </AppButton>
      </div>
    </div>

    <!-- ARCHETYPE 1 TWO-COLUMN SPLIT WORKFLOW GRID -->
    <div class="detail-layout" :class="{ 'rail-collapsed': isRailCollapsed }">
      <!-- LEFT DOSSIER COLUMN -->
      <div class="dossier-column">
        <!-- CARD 1: Compact Hero Dossier Card -->
        <section class="detail-card">
          <div class="hero-top">
            <BaseAvatar
              v-if="level.subject === 'employee'"
              :src="subjectDisplay.avatar"
              :name="subjectDisplay.subjectName"
              size="lg"
              bordered
            />
            <div class="hero-block">
              <div class="hero-title-row">
                <h1 class="hero-title">{{ scorecard.name }}</h1>
                <BaseBadge :color="getSubjectTypeBadgeColor(level.subject)" size="sm">
                  {{ level.name }}
                </BaseBadge>
              </div>
              <div class="hero-meta-row">
                <span class="tabular-nums">{{ scorecard.code }}</span>
                <span class="tabular-nums">v{{ scorecard.version }}</span>
                <span>{{ subjectDisplay.subjectName }}</span>
                <span v-if="period">
                  Period:
                  <router-link :to="`/pms/periods/${period.id}`" class="inline-entity-link">
                    {{ period.code }}
                  </router-link>
                </span>
                <span v-if="parentScorecard">
                  Parent:
                  <router-link :to="`/pms/scorecards/${parentScorecard.id}`" class="inline-entity-link">
                    {{ parentScorecard.code }}
                  </router-link>
                </span>
                <span v-if="linkedAgreement">
                  Agreement:
                  <router-link :to="`/pms/agreements/${linkedAgreement.id}`" class="inline-entity-link">
                    {{ linkedAgreement.code }}
                  </router-link>
                </span>
              </div>
            </div>
          </div>

          <!-- Nested Alert 1: Returned for Revision -->
          <BaseAlert
            v-if="scorecard.returned_reason"
            type="subtle"
            status="warning"
            title="Returned for Revision"
            :description="scorecard.returned_reason"
          >
            <template #title-badge>
              <BaseBadge color="warning" size="sm">Action Required</BaseBadge>
            </template>
            <template #button>
              <AppButton
                variant="secondary-gray"
                size="md"
                @click="router.push(`/pms/scorecards/${scorecard.id}/edit`)"
              >
                Edit Scorecard
              </AppButton>
            </template>
          </BaseAlert>

          <!-- Nested Alert 2: Parent Objective Realignment Required -->
          <BaseAlert
            v-if="hasRealignment"
            type="subtle"
            status="warning"
            title="Realignment Needed"
            :description="realignmentNote"
          >
            <template #title-badge>
              <BaseBadge color="warning" size="sm">Realignment</BaseBadge>
            </template>
            <template v-if="parentScorecard" #button>
              <AppButton
                variant="secondary-gray"
                size="md"
                @click="router.push(`/pms/scorecards/${parentScorecard.id}`)"
              >
                Open {{ parentScorecard.code }}
              </AppButton>
            </template>
          </BaseAlert>

          <!-- Nested Alert 3: Mid-Period Revision Lineage -->
          <BaseAlert
            v-if="scorecard.revised_from_id && revisedFromScorecard"
            type="subtle"
            status="info"
            :title="`Revision v${scorecard.version}`"
            :description="
              scorecard.revision_reason
                ? stripHtml(scorecard.revision_reason)
                : `Supersedes locked scorecard ${revisedFromScorecard.code} (v${revisedFromScorecard.version}).`
            "
          >
            <template #title-badge>
              <BaseBadge color="blue" size="sm">Revised</BaseBadge>
            </template>
            <template #button>
              <AppButton
                variant="secondary-gray"
                size="md"
                @click="showVersionCompareModal = true"
              >
                Compare
              </AppButton>
            </template>
          </BaseAlert>

          <!-- Nested Alert 4: Bilateral Performance Agreement Requirement / Link -->
          <BaseAlert
            v-if="level.requires_agreement && scorecard.scorecard_state === 'approved'"
            type="subtle"
            status="info"
            :title="
              linkedAgreement
                ? 'Agreement Linked'
                : 'Agreement Required'
            "
            :description="
              linkedAgreement
                ? isAgreementSigned
                  ? `Agreement ${linkedAgreement.code} is signed by both parties.`
                  : `Agreement ${linkedAgreement.code} still needs both signatures before this plan can be agreed.`
                : 'Issue a bilateral performance agreement so the committing subject and supervisor can counter-sign before locking execution.'
            "
          >
            <template #title-badge>
              <BaseBadge color="blue" size="sm">
                {{ linkedAgreement ? linkedAgreement.code : 'Agreement' }}
              </BaseBadge>
            </template>
            <template #button>
              <AppButton
                v-if="linkedAgreement"
                variant="secondary-gray"
                size="md"
                @click="router.push(`/pms/agreements/${linkedAgreement.id}`)"
              >
                Open {{ linkedAgreement.code }}
                <template #icon-right><ExternalLink :size="14" /></template>
              </AppButton>
              <AppButton
                v-else
                variant="secondary-gray"
                size="md"
                @click="openCreateAgreementDrawer"
              >
                <template #icon-left><Plus :size="14" /></template>
                Create Agreement
              </AppButton>
            </template>
          </BaseAlert>

          <div class="kv-grid-3">
            <div class="kv-item">
              <span class="kv-label">{{ subjectDisplay.subjectKindLabel }}</span>
              <span class="kv-value kv-strong">{{ subjectDisplay.subjectName }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Entity</span>
              <span class="kv-value">{{ getEntityById(scorecard.entity_id)?.name || '—' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Framework</span>
              <span class="kv-value tabular-nums">
                {{ framework ? `${framework.name} (v${framework.version})` : '—' }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Objective Weight</span>
              <span class="kv-value kv-strong tabular-nums">{{ totalObjectiveWeight }}%</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Measure Weight</span>
              <span class="kv-value kv-strong tabular-nums">{{ totalMeasureWeight }}%</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Adequacy</span>
              <div>
                <BaseBadge :color="getAdequacyBadgeColor(scorecard.plan_adequacy)" size="sm">
                  {{ getAdequacyLabel(scorecard.plan_adequacy) }}
                </BaseBadge>
              </div>
            </div>
          </div>
        </section>

        <!-- PRIMARY ROUNDED PILL TABS -->
        <BaseTabs
          v-model="detailTab"
          :tabs="detailTabs"
          type="rounded"
          :showCount="true"
        />

        <!-- TAB 1: MEASURES (ScorecardObjective + ScorecardMeasure) -->
        <section v-if="detailTab === 'measures'" class="detail-card flush-table-card">
          <div class="table-card-header">
            <h2 class="section-title">Measures</h2>
            <span class="table-count-note">
              Click any row to inspect targets, standards, and rollup sources
            </span>
          </div>

          <table class="erp-table">
            <thead>
              <tr>
                <th class="th-lead">Objective</th>
                <th>Measure</th>
                <th>Baseline</th>
                <th>Target</th>
                <th>Weight</th>
                <th>Method</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="objectiveMeasureRows.length === 0">
                <td colspan="6" class="empty-table-cell">
                  No objectives or placed measures have been added to this scorecard yet.
                </td>
              </tr>
              <tr
                v-for="row in objectiveMeasureRows"
                :key="row.rowKey"
                :class="{ 'clickable-row': Boolean(row.measure) }"
                @click="openMeasureDrawer(row.measure)"
              >
                <td class="td-lead">
                  <div class="cell-stack">
                    <span class="cell-primary">{{ row.objectiveName }}</span>
                    <span class="cell-sub tabular-nums">
                      {{ row.objectiveCode }} · {{ row.objectiveWeight }}% · {{ row.objectiveOriginLabel }}
                    </span>
                  </div>
                </td>
                <td>
                  <div v-if="row.measure" class="cell-stack">
                    <span class="cell-primary">{{ row.measure.name }}</span>
                    <span class="cell-sub">
                      {{ getFrequencyLabel(row.measure.frequency) }} · {{ getPolarityLabel(row.measure.polarity) }}
                    </span>
                  </div>
                  <span v-else class="cell-muted">No placed measure</span>
                </td>
                <td class="cell-nowrap tabular-nums">
                  {{ row.measure ? formatMeasureNumericValue(row.measure, row.measure.baseline_value) : '—' }}
                </td>
                <td class="cell-nowrap tabular-nums">
                  {{ row.measure ? formatMeasureTargetSummary(row.measure) : '—' }}
                </td>
                <td class="cell-nowrap tabular-nums">
                  {{ row.measure ? `${row.measure.weight_percent}%` : '—' }}
                </td>
                <td class="cell-nowrap">
                  <BaseBadge v-if="row.measure" color="indigo" size="sm">
                    {{ getScoringMethodLabel(row.measure.scoring_method) }}
                  </BaseBadge>
                  <span v-else>—</span>
                </td>
              </tr>
            </tbody>
          </table>
        </section>

        <!-- TAB 2: CASCADING (ScorecardObjectiveLink + ScorecardMeasureAssignment) -->
        <template v-else-if="detailTab === 'cascade'">
          <section class="detail-card flush-table-card">
            <div class="table-card-header">
              <h2 class="section-title">Objective Alignment</h2>
              <span class="table-count-note tabular-nums">{{ objectiveLinks.length }} linked</span>
            </div>

            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Child</th>
                  <th>Parent</th>
                  <th>Alignment</th>
                  <th>Share</th>
                  <th>Rollup</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="objectiveLinks.length === 0">
                  <td colspan="5" class="empty-table-cell">
                    No parent or child objective alignment links recorded for this scorecard.
                  </td>
                </tr>
                <tr v-for="link in objectiveLinks" :key="link.id">
                  <td class="td-lead">
                    <div class="cell-stack">
                      <span class="cell-primary">
                        {{ resolveObjectiveById(link.scorecard_objective_id).name }}
                      </span>
                      <span class="cell-sub tabular-nums">
                        {{ resolveObjectiveById(link.scorecard_objective_id).code }} ·
                        {{ resolveObjectiveById(link.scorecard_objective_id).scorecardCode }}
                      </span>
                    </div>
                  </td>
                  <td>
                    <div class="cell-stack">
                      <span class="cell-primary">
                        {{ resolveObjectiveById(link.parent_scorecard_objective_id).name }}
                      </span>
                      <span class="cell-sub tabular-nums">
                        {{ resolveObjectiveById(link.parent_scorecard_objective_id).code }} ·
                        {{ resolveObjectiveById(link.parent_scorecard_objective_id).scorecardCode }}
                      </span>
                    </div>
                  </td>
                  <td class="cell-nowrap">
                    <BaseBadge :color="getAlignmentBadgeColor(link.alignment)" size="sm">
                      {{ getAlignmentLabel(link.alignment) }}
                    </BaseBadge>
                  </td>
                  <td class="cell-nowrap tabular-nums">
                    {{ link.contribution_percent !== null ? `${link.contribution_percent}%` : 'Shared' }}
                  </td>
                  <td class="cell-nowrap">
                    {{ formatRollupMethodLabel(link.rollup_method) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </section>

          <section class="detail-card flush-table-card">
            <div class="table-card-header">
              <h2 class="section-title">Assignments</h2>
              <span class="table-count-note tabular-nums">{{ measureAssignments.length }} assigned</span>
            </div>

            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Measure</th>
                  <th>Assignee</th>
                  <th>Share</th>
                  <th>Target</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="measureAssignments.length === 0">
                  <td colspan="5" class="empty-table-cell">
                    No downstream unit, position, or employee indicator assignments recorded.
                  </td>
                </tr>
                <tr v-for="asgn in measureAssignments" :key="asgn.id">
                  <td class="td-lead">
                    <div class="cell-stack">
                      <span class="cell-primary">
                        {{ resolveMeasureNameById(asgn.scorecard_measure_id).name }}
                      </span>
                      <span class="cell-sub tabular-nums">
                        {{ resolveMeasureNameById(asgn.scorecard_measure_id).ownerSub }}
                      </span>
                    </div>
                  </td>
                  <td>
                    <div class="cell-stack">
                      <span class="cell-primary">{{ resolveAssignmentTarget(asgn).primary }}</span>
                      <span class="cell-sub">{{ resolveAssignmentTarget(asgn).secondary }}</span>
                    </div>
                  </td>
                  <td class="cell-nowrap tabular-nums">
                    {{ asgn.contribution_percent !== null ? `${asgn.contribution_percent}%` : '—' }}
                  </td>
                  <td class="cell-nowrap tabular-nums">
                    {{ asgn.target_value !== null ? asgn.target_value.toLocaleString() : '—' }}
                  </td>
                  <td class="cell-nowrap">
                    <BaseBadge :color="getAssignmentStateColor(asgn.assignment_state)" size="sm">
                      {{ formatAssignmentStateLabel(asgn.assignment_state) }}
                    </BaseBadge>
                  </td>
                </tr>
              </tbody>
            </table>
          </section>
        </template>

        <!-- TAB 3: PERSPECTIVES (ScorecardPerspective) -->
        <section v-else-if="detailTab === 'perspectives'" class="detail-card flush-table-card">
          <div class="table-card-header">
            <h2 class="section-title">Perspectives</h2>
            <span class="table-count-note tabular-nums">{{ perspectives.length }} perspectives</span>
          </div>

          <table class="erp-table">
            <thead>
              <tr>
                <th class="th-lead">Perspective</th>
                <th>Role</th>
                <th>Allowed Range</th>
                <th>Weight</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="persp in perspectives" :key="persp.id">
                <td class="td-lead">
                  <div class="cell-stack">
                    <span class="cell-primary">
                      {{ getPerspectiveRefById(persp.perspective_id)?.name || 'Perspective' }}
                    </span>
                    <span class="cell-sub tabular-nums">
                      {{ getPerspectiveRefById(persp.perspective_id)?.code || '—' }}
                    </span>
                  </div>
                </td>
                <td class="cell-nowrap">
                  {{ formatPerspectiveRole(getPerspectiveRefById(persp.perspective_id)?.role) }}
                </td>
                <td class="cell-nowrap tabular-nums">
                  {{
                    formatPerspectiveRange(
                      getPerspectiveRefById(persp.perspective_id)?.min_weight_percent,
                      getPerspectiveRefById(persp.perspective_id)?.max_weight_percent
                    )
                  }}
                </td>
                <td class="cell-nowrap tabular-nums">{{ persp.weight_percent }}%</td>
              </tr>
            </tbody>
          </table>
        </section>

        <!-- COLLAPSED GOVERNANCE CARD -->
        <BaseCollapsible
          title="Governance"
          :default-open="false"
          radius="md"
        >
          <div class="kv-grid-3">
            <div class="kv-item">
              <span class="kv-label">Supervisor</span>
              <span class="kv-value">
                {{ supervisorRef ? `${supervisorRef.name} (${supervisorRef.title})` : '—' }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Checked By</span>
              <span class="kv-value">
                {{
                  adequacyCheckerRef
                    ? `${adequacyCheckerRef.name}${
                        scorecard.adequacy_checked_at
                          ? ` · ${formatDisplayDate(scorecard.adequacy_checked_at)}`
                          : ''
                      }`
                    : 'Not checked'
                }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Locked On</span>
              <span class="kv-value">
                {{ scorecard.locked_at ? formatDisplayDate(scorecard.locked_at) : 'Unlocked' }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Scheme</span>
              <span class="kv-value">
                {{
                  evaluationSchemeRef
                    ? `${evaluationSchemeRef.name} (${evaluationSchemeRef.code})`
                    : 'Default'
                }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Template</span>
              <span class="kv-value">
                {{ formTemplateRef ? formTemplateRef.name : 'Standard' }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Agreement</span>
              <span class="kv-value">
                {{ level.requires_agreement ? 'Required' : 'Not Required' }}
              </span>
            </div>
            <div class="kv-item kv-span-full">
              <span class="kv-label">Monitoring</span>
              <span class="kv-value">{{ stripHtml(scorecard.monitoring_modality) }}</span>
            </div>
          </div>
        </BaseCollapsible>

        <!-- CANONICAL TRANSPARENT-CANVAS ACTIVITY LOG (Figma 10679:31692) -->
        <section class="activity-section">
          <div class="activity-header">
            <h2 class="activity-title">Activity Log</h2>
            <div class="activity-actions">
              <BaseDropdownMenu :items="activityFilterItems" align="right" minWidth="196px">
                <template #trigger="{ toggle }">
                  <AppButton
                    variant="secondary-gray"
                    size="md"
                    :iconOnly="true"
                    aria-label="Filter activity log"
                    @click="toggle"
                  >
                    <Filter :size="16" />
                  </AppButton>
                </template>
              </BaseDropdownMenu>
              <BaseDropdownMenu :items="activityMoreItems" align="right" minWidth="196px">
                <template #trigger="{ toggle }">
                  <AppButton
                    variant="secondary-gray"
                    size="md"
                    :iconOnly="true"
                    aria-label="Activity log options"
                    @click="toggle"
                  >
                    <MoreVertical :size="16" />
                  </AppButton>
                </template>
              </BaseDropdownMenu>
            </div>
          </div>

          <div v-if="filteredActivityLogs.length === 0" class="activity-empty">
            No activity entries match the selected filter.
          </div>
          <div v-else class="activity-timeline">
            <div
              v-for="(entry, idx) in filteredActivityLogs"
              :key="entry.id"
              class="activity-row"
            >
              <div class="activity-track">
                <span
                  class="activity-dot"
                  :class="{ 'activity-dot--current': idx === 0 }"
                ></span>
                <span
                  v-if="idx < filteredActivityLogs.length - 1"
                  class="activity-connector"
                ></span>
              </div>
              <p class="activity-text">
                {{ entry.actor }} {{ entry.action }} — {{ formatDisplayDate(entry.changed_at) }}
              </p>
            </div>
          </div>
        </section>
      </div>

      <!-- RIGHT APPROVAL WORKFLOW RAIL -->
      <ApprovalWorkflowRail
        v-model:collapsed="isRailCollapsed"
        v-model:resolution="resolution"
        v-model:remark="remark"
        :canDecide="canDecide"
        decisionTitle="Approver Decision"
        decisionDescription="Verify perspective balance, parent objective alignment, and job adequacy before approving."
        :resolutionOptions="resolutionOptions"
        resolutionPlaceholder="Select Resolution"
        :destructiveResolutions="['return']"
        :resolutionError="decisionErrors.resolution"
        :remarkError="decisionErrors.remark"
        :statusSummary="railStatusSummary"
        stepsTitle="Approval Steps"
        stepsSubtitle="Sequential planning review, adequacy check, and plan authorization."
        :steps="approvalSteps"
        @submit="submitDecision"
      />
    </div>

    <!-- RIGHT SLIDE-OVER MEASURE INSPECTOR DRAWER (Targets, Standards, Rollup Sources) -->
    <BaseDrawer
      v-model:show="showMeasureDrawer"
      position="right"
      width="700px"
      :title="selectedMeasure ? selectedMeasure.name : 'Measure'"
      :subtitle="
        selectedMeasureObjective
          ? `${selectedMeasureObjective.code} · ${selectedMeasureObjective.name}`
          : ''
      "
    >
      <template v-if="selectedMeasure" #badge>
        <BaseBadge color="indigo" size="sm">
          {{ getScoringMethodLabel(selectedMeasure.scoring_method) }}
        </BaseBadge>
      </template>

      <div v-if="selectedMeasure" class="drawer-stack">
        <!-- 1. Primary Table: Period Targets (ScorecardMeasureTarget) -->
        <section class="detail-card flush-table-card">
          <div class="table-card-header">
            <h3 class="section-title">Targets</h3>
            <span class="table-count-note tabular-nums">
              Target: {{ formatMeasureTargetSummary(selectedMeasure) }}
            </span>
          </div>

          <table class="erp-table">
            <thead>
              <tr>
                <th class="th-lead">Bucket</th>
                <th>Window</th>
                <th>Target</th>
                <th>Cumulative</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="selectedMeasureTargets.length === 0">
                <td colspan="4" class="empty-table-cell">
                  Evaluated against the full-period target ({{ formatMeasureTargetSummary(selectedMeasure) }}).
                </td>
              </tr>
              <tr v-for="tgt in selectedMeasureTargets" :key="tgt.id">
                <td class="td-lead">
                  <span class="cell-primary">{{ formatBucketLabel(tgt.bucket) }}</span>
                </td>
                <td class="cell-nowrap">
                  {{ formatDisplayDateRange(tgt.bucket_start, tgt.bucket_end) }}
                </td>
                <td class="cell-nowrap tabular-nums">
                  {{ formatMeasureNumericValue(selectedMeasure, tgt.target_value) }}
                </td>
                <td class="cell-nowrap">
                  <div class="bool-cell">
                    <FormCheckbox :model-value="tgt.is_cumulative" size="sm" disabled />
                    <span>{{ tgt.is_cumulative ? 'Yes' : 'No' }}</span>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </section>

        <!-- 2. Rating Standards (ScorecardMeasureStandard) when present -->
        <section
          v-if="selectedMeasureStandards.length > 0"
          class="detail-card flush-table-card"
        >
          <div class="table-card-header">
            <h3 class="section-title">Standards</h3>
            <span class="table-count-note tabular-nums">
              {{ selectedMeasureStandards.length }} levels
            </span>
          </div>

          <table class="erp-table">
            <thead>
              <tr>
                <th class="th-lead">Level</th>
                <th>Points</th>
                <th>Range</th>
                <th>Criteria</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="std in selectedMeasureStandards" :key="std.id">
                <td class="td-lead">
                  <span class="cell-primary">{{ std.level_label }}</span>
                </td>
                <td class="cell-nowrap tabular-nums">{{ std.level_points }} pts</td>
                <td class="cell-nowrap tabular-nums">
                  {{ formatStandardRange(std.min_value, std.max_value) }}
                </td>
                <td>{{ std.standard_text || '—' }}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <!-- 3. Rollup Sources (ScorecardMeasureRollupSource) when present -->
        <section
          v-if="selectedMeasureRollupSources.length > 0"
          class="detail-card flush-table-card"
        >
          <div class="table-card-header">
            <h3 class="section-title">Rollup Sources</h3>
            <span class="table-count-note tabular-nums">
              {{ selectedMeasureRollupSources.length }} contributing
            </span>
          </div>

          <table class="erp-table">
            <thead>
              <tr>
                <th class="th-lead">Source</th>
                <th>Bucket</th>
                <th>Share</th>
                <th>Value</th>
                <th>Contributed</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="src in selectedMeasureRollupSources" :key="src.id">
                <td class="td-lead">
                  <div class="cell-stack">
                    <span class="cell-primary">
                      {{ resolveMeasureNameById(src.source_scorecard_measure_id).name }}
                    </span>
                    <span class="cell-sub tabular-nums">
                      {{ resolveMeasureNameById(src.source_scorecard_measure_id).ownerSub }}
                    </span>
                  </div>
                </td>
                <td class="cell-nowrap">
                  {{ formatBucketLabel(src.bucket) }} ({{ formatDisplayDate(src.bucket_start) }})
                </td>
                <td class="cell-nowrap tabular-nums">{{ src.contribution_percent }}%</td>
                <td class="cell-nowrap tabular-nums">{{ src.source_value }}</td>
                <td class="cell-nowrap tabular-nums">{{ src.contributed_value }}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <!-- 4. Collapsed-by-Default Measure Rules -->
        <BaseCollapsible
          title="Measure Rules"
          :default-open="false"
          radius="md"
        >
          <div class="kv-grid-3">
            <div class="kv-item">
              <span class="kv-label">Dictionary KPI</span>
              <span class="kv-value tabular-nums">
                {{
                  selectedMeasureDictionary
                    ? `${selectedMeasureDictionary.code} · ${selectedMeasureDictionary.name}`
                    : 'Ad-Hoc Measure'
                }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Unit</span>
              <span class="kv-value">{{ getUnitLabel(selectedMeasure.unit) }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Polarity</span>
              <span class="kv-value">{{ getPolarityLabel(selectedMeasure.polarity) }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Frequency</span>
              <span class="kv-value">{{ getFrequencyLabel(selectedMeasure.frequency) }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Baseline</span>
              <span class="kv-value tabular-nums">
                {{ formatMeasureNumericValue(selectedMeasure, selectedMeasure.baseline_value) }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Target</span>
              <span class="kv-value kv-strong tabular-nums">
                {{ formatMeasureTargetSummary(selectedMeasure) }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Threshold / Stretch</span>
              <span class="kv-value tabular-nums">
                {{ formatMeasureNumericValue(selectedMeasure, selectedMeasure.threshold_value) }} /
                {{ formatMeasureNumericValue(selectedMeasure, selectedMeasure.stretch_value) }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Weight</span>
              <span class="kv-value kv-strong tabular-nums">{{ selectedMeasure.weight_percent }}%</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Rollup</span>
              <span class="kv-value">{{ getRollupRelationLabel(selectedMeasure.rollup_relation) }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Evidence</span>
              <div class="bool-cell">
                <FormCheckbox :model-value="selectedMeasure.requires_evidence" size="sm" disabled />
                <span>{{ selectedMeasure.requires_evidence ? 'Yes' : 'No' }}</span>
              </div>
            </div>
            <div class="kv-item">
              <span class="kv-label">Bonus</span>
              <div class="bool-cell">
                <FormCheckbox :model-value="selectedMeasure.is_bonus" size="sm" disabled />
                <span>{{ selectedMeasure.is_bonus ? 'Yes' : 'No' }}</span>
              </div>
            </div>
            <div v-if="selectedMeasure.description" class="kv-item kv-span-full">
              <span class="kv-label">Description</span>
              <span class="kv-value">{{ selectedMeasure.description }}</span>
            </div>
            <div v-if="selectedMeasure.remark" class="kv-item kv-span-full">
              <span class="kv-label">Remark</span>
              <span class="kv-value">{{ selectedMeasure.remark }}</span>
            </div>
          </div>
        </BaseCollapsible>
      </div>
    </BaseDrawer>

    <!-- CANONICAL SIDE-BY-SIDE VERSION COMPARISON MODAL (Figma 10716:32900) -->
    <QuickCreateModal
      v-if="revisedFromScorecard"
      v-model:show="showVersionCompareModal"
      title="Version Comparison"
      save-label="Close"
      :show-expand-button="false"
      width="lg"
      @save="showVersionCompareModal = false"
      @cancel="showVersionCompareModal = false"
    >
      <div class="comparison-stack">
        <BaseAlert
          type="subtle"
          status="info"
          title="Revision Summary"
          :description="
            scorecard.revision_reason
              ? stripHtml(scorecard.revision_reason)
              : 'Mid-period revision created to realign cascaded targets while preserving historical locked lineage.'
          "
        >
          <template #title-badge>
            <BaseBadge color="blue" size="sm">
              v{{ revisedFromScorecard.version }} → v{{ scorecard.version }}
            </BaseBadge>
          </template>
        </BaseAlert>

        <div class="comparison-grid">
          <!-- Left Card: Previous Version (#FFFFFF, #E5E5E5 border, #404040 values) -->
          <div class="compare-card compare-card--current">
            <div class="compare-card-head">
              <span class="compare-heading">Previous Version</span>
              <BaseBadge :color="getScorecardStateColor(revisedFromScorecard.scorecard_state)" size="sm">
                {{ getScorecardStateLabel(revisedFromScorecard.scorecard_state) }}
              </BaseBadge>
            </div>
            <div class="compare-rows">
              <div class="compare-row">
                <span class="compare-label">Scorecard Code</span>
                <span class="compare-val tabular-nums">{{ revisedFromScorecard.code }}</span>
              </div>
              <div class="compare-row">
                <span class="compare-label">Version</span>
                <span class="compare-val tabular-nums">v{{ revisedFromScorecard.version }}</span>
              </div>
              <div class="compare-row">
                <span class="compare-label">Objectives Count</span>
                <span class="compare-val tabular-nums">{{ previousVersionObjectivesCount }}</span>
              </div>
              <div class="compare-row">
                <span class="compare-label">Placed Measures</span>
                <span class="compare-val tabular-nums">{{ previousVersionMeasuresCount }}</span>
              </div>
              <div class="compare-row">
                <span class="compare-label">Total Weight</span>
                <span class="compare-val tabular-nums">
                  {{ getScorecardTotalWeight(revisedFromScorecard.id) }}%
                </span>
              </div>
            </div>
          </div>

          <!-- Right Card: Revised Version (#F1F7FE, #BDDBFA border, #0B529C values) -->
          <div class="compare-card compare-card--proposed">
            <div class="compare-card-head">
              <span class="compare-heading compare-heading--brand">Revised Target Version</span>
              <BaseBadge :color="getScorecardStateColor(scorecard.scorecard_state)" size="sm">
                {{ getScorecardStateLabel(scorecard.scorecard_state) }}
              </BaseBadge>
            </div>
            <div class="compare-rows">
              <div class="compare-row">
                <span class="compare-label">Scorecard Code</span>
                <span class="compare-val compare-val--brand tabular-nums">{{ scorecard.code }}</span>
              </div>
              <div class="compare-row">
                <span class="compare-label">Version</span>
                <span class="compare-val compare-val--brand tabular-nums">v{{ scorecard.version }}</span>
              </div>
              <div class="compare-row">
                <span class="compare-label">Objectives Count</span>
                <span class="compare-val compare-val--brand tabular-nums">{{ objectives.length }}</span>
              </div>
              <div class="compare-row">
                <span class="compare-label">Placed Measures</span>
                <span class="compare-val compare-val--brand tabular-nums">{{ measures.length }}</span>
              </div>
              <div class="compare-row">
                <span class="compare-label">Total Weight</span>
                <span class="compare-val compare-val--brand tabular-nums">{{ totalObjectiveWeight }}%</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </QuickCreateModal>

    <!-- CONTEXTUAL BOTTOM DRAWER: CREATE PERFORMANCE AGREEMENT FROM SCORECARD -->
    <BaseDrawer
      v-model:show="showAgreementDrawer"
      position="bottom"
      height="92vh"
      title="Create Agreement"
      :subtitle="`${scorecard.code} · ${scorecard.name}`"
      :show-full-form="true"
      @open-full-form="expandAgreementFullForm"
    >
      <div class="bottom-drawer-column">
        <div class="drawer-grid-2">
          <FormInput :model-value="scorecard.code" label="Scorecard" disabled />
          <FormInput
            :model-value="period ? `${period.name} (${period.code})` : '—'"
            label="Period"
            disabled
          />
          <FormSelect
            v-model="agreementDrawerForm.subject_employee_id"
            label="Subject"
            placeholder="Select Employee"
            :options="drawerEmployeeOptions"
            :error="agreementDrawerErrors.subject_employee_id"
            required
            :teleport="true"
          />
          <FormSelect
            v-model="agreementDrawerForm.supervisor_employee_id"
            label="Supervisor"
            placeholder="Select Supervisor"
            :options="drawerEmployeeOptions"
            :error="agreementDrawerErrors.supervisor_employee_id"
            required
            :teleport="true"
          />
          <FormSelect
            v-model="agreementDrawerForm.committee_id"
            label="Committee"
            placeholder="Select Committee"
            :options="drawerCommitteeOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormInput
            v-model="agreementDrawerForm.due_date"
            type="date"
            label="Due Date"
            :error="agreementDrawerErrors.due_date"
            required
          />
        </div>

        <BaseCollapsible
          title="Implementation"
          :default-open="false"
          radius="md"
        >
          <FormRichText
            v-model="agreementDrawerForm.implementation_approach"
            placeholder=""
            :max-length="5000"
          />
        </BaseCollapsible>

        <BaseCollapsible
          title="Support"
          :default-open="false"
          radius="md"
        >
          <FormRichText
            v-model="agreementDrawerForm.support_commitments"
            placeholder=""
            :max-length="5000"
          />
        </BaseCollapsible>
      </div>

      <template #footer>
        <AppButton variant="secondary-gray" size="md" @click="showAgreementDrawer = false">
          Cancel
        </AppButton>
        <AppButton variant="primary" size="md" @click="submitAgreementFromDrawer">
          Submit
        </AppButton>
      </template>
    </BaseDrawer>
  </div>

  <div v-else class="detail-page">
    <AppBreadcrumb
      :items="[{ label: 'Scorecards', to: '/pms/scorecards' }, { label: 'Not Found' }]"
      :noMargin="true"
    />
    <section class="detail-card">
      <BaseAlert
        type="subtle"
        status="error"
        title="Scorecard Not Found"
        description="The requested scorecard does not exist or was removed."
      />
    </section>
  </div>
</template>

<style scoped>
.detail-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  font-family: var(--qmt-font-family-sans);
}

.detail-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: transparent;
}

.top-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* Archetype 1 Split Grid (360px expanded, 68px collapsed Focus mode) */
.detail-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 324px;
  gap: 24px;
  align-items: start;
}

.detail-layout.rail-collapsed {
  grid-template-columns: minmax(0, 1fr) 68px;
}

.dossier-column {
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
}

.detail-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.flush-table-card {
  padding: 0;
  gap: 0;
  overflow: hidden;
}

.table-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 24px 12px;
  flex-wrap: wrap;
}

.table-count-note {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.hero-top {
  display: flex;
  align-items: center;
  gap: 14px;
}

.hero-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.hero-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.hero-title {
  margin: 0;
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  line-height: 28px;
  color: var(--alias-color-text-secondary, #404040);
}

.hero-meta-row {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
}

.inline-entity-link {
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-weight: 600;
  text-decoration: none;
}

.inline-entity-link:hover {
  text-decoration: underline;
}

.section-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  line-height: 24px;
  color: var(--alias-color-text-secondary, #404040);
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

.kv-span-full {
  grid-column: 1 / -1;
}

.kv-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
}

.kv-value {
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
}

.kv-strong {
  font-weight: 600;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table th {
  height: 36px;
  background: var(--alias-color-background-primary, #fafafa);
  color: var(--alias-color-text-secondary, #404040);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 18px;
  text-align: left;
  padding: 8px 16px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  white-space: nowrap;
}

.erp-table th.th-lead {
  padding-left: 24px;
}

.erp-table td {
  padding: 12px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  vertical-align: middle;
  text-align: left;
}

.erp-table td.td-lead {
  padding-left: 24px;
}

.erp-table tbody tr:last-child td {
  border-bottom: none;
}

.clickable-row {
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.clickable-row:hover {
  background: var(--alias-color-background-primary, #fafafa);
}

.cell-nowrap {
  white-space: nowrap;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

.cell-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-primary {
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
}

.cell-muted {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
}

.bool-cell {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.empty-table-cell {
  padding: 32px 24px !important;
  text-align: center !important;
  color: var(--alias-color-text-tertiary, #737373);
}

.drawer-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* Canonical Side-by-Side Comparison Cards (Figma 10716:32900) */
.comparison-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.comparison-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.compare-card {
  border-radius: 12px;
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.compare-card--current {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.compare-card--proposed {
  background: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  border: 1px solid var(--alias-color-border-brand-subtle, #bddbfa);
}

.bottom-drawer-column {
  max-width: 720px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.drawer-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.compare-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.compare-heading {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.compare-heading--brand {
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.compare-rows {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.compare-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.compare-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.compare-val {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.compare-val--brand {
  color: var(--alias-color-text-brand-primary, #0b529c);
}

/* Canonical Transparent-Canvas Activity Log (Figma 10679:31692) */
.activity-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-top: 4px;
  background: transparent;
}

.activity-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.activity-title {
  margin: 0;
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  line-height: 24px;
  color: var(--alias-color-text-secondary, #404040);
}

.activity-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.activity-empty {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.activity-timeline {
  display: flex;
  flex-direction: column;
}

.activity-row {
  display: flex;
  align-items: stretch;
  gap: 14px;
}

.activity-track {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 12px;
  flex-shrink: 0;
  padding-top: 10px;
}

.activity-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--alias-color-icon-tertiary, #737373);
  flex-shrink: 0;
}

.activity-dot--current {
  background: var(--alias-color-icon-secondary, #404040);
}

.activity-connector {
  width: 1px;
  flex: 1;
  min-height: 20px;
  margin-top: 8px;
  margin-bottom: 8px;
  background: var(--alias-color-border-subtle, #e5e5e5);
}

.activity-text {
  margin: 0;
  padding: 2px 0 18px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
}

.activity-row:last-child .activity-text {
  padding-bottom: 0;
}

@media (max-width: 1120px) {
  .detail-layout,
  .detail-layout.rail-collapsed {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 900px) {
  .kv-grid-3,
  .comparison-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 768px) {
  .hero-meta-row {
    gap: 8px 14px;
    flex-wrap: wrap;
  }

  .perspective-header,
  .objective-header,
  .measure-header {
    flex-wrap: wrap;
    gap: 8px;
  }
}
</style>
