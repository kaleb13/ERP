<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import {
  FileText,
  Layers,
  MoreVertical,
  Bookmark
} from 'lucide-vue-next';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs, { type TabItem } from '../../components/common/navigation/BaseTabs.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import { formatDisplayDateRange, todayIso } from '../../utils/dateFormat';
import { pmsEntitiesCatalog } from './performancePeriodData';
import {
  scorecardsStore,
  scorecardMeasuresStore,
  pmsEmployeesCatalog,
  pmsCommitteesCatalog,
  resolveScorecardSubjectDisplay,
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
  progressReportApprovalsStore,
  pmsReportFormTemplates,
  reportBucketOptions,
  getReportStateLabel,
  getReportStateColor,
  isDescendantScorecard,
  getCompiledActualsForReport,
  getCompiledActivityTargetsForReport,
  getReportSources,
  resolveReportDisplayMeta,
  generateProgressReportCode,
  type ProgressReportRecord
} from './progressReportData';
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
  bucket: '' as TargetBucket | '',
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

function createDefaultSourceRow(): SourceDraftRow {
  return {
    id: Date.now() + Math.floor(Math.random() * 10000),
    source_progress_report_id: '',
    note: ''
  };
}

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
  return list.map((e) => ({
    value: String(e.id),
    label: `${e.name} (${e.title})`
  }));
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
  pmsReportFormTemplates.map((t) => ({
    value: String(t.id),
    label: `${t.name} (${t.code})`
  }))
);

// ─── Tab 2: Integrated Source Reports (ProgressReportSource) ─────────────────

const eligibleSourceReports = computed(() => {
  const currentScId = Number(form.scorecard_id);
  const currentId = existingReport.value?.id || -1;
  return progressReportsStore.value.filter((r) => {
    if (r.state !== 'active' || r.id === currentId) return false;
    if (currentScId) {
      return isDescendantScorecard(r.scorecard_id, currentScId);
    }
    return true;
  });
});

const sourceReportOptions = computed(() =>
  eligibleSourceReports.value.map((r) => {
    const meta = resolveReportDisplayMeta(r);
    return {
      value: String(r.id),
      label: `${r.code} — ${meta.subjectName}`
    };
  })
);

function getSourceRecord(sourceIdStr: string): ProgressReportRecord | null {
  const id = Number(sourceIdStr);
  if (!id) return null;
  return progressReportsStore.value.find((r) => r.id === id) || null;
}

const filledSourceRows = computed(() =>
  sourceRows.value.filter((r) => Boolean(r.source_progress_report_id))
);

const acceptedSourceCount = computed(
  () =>
    filledSourceRows.value.filter(
      (r) => getSourceRecord(r.source_progress_report_id)?.report_state === 'accepted'
    ).length
);

const unacceptedSourceCount = computed(
  () => filledSourceRows.value.length - acceptedSourceCount.value
);

const sourceColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'source_progress_report_id',
    label: 'Source Report',
    type: 'select',
    options: sourceReportOptions.value,
    placeholder: 'Select Report',
    unique: true,
    minWidth: '280px',
    warning: (row) => {
      const src = getSourceRecord(row.source_progress_report_id);
      if (!src) return undefined;
      if (src.report_state !== 'accepted') {
        return `Currently ${getReportStateLabel(src.report_state)} — must be Accepted before submission.`;
      }
      return undefined;
    }
  },
  {
    key: 'window_text',
    label: 'Window',
    type: 'custom',
    minWidth: '180px'
  },
  {
    key: 'status',
    label: 'Status',
    type: 'custom',
    minWidth: '130px'
  },
  {
    key: 'note',
    label: 'Note',
    type: 'text',
    minWidth: '220px'
  }
]);

const formTabs = computed<TabItem[]>(() => [
  { id: 'details', label: 'Details', icon: FileText },
  {
    id: 'sources',
    label: 'Sources',
    icon: Layers,
    count: filledSourceRows.value.length
  }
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
}

function onScorecardChanged() {
  clearFieldError('scorecard_id');
  form.scorecard_measure_id = '';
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
    isHydrating.value = true;
    if (rec) {
      form.entity_id = String(rec.entity_id);
      form.scorecard_id = String(rec.scorecard_id);
      form.scorecard_measure_id = rec.scorecard_measure_id ? String(rec.scorecard_measure_id) : '';
      form.bucket = rec.bucket || '';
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
  (val) => {
    if (!val && activeTab.value === 'sources') {
      activeTab.value = 'details';
    }
  }
);

// ─── Actions ─────────────────────────────────────────────────────────────────

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Progress Reports', to: '/pms/progress-reports' },
  {
    label: existingReport.value ? `Edit ${existingReport.value.code}` : 'Create Report'
  }
]);

const moreMenuItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'save-draft',
    label: 'Save as Draft',
    icon: Bookmark,
    onClick: () => handleSave(true)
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
  if (!form.period_from) errors.period_from = 'Select From Date.';
  if (!form.period_to) errors.period_to = 'Select To Date.';
  if (form.period_from && form.period_to && form.period_to < form.period_from) {
    errors.period_to = 'To Date must be on or after From Date.';
  }
  if (!form.submitted_by_employee_id) {
    errors.submitted_by_employee_id = 'Select sender.';
  }

  // SQL partial UNIQUE index when bucket is not null
  if (form.scorecard_id && form.bucket && form.period_from) {
    const scId = Number(form.scorecard_id);
    const measId = form.scorecard_measure_id ? Number(form.scorecard_measure_id) : null;
    const dup = progressReportsStore.value.find(
      (r) =>
        r.state === 'active' &&
        r.id !== (existingReport.value?.id || -1) &&
        r.scorecard_id === scId &&
        r.scorecard_measure_id === measId &&
        r.bucket === form.bucket &&
        r.period_from === form.period_from
    );
    if (dup) {
      errors.period_from = `Report ${dup.code} already exists for this bucket and start date.`;
    }
  }

  return errors;
}

/** One problem per bad row: names every empty field, else the first rule the row breaks. */
function rowProblem(
  section: 'sources',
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
function collectProblems(asDraft: boolean): ChecklistProblem[] {
  const problems = fieldProblems(collectErrors(), () => {
    activeTab.value = 'details';
  });
  // SQL Check: Integrated reports require accepted descendant source reports to submit
  if (asDraft || !form.is_integrated) return problems;

  if (filledSourceRows.value.length === 0) {
    problems.push({
      id: 'sources',
      text: 'Select at least one accepted source report.',
      go: () => {
        activeTab.value = 'sources';
        focusProblemTarget('[data-problem="sources"]');
      }
    });
  }
  sourceRows.value.forEach((r, idx) => {
    if (!r.source_progress_report_id && !r.note.trim()) return;
    const isAccepted =
      getSourceRecord(r.source_progress_report_id)?.report_state === 'accepted';
    problems.push(
      ...rowProblem(
        'sources',
        r.id,
        idx,
        [[!r.source_progress_report_id, 'source_progress_report_id', 'Source Report']],
        [
          [
            'source_progress_report_id',
            isAccepted ? undefined : 'this source report is not accepted yet'
          ]
        ]
      )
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
  if (!validateForm(asDraft)) return;

  const scId = Number(form.scorecard_id);
  const sc = scorecardsStore.value.find((s) => s.id === scId);
  const stamp = todayIso();
  const sender = pmsEmployeesCatalog.find((e) => e.id === Number(form.submitted_by_employee_id));
  const cleanText = stripRichHtml(form.report_text) || null;
  const targetState = asDraft ? 'draft' : 'submitted';

  let savedId: number;
  if (existingReport.value) {
    existingReport.value.entity_id = Number(form.entity_id);
    existingReport.value.scorecard_id = scId;
    existingReport.value.scorecard_measure_id = form.scorecard_measure_id
      ? Number(form.scorecard_measure_id)
      : null;
    existingReport.value.bucket = (form.bucket || null) as TargetBucket | null;
    existingReport.value.period_from = form.period_from;
    existingReport.value.period_to = form.period_to;
    existingReport.value.submitted_by_employee_id = Number(form.submitted_by_employee_id);
    existingReport.value.committee_id = form.committee_id ? Number(form.committee_id) : null;
    existingReport.value.performance_form_template_id = form.performance_form_template_id
      ? Number(form.performance_form_template_id)
      : null;
    existingReport.value.is_integrated = form.is_integrated;
    existingReport.value.report_text = cleanText;
    existingReport.value.report_state = targetState;
    if (!asDraft) existingReport.value.submitted_at = stamp;
    existingReport.value.logs.unshift({
      id: Date.now(),
      actor: sender?.name || 'User',
      action: asDraft
        ? `saved progress report draft ${existingReport.value.code}.`
        : `submitted progress report ${existingReport.value.code} for sign-off.`,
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
      bucket: (form.bucket || null) as TargetBucket | null,
      period_from: form.period_from,
      period_to: form.period_to,
      report_text: cleanText,
      report_state: targetState,
      submitted_by_employee_id: Number(form.submitted_by_employee_id),
      submitted_at: asDraft ? null : stamp,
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
          action: asDraft
            ? `saved progress report draft ${code}.`
            : `submitted progress report ${code} for sign-off.`,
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
    filledSourceRows.value.forEach((row, idx) => {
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

  // Ensure initial sign-off step exists on Submit
  if (!asDraft) {
    const hasPending = progressReportApprovalsStore.value.some(
      (a) => a.progress_report_id === savedId && a.approval_state === 'pending'
    );
    if (!hasPending) {
      const sup = sc?.supervisor_employee_id
        ? pmsEmployeesCatalog.find((e) => e.id === sc.supervisor_employee_id)
        : pmsEmployeesCatalog.find((e) => e.entity_id === Number(form.entity_id));
      progressReportApprovalsStore.value.push({
        id: Date.now() + 99,
        entity_id: Number(form.entity_id),
        progress_report_id: savedId,
        step_order:
          progressReportApprovalsStore.value.filter((a) => a.progress_report_id === savedId).length + 1,
        step_name: 'Closest Manager',
        approver_employee_id: sup?.id || 202,
        approver_name: sup?.name || 'Tigist Alemu',
        approver_role: sup?.title || 'Director',
        approval_state: 'pending',
        comments: null,
        seen_at: null,
        approved_at: null,
        state: 'active'
      });
    }
  }

  isDraft.value = asDraft;
  isSaved.value = true;
  toast.success(asDraft ? 'Progress report saved as draft.' : 'Progress report submitted.');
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
        <BaseDropdownMenu :items="moreMenuItems" align="right">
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
      :action-label="problemsAsDraft ? 'Save as Draft' : isEditMode ? 'Save' : 'Submit'"
      @select="goToProblem"
      @action="handleSave(problemsAsDraft)"
      @close="clearProblems"
    />

    <!-- Primary Rounded Pill Tabs (Displayed when Integrated Report is checked) -->
    <BaseTabs
      v-if="form.is_integrated"
      v-model="activeTab"
      :tabs="formTabs"
      type="rounded"
    />

    <!-- TAB 1: DETAILS -->
    <div v-if="!form.is_integrated || activeTab === 'details'" class="tab-stack">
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
          />

          <FormSelect
            v-model="form.bucket"
            label="Bucket"
            placeholder="Select Bucket"
            :options="reportBucketOptions"
            :clearable="true"
            :teleport="true"
          />

          <FormInput
            v-model="form.period_from"
            type="date"
            label="From Date"
            required
            :error="fieldErrors.period_from"
            data-problem="period_from"
            @update:model-value="clearFieldError('period_from')"
          />

          <FormInput
            v-model="form.period_to"
            type="date"
            label="To Date"
            required
            :error="fieldErrors.period_to"
            data-problem="period_to"
            @update:model-value="clearFieldError('period_to')"
          />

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

        <div class="controls-checkbox-grid">
          <FormCheckbox
            v-model="form.is_integrated"
            label="Integrated Report"
            description="Consolidate accepted lower-tier reports from descendant scorecards into this summary report."
          />
        </div>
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
        title="Compiled Readings"
        :default-open="false"
        radius="lg"
        flush
      >
        <template v-if="previewCompiledCount > 0" #header-right>
          <span class="collapsible-count tabular-nums">{{ previewCompiledCount }} matched</span>
        </template>
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-lead">Item</th>
              <th>Type</th>
              <th>Window</th>
              <th>Actual</th>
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
              <td>Measure Reading</td>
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
              <td>Action Bucket</td>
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
                No measure readings or activity buckets fall inside this reporting window yet.
              </td>
            </tr>
          </tbody>
        </table>
      </BaseCollapsible>
    </div>

    <!-- TAB 2: INTEGRATED SOURCES (ProgressReportSource DynamicSubTable) -->
    <section v-else class="subtable-card" data-problem="sources">
      <div class="subtable-header-row">
        <div class="subtable-heading">
          <h3 class="subtable-title">Source Reports</h3>
          <p class="subtable-subtitle">
            Select accepted lower-tier reports from descendant scorecards to consolidate into this report.
          </p>
        </div>
        <div class="subtable-stat-box">
          <span class="subtable-stat-label">Accepted</span>
          <span class="subtable-stat-value tabular-nums">
            {{ acceptedSourceCount }} / {{ filledSourceRows.length }}
          </span>
        </div>
      </div>

      <BaseAlert
        v-if="unacceptedSourceCount > 0"
        type="subtle"
        status="warning"
        title="Source Acceptance Gate"
        :description="`${unacceptedSourceCount} selected source report(s) are not yet Accepted. Save as Draft until lower-tier approvals finish.`"
      >
        <template #title-badge>
          <BaseBadge color="warning" size="sm">Gate Active</BaseBadge>
        </template>
      </BaseAlert>

      <DynamicSubTable
        v-model="sourceRows"
        :columns="sourceColumns"
        entityName="Source"
        entityNamePlural="Sources"
        :newRowFactory="createDefaultSourceRow"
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

        <template #cell-status="{ row }">
          <BaseBadge
            v-if="getSourceRecord(row.source_progress_report_id)"
            :color="getReportStateColor(getSourceRecord(row.source_progress_report_id)!.report_state)"
            size="sm"
          >
            {{ getReportStateLabel(getSourceRecord(row.source_progress_report_id)!.report_state) }}
          </BaseBadge>
          <span v-else>—</span>
        </template>

        <template #expand-modal="{ row, getRowOptions }">
          <div class="modal-form-stack">
            <FormSelect
              v-model="row.source_progress_report_id"
              label="Source Report"
              placeholder="Select Report"
              :options="getRowOptions('source_progress_report_id')"
              required
              :teleport="true"
            />
            <FormTextarea
              v-model="row.note"
              label="Note"
              :rows="3"
            />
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

.controls-checkbox-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px 16px;
  padding-top: 4px;
}

.collapsible-count {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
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

.modal-form-stack {
  display: flex;
  flex-direction: column;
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
  .controls-checkbox-grid {
    grid-template-columns: 1fr;
  }
}
</style>
