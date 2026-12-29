<script setup lang="ts">
/**
 * Add / Edit Scale Point modal, shared by the Rating Scales list (row `Add Scale Point`)
 * and the Rating Scale detail page (add + edit). An edit updates the stored point in place,
 * so its id — and every achievement band, answer or rating that points at it — is kept.
 */
import { computed, reactive, watch } from 'vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { useToast } from '../../composables/useToast';
import {
  ratingScalePointsStore,
  computeNormalizedScorePercent,
  getScalePoints,
  getTopPointValue,
  nextRatingScalePointId,
  type RatingScaleRecord,
  type RatingScalePointRecord
} from './ratingScaleData';
import { getRatingScaleLockInfo } from './pmsReferenceGuards';
import { recordPmsActivityChange } from './pmsActivityLogData';

const props = withDefaults(
  defineProps<{
    show: boolean;
    /** The scale the point belongs to. */
    scale: RatingScaleRecord | null;
    /** The point being edited; leave empty to add a new one. */
    point?: RatingScalePointRecord | null;
  }>(),
  { point: null }
);

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'saved', point: RatingScalePointRecord): void;
}>();

const { toast } = useToast();

const isOpen = computed({
  get: () => props.show,
  set: (value: boolean) => emit('update:show', value)
});

const pointForm = reactive({
  name: '',
  value: '' as string | number,
  score_percent: '' as string | number,
  description: ''
});
const pointErrors = reactive<Record<string, string>>({});

function clearPointError(key: string) {
  if (pointErrors[key]) delete pointErrors[key];
}

watch(
  () => props.show,
  (open) => {
    if (!open) return;
    const pt = props.point;
    pointForm.name = pt?.name ?? '';
    pointForm.value = pt?.value ?? '';
    pointForm.score_percent = pt?.score_percent ?? '';
    pointForm.description = pt?.description ?? '';
    Object.keys(pointErrors).forEach((k) => delete pointErrors[k]);
  }
);

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

function handlePointValueUpdate(nextVal: string | number) {
  clearPointError('value');
  const raw = String(nextVal ?? '').trim();
  const num = Number(raw);
  if (
    props.scale &&
    raw !== '' &&
    Number.isFinite(num) &&
    num > 0 &&
    String(pointForm.score_percent ?? '').trim() === ''
  ) {
    const existingTop = getTopPointValue(props.scale.id) ?? 0;
    const refTop = Math.max(num, existingTop);
    pointForm.score_percent = computeNormalizedScorePercent(num, refTop);
  }
}

/** Keeps points ordered descending by value (`1 = highest point`). */
function reindexPoints(scaleId: number) {
  ratingScalePointsStore.value
    .filter((p) => p.rating_scale_id === scaleId)
    .sort((a, b) => b.value - a.value)
    .forEach((p, idx) => {
      p.order = idx + 1;
    });
}

function handleSave() {
  const target = props.scale;
  if (!target) return;
  const lockInfo = getRatingScaleLockInfo(target.id);
  if (lockInfo.locked) {
    toast.error(lockInfo.reason);
    return;
  }
  Object.keys(pointErrors).forEach((k) => delete pointErrors[k]);

  const editingId = props.point?.id ?? null;
  const existingPts = getScalePoints(target.id);
  const cleanName = pointForm.name.trim();
  if (!cleanName) {
    pointErrors.name = 'Name is required.';
  } else if (
    existingPts.some(
      (p) => p.id !== editingId && p.name.trim().toLowerCase() === cleanName.toLowerCase()
    )
  ) {
    pointErrors.name = 'Duplicate point name in scale.';
  }

  const rawVal = String(pointForm.value ?? '').trim();
  const numVal = Number(rawVal);
  const roundedVal = Math.round(numVal * 100) / 100;
  if (rawVal === '') {
    pointErrors.value = 'Value is required.';
  } else if (!Number.isFinite(numVal) || numVal <= 0 || numVal > 9999.99) {
    pointErrors.value = 'Enter 0.01 to 9,999.99.';
  } else if (
    existingPts.some((p) => p.id !== editingId && Math.round(p.value * 100) / 100 === roundedVal)
  ) {
    pointErrors.value = 'Duplicate value in scale.';
  }

  const rawScore = String(pointForm.score_percent ?? '').trim();
  const numScore = Number(rawScore);
  if (rawScore === '') {
    pointErrors.score_percent = 'Score (%) is required.';
  } else if (!Number.isFinite(numScore) || numScore < 0 || numScore > 100) {
    pointErrors.score_percent = 'Must be between 0 and 100.';
  }

  if (Object.keys(pointErrors).length > 0) return;

  const roundedScore = Math.round(numScore * 100) / 100;
  const description = pointForm.description.trim() || null;

  if (editingId !== null) {
    const existingPt = ratingScalePointsStore.value.find((p) => p.id === editingId);
    if (!existingPt) return;
    existingPt.name = cleanName;
    existingPt.value = roundedVal;
    existingPt.score_percent = roundedScore;
    existingPt.description = description;
    reindexPoints(target.id);
    recordPmsActivityChange({
      entityKind: 'rating_scale',
      recordId: target.id,
      category: 'line',
      action: `updated scale point "${cleanName} (${formatNumber(roundedVal)})"`
    });
    isOpen.value = false;
    toast.success(`Updated scale point "${cleanName}".`);
    emit('saved', existingPt);
    return;
  }

  const newPtId = nextRatingScalePointId();
  const created: RatingScalePointRecord = {
    id: newPtId,
    uuid: `rsp-${target.id}-${newPtId}`,
    rating_scale_id: target.id,
    name: cleanName,
    value: roundedVal,
    score_percent: roundedScore,
    description,
    order: existingPts.length + 1,
    state: 'active'
  };
  ratingScalePointsStore.value.push(created);
  reindexPoints(target.id);
  recordPmsActivityChange({
    entityKind: 'rating_scale',
    recordId: target.id,
    category: 'line',
    action: `added scale point "${cleanName} (${formatNumber(roundedVal)})"`
  });
  isOpen.value = false;
  toast.success(`Scale point added to "${target.name}".`);
  emit('saved', created);
}
</script>

<template>
  <QuickCreateModal
    v-model:show="isOpen"
    :title="scale ? `${point ? 'Edit' : 'Add'} Scale Point — ${scale.name}` : 'Add Scale Point'"
    save-label="Save"
    :show-expand-button="false"
    width="md"
    @save="handleSave"
  >
    <div class="modal-form-stack">
      <FormInput
        v-model="pointForm.name"
        label="Name"
        placeholder=""
        required
        :error="pointErrors.name"
        @update:model-value="clearPointError('name')"
      />
      <div class="modal-grid-2">
        <FormInput
          v-model="pointForm.value"
          type="number"
          :min="0.01"
          :max="9999.99"
          :step="0.5"
          label="Value"
          placeholder=""
          required
          :error="pointErrors.value"
          @update:model-value="handlePointValueUpdate"
        />
        <FormInput
          v-model="pointForm.score_percent"
          type="number"
          :min="0"
          :max="100"
          :step="1"
          label="Score (%)"
          placeholder=""
          required
          :error="pointErrors.score_percent"
          @update:model-value="clearPointError('score_percent')"
        />
      </div>
      <FormTextarea v-model="pointForm.description" label="Description" placeholder="" :rows="3" />
    </div>
  </QuickCreateModal>
</template>

<style scoped>
.modal-form-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

@media (max-width: 640px) {
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
