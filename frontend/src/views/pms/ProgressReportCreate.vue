<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import {
  FileText,
  Layers,
  MoreVertical,
  Save
} from 'lucide-vue-next';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs, { type TabItem } from '../../components/common/navigation/BaseTabs.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import BaseTooltip from '../../components/common/ui/BaseTooltip.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import { formatDisplayDateRange, todayIso } from '../../utils/dateFormat';
import { isRichTextEmpty, safeRichHtml } from '../../utils/richText';
import { pmsEntitiesCatalog } from './performancePeriodData';
import {
  employeeOption,
  scorecardsStore,
  scorecardMeasuresStore,
  pmsEmployeesCatalog,
  pmsCommitteesCatalog,
  resolveScorecardSubjectDisplay,
  getPeriodRefById,
  getUsableFormTemplates,
  type TargetBucket
} from './scorecardData';
import {
  getDataStateLabel,
  getDataStateColor,
  formatMeasureNumeric,
  resolveActualMeasureMeta
} from './measureActualData';
import {
  progressReportsStore,
  progressReportSourcesStore,
  reportBucketOptions,
  getFrameworkForReportScorecard,
  getSourceProblem,
  isDescendantScorecard,
  listReportWindows,
  submitReport,
  windowsOverlap,
  canChangeReport,
  getCompiledActualsForReport,
  getCompiledActivityTargetsForReport,
  getReportSources,
  resolveReportDisplayMeta,
  generateProgressReportCode,
  type ProgressReportRecord
} from './progressReportData';
import { bucketFitsPeriod } from './targetWindows';
import { fieldProblems, focusProblemTarget, rowTargets, useProblemChecklist, type ChecklistProblem } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';

const router = useRouter();
const route = useRoute();
const { toast } = useToast();

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => editId.value !== null && Number.isFinite(editId.value));
const existingReport = computed(() =>
  isEditMode.value
    ? progressReportsStore.value.find((r) => r.id === editId.value) || null
    : null
);

// ─── SaveStateBadge Contract ─────────────────────────────────────────────────
const isSaved = ref(false);
const isDraft = ref(false);
const isHydrating = ref(false);

type FormTabId = 'details' | 'sources';
const activeTab = ref<FormTabId>('details');

// ─── Form State (Zero Arbitrary Prefills on Create) ──────────────────────────

const form = reactive({
  entity_id: '',
  scorecard_id: '',
  scorecard_measure_id: '',
  /** Empty until chosen; own dates are saved without an interval. */
  bucket: '' as TargetBucket | 'own_dates' | '',
  period_from: '',
  period_to: '',
  submitted_by_employee_id: '',
  committee_id: '',
  performance_form_template_id: '',
  is_integrated: false,
  report_text: ''
});

const fieldErrors = reactive<Record<string, string>>({});
function clearFieldError(key: string) {
  if (fieldErrors[key]) delete fieldErrors[key];
}

interface SourceDraftRow {
  id: number;
  source_progress_report_id: string;
  note: string;
}

const sourceRows = ref<SourceDraftRow[]>([]);

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isDraft,
  isHydrating,
  captureState: () => ({
    form: { ...form },
    sourceRows: sourceRows.value
  }),
  restoreState: (snap) => {
    Object.assign(form, snap.form);
    sourceRows.value = snap.sourceRows;
  },
  onAfterUndo: () => {
    Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  }
});

const createSourceRow = (): SourceDraftRow => ({
  id: sourceRows.value.reduce((max, r) => Math.max(max, r.id), 0) + 1,
  source_progress_report_id: '',
  note: ''
});

// ─── Select Options (Strict 2-Word Placeholders + Clearable Optionals) ────────

const entityOptions = computed(() =>
  pmsEntitiesCatalog.map((e) => ({
    value: String(e.id),
    label: e.name
  }))
);

const scorecardOptions = computed(() => {
  const entId = Number(form.entity_id);
  const list = entId
    ? scorecardsStore.value.filter((s) => s.state === 'active' && s.entity_id === entId)
    : scorecardsStore.value.filter((s) => s.state === 'active');
  return list.map((s) => ({
    value: String(s.id),
    label: `${s.code} — ${s.name}`
  }));
});

const measureOptions = computed(() => {
  const scId = Number(form.scorecard_id);
  if (!scId) return [];
  const sc = scorecardsStore.value.find((s) => s.id === scId);
  if (!sc) return [];
  // Gather placed measures belonging to objectives of this scorecard
  const list = scorecardMeasuresStore.value.filter((m) => {
    const meta = resolveActualMeasureMeta({
      id: 0,
      code: '',
      entity_id: sc.entity_id,
      scorecard_id: sc.id,
      scorecard_measure_id: m.id,
      bucket: 'month',
      bucket_start: '',
      bucket_end: '',
      target_value: null,
      actual_value: null,
      achievement_percent: null,
      status_band_id: null,
      data_state: 'missing',
      assurance_state: 'pending',
      source_type: 'Manual',
      kpi_value_id: null,
      entered_by_employee_id: null,
      entered_at: null,
      progress_report_id: null,
      commentary: null,
      problems: null,
      solutions: null,
      locked_at: null,
      locked_by_employee_id: null,
      correction_reason: null,
      corrected_by_employee_id: null,
      correction_approved_by_employee_id: null,
      corrected_at: null,
      state: 'active',
      activity_log: []
    });
    return meta.objective?.scorecard_id === scId;
  });
  return list.map((m) => ({
    value: String(m.id),
    label: m.name
  }));
});

const employeeOptions = computed(() => {
  const entId = Number(form.entity_id);
  const list = entId
    ? pmsEmployeesCatalog.filter((e) => e.entity_id === entId)
    : pmsEmployeesCatalog;
  return list.map(employeeOption);
});

const committeeOptions = computed(() => {
  const entId = Number(form.entity_id);
  const list = entId
    ? pmsCommitteesCatalog.filter((c) => c.entity_id === entId)
    : pmsCommitteesCatalog;
  return list.map((c) => ({
    value: String(c.id),
    label: c.name
  }));
});

const templateOptions = computed(() =>
  getUsableFormTemplates(
    ['report', 'summary'],
    getFrameworkForReportScorecard(Number(form.scorecard_id))?.id,
    existingReport.value?.performance_form_template_id,
    scorecardsStore.value.find((s) => String(s.id) === form.scorecard_id)?.scorecard_level_id
  ).map((t) => ({ value: String(t.id), label: t.name }))
);

// ─── Interval & Dates ────────────────────────────────────────────────────────

const intervalOptions = computed(() => {
  const sc = scorecardsStore.value.find((s) => String(s.id) === form.scorecard_id);
  const period = sc ? getPeriodRefById(sc.performance_period_id) : null;
  return [
    ...reportBucketOptions.filter(
      (o) =>
        o.value === form.bucket ||
        !period ||
        bucketFitsPeriod(o.value, { start: period.period_start, end: period.period_end })
    ),
    { value: 'own_dates' as const, label: 'Own Dates' }
  ];
});

/** Reports of the same scorecard, measure and interval; each of them holds its own dates. */
const sameSeriesReports = computed(() =>
  progressReportsStore.value.filter(
    (r) =>
      r.state === 'active' &&
      r.id !== existingReport.value?.id &&
      String(r.scorecard_id) === form.scorecard_id &&
      String(r.scorecard_measure_id ?? '') === form.scorecard_measure_id &&
      r.bucket === form.bucket
  )
);

const windowOptions = computed(() => {
  if (!form.bucket || form.bucket === 'own_dates') return [];
  const options = listReportWindows(Number(form.scorecard_id), form.bucket)
    .filter((w) => !sameSeriesReports.value.some((r) => windowsOverlap(r.period_from, r.period_to, w.start, w.end)))
    .map((w) => ({ value: `${w.start}|${w.end}`, label: formatDisplayDateRange(w.start, w.end) }));
  // A saved report keeps the dates it already has
  const saved = existingReport.value;
  if (saved && saved.bucket === form.bucket && String(saved.scorecard_id) === form.scorecard_id) {
    const value = `${saved.period_from}|${saved.period_to}`;
    if (!options.some((o) => o.value === value)) {
      options.unshift({ value, label: formatDisplayDateRange(saved.period_from, saved.period_to) });
    }
  }
  return options;
});

const reportWindow = computed({
  get: () => (form.period_from && form.period_to ? `${form.period_from}|${form.period_to}` : ''),
  set: (value: string) => {
    const [start = '', end = ''] = (value || '').split('|');
    form.period_from = start;
    form.period_to = end;
  }
});

/** A day is picked on the calendar; a list of every day would be too long. */
const reportDay = computed({
  get: () => form.period_from,
  set: (value: string) => {
    form.period_from = value || '';
    form.period_to = value || '';
  }
});

/** Why the picked day cannot be reported; the other intervals only offer dates that can. */
const dayProblem = computed(() => {
  const day = form.period_from;
  if (form.bucket !== 'day' || !day || !form.scorecard_id) return '';
  if (windowOptions.value.some((o) => o.value === reportWindow.value)) return '';
  if (day > todayIso()) return 'This day has not come yet.';
  const twin = sameSeriesReports.value.find((r) => r.period_from === day);
  if (twin) return `${twin.code} already reports this day.`;
  return "This day is outside the scorecard's period.";
});

/** Why the dates cannot be chosen yet. */
const datesBlocked = computed(() => {
  if (!form.scorecard_id) return 'Select a scorecard first.';
  return form.bucket ? '' : 'Select an interval first.';
});

const windowHint = computed(() =>
  form.scorecard_id && form.bucket && windowOptions.value.length === 0
    ? 'Every date so far already has a report.'
    : undefined
);

/** Dates that no longer belong to the chosen scorecard, measure or interval are taken out. */
function keepOfferedWindow() {
  // A picked day stays, with its reason shown
  if (form.bucket === 'day') return;
  if (form.bucket !== 'own_dates' && !windowOptions.value.some((o) => o.value === reportWindow.value)) {
    reportWindow.value = '';
  }
}

// ─── Source Reports of an Integrated Report (ProgressReportSource) ───────────

const parentWindow = computed(() => ({
  scorecard_id: Number(form.scorecard_id),
  period_from: form.period_from,
  period_to: form.period_to
}));

/** Accepted reports of the scorecards below this one, for the same dates, plus the ones already listed. */
const eligibleSourceReports = computed(() => {
  const listed = new Set(sourceRows.value.map((r) => r.source_progress_report_id));
  return progressReportsStore.value.filter((r) => {
    if (r.id === existingReport.value?.id) return false;
    if (listed.has(String(r.id))) return true;
    return !getSourceProblem(r, parentWindow.value);
  });
});

/** Empty while no report is picked or nothing is wrong with it. */
const sourceProblem = (idStr: string) =>
  idStr ? getSourceProblem(getSourceRecord(idStr), parentWindow.value) : '';

function sourceName(idStr: string): string {
  const source = getSourceRecord(idStr);
  return source ? `${source.code} — ${resolveReportDisplayMeta(source).subjectName}` : '—';
}

const sourceReportOptions = computed(() =>
  eligibleSourceReports.value.map((r) => ({ value: String(r.id), label: sourceName(String(r.id)) }))
);

function getSourceRecord(sourceIdStr: string): ProgressReportRecord | null {
  const id = Number(sourceIdStr);
  if (!id) return null;
  return progressReportsStore.value.find((r) => r.id === id) || null;
}

const pickedSourceRows = computed(() => sourceRows.value.filter((r) => r.source_progress_report_id));

/** Why there is no report to integrate; shown on the checkbox and beside Add Row. */
const addSourceBlocked = computed(() => {
  if (!form.scorecard_id || !form.period_from || !form.period_to) return 'Select the scorecard and dates first.';
  if (sourceReportOptions.value.length > 0) return undefined;
  const hasBelow = scorecardsStore.value.some(
    (s) => s.state === 'active' && isDescendantScorecard(s.id, Number(form.scorecard_id))
  );
  return hasBelow ? 'The scorecards below have no accepted reports for these dates.' : 'This scorecard has no scorecards below it.';
});

/** A ticked box can always be unticked, even when its reports are gone after a date change. */
const cannotIntegrate = computed(() => !form.is_integrated && Boolean(addSourceBlocked.value));

const sourceColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'source_progress_report_id',
    label: 'Report',
    type: 'select',
    options: sourceReportOptions.value,
    placeholder: 'Select Report',
    unique: true,
    minWidth: '280px',
    warning: (row) => sourceProblem(row.source_progress_report_id) || undefined
  },
  { key: 'window_text', label: 'Dates', type: 'readonly', minWidth: '220px' },
  { key: 'note', label: 'Note', type: 'text', minWidth: '220px' }
]);

const formTabs = computed<TabItem[]>(() => [
  { id: 'details', label: 'Details', icon: FileText },
  ...(form.is_integrated
    ? [{ id: 'sources', label: 'Integrated Reports', icon: Layers, count: pickedSourceRows.value.length }]
    : [])
]);

// ─── Live Compiled Window Preview ────────────────────────────────────────────

const previewActuals = computed(() => {
  const scId = Number(form.scorecard_id);
  if (!scId || !form.period_from || !form.period_to) return [];
  return getCompiledActualsForReport({
    id: existingReport.value?.id || 0,
    scorecard_id: scId,
    scorecard_measure_id: form.scorecard_measure_id ? Number(form.scorecard_measure_id) : null,
    period_from: form.period_from,
    period_to: form.period_to
  });
});

const previewActivityTargets = computed(() => {
  const scId = Number(form.scorecard_id);
  if (!scId || !form.period_from || !form.period_to) return [];
  return getCompiledActivityTargetsForReport({
    id: existingReport.value?.id || 0,
    scorecard_id: scId,
    scorecard_measure_id: form.scorecard_measure_id ? Number(form.scorecard_measure_id) : null,
    period_from: form.period_from,
    period_to: form.period_to
  });
});

const previewCompiledCount = computed(
  () => previewActuals.value.length + previewActivityTargets.value.length
);

// ─── Hydration & Reactive Cascade ────────────────────────────────────────────

function onEntityChanged() {
  clearFieldError('entity_id');
  form.scorecard_id = '';
  form.scorecard_measure_id = '';
  form.submitted_by_employee_id = '';
  form.committee_id = '';
  form.performance_form_template_id = '';
  keepOfferedWindow();
}

function onScorecardChanged() {
  clearFieldError('scorecard_id');
  form.scorecard_measure_id = '';
  keepOfferedWindow();
  if (!templateOptions.value.some((t) => t.value === form.performance_form_template_id)) {
    form.performance_form_template_id = '';
  }
  const sc = scorecardsStore.value.find((s) => String(s.id) === form.scorecard_id);
  if (!sc) return;
  form.entity_id = String(sc.entity_id);
  clearFieldError('entity_id');
  if (!form.submitted_by_employee_id) {
    const ownerId = sc.employee_id || sc.supervisor_employee_id;
    if (ownerId) {
      form.submitted_by_employee_id = String(ownerId);
      clearFieldError('submitted_by_employee_id');
    }
  }
}

watch(
  existingReport,
  (rec) => {
    if (rec && !canChangeReport(rec)) {
      router.replace(`/pms/progress-reports/${rec.id}`);
      return;
    }
    isHydrating.value = true;
    if (rec) {
      form.entity_id = String(rec.entity_id);
      form.scorecard_id = String(rec.scorecard_id);
      form.scorecard_measure_id = rec.scorecard_measure_id ? String(rec.scorecard_measure_id) : '';
      form.bucket = rec.bucket || 'own_dates';
      form.period_from = rec.period_from;
      form.period_to = rec.period_to;
      form.submitted_by_employee_id = String(rec.submitted_by_employee_id);
      form.committee_id = rec.committee_id ? String(rec.committee_id) : '';
      form.performance_form_template_id = rec.performance_form_template_id
        ? String(rec.performance_form_template_id)
        : '';
      form.is_integrated = rec.is_integrated;
      form.report_text = rec.report_text || '';

      const existingSources = getReportSources(rec.id);
      sourceRows.value =
        existingSources.length > 0
          ? existingSources.map((s) => ({
              id: s.id,
              source_progress_report_id: String(s.source_progress_report_id),
              note: s.note || ''
            }))
          : [];

      isDraft.value = rec.report_state === 'draft';
      isSaved.value = true;
      captureBaseline();
    } else {
      const qScorecardId = route.query.scorecardId ? String(route.query.scorecardId) : '';
      if (qScorecardId) {
        const sc = scorecardsStore.value.find((s) => String(s.id) === qScorecardId);
        if (sc) {
          form.scorecard_id = String(sc.id);
          form.entity_id = String(sc.entity_id);
          const ownerId = sc.employee_id || sc.supervisor_employee_id;
          if (ownerId) form.submitted_by_employee_id = String(ownerId);
        }
      }
      sourceRows.value = [];
      isDraft.value = false;
      isSaved.value = false;
    }
    setTimeout(() => {
      isHydrating.value = false;
    }, 0);
  },
  { immediate: true }
);

watch(
  [form, sourceRows],
  () => {
    if (!isHydrating.value) {
      isSaved.value = false;
    }
  },
  { deep: true }
);

watch(
  () => form.is_integrated,
  (isOn) => {
    if (!isOn) activeTab.value = 'details';
  }
);

// ─── Actions ─────────────────────────────────────────────────────────────────

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Progress Reports', to: '/pms/progress-reports' },
  {
    label: existingReport.value ? `Edit ${existingReport.value.code}` : 'Create Report'
  }
]);

const moreMenuItems: DropdownMenuItem[] = [
  {
    key: 'save-draft',
    label: 'Save as Draft',
    icon: Save,
    onClick: () => handleSave(true)
  }
];

function clearForm() {
  clearProblems();
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  isHydrating.value = true;
  form.entity_id = '';
  form.scorecard_id = '';
  form.scorecard_measure_id = '';
  form.bucket = '';
  form.period_from = '';
  form.period_to = '';
  form.submitted_by_employee_id = '';
  form.committee_id = '';
  form.performance_form_template_id = '';
  form.is_integrated = false;
  form.report_text = '';
  sourceRows.value = [];
  activeTab.value = 'details';
  isDraft.value = false;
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
  if (!form.scorecard_id) errors.scorecard_id = 'Select a scorecard.';
  if (!form.bucket) {
    errors.bucket = 'Select an interval.';
  } else if (form.bucket === 'day') {
    if (!form.period_from) errors.window = 'Select the date.';
    else if (dayProblem.value) errors.window = dayProblem.value;
  } else if (form.bucket !== 'own_dates') {
    if (!reportWindow.value) errors.window = 'Select the dates.';
  } else {
    if (!form.period_from) errors.period_from = 'Select From Date.';
    if (!form.period_to) errors.period_to = 'Select To Date.';
    else if (form.period_to < form.period_from) errors.period_to = 'To Date must be on or after From Date.';
  }
  if (!form.submitted_by_employee_id) {
    errors.submitted_by_employee_id = 'Select sender.';
  }

  // One report per scorecard, measure, interval and start date
  const twin = sameSeriesReports.value.find((r) => r.period_from === form.period_from);
  if (twin && form.bucket !== 'day') errors.window = `${twin.code} already reports these dates.`;

  return errors;
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectProblems(asDraft: boolean): ChecklistProblem[] {
  const problems = fieldProblems(collectErrors(), () => {
    activeTab.value = 'details';
  });
  // SQL Check: Integrated reports require accepted descendant source reports to submit
  if (asDraft || !form.is_integrated) return problems;

  if (pickedSourceRows.value.length === 0) {
    problems.push({
      id: 'sources',
      text: 'Select at least one accepted report to integrate.',
      go: () => {
        activeTab.value = 'sources';
        focusProblemTarget('[data-problem="sources"]');
      }
    });
  }
  sourceRows.value.forEach((r, index) => {
    const broken = sourceProblem(r.source_progress_report_id);
    const isUnpicked = !r.source_progress_report_id && r.note.trim();
    if (!broken && !isUnpicked) return;
    const code = getSourceRecord(r.source_progress_report_id)?.code ?? 'Report';
    problems.push({
      id: `sources-${r.id}`,
      text: isUnpicked
        ? `Line ${index + 1}: fill in Report.`
        : `${code}: ${broken.charAt(0).toLowerCase()}${broken.slice(1)}.`,
      go: () => {
        activeTab.value = 'sources';
        focusProblemTarget(...rowTargets('sources', index, 'source_progress_report_id'));
      }
    });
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
    const left: Record<string, string> = collectErrors();
    Object.keys(fieldErrors).forEach((key) => {
      if (!left[key]) delete fieldErrors[key];
    });
  },
  { deep: true }
);

function validateForm(asDraft: boolean): boolean {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  Object.assign(fieldErrors, collectErrors());
  if (checkProblems(asDraft)) return true;
  activeTab.value = Object.keys(fieldErrors).length > 0 ? 'details' : 'sources';
  return false;
}

function handleSave(asDraft: boolean) {
  // An edit is stored without the checks that only matter when it is sent
  if (!validateForm(asDraft || isEditMode.value)) return;

  const scId = Number(form.scorecard_id);
  const stamp = todayIso();
  const sender = pmsEmployeesCatalog.find((e) => e.id === Number(form.submitted_by_employee_id));
  const cleanText = isRichTextEmpty(form.report_text) ? null : safeRichHtml(form.report_text);
  // Editing only stores; a report is sent from its page or the list
  const isSending = !asDraft && !existingReport.value;

  let savedId: number;
  if (existingReport.value) {
    existingReport.value.entity_id = Number(form.entity_id);
    existingReport.value.scorecard_id = scId;
    existingReport.value.scorecard_measure_id = form.scorecard_measure_id
      ? Number(form.scorecard_measure_id)
      : null;
    existingReport.value.bucket = (form.bucket === 'own_dates' ? null : form.bucket) as TargetBucket | null;
    existingReport.value.period_from = form.period_from;
    existingReport.value.period_to = form.period_to;
    existingReport.value.submitted_by_employee_id = Number(form.submitted_by_employee_id);
    existingReport.value.committee_id = form.committee_id ? Number(form.committee_id) : null;
    existingReport.value.performance_form_template_id = form.performance_form_template_id
      ? Number(form.performance_form_template_id)
      : null;
    existingReport.value.is_integrated = form.is_integrated;
    existingReport.value.report_text = cleanText;
    existingReport.value.logs.unshift({
      id: Date.now(),
      actor: sender?.name || 'User',
      action: `edited progress report ${existingReport.value.code}.`,
      changed_at: stamp
    });
    savedId = existingReport.value.id;
  } else {
    const newId =
      progressReportsStore.value.reduce((max, r) => (r.id > max ? r.id : max), 521) + 1;
    const code = generateProgressReportCode(scId);
    const created: ProgressReportRecord = {
      id: newId,
      code,
      entity_id: Number(form.entity_id),
      scorecard_id: scId,
      scorecard_measure_id: form.scorecard_measure_id ? Number(form.scorecard_measure_id) : null,
      bucket: (form.bucket === 'own_dates' ? null : form.bucket) as TargetBucket | null,
      period_from: form.period_from,
      period_to: form.period_to,
      report_text: cleanText,
      report_state: 'draft',
      submitted_by_employee_id: Number(form.submitted_by_employee_id),
      submitted_at: null,
      committee_id: form.committee_id ? Number(form.committee_id) : null,
      performance_form_template_id: form.performance_form_template_id
        ? Number(form.performance_form_template_id)
        : null,
      is_integrated: form.is_integrated,
      state: 'active',
      logs: [
        {
          id: Date.now(),
          actor: sender?.name || 'User',
          action: `created progress report ${code}.`,
          changed_at: stamp
        }
      ]
    };
    progressReportsStore.value.unshift(created);
    savedId = newId;
  }

  // Persist ProgressReportSource lines when is_integrated
  progressReportSourcesStore.value = progressReportSourcesStore.value.filter(
    (s) => s.progress_report_id !== savedId
  );
  if (form.is_integrated) {
    pickedSourceRows.value.forEach((row, idx) => {
      progressReportSourcesStore.value.push({
        id: Date.now() + idx + 1,
        entity_id: Number(form.entity_id),
        progress_report_id: savedId,
        source_progress_report_id: Number(row.source_progress_report_id),
        note: row.note.trim() || null,
        state: 'active'
      });
    });
  }

  if (isSending) submitReport(progressReportsStore.value.find((r) => r.id === savedId)!);

  isDraft.value = !isSending;
  isSaved.value = true;
  toast.success(
    isSending ? 'Progress report submitted.' : isEditMode.value ? 'Progress report saved.' : 'Progress report saved as draft.'
  );
  router.push('/pms/progress-reports');
}
</script>

<template>
  <div class="create-page">
    <!-- Transparent Canvas Top Bar -->
    <div class="create-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :is-saved="isSaved" :is-draft="isDraft" />
        </template>
      </AppBreadcrumb>

      <div class="top-bar-actions">
        <BaseDropdownMenu v-if="!isEditMode" :items="moreMenuItems" align="right">
          <template #trigger="{ toggle }">
            <AppButton
              variant="secondary-gray"
              size="md"
              :iconOnly="true"
              aria-label="More save actions"
              @click="toggle"
            >
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <FormClearUndoButton
          :is-undo="canUndo"
          size="md"
          @clear="clearForm"
          @undo="undoChanges"
        />

        <AppButton variant="primary" size="md" @click="handleSave(false)">
          {{ isEditMode ? 'Save' : 'Submit' }}
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      :action-label="isEditMode ? 'Save' : problemsAsDraft ? 'Save as Draft' : 'Submit'"
      @select="goToProblem"
      @action="handleSave(problemsAsDraft)"
      @close="clearProblems"
    />

    <BaseTabs v-model="activeTab" :tabs="formTabs" type="rounded" />

    <div v-if="activeTab === 'details'" class="tab-stack">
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
            v-model="form.scorecard_id"
            label="Scorecard"
            placeholder="Select Scorecard"
            :options="scorecardOptions"
            required
            :error="fieldErrors.scorecard_id"
            data-problem="scorecard_id"
            :teleport="true"
            @update:model-value="onScorecardChanged"
          />

          <FormSelect
            v-model="form.scorecard_measure_id"
            label="Measure"
            placeholder="Select Measure"
            :options="measureOptions"
            :clearable="true"
            :teleport="true"
            @update:model-value="keepOfferedWindow"
          />

          <FormSelect
            v-model="form.bucket"
            label="Interval"
            placeholder="Select Interval"
            :options="intervalOptions"
            required
            :error="fieldErrors.bucket"
            data-problem="bucket"
            :teleport="true"
            @update:model-value="reportWindow = ''"
          />

          <FormInput
            v-if="form.bucket === 'day'"
            v-model="reportDay"
            type="date"
            label="Date"
            required
            :error="fieldErrors.window || dayProblem"
            data-problem="window"
          />

          <BaseTooltip v-else-if="form.bucket !== 'own_dates'" block :text="datesBlocked" :disabled="!datesBlocked">
            <FormSelect
              v-model="reportWindow"
              label="Dates"
              placeholder="Select Dates"
              :options="windowOptions"
              required
              :disabled="Boolean(datesBlocked)"
              :hint="windowHint"
              :error="fieldErrors.window"
              data-problem="window"
              :teleport="true"
            />
          </BaseTooltip>

          <template v-else>
            <FormInput
              v-model="form.period_from"
              type="date"
              label="From Date"
              required
              :error="fieldErrors.period_from"
              data-problem="period_from"
            />
            <FormInput
              v-model="form.period_to"
              type="date"
              label="To Date"
              required
              :error="fieldErrors.period_to"
              data-problem="period_to"
            />
          </template>

          <FormSelect
            v-model="form.submitted_by_employee_id"
            label="Sender"
            placeholder="Select Employee"
            :options="employeeOptions"
            required
            :error="fieldErrors.submitted_by_employee_id"
            data-problem="submitted_by_employee_id"
            :teleport="true"
            @update:model-value="clearFieldError('submitted_by_employee_id')"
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
            v-model="form.performance_form_template_id"
            label="Template"
            placeholder="Select Template"
            :options="templateOptions"
            :clearable="true"
            :teleport="true"
          />
        </div>

        <BaseTooltip class="integrated-tip" :text="addSourceBlocked" :disabled="!cannotIntegrate" arrow-align="start">
          <FormCheckbox
            v-model="form.is_integrated"
            label="Integrated Report"
            description="Builds this report from accepted reports of the scorecards below it. Pick them in the Integrated Reports tab."
            :disabled="cannotIntegrate"
          />
        </BaseTooltip>
      </section>

      <!-- Optional Narrative: Zero #header-right text -->
      <BaseCollapsible title="Summary" :default-open="false" radius="lg">
        <FormRichText
          v-model="form.report_text"
          placeholder=""
          :max-length="5000"
        />
      </BaseCollapsible>

      <!-- Optional Live Window Compilation Preview (Count shown only when > 0) -->
      <BaseCollapsible
        v-if="form.scorecard_id && form.period_from && form.period_to"
        title="Results"
        :default-open="false"
        radius="lg"
        flush
      >
        <template v-if="previewCompiledCount > 0" #header-right>
          <span class="collapsible-count tabular-nums">{{ previewCompiledCount }} matched</span>
        </template>
        <div class="table-scroll-x">
          <table class="erp-table">
            <thead>
              <tr>
                <th class="th-lead">Item</th>
                <th>Type</th>
                <th>Dates</th>
                <th>Result</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="act in previewActuals" :key="`act-${act.id}`">
                <td class="td-lead">
                  <div class="lead-text-stack">
                    <span class="cell-primary">{{ resolveActualMeasureMeta(act).measureName }}</span>
                    <span class="cell-subtext tabular-nums">{{ act.code }}</span>
                  </div>
                </td>
                <td>Measure Result</td>
                <td class="tabular-nums">{{ formatDisplayDateRange(act.bucket_start, act.bucket_end) }}</td>
                <td class="tabular-nums">{{ formatMeasureNumeric(act.actual_value, resolveActualMeasureMeta(act).unit, resolveActualMeasureMeta(act).currency) }}</td>
                <td>
                  <BaseBadge :color="getDataStateColor(act.data_state)" size="sm">
                    {{ getDataStateLabel(act.data_state) }}
                  </BaseBadge>
                </td>
              </tr>
              <tr v-for="row in previewActivityTargets" :key="`tgt-${row.target.id}`">
                <td class="td-lead">
                  <div class="lead-text-stack">
                    <span class="cell-primary">{{ row.activity.name }}</span>
                    <span class="cell-subtext">{{ resolveScorecardSubjectDisplay(scorecardsStore.find((s) => s.id === row.activity.scorecard_id)!).subjectName }}</span>
                  </div>
                </td>
                <td>Activity Result</td>
                <td class="tabular-nums">{{ formatDisplayDateRange(row.target.bucket_start, row.target.bucket_end) }}</td>
                <td class="tabular-nums">
                  {{ row.target.actual_value ?? '—' }} / {{ row.target.target_value ?? '—' }}
                </td>
                <td>
                  <BaseBadge :color="row.target.locked_at ? 'success' : 'blue'" size="sm">
                    {{ row.target.locked_at ? 'Locked' : 'Reported' }}
                  </BaseBadge>
                </td>
              </tr>
              <tr v-if="previewCompiledCount === 0">
                <td colspan="5" class="empty-table-cell">
                  No results for these dates yet.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </BaseCollapsible>
    </div>

    <section v-else class="subtable-card" data-problem="sources">
      <div>
        <h3 class="subtable-title">Integrated Reports</h3>
        <p class="subtable-subtitle">Accepted reports of the scorecards below this one, for the same dates.</p>
      </div>

      <DynamicSubTable
        v-model="sourceRows"
        :columns="sourceColumns"
        entityName="Report"
        entityNamePlural="Reports"
        :newRowFactory="createSourceRow"
        :add-row-disabled-text="addSourceBlocked"
      >
        <template #cell-window_text="{ row }">
          <span class="tabular-nums">
            {{
              getSourceRecord(row.source_progress_report_id)
                ? formatDisplayDateRange(
                    getSourceRecord(row.source_progress_report_id)!.period_from,
                    getSourceRecord(row.source_progress_report_id)!.period_to
                  )
                : '—'
            }}
          </span>
        </template>

        <template #expand-modal="{ row, getRowOptions }">
          <div class="modal-form-stack">
            <FormSelect
              v-model="row.source_progress_report_id"
              label="Report"
              placeholder="Select Report"
              :options="getRowOptions('source_progress_report_id')"
              required
              :teleport="true"
            />
            <FormTextarea v-model="row.note" label="Note" :rows="3" />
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

.integrated-tip {
  align-self: flex-start;
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}
.collapsible-count {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}
.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table th {
  height: 36px;
  padding: 8px 16px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  text-align: left;
  white-space: nowrap;
}

.erp-table th.th-lead {
  padding-left: 24px;
}

.erp-table tbody td {
  padding: 12px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  text-align: left;
  vertical-align: middle;
}

.erp-table tbody tr:last-child td {
  border-bottom: none;
}

.erp-table tbody td.td-lead {
  padding-left: 24px;
}

.lead-text-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-primary {
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
}

.empty-table-cell {
  text-align: center !important;
  padding: 28px 24px !important;
  color: var(--alias-color-text-tertiary, #737373) !important;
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
  .form-grid-3 {
    grid-template-columns: minmax(0, 1fr);
  }
}

.subtable-card {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 24px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
}

.subtable-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
}

.subtable-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
}

.modal-form-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
</style>
