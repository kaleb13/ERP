<!--
  Response modal for one survey: the respondent and the rating of every leaf criterion.
  View partial only; it composes BaseModal, MetricCard and the QMT form controls.
-->
<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { CheckCircle2, Percent } from 'lucide-vue-next';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseModal from '../../components/common/overlays/BaseModal.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import { formatDisplayDate } from '../../utils/dateFormat';
import {
  countRatedAnswers,
  describeRespondent,
  draftAnswerScore,
  draftScore,
  draftToRespondent,
  findCriteriaSet,
  getCriteriaSetPoints,
  getLeafCriteria,
  getRespondentOptions,
  getRespondentTypeOptions,
  respondentFieldLabel,
  respondentTypeColor,
  respondentTypeLabel,
  validateResponseDraft,
  type ResponseDraft,
  type SurveyWindow
} from './performanceSurveyData';

const props = defineProps<{
  setId: number;
  entityId: number;
  groupId: number | null;
  window: SurveyWindow;
}>();

const emit = defineEmits<{ (e: 'save', draft: ResponseDraft): void }>();

const MASKED_TEXT = 'Hidden for anonymous response';

const modalOpen = ref(false);
const readOnly = ref(true);
const draft = ref<ResponseDraft | null>(null);
const errors = reactive<Record<string, string>>({});

const criteria = computed(() => getLeafCriteria(props.setId));
const points = computed(() => getCriteriaSetPoints(props.setId));
const pointOptions = computed(() =>
  points.value.map((point) => ({ value: String(point.id), label: `${point.name} (${point.score_percent.toFixed(0)}%)` }))
);
const typeOptions = computed(() => getRespondentTypeOptions(props.groupId));
const respondentOptions = computed(() =>
  draft.value
    ? getRespondentOptions(draft.value.respondent_type_lookup_value_id, { entityId: props.entityId, groupId: props.groupId })
    : []
);
const criteriaSetName = computed(() => findCriteriaSet(props.setId)?.name ?? '');
const ratedCount = computed(() => (draft.value ? countRatedAnswers(draft.value, props.setId) : 0));
const totalScore = computed(() => (draft.value ? draftScore(draft.value, props.setId) : 0));

/** A stored anonymous response stays anonymous, and its remarks stay hidden. */
const isStoredAnonymous = computed(
  () => !!draft.value && draft.value.id > 0 && draft.value.respondent_type_lookup_value_id === 'anonymous'
);
const hideRemarks = isStoredAnonymous;

const respondent = computed(() => (draft.value ? describeRespondent(draftToRespondent(draft.value)) : null));
const modalTitle = computed(() => {
  if (readOnly.value) return respondent.value?.name ?? 'Response';
  return draft.value && draft.value.id > 0 ? 'Edit Response' : 'Record Response';
});

const submittedDay = computed({
  get: () => draft.value?.submitted_at.slice(0, 10) ?? '',
  set: (day: string) => {
    // Keep the stored time when the day did not change.
    if (draft.value && draft.value.submitted_at.slice(0, 10) !== day) draft.value.submitted_at = day;
    delete errors.submitted_at;
  }
});

function clearErrors() {
  Object.keys(errors).forEach((key) => delete errors[key]);
}

function openModal(next: ResponseDraft, view: boolean) {
  clearErrors();
  draft.value = next;
  readOnly.value = view;
  modalOpen.value = true;
}

/** Opens the modal on a copy owned by the caller; `view` shows it read-only. */
function open(next: ResponseDraft, view: boolean) {
  openModal(next, view);
}

function onTypeChange() {
  if (draft.value) draft.value.respondent_id = '';
  delete errors.respondent;
}

function pointLabel(criterionId: number) {
  const pointId = draft.value?.answers[criterionId]?.pointId;
  return pointOptions.value.find((option) => option.value === pointId)?.label ?? '—';
}

function answerComment(criterionId: number) {
  const comment = draft.value?.answers[criterionId]?.comment;
  return comment ? (hideRemarks.value ? MASKED_TEXT : comment) : '—';
}

function answerScore(criterion: { id: number; weight_percent: number }) {
  const score = draft.value ? draftAnswerScore(draft.value, criterion) : null;
  return score === null ? '—' : score.toFixed(3);
}

function save() {
  if (!draft.value || readOnly.value) return;
  clearErrors();
  Object.assign(errors, validateResponseDraft(draft.value, props.setId, props.window));
  if (Object.keys(errors).length > 0) return;
  emit('save', draft.value);
  modalOpen.value = false;
}

defineExpose({ open });
</script>

<template>
  <BaseModal v-model:show="modalOpen" size="lg" :title="modalTitle" :subtitle="criteriaSetName">
    <template v-if="draft && readOnly" #badge>
      <BaseBadge :color="respondentTypeColor(draft.respondent_type_lookup_value_id)" size="sm">
        {{ respondentTypeLabel(draft.respondent_type_lookup_value_id) }}
      </BaseBadge>
    </template>

    <div v-if="draft" class="modal-stack">
      <div class="modal-grid-2">
        <MetricCard
          size="sm"
          label="Criteria Rated"
          :value="`${ratedCount} / ${criteria.length}`"
          :show-supporting-text="true"
          supporting-text="All criteria must be rated"
          :trailing-icon="true"
          :icon="CheckCircle2"
          icon-tone="brand"
        />
        <MetricCard
          size="sm"
          label="Response Score"
          :value="`${totalScore.toFixed(2)}%`"
          :show-supporting-text="true"
          supporting-text="Sum of weighted scores"
          :trailing-icon="true"
          :icon="Percent"
          icon-tone="purple"
        />
      </div>

      <div v-if="readOnly" class="modal-grid-2">
        <div class="kv-item">
          <span class="kv-label">{{ respondentFieldLabel(draft.respondent_type_lookup_value_id) }}</span>
          <span class="kv-value">{{ respondent?.name }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Submitted</span>
          <span class="kv-value tabular-nums">{{ formatDisplayDate(submittedDay) }}</span>
        </div>
      </div>
      <div v-else class="modal-grid-2">
        <FormSelect
          v-model="draft.respondent_type_lookup_value_id"
          label="Type"
          placeholder="Select Type"
          required
          :disabled="isStoredAnonymous"
          :options="typeOptions"
          @update:model-value="onTypeChange"
        />
        <FormInput
          v-model="submittedDay"
          type="date"
          label="Submitted"
          required
          :error="errors.submitted_at"
        />
        <FormSelect
          v-if="draft.respondent_type_lookup_value_id !== 'anonymous'"
          v-model="draft.respondent_id"
          :label="respondentFieldLabel(draft.respondent_type_lookup_value_id)"
          :placeholder="`Select ${respondentFieldLabel(draft.respondent_type_lookup_value_id)}`"
          required
          :options="respondentOptions"
          :error="errors.respondent"
          @update:model-value="delete errors.respondent"
        />
      </div>

      <BaseAlert v-if="errors.answers" type="subtle" status="error" title="Answers Incomplete" :description="errors.answers" />

      <div class="table-wrap">
        <table class="erp-table">
          <thead>
            <tr>
              <th>Criterion</th>
              <th>Rating</th>
              <th>Weighted</th>
              <th>Comment</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="criterion in criteria" :key="criterion.id">
              <td>
                <span class="cell-line cell-line--criterion col-primary-title" :title="criterion.name">{{ criterion.name }}</span>
                <span class="cell-line cell-line--criterion col-secondary-desc tabular-nums">
                  Weight {{ criterion.weight_percent.toFixed(2) }}%
                </span>
              </td>
              <td :class="{ 'td-control': !readOnly }">
                <FormSelect
                  v-if="!readOnly && draft.answers[criterion.id]"
                  v-model="draft.answers[criterion.id].pointId"
                  size="sm"
                  placeholder="Select Rating"
                  :options="pointOptions"
                  :teleport="true"
                  @update:model-value="delete errors.answers"
                />
                <template v-else>{{ pointLabel(criterion.id) }}</template>
              </td>
              <td class="tabular-nums">{{ answerScore(criterion) }}</td>
              <td :class="{ 'td-control': !readOnly && !hideRemarks }">
                <FormInput
                  v-if="!readOnly && !hideRemarks && draft.answers[criterion.id]"
                  v-model="draft.answers[criterion.id].comment"
                  size="sm"
                  :aria-label="`Comment on ${criterion.name}`"
                />
                <span v-else class="cell-line" :title="answerComment(criterion.id)">{{ answerComment(criterion.id) }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <FormTextarea v-if="!readOnly && !hideRemarks" v-model="draft.comment" label="Comment" :rows="3" />
      <div v-else class="kv-item">
        <span class="kv-label">Comment</span>
        <span class="kv-value">{{ draft.comment ? (hideRemarks ? MASKED_TEXT : draft.comment) : '—' }}</span>
      </div>
    </div>

    <template v-if="!readOnly" #footer>
      <AppButton variant="primary" size="sm" @click="save">Save</AppButton>
    </template>
  </BaseModal>
</template>

<style scoped>
.erp-table td {
  white-space: nowrap;
}

.cell-line {
  display: block;
  max-width: 150px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cell-line--criterion {
  max-width: 240px;
}

.col-primary-title {
  color: var(--alias-color-text-secondary);
  font-size: var(--qmt-font-size-sm);
  font-weight: 500;
}

.col-secondary-desc {
  color: var(--alias-color-text-tertiary);
  font-size: var(--qmt-font-size-xs);
  line-height: 1.25;
}

.td-control {
  min-width: 170px;
}

.modal-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.table-wrap {
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-xl, 12px);
  overflow-x: auto;
  flex-shrink: 0;
}

.kv-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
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

@media (max-width: 720px) {
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
