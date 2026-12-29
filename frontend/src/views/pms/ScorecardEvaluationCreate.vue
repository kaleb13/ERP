<script setup lang="ts">
import { computed, reactive, ref, watch, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormEntitySelect from '../../components/common/forms/FormEntitySelect.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate, todayIso } from '../../utils/dateFormat';
import { isEvaluationWindowClosed, getActiveExtensions, exceptionEntityOptions } from './evaluationExceptionData';
import { findPeriod, currentEmployeeId } from './evaluationSharedData';
import { getScorecardEvaluationLockInfo } from './pmsReferenceGuards';
import { recordPmsActivityChange } from './pmsActivityLogData';
import {
  scorecardEvaluationsStore,
  findScorecard,
  getAgreementStatus,
  isDuplicateEvaluation,
  seedEvaluationLines,
  nextEvaluationId,
  nextEvaluationCode,
  hasEvaluationLines,
  getEvaluationScorecardOptions,
  getEvaluationPeriodOptions,
  getEvaluationSchemeOptions,
  getEvaluationCommitteeOptions,
  getEvaluationEmployeeOptions,
  getEvaluationTemplateOptions,
  isEvaluationOptionListed,
  type ScorecardEvaluation
} from './scorecardEvaluationData';
import { fieldProblems, useProblemChecklist } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const recordId = computed(() => route.params.id ? Number(route.params.id) : null);
const isEdit = computed(() => recordId.value !== null && Number.isFinite(recordId.value));
const existing = computed(() =>
  isEdit.value
    ? scorecardEvaluationsStore.value.find((scorecardEvaluation) => scorecardEvaluation.id === recordId.value) ?? null
    : null
);
const lockInfo = computed(() =>
  existing.value ? getScorecardEvaluationLockInfo(existing.value.id) : { locked: false, reason: '' }
);
const isLocked = computed(() => lockInfo.value.locked);
// Once measure or component rows exist they belong to that scorecard and scheme.
const hasLines = computed(() => !!existing.value && hasEvaluationLines(existing.value.id));
const linesHint = computed(() => hasLines.value ? 'Fixed once the result is computed.' : '');
const isSaved = ref(false);
const isDraft = ref(false);
const isHydrating = ref(false);

const form = reactive({
  entity_id: '',
  scorecard_id: '',
  performance_period_id: '',
  evaluation_scheme_id: '',
  committee_id: '',
  performance_form_template_id: '',
  evaluation_extension_request_id: '',
  agreement_exception_approved_by_employee_id: '',
  agreement_exception_reason: '',
  summary: ''
});

const errors = reactive<Record<string, string>>({});
const scorecard = computed(() => form.scorecard_id ? findScorecard(Number(form.scorecard_id)) : null);
const agreementStatus = computed(() =>
  form.scorecard_id
    ? getAgreementStatus(Number(form.scorecard_id))
    : { requiresAgreement: false, hasSignedAgreement: true, agreementCode: null }
);
const needsAgreementException = computed(() =>
agreementStatus.value.requiresAgreement && !agreementStatus.value.hasSignedAgreement
);
const isWindowClosed = computed(() =>
form.performance_period_id ? isEvaluationWindowClosed(Number(form.performance_period_id)) : false
);

const extensionOptions = computed(() =>
  form.performance_period_id ? getActiveExtensions(Number(form.performance_period_id), scorecard.value?.organization_unit_id, scorecard.value?.employee_id).map((activeExtension) => ({ value: String(activeExtension.id), label: `${activeExtension.code} · Granted until ${activeExtension.granted_until ? formatDisplayDate(activeExtension.granted_until) : '—'}` })) : []
);

watch(needsAgreementException, (next) => {
  if (!next && !isHydrating.value) {
    form.agreement_exception_reason = '';
    form.agreement_exception_approved_by_employee_id = '';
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
  captureState: () => ({ ...form }),
  restoreState: (row) => {
    Object.assign(form, row);
    clearErrors();
  }
});

onMounted(() => {
  isHydrating.value = true;
  if (isEdit.value && !existing.value) {
    toast.error('Evaluation Not Found', 'The scorecard evaluation you tried to edit no longer exists.');
    router.replace('/pms/scorecard-evaluations');
    return;
  }
  if (isEdit.value && existing.value) {
    const current = existing.value;
    form.entity_id = String(current.entity_id);
    form.scorecard_id = String(current.scorecard_id);
    form.performance_period_id = String(current.performance_period_id);
    form.evaluation_scheme_id = String(current.evaluation_scheme_id);
    form.committee_id = current.committee_id ? String(current.committee_id) : '';
    form.performance_form_template_id =
      current.performance_form_template_id
        ? String(current.performance_form_template_id)
        : '';
    form.evaluation_extension_request_id =
      current.evaluation_extension_request_id
        ? String(current.evaluation_extension_request_id)
        : '';
    form.agreement_exception_approved_by_employee_id =
      current.agreement_exception_approved_by_employee_id
        ? String(current.agreement_exception_approved_by_employee_id)
        : '';
    form.agreement_exception_reason = current.agreement_exception_reason || '';
    form.summary = current.summary || '';
    isDraft.value = current.evaluation_state_lookup_value_id === 'draft';
    isSaved.value = true;
    captureBaseline();
  } else {
    form.entity_id = String(route.query.entity_id ?? '');
    form.scorecard_id = String(route.query.scorecard_id ?? '');
    form.performance_period_id = String(route.query.performance_period_id ?? '');
    form.evaluation_scheme_id = String(route.query.evaluation_scheme_id ?? '');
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
    { label: 'Scorecard Evaluations', to: '/pms/scorecard-evaluations' },
    {
      label: isEdit.value ? existing.value?.code || 'Edit Evaluation' : 'Create Scorecard Evaluation'
    }
  ];
});

// A value saved on the record stays listed while the entity is unchanged.
const keepSaved = (value: number | null | undefined) =>
  existing.value && String(existing.value.entity_id) === form.entity_id ? value : null;

const scorecardOptions = computed(() =>
  getEvaluationScorecardOptions(form.entity_id, keepSaved(existing.value?.scorecard_id))
);
const periodOptions = computed(() =>
  getEvaluationPeriodOptions(form.entity_id, keepSaved(existing.value?.performance_period_id))
);
const schemeOptions = computed(() =>
  getEvaluationSchemeOptions(form.entity_id, form.scorecard_id, keepSaved(existing.value?.evaluation_scheme_id))
);
const committeeOptions = computed(() =>
  getEvaluationCommitteeOptions(form.entity_id, keepSaved(existing.value?.committee_id))
);
const templateOptions = computed(() => getEvaluationTemplateOptions());
const employeeOptions = computed(() =>
  getEvaluationEmployeeOptions(form.entity_id, keepSaved(existing.value?.agreement_exception_approved_by_employee_id))
);

/** Drops selections the new entity or scorecard no longer offers. */
function clearUnlisted() {
  if (!isEvaluationOptionListed(scorecardOptions.value, form.scorecard_id)) form.scorecard_id = '';
  if (!isEvaluationOptionListed(periodOptions.value, form.performance_period_id)) form.performance_period_id = '';
  if (!isEvaluationOptionListed(schemeOptions.value, form.evaluation_scheme_id)) form.evaluation_scheme_id = '';
  if (!isEvaluationOptionListed(committeeOptions.value, form.committee_id)) form.committee_id = '';
  if (!isEvaluationOptionListed(employeeOptions.value, form.agreement_exception_approved_by_employee_id)) {
    form.agreement_exception_approved_by_employee_id = '';
  }
  if (!isEvaluationOptionListed(extensionOptions.value, form.evaluation_extension_request_id)) {
    form.evaluation_extension_request_id = '';
  }
}

function onEntityChange() {
  if (!isHydrating.value) clearUnlisted();
}

function onScorecardChange(scorecardId: string|number|null) {
  if (isHydrating.value) {
    return;
  }
  const scorecard2 = findScorecard(Number(scorecardId));
  if (scorecard2) {
    form.performance_period_id = String(scorecard2.performance_period_id);
    if (scorecard2.evaluation_scheme_id) {
      form.evaluation_scheme_id = String(scorecard2.evaluation_scheme_id);
    }
    if (scorecard2.performance_form_template_id) {
      form.performance_form_template_id = String(scorecard2.performance_form_template_id);
    }
  }
  clearUnlisted();
}

function clearForm() {
  if (isEdit.value && canUndo.value) {
    undoChanges();
    return;
  }
  form.scorecard_id = '';
  form.performance_period_id = '';
  form.evaluation_scheme_id = '';
  form.committee_id = '';
  form.performance_form_template_id = '';
  form.evaluation_extension_request_id = '';
  form.agreement_exception_approved_by_employee_id = '';
  form.agreement_exception_reason = '';
  form.summary = '';
  isSaved.value = false;
  clearErrors();
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectErrors(): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.entity_id) {
    errors.entity_id = 'Entity is required.';
  }
  if (!form.scorecard_id) {
    errors.scorecard_id = 'Scorecard is required.';
  }
  if (!form.performance_period_id) {
    errors.period = 'Period is required.';
  }
  if (!form.evaluation_scheme_id) {
    errors.scheme = 'Scheme is required.';
  } else if (!isEvaluationOptionListed(schemeOptions.value, form.evaluation_scheme_id)) {
    errors.scheme = 'This scheme does not fit the selected scorecard.';
  }
  if (form.performance_period_id && !findPeriod(Number(form.performance_period_id))?.performance_framework_id) {
    errors.period = 'This period has no framework, so its result cannot be computed.';
  }
  if (
    form.scorecard_id
    && form.performance_period_id
    && isDuplicateEvaluation(Number(form.scorecard_id), Number(form.performance_period_id), recordId.value)
  ) {
    errors.scorecard_id = 'An evaluation already exists for this scorecard and period.';
    errors.period = 'Choose another period or open the existing evaluation.';
  }
  if (isWindowClosed.value && !form.evaluation_extension_request_id) {
    errors.extension = 'Evaluation due date has passed; select an approved extension request covering this scope.';
  }
  if (needsAgreementException.value) {
    if (!form.agreement_exception_approved_by_employee_id) {
      errors.agreement_approver = 'Exception approver is required.';
    }
    if (!form.agreement_exception_reason.replace(/<[^>]*>/g, '').trim()) {
      errors.agreement_reason = 'Unsigned agreement exception reason is required.';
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

/** The save that last failed, so the checklist offers the same one again. */
const lastCompute = ref(false);

function save(computeNow: boolean) {
  lastCompute.value = computeNow;
  if (isLocked.value) {
    toast.error('Evaluation Is Read-Only', lockInfo.value.reason);
    return;
  }
  if (!validate()) {
    return;
  }
  const performancePeriodId = Number(form.performance_period_id);
  const period = findPeriod(performancePeriodId);
  if (!period) {
    return;
  }
  if (isEdit.value && existing.value) {
    const current = existing.value;
    current.entity_id = Number(form.entity_id);
    current.scorecard_id = Number(form.scorecard_id);
    current.performance_period_id = performancePeriodId;
    current.performance_framework_id = period.performance_framework_id;
    current.evaluation_scheme_id = Number(form.evaluation_scheme_id);
    current.committee_id = form.committee_id ? Number(form.committee_id) : null;
    current.performance_form_template_id =
      form.performance_form_template_id
        ? Number(form.performance_form_template_id)
        : null;
    current.evaluation_extension_request_id =
      form.evaluation_extension_request_id
        ? Number(form.evaluation_extension_request_id)
        : null;
    current.agreement_exception_reason =
      needsAgreementException.value
        ? form.agreement_exception_reason.trim()
        : null;
    current.agreement_exception_approved_by_employee_id =
      needsAgreementException.value && form.agreement_exception_approved_by_employee_id
        ? Number(form.agreement_exception_approved_by_employee_id)
        : null;
    current.agreement_exception_approved_at = needsAgreementException.value ? todayIso() : null;
    current.summary = form.summary.trim() || null;
    if (computeNow) {
      current.evaluation_state_lookup_value_id = 'computed';
      seedEvaluationLines(current);
    }
    recordPmsActivityChange({
      entityKind: 'scorecard_evaluation',
      recordId: current.id,
      action: computeNow ? `recomputed scorecard evaluation ${current.code}` : `updated evaluation configuration on ${current.code}`,
      category: computeNow ? 'status' : 'edit'
    });
    isSaved.value = true;
    toast.success('Evaluation Updated', `${current.code} saved.`);
  } else {
    const evaluationId = nextEvaluationId();
    const evaluationCode = nextEvaluationCode(performancePeriodId);
    const record: ScorecardEvaluation = {
      id: evaluationId,
      uuid: `sev-${evaluationId}`,
      code: evaluationCode,
      entity_id: Number(form.entity_id),
      scorecard_id: Number(form.scorecard_id),
      performance_period_id: performancePeriodId,
      evaluation_scheme_id: Number(form.evaluation_scheme_id),
      evaluation_state_lookup_value_id: 'draft',
      plan_score: null,
      total_score: null,
      rating_level_id: null,
      summary: form.summary.trim() || null,
      verified_by_employee_id: null,
      verified_at: null,
      approved_by_employee_id: null,
      committee_id: form.committee_id ? Number(form.committee_id) : null,
      discussed_in_review_id: null,
      evaluation_extension_request_id: form.evaluation_extension_request_id ? Number(form.evaluation_extension_request_id) : null,
      legacy_import_batch_id: null,
      performance_framework_id: period.performance_framework_id,
      performance_form_template_id: form.performance_form_template_id ? Number(form.performance_form_template_id) : null,
      agreement_exception_reason: needsAgreementException.value ? form.agreement_exception_reason.trim() : null,
      agreement_exception_approved_by_employee_id: needsAgreementException.value
        && form.agreement_exception_approved_by_employee_id ? Number(form.agreement_exception_approved_by_employee_id) : null,
      agreement_exception_approved_at: needsAgreementException.value ? todayIso() : null,
      workflow_id: null,
      approved_at: null,
      user_id: currentEmployeeId.value,
      state: 'active'
    };
    scorecardEvaluationsStore.value.unshift(record);
    recordPmsActivityChange({
      entityKind: 'scorecard_evaluation',
      recordId: record.id,
      action: `created scorecard evaluation ${evaluationCode}`,
      category: 'edit'
    });
    isSaved.value = true;
    isDraft.value = true;
    toast.success('Evaluation Created', `${evaluationCode} saved as Draft.`);
  }
  router.push('/pms/scorecard-evaluations');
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
        <AppButton
          :variant="isEdit ? 'secondary-gray' : 'primary'"
          size="sm"
          :disabled="isLocked"
          @click="save(false)"
        >
          Save
        </AppButton>
        <AppButton v-if="isEdit" variant="primary" size="sm" :disabled="isLocked" @click="save(true)">
          Compute Result
        </AppButton>
      </div>
    </div>
    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      :action-label="lastCompute ? 'Compute Result' : 'Save'"
      @select="goToProblem"
      @action="save(lastCompute)"
      @close="clearProblems"
    />

    <div class="form-card">
      <BaseAlert
        v-if="isLocked"
        status="info"
        title="Read-Only Evaluation"
        :description="lockInfo.reason"
      />
      <div class="form-grid-3">
        <FormEntitySelect
          v-model="form.entity_id"
          label="Entity"
          placeholder="Select Entity"
          required
          :options="exceptionEntityOptions"
          :disabled="isLocked || hasLines"
          :hint="linesHint"
          :error="errors.entity_id"
          data-problem="entity_id"
          @update:model-value="onEntityChange"
        />
        <FormSelect
          v-model="form.scorecard_id"
          @update:model-value="onScorecardChange"
          label="Scorecard"
          placeholder="Select Scorecard"
          required
          :disabled="isLocked || hasLines"
          :hint="linesHint"
          :options="scorecardOptions"
          :error="errors.scorecard_id"
          data-problem="scorecard_id"
        />
        <FormSelect
          v-model="form.performance_period_id"
          label="Period"
          placeholder="Select Period"
          required
          :disabled="isLocked || hasLines"
          :hint="linesHint"
          :options="periodOptions"
          :error="errors.period"
          data-problem="period"
        />
        <FormSelect
          v-model="form.evaluation_scheme_id"
          label="Scheme"
          placeholder="Select Scheme"
          required
          :disabled="isLocked || hasLines"
          :hint="linesHint"
          :options="schemeOptions"
          :error="errors.scheme"
          data-problem="scheme"
        />
        <FormSelect
          v-model="form.committee_id"
          label="Committee"
          placeholder="Select Committee"
          clearable
          :disabled="isLocked"
          :options="committeeOptions"
        />
        <FormSelect
          v-model="form.performance_form_template_id"
          label="Template"
          placeholder="Select Template"
          clearable
          :disabled="isLocked"
          :options="templateOptions"
        />
      </div>
    </div>
    <div v-if="isWindowClosed || needsAgreementException" class="form-card">
      <BaseAlert
        v-if="isWindowClosed && extensionOptions.length === 0"
        status="warning"
        title="Evaluation Window Closed"
        description="The period evaluation due date has passed and no active extension covers this scope."
      >
        <template #button>
          <AppButton
            variant="secondary-gray"
            size="sm"
            @click="router.push('/pms/evaluation-exceptions?tab=extensions')"
          >
            Request Extension
          </AppButton>
        </template>
      </BaseAlert>
      <BaseAlert
        v-if="needsAgreementException"
        status="warning"
        title="No Signed Performance Agreement Found"
        description="This scorecard level requires a signed Performance Agreement. Record authorized exception details below to proceed."
      />
      <div class="form-grid-3">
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
        <FormSelect
          v-if="needsAgreementException"
          v-model="form.agreement_exception_approved_by_employee_id"
          label="Exception Approver"
          placeholder="Select Approver"
          required
          :disabled="isLocked"
          :options="employeeOptions"
          :error="errors.agreement_approver"
          data-problem="agreement_approver"
        />
      </div>
      <FormRichText
        v-if="needsAgreementException"
        v-model="form.agreement_exception_reason"
        label="Unsigned Agreement Exception Reason"
        required
        :max-length="5000"
        :disabled="isLocked"
        :error="errors.agreement_reason"
        data-problem="agreement_reason"
      />
    </div>
    <BaseCollapsible
      title="Evaluator Summary"
      chevron-position="inline"
      :default-open="false"
      radius="lg"
    >
      <FormRichText
        v-model="form.summary"
        :max-length="5000"
        :disabled="isLocked"
      />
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

@media (max-width: 960px) {
  .form-grid-3 {
    grid-template-columns: 1fr;
  }
}
</style>
