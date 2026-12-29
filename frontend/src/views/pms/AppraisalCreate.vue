<script setup lang="ts">
import { computed, reactive, ref, watch, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import FormCheckboxCard from '../../components/common/forms/FormCheckboxCard.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormEntitySelect from '../../components/common/forms/FormEntitySelect.vue';
import FormFileUpload, { type UploadedDocumentFile } from '../../components/common/forms/FormFileUpload.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate, todayIso } from '../../utils/dateFormat';
import {
  appraisalsStore,
  basisFromTreatment,
  isDuplicateAppraisal,
  nextAppraisalId,
  nextAppraisalCode,
  seedAppraisalComponents,
  getFinalScore,
  getAppraisalComponents,
  getAppraisalPeriodOptions,
  getAppraisalEmployeeOptions,
  getAppraisalSchemeOptions,
  isAppraisalOptionListed,
  appraisalSubjectOfScheme,
  appraisalSubjectOptions,
  evaluationBasisOptions,
  type AppraisalSubject,
  type EvaluationBasis,
  type Appraisal
} from './appraisalData';
import {
  isEvaluationWindowClosed,
  getActiveExtensions,
  summariseAppliedCases,
  exceptionEntityOptions
} from './evaluationExceptionData';
import { getAppraisalLockInfo } from './pmsReferenceGuards';
import {
  findPeriod,
  getFrameworkPolicy,
  findEmployee,
  currentEmployeeId,
  getUnits,
  jobGradeRefs
} from './evaluationSharedData';
import { recordPmsActivityChange } from './pmsActivityLogData';
import { scorecardsStore, pmsJobPositionsCatalog } from './scorecardData';
import { fieldProblems, useProblemChecklist } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const recordId = computed(() => route.params.id ? Number(route.params.id) : null);
const isEdit = computed(() => recordId.value !== null && Number.isFinite(recordId.value));
const existing = computed(() =>
  isEdit.value
    ? appraisalsStore.value.find((appraisal) => appraisal.id === recordId.value) ?? null
    : null
);
const lockInfo = computed(() =>
  existing.value ? getAppraisalLockInfo(existing.value.id) : { locked: false, reason: '' }
);
const isLocked = computed(() => lockInfo.value.locked);
// Once component rows exist they belong to this employee, period and scheme.
const hasLines = computed(() => !!existing.value && getAppraisalComponents(existing.value.id).length > 0);
const isSaved = ref(false);
const isDraft = ref(false);
const isHydrating = ref(false);

const form = reactive({
  entity_id: '',
  performance_period_id: '',
  employee_id: '',
  subject_lookup_value_id: 'employee',
  scorecard_id: '',
  evaluation_scheme_id: '',
  organization_unit_id: '',
  job_position_id: '',
  job_grade_id: '',
  appraiser_employee_id: '',
  evaluation_basis_lookup_value_id: 'normal',
  months_in_service: '',
  carried_from_appraisal_id: '',
  external_result_note: '',
  evaluation_extension_request_id: '',
  is_distribution_exception: false,
  distribution_exception_approved_by_employee_id: '',
  distribution_exception_reason: '',
  appraiser_summary: '',
  improvement_note: '',
  signed_sheet_attachments: [] as UploadedDocumentFile[]
});

const errors = reactive<Record<string, string>>({});
const selectedPeriod = computed(() =>
form.performance_period_id ? findPeriod(Number(form.performance_period_id)) : null
);

const frameworkPolicy = computed(() =>
  getFrameworkPolicy(selectedPeriod.value?.performance_framework_id)
);

const needsCarryForward = computed(() => {
  const monthsInService = Number(form.months_in_service);
  return (
    form.evaluation_basis_lookup_value_id === 'carried_forward'
    || Number.isFinite(monthsInService)
      && monthsInService > 0
      && monthsInService < frameworkPolicy.value.min_service_months
      && form.evaluation_basis_lookup_value_id !== 'not_evaluated'
      && form.evaluation_basis_lookup_value_id !== 'transferred_in'
  );
});

const isTransferredIn = computed(() => form.evaluation_basis_lookup_value_id === 'transferred_in');
const isWindowClosed = computed(() =>
form.performance_period_id ? isEvaluationWindowClosed(Number(form.performance_period_id)) : false
);
const extensionOptions = computed(() =>
  form.performance_period_id
    ? getActiveExtensions(Number(form.performance_period_id), form.organization_unit_id ? Number(form.organization_unit_id) : null, form.employee_id ? Number(form.employee_id) : null).map((activeExtension) => ({ value: String(activeExtension.id), label: `${activeExtension.code} · Granted until ${activeExtension.granted_until ? formatDisplayDate(activeExtension.granted_until) : '—'}` }))
    : []
);

watch(needsCarryForward, (next) => {
  if (!next && !isHydrating.value) {
    form.carried_from_appraisal_id = '';
  }
});

watch(() => form.is_distribution_exception, (next) => {
  if (!next && !isHydrating.value) {
    form.distribution_exception_reason = '';
    form.distribution_exception_approved_by_employee_id = '';
  }
});

const {
  items: problemItems,
  isOpen: hasProblems,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(() => fieldProblems(collectErrors()));

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode: isEdit,
  isSaved,
  isDraft,
  isHydrating,
  captureState: () => ({ ...form, signed_sheet_attachments: [...form.signed_sheet_attachments] }),
  restoreState: (row) => {
    Object.assign(form, row, { signed_sheet_attachments: [...row.signed_sheet_attachments] });
    clearErrors();
  }
});

onMounted(() => {
  isHydrating.value = true;
  if (isEdit.value && existing.value) {
    const current = existing.value;
    form.entity_id = String(current.entity_id);
    form.performance_period_id = String(current.performance_period_id);
    form.employee_id = String(current.employee_id);
    form.subject_lookup_value_id = current.subject_lookup_value_id;
    form.scorecard_id = current.scorecard_id ? String(current.scorecard_id) : '';
    form.evaluation_scheme_id = String(current.evaluation_scheme_id);
    form.organization_unit_id = String(current.organization_unit_id);
    form.job_position_id = current.job_position_id ? String(current.job_position_id) : '';
    form.job_grade_id = current.job_grade_id ? String(current.job_grade_id) : '';
    form.appraiser_employee_id = current.appraiser_employee_id ? String(current.appraiser_employee_id) : '';
    form.evaluation_basis_lookup_value_id = current.evaluation_basis_lookup_value_id;
    form.months_in_service = current.months_in_service !== null ? String(current.months_in_service) : '';
    form.carried_from_appraisal_id =
      current.carried_from_appraisal_id
        ? String(current.carried_from_appraisal_id)
        : '';
    form.external_result_note = current.external_result_note || '';
    form.evaluation_extension_request_id =
      current.evaluation_extension_request_id
        ? String(current.evaluation_extension_request_id)
        : '';
    form.is_distribution_exception = current.is_distribution_exception;
    form.distribution_exception_approved_by_employee_id =
      current.distribution_exception_approved_by_employee_id
        ? String(current.distribution_exception_approved_by_employee_id)
        : '';
    form.distribution_exception_reason = current.distribution_exception_reason || '';
    form.appraiser_summary = current.appraiser_summary || '';
    form.improvement_note = current.improvement_note || '';
    form.signed_sheet_attachments = [...current.signed_sheet_attachments];
    isSaved.value = true;
    captureBaseline();
  } else {
    form.entity_id = String(route.query.entity_id ?? '');
    form.performance_period_id = String(route.query.performance_period_id ?? '');
    form.employee_id = String(route.query.employee_id ?? '');
    form.subject_lookup_value_id = String(route.query.subject_lookup_value_id ?? 'employee');
    form.evaluation_scheme_id = String(route.query.evaluation_scheme_id ?? '');
    form.appraiser_employee_id = String(route.query.appraiser_employee_id ?? '');
    if (form.employee_id) {
      prefillFromEmployee();
    }
    isSaved.value = false;
  }
  setTimeout(() => {
    isHydrating.value = false;
  }, 0);
});

watch(() => ({ ...form }), () => {
  if (!isHydrating.value) {
    isSaved.value = false;
  }
}, { deep: true });

function prefillFromEmployee() {
  const employee = findEmployee(Number(form.employee_id));
  if (employee) {
    form.organization_unit_id = String(employee.organization_unit_id);
    form.job_position_id = String(employee.job_position_id);
  }
  if (form.employee_id && form.performance_period_id) {
    const employeeId = Number(form.employee_id);
    const performancePeriodId = Number(form.performance_period_id);
    const scorecard = scorecardsStore.value
      .find((scorecard) => scorecard.employee_id === employeeId && scorecard.performance_period_id === performancePeriodId);
    if (scorecard) {
      form.scorecard_id = String(scorecard.id);
      const subject = appraisalSubjectOfScheme(scorecard.evaluation_scheme_id);
      if (scorecard.evaluation_scheme_id && !form.evaluation_scheme_id && subject) {
        form.subject_lookup_value_id = subject;
        form.evaluation_scheme_id = String(scorecard.evaluation_scheme_id);
      }
      if (scorecard.supervisor_employee_id && !form.appraiser_employee_id) {
        form.appraiser_employee_id = String(scorecard.supervisor_employee_id);
      }
    }
    const caseSummary = summariseAppliedCases(employeeId, performancePeriodId);
    if (caseSummary.lastAppliedCase) {
      form.evaluation_basis_lookup_value_id = basisFromTreatment(caseSummary.lastAppliedCase.treatment_lookup_value_id);
      if (caseSummary.lastAppliedCase.qualifying_service_months !== null) {
        form.months_in_service = String(caseSummary.lastAppliedCase.qualifying_service_months);
      }
    }
  }
}

const breadcrumbs = computed(() => {
  return [
    { label: 'Appraisals', to: '/pms/appraisals' },
    { label: isEdit.value ? existing.value?.code || 'Edit Appraisal' : 'Create Appraisal' }
  ];
});

// A value saved on the record stays listed while the entity is unchanged.
const keepSaved = (value: number | null | undefined) =>
  existing.value && String(existing.value.entity_id) === form.entity_id ? value : null;

const periodOptions = computed(() =>
  getAppraisalPeriodOptions(form.entity_id, keepSaved(existing.value?.performance_period_id))
);
const employeeOptions = computed(() =>
  getAppraisalEmployeeOptions(form.entity_id, keepSaved(existing.value?.employee_id))
);

const unitOptions = computed(() => {
  const entityId = Number(form.entity_id);
  return getUnits()
    .filter((unit) => !entityId || unit.entity_id === entityId)
    .map((unit) => ({ value: String(unit.id), label: `${unit.name} (${unit.code})` }));
});

// The scorecards of the chosen employee in the chosen period (the saved one stays listed).
const scorecardOptions = computed(() => {
  const entityId = Number(form.entity_id);
  const employeeId = Number(form.employee_id);
  const periodId = Number(form.performance_period_id);
  const keep = keepSaved(existing.value?.scorecard_id);
  return scorecardsStore.value
    .filter((scorecard) => scorecard.id === keep || (
      scorecard.state === 'active'
      && (!entityId || scorecard.entity_id === entityId)
      && (!employeeId || scorecard.employee_id === employeeId)
      && (!periodId || scorecard.performance_period_id === periodId)
    ))
    .map((scorecard) => ({ value: String(scorecard.id), label: `${scorecard.name} (${scorecard.code})` }));
});

const schemeOptions = computed(() =>
  getAppraisalSchemeOptions(form.entity_id, form.subject_lookup_value_id, keepSaved(existing.value?.evaluation_scheme_id))
);

/** Drops selections the new entity, employee, period or subject no longer offers. */
function clearUnlisted() {
  if (!isAppraisalOptionListed(periodOptions.value, form.performance_period_id)) form.performance_period_id = '';
  if (!isAppraisalOptionListed(employeeOptions.value, form.employee_id)) form.employee_id = '';
  if (!isAppraisalOptionListed(unitOptions.value, form.organization_unit_id)) form.organization_unit_id = '';
  if (!isAppraisalOptionListed(scorecardOptions.value, form.scorecard_id)) form.scorecard_id = '';
  if (!isAppraisalOptionListed(schemeOptions.value, form.evaluation_scheme_id)) form.evaluation_scheme_id = '';
  if (!isAppraisalOptionListed(priorAppraisalOptions.value, form.carried_from_appraisal_id)) form.carried_from_appraisal_id = '';
}
watch(
  () => [form.entity_id, form.employee_id, form.performance_period_id, form.subject_lookup_value_id],
  () => { if (!isHydrating.value) clearUnlisted(); },
  { flush: 'post' }
);

const positionOptions = computed(() =>
pmsJobPositionsCatalog
  .map((pmsJobPosition) => ({ value: String(pmsJobPosition.id), label: `${pmsJobPosition.name} (${pmsJobPosition.code})` }))
);
const gradeOptions = computed(() =>
jobGradeRefs
  .map((jobGrade) => ({ value: String(jobGrade.id), label: `${jobGrade.name} (${jobGrade.code})` }))
);

// Earlier appraisals of the same employee (the saved one stays listed).
const priorAppraisalOptions = computed(() => {
  const employeeId = Number(form.employee_id);
  const currentStart = selectedPeriod.value?.period_start ?? null;
  const keep = existing.value?.carried_from_appraisal_id ?? null;
  return appraisalsStore.value.filter((appraisal) => appraisal.id === keep || (
    !!employeeId
    && appraisal.employee_id === employeeId
    && appraisal.id !== recordId.value
    && (!currentStart || (findPeriod(appraisal.performance_period_id)?.period_start ?? '') < currentStart)
  )).map((appraisal) => ({
    value: String(appraisal.id),
    label: `${appraisal.code} · ${getFinalScore(appraisal) !== null ? `${getFinalScore(appraisal)?.toFixed(2)}%` : 'no result'}`
  }));
});

function clearForm() {
  if (isEdit.value && canUndo.value) {
    undoChanges();
    return;
  }
  form.performance_period_id = '';
  form.employee_id = '';
  form.scorecard_id = '';
  form.evaluation_scheme_id = '';
  form.organization_unit_id = '';
  form.appraiser_employee_id = '';
  form.evaluation_basis_lookup_value_id = 'normal';
  form.months_in_service = '';
  form.carried_from_appraisal_id = '';
  form.external_result_note = '';
  form.is_distribution_exception = false;
  form.distribution_exception_reason = '';
  form.distribution_exception_approved_by_employee_id = '';
  form.appraiser_summary = '';
  form.improvement_note = '';
  form.signed_sheet_attachments = [];
  isSaved.value = false;
  clearErrors();
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectErrors(): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.entity_id) {
    errors.entity_id = 'Entity is required.';
  }
  if (!form.performance_period_id) {
    errors.period = 'Period is required.';
  }
  if (!form.employee_id) {
    errors.employee = 'Employee is required.';
  }
  if (!form.organization_unit_id) {
    errors.unit = 'Unit is required.';
  }
  if (!form.evaluation_scheme_id) {
    errors.scheme = 'Scheme is required.';
  } else if (!isAppraisalOptionListed(schemeOptions.value, form.evaluation_scheme_id)) {
    errors.scheme = 'This scheme does not fit the selected subject.';
  }
  if (form.performance_period_id && !findPeriod(Number(form.performance_period_id))?.performance_framework_id) {
    errors.period = 'This period has no framework, so its result cannot be computed.';
  }
  const months = String(form.months_in_service).trim();
  if (months !== '' && (!Number.isFinite(Number(months)) || Number(months) < 0)) {
    errors.months = 'Service months cannot be negative.';
  }
  if (
    form.performance_period_id
    && form.employee_id
    && isDuplicateAppraisal(Number(form.performance_period_id), Number(form.employee_id), recordId.value)
  ) {
    errors.employee = 'An appraisal already exists for this employee in this period.';
  }
  if (needsCarryForward.value && !form.carried_from_appraisal_id) {
    errors.carried_from = `Qualifying service is below ${frameworkPolicy.value.min_service_months} months; select the earlier appraisal to carry forward.`;
  }
  if (isWindowClosed.value && !form.evaluation_extension_request_id) {
    errors.extension = 'Select an approved late evaluation extension request.';
  }
  if (form.is_distribution_exception) {
    if (!form.distribution_exception_approved_by_employee_id) {
      errors.dist_approver = 'Distribution exception approver is required.';
    }
    if (!form.distribution_exception_reason.trim()) {
      errors.dist_reason = 'Written distribution exception justification is required.';
    }
  }
  return errors;
}

function clearErrors() {
  Object.keys(errors).forEach((key) => delete errors[key]);
  clearProblems();
}

function validate(): boolean {
  Object.keys(errors).forEach((key) => delete errors[key]);
  Object.assign(errors, collectErrors());
  return checkProblems();
}

function save() {
  if (isLocked.value) {
    toast.error('Appraisal Is Read-Only', lockInfo.value.reason);
    return;
  }
  if (!validate()) {
    return;
  }
  const performancePeriodId = Number(form.performance_period_id);
  const employeeId = Number(form.employee_id);
  const period = findPeriod(performancePeriodId);
  const caseSummary = summariseAppliedCases(employeeId, performancePeriodId);
  const appraisal =
    form.carried_from_appraisal_id
      ? appraisalsStore.value.find((appraisal) => appraisal.id === Number(form.carried_from_appraisal_id))
      : null;
  if (isEdit.value && existing.value) {
    const current = existing.value;
    current.entity_id = Number(form.entity_id);
    current.performance_period_id = performancePeriodId;
    current.employee_id = employeeId;
    current.subject_lookup_value_id = form.subject_lookup_value_id as AppraisalSubject;
    current.scorecard_id = form.scorecard_id ? Number(form.scorecard_id) : null;
    current.evaluation_scheme_id = Number(form.evaluation_scheme_id);
    current.organization_unit_id = Number(form.organization_unit_id);
    current.job_position_id = form.job_position_id ? Number(form.job_position_id) : null;
    current.job_grade_id = form.job_grade_id ? Number(form.job_grade_id) : null;
    current.appraiser_employee_id = form.appraiser_employee_id ? Number(form.appraiser_employee_id) : null;
    current.evaluation_basis_lookup_value_id = form.evaluation_basis_lookup_value_id as EvaluationBasis;
    current.months_in_service =
      String(form.months_in_service).trim() !== ''
        ? Number(form.months_in_service)
        : null;
    current.carried_from_appraisal_id =
      needsCarryForward.value
        ? Number(form.carried_from_appraisal_id)
        : null;
    if (appraisal && needsCarryForward.value) {
      current.total_score = appraisal.total_score;
      current.rating_level_id = appraisal.rating_level_id;
    }
    current.external_result_note = isTransferredIn.value && form.external_result_note.trim() || null;
    current.evaluation_extension_request_id =
      form.evaluation_extension_request_id
        ? Number(form.evaluation_extension_request_id)
        : null;
    current.is_distribution_exception = form.is_distribution_exception;
    current.distribution_exception_reason =
      form.is_distribution_exception
        ? form.distribution_exception_reason.trim()
        : null;
    current.distribution_exception_approved_by_employee_id =
      form.is_distribution_exception && form.distribution_exception_approved_by_employee_id
        ? Number(form.distribution_exception_approved_by_employee_id)
        : null;
    current.distribution_exception_approved_at = form.is_distribution_exception ? todayIso() : null;
    current.appraiser_summary = form.appraiser_summary.trim() || null;
    current.improvement_note = form.improvement_note.trim() || null;
    current.signed_sheet_attachments = [...form.signed_sheet_attachments];
    recordPmsActivityChange({
      entityKind: 'appraisal',
      recordId: current.id,
      action: `updated appraisal configuration on ${current.code}`,
      category: 'edit'
    });
    isSaved.value = true;
    toast.success('Appraisal Updated', `${current.code} saved.`);
  } else {
    const appraisalId = nextAppraisalId();
    const appraisalCode = nextAppraisalCode(performancePeriodId);
    const record: Appraisal = {
      id: appraisalId,
      uuid: `apr-${appraisalId}`,
      code: appraisalCode,
      entity_id: Number(form.entity_id),
      performance_period_id: performancePeriodId,
      employee_id: employeeId,
      scorecard_id: form.scorecard_id ? Number(form.scorecard_id) : null,
      evaluation_scheme_id: Number(form.evaluation_scheme_id),
      subject_lookup_value_id: form.subject_lookup_value_id as AppraisalSubject,
      organization_unit_id: Number(form.organization_unit_id),
      job_position_id: form.job_position_id ? Number(form.job_position_id) : null,
      job_grade_id: form.job_grade_id ? Number(form.job_grade_id) : null,
      appraiser_employee_id: form.appraiser_employee_id ? Number(form.appraiser_employee_id) : null,
      appraisal_state_lookup_value_id: 'not_started',
      evaluation_basis_lookup_value_id: form.evaluation_basis_lookup_value_id as EvaluationBasis,
      months_in_service: String(form.months_in_service).trim() !== '' ? Number(form.months_in_service) : null,
      carried_from_appraisal_id: needsCarryForward.value ? Number(form.carried_from_appraisal_id) : null,
      external_result_note: isTransferredIn.value && form.external_result_note.trim() || null,
      plan_score: null,
      criteria_score: null,
      // A carried-forward appraisal takes the earlier appraisal's final (calibrated) score.
      total_score: appraisal ? getFinalScore(appraisal) : null,
      calibrated_score: null,
      appraisal_calibration_id: null,
      calibration_note: null,
      rating_level_id: appraisal?.rating_level_id ?? null,
      improvement_note: form.improvement_note.trim() || null,
      appraiser_summary: form.appraiser_summary.trim() || null,
      employee_agreement_lookup_value_id: null,
      exceptional_accomplishments: null,
      employee_comment: null,
      disagreement_reason: null,
      employee_signed_at: null,
      appraiser_signed_at: null,
      approved_by_employee_id: null,
      approved_at: null,
      evaluation_extension_request_id: form.evaluation_extension_request_id ? Number(form.evaluation_extension_request_id) : null,
      performance_special_case_id: caseSummary.lastAppliedCase?.id ?? null,
      performance_framework_id: period!.performance_framework_id,
      performance_form_template_id: scorecardsStore.value.find((scorecard) => scorecard.id === Number(form.scorecard_id))?.performance_form_template_id ?? null,
      is_distribution_exception: form.is_distribution_exception,
      distribution_exception_reason: form.is_distribution_exception ? form.distribution_exception_reason.trim() : null,
      distribution_exception_approved_by_employee_id: form.is_distribution_exception
        && form.distribution_exception_approved_by_employee_id ? Number(form.distribution_exception_approved_by_employee_id) : null,
      distribution_exception_approved_at: form.is_distribution_exception ? todayIso() : null,
      legacy_import_batch_id: null,
      workflow_id: null,
      signed_sheet_attachments: [...form.signed_sheet_attachments],
      user_id: currentEmployeeId.value,
      state: 'active'
    };
    appraisalsStore.value.unshift(record);
    if (!needsCarryForward.value) {
      seedAppraisalComponents(record);
    }
    isSaved.value = true;
    toast.success('Appraisal Created', `${appraisalCode} saved.`);
  }
  router.push('/pms/appraisals');
}
</script>

<template>
  <div class="create-page">
    <div class="top-bar-row">
      <AppBreadcrumb :items="breadcrumbs" :noMargin="true">
        <template #badge>
          <SaveStateBadge :is-saved="isSaved" :is-draft="isDraft" />
        </template>
      </AppBreadcrumb>
      <div class="top-bar-actions">
        <FormClearUndoButton
          :isUndo="canUndo"
          size="sm"
          :disabled="isLocked"
          @clear="clearForm"
          @undo="undoChanges"
        />
        <AppButton variant="primary" size="sm" :disabled="isLocked" @click="save">
          Save
        </AppButton>
      </div>
    </div>
    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      action-label="Save"
      @select="goToProblem"
      @action="save"
      @close="clearProblems"
    />

    <div class="form-card">
      <BaseAlert
        v-if="isLocked"
        status="info"
        title="Acknowledged or Completed Appraisal Read-Only"
        description="This appraisal has been signed by the employee and sealed."
      />
      <div class="form-grid-3">
        <FormEntitySelect
          v-model="form.entity_id"
          label="Entity"
          placeholder="Select Entity"
          required
          :options="exceptionEntityOptions"
          :disabled="isLocked || hasLines"
          :hint="hasLines ? 'Fixed once components exist.' : ''"
          :error="errors.entity_id"
          data-problem="entity_id"
        />
        <FormSelect
          v-model="form.performance_period_id"
          @update:model-value="prefillFromEmployee"
          label="Period"
          placeholder="Select Period"
          required
          :disabled="isLocked || hasLines"
          :options="periodOptions"
          :error="errors.period"
          data-problem="period"
        />
        <FormSelect
          v-model="form.employee_id"
          @update:model-value="prefillFromEmployee"
          label="Employee"
          placeholder="Select Employee"
          required
          :disabled="isLocked || hasLines"
          :options="employeeOptions"
          :error="errors.employee"
          data-problem="employee"
        />
        <FormSelect
          v-model="form.subject_lookup_value_id"
          label="Subject"
          placeholder="Select Subject"
          required
          :disabled="isLocked"
          :options="appraisalSubjectOptions"
        />
        <FormSelect
          v-model="form.organization_unit_id"
          label="Unit"
          placeholder="Select Unit"
          required
          :disabled="isLocked"
          :options="unitOptions"
          :error="errors.unit"
          data-problem="unit"
        />
        <FormSelect
          v-model="form.evaluation_scheme_id"
          label="Scheme"
          placeholder="Select Scheme"
          required
          :disabled="isLocked || hasLines"
          :options="schemeOptions"
          :error="errors.scheme"
          data-problem="scheme"
        />
        <FormSelect
          v-model="form.scorecard_id"
          label="Scorecard"
          placeholder="Select Scorecard"
          clearable
          :disabled="isLocked"
          :options="scorecardOptions"
        />
        <FormSelect
          v-model="form.appraiser_employee_id"
          label="Appraiser"
          placeholder="Select Appraiser"
          clearable
          :disabled="isLocked"
          :options="employeeOptions"
        />
        <FormSelect
          v-model="form.job_position_id"
          label="Position"
          placeholder="Select Position"
          clearable
          :disabled="isLocked"
          :options="positionOptions"
        />
      </div>
    </div>
    <div class="form-card">
      <div class="form-grid-3">
        <FormSelect
          v-model="form.job_grade_id"
          label="Grade"
          placeholder="Select Grade"
          clearable
          :disabled="isLocked"
          :options="gradeOptions"
        />
        <FormSelect
          v-model="form.evaluation_basis_lookup_value_id"
          label="Evaluation Basis"
          placeholder="Select Basis"
          required
          :disabled="isLocked"
          :options="evaluationBasisOptions"
        />
        <FormInput
          v-model="form.months_in_service"
          type="number"
          label="Service Months"
          :error="errors.months"
          data-problem="months"
          :disabled="isLocked"
          :hint="`Minimum qualifying months: ${frameworkPolicy.min_service_months}`"
        />
        <FormSelect
          v-if="needsCarryForward"
          v-model="form.carried_from_appraisal_id"
          label="Carried Appraisal"
          placeholder="Select Appraisal"
          required
          :disabled="isLocked"
          :options="priorAppraisalOptions"
          :error="errors.carried_from"
          data-problem="carried_from"
        />
        <FormInput
          v-if="isTransferredIn"
          v-model="form.external_result_note"
          label="Previous Institution Note"
          :disabled="isLocked"
        />
        <FormSelect
          v-if="isWindowClosed"
          v-model="form.evaluation_extension_request_id"
          label="Approved Extension"
          placeholder="Select Extension"
          required
          :disabled="isLocked"
          :options="extensionOptions"
          :error="errors.extension"
          data-problem="extension"
        />
      </div>
      <FormCheckboxCard
        v-model="form.is_distribution_exception"
        label="Release Outside Distribution Guide"
        description="Needs an approver and a written justification."
        :disabled="isLocked"
      >
        <div class="form-grid-3">
          <FormSelect
            v-model="form.distribution_exception_approved_by_employee_id"
            label="Exception Approver"
            placeholder="Select Approver"
            required
            :disabled="isLocked"
            :options="employeeOptions"
            :error="errors.dist_approver"
            data-problem="dist_approver"
          />
          <div class="span-2">
            <FormInput
              v-model="form.distribution_exception_reason"
              label="Justification"
              required
              :disabled="isLocked"
              :error="errors.dist_reason"
              data-problem="dist_reason"
            />
          </div>
        </div>
      </FormCheckboxCard>
    </div>
    <BaseCollapsible
      title="Signed Appraisal Sheet"
      chevron-position="inline"
      :default-open="false"
      radius="lg"
    >
      <FormFileUpload
        v-model="form.signed_sheet_attachments"
        :disabled="isLocked"
        accept=".pdf,.jpg,.png"
      />
      <template v-if="form.signed_sheet_attachments.length > 0" #header-right>
        <span class="file-count-note tabular-nums">{{ form.signed_sheet_attachments.length }} files</span>
      </template>
    </BaseCollapsible>
    <BaseCollapsible
      title="Appraiser Notes"
      chevron-position="inline"
      :default-open="false"
      radius="lg"
    >
      <div class="notes-stack">
        <FormRichText
          v-model="form.appraiser_summary"
          :max-length="5000"
          :disabled="isLocked"
        />
        <FormRichText
          v-model="form.improvement_note"
          :max-length="5000"
          :disabled="isLocked"
        />
      </div>
    </BaseCollapsible>
  </div>
</template>

<style scoped>
.create-page {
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

.form-card {
  background: var(--alias-color-background-surface-elevated);
  border: 1px solid var(--alias-color-border-subtle);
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
  align-items: start;
}

.span-2 {
  grid-column: span 2;
}

.notes-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.file-count-note {
  color: var(--alias-color-text-tertiary);
  font-size: var(--qmt-font-size-xs);
}

@media (max-width: 960px) {
  .form-grid-3 {
    grid-template-columns: 1fr;
  }

  .span-2 {
    grid-column: span 1;
  }
}
</style>
