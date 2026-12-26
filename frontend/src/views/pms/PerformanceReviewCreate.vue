<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import {
  FileText,
  Users,
  UserCheck,
  ClipboardCheck
} from 'lucide-vue-next';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseTabs, { type TabItem } from '../../components/common/navigation/BaseTabs.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import { todayIso } from '../../utils/dateFormat';
import { pmsEntitiesCatalog, performancePeriodsStore } from './performancePeriodData';
import {
  scorecardsStore,
  scorecardMeasuresStore,
  pmsOrgUnitsCatalog,
  pmsTeamsCatalog,
  pmsCommitteesCatalog,
  pmsEmployeesCatalog,
  getPeriodRefById
} from './scorecardData';
import { scorecardActivitiesStore, scorecardActivityTargetsStore } from './actionPlanData';
import { progressReportsStore } from './progressReportData';
import {
  performanceReviewsStore,
  performanceReviewParticipantsStore,
  performanceReviewEmployeesStore,
  performanceReviewActionsStore,
  pmsReviewCadenceRulesCatalog,
  pmsStakeholderGroupsCatalog,
  pmsExternalPartiesCatalog,
  reviewLevelOptions,
  reviewCadenceOptions,
  reviewStyleOptions,
  reviewAttendanceOptions,
  gapDomainOptions,
  reviewActionStateOptions,
  getCadenceRuleById,
  getReviewParticipants,
  getReviewEmployees,
  getReviewActions,
  generatePerformanceReviewCode,
  type ReviewLevelType,
  type ReviewCadenceType,
  type ReviewStyleType,
  type ReviewAttendanceType,
  type GapDomainType,
  type ReviewActionStateType,
  type PerformanceReviewRecord
} from './performanceReviewData';
import { fieldProblems, focusProblemTarget, rowTargets, useProblemChecklist, type ChecklistProblem } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';

const router = useRouter();
const route = useRoute();
const { toast } = useToast();

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => editId.value !== null && Number.isFinite(editId.value));
const existingReview = computed(() =>
  isEditMode.value
    ? performanceReviewsStore.value.find((r) => r.id === editId.value) || null
    : null
);

// ─── SaveStateBadge Contract ─────────────────────────────────────────────────
const isSaved = ref(false);
const isHydrating = ref(false);

type FormTabId = 'details' | 'attendees' | 'employees' | 'actions';
const activeTab = ref<FormTabId>('details');

// ─── Form State (Clean Unfilled Defaults on Create) ──────────────────────────

const form = reactive({
  entity_id: '',
  performance_period_id: '',
  review_cadence_rule_id: '',
  review_level: '' as ReviewLevelType | '',
  cadence: '' as ReviewCadenceType | '',
  style: '' as ReviewStyleType | '',
  covers_from: '',
  covers_to: '',
  scheduled_at: '',
  chair_employee_id: '',
  scorecard_id: '',
  organization_unit_id: '',
  performance_team_id: '',
  committee_id: '',
  stakeholder_group_id: '',
  previous_review_id: '',
  summary: '',
  strengths: '',
  gaps: '',
  directions: ''
});

const fieldErrors = reactive<Record<string, string>>({});
function clearFieldError(key: string) {
  if (fieldErrors[key]) delete fieldErrors[key];
}

// ─── Dynamic SubTable Draft Interfaces & Factories ───────────────────────────

interface ParticipantDraftRow {
  id: number;
  participant_type: 'employee' | 'party';
  holder_id: string;
  attendance: ReviewAttendanceType | '';
  signed_at: string;
}

interface EmployeeReviewDraftRow {
  id: number;
  employee_id: string;
  scorecard_id: string;
  progress_report_id: string;
  planned_task_count: string;
  completed_task_count: string;
  period_score: string;
  planned_summary: string;
  accomplished_summary: string;
  strengths: string;
  gaps: string;
  team_comment: string;
  supervisor_comment: string;
}

interface ReviewActionDraftRow {
  id: number;
  description: string;
  gap_domain: GapDomainType | '';
  responsible_employee_id: string;
  scorecard_measure_id: string;
  employee_id: string;
  due_date: string;
  action_state: ReviewActionStateType | '';
  resources_needed: string;
  outcome: string;
}

function createDefaultParticipantRow(): ParticipantDraftRow {
  return {
    id: Date.now() + Math.floor(Math.random() * 10000),
    participant_type: 'employee',
    holder_id: '',
    attendance: 'present',
    signed_at: ''
  };
}

function createDefaultEmployeeRow(): EmployeeReviewDraftRow {
  return {
    id: Date.now() + Math.floor(Math.random() * 10000),
    employee_id: '',
    scorecard_id: '',
    progress_report_id: '',
    planned_task_count: '',
    completed_task_count: '',
    period_score: '',
    planned_summary: '',
    accomplished_summary: '',
    strengths: '',
    gaps: '',
    team_comment: '',
    supervisor_comment: ''
  };
}

function createDefaultActionRow(): ReviewActionDraftRow {
  return {
    id: Date.now() + Math.floor(Math.random() * 10000),
    description: '',
    gap_domain: '',
    responsible_employee_id: '',
    scorecard_measure_id: '',
    employee_id: '',
    due_date: '',
    action_state: 'open',
    resources_needed: '',
    outcome: ''
  };
}

const participantRows = ref<ParticipantDraftRow[]>([]);
const employeeRows = ref<EmployeeReviewDraftRow[]>([]);
const actionRows = ref<ReviewActionDraftRow[]>([]);

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isHydrating,
  captureState: () => ({
    form: { ...form },
    participantRows: participantRows.value,
    employeeRows: employeeRows.value,
    actionRows: actionRows.value
  }),
  restoreState: (snap) => {
    Object.assign(form, snap.form);
    participantRows.value = snap.participantRows;
    employeeRows.value = snap.employeeRows;
    actionRows.value = snap.actionRows;
  },
  onAfterUndo: () => {
    Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  }
});

// ─── Select Options (Strictly 2-Word `Select [Noun]` Placeholders) ────────────

const entityOptions = computed(() =>
  pmsEntitiesCatalog.map((e) => ({ value: String(e.id), label: e.name }))
);

const periodOptions = computed(() => {
  const entId = Number(form.entity_id);
  const list = entId
    ? performancePeriodsStore.value.filter((p) => p.state === 'active' && p.entity_id === entId)
    : performancePeriodsStore.value.filter((p) => p.state === 'active');
  return list.map((p) => ({ value: String(p.id), label: `${p.code} — ${p.name}` }));
});

const selectedPeriodFrameworkId = computed(() => {
  if (!form.performance_period_id) return null;
  return getPeriodRefById(Number(form.performance_period_id))?.performance_framework_id || null;
});

const cadenceRuleOptions = computed(() => {
  const fwId = selectedPeriodFrameworkId.value;
  const list = fwId
    ? pmsReviewCadenceRulesCatalog.filter((r) => r.performance_framework_id === fwId)
    : pmsReviewCadenceRulesCatalog;
  return list.map((r) => ({
    value: String(r.id),
    label: `${r.name} (${r.code})`
  }));
});

const selectedRuleRatesPerformance = computed(() => {
  if (!form.review_cadence_rule_id) return false;
  return Boolean(getCadenceRuleById(Number(form.review_cadence_rule_id))?.rates_performance);
});

const employeeOptions = computed(() => {
  const entId = Number(form.entity_id);
  const list = entId
    ? pmsEmployeesCatalog.filter((e) => e.entity_id === entId)
    : pmsEmployeesCatalog;
  return list.map((e) => ({ value: String(e.id), label: `${e.name} (${e.title})` }));
});

const externalPartyOptions = computed(() =>
  pmsExternalPartiesCatalog.map((p) => ({
    value: String(p.id),
    label: `${p.name} (${p.represents})`
  }))
);

const scorecardOptions = computed(() => {
  const entId = Number(form.entity_id);
  const list = entId
    ? scorecardsStore.value.filter((s) => s.state === 'active' && s.entity_id === entId)
    : scorecardsStore.value.filter((s) => s.state === 'active');
  return list.map((s) => ({ value: String(s.id), label: `${s.code} — ${s.name}` }));
});

const orgUnitOptions = computed(() => {
  const entId = Number(form.entity_id);
  const list = entId
    ? pmsOrgUnitsCatalog.filter((u) => u.entity_id === entId)
    : pmsOrgUnitsCatalog;
  return list.map((u) => ({ value: String(u.id), label: u.name }));
});

const teamOptions = computed(() => {
  const entId = Number(form.entity_id);
  const list = entId
    ? pmsTeamsCatalog.filter((t) => t.entity_id === entId)
    : pmsTeamsCatalog;
  return list.map((t) => ({ value: String(t.id), label: t.name }));
});

const committeeOptions = computed(() => {
  const entId = Number(form.entity_id);
  const list = entId
    ? pmsCommitteesCatalog.filter((c) => c.entity_id === entId)
    : pmsCommitteesCatalog;
  return list.map((c) => ({ value: String(c.id), label: c.name }));
});

const stakeholderGroupOptions = computed(() => {
  const entId = Number(form.entity_id);
  const list = entId
    ? pmsStakeholderGroupsCatalog.filter((g) => g.entity_id === entId)
    : pmsStakeholderGroupsCatalog;
  return list.map((g) => ({ value: String(g.id), label: g.name }));
});

const previousReviewOptions = computed(() => {
  const entId = Number(form.entity_id);
  const curId = existingReview.value?.id || -1;
  return performanceReviewsStore.value
    .filter((r) => r.state === 'active' && r.id !== curId && (!entId || r.entity_id === entId))
    .map((r) => ({ value: String(r.id), label: r.code }));
});

const progressReportOptions = computed(() => {
  const entId = Number(form.entity_id);
  return progressReportsStore.value
    .filter((r) => r.state === 'active' && (!entId || r.entity_id === entId))
    .map((r) => ({ value: String(r.id), label: r.code }));
});

const measureOptions = computed(() =>
  scorecardMeasuresStore.value.map((m) => ({ value: String(m.id), label: m.name }))
);

// ─── Reactive Cascade Handlers ───────────────────────────────────────────────

function onEntityChanged() {
  clearFieldError('entity_id');
  form.performance_period_id = '';
  form.review_cadence_rule_id = '';
  form.chair_employee_id = '';
  form.scorecard_id = '';
  form.organization_unit_id = '';
  form.performance_team_id = '';
  form.committee_id = '';
  form.stakeholder_group_id = '';
  form.previous_review_id = '';
}

function onPeriodChanged() {
  clearFieldError('performance_period_id');
  const p = getPeriodRefById(Number(form.performance_period_id));
  if (p) {
    form.entity_id = String(p.entity_id);
    clearFieldError('entity_id');
  }
}

function onRuleChanged() {
  if (!form.review_cadence_rule_id) return;
  const rule = getCadenceRuleById(Number(form.review_cadence_rule_id));
  if (!rule) return;
  form.review_level = rule.review_level;
  form.cadence = rule.cadence;
  clearFieldError('review_level');
  clearFieldError('cadence');
}

// Auto-fill employee review snapshot metrics when an employee is selected in Tab 3
watch(
  employeeRows,
  (rows) => {
    if (isHydrating.value) return;
    for (const row of rows) {
      if (!row.employee_id || row.scorecard_id) continue;
      const empId = Number(row.employee_id);
      const sc = scorecardsStore.value.find((s) => s.state === 'active' && s.employee_id === empId);
      if (sc) row.scorecard_id = String(sc.id);
      const rep = progressReportsStore.value.find(
        (r) =>
          r.state === 'active' &&
          r.submitted_by_employee_id === empId &&
          r.report_state === 'accepted'
      );
      if (rep && !row.progress_report_id) row.progress_report_id = String(rep.id);

      const empActivities = scorecardActivitiesStore.value.filter(
        (a) => a.state === 'active' && a.responsible_employee_id === empId
      );
      if (empActivities.length > 0 && !row.planned_task_count) {
        row.planned_task_count = String(empActivities.length);
        const completed = empActivities.filter((a) => {
          if (a.activity_state === 'done') return true;
          return scorecardActivityTargetsStore.value.some(
            (t) => t.scorecard_activity_id === a.id && (t.achievement_percent || 0) >= 100
          );
        }).length;
        row.completed_task_count = String(completed);
      }
    }
  },
  { deep: true }
);

// Clear holder_id if attendee type flips
watch(
  participantRows,
  (rows) => {
    if (isHydrating.value) return;
    for (const row of rows) {
      const validSet =
        row.participant_type === 'party'
          ? pmsExternalPartiesCatalog.some((p) => String(p.id) === row.holder_id)
          : pmsEmployeesCatalog.some((e) => String(e.id) === row.holder_id);
      if (row.holder_id && !validSet) row.holder_id = '';
    }
  },
  { deep: true }
);

// ─── DynamicSubTable Column Definitions ──────────────────────────────────────

const participantTypeOptions = [
  { value: 'employee', label: 'Employee' },
  { value: 'party', label: 'External' }
];

const participantColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'participant_type',
    label: 'Type',
    type: 'select',
    options: participantTypeOptions,
    placeholder: 'Select Type',
    minWidth: '140px'
  },
  {
    key: 'holder_id',
    label: 'Attendee',
    type: 'select',
    placeholder: 'Select Attendee',
    minWidth: '250px',
    rowOptions: (row) =>
      row.participant_type === 'party' ? externalPartyOptions.value : employeeOptions.value
  },
  {
    key: 'attendance',
    label: 'Attendance',
    type: 'select',
    options: reviewAttendanceOptions,
    placeholder: 'Select Status',
    minWidth: '150px'
  },
  {
    key: 'signed_at',
    label: 'Signed On',
    type: 'date',
    minWidth: '170px'
  }
]);

const employeeReviewColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'employee_id',
    label: 'Employee',
    type: 'select',
    options: employeeOptions.value,
    placeholder: 'Select Employee',
    unique: true,
    minWidth: '230px'
  },
  {
    key: 'planned_task_count',
    label: 'Planned',
    type: 'number',
    min: 0,
    minWidth: '110px'
  },
  {
    key: 'completed_task_count',
    label: 'Completed',
    type: 'number',
    min: 0,
    minWidth: '110px'
  },
  {
    key: 'period_score',
    label: 'Score',
    type: 'number',
    min: 0,
    max: 100,
    minWidth: '110px',
    disabled: () => !selectedRuleRatesPerformance.value,
    disabledTitle: () =>
      !selectedRuleRatesPerformance.value
        ? 'Period scores are enabled only when the selected cadence rule rates performance.'
        : undefined
  },
  {
    key: 'supervisor_comment',
    label: 'Comment',
    type: 'text',
    minWidth: '220px'
  }
]);

const actionColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'description',
    label: 'Action',
    type: 'text',
    minWidth: '250px'
  },
  {
    key: 'gap_domain',
    label: 'Domain',
    type: 'select',
    options: gapDomainOptions,
    placeholder: 'Select Domain',
    minWidth: '150px'
  },
  {
    key: 'responsible_employee_id',
    label: 'Owner',
    type: 'select',
    options: employeeOptions.value,
    placeholder: 'Select Employee',
    minWidth: '210px'
  },
  {
    key: 'due_date',
    label: 'Due Date',
    type: 'date',
    minWidth: '165px'
  },
  {
    key: 'action_state',
    label: 'Status',
    type: 'select',
    options: reviewActionStateOptions,
    placeholder: 'Select Status',
    minWidth: '150px'
  }
]);

// ─── Tab & Stat Counts ───────────────────────────────────────────────────────

const filledParticipants = computed(() =>
  participantRows.value.filter((r) => Boolean(r.holder_id))
);
const presentParticipantsCount = computed(
  () => filledParticipants.value.filter((r) => r.attendance === 'present').length
);

const filledEmployees = computed(() =>
  employeeRows.value.filter((r) => Boolean(r.employee_id))
);

const filledActions = computed(() =>
  actionRows.value.filter((r) => Boolean(r.description.trim()))
);

const formTabs = computed<TabItem[]>(() => [
  { id: 'details', label: 'Details', icon: FileText },
  { id: 'attendees', label: 'Attendees', icon: Users, count: filledParticipants.value.length },
  { id: 'employees', label: 'Employees', icon: UserCheck, count: filledEmployees.value.length },
  { id: 'actions', label: 'Actions', icon: ClipboardCheck, count: filledActions.value.length }
]);

// ─── Edit Hydration ──────────────────────────────────────────────────────────

watch(
  existingReview,
  (rec) => {
    isHydrating.value = true;
    if (rec) {
      form.entity_id = String(rec.entity_id);
      form.performance_period_id = String(rec.performance_period_id);
      form.review_cadence_rule_id = rec.review_cadence_rule_id
        ? String(rec.review_cadence_rule_id)
        : '';
      form.review_level = rec.review_level;
      form.cadence = rec.cadence;
      form.style = rec.style || '';
      form.covers_from = rec.covers_from;
      form.covers_to = rec.covers_to;
      form.scheduled_at = rec.scheduled_at;
      form.chair_employee_id = rec.chair_employee_id ? String(rec.chair_employee_id) : '';
      form.scorecard_id = rec.scorecard_id ? String(rec.scorecard_id) : '';
      form.organization_unit_id = rec.organization_unit_id ? String(rec.organization_unit_id) : '';
      form.performance_team_id = rec.performance_team_id ? String(rec.performance_team_id) : '';
      form.committee_id = rec.committee_id ? String(rec.committee_id) : '';
      form.stakeholder_group_id = rec.stakeholder_group_id ? String(rec.stakeholder_group_id) : '';
      form.previous_review_id = rec.previous_review_id ? String(rec.previous_review_id) : '';
      form.summary = rec.summary || '';
      form.strengths = rec.strengths || '';
      form.gaps = rec.gaps || '';
      form.directions = rec.directions || '';

      const pList = getReviewParticipants(rec.id);
      participantRows.value =
        pList.length > 0
          ? pList.map((p) => ({
              id: p.id,
              participant_type: p.party_id ? 'party' : 'employee',
              holder_id: String(p.party_id || p.employee_id || ''),
              attendance: p.attendance,
              signed_at: p.signed_at || ''
            }))
          : [];

      const eList = getReviewEmployees(rec.id);
      employeeRows.value =
        eList.length > 0
          ? eList.map((e) => ({
              id: e.id,
              employee_id: String(e.employee_id),
              scorecard_id: e.scorecard_id ? String(e.scorecard_id) : '',
              progress_report_id: e.progress_report_id ? String(e.progress_report_id) : '',
              planned_task_count:
                e.planned_task_count !== null ? String(e.planned_task_count) : '',
              completed_task_count:
                e.completed_task_count !== null ? String(e.completed_task_count) : '',
              period_score: e.period_score !== null ? String(e.period_score) : '',
              planned_summary: e.planned_summary || '',
              accomplished_summary: e.accomplished_summary || '',
              strengths: e.strengths || '',
              gaps: e.gaps || '',
              team_comment: e.team_comment || '',
              supervisor_comment: e.supervisor_comment || ''
            }))
          : [];

      const aList = getReviewActions(rec.id);
      actionRows.value =
        aList.length > 0
          ? aList.map((a) => ({
              id: a.id,
              description: a.description,
              gap_domain: a.gap_domain || '',
              responsible_employee_id: String(a.responsible_employee_id),
              scorecard_measure_id: a.scorecard_measure_id ? String(a.scorecard_measure_id) : '',
              employee_id: a.employee_id ? String(a.employee_id) : '',
              due_date: a.due_date,
              action_state: a.action_state,
              resources_needed: a.resources_needed || '',
              outcome: a.outcome || ''
            }))
          : [];

      isSaved.value = true;
      captureBaseline();
    } else {
      isSaved.value = false;
    }
    setTimeout(() => {
      isHydrating.value = false;
    }, 0);
  },
  { immediate: true }
);

watch(
  [form, participantRows, employeeRows, actionRows],
  () => {
    if (!isHydrating.value) {
      isSaved.value = false;
    }
  },
  { deep: true }
);

// ─── Save & Clear ────────────────────────────────────────────────────────────

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Performance Reviews', to: '/pms/reviews' },
  {
    label: existingReview.value ? `Edit ${existingReview.value.code}` : 'Create Review'
  }
]);

function stripRichHtml(raw: string): string {
  return (raw || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function clearForm() {
  clearProblems();
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  isHydrating.value = true;
  form.entity_id = '';
  form.performance_period_id = '';
  form.review_cadence_rule_id = '';
  form.review_level = '';
  form.cadence = '';
  form.style = '';
  form.covers_from = '';
  form.covers_to = '';
  form.scheduled_at = '';
  form.chair_employee_id = '';
  form.scorecard_id = '';
  form.organization_unit_id = '';
  form.performance_team_id = '';
  form.committee_id = '';
  form.stakeholder_group_id = '';
  form.previous_review_id = '';
  form.summary = '';
  form.strengths = '';
  form.gaps = '';
  form.directions = '';
  participantRows.value = [];
  employeeRows.value = [];
  actionRows.value = [];
  activeTab.value = 'details';
  isSaved.value = false;
  setTimeout(() => {
    isHydrating.value = false;
  }, 0);
  toast.info('Form cleared.');
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectErrors(): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.entity_id) errors.entity_id = 'Select an entity.';
  if (!form.performance_period_id) errors.performance_period_id = 'Select a period.';
  if (!form.review_level) errors.review_level = 'Select a review level.';
  if (!form.cadence) errors.cadence = 'Select a cadence.';
  if (!form.covers_from) errors.covers_from = 'Select From Date.';
  if (!form.covers_to) errors.covers_to = 'Select To Date.';
  if (form.covers_from && form.covers_to && form.covers_to < form.covers_from) {
    errors.covers_to = 'To Date must be on or after From Date.';
  }
  if (!form.scheduled_at) errors.scheduled_at = 'Select Meeting Date.';

  return errors;
}

/** Saving keeps only rows with an employee, so a row with other details needs one. */
function isEmployeeRowStarted(row: EmployeeReviewDraftRow): boolean {
  return Object.entries(row).some(([key, value]) => key !== 'id' && String(value ?? '').trim() !== '');
}

/** Saving keeps only rows with an action; the prefilled status does not count as a detail. */
function isActionRowStarted(row: ReviewActionDraftRow): boolean {
  return Object.entries(row).some(
    ([key, value]) =>
      key !== 'id' && key !== 'action_state' && String(value ?? '').trim() !== ''
  );
}

/** One problem per bad row: names every empty field, else the first rule the row breaks. */
function rowProblem(
  section: 'employees' | 'actions',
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
function collectProblems(): ChecklistProblem[] {
  const problems = fieldProblems(collectErrors(), () => {
    activeTab.value = 'details';
  });
  employeeRows.value.forEach((r, idx) => {
    if (!isEmployeeRowStarted(r)) return;
    problems.push(
      ...rowProblem('employees', r.id, idx, [[!r.employee_id, 'employee_id', 'Employee']])
    );
  });
  actionRows.value.forEach((r, idx) => {
    if (!isActionRowStarted(r)) return;
    problems.push(
      ...rowProblem('actions', r.id, idx, [
        [!r.description.trim(), 'description', 'Action'],
        [!r.responsible_employee_id, 'responsible_employee_id', 'Owner'],
        [!r.due_date, 'due_date', 'Due Date']
      ])
    );
  });
  return problems;
}

const {
  items: problemItems,
  isOpen: hasProblems,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(() => collectProblems());

/** An inline error goes away once its field is fixed, in step with the checklist. */
watch(
  form,
  () => {
    const left: Record<string, string> = collectErrors();
    Object.keys(fieldErrors).forEach((key) => {
      if (!left[key]) delete fieldErrors[key];
    });
  },
  { deep: true }
);

function validateForm(): boolean {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  Object.assign(fieldErrors, collectErrors());
  if (checkProblems()) return true;
  if (Object.keys(fieldErrors).length > 0) activeTab.value = 'details';
  else if (problemItems.value[0]?.id.startsWith('employees-')) activeTab.value = 'employees';
  else activeTab.value = 'actions';
  return false;
}

function handleSave() {
  if (!validateForm()) return;

  const stamp = todayIso();
  const entityId = Number(form.entity_id);
  const periodId = Number(form.performance_period_id);
  const chair = form.chair_employee_id
    ? pmsEmployeesCatalog.find((e) => e.id === Number(form.chair_employee_id))
    : null;

  let savedId: number;
  if (existingReview.value) {
    existingReview.value.entity_id = entityId;
    existingReview.value.performance_period_id = periodId;
    existingReview.value.review_cadence_rule_id = form.review_cadence_rule_id
      ? Number(form.review_cadence_rule_id)
      : null;
    existingReview.value.review_level = form.review_level as ReviewLevelType;
    existingReview.value.cadence = form.cadence as ReviewCadenceType;
    existingReview.value.style = (form.style || null) as ReviewStyleType | null;
    existingReview.value.covers_from = form.covers_from;
    existingReview.value.covers_to = form.covers_to;
    existingReview.value.scheduled_at = form.scheduled_at;
    existingReview.value.chair_employee_id = form.chair_employee_id
      ? Number(form.chair_employee_id)
      : null;
    existingReview.value.scorecard_id = form.scorecard_id ? Number(form.scorecard_id) : null;
    existingReview.value.organization_unit_id = form.organization_unit_id
      ? Number(form.organization_unit_id)
      : null;
    existingReview.value.performance_team_id = form.performance_team_id
      ? Number(form.performance_team_id)
      : null;
    existingReview.value.committee_id = form.committee_id ? Number(form.committee_id) : null;
    existingReview.value.stakeholder_group_id = form.stakeholder_group_id
      ? Number(form.stakeholder_group_id)
      : null;
    existingReview.value.previous_review_id = form.previous_review_id
      ? Number(form.previous_review_id)
      : null;
    existingReview.value.summary = stripRichHtml(form.summary) || null;
    existingReview.value.strengths = stripRichHtml(form.strengths) || null;
    existingReview.value.gaps = stripRichHtml(form.gaps) || null;
    existingReview.value.directions = stripRichHtml(form.directions) || null;
    existingReview.value.logs.unshift({
      id: Date.now(),
      actor: chair?.name || 'Coordinator',
      action: `updated details and follow-up actions for ${existingReview.value.code}.`,
      changed_at: stamp
    });
    savedId = existingReview.value.id;
  } else {
    savedId =
      performanceReviewsStore.value.reduce((max, r) => (r.id > max ? r.id : max), 341) + 1;
    const code = generatePerformanceReviewCode(periodId);
    const created: PerformanceReviewRecord = {
      id: savedId,
      code,
      entity_id: entityId,
      performance_period_id: periodId,
      review_cadence_rule_id: form.review_cadence_rule_id
        ? Number(form.review_cadence_rule_id)
        : null,
      review_level: form.review_level as ReviewLevelType,
      cadence: form.cadence as ReviewCadenceType,
      style: (form.style || null) as ReviewStyleType | null,
      review_state: 'scheduled',
      scorecard_id: form.scorecard_id ? Number(form.scorecard_id) : null,
      organization_unit_id: form.organization_unit_id
        ? Number(form.organization_unit_id)
        : null,
      performance_team_id: form.performance_team_id ? Number(form.performance_team_id) : null,
      committee_id: form.committee_id ? Number(form.committee_id) : null,
      stakeholder_group_id: form.stakeholder_group_id ? Number(form.stakeholder_group_id) : null,
      covers_from: form.covers_from,
      covers_to: form.covers_to,
      scheduled_at: form.scheduled_at,
      held_at: null,
      chair_employee_id: form.chair_employee_id ? Number(form.chair_employee_id) : null,
      previous_review_id: form.previous_review_id ? Number(form.previous_review_id) : null,
      summary: stripRichHtml(form.summary) || null,
      strengths: stripRichHtml(form.strengths) || null,
      gaps: stripRichHtml(form.gaps) || null,
      directions: stripRichHtml(form.directions) || null,
      approved_by_employee_id: null,
      approved_at: null,
      state: 'active',
      logs: [
        {
          id: Date.now(),
          actor: chair?.name || 'Coordinator',
          action: `scheduled performance review ${code}.`,
          changed_at: stamp
        }
      ]
    };
    performanceReviewsStore.value.unshift(created);
  }

  // Replace participants
  performanceReviewParticipantsStore.value = performanceReviewParticipantsStore.value.filter(
    (p) => p.performance_review_id !== savedId
  );
  filledParticipants.value.forEach((row, idx) => {
    performanceReviewParticipantsStore.value.push({
      id: Date.now() + idx + 1,
      entity_id: entityId,
      performance_review_id: savedId,
      employee_id: row.participant_type === 'employee' ? Number(row.holder_id) : null,
      party_id: row.participant_type === 'party' ? Number(row.holder_id) : null,
      attendance: (row.attendance || 'present') as ReviewAttendanceType,
      signed_at: row.signed_at || null,
      state: 'active'
    });
  });

  // Replace employee reviews
  performanceReviewEmployeesStore.value = performanceReviewEmployeesStore.value.filter(
    (e) => e.performance_review_id !== savedId
  );
  filledEmployees.value.forEach((row, idx) => {
    performanceReviewEmployeesStore.value.push({
      id: Date.now() + 100 + idx,
      entity_id: entityId,
      performance_review_id: savedId,
      employee_id: Number(row.employee_id),
      scorecard_id: row.scorecard_id ? Number(row.scorecard_id) : null,
      progress_report_id: row.progress_report_id ? Number(row.progress_report_id) : null,
      planned_task_count: row.planned_task_count ? Number(row.planned_task_count) : null,
      completed_task_count: row.completed_task_count ? Number(row.completed_task_count) : null,
      planned_summary: row.planned_summary.trim() || null,
      accomplished_summary: row.accomplished_summary.trim() || null,
      strengths: row.strengths.trim() || null,
      gaps: row.gaps.trim() || null,
      team_comment: row.team_comment.trim() || null,
      supervisor_comment: row.supervisor_comment.trim() || null,
      period_score:
        selectedRuleRatesPerformance.value && row.period_score !== ''
          ? Number(row.period_score)
          : null,
      state: 'active'
    });
  });

  // Replace actions
  performanceReviewActionsStore.value = performanceReviewActionsStore.value.filter(
    (a) => a.performance_review_id !== savedId
  );
  filledActions.value.forEach((row, idx) => {
    performanceReviewActionsStore.value.push({
      id: Date.now() + 200 + idx,
      entity_id: entityId,
      performance_review_id: savedId,
      scorecard_measure_id: row.scorecard_measure_id ? Number(row.scorecard_measure_id) : null,
      employee_id: row.employee_id ? Number(row.employee_id) : null,
      gap_domain: (row.gap_domain || null) as GapDomainType | null,
      description: row.description.trim(),
      responsible_employee_id: Number(row.responsible_employee_id),
      resources_needed: row.resources_needed.trim() || null,
      due_date: row.due_date,
      action_state: (row.action_state || 'open') as ReviewActionStateType,
      follow_up_review_id: null,
      closed_in_review_id: null,
      outcome: row.outcome.trim() || null,
      state: 'active'
    });
  });

  isSaved.value = true;
  toast.success(isEditMode.value ? 'Performance review updated.' : 'Performance review scheduled.');
  router.push('/pms/reviews');
}
</script>

<template>
  <div class="create-page">
    <!-- Transparent Canvas Top Bar -->
    <div class="create-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :is-saved="isSaved" :is-draft="false" />
        </template>
      </AppBreadcrumb>

      <div class="top-bar-actions">
        <FormClearUndoButton
          :is-undo="canUndo"
          size="md"
          @clear="clearForm"
          @undo="undoChanges"
        />

        <AppButton variant="primary" size="md" @click="handleSave">
          Save
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      action-label="Save"
      @select="goToProblem"
      @action="handleSave"
      @close="clearProblems"
    />

    <!-- Primary Rounded Pill Tabs -->
    <BaseTabs v-model="activeTab" :tabs="formTabs" type="rounded" />

    <!-- TAB 1: DETAILS -->
    <div v-if="activeTab === 'details'" class="tab-stack">
      <!-- Card 1: Core Cadence & Window (Zero Section Title/Description) -->
      <section class="form-card">
        <div class="form-grid-3">
          <FormEntitySelect
            v-model="form.entity_id"
            label="Entity"
            placeholder="Select Entity"
            :options="entityOptions"
            required
            :error="fieldErrors.entity_id"
            data-problem="entity_id"
            :teleport="true"
            @update:model-value="onEntityChanged"
          />

          <FormSelect
            v-model="form.performance_period_id"
            label="Period"
            placeholder="Select Period"
            :options="periodOptions"
            required
            :error="fieldErrors.performance_period_id"
            data-problem="performance_period_id"
            :teleport="true"
            @update:model-value="onPeriodChanged"
          />

          <FormSelect
            v-model="form.review_cadence_rule_id"
            label="Rule"
            placeholder="Select Rule"
            :options="cadenceRuleOptions"
            :clearable="true"
            :teleport="true"
            @update:model-value="onRuleChanged"
          />

          <FormSelect
            v-model="form.review_level"
            label="Level"
            placeholder="Select Level"
            :options="reviewLevelOptions"
            required
            :error="fieldErrors.review_level"
            data-problem="review_level"
            :teleport="true"
            @update:model-value="clearFieldError('review_level')"
          />

          <FormSelect
            v-model="form.cadence"
            label="Cadence"
            placeholder="Select Cadence"
            :options="reviewCadenceOptions"
            required
            :disabled="Boolean(form.review_cadence_rule_id)"
            :error="fieldErrors.cadence"
            data-problem="cadence"
            :teleport="true"
            @update:model-value="clearFieldError('cadence')"
          />

          <FormSelect
            v-model="form.style"
            label="Style"
            placeholder="Select Style"
            :options="reviewStyleOptions"
            :clearable="true"
            :teleport="true"
          />

          <FormInput
            v-model="form.covers_from"
            type="date"
            label="From Date"
            required
            :error="fieldErrors.covers_from"
            data-problem="covers_from"
            @update:model-value="clearFieldError('covers_from')"
          />

          <FormInput
            v-model="form.covers_to"
            type="date"
            label="To Date"
            required
            :error="fieldErrors.covers_to"
            data-problem="covers_to"
            @update:model-value="clearFieldError('covers_to')"
          />

          <FormInput
            v-model="form.scheduled_at"
            type="date"
            label="Meeting Date"
            required
            :error="fieldErrors.scheduled_at"
            data-problem="scheduled_at"
            @update:model-value="clearFieldError('scheduled_at')"
          />
        </div>
      </section>

      <!-- Card 2: Scope & Facilitation (Zero Section Title/Description) -->
      <section class="form-card">
        <div class="form-grid-3">
          <FormSelect
            v-model="form.chair_employee_id"
            label="Chair"
            placeholder="Select Employee"
            :options="employeeOptions"
            :clearable="true"
            :teleport="true"
          />

          <FormSelect
            v-model="form.scorecard_id"
            label="Scorecard"
            placeholder="Select Scorecard"
            :options="scorecardOptions"
            :clearable="true"
            :teleport="true"
          />

          <FormSelect
            v-model="form.organization_unit_id"
            label="Unit"
            placeholder="Select Unit"
            :options="orgUnitOptions"
            :clearable="true"
            :teleport="true"
          />

          <FormSelect
            v-model="form.performance_team_id"
            label="Team"
            placeholder="Select Team"
            :options="teamOptions"
            :clearable="true"
            :teleport="true"
          />

          <FormSelect
            v-model="form.committee_id"
            label="Committee"
            placeholder="Select Committee"
            :options="committeeOptions"
            :clearable="true"
            :teleport="true"
          />

          <FormSelect
            v-model="form.stakeholder_group_id"
            label="Group"
            placeholder="Select Group"
            :options="stakeholderGroupOptions"
            :clearable="true"
            :teleport="true"
          />

          <FormSelect
            v-model="form.previous_review_id"
            label="Follow-Up"
            placeholder="Select Review"
            :options="previousReviewOptions"
            :clearable="true"
            :teleport="true"
          />
        </div>
      </section>

      <!-- Optional Minutes Narratives (Collapsed by Default, Zero #header-right text) -->
      <BaseCollapsible title="Summary" :default-open="false" radius="lg">
        <FormRichText v-model="form.summary" placeholder="" :max-length="5000" />
      </BaseCollapsible>

      <BaseCollapsible title="Strengths" :default-open="false" radius="lg">
        <FormRichText v-model="form.strengths" placeholder="" :max-length="5000" />
      </BaseCollapsible>

      <BaseCollapsible title="Gaps" :default-open="false" radius="lg">
        <FormRichText v-model="form.gaps" placeholder="" :max-length="5000" />
      </BaseCollapsible>

      <BaseCollapsible title="Directions" :default-open="false" radius="lg">
        <FormRichText v-model="form.directions" placeholder="" :max-length="5000" />
      </BaseCollapsible>
    </div>

    <!-- TAB 2: ATTENDEES (PerformanceReviewParticipant) -->
    <section v-else-if="activeTab === 'attendees'" class="subtable-card">
      <div class="subtable-header-row">
        <div class="subtable-heading">
          <h3 class="subtable-title">Attendees</h3>
          <p class="subtable-subtitle">
            Record internal staff and external stakeholder participants alongside attendance and sign-off dates.
          </p>
        </div>
        <div class="subtable-stat-box">
          <span class="subtable-stat-label">Present</span>
          <span class="subtable-stat-value tabular-nums">
            {{ presentParticipantsCount }} / {{ filledParticipants.length }}
          </span>
        </div>
      </div>

      <DynamicSubTable
        v-model="participantRows"
        :columns="participantColumns"
        entityName="Attendee"
        entityNamePlural="Attendees"
        :newRowFactory="createDefaultParticipantRow"
      >
        <template #expand-modal="{ row }">
          <div class="modal-form-stack">
            <div class="modal-grid-2">
              <FormSelect
                v-model="row.participant_type"
                label="Type"
                placeholder="Select Type"
                :options="participantTypeOptions"
                :teleport="true"
              />
              <FormSelect
                v-model="row.holder_id"
                label="Attendee"
                placeholder="Select Attendee"
                :options="row.participant_type === 'party' ? externalPartyOptions : employeeOptions"
                :teleport="true"
              />
              <FormSelect
                v-model="row.attendance"
                label="Attendance"
                placeholder="Select Status"
                :options="reviewAttendanceOptions"
                :teleport="true"
              />
              <FormInput
                v-model="row.signed_at"
                type="date"
                label="Signed On"
              />
            </div>
          </div>
        </template>
      </DynamicSubTable>
    </section>

    <!-- TAB 3: EMPLOYEES (PerformanceReviewEmployee) -->
    <section v-else-if="activeTab === 'employees'" class="subtable-card" data-problem="employees">
      <div class="subtable-header-row">
        <div class="subtable-heading">
          <h3 class="subtable-title">Employee Reviews</h3>
          <p class="subtable-subtitle">
            Capture planned vs completed tasks, team feedback, and period scores when enabled by the cadence rule.
          </p>
        </div>
        <div class="subtable-stat-box">
          <span class="subtable-stat-label">Reviewed</span>
          <span class="subtable-stat-value tabular-nums">{{ filledEmployees.length }}</span>
        </div>
      </div>

      <DynamicSubTable
        v-model="employeeRows"
        :columns="employeeReviewColumns"
        entityName="Employee"
        entityNamePlural="Employees"
        :newRowFactory="createDefaultEmployeeRow"
      >
        <template #expand-modal="{ row, getRowOptions }">
          <div class="modal-form-stack">
            <div class="modal-grid-2">
              <FormSelect
                v-model="row.employee_id"
                label="Employee"
                placeholder="Select Employee"
                :options="getRowOptions('employee_id')"
                required
                :teleport="true"
              />
              <FormSelect
                v-model="row.scorecard_id"
                label="Scorecard"
                placeholder="Select Scorecard"
                :options="scorecardOptions"
                :clearable="true"
                :teleport="true"
              />
              <FormSelect
                v-model="row.progress_report_id"
                label="Report"
                placeholder="Select Report"
                :options="progressReportOptions"
                :clearable="true"
                :teleport="true"
              />
              <FormInput
                v-model="row.period_score"
                type="number"
                label="Score"
                :disabled="!selectedRuleRatesPerformance"
              />
              <FormInput
                v-model="row.planned_task_count"
                type="number"
                label="Planned"
              />
              <FormInput
                v-model="row.completed_task_count"
                type="number"
                label="Completed"
              />
            </div>

            <FormTextarea v-model="row.planned_summary" label="Planned" :rows="2" />
            <FormTextarea v-model="row.accomplished_summary" label="Accomplished" :rows="2" />
            <div class="modal-grid-2">
              <FormTextarea v-model="row.strengths" label="Strengths" :rows="2" />
              <FormTextarea v-model="row.gaps" label="Gaps" :rows="2" />
            </div>
            <div class="modal-grid-2">
              <FormTextarea v-model="row.team_comment" label="Team Comment" :rows="2" />
              <FormTextarea v-model="row.supervisor_comment" label="Supervisor Comment" :rows="2" />
            </div>
          </div>
        </template>
      </DynamicSubTable>
    </section>

    <!-- TAB 4: ACTIONS (PerformanceReviewAction) -->
    <section v-else class="subtable-card" data-problem="actions">
      <div class="subtable-header-row">
        <div class="subtable-heading">
          <h3 class="subtable-title">Review Actions</h3>
          <p class="subtable-subtitle">
            Assign corrective and improvement actions with domain tags, owners, and due dates.
          </p>
        </div>
        <div class="subtable-stat-box">
          <span class="subtable-stat-label">Actions</span>
          <span class="subtable-stat-value tabular-nums">{{ filledActions.length }}</span>
        </div>
      </div>

      <DynamicSubTable
        v-model="actionRows"
        :columns="actionColumns"
        entityName="Action"
        entityNamePlural="Actions"
        :newRowFactory="createDefaultActionRow"
      >
        <template #expand-modal="{ row }">
          <div class="modal-form-stack">
            <FormTextarea v-model="row.description" label="Action" :rows="2" required />
            <div class="modal-grid-2">
              <FormSelect
                v-model="row.gap_domain"
                label="Domain"
                placeholder="Select Domain"
                :options="gapDomainOptions"
                :clearable="true"
                :teleport="true"
              />
              <FormSelect
                v-model="row.responsible_employee_id"
                label="Owner"
                placeholder="Select Employee"
                :options="employeeOptions"
                required
                :teleport="true"
              />
              <FormSelect
                v-model="row.scorecard_measure_id"
                label="Measure"
                placeholder="Select Measure"
                :options="measureOptions"
                :clearable="true"
                :teleport="true"
              />
              <FormSelect
                v-model="row.employee_id"
                label="Employee"
                placeholder="Select Employee"
                :options="employeeOptions"
                :clearable="true"
                :teleport="true"
              />
              <FormInput
                v-model="row.due_date"
                type="date"
                label="Due Date"
                required
              />
              <FormSelect
                v-model="row.action_state"
                label="Status"
                placeholder="Select Status"
                :options="reviewActionStateOptions"
                :teleport="true"
              />
            </div>
            <FormTextarea v-model="row.resources_needed" label="Resources" :rows="2" />
            <FormTextarea v-model="row.outcome" label="Outcome" :rows="2" />
          </div>
        </template>
      </DynamicSubTable>
    </section>
  </div>
</template>

<style scoped>
.create-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  font-family: var(--qmt-font-family-sans);
}

.create-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tab-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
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

.subtable-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 24px;
  display: flex;
  flex-direction: column;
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
  line-height: 24px;
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.subtable-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
}

.subtable-stat-box {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  padding: 6px 12px;
}

.subtable-stat-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.subtable-stat-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.modal-form-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

@media (max-width: 1024px) {
  .form-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .form-grid-3,
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
