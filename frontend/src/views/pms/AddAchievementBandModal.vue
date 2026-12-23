<script setup lang="ts">
import { computed, reactive, watch } from 'vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { useToast } from '../../composables/useToast';
import {
  achievementBandsStore,
  getFrameworkAchievementBands,
  getAchievementLevelScalePointOptions,
  resolveAchievementPointMeta,
  computeAchievementRangeLabel,
  nextAchievementBandId
} from './achievementBandData';
import {
  isFrameworkVersionLocked,
  type PerformanceFrameworkRecord
} from './performanceFrameworkData';

const props = defineProps<{
  show: boolean;
  framework: PerformanceFrameworkRecord | null;
}>();

const emit = defineEmits<{
  (e: 'update:show', val: boolean): void;
  (e: 'saved'): void;
}>();

const { toast } = useToast();

const modalOpen = computed({
  get: () => props.show,
  set: (val: boolean) => emit('update:show', val)
});

const form = reactive({
  rating_scale_point_id: '',
  min_achievement_percent: '' as string | number,
  state: 'active' as 'active' | 'inactive'
});

const errors = reactive<Record<string, string>>({});

function clearError(key: string) {
  if (errors[key]) delete errors[key];
}

watch(
  () => [props.show, props.framework?.id],
  ([open]) => {
    if (!open) return;
    form.rating_scale_point_id = '';
    form.min_achievement_percent = '';
    form.state = 'active';
    Object.keys(errors).forEach((k) => delete errors[k]);
  }
);

const existingBands = computed(() =>
  props.framework ? getFrameworkAchievementBands(props.framework.id) : []
);

// Strictly filter to `use = 'achievement_level'` scale points not yet assigned on this framework version
const availablePointOptions = computed(() => {
  const takenPointIds = new Set(existingBands.value.map((b) => String(b.rating_scale_point_id)));
  return getAchievementLevelScalePointOptions().filter((opt) => !takenPointIds.has(opt.value));
});

const stateOptions = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' }
];

const previewScaleCode = computed(() => {
  if (!form.rating_scale_point_id) return '—';
  const { scale } = resolveAchievementPointMeta(form.rating_scale_point_id);
  return scale ? scale.code : '—';
});

const previewRange = computed(() => {
  const raw = String(form.min_achievement_percent ?? '').trim();
  if (raw === '') return '—';
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) return '—';
  const rounded = Math.round(num * 100) / 100;
  const thresholdsAsc = Array.from(
    new Set([
      ...existingBands.value
        .filter((b) => b.state === 'active')
        .map((b) => Math.round(b.min_achievement_percent * 100) / 100),
      ...(form.state === 'active' ? [rounded] : [])
    ])
  ).sort((a, b) => a - b);
  return computeAchievementRangeLabel(rounded, thresholdsAsc);
});

function handleSave() {
  const target = props.framework;
  if (!target) return;

  if (isFrameworkVersionLocked(target)) {
    toast.error('This framework version is locked. Create a new version to modify achievement bands.');
    return;
  }

  Object.keys(errors).forEach((k) => delete errors[k]);

  if (!form.rating_scale_point_id) {
    errors.rating_scale_point_id = 'Level point is required.';
  } else {
    const ptId = Number(form.rating_scale_point_id);
    const { scale } = resolveAchievementPointMeta(ptId);
    if (!scale || scale.use_lookup_value_id !== 'achievement_level') {
      errors.rating_scale_point_id = 'Select a point from an achievement_level rating scale.';
    } else if (existingBands.value.some((b) => b.rating_scale_point_id === ptId)) {
      errors.rating_scale_point_id = 'Level point is already assigned in this framework version.';
    }
  }

  const rawMin = String(form.min_achievement_percent ?? '').trim();
  const numMin = Number(rawMin);
  if (rawMin === '') {
    errors.min_achievement_percent = 'Min achievement % is required.';
  } else if (!Number.isFinite(numMin) || numMin < 0 || numMin > 99999.99) {
    errors.min_achievement_percent = 'Enter between 0.00 and 99,999.99.';
  } else {
    const roundedMin = Math.round(numMin * 100) / 100;
    if (
      existingBands.value.some(
        (b) => Math.round(b.min_achievement_percent * 100) / 100 === roundedMin
      )
    ) {
      errors.min_achievement_percent = 'Duplicate starting percentage in this framework version.';
    }
  }

  if (Object.keys(errors).length > 0) return;

  const newId = nextAchievementBandId();
  achievementBandsStore.value.push({
    id: newId,
    uuid: `ab-${target.id}-${newId}`,
    performance_framework_id: target.id,
    rating_scale_point_id: Number(form.rating_scale_point_id),
    min_achievement_percent: Math.round(numMin * 100) / 100,
    state: form.state
  });

  emit('saved');
  modalOpen.value = false;
  toast.success(`Achievement band added to "${target.name} (v${target.version})".`);
}
</script>

<template>
  <QuickCreateModal
    v-model:show="modalOpen"
    :title="framework ? `Add Achievement Band — ${framework.name} (v${framework.version})` : 'Add Achievement Band'"
    save-label="Save"
    :show-expand-button="false"
    width="md"
    @save="handleSave"
  >
    <div class="modal-form-stack">
      <div class="modal-grid-2">
        <FormSelect
          v-model="form.rating_scale_point_id"
          label="Level Point"
          placeholder="Select Point"
          :options="availablePointOptions"
          required
          :error="errors.rating_scale_point_id"
          :teleport="true"
          @update:model-value="clearError('rating_scale_point_id')"
        />
        <FormInput
          v-model="form.min_achievement_percent"
          type="number"
          :min="0"
          :max="99999.99"
          :step="1"
          label="Min Achievement (%)"
          placeholder=""
          required
          :error="errors.min_achievement_percent"
          @update:model-value="clearError('min_achievement_percent')"
        />
        <FormInput
          :model-value="previewRange"
          label="Calculated Range"
          placeholder=""
          disabled
        />
        <FormInput
          :model-value="previewScaleCode"
          label="Source Scale"
          placeholder=""
          disabled
        />
        <FormSelect
          v-model="form.state"
          label="State"
          placeholder="Select State"
          :options="stateOptions"
          :teleport="true"
        />
      </div>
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

