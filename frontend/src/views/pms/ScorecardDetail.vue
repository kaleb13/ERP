<script setup lang="ts">
import { measuresStore } from './d1/measuresData';
import { computed, reactive, ref, watch, onMounted, nextTick } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Target,
  Layers,
  ListPlus,
  ListTodo,
  ClipboardList,
  BarChart3,
  FileText,
  Award,
  ListChecks,
  ChevronDown,
  ChevronRight,
  MoreVertical,
  Edit2,
  Send,
  CheckCircle2,
  Share2,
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
import UnderlineTabs from '../../components/common/navigation/UnderlineTabs.vue';
import FormToggle from '../../components/common/forms/FormToggle.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { useToast } from '../../composables/useToast';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { formatDisplayDate, formatDisplayDateRange } from '../../utils/dateFormat';
import { getEntityById, getPeriodFramework } from './performancePeriodData';
import {
  agreementBlocker,
  agreementCounterparty,
  agreementSubjectId,
  agreementSupervisorId,
  getLatestAgreementForScorecard,
  partiesProblem,
  saveAgreement,
  signedAgreementForScorecard
} from './performanceAgreementData';
import {
  employeeOption,
  scorecardsStore,
  scorecardObjectivesStore,
  scorecardObjectiveLinksStore,
  scorecardMeasuresStore,
  measureDimensionOptions,
  measureAggregationOptions,
  type ScorecardObjectiveRecord,
  scorecardMeasureTargetsStore,
  scorecardMeasureStandardsStore,
  scorecardMeasureRollupSourcesStore,
  scorecardMeasureAssignmentsStore,
  scorecardApprovalsStore,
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
  getPerspectiveRangeError,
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
  formatCurrencyAmount,
  formatMeasureTargetSummary,
  planAdequacyOptions,
  type ScorecardMeasureRecord,
  type ScorecardMeasureAssignmentRecord,
  type TargetBucket,
  retireReturnedVersion,
  isScorecardEditable,
  closeReplacedVersion
} from './scorecardData';
import { countActivities, hasActionPlan, plannableScorecards } from './actionPlanData';
import { levelProblems, shareMandatoryObjectives } from './scorecardLevelRules';
import {
  describeWeightGap,
  scorecardWeightGaps,
  scorecardWeightLabel,
  scorecardWeightRules
} from './scorecardWeights';
import { getSignoffHolder, getSignoffRules } from './measureActualData';
import ScorecardActionPlan from './ScorecardActionPlan.vue';
import ScorecardProgress from './ScorecardProgress.vue';
import ScorecardRealignModal from './ScorecardRealignModal.vue';
import MeasureShareModal from './MeasureShareModal.vue';
import {
  approveShare,
  canShareMeasures,
  goalsNotPassedDown,
  measuresNotFullyShared,
  rejectShare,
  sharePath
} from './measureShares';
import { buildObjectiveRows, orderMeasures } from './scorecardObjectiveTree';
import { strategicObjectivesStore } from './d1/strategyData';
import { ratingScalesStore } from './ratingScaleData';
import ActivityPopups from './ActivityPopups.vue';

const activityPopups = ref<InstanceType<typeof ActivityPopups> | null>(null);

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

const entityName = computed(() => getEntityById(scorecard.value?.entity_id ?? 0)?.name || '—');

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

/** Weights are entered as shares of the row above, not as points of the whole scorecard. */
const sharesParent = computed(() => weightRules.value.mode === 'share_of_parent');

const weightRules = computed(() => scorecardWeightRules(scorecardId.value));

const hasRealignment = computed(() =>
  scorecard.value ? hasScorecardRealignmentFlag(scorecard.value.id) : false
);

const realignmentNote = computed(() => {
  const flagged = objectives.value.find((o) => o.realignment_required);
  if (!flagged) return '';
  return (
    flagged.realignment_note ||
    `Objective ${flagged.code} (${flagged.name}) follows a goal above that has changed.`
  );
});

/** Unplanned and committee work counts only once its weight is approved. */
function approvalNote(obj: ScorecardObjectiveRecord): string {
  if (obj.origin !== 'unplanned_assignment' && obj.origin !== 'committee_work') return '';
  if (!obj.origin_approved_at) return 'Weight not yet approved';
  const approver = pmsEmployeesCatalog.find((e) => e.id === obj.origin_approved_by_employee_id);
  const by = approver ? ` by ${approver.name}` : '';
  return `Approved${by}, ${formatDisplayDate(obj.origin_approved_at)}`;
}

/** Only the fields this measure actually uses. */
const selectedMeasureExtras = computed(() => {
  const m = selectedMeasure.value;
  if (!m) return [];
  const label = (options: Array<{ value: string; label: string }>, value?: string | null) =>
    options.find((o) => o.value === value)?.label;
  const percent = (value?: number | null) => (value == null ? undefined : `${value}%`);
  const composite = scorecardMeasuresStore.value.find((x) => x.id === m.component_of_id);
  return (
    [
      ['Dimension', label(measureDimensionOptions, m.dimension)],
      ['Aggregation', label(measureAggregationOptions, m.aggregation)],
      ['Currency', m.currency_id],
      ['Rating Scale', ratingScalesStore.value.find((s) => s.id === m.rating_scale_id)?.name],
      ['Component Of', composite?.name],
      ['Upper Target', m.target_value_max],
      ['Tolerance', m.tolerance_value ?? percent(m.tolerance_percent)],
      ['Range', m.range_min != null && m.range_max != null ? `${m.range_min} to ${m.range_max}` : undefined],
      ['Score Cap', percent(m.score_cap_percent)],
      ['Score Floor', percent(m.score_floor_percent)],
      ['Data Source', m.data_source]
    ] as Array<[string, string | number | null | undefined]>
  ).filter(([, value]) => value !== null && value !== undefined && value !== '');
});

// ─── Objectives and measures, laid out as in the create form ─────────────────

const collapsedObjectives = ref<Set<number>>(new Set());

const objectiveRows = computed(() => buildObjectiveRows(objectives.value, collapsedObjectives.value));

function toggleObjective(id: number) {
  const next = new Set(collapsedObjectives.value);
  if (!next.delete(id)) next.add(id);
  collapsedObjectives.value = next;
}

const measureRows = computed(() =>
  orderMeasures(buildObjectiveRows(objectives.value, new Set()), measures.value)
);

const getOriginLabel = (origin: string) =>
  objectiveOriginOptions.find((o) => o.value === origin)?.label || origin;

function perspectiveNameOf(obj: ScorecardObjectiveRecord): string {
  const placed = perspectives.value.find((p) => p.id === obj.scorecard_perspective_id);
  return (placed && getPerspectiveRefById(placed.perspective_id)?.name) || '—';
}

function perspectiveRangeNote(perspectiveId: number): string {
  const ref = getPerspectiveRefById(perspectiveId);
  return ref?.min_weight_percent != null && ref?.max_weight_percent != null
    ? `${ref.min_weight_percent}% – ${ref.max_weight_percent}% allowed`
    : '';
}

const targetDateRows = computed(() =>
  measureRows.value.flatMap((measure) =>
    scorecardMeasureTargetsStore.value
      .filter((t) => t.scorecard_measure_id === measure.id)
      .map((target) => ({ measure, target }))
  )
);

const standardSections = computed(() =>
  measureRows.value
    .map((measure) => ({
      measure,
      standards: scorecardMeasureStandardsStore.value
        .filter((x) => x.scorecard_measure_id === measure.id)
        .sort((a, b) => a.order - b.order)
    }))
    .filter(({ measure, standards }) => measure.scoring_method === 'banded_level' || standards.length)
);

const weightIssue = computed(() =>
  scorecardWeightGaps(scorecardId.value).map(describeWeightGap).join(' ')
);

/** Named in full up to three, so the alert stays short. */
const listNames = (names: string[]) =>
  names.length > 3 ? `${names.slice(0, 3).join(', ')} and ${names.length - 3} more` : names.join(', ');

/** Checked once the plan is approved. It only warns: the scorecards below are often written later. */
const openGoals = computed(() => (scorecard.value && canTrack.value ? goalsNotPassedDown(scorecard.value) : []));
const looseShares = computed(() => (scorecard.value && canTrack.value ? measuresNotFullyShared(scorecard.value) : []));
const passDownNote = computed(() =>
  [
    openGoals.value.length ? `No scorecard below supports: ${listNames(openGoals.value.map((o) => o.name))}.` : '',
    looseShares.value.length
      ? `Units do not take the whole target of: ${listNames(looseShares.value.map((m) => `${m.name} (${m.total}% of 100%)`))}.`
      : ''
  ]
    .filter(Boolean)
    .join(' ')
);

// ─── Goals in other scorecards, and measures shared with others ──────────────

const parentGoals = (objectiveId: number) =>
  scorecardObjectiveLinksStore.value
    .filter((l) => l.scorecard_objective_id === objectiveId)
    .map((l) => ({ ...l, other: resolveObjectiveById(l.parent_scorecard_objective_id) }));

const helpingGoals = (objectiveId: number) =>
  scorecardObjectiveLinksStore.value
    .filter((l) => l.parent_scorecard_objective_id === objectiveId)
    .map((l) => ({ ...l, other: resolveObjectiveById(l.scorecard_objective_id) }));

const sharesOf = (measureId: number) =>
  scorecardMeasureAssignmentsStore.value
    .filter((a) => a.scorecard_measure_id === measureId)
    .map((a) => {
      const target = resolveAssignmentTarget(a);
      return { ...a, name: target.primary, note: target.secondary, remark: a.note };
    });

const sourcesOf = (measureId: number) =>
  scorecardMeasureAssignmentsStore.value
    .filter((a) => a.cascaded_scorecard_measure_id === measureId)
    .map((a) => {
      const source = resolveMeasureNameById(a.scorecard_measure_id);
      return { ...a, name: source.name, note: source.ownerSub, remark: a.note };
    });

const hasParentGoals = computed(() => objectives.value.some((o) => parentGoals(o.id).length > 0));
const canShare = computed(() => Boolean(scorecard.value && canShareMeasures(scorecard.value.scorecard_state)));

/** Every share on this scorecard, shown and decided on the Measures tab. */
const shareRows = computed(() =>
  measureRows.value.flatMap((measure) => sharesOf(measure.id).map((share) => ({ measure, share })))
);
/** A composite has no target of its own; its components are shared instead. */
const shareableMeasures = computed(() =>
  measureRows.value.filter((m) => !measures.value.some((x) => x.component_of_id === m.id))
);
const waitingShares = computed(
  () => shareRows.value.filter(({ share }) => share.assignment_state === 'proposed').length
);
const showsShares = computed(
  () => shareRows.value.length > 0 || (canShare.value && measures.value.length > 0)
);

/** The measure whose shares were just jumped to; its rows stay marked for a moment. */
const markedMeasureId = ref<number | null>(null);
let markTimer: ReturnType<typeof setTimeout> | undefined;

async function jumpToShares(measureId: number) {
  markedMeasureId.value = measureId;
  clearTimeout(markTimer);
  markTimer = setTimeout(() => (markedMeasureId.value = null), 2500);
  await nextTick();
  const row = document.querySelector<HTMLElement>(`[data-share-measure="${measureId}"]`);
  row?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  row?.focus({ preventScroll: true });
}

const showShareModal = ref(false);
const shareMeasureId = ref<number | null>(null);

function openShares(measureId: number | null) {
  const card = scorecard.value;
  if (card && isActiveRecord.value && isScorecardEditable(card.scorecard_state)) {
    router.push(sharePath(card, measureId));
    return;
  }
  shareMeasureId.value = measureId;
  showShareModal.value = true;
}

type MeasureShare = ReturnType<typeof sharesOf>[number];
const shareToReject = ref<MeasureShare | null>(null);
const rejectReason = ref('');
const rejectError = ref('');

function logShareDecision(share: MeasureShare, decision: string) {
  scorecard.value?.logs.unshift({
    id: Date.now(),
    category: 'cascade',
    actor: 'Approver',
    action: `${decision} ${share.name}'s share of ${resolveMeasureNameById(share.scorecard_measure_id).name}.`,
    changed_at: new Date().toISOString().slice(0, 10)
  });
}

function acceptShare(share: MeasureShare) {
  const measure = measures.value.find((m) => m.id === share.scorecard_measure_id);
  if (!measure) return;
  const problem = approveShare(share, measure);
  if (problem) {
    toast.error(problem);
    return;
  }
  logShareDecision(share, 'approved');
  toast.success('Share approved.');
}

function askRejectReason(share: MeasureShare) {
  rejectReason.value = '';
  rejectError.value = '';
  shareToReject.value = share;
}

function confirmRejectShare() {
  if (!shareToReject.value) return;
  if (!rejectReason.value.trim()) {
    rejectError.value = 'Reason is required';
    return;
  }
  rejectShare(shareToReject.value.id, rejectReason.value.trim());
  logShareDecision(shareToReject.value, 'rejected');
  shareToReject.value = null;
  toast.success('Share rejected.');
}

const firstAndMore = (names: string[]) =>
  names.length > 1 ? `${names[0]} +${names.length - 1}` : names[0] || '—';

const selectedObjective = ref<ScorecardObjectiveRecord | null>(null);
const showObjectiveDrawer = ref(false);

function openObjectiveDrawer(objective: ScorecardObjectiveRecord) {
  selectedObjective.value = objective;
  showObjectiveDrawer.value = true;
}

const selectedObjectiveFacts = computed(() => {
  const o = selectedObjective.value;
  if (!o) return [];
  const parent = objectives.value.find((x) => x.id === o.parent_id);
  return (
    [
      ['Perspective', perspectives.value.length ? perspectiveNameOf(o) : ''],
      ['Part Of', parent?.name],
      ['Weight', weightRules.value.on ? `${o.weight_percent}%${parent && sharesParent.value ? ' of its parent' : ''}` : 'Equal'],
      ['Mandatory', o.is_mandatory ? 'Yes' : 'No'],
      ['Origin', getOriginLabel(o.origin)],
      ['Weight Approval', approvalNote(o)],
      ['Assigned By', getEmployeeRefById(o.assigned_by_employee_id ?? null)?.name],
      ['Committee', pmsCommitteesCatalog.find((x) => x.id === o.committee_id)?.name],
      [
        'Strategic Objective',
        strategicObjectivesStore.value.find((x) => x.id === o.strategic_objective_id)?.name
      ],
      ['Rollup Method', formatRollupMethodLabel(o.rollup_method)]
    ] as Array<[string, string | undefined]>
  ).filter(([, value]) => value);
});

const objectiveLinkGroups = computed(() => {
  const o = selectedObjective.value;
  if (!o) return [];
  return [
    { title: 'Parent Goals', note: 'Goals in the Parent Scorecard that this objective helps', links: parentGoals(o.id) },
    { title: 'Supported By', note: 'Goals in other scorecards that help this one', links: helpingGoals(o.id) }
  ].filter((g) => g.links.length > 0);
});

const measureShareGroups = computed(() => {
  const m = selectedMeasure.value;
  if (!m) return [];
  return [
    { title: 'Shared With', note: 'Who has a part of this measure', shares: sharesOf(m.id) },
    {
      title: 'Received From',
      note: 'Where this measure was passed down from',
      shares: sourcesOf(m.id)
    }
  ].filter((g) => g.shares.length > 0);
});

// ─── Progress | Scorecard Details, as on the RFQ page ───────────────────────

/** Results are followed once the plan is approved; before that the page is only the plan and its approval. */
const trackedStates = ['approved', 'agreed', 'locked', 'in_progress', 'evaluated', 'closed'];
const canTrack = computed(() => trackedStates.includes(scorecard.value?.scorecard_state ?? ''));

type PageTab = 'progress' | 'details' | 'plan';
const pageTab = ref<PageTab>('details');
const activityCount = computed(() => (scorecard.value ? countActivities(scorecard.value.id) : 0));
/** Without a plan there is no tab; the first activity comes from the 3-dot menu and opens it. */
const hasPlan = computed(() => Boolean(scorecard.value && hasActionPlan(scorecard.value.id)));
const pageTabs = computed<TabItem<PageTab>[]>(() => [
  ...(hasPlan.value ? [{ id: 'plan' as const, label: 'Action Plan', icon: ListTodo, count: activityCount.value }] : []),
  ...(canTrack.value ? [{ id: 'progress' as const, label: 'Progress', icon: BarChart3 }] : []),
  { id: 'details', label: 'Scorecard Details', icon: FileText }
]);
/** Before approval the page is for checking the plan itself, so its details open; after that, the first tab. */
const defaultTab = (): PageTab => (canTrack.value ? pageTabs.value[0].id : 'details');
// A link can ask for a tab, such as an activity for its plan
watch(
  [scorecardId, () => route.query.tab],
  () => {
    pageTab.value = pageTabs.value.find((t) => t.id === route.query.tab)?.id ?? defaultTab();
  },
  { immediate: true }
);
watch([scorecardId, hasPlan], ([id, has], [oldId]) => {
  if (id !== oldId) return;
  if (has) pageTab.value = 'plan';
  else if (pageTab.value === 'plan') pageTab.value = defaultTab();
});

// ─── Tabs inside Scorecard Details ───────────────────────────────────────────────

// The create form's tabs, in the same order and with the same icons
type ScorecardDetailTab = 'details' | 'perspectives' | 'objectives' | 'measures' | 'standards';
const detailTab = ref<ScorecardDetailTab>('details');

const detailTabs = computed<TabItem[]>(() => {
  const list: TabItem[] = [{ id: 'details', label: 'Details', icon: Target }];
  if (perspectives.value.length) {
    list.push({ id: 'perspectives', label: 'Perspectives', icon: Layers, count: perspectives.value.length });
  }
  list.push(
    { id: 'objectives', label: 'Objectives', icon: ClipboardList, count: objectives.value.length },
    { id: 'measures', label: 'Measures', icon: Award, count: measures.value.length }
  );
  if (standardSections.value.length) {
    list.push({ id: 'standards', label: 'Standards', icon: ListChecks, count: standardSections.value.length });
  }
  return list;
});

watch(scorecardId, () => {
  detailTab.value = 'details';
  collapsedObjectives.value = new Set();
  showObjectiveDrawer.value = false;
  showMeasureDrawer.value = false;
  showVersionCompareModal.value = false;
  showRealignModal.value = false;
  showShareModal.value = false;
  shareToReject.value = null;
  clearDecision();
});

// Share Measure on a plan already in effect opens the popup here; a draft opens its form
onMounted(() => {
  if (route.query.action !== 'share' || !canShare.value) return;
  pageTab.value = 'details';
  detailTab.value = 'measures';
  router.replace({ path: route.path }).then(() => openShares(null));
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

// Before approval the target can change here. A plan in effect only changes through a new version.
const showRealignModal = ref(false);
const canRealignHere = computed(
  () =>
    isActiveRecord.value &&
    ['draft', 'submitted', 'reviewed'].includes(scorecard.value?.scorecard_state ?? '')
);
const realignmentAdvice = computed(() => {
  if (canRealignHere.value) return 'Check that your target still fits.';
  if (canReviseVersion.value) return 'This plan is in effect, so change it in a new version.';
  return '';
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
  if (plannableScorecards().includes(scorecard.value)) {
    items.push({
      key: 'create-activity',
      label: 'Create Activity',
      icon: ListPlus,
      onClick: () => activityPopups.value?.create({ scorecardId: scorecard.value?.id })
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
  if (weightRules.value.on && perspectives.value.length > 0) {
    const perspSum = Number(
      perspectives.value
        .reduce((sum, p) => sum + Number(p.weight_percent || 0), 0)
        .toFixed(2)
    );
    if (perspSum !== weightRules.value.total) {
      toast.warning(
        `Perspective weights currently total ${perspSum}%. Complete all 100% weights before submitting.`
      );
      return;
    }
    const outOfRange = level.value?.perspectives_locked
      ? undefined
      : perspectives.value
          .map((p) => getPerspectiveRangeError(p.perspective_id, p.weight_percent))
          .find(Boolean);
    if (outOfRange) {
      toast.warning(`${outOfRange}.`);
      return;
    }
  }
  const problems = [...levelProblems(scorecard.value), weightIssue.value].filter(Boolean);
  if (problems.length) {
    toast.warning(problems.join(' '));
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
const adequacy = ref('');
const adequacyNote = ref('');
const decisionErrors = reactive({
  resolution: '',
  adequacy: '',
  adequacyNote: '',
  remark: ''
});

/** The framework can ask for each plan to be checked against the job before it is approved. */
const checksAdequacy = computed(
  () => resolution.value === 'approve' && getPeriodFramework(period.value?.performance_framework_id).uses_capacity_check
);

const needsAdequacyNote = computed(
  () => checksAdequacy.value && ['sub_standard', 'over_capacity'].includes(adequacy.value)
);

const adequacyResults = planAdequacyOptions.filter((o) => o.value !== 'not_checked');

function clearDecision() {
  resolution.value = '';
  remark.value = '';
  adequacy.value = '';
  adequacyNote.value = '';
  Object.assign(decisionErrors, { resolution: '', remark: '', adequacy: '', adequacyNote: '' });
}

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
      sectionDescription: 'Weights, linked goals and job adequacy are checked.',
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

/** Approving a plan gives its mandatory objectives to the other scorecards at its level. */
function announceMandatoryObjectives(actor: string, stamp: string) {
  if (!scorecard.value) return;
  const { code } = scorecard.value;
  const { added, behind } = shareMandatoryObjectives(scorecard.value);
  added.forEach((card, i) =>
    card.logs.unshift({
      id: Date.now() + i + 1,
      category: 'cascade',
      actor,
      action: `added the mandatory objectives of ${code}.`,
      changed_at: stamp
    })
  );
  if (added.length) toast.info(`Mandatory objectives added to ${added.map((c) => c.code).join(', ')}.`);
  if (behind.length) {
    toast.warning(
      `${behind.map((c) => c.code).join(', ')} ${behind.length === 1 ? 'does' : 'do'} not have the mandatory objectives yet. A new version adds them.`
    );
  }
}

function submitDecision() {
  if (!scorecard.value) return;
  Object.assign(decisionErrors, { resolution: '', remark: '', adequacy: '', adequacyNote: '' });

  if (!resolution.value) {
    decisionErrors.resolution = 'Select a decision resolution.';
    return;
  }
  if (resolution.value === 'return' && !remark.value.trim()) {
    decisionErrors.remark = 'Provide a revision remark explaining what must be adjusted.';
    return;
  }
  if (checksAdequacy.value && !adequacy.value) {
    decisionErrors.adequacy = 'Select a result.';
    return;
  }
  if (needsAdequacyNote.value && !adequacyNote.value.trim()) {
    decisionErrors.adequacyNote = 'Explain this result.';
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
    if (checksAdequacy.value) {
      scorecard.value.plan_adequacy = adequacy.value as typeof scorecard.value.plan_adequacy;
      scorecard.value.adequacy_checked_at = stamp;
      scorecard.value.adequacy_checked_by_employee_id = scorecard.value.supervisor_employee_id;
      scorecard.value.adequacy_note = needsAdequacyNote.value ? adequacyNote.value.trim() : null;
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
      action: `approved scorecard ${scorecard.value.code}${
        checksAdequacy.value ? ` with plan adequacy ${getAdequacyLabel(scorecard.value.plan_adequacy)}` : ''
      }.`,
      changed_at: stamp
    });
    toast.success(`${scorecard.value.code} approved.`);
    announceMandatoryObjectives(actorName, stamp);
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

  clearDecision();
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
    measuresStore.value.find((d) => d.id === selectedMeasure.value?.measure_id) || null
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
    half_month: 'Half-Month',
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
  if (m.unit === 'currency') return formatCurrencyAmount(val, m.currency_id);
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

function stripHtml(raw: string | null): string {
  if (!raw) return '—';
  return raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() || '—';
}

// ─── Details Lookups ──────────────────────────────────────────────────────

const supervisorRef = computed(() =>
  scorecard.value ? getEmployeeRefById(scorecard.value.supervisor_employee_id) : null
);

const adequacyCheckerRef = computed(() =>
  scorecard.value ? getEmployeeRefById(scorecard.value.adequacy_checked_by_employee_id) : null
);

function whoAndWhen(person: { name: string } | null | undefined, date: string | null, none: string) {
  if (!person) return none;
  return date ? `${person.name} · ${formatDisplayDate(date)}` : person.name;
}

const reviewerRef = computed(() =>
  scorecard.value ? getEmployeeRefById(scorecard.value.reviewed_by_employee_id) : null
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
const isAgreementSigned = computed(() => Boolean(scorecard.value && signedAgreementForScorecard(scorecard.value.id)));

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
    .map(employeeOption);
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
  const supervisorId = agreementSupervisorId(scorecard.value);
  const due = period.value?.agreement_due_date ?? '';
  agreementDrawerForm.subject_employee_id = String(agreementSubjectId(scorecard.value) ?? '');
  agreementDrawerForm.supervisor_employee_id = supervisorId ? String(supervisorId) : '';
  agreementDrawerForm.committee_id = String(agreementCounterparty(scorecard.value).committeeId ?? '');
  // A date already gone would make the agreement late at once
  agreementDrawerForm.due_date = due >= todayIso() ? due : '';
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
  const subjectId = Number(agreementDrawerForm.subject_employee_id) || null;
  const supervisorId = Number(agreementDrawerForm.supervisor_employee_id) || null;
  if (!subjectId) agreementDrawerErrors.subject_employee_id = 'Select the employee.';
  const parties = partiesProblem(subjectId, supervisorId);
  if (parties) agreementDrawerErrors.supervisor_employee_id = parties;
  if (!agreementDrawerForm.due_date) agreementDrawerErrors.due_date = 'Select the due date.';
  else if (agreementDrawerForm.due_date < todayIso()) agreementDrawerErrors.due_date = 'The due date must be today or later.';
  if (Object.keys(agreementDrawerErrors).length > 0) return;

  const blocker = agreementBlocker(scorecard.value, scorecard.value.performance_period_id);
  if (blocker) {
    toast.warning(blocker);
    return;
  }
  const made = saveAgreement({
    scorecard_id: scorecard.value.id,
    performance_period_id: scorecard.value.performance_period_id,
    subject_employee_id: subjectId!,
    supervisor_employee_id: supervisorId!,
    committee_id: Number(agreementDrawerForm.committee_id) || null,
    due_date: agreementDrawerForm.due_date,
    performance_form_template_id: scorecard.value.performance_form_template_id,
    implementation_approach: agreementDrawerForm.implementation_approach,
    support_commitments: agreementDrawerForm.support_commitments
  });
  scorecard.value.logs.unshift({
    id: Date.now(),
    category: 'workflow',
    actor: made.logs[0].actor,
    action: `created agreement ${made.code} to sign.`,
    changed_at: todayIso()
  });

  showAgreementDrawer.value = false;
  toast.success(`${made.code} sent to the employee to sign.`);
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
    label: 'Links',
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
            <span v-if="period">{{ period.name }}</span>
          </div>
        </div>
        <BaseTabs v-if="pageTabs.length > 1" v-model="pageTab" :tabs="pageTabs" type="rounded" size="sm" class="hero-tabs" />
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
            <template #icon-right><ExternalLink :size="14" /></template>
          </AppButton>
        </template>
      </BaseAlert>

      <BaseAlert
        v-if="weightIssue"
        type="subtle"
        status="warning"
        title="Weights Incomplete"
        :description="weightIssue"
      />

      <BaseAlert
        v-if="passDownNote"
        type="subtle"
        status="warning"
        title="Not Fully Passed Down"
        :description="passDownNote"
      >
        <template v-if="looseShares.length > 0 && canShare" #button>
          <AppButton variant="secondary-gray" size="md" @click="openShares(null)">
            Share Measures
            <template #icon-right><ExternalLink :size="14" /></template>
          </AppButton>
        </template>
      </BaseAlert>

      <!-- Nested Alert 2: a goal above changed -->
      <BaseAlert
        v-if="hasRealignment"
        type="subtle"
        status="warning"
        title="Parent Target Changed"
        :description="`${realignmentNote} ${realignmentAdvice}`"
      >
        <template #title-badge>
          <BaseBadge color="warning" size="sm">Action Required</BaseBadge>
        </template>
        <template v-if="canRealignHere || canReviseVersion" #button>
          <AppButton
            variant="secondary-gray"
            size="md"
            @click="
              canRealignHere
                ? (showRealignModal = true)
                : router.push(`/pms/scorecards/create?reviseId=${scorecard.id}`)
            "
          >
            {{ canRealignHere ? 'Update Targets' : 'Create Version' }}
            <template #icon-right><ExternalLink :size="14" /></template>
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
            <template #icon-right><ExternalLink :size="14" /></template>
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
              : linkedAgreement.agreement_state === 'declined'
                ? `${linkedAgreement.code} was declined. Open it to read the reason and create a new offer.`
                : `Agreement ${linkedAgreement.code} still needs both signatures before this plan can be agreed.`
            : 'Create an agreement so both sides can sign it before the plan is locked.'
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

    </section>

    <ScorecardProgress v-if="canTrack && pageTab === 'progress'" :scorecard="scorecard" />
    <ScorecardActionPlan v-else-if="pageTab === 'plan'" :scorecard="scorecard" />

    <!-- ARCHETYPE 1 TWO-COLUMN SPLIT WORKFLOW GRID -->
    <div v-else class="detail-layout" :class="{ 'rail-collapsed': isRailCollapsed }">
      <!-- LEFT DOSSIER COLUMN -->
      <div class="dossier-column">
        <UnderlineTabs v-model="detailTab" :tabs="detailTabs" />

        <!-- DETAILS -->
        <template v-if="detailTab === 'details'">
          <section class="detail-card">
            <div class="kv-grid-3">
            <div class="kv-item">
              <span class="kv-label">Level</span>
              <span class="kv-value">{{ level.name }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">{{ subjectDisplay.subjectKindLabel }}</span>
              <span class="kv-value kv-strong">{{ subjectDisplay.subjectName }}</span>
            </div>
            <div v-if="entityName !== subjectDisplay.subjectName" class="kv-item">
              <span class="kv-label">Entity</span>
              <span class="kv-value">{{ entityName }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Period</span>
              <router-link v-if="period" :to="`/pms/periods/${period.id}`" class="inline-entity-link kv-value">
                {{ period.name }}
              </router-link>
              <span v-else class="kv-value">—</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Parent Scorecard</span>
              <router-link
                v-if="parentScorecard"
                :to="`/pms/scorecards/${parentScorecard.id}`"
                class="inline-entity-link kv-value"
              >
                {{ parentScorecard.name || parentScorecard.code }}
              </router-link>
              <span v-else class="kv-value">None</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Supervisor</span>
              <span class="kv-value">{{ supervisorRef ? supervisorRef.name : '—' }}</span>
            </div>
            <div v-if="linkedAgreement" class="kv-item">
              <span class="kv-label">Agreement</span>
              <router-link
                :to="`/pms/agreements/${linkedAgreement.id}`"
                class="inline-entity-link kv-value tabular-nums"
              >
                {{ linkedAgreement.code }}
              </router-link>
            </div>
            <div class="kv-item">
              <span class="kv-label">Evaluation Scheme</span>
              <span class="kv-value">{{ evaluationSchemeRef ? evaluationSchemeRef.name : 'Default' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Template</span>
              <span class="kv-value">{{ formTemplateRef ? formTemplateRef.name : 'Standard' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Framework</span>
              <span class="kv-value tabular-nums">
                {{ framework ? `${framework.name} (v${framework.version})` : '—' }}
              </span>
            </div>
            <div v-if="scorecard.revision_reason" class="kv-item kv-span-full">
              <span class="kv-label">Revision Reason</span>
              <span class="kv-value">{{ stripHtml(scorecard.revision_reason) }}</span>
            </div>
            <div class="kv-item kv-span-full">
              <span class="kv-label">Monitoring</span>
              <span class="kv-value">{{ stripHtml(scorecard.monitoring_modality) }}</span>
            </div>
            </div>
          </section>
          <section class="detail-card">
            <h2 class="section-title">Review</h2>
            <div class="kv-grid-3">
            <div class="kv-item">
              <span class="kv-label">Adequacy</span>
              <div>
                <BaseBadge :color="getAdequacyBadgeColor(scorecard.plan_adequacy)" size="sm">
                  {{ getAdequacyLabel(scorecard.plan_adequacy) }}
                </BaseBadge>
              </div>
            </div>
            <div class="kv-item">
              <span class="kv-label">Checked By</span>
              <span class="kv-value">{{ whoAndWhen(adequacyCheckerRef, scorecard.adequacy_checked_at, 'Not checked') }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Reviewed By</span>
              <span class="kv-value">{{ whoAndWhen(reviewerRef, scorecard.reviewed_at, 'Not reviewed') }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Agreement Needed</span>
              <span class="kv-value"><FormToggle :model-value="Boolean(level.requires_agreement)" size="sm" disabled :label="level.requires_agreement ? 'Yes' : 'No'" /></span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Locked On</span>
              <span class="kv-value">
                {{ scorecard.locked_at ? formatDisplayDate(scorecard.locked_at) : 'Not locked' }}
              </span>
            </div>
            <div v-if="stripHtml(scorecard.adequacy_note) !== '—'" class="kv-item kv-span-full">
              <span class="kv-label">Adequacy Note</span>
              <span class="kv-value">{{ stripHtml(scorecard.adequacy_note) }}</span>
            </div>
            </div>
          </section>
        </template>

        <!-- PERSPECTIVES -->
        <section v-else-if="detailTab === 'perspectives'" class="detail-card flush-table-card">
          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Perspective</th>
                  <th>Weight (%)</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="persp in perspectives" :key="persp.id">
                  <td class="td-lead">
                    <div class="cell-stack">
                      <span class="cell-primary">
                        {{ getPerspectiveRefById(persp.perspective_id)?.name || 'Perspective' }}
                      </span>
                      <span v-if="perspectiveRangeNote(persp.perspective_id)" class="cell-sub tabular-nums">
                        {{ perspectiveRangeNote(persp.perspective_id) }}
                      </span>
                    </div>
                  </td>
                  <td class="cell-nowrap tabular-nums">{{ weightRules.on ? `${persp.weight_percent}%` : 'Equal' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- OBJECTIVES: children indented under parents that open and close -->
        <section v-else-if="detailTab === 'objectives'" class="detail-card flush-table-card">
          <div class="table-scroll">
            <table class="erp-table objectives-table">
              <thead>
                <tr>
                  <th class="th-lead">Objective Name</th>
                  <th v-if="perspectives.length">Perspective</th>
                  <th>Weight (%)</th>
                  <th>Mandatory</th>
                  <th v-if="hasParentGoals">Parent Goal</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="!objectiveRows.length">
                  <td colspan="5" class="empty-table-cell">No objectives yet</td>
                </tr>
                <tr
                  v-for="{ objective, depth, childCount } in objectiveRows"
                  :key="objective.id"
                  class="clickable-row"
                  tabindex="0"
                  @click="openObjectiveDrawer(objective)"
                  @keydown.enter.self="openObjectiveDrawer(objective)"
                >
                  <td class="td-lead td-tree" :style="{ '--depth': depth }">
                    <div class="tree-lead">
                      <button
                        v-if="childCount"
                        type="button"
                        class="tree-toggle"
                        :aria-expanded="!collapsedObjectives.has(objective.id)"
                        :aria-label="`${collapsedObjectives.has(objective.id) ? 'Show' : 'Hide'} objectives under ${objective.name}`"
                        @click.stop="toggleObjective(objective.id)"
                      >
                        <ChevronRight v-if="collapsedObjectives.has(objective.id)" :size="14" />
                        <ChevronDown v-else :size="14" />
                      </button>
                      <span v-else class="tree-toggle-space" aria-hidden="true"></span>
                      <div class="cell-stack">
                        <span class="cell-primary">{{ objective.name }}</span>
                        <span class="cell-sub tabular-nums">
                          {{ objective.code }}<template v-if="objective.origin !== 'planned'">
                            · {{ getOriginLabel(objective.origin) }}</template>
                        </span>
                      </div>
                    </div>
                  </td>
                  <td v-if="perspectives.length">{{ perspectiveNameOf(objective) }}</td>
                  <td class="cell-nowrap tabular-nums">
                    <div class="cell-stack">
                      <span>{{ weightRules.on ? `${objective.weight_percent}%` : 'Equal' }}</span>
                      <span v-if="depth > 0 && weightRules.on && sharesParent" class="cell-sub">of its parent</span>
                    </div>
                  </td>
                  <td class="cell-nowrap">
                    <FormToggle :model-value="objective.is_mandatory" size="sm" disabled :label="objective.is_mandatory ? 'Yes' : 'No'" />
                  </td>
                  <td v-if="hasParentGoals">
                    {{ firstAndMore(parentGoals(objective.id).map((l) => l.other.name)) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- MEASURES, with their target dates below as in the create form -->
        <template v-else-if="detailTab === 'measures'">
          <section class="detail-card flush-table-card">
            <div class="table-scroll">
              <table class="erp-table measures-table">
                <thead>
                  <tr>
                    <th class="th-lead">Objective</th>
                    <th>Measure</th>
                    <th>Unit</th>
                    <th>Frequency</th>
                    <th>Method</th>
                    <th>Target</th>
                    <th>Weight (%)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-if="!measureRows.length">
                    <td colspan="7" class="empty-table-cell">No measures yet</td>
                  </tr>
                  <tr
                    v-for="m in measureRows"
                    :key="m.id"
                    class="clickable-row"
                    tabindex="0"
                    @click="openMeasureDrawer(m)"
                    @keydown.enter.self="openMeasureDrawer(m)"
                  >
                    <td class="td-lead">{{ resolveObjectiveById(m.scorecard_objective_id).name }}</td>
                    <td>
                      <div class="cell-stack">
                        <span class="cell-primary">{{ m.name }}</span>
                        <span v-if="m.component_of_id" class="cell-sub">
                          Part of {{ resolveMeasureNameById(m.component_of_id).name }}
                        </span>
                        <span v-else-if="m.is_bonus" class="cell-sub">Bonus</span>
                        <button
                          v-if="sharesOf(m.id).length"
                          type="button"
                          class="share-count tabular-nums"
                          :aria-label="`Go to the shares of ${m.name}`"
                          @click.stop="jumpToShares(m.id)"
                        >
                          {{ sharesOf(m.id).length }} {{ sharesOf(m.id).length === 1 ? 'share' : 'shares' }}
                        </button>
                      </div>
                    </td>
                    <td class="cell-nowrap">{{ getUnitLabel(m.unit) }}</td>
                    <td class="cell-nowrap">{{ getFrequencyLabel(m.frequency) }}</td>
                    <td class="cell-nowrap">{{ getScoringMethodLabel(m.scoring_method) }}</td>
                    <td class="tabular-nums">{{ formatMeasureTargetSummary(m) }}</td>
                    <td class="cell-nowrap tabular-nums">
                      <template v-if="m.component_of_id">—</template>
                      <template v-else-if="!weightRules.on">Equal</template>
                      <div v-else class="cell-stack">
                        <span>{{ m.weight_percent }}%</span>
                        <span v-if="sharesParent" class="cell-sub">of its objective</span>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <!-- Who takes a part of each measure, with the decision on the row -->
          <section v-if="showsShares" class="detail-card flush-table-card shares-card">
            <div class="table-card-header">
              <div class="cell-stack">
                <div class="shares-heading">
                  <h3 class="section-title">Shared With</h3>
                  <BaseBadge v-if="waitingShares" color="warning" size="sm">
                    {{ waitingShares }} to approve
                  </BaseBadge>
                </div>
                <span class="table-count-note">
                  Give a team or person their part of a measure, such as 700 of 1,000 licences.
                </span>
              </div>
              <AppButton v-if="canShare" variant="primary" size="md" @click="openShares(null)">
                <template #icon-left><Share2 :size="15" /></template>
                Share Measure
              </AppButton>
            </div>
            <div class="table-scroll">
              <table class="erp-table">
                <thead>
                  <tr>
                    <th class="th-lead">Measure</th>
                    <th>Shared With</th>
                    <th>Share</th>
                    <th>Target</th>
                    <th>Status</th>
                    <th v-if="canShare">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-if="!shareRows.length">
                    <td colspan="6" class="empty-table-cell">No measure is shared yet</td>
                  </tr>
                  <tr
                    v-for="{ measure, share } in shareRows"
                    :key="share.id"
                    :data-share-measure="measure.id"
                    :class="{ 'is-marked': markedMeasureId === measure.id }"
                    tabindex="-1"
                  >
                    <td class="td-lead"><span class="cell-primary">{{ measure.name }}</span></td>
                    <td>
                      <div class="cell-stack">
                        <span>{{ share.name }}</span>
                        <span class="cell-sub">{{ share.note }}</span>
                      </div>
                    </td>
                    <td class="cell-nowrap tabular-nums">
                      {{ share.contribution_percent !== null ? `${share.contribution_percent}%` : '—' }}
                    </td>
                    <td class="cell-nowrap tabular-nums">
                      {{ formatMeasureNumericValue(measure, share.target_value) }}
                    </td>
                    <td>
                      <BaseBadge :color="getAssignmentStateColor(share.assignment_state)" size="sm">
                        {{ formatAssignmentStateLabel(share.assignment_state) }}
                      </BaseBadge>
                      <span
                        v-if="share.assignment_state === 'rejected' && share.remark"
                        class="cell-sub share-remark"
                      >
                        {{ share.remark }}
                      </span>
                    </td>
                    <td v-if="canShare" class="cell-nowrap">
                      <div class="share-buttons">
                        <template v-if="share.assignment_state === 'proposed'">
                          <AppButton variant="secondary-gray" size="sm" @click="acceptShare(share)">Approve</AppButton>
                          <AppButton variant="secondary-gray" size="sm" @click="askRejectReason(share)">Reject</AppButton>
                        </template>
                        <AppButton v-else variant="secondary-gray" size="sm" @click="openShares(measure.id)">
                          Edit
                        </AppButton>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <BaseCollapsible v-if="targetDateRows.length" title="Targets" :default-open="false" radius="lg" flush>
            <div class="table-scroll">
              <table class="erp-table">
                <thead>
                  <tr>
                    <th class="th-lead">Measure</th>
                    <th>Interval</th>
                    <th>Dates</th>
                    <th>Target</th>
                    <th>Running Total</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="{ measure, target } in targetDateRows" :key="target.id">
                    <td class="td-lead"><span class="cell-primary">{{ measure.name }}</span></td>
                    <td class="cell-nowrap">{{ formatBucketLabel(target.bucket) }}</td>
                    <td class="cell-nowrap">{{ formatDisplayDateRange(target.bucket_start, target.bucket_end) }}</td>
                    <td class="cell-nowrap tabular-nums">{{ formatMeasureNumericValue(measure, target.target_value) }}</td>
                    <td class="cell-nowrap">
                      <FormToggle :model-value="target.is_cumulative" size="sm" disabled :label="target.is_cumulative ? 'Yes' : 'No'" />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </BaseCollapsible>
        </template>

        <!-- STANDARDS -->
        <template v-else>
          <BaseCollapsible
            v-for="({ measure, standards }, index) in standardSections"
            :key="measure.id"
            :title="measure.name"
            :default-open="index === 0"
            radius="lg"
            flush
          >
            <div class="table-scroll">
              <table class="erp-table">
                <thead>
                  <tr>
                    <th class="th-lead">Level</th>
                    <th>Min</th>
                    <th>Max</th>
                    <th>Criteria</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-if="!standards.length">
                    <td colspan="4" class="empty-table-cell">
                      No standards set, so the framework's Achievement Bands are used
                    </td>
                  </tr>
                  <tr v-for="standard in standards" :key="standard.id">
                    <td class="td-lead"><span class="cell-primary">{{ standard.level_label }}</span></td>
                    <td class="cell-nowrap tabular-nums">{{ standard.min_value ?? '—' }}</td>
                    <td class="cell-nowrap tabular-nums">{{ standard.max_value ?? '—' }}</td>
                    <td>{{ standard.standard_text || '—' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </BaseCollapsible>
        </template>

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
      >
        <template v-if="checksAdequacy" #resolution-extra>
          <FormSelect
            v-model="adequacy"
            label="Plan Adequacy"
            placeholder="Select Result"
            hint="Does this plan fit the job and the time available?"
            :options="adequacyResults"
            :error="decisionErrors.adequacy"
            required
          />
          <FormTextarea
            v-if="needsAdequacyNote"
            v-model="adequacyNote"
            label="Adequacy Note"
            :rows="3"
            :error="decisionErrors.adequacyNote"
            required
          />
        </template>
      </ApprovalWorkflowRail>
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
            <h3 class="section-title">Target Dates</h3>
            <span class="table-count-note tabular-nums">
              Target: {{ formatMeasureTargetSummary(selectedMeasure) }}
            </span>
          </div>

          <div class="table-scroll-x">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Interval</th>
                  <th>Dates</th>
                  <th>Target</th>
                  <th>Running Total</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="selectedMeasureTargets.length === 0">
                  <td colspan="4" class="empty-table-cell">
                    One target for the whole period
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
                    <FormToggle :model-value="Boolean(tgt.is_cumulative)" size="sm" disabled :label="tgt.is_cumulative ? 'Yes' : 'No'" />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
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

          <div class="table-scroll-x">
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
          </div>
        </section>

        <!-- 3. Rollup Sources (ScorecardMeasureRollupSource) when present -->
        <section
          v-if="selectedMeasureRollupSources.length > 0"
          class="detail-card flush-table-card"
        >
          <div class="table-card-header">
            <h3 class="section-title">Contributions</h3>
            <span class="table-count-note tabular-nums">
              Results from other scorecards counted here
            </span>
          </div>

          <div class="table-scroll-x">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Source</th>
                  <th>Interval</th>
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
          </div>
        </section>

        <section
          v-for="group in measureShareGroups"
          :key="group.title"
          class="detail-card flush-table-card"
        >
          <div class="table-card-header">
            <h3 class="section-title">{{ group.title }}</h3>
            <span class="table-count-note">{{ group.note }}</span>
          </div>
          <div class="table-scroll-x">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Name</th>
                  <th>Share</th>
                  <th>Target</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="share in group.shares" :key="share.id">
                  <td class="td-lead">
                    <div class="cell-stack">
                      <span class="cell-primary">{{ share.name }}</span>
                      <span class="cell-sub tabular-nums">{{ share.note }}</span>
                    </div>
                  </td>
                  <td class="cell-nowrap tabular-nums">
                    {{ share.contribution_percent !== null ? `${share.contribution_percent}%` : '—' }}
                  </td>
                  <td class="cell-nowrap tabular-nums">
                    {{ share.target_value !== null ? share.target_value.toLocaleString() : '—' }}
                  </td>
                  <td class="cell-nowrap">
                    <BaseBadge :color="getAssignmentStateColor(share.assignment_state)" size="sm">
                      {{ formatAssignmentStateLabel(share.assignment_state) }}
                    </BaseBadge>
                    <span v-if="share.assignment_state === 'rejected' && share.remark" class="cell-sub share-remark">
                      {{ share.remark }}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- 4. How the measure is scored -->
        <section class="detail-card">
          <h3 class="section-title">Scoring</h3>
          <div class="kv-grid-3">
            <div class="kv-item">
              <span class="kv-label">Shared Measure</span>
              <span class="kv-value tabular-nums">
                {{
                  selectedMeasureDictionary
                    ? `${selectedMeasureDictionary.code} · ${selectedMeasureDictionary.name}`
                    : 'Only on this scorecard'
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
              <span class="kv-label">Signed By</span>
              <span class="kv-value">{{ getSignoffRules(selectedMeasure).map(getSignoffHolder).join(', ') || 'Nobody' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Baseline</span>
              <span class="kv-value tabular-nums">
                {{ formatMeasureNumericValue(selectedMeasure, selectedMeasure.baseline_value) }}
              </span>
            </div>
            <div v-if="selectedMeasure.threshold_value !== null" class="kv-item">
              <span class="kv-label">Threshold</span>
              <span class="kv-value tabular-nums">
                {{ formatMeasureNumericValue(selectedMeasure, selectedMeasure.threshold_value) }}
              </span>
            </div>
            <div v-if="selectedMeasure.stretch_value !== null" class="kv-item">
              <span class="kv-label">Stretch</span>
              <span class="kv-value tabular-nums">
                {{ formatMeasureNumericValue(selectedMeasure, selectedMeasure.stretch_value) }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Weight</span>
              <span class="kv-value kv-strong tabular-nums">{{
                weightRules.on ? `${selectedMeasure.weight_percent}%${sharesParent ? ' of its objective' : ''}` : 'Equal'
              }}</span>
            </div>
            <div v-for="[name, value] in selectedMeasureExtras" :key="name" class="kv-item">
              <span class="kv-label">{{ name }}</span>
              <span class="kv-value">{{ value }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Rollup</span>
              <span class="kv-value">{{ getRollupRelationLabel(selectedMeasure.rollup_relation) }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Evidence</span>
              <FormToggle :model-value="Boolean(selectedMeasure.requires_evidence)" size="sm" disabled :label="selectedMeasure.requires_evidence ? 'Yes' : 'No'" />
            </div>
            <div class="kv-item">
              <span class="kv-label">Bonus</span>
              <FormToggle :model-value="Boolean(selectedMeasure.is_bonus)" size="sm" disabled :label="selectedMeasure.is_bonus ? 'Yes' : 'No'" />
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
        </section>
      </div>
    </BaseDrawer>

    <!-- OBJECTIVE PANEL: its settings, and the goals it connects to in other scorecards -->
    <BaseDrawer
      v-model:show="showObjectiveDrawer"
      position="right"
      width="700px"
      :title="selectedObjective ? selectedObjective.name : 'Objective'"
      :subtitle="selectedObjective ? selectedObjective.code : ''"
    >
      <div v-if="selectedObjective" class="drawer-stack">
        <section class="detail-card">
          <div class="kv-grid-3">
            <div v-for="[name, value] in selectedObjectiveFacts" :key="name" class="kv-item">
              <span class="kv-label">{{ name }}</span>
              <span class="kv-value">{{ value }}</span>
            </div>
            <div v-if="selectedObjective.statement" class="kv-item kv-span-full">
              <span class="kv-label">Statement</span>
              <span class="kv-value">{{ stripHtml(selectedObjective.statement) }}</span>
            </div>
          </div>
        </section>

        <section
          v-for="group in objectiveLinkGroups"
          :key="group.title"
          class="detail-card flush-table-card"
        >
          <div class="table-card-header">
            <h3 class="section-title">{{ group.title }}</h3>
            <span class="table-count-note">{{ group.note }}</span>
          </div>
          <div class="table-scroll-x">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Objective Name</th>
                  <th>Alignment</th>
                  <th>Share</th>
                  <th>Rollup Method</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="link in group.links" :key="link.id">
                  <td class="td-lead">
                    <div class="cell-stack">
                      <span class="cell-primary">{{ link.other.name }}</span>
                      <span class="cell-sub tabular-nums">
                        {{ link.other.code }} ·
                        <router-link :to="`/pms/scorecards/${link.other.scorecardId}`" class="inline-entity-link">
                          {{ link.other.scorecardCode }}
                        </router-link>
                      </span>
                    </div>
                  </td>
                  <td class="cell-nowrap">
                    <BaseBadge :color="getAlignmentBadgeColor(link.alignment)" size="sm">
                      {{ getAlignmentLabel(link.alignment) }}
                    </BaseBadge>
                  </td>
                  <td class="cell-nowrap tabular-nums">
                    {{ link.contribution_percent !== null ? `${link.contribution_percent}%` : 'Not set' }}
                  </td>
                  <td class="cell-nowrap">{{ formatRollupMethodLabel(link.rollup_method) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </BaseDrawer>

    <ScorecardRealignModal v-model:show="showRealignModal" :scorecard="scorecard" />

    <MeasureShareModal
      v-model:show="showShareModal"
      :scorecard="scorecard"
      :measures="shareableMeasures"
      :measure-id="shareMeasureId"
    />

    <QuickCreateModal
      :show="Boolean(shareToReject)"
      title="Reject Share"
      saveLabel="Reject"
      :showExpandButton="false"
      @update:show="!$event && (shareToReject = null)"
      @cancel="shareToReject = null"
      @save="confirmRejectShare"
    >
      <FormTextarea v-model="rejectReason" label="Reason" :rows="4" required :error="rejectError" />
    </QuickCreateModal>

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
              : 'This version updates the plan during the period. The earlier version is kept.'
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
                <span class="compare-label">Code</span>
                <span class="compare-val tabular-nums">{{ revisedFromScorecard.code }}</span>
              </div>
              <div class="compare-row">
                <span class="compare-label">Version</span>
                <span class="compare-val tabular-nums">v{{ revisedFromScorecard.version }}</span>
              </div>
              <div class="compare-row">
                <span class="compare-label">Objectives</span>
                <span class="compare-val tabular-nums">{{ previousVersionObjectivesCount }}</span>
              </div>
              <div class="compare-row">
                <span class="compare-label">Measures</span>
                <span class="compare-val tabular-nums">{{ previousVersionMeasuresCount }}</span>
              </div>
              <div class="compare-row">
                <span class="compare-label">Total Weight</span>
                <span class="compare-val tabular-nums">
                  {{ scorecardWeightLabel(revisedFromScorecard.id) }}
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
                <span class="compare-label">Code</span>
                <span class="compare-val compare-val--brand tabular-nums">{{ scorecard.code }}</span>
              </div>
              <div class="compare-row">
                <span class="compare-label">Version</span>
                <span class="compare-val compare-val--brand tabular-nums">v{{ scorecard.version }}</span>
              </div>
              <div class="compare-row">
                <span class="compare-label">Objectives</span>
                <span class="compare-val compare-val--brand tabular-nums">{{ objectives.length }}</span>
              </div>
              <div class="compare-row">
                <span class="compare-label">Measures</span>
                <span class="compare-val compare-val--brand tabular-nums">{{ measures.length }}</span>
              </div>
              <div class="compare-row">
                <span class="compare-label">Total Weight</span>
                <span class="compare-val compare-val--brand tabular-nums">{{ scorecard ? scorecardWeightLabel(scorecard.id) : '—' }}</span>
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
            label="Employee"
            :disabled="Boolean(scorecard.employee_id)"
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
            :hint="agreementDrawerForm.committee_id ? 'Select the chair, who signs for the committee.' : agreementCounterparty(scorecard).why"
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

        <BaseCollapsible title="Implementation Approach" :default-open="false" radius="md">
          <FormRichText v-model="agreementDrawerForm.implementation_approach" help-text="How the employee will reach the targets." placeholder="" :max-length="5000" />
        </BaseCollapsible>
        <BaseCollapsible title="Support Commitments" :default-open="false" radius="md">
          <FormRichText v-model="agreementDrawerForm.support_commitments" help-text="What the supervisor will provide, such as resources or training." placeholder="" :max-length="5000" />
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

    <ActivityPopups ref="activityPopups" />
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

.share-count {
  align-self: flex-start;
  padding: 0;
  border: none;
  background: transparent;
  font: inherit;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-brand-primary, #0b529c);
  cursor: pointer;
}

.share-count:hover,
.share-count:focus-visible {
  text-decoration: underline;
}

.shares-card tr:focus {
  outline: none;
}

.shares-card tr.is-marked > td {
  background: var(--alias-color-background-brand-subtle, #f1f7fe);
}

.shares-heading,
.share-buttons {
  display: flex;
  align-items: center;
  gap: 8px;
}

.share-remark {
  display: block;
  margin-top: 4px;
}

.table-count-note {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.hero-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
}

.hero-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.hero-tabs {
  flex-shrink: 0;
  margin-left: auto;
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

.table-scroll {
  overflow-x: auto;
}

/* Objective tree: each level steps in 22px, so a child's name starts to the right of its parent's. */
.erp-table td.td-tree {
  min-width: 320px;
  padding-left: calc(24px + var(--depth) * 22px);
}

.tree-lead {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tree-toggle-space {
  flex-shrink: 0;
  width: 14px;
}

.tree-toggle {
  display: inline-flex;
  flex-shrink: 0;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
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
