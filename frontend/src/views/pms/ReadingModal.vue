<!-- Enters one result of a placed measure. Call `open(measure, period, record?)`. -->
<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import FormFileUpload, { type UploadedDocumentFile } from '../../components/common/forms/FormFileUpload.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { useToast } from '../../composables/useToast';
import { formatDisplayDateRange } from '../../utils/dateFormat';
import { currentEmployeeId } from './evaluationSharedData';
import type { ScorecardMeasureRecord } from './scorecardData';
import type { TargetWindow } from './targetWindows';
import {
  actualEvidenceStore,
  enterReading,
  evidenceBlocker,
  formatMeasureNumeric,
  getReadingTarget,
  getSignoffHolder,
  getSignoffRules,
  listDatesToEnter,
  previewReading,
  withUnit,
  type ReadingDates,
  type ScorecardMeasureActualRecord
} from './measureActualData';

const props = defineProps<{ scorecardId: number }>();
const { toast } = useToast();

const show = ref(false);
const measure = ref<ScorecardMeasureRecord | null>(null);
const dates = ref<ReadingDates[]>([]);
const evidence = ref<UploadedDocumentFile[]>([]);
const form = reactive({ start: '', actual: '', problems: '', solutions: '' });
const errors = reactive({ actual: '', evidence: '' });

const picked = computed(() => dates.value.find((d) => d.start === form.start) ?? null);
const target = computed(() => {
  if (!measure.value || !picked.value) return null;
  return picked.value.record ? picked.value.record.target_value : getReadingTarget(measure.value, picked.value);
});

const showNumber = (value: number | null) =>
  measure.value ? formatMeasureNumeric(value, measure.value.unit, measure.value.currency_id) : '';
const targetText = computed(() => {
  const m = measure.value;
  if (m?.polarity === 'within_range') return `${showNumber(m.range_min ?? null)} to ${showNumber(m.range_max ?? null)}`;
  return target.value === null ? 'Not set' : showNumber(target.value);
});

const preview = computed(() =>
  !measure.value || form.actual === ''
    ? null
    : previewReading(measure.value, props.scorecardId, target.value, Number(form.actual))
);

const signers = computed(() => (measure.value ? getSignoffRules(measure.value).map(getSignoffHolder) : []));

/** `start` picks the dates; without it the oldest dates still open are picked. */
function open(
  of: ScorecardMeasureRecord,
  period: TargetWindow,
  record: ScorecardMeasureActualRecord | null = null,
  start = ''
) {
  measure.value = of;
  dates.value = record
    ? [{ start: record.bucket_start, end: record.bucket_end, record }]
    : listDatesToEnter(of, period);
  if (dates.value.length === 0) return;
  Object.assign(form, {
    start: dates.value.some((d) => d.start === start) ? start : dates.value[0].start,
    actual: record?.actual_value != null ? String(record.actual_value) : '',
    problems: record?.problems ?? '',
    solutions: record?.solutions ?? ''
  });
  evidence.value = record ? [...(actualEvidenceStore.value[record.id] ?? [])] : [];
  Object.assign(errors, { actual: '', evidence: '' });
  show.value = true;
}

watch(() => form.actual, (value) => value !== '' && (errors.actual = ''));
watch(evidence, (files) => files.length > 0 && (errors.evidence = ''));

function save() {
  if (!measure.value || !picked.value) return;
  errors.actual = form.actual === '' || Number.isNaN(Number(form.actual)) ? 'Enter the result.' : '';
  errors.evidence = evidenceBlocker(measure.value, evidence.value);
  if (errors.actual || errors.evidence) return;
  enterReading({
    record: picked.value.record,
    scorecardId: props.scorecardId,
    measure: measure.value,
    dates: picked.value,
    actual: Number(form.actual),
    commentary: picked.value.record?.commentary ?? null,
    problems: form.problems.trim() || null,
    solutions: form.solutions.trim() || null,
    evidence: evidence.value,
    employeeId: currentEmployeeId.value
  });
  toast.success(signers.value.length > 0 ? 'Result sent for sign-off.' : 'Result saved.');
  show.value = false;
}

defineExpose({ open });
</script>

<template>
  <QuickCreateModal
    v-if="measure"
    v-model:show="show"
    :title="picked?.record?.actual_value != null ? 'Edit Result' : 'Create Result'"
    :save-label="signers.length > 0 ? 'Submit' : 'Save'"
    :show-expand-button="false"
    width="md"
    @save="save"
    @cancel="show = false"
  >
    <div class="reading-form">
      <FormInput :model-value="measure.name" label="Measure" disabled />
      <div class="reading-grid">
        <FormSelect
          v-model="form.start"
          label="Dates"
          placeholder="Select Dates"
          :options="dates.map((d) => ({ value: d.start, label: formatDisplayDateRange(d.start, d.end) }))"
          :disabled="dates.length === 1"
          required
          :teleport="true"
        />
        <FormInput :model-value="targetText" label="Target" disabled />
        <FormInput
          v-model="form.actual"
          type="number"
          :label="withUnit('Result', measure.unit, measure.currency_id)"
          :error="errors.actual"
          required
        />
        <FormInput
          :model-value="preview?.percent != null ? `${preview.percent.toFixed(1)}%` : ''"
          label="Achievement"
          hint="How much of the target was reached."
          disabled
        >
          <template v-if="preview?.band" #suffix>
            <BaseBadge :color="preview.band.badge_color" size="sm">{{ preview.band.name }}</BaseBadge>
          </template>
        </FormInput>
      </div>
      <FormFileUpload
        v-if="measure.requires_evidence"
        v-model="evidence"
        label="Evidence"
        size="sm"
        :error="errors.evidence"
        :hide-dropzone-when-filled="false"
        required
      />
      <FormTextarea v-model="form.problems" label="Problems" :rows="2" />
      <FormTextarea v-model="form.solutions" label="Solutions" :rows="2" />
      <p v-if="signers.length > 0" class="reading-signers">Signed off by {{ signers.join(', then ') }}.</p>
    </div>
  </QuickCreateModal>
</template>

<style scoped>
.reading-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.reading-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.reading-signers {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

@media (max-width: 640px) {
  .reading-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
