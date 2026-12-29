<!--
  Response lines of the survey Create and Edit pages as one tree DynamicSubTable: each
  PerformanceSurveyResponse is a parent row and its PerformanceSurveyAnswer rows (one per leaf
  criterion) are its sub-rows (Figma 14039:18313).
-->
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BasePagination from '../../components/common/tables/BasePagination.vue';
import DynamicSubTable, {
  type DynamicTableColumn
} from '../../components/common/tables/DynamicSubTable.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import {
  countRatedAnswers,
  createResponseDraft,
  draftAnswerScore,
  draftScore,
  getCriteriaSetPoints,
  getLeafCriteria,
  getRespondentOptions,
  getRespondentTypeOptions,
  validateResponseDraft,
  type ResponseDraft,
  type SurveyWindow
} from './performanceSurveyData';

export type ResponseLine = ResponseDraft & { submitted_day: string };

const props = defineProps<{
  modelValue: ResponseLine[];
  setId: number;
  entityId: number;
  groupId: number | null;
  window: SurveyWindow;
  /** True once Save was tried, so missing values are flagged. */
  attempted: boolean;
  filledCount: number;
  subtitle: string;
}>();

const emit = defineEmits<{ (e: 'update:modelValue', value: ResponseLine[]): void }>();

// DynamicSubTable has no paging, and a survey can hold thousands of responses.
const page = ref(1);
const perPage = ref(10);
const pageStart = computed(() => {
  const last = Math.max(1, Math.ceil(props.modelValue.length / perPage.value));
  return (Math.min(page.value, last) - 1) * perPage.value;
});
const pageLines = computed(() => props.modelValue.slice(pageStart.value, pageStart.value + perPage.value));

function updatePage(rows: any[]) {
  // Sub-rows are derived from their parent, so only the response rows are kept.
  const next: ResponseLine[] = rows.filter((row) => !row.isAnswer);
  const all = [...props.modelValue];
  const before = pageLines.value;
  const added = next.length > before.length ? next.filter((line) => !before.includes(line)) : [];
  all.splice(pageStart.value, before.length, ...next.filter((line) => !added.includes(line)));
  all.push(...added);
  emit('update:modelValue', all);
  // A new row goes to the end of the list, so show the page that holds it.
  if (added.length > 0) page.value = Math.ceil(all.length / perPage.value);
}

function newLine(): ResponseLine {
  const draft = createResponseDraft(props.setId, props.groupId);
  return { ...draft, submitted_day: draft.submitted_at };
}

// A respondent belongs to one type, so changing the type clears the pick.
const knownTypes = new WeakMap<ResponseLine, string>();
watch(
  () => props.modelValue.map((line) => line.respondent_type_lookup_value_id),
  () => {
    for (const line of props.modelValue) {
      const before = knownTypes.get(line);
      if (before && before !== line.respondent_type_lookup_value_id) line.respondent_id = '';
      knownTypes.set(line, line.respondent_type_lookup_value_id);
    }
  },
  { immediate: true }
);

/** Remarks on a stored anonymous response stay hidden. */
const isMasked = (line: ResponseLine) => line.id > 0 && line.respondent_type_lookup_value_id === 'anonymous';

const total = computed(() => getLeafCriteria(props.setId).length);
const ratedCount = (line: ResponseLine) => countRatedAnswers(line, props.setId);

/** Flags a value that was skipped (something after it is filled) or missing on Save. */
function lineErrors(line: ResponseLine): Record<string, string> {
  const rated = ratedCount(line);
  const started = !!line.respondent_id || !!line.comment.trim() || rated > 0 || line.id > 0;
  const errors = validateResponseDraft({ ...line, submitted_at: line.submitted_day }, props.setId, props.window);
  const flagMissing = props.attempted && started;
  if (!flagMissing && !(rated > 0 || line.comment.trim())) delete errors.respondent;
  if (!flagMissing && !(rated > 0 && rated < total.value)) delete errors.answers;
  return errors;
}

const respondentOptions = (row: Record<string, any>) =>
  getRespondentOptions(row.respondent_type_lookup_value_id, { entityId: props.entityId, groupId: props.groupId });

/** A parent column's cell and its sub-row cell share the header. */
const columns: DynamicTableColumn[] = [
  { key: 'respondent_type_lookup_value_id', label: 'Type / Criterion', type: 'custom', minWidth: '240px' },
  {
    key: 'respondent_id',
    label: 'Respondent / Rating',
    type: 'select',
    minWidth: '210px',
    placeholder: 'Select Respondent',
    rowOptions: (row) =>
      row.isAnswer
        ? []
        : getRespondentOptions(row.respondent_type_lookup_value_id, { entityId: props.entityId, groupId: props.groupId }),
    error: (row) => (row.isAnswer ? undefined : lineErrors(row as ResponseLine).respondent)
  },
  {
    key: 'submitted_day',
    label: 'Submitted',
    type: 'date',
    minWidth: '150px',
    error: (row) => (row.isAnswer ? undefined : lineErrors(row as ResponseLine).submitted_at)
  },
  { key: 'score', label: 'Score', type: 'custom', minWidth: '130px' },
  { key: 'comment', label: 'Comment', type: 'text', minWidth: '200px' }
];

// ─── Answer sub-rows ────────────────────────────────────────────────────────

const criteria = computed(() => getLeafCriteria(props.setId));
const pointOptions = computed(() =>
  getCriteriaSetPoints(props.setId).map((point) => ({
    value: String(point.id),
    label: `${point.name} (${point.score_percent.toFixed(0)}%)`
  }))
);

interface AnswerRow {
  id: string;
  isAnswer: true;
  line: ResponseLine;
  criterion: (typeof criteria.value)[number];
  position: number;
  /** Edited by the table's standard text cell. */
  comment: string;
}

const answerRows = (line: ResponseLine): AnswerRow[] =>
  criteria.value
    .filter((criterion) => line.answers[criterion.id])
    .map((criterion, position) => ({
      id: `answer-${line.id}-${criterion.id}`,
      isAnswer: true,
      line,
      criterion,
      position,
      get comment() { return line.answers[criterion.id].comment; },
      set comment(value: string) { line.answers[criterion.id].comment = value; }
    }));

/** Each response followed by its answers, in display order. The table shows and hides the answers. */
const treeRows = computed<any[]>(() => pageLines.value.flatMap((line) => [line, ...answerRows(line)]));

const isAnswerRow = (row: Record<string, any>) => Boolean(row.isAnswer);

const weighted = (row: AnswerRow) => draftAnswerScore(row.line, row.criterion)?.toFixed(3) ?? '—';

/** A rating is flagged when a later criterion is already rated, or when Save was tried. */
function ratingError(row: AnswerRow): string | undefined {
  const { line, criterion, position } = row;
  if (line.answers[criterion.id].pointId) return undefined;
  const skipped =
    !!line.answers[criterion.id].comment.trim()
    || answerRows(line).slice(position + 1).some((next) => !!line.answers[next.criterion.id].pointId);
  const started = !!line.respondent_id || !!line.comment.trim() || ratedCount(line) > 0 || line.id > 0;
  return skipped || (props.attempted && started) ? 'Rating is required.' : undefined;
}

// ─── Row modal and sub-row delete ───────────────────────────────────────────

// Answers are one per criterion of the set (UNIQUE and all required), so sub-rows are never
// added or removed. Deleting selected sub-rows only clears their rating and comment.
function clearAnswers(rows: any[]) {
  for (const row of rows) {
    if (row.isAnswer) row.line.answers[row.criterion.id] = { pointId: '', comment: '' };
  }
}

function onModalTypeChange(row: Record<string, any>) {
  row.respondent_id = '';
}
</script>

<template>
  <section class="subtable-card">
    <div class="subtable-header-row">
      <div>
        <h3 class="subtable-title">Responses</h3>
        <p class="subtable-subtitle">{{ subtitle }}</p>
      </div>
      <div class="subtable-stat-box">
        <span class="subtable-stat-label">Responses</span>
        <span class="subtable-stat-value tabular-nums">{{ filledCount.toLocaleString() }}</span>
      </div>
    </div>

    <DynamicSubTable
      :key="pageStart"
      :model-value="treeRows"
      :columns="columns"
      :is-child-row="isAnswerRow"
      :row-number-start="pageStart"
      entity-name="Response"
      entity-name-plural="Responses"
      :new-row-factory="newLine"
      :can-duplicate="false"
      @update:model-value="updatePage"
      @delete-row="(_index, row) => clearAnswers([row])"
      @batch-delete="(_indices, rows) => clearAnswers(rows)"
    >
      <template #cell-respondent_type_lookup_value_id="{ row }">
        <div v-if="row.isAnswer" class="criterion-cell">
          <span class="criterion-name" :title="row.criterion.name">{{ row.criterion.name }}</span>
        </div>
        <div v-else class="type-cell">
          <FormSelect
            v-model="row.respondent_type_lookup_value_id"
            variant="cell"
            placeholder="Select Type"
            aria-label="Type"
            :options="getRespondentTypeOptions(groupId)"
            :disabled="isMasked(row as ResponseLine)"
            :teleport="true"
          />
        </div>
      </template>
      <!-- Each override below renders nothing otherwise, so the standard cell shows. -->
      <template #cell-respondent_id="{ row }">
        <div v-if="row.isAnswer" :title="ratingError(row as AnswerRow)">
          <FormSelect
            v-model="row.line.answers[row.criterion.id].pointId"
            variant="cell"
            placeholder="Select Rating"
            :aria-label="`Rating for ${row.criterion.name}`"
            :options="pointOptions"
            :teleport="true"
          />
          <span v-if="ratingError(row as AnswerRow)" class="cell-error-text">{{ ratingError(row as AnswerRow) }}</span>
        </div>
        <span v-else-if="row.respondent_type_lookup_value_id === 'anonymous'" class="plain-cell">Anonymous</span>
      </template>
      <template #cell-submitted_day="{ row }">
        <span v-if="row.isAnswer" class="plain-cell plain-cell--muted">—</span>
      </template>
      <template #cell-score="{ row }">
        <span v-if="row.isAnswer" class="plain-cell tabular-nums">{{ weighted(row as AnswerRow) }}</span>
        <div v-else class="plain-cell">
          <span class="tabular-nums">
            {{ ratedCount(row as ResponseLine) > 0 ? `${draftScore(row as ResponseLine, setId).toFixed(2)}%` : '—' }}
          </span>
          <span v-if="lineErrors(row as ResponseLine).answers" class="cell-error-text cell-error-text--flush">
            Rate every criterion.
          </span>
          <span v-else class="criterion-note tabular-nums">{{ ratedCount(row as ResponseLine) }} / {{ total }} rated</span>
        </div>
      </template>
      <template #cell-comment="{ row }">
        <span v-if="row.isAnswer && isMasked(row.line) && row.comment" class="plain-cell">Hidden for anonymous response</span>
        <span v-else-if="!row.isAnswer && isMasked(row as ResponseLine) && row.comment" class="plain-cell">
          Hidden for anonymous response
        </span>
      </template>
      <template #expand-modal="{ row }">
        <div v-if="row.isAnswer" class="modal-grid">
          <FormInput :model-value="row.criterion.name" label="Criterion" disabled />
          <FormSelect
            v-model="row.line.answers[row.criterion.id].pointId"
            label="Rating"
            placeholder="Select Rating"
            required
            :options="pointOptions"
            :error="ratingError(row as AnswerRow)"
            :teleport="true"
          />
          <FormInput :model-value="weighted(row as AnswerRow)" label="Weighted" disabled />
          <FormTextarea
            class="modal-grid-full"
            v-if="!isMasked(row.line)"
            v-model="row.line.answers[row.criterion.id].comment"
            label="Comment"
            :rows="4"
          />
        </div>
        <div v-else class="modal-grid">
          <FormSelect
            v-model="row.respondent_type_lookup_value_id"
            label="Type"
            placeholder="Select Type"
            required
            :options="getRespondentTypeOptions(groupId)"
            :disabled="isMasked(row as ResponseLine)"
            :teleport="true"
            @update:model-value="onModalTypeChange(row)"
          />
          <FormSelect
            v-if="row.respondent_type_lookup_value_id !== 'anonymous'"
            v-model="row.respondent_id"
            label="Respondent"
            placeholder="Select Respondent"
            required
            :options="getRespondentOptions(row.respondent_type_lookup_value_id, { entityId, groupId })"
            :error="lineErrors(row as ResponseLine).respondent"
            :teleport="true"
          />
          <FormInput
            v-model="row.submitted_day"
            type="date"
            label="Submitted"
            required
            :error="lineErrors(row as ResponseLine).submitted_at"
          />
          <FormInput
            :model-value="ratedCount(row as ResponseLine) > 0 ? `${draftScore(row as ResponseLine, setId).toFixed(2)}%` : '—'"
            label="Score"
            disabled
          />
          <FormTextarea
            v-if="!isMasked(row as ResponseLine)"
            v-model="row.comment"
            class="modal-grid-full"
            label="Comment"
            :rows="3"
          />
        </div>
      </template>
    </DynamicSubTable>

    <BasePagination
      v-if="modelValue.length > 10"
      v-model:currentPage="page"
      v-model:perPage="perPage"
      :totalEntries="modelValue.length"
      :perPageOptions="[10, 25, 50]"
    />
  </section>
</template>

<style scoped>
.subtable-card {
  background: var(--alias-color-background-surface-elevated);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.subtable-header-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.subtable-title {
  margin: 0;
  color: var(--alias-color-text-secondary);
  font-size: var(--qmt-font-size-md);
  font-weight: 600;
}

.subtable-subtitle {
  margin: 2px 0 0;
  color: var(--alias-color-text-tertiary);
  font-size: var(--qmt-font-size-sm);
}

.subtable-stat-box {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: 8px;
  background: var(--alias-color-background-surface-elevated);
  font-size: var(--qmt-font-size-sm);
  white-space: nowrap;
}

.subtable-stat-label {
  color: var(--alias-color-text-tertiary);
}

.subtable-stat-value {
  color: var(--alias-color-text-secondary);
  font-weight: 600;
}

.type-cell {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-right: 10px;
}

.type-cell > :first-child {
  flex: 1;
  min-width: 0;
}

.modal-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.modal-grid-full {
  grid-column: 1 / -1;
}

.criterion-cell {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
}

.criterion-name {
  display: block;
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--alias-color-text-secondary);
  font-size: var(--qmt-font-size-sm);
}

.criterion-note {
  display: block;
  color: var(--alias-color-text-tertiary);
  font-size: var(--qmt-font-size-xs);
}

.plain-cell {
  display: block;
  padding: 0 10px;
  color: var(--alias-color-text-secondary);
  font-size: var(--qmt-font-size-sm);
}

.plain-cell--muted {
  color: var(--alias-color-text-tertiary);
}

.cell-error-text {
  display: block;
  padding: 0 10px 4px;
  color: var(--alias-color-text-error);
  font-size: var(--qmt-font-size-xs);
}

.cell-error-text--flush {
  padding: 0;
}
</style>
