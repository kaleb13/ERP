<script setup lang="ts">
import { computed, reactive, ref, watch, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormEntitySelect from '../../components/common/forms/FormEntitySelect.vue';
import FormFileUpload, { type UploadedDocumentFile } from '../../components/common/forms/FormFileUpload.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import {
  specialCasesStore,
  needsPreviousOffice,
  isLeaveCase,
  isMovementCase,
  getLeaveRequestOptions,
  getMovementOptions,
  getWorkflowOptions,
  isDuplicateCase,
  nextCaseId,
  nextCaseCode,
  caseTypeOptions,
  treatmentOptions,
  exceptionEntityOptions,
  getExceptionPeriodOptions,
  getExceptionEmployeeOptions,
  isOptionListed,
  checkDecimalField,
  parseDecimalField,
  checkCaseDates,
  type SpecialCaseType,
  type CaseTreatment,
  serviceMonthsHint
} from './evaluationExceptionData';
import { currentEmployeeId } from './evaluationSharedData';
import { getSpecialCaseLockInfo } from './pmsReferenceGuards';
import { recordPmsActivityChange } from './pmsActivityLogData';
import { fieldProblems, useProblemChecklist } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const recordId = computed(() => route.params.id ? Number(route.params.id) : null);
const isEdit = computed(() => recordId.value !== null && Number.isFinite(recordId.value));
const existing = computed(() =>
  isEdit.value
    ? specialCasesStore.value.find((specialCase) => specialCase.id === recordId.value) ?? null
    : null
);

const lockInfo = computed(() =>
  existing.value ? getSpecialCaseLockInfo(existing.value.id) : { locked: false, reason: '' }
);
const isLocked = computed(() => lockInfo.value.locked);

const isSaved = ref(false);
const isDraft = ref(false);
const isHydrating = ref(false);

const form = reactive({
  entity_id: '',
  employee_id: '',
  performance_period_id: '',
  case_type_lookup_value_id: '',
  start_date: '',
  end_date: '',
  absence_days: '',
  qualifying_service_months: '',
  treatment_lookup_value_id: '',
  previous_entity_id: '',
  previous_result_score: '',
  previous_result_reference: '',
  leave_request_id: '',
  employee_movement_id: '',
  workflow_id: '',
  evidence_note: '',
  applied_rule_note: '',
  evidence_attachments: [] as UploadedDocumentFile[]
});

const errors = reactive<Record<string, string>>({});
const requiresPreviousOffice = computed(() =>
needsPreviousOffice(form.case_type_lookup_value_id, form.treatment_lookup_value_id)
);
const requiresLeave = computed(() => isLeaveCase(form.case_type_lookup_value_id));
const requiresMovement = computed(() => isMovementCase(form.case_type_lookup_value_id));

watch(requiresPreviousOffice, (next) => {
  if (!next && !isHydrating.value) {
    form.previous_entity_id = '';
    form.previous_result_score = '';
    form.previous_result_reference = '';
  }
});

watch(requiresLeave, (next) => {
  if (!next && !isHydrating.value) {
    form.leave_request_id = '';
  }
});

watch(requiresMovement, (next) => {
  if (!next && !isHydrating.value) {
    form.employee_movement_id = '';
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
  captureState: () => ({ ...form, evidence_attachments: [...form.evidence_attachments] }),
  restoreState: (row) => {
    Object.assign(form, row, { evidence_attachments: [...row.evidence_attachments] });
    clearErrors();
  }
});

onMounted(() => {
  if (isEdit.value && !existing.value) {
    toast.error('Special Case Not Found', 'It may have been deleted.');
    router.replace('/pms/evaluation-exceptions');
    return;
  }
  isHydrating.value = true;
  if (isEdit.value && existing.value) {
    const current = existing.value;
    form.entity_id = String(current.entity_id);
    form.employee_id = String(current.employee_id);
    form.performance_period_id = String(current.performance_period_id);
    form.case_type_lookup_value_id = current.case_type_lookup_value_id;
    form.start_date = current.start_date;
    form.end_date = current.end_date || '';
    form.absence_days = current.absence_days !== null ? String(current.absence_days) : '';
    form.qualifying_service_months =
      current.qualifying_service_months !== null
        ? String(current.qualifying_service_months)
        : '';
    form.treatment_lookup_value_id = current.treatment_lookup_value_id;
    form.previous_entity_id = current.previous_entity_id ? String(current.previous_entity_id) : '';
    form.previous_result_score =
      current.previous_result_score !== null
        ? String(current.previous_result_score)
        : '';
    form.previous_result_reference = current.previous_result_reference || '';
    form.leave_request_id = current.leave_request_id ? String(current.leave_request_id) : '';
    form.employee_movement_id = current.employee_movement_id ? String(current.employee_movement_id) : '';
    form.workflow_id = current.workflow_id ? String(current.workflow_id) : '';
    form.evidence_note = current.evidence_note || '';
    form.applied_rule_note = current.applied_rule_note || '';
    form.evidence_attachments = [...current.evidence_attachments];
    isSaved.value = true;
    captureBaseline();
  } else {
    form.entity_id = String(route.query.entity_id ?? '');
    form.employee_id = String(route.query.employee_id ?? '');
    form.performance_period_id = String(route.query.performance_period_id ?? '');
    form.case_type_lookup_value_id = String(route.query.case_type_lookup_value_id ?? '');
    form.start_date = String(route.query.start_date ?? '');
    form.end_date = String(route.query.end_date ?? '');
    form.absence_days = String(route.query.absence_days ?? '');
    form.qualifying_service_months = String(route.query.qualifying_service_months ?? '');
    form.treatment_lookup_value_id = String(route.query.treatment_lookup_value_id ?? '');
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

const breadcrumbs = computed(() => {
  return [
    { label: 'Evaluation Exceptions', to: '/pms/evaluation-exceptions' },
    {
      label: isEdit.value ? existing.value?.code || 'Edit Special Case' : 'Create Special Case'
    }
  ];
});

// A saved value stays listed while the entity is unchanged, even if it would no longer be offered.
const keepSaved = (value: number | null | undefined) =>
  existing.value && String(existing.value.entity_id) === form.entity_id ? value : null;

const employeeOptions = computed(() =>
  getExceptionEmployeeOptions(form.entity_id, keepSaved(existing.value?.employee_id))
);
const periodOptions = computed(() =>
  getExceptionPeriodOptions(form.entity_id, keepSaved(existing.value?.performance_period_id))
);

const serviceHint = computed(() => serviceMonthsHint(form.performance_period_id, form.qualifying_service_months));

const leaveOptions = computed(() =>
getLeaveRequestOptions(form.employee_id ? Number(form.employee_id) : null)
);
const movementOptions = computed(() =>
getMovementOptions(form.employee_id ? Number(form.employee_id) : null)
);
const workflowOptions = computed(() => getWorkflowOptions());

/** Entity changed: keep what still belongs to it, clear only what no longer applies. */
function onEntityChange() {
  if (isHydrating.value) {
    return;
  }
  if (!isOptionListed(employeeOptions.value, form.employee_id)) form.employee_id = '';
  if (!isOptionListed(periodOptions.value, form.performance_period_id)) form.performance_period_id = '';
}

// Leave and movement records belong to one employee: drop them when the employee changes.
watch(() => form.employee_id, () => {
  if (isHydrating.value) {
    return;
  }
  if (!isOptionListed(leaveOptions.value, form.leave_request_id)) form.leave_request_id = '';
  if (!isOptionListed(movementOptions.value, form.employee_movement_id)) form.employee_movement_id = '';
});

function clearForm() {
  if (isEdit.value && canUndo.value) {
    undoChanges();
    return;
  }
  form.employee_id = '';
  form.performance_period_id = '';
  form.case_type_lookup_value_id = '';
  form.start_date = '';
  form.end_date = '';
  form.absence_days = '';
  form.qualifying_service_months = '';
  form.treatment_lookup_value_id = '';
  form.previous_entity_id = '';
  form.previous_result_score = '';
  form.previous_result_reference = '';
  form.leave_request_id = '';
  form.employee_movement_id = '';
  form.workflow_id = '';
  form.evidence_note = '';
  form.applied_rule_note = '';
  form.evidence_attachments = [];
  isSaved.value = false;
  clearErrors();
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectErrors(): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.entity_id) {
    errors.entity_id = 'Entity is required.';
  }
  if (!form.employee_id) {
    errors.employee_id = 'Employee is required.';
  }
  if (!form.performance_period_id) {
    errors.performance_period_id = 'Period is required.';
  }
  if (!form.case_type_lookup_value_id) {
    errors.case_type = 'Condition is required.';
  }
  if (!form.start_date) {
    errors.start_date = 'Start date is required.';
  }
  if (!form.treatment_lookup_value_id) {
    errors.treatment = 'Treatment is required.';
  }
  const dateErrors = checkCaseDates(form.performance_period_id, form.start_date, form.end_date);
  if (dateErrors.start_date && !errors.start_date) errors.start_date = dateErrors.start_date;
  if (dateErrors.end_date) errors.end_date = dateErrors.end_date;
  const absenceError = checkDecimalField(form.absence_days, 'Absence days', 5, 1);
  if (absenceError) errors.absence_days = absenceError;
  const monthsError = checkDecimalField(form.qualifying_service_months, 'Service months', 3, 1);
  if (monthsError) errors.qualifying_service_months = monthsError;
  if (requiresPreviousOffice.value) {
    if (!form.previous_entity_id) {
      errors.previous_entity_id = 'Previous entity is required.';
    }
    if (String(form.previous_result_score).trim() === '') {
      errors.previous_result_score = 'Previous score is required.';
    } else {
      const scoreError = checkDecimalField(form.previous_result_score, 'Previous score', 4, 2);
      if (scoreError) errors.previous_result_score = scoreError;
    }
    if (!form.previous_result_reference.trim()) {
      errors.previous_result_reference = 'Previous reference is required.';
    }
  }
  if (
    form.employee_id
    && form.performance_period_id
    && form.case_type_lookup_value_id
    && form.start_date
    && isDuplicateCase(Number(form.employee_id), Number(form.performance_period_id), form.case_type_lookup_value_id, form.start_date, recordId.value)
  ) {
    errors.start_date = 'A case with this employee, period, condition and start date already exists.';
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
  if (isLocked.value || !validate()) {
    return;
  }
  const performancePeriodId = Number(form.performance_period_id);
  const absenceDays = parseDecimalField(form.absence_days, 1);
  const qualifyingServiceMonths = parseDecimalField(form.qualifying_service_months, 1);
  const previousScore = requiresPreviousOffice.value ? parseDecimalField(form.previous_result_score, 2) : null;
  if (isEdit.value && existing.value) {
    const current = existing.value;
    current.entity_id = Number(form.entity_id);
    current.employee_id = Number(form.employee_id);
    current.performance_period_id = performancePeriodId;
    current.case_type_lookup_value_id = form.case_type_lookup_value_id as SpecialCaseType;
    current.start_date = form.start_date;
    current.end_date = form.end_date || null;
    current.absence_days = absenceDays;
    current.qualifying_service_months = qualifyingServiceMonths;
    current.treatment_lookup_value_id = form.treatment_lookup_value_id as CaseTreatment;
    current.previous_entity_id = requiresPreviousOffice.value ? Number(form.previous_entity_id) : null;
    current.previous_result_score = previousScore;
    current.previous_result_reference =
      requiresPreviousOffice.value
        ? form.previous_result_reference.trim()
        : null;
    current.leave_request_id =
      requiresLeave.value && form.leave_request_id
        ? Number(form.leave_request_id)
        : null;
    current.employee_movement_id =
      requiresMovement.value && form.employee_movement_id
        ? Number(form.employee_movement_id)
        : null;
    current.workflow_id = form.workflow_id ? Number(form.workflow_id) : null;
    current.evidence_note = form.evidence_note.trim() || null;
    current.applied_rule_note = form.applied_rule_note.trim() || null;
    current.evidence_attachments = [...form.evidence_attachments];
    recordPmsActivityChange({
      entityKind: 'special_case',
      recordId: current.id,
      action: `updated special case ${current.code}`,
      category: 'edit'
    });
    isSaved.value = true;
    toast.success('Case Updated', `${current.code} saved.`);
  } else {
    const caseId = nextCaseId();
    const caseCode = nextCaseCode(performancePeriodId);
    specialCasesStore.value.unshift({
      id: caseId,
      uuid: `psc-${caseId}`,
      code: caseCode,
      entity_id: Number(form.entity_id),
      employee_id: Number(form.employee_id),
      performance_period_id: performancePeriodId,
      case_type_lookup_value_id: form.case_type_lookup_value_id as SpecialCaseType,
      case_state_lookup_value_id: 'registered',
      start_date: form.start_date,
      end_date: form.end_date || null,
      absence_days: absenceDays,
      qualifying_service_months: qualifyingServiceMonths,
      treatment_lookup_value_id: form.treatment_lookup_value_id as CaseTreatment,
      previous_entity_id: requiresPreviousOffice.value ? Number(form.previous_entity_id) : null,
      previous_result_score: previousScore,
      previous_result_reference: requiresPreviousOffice.value ? form.previous_result_reference.trim() : null,
      leave_request_id: requiresLeave.value && form.leave_request_id ? Number(form.leave_request_id) : null,
      employee_movement_id: requiresMovement.value && form.employee_movement_id ? Number(form.employee_movement_id) : null,
      evidence_note: form.evidence_note.trim() || null,
      applied_rule_note: form.applied_rule_note.trim() || null,
      registered_by_employee_id: currentEmployeeId.value,
      decided_by_employee_id: null,
      decided_at: null,
      workflow_id: form.workflow_id ? Number(form.workflow_id) : null,
      evidence_attachments: [...form.evidence_attachments],
      user_id: currentEmployeeId.value,
      state: 'active'
    });
    recordPmsActivityChange({
      entityKind: 'special_case',
      recordId: caseId,
      action: `registered special case ${caseCode}`,
      category: 'edit'
    });
    isSaved.value = true;
    toast.success('Special Case Registered', `${caseCode} saved.`);
  }
  router.push('/pms/evaluation-exceptions');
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
        title="Read-Only Case"
        :description="lockInfo.reason"
      />
      <div class="form-grid-3">
        <FormEntitySelect
          v-model="form.entity_id"
          :options="exceptionEntityOptions"
          @update:model-value="onEntityChange"
          label="Entity"
          placeholder="Select Entity"
          required
          :disabled="isLocked"
          :error="errors.entity_id"
          data-problem="entity_id"
        />
        <FormSelect
          v-model="form.employee_id"
          label="Employee"
          placeholder="Select Employee"
          required
          :disabled="isLocked"
          :options="employeeOptions"
          :error="errors.employee_id"
          data-problem="employee_id"
        />
        <FormSelect
          v-model="form.performance_period_id"
          label="Period"
          placeholder="Select Period"
          required
          :disabled="isLocked"
          :options="periodOptions"
          :error="errors.performance_period_id"
          data-problem="performance_period_id"
        />
        <FormSelect
          v-model="form.case_type_lookup_value_id"
          label="Condition"
          placeholder="Select Condition"
          required
          :disabled="isLocked"
          :options="caseTypeOptions"
          :error="errors.case_type"
          data-problem="case_type"
        />
        <FormInput
          v-model="form.start_date"
          type="date"
          label="Start Date"
          required
          :disabled="isLocked"
          :error="errors.start_date"
          data-problem="start_date"
        />
        <FormInput
          v-model="form.end_date"
          type="date"
          label="End Date"
          hint="Leave blank if still running."
          :disabled="isLocked"
          :error="errors.end_date"
          data-problem="end_date"
        />
        <FormInput
          v-model="form.absence_days"
          type="number"
          label="Absence Days"
          :disabled="isLocked"
          :error="errors.absence_days"
          data-problem="absence_days"
        />
        <FormInput
          v-model="form.qualifying_service_months"
          type="number"
          label="Service Months"
          :hint="serviceHint"
          :disabled="isLocked"
          :error="errors.qualifying_service_months"
          data-problem="qualifying_service_months"
        />
        <FormSelect
          v-model="form.treatment_lookup_value_id"
          label="Treatment"
          placeholder="Select Treatment"
          required
          :disabled="isLocked"
          :options="treatmentOptions"
          :error="errors.treatment"
          data-problem="treatment"
        />
      </div>
    </div>
    <div class="form-card">
      <div class="form-grid-3">
        <FormEntitySelect
          v-if="requiresPreviousOffice"
          v-model="form.previous_entity_id"
          :options="exceptionEntityOptions"
          label="Previous Entity"
          placeholder="Select Entity"
          required
          ignore-permission-lock
          :disabled="isLocked"
          :error="errors.previous_entity_id"
          data-problem="previous_entity_id"
        />
        <FormInput
          v-if="requiresPreviousOffice"
          v-model="form.previous_result_score"
          type="number"
          label="Previous Score"
          required
          :disabled="isLocked"
          :error="errors.previous_result_score"
          data-problem="previous_result_score"
        />
        <FormInput
          v-if="requiresPreviousOffice"
          v-model="form.previous_result_reference"
          label="Previous Reference"
          required
          :disabled="isLocked"
          :error="errors.previous_result_reference"
          data-problem="previous_result_reference"
        />
        <FormSelect
          v-if="requiresLeave"
          v-model="form.leave_request_id"
          label="Approved Leave"
          placeholder="Select Leave"
          clearable
          :disabled="isLocked"
          :options="leaveOptions"
          hint="Reference only; leave is approved in HR."
        />
        <FormSelect
          v-if="requiresMovement"
          v-model="form.employee_movement_id"
          label="Staff Movement"
          placeholder="Select Movement"
          clearable
          :disabled="isLocked"
          :options="movementOptions"
        />
        <FormSelect
          v-model="form.workflow_id"
          label="Approval Workflow"
          placeholder="Select Workflow"
          clearable
          :disabled="isLocked"
          :options="workflowOptions"
        />
      </div>
    </div>
    <BaseCollapsible
      title="Supporting Attachments"
      chevron-position="inline"
      :default-open="false"
      radius="lg"
    >
      <FormFileUpload
        v-model="form.evidence_attachments"
        :disabled="isLocked"
        accept=".pdf,.jpg,.png"
      />
      <template v-if="form.evidence_attachments.length > 0" #header-right>
        <span class="file-count-note tabular-nums">{{ form.evidence_attachments.length }} files</span>
      </template>
    </BaseCollapsible>
    <BaseCollapsible
      title="Notes"
      chevron-position="inline"
      :default-open="false"
      radius="lg"
    >
      <div class="notes-stack">
        <FormRichText
          v-model="form.evidence_note"
          label="Evidence Note"
          :max-length="5000"
          :disabled="isLocked"
        />
        <FormRichText
          v-model="form.applied_rule_note"
          label="Applied Rule Note"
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
}
</style>
