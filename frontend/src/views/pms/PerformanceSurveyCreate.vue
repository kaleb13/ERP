<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ClipboardList, Users } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseTabs from '../../components/common/navigation/BaseTabs.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormEntitySelect from '../../components/common/forms/FormEntitySelect.vue';
import FormFileUpload from '../../components/common/forms/FormFileUpload.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import PerformanceSurveyResponseLines, { type ResponseLine } from './PerformanceSurveyResponseLines.vue';
import PerformanceSurveyResponsesTab, { type SurveyResponseRow } from './PerformanceSurveyResponsesTab.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import {
  createSurvey,
  deleteResponses,
  draftScore,
  draftToRespondent,
  emptySurveyForm,
  getFirmOptions,
  getSurveyCriteriaSetOptions,
  getSurveyGroupOptions,
  getSurveyPeriodOptions,
  getSurveyUnitOptions,
  performanceSurveysStore,
  refreshSurveyTotals,
  responseToDraft,
  saveResponseDraft,
  surveyEntityOptions,
  surveyResponseDrafts,
  surveyResponsesStore,
  surveyStateLabel,
  surveyToForm,
  updateSurvey,
  validateResponseDraft,
  validateSurveyForm,
  type ResponseDraft,
  type SurveyFormValues
} from './performanceSurveyData';
import { recordPmsActivityChange } from './pmsActivityLogData';

type TextField = Exclude<keyof SurveyFormValues, 'report_attachments'>;
import { fieldProblems, focusProblemTarget, useProblemChecklist, type ChecklistProblem } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const recordId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEdit = computed(() => recordId.value !== null);
const existing = computed(() => performanceSurveysStore.value.find((survey) => survey.id === recordId.value) ?? null);
const isMissing = computed(() => isEdit.value && !existing.value);
const isFrozen = computed(() => existing.value?.survey_state_lookup_value_id === 'analysed');

const activeTab = ref<'details' | 'responses'>('details');
const isSaved = ref(false);
const isHydrating = ref(false);
const form = reactive(emptySurveyForm());
/** Response lines being edited; they are written to the store when the survey is saved. */
const lines = ref<ResponseLine[]>([]);
const linesAttempted = ref(false);
const errors = reactive<Record<string, string>>({});
/** Stored lines as they were loaded, used to find what changed. */
let loadedLines = new Map<number, string>();

/** A new survey is a draft; its status only changes later through the lifecycle actions. */
const surveyState = computed(() => existing.value?.survey_state_lookup_value_id ?? 'draft');

/** An added row that was never filled in is not a response. */
const isBlankLine = (line: ResponseLine) =>
  line.id < 0 && !line.respondent_id && !line.comment.trim() && Object.values(line.answers).every((answer) => !answer.pointId);
const filledLines = computed(() => lines.value.filter((line) => !isBlankLine(line)));

const {
  items: problemItems,
  isOpen: hasProblems,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(() => collectProblems());

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode: isEdit,
  isSaved,
  isHydrating,
  captureState: () => ({ form: { ...form }, lines: lines.value }),
  restoreState: (snapshot) => {
    Object.assign(form, snapshot.form);
    lines.value = snapshot.lines;
    linesAttempted.value = false;
    clearErrors();
  }
});

const toLine = (draft: ResponseDraft): ResponseLine => ({ ...draft, submitted_day: draft.submitted_at.slice(0, 10) });

/** The line as a response draft; the stored time is kept when the day did not change. */
const toDraft = ({ submitted_day, ...line }: ResponseLine): ResponseDraft => ({
  ...line,
  submitted_at: line.submitted_at.slice(0, 10) === submitted_day ? line.submitted_at : submitted_day
});

async function hydrate() {
  isHydrating.value = true;
  activeTab.value = 'details';
  linesAttempted.value = false;
  clearErrors();
  lines.value = [];
  Object.assign(form, emptySurveyForm());
  if (existing.value) {
    Object.assign(form, surveyToForm(existing.value));
    lines.value = surveyResponseDrafts(existing.value.id, existing.value.evaluation_criteria_set_id).map(toLine);
  } else if (!isEdit.value) {
    for (const key of Object.keys(form) as (keyof SurveyFormValues)[]) {
      const value = route.query[key];
      if (key !== 'report_attachments' && typeof value === 'string') form[key as TextField] = value;
    }
  }
  loadedLines = new Map(lines.value.map((line) => [line.id, JSON.stringify(line)]));
  isSaved.value = !!existing.value;
  captureBaseline();
  await nextTick();
  setTimeout(() => {
    isHydrating.value = false;
  }, 0);
}

hydrate();
watch(recordId, hydrate);
watch([() => JSON.stringify(form), () => JSON.stringify(filledLines.value)], () => {
  if (!isHydrating.value) isSaved.value = false;
});

const breadcrumbs = computed<BreadcrumbItem[]>(() => {
  const list = { label: 'Performance Surveys', to: '/pms/surveys' };
  if (!isEdit.value) return [list, { label: 'Create Survey' }];
  if (!existing.value) return [list, { label: 'Survey' }];
  return [list, { label: existing.value.name, to: `/pms/surveys/${existing.value.id}` }, { label: 'Edit' }];
});

// ─── Responses ──────────────────────────────────────────────────────────────

const setId = computed(() => Number(form.evaluation_criteria_set_id));
const entityId = computed(() => Number(form.entity_id));
const groupId = computed(() => (form.stakeholder_group_id ? Number(form.stakeholder_group_id) : null));
const surveyWindow = computed(() => ({ opens_at: form.opens_at || null, closes_at: form.closes_at || null }));

const hasResponses = computed(() => filledLines.value.length > 0);
/** Lines can be prepared while the survey is a draft and recorded while it is open. */
const canEditResponses = computed(
  () => (surveyState.value === 'draft' || surveyState.value === 'open') && !!setId.value && !!entityId.value
);

// Untouched rows were built for the previous criteria set or group, so start again.
watch([setId, groupId], () => {
  if (!isHydrating.value && !hasResponses.value) lines.value = [];
});

const tabs = computed(() => [
  { id: 'details', label: 'Details', icon: ClipboardList },
  { id: 'responses', label: 'Responses', icon: Users, count: filledLines.value.length }
]);

const readOnlyRows = computed<SurveyResponseRow[]>(() =>
  filledLines.value.map((line) => ({
    ...draftToRespondent(line),
    id: line.id,
    score: draftScore(line, setId.value),
    submitted_at: line.submitted_at
  }))
);

function loadDraft(id: number): ResponseDraft {
  return responseToDraft(surveyResponsesStore.value.find((response) => response.id === id)!, setId.value);
}

const isChanged = (line: ResponseLine) => loadedLines.get(line.id) !== JSON.stringify(line);

// ─── Fields ─────────────────────────────────────────────────────────────────

const periodOptions = computed(() => getSurveyPeriodOptions(entityId.value));
const criteriaSetOptions = computed(() => getSurveyCriteriaSetOptions(entityId.value));
const unitOptions = computed(() => getSurveyUnitOptions(entityId.value));
const groupOptions = computed(() => getSurveyGroupOptions(entityId.value));
const firmOptions = getFirmOptions();

/** Recorded answers belong to this entity, criteria set and group, so those are fixed once answers exist. */
const lockHint = computed(() => (hasResponses.value && !isFrozen.value ? 'Fixed once responses are recorded.' : ''));

function clearErrors() {
  Object.keys(errors).forEach((key) => delete errors[key]);
  clearProblems();
}

function onEntityChange() {
  delete errors.entity_id;
  if (isHydrating.value) return;
  form.performance_period_id = '';
  form.evaluation_criteria_set_id = '';
  form.organization_unit_id = '';
  form.stakeholder_group_id = '';
}

function clearForm() {
  Object.assign(form, emptySurveyForm());
  lines.value = [];
  linesAttempted.value = false;
  clearErrors();
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectProblems(): ChecklistProblem[] {
  const problems = fieldProblems(validateSurveyForm(form) as Record<string, string>, () => {
    activeTab.value = 'details';
  });
  if (!canEditResponses.value) return problems;
  lines.value.forEach((line, index) => {
    if (isBlankLine(line) || !isChanged(line)) return;
    const details = Object.values(validateResponseDraft(toDraft(line), setId.value, surveyWindow.value))
      .map((text) => (text.charAt(0).toLowerCase() + text.slice(1)).replace(/\.$/, ''))
      .join('; ');
    if (!details) return;
    problems.push({
      id: `response-${line.id}`,
      text: `Response ${index + 1}: ${details}.`,
      go: () => {
        activeTab.value = 'responses';
        focusProblemTarget('[data-problem="responses"]');
      }
    });
  });
  return problems;
}

function validate(): boolean {
  clearErrors();
  Object.assign(errors, validateSurveyForm(form));
  linesAttempted.value = true;
  if (checkProblems()) return true;
  activeTab.value = Object.keys(errors).length > 0 ? 'details' : 'responses';
  return false;
}

function save() {
  if (isFrozen.value || isMissing.value || !validate()) return;
  const survey = existing.value ?? createSurvey(form);
  if (existing.value) updateSurvey(survey, form);

  const kept = new Set(filledLines.value.map((line) => line.id));
  const removed = [...loadedLines.keys()].filter((id) => id > 0 && !kept.has(id));
  const changed = canEditResponses.value ? filledLines.value.filter(isChanged) : [];
  deleteResponses(removed);
  changed.forEach((line) => saveResponseDraft(survey, toDraft(line)));
  refreshSurveyTotals(survey);

  const lineCount = changed.length + removed.length;
  const summary = lineCount > 0 ? ` with ${lineCount} response ${lineCount === 1 ? 'change' : 'changes'}` : '';
  recordPmsActivityChange({
    entityKind: 'performance_survey',
    recordId: survey.id,
    action: `${isEdit.value ? 'updated' : 'created'} survey ${survey.code}${summary}`,
    category: 'edit'
  });
  isSaved.value = true;
  toast.success(
    isEdit.value ? 'Survey Updated' : 'Survey Created',
    `${survey.code} saved as ${surveyStateLabel(survey.survey_state_lookup_value_id)}.`
  );
  router.push('/pms/surveys');
}
</script>

<template>
  <div class="create-page">
    <div class="top-bar-row">
      <AppBreadcrumb :items="breadcrumbs" :noMargin="true">
        <template v-if="!isMissing" #badge>
          <SaveStateBadge :is-saved="isSaved" :is-draft="surveyState === 'draft'" />
        </template>
      </AppBreadcrumb>
      <div v-if="!isMissing && !isFrozen" class="top-bar-actions">
        <FormClearUndoButton :is-undo="canUndo" size="md" @clear="clearForm" @undo="undoChanges" />
        <AppButton variant="primary" size="md" @click="save">Save</AppButton>
      </div>
    </div>

    <section v-if="isMissing" class="form-card">
      <BaseAlert
        type="subtle"
        status="warning"
        title="Survey Not Found"
        description="The requested survey could not be found."
      />
    </section>

    <template v-else>
      <ProblemChecklist
        v-if="hasProblems"
        :items="problemItems"
        action-label="Save"
        @select="goToProblem"
        @action="save"
        @close="clearProblems"
      />

      <BaseTabs v-model="activeTab" :tabs="tabs" type="rounded" />

      <div v-if="activeTab === 'details'" class="tab-stack">
        <section class="form-card">
          <BaseAlert
            v-if="isFrozen"
            type="subtle"
            status="info"
            title="Survey Analysed"
            description="Responses and the result score are frozen, so this survey can no longer be edited."
          />
          <div class="form-grid-3">
            <FormEntitySelect
              v-model="form.entity_id"
              label="Entity"
              placeholder="Select Entity"
              required
              :options="surveyEntityOptions"
              :disabled="isFrozen || hasResponses"
              :hint="lockHint"
              :error="errors.entity_id"
              data-problem="entity_id"
              @update:model-value="onEntityChange"
            />
            <FormInput
              v-model="form.name"
              label="Title"
              required
              :disabled="isFrozen"
              :error="errors.name"
              data-problem="name"
              @update:model-value="delete errors.name"
            />
            <FormSelect
              v-model="form.performance_period_id"
              label="Period"
              placeholder="Select Period"
              required
              :disabled="isFrozen"
              :options="periodOptions"
              :error="errors.performance_period_id"
              data-problem="performance_period_id"
              @update:model-value="delete errors.performance_period_id"
            />
            <FormSelect
              v-model="form.evaluation_criteria_set_id"
              label="Criteria Set"
              placeholder="Select Criteria"
              required
              :disabled="isFrozen || hasResponses"
              :hint="lockHint"
              :options="criteriaSetOptions"
              :error="errors.evaluation_criteria_set_id"
              data-problem="evaluation_criteria_set_id"
              @update:model-value="delete errors.evaluation_criteria_set_id"
            />
            <FormSelect
              v-model="form.organization_unit_id"
              label="Unit"
              placeholder="Select Unit"
              clearable
              :disabled="isFrozen"
              :options="unitOptions"
              hint="Leave blank for the whole organisation."
            />
            <FormSelect
              v-model="form.stakeholder_group_id"
              label="Group"
              placeholder="Select Group"
              clearable
              :disabled="isFrozen || hasResponses"
              :hint="lockHint"
              :options="groupOptions"
            />
          </div>
        </section>

        <section class="form-card">
          <div class="form-grid-3">
            <FormInput
              v-model="form.opens_at"
              type="date"
              label="Opens"
              :disabled="isFrozen"
              @update:model-value="delete errors.closes_at"
            />
            <FormInput
              v-model="form.closes_at"
              type="date"
              label="Closes"
              :disabled="isFrozen"
              :error="errors.closes_at"
              data-problem="closes_at"
              @update:model-value="delete errors.closes_at"
            />
            <FormInput
              v-model="form.population_size"
              type="number"
              label="Population"
              :min="1"
              :disabled="isFrozen"
              :error="errors.population_size"
              data-problem="population_size"
              @update:model-value="delete errors.population_size"
            />
            <FormSelect
              v-model="form.conducted_by_party_id"
              label="Conducted By"
              placeholder="Select Firm"
              clearable
              :disabled="isFrozen"
              :options="firmOptions"
              hint="Leave blank when run internally."
            />
          </div>
        </section>

        <BaseCollapsible title="Report" chevron-position="inline" :default-open="false" radius="lg">
          <FormFileUpload v-model="form.report_attachments" accept=".pdf,.xlsx,.docx" :disabled="isFrozen" />
          <template v-if="form.report_attachments.length > 0" #header-right>
            <span class="file-count tabular-nums">
              {{ form.report_attachments.length }} {{ form.report_attachments.length === 1 ? 'file' : 'files' }}
            </span>
          </template>
        </BaseCollapsible>

        <BaseCollapsible title="Method" chevron-position="inline" :default-open="false" radius="lg">
          <FormRichText v-model="form.method" placeholder="" :max-length="5000" :disabled="isFrozen" />
        </BaseCollapsible>
      </div>

      <PerformanceSurveyResponseLines
        v-else-if="canEditResponses"
        data-problem="responses"
        :key="`${setId}-${groupId}`"
        v-model="lines"
        :set-id="setId"
        :entity-id="entityId"
        :group-id="groupId"
        :window="surveyWindow"
        :attempted="linesAttempted"
        :filled-count="filledLines.length"
        :subtitle="surveyState === 'draft'
          ? 'Lines added now are counted once the survey is opened. Open a row to rate each criterion in its sub-rows.'
          : 'One row per respondent. Open a row to rate each criterion in its sub-rows.'"
      />

      <PerformanceSurveyResponsesTab
        v-else
        title="Responses"
        subtitle="Open a response to see the rating of each criterion."
        :rows="readOnlyRows"
        :load-draft="loadDraft"
        :set-id="setId"
        :entity-id="entityId"
        :group-id="groupId"
        :window="surveyWindow"
        :can-edit="false"
      >
        <template #notice>
          <div class="notice-wrap">
            <BaseAlert
              v-if="!setId || !entityId"
              type="subtle"
              status="info"
              title="Criteria Set Needed"
              description="Select an entity and a criteria set in Details to add responses."
            />
            <BaseAlert
              v-else
              type="subtle"
              status="info"
              :title="`Survey ${surveyStateLabel(surveyState)}`"
              description="Responses are read-only because the survey is no longer open."
            />
          </div>
        </template>
      </PerformanceSurveyResponsesTab>
    </template>
  </div>
</template>

<style scoped>
.create-page,
.tab-stack {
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

.notice-wrap {
  padding: 0 24px 16px;
}

.file-count {
  color: var(--alias-color-text-tertiary);
  font-size: var(--qmt-font-size-xs);
}

@media (max-width: 960px) {
  .form-grid-3 {
    grid-template-columns: 1fr;
  }
}
</style>
