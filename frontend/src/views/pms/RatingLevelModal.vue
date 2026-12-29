<script setup lang="ts">
/**
 * Add / Edit Rating Level modal, shared by the Rating Level Sets list (row `Add Rating Level`)
 * and the Rating Level Set detail page (add + edit). An edit updates the stored band in place,
 * so its id — and every result, outcome or consequence rule that points at it — is kept.
 */
import { computed, reactive, watch } from 'vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormColorPicker from '../../components/common/forms/FormColorPicker.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { useToast } from '../../composables/useToast';
import {
  ratingLevelsStore,
  getFrameworkScoreMaxForSet,
  getSetLevels,
  nextRatingLevelId,
  type RatingLevelSetRecord,
  type RatingLevelRecord
} from './ratingLevelSetData';
import { getRatingLevelSetLockInfo } from './pmsReferenceGuards';
import { recordPmsActivityChange } from './pmsActivityLogData';

const props = withDefaults(
  defineProps<{
    show: boolean;
    /** The rating level set the band belongs to. */
    levelSet: RatingLevelSetRecord | null;
    /** The band being edited; leave empty to add a new one. */
    level?: RatingLevelRecord | null;
  }>(),
  { level: null }
);

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'saved', level: RatingLevelRecord): void;
}>();

const { toast } = useToast();

const isOpen = computed({
  get: () => props.show,
  set: (value: boolean) => emit('update:show', value)
});

const levelForm = reactive({
  name: '',
  min_score: '' as string | number,
  guide_percent: '' as string | number,
  colour: '',
  is_reward_eligible: false,
  is_underperformance: false,
  description: ''
});
const levelErrors = reactive<Record<string, string>>({});

function clearLevelError(key: string) {
  if (levelErrors[key]) delete levelErrors[key];
}

watch(
  () => props.show,
  (open) => {
    if (!open) return;
    const lvl = props.level;
    levelForm.name = lvl?.name ?? '';
    levelForm.min_score = lvl?.min_score ?? '';
    levelForm.guide_percent = lvl?.guide_percent ?? '';
    levelForm.colour = lvl?.colour ?? '';
    levelForm.is_reward_eligible = lvl?.is_reward_eligible ?? false;
    levelForm.is_underperformance = lvl?.is_underperformance ?? false;
    levelForm.description = lvl?.description ?? '';
    Object.keys(levelErrors).forEach((k) => delete levelErrors[k]);
  }
);

// A band is either reward-eligible or underperformance, never both.
function onToggleReward(checked: boolean) {
  levelForm.is_reward_eligible = checked;
  if (checked) levelForm.is_underperformance = false;
}

function onToggleUnderperformance(checked: boolean) {
  levelForm.is_underperformance = checked;
  if (checked) levelForm.is_reward_eligible = false;
}

const targetScoreMax = computed(() =>
  props.levelSet ? getFrameworkScoreMaxForSet(props.levelSet.performance_framework_id) : 100
);

/**
 * Guide (%) is all-or-nothing across a set (`hr_pms-v9.sql`):
 * - the other bands all leave it blank → hidden, so one band cannot create a partial guide;
 * - the other bands use it → required on this band too.
 */
const guideMode = computed<'disabled_by_null_set' | 'required_by_guide_set' | 'optional_first_row'>(() => {
  if (!props.levelSet) return 'optional_first_row';
  const lvls = getSetLevels(props.levelSet.id);
  if (lvls.length === 0) return 'optional_first_row';
  return lvls.some((l) => l.guide_percent !== null) ? 'required_by_guide_set' : 'disabled_by_null_set';
});

function mintBandCode(rawName: string, fallback: string, taken: Set<string>): string {
  const base =
    rawName
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 24) || fallback;
  if (!taken.has(base)) return base;
  let seq = 2;
  while (taken.has(`${base}_${seq}`)) seq += 1;
  return `${base}_${seq}`;
}

/** Keeps bands ordered best-first (`1 = highest min score`). */
function reindexLevels(setId: number) {
  ratingLevelsStore.value
    .filter((l) => l.rating_level_set_id === setId)
    .sort((a, b) => b.min_score - a.min_score)
    .forEach((l, idx) => {
      l.order = idx + 1;
    });
}

function handleSave() {
  const target = props.levelSet;
  if (!target) return;
  const lockInfo = getRatingLevelSetLockInfo(target);
  if (lockInfo.locked) {
    toast.error(lockInfo.reason);
    return;
  }
  Object.keys(levelErrors).forEach((k) => delete levelErrors[k]);

  const editingId = props.level?.id ?? null;
  const existingLvls = getSetLevels(target.id);
  const cleanName = levelForm.name.trim();
  if (!cleanName) {
    levelErrors.name = 'Name is required.';
  } else if (
    existingLvls.some(
      (l) => l.id !== editingId && l.name.trim().toLowerCase() === cleanName.toLowerCase()
    )
  ) {
    levelErrors.name = 'Duplicate band name in set.';
  }

  const maxScore = targetScoreMax.value;
  const rawMin = String(levelForm.min_score ?? '').trim();
  const numMin = Number(rawMin);
  const roundedMin = Math.round(numMin * 100) / 100;
  if (rawMin === '') {
    levelErrors.min_score = 'Min score is required.';
  } else if (!Number.isFinite(numMin) || numMin < 0 || numMin > maxScore) {
    levelErrors.min_score = `Enter 0 to ${maxScore.toFixed(2)}.`;
  } else if (
    existingLvls.some(
      (l) => l.id !== editingId && Math.round(l.min_score * 100) / 100 === roundedMin
    )
  ) {
    levelErrors.min_score = 'Duplicate min score in set.';
  }

  if (guideMode.value === 'disabled_by_null_set') levelForm.guide_percent = '';
  const rawGuide = String(levelForm.guide_percent ?? '').trim();
  const numGuide = Number(rawGuide);
  if (guideMode.value === 'required_by_guide_set' && rawGuide === '') {
    levelErrors.guide_percent = 'Guide (%) is required because this set uses distribution guides.';
  } else if (rawGuide !== '' && (!Number.isFinite(numGuide) || numGuide < 0 || numGuide > 100)) {
    levelErrors.guide_percent = 'Must be between 0 and 100.';
  }

  if (Object.keys(levelErrors).length > 0) return;

  const roundedGuide = rawGuide === '' ? null : Math.round(numGuide * 100) / 100;
  const description = levelForm.description.trim() || null;
  const colour = levelForm.colour.trim() || null;

  if (editingId !== null) {
    const existingLvl = ratingLevelsStore.value.find((l) => l.id === editingId);
    if (!existingLvl) return;
    existingLvl.name = cleanName;
    existingLvl.min_score = roundedMin;
    existingLvl.guide_percent = roundedGuide;
    existingLvl.is_reward_eligible = levelForm.is_reward_eligible;
    existingLvl.is_underperformance = levelForm.is_underperformance;
    existingLvl.description = description;
    existingLvl.colour = colour;
    reindexLevels(target.id);
    recordPmsActivityChange({
      entityKind: 'rating_level_set',
      recordId: target.id,
      category: 'line',
      action: `updated rating level "${cleanName} (${roundedMin.toFixed(2)})"`
    });
    isOpen.value = false;
    toast.success(`Updated rating level "${cleanName}".`);
    emit('saved', existingLvl);
    return;
  }

  const newLvlId = nextRatingLevelId();
  const created: RatingLevelRecord = {
    id: newLvlId,
    uuid: `rl-${target.id}-${newLvlId}`,
    rating_level_set_id: target.id,
    code: mintBandCode(
      cleanName,
      `BAND_${newLvlId}`,
      new Set(existingLvls.map((l) => l.code.toUpperCase()))
    ),
    name: cleanName,
    min_score: roundedMin,
    guide_percent: roundedGuide,
    is_reward_eligible: levelForm.is_reward_eligible,
    is_underperformance: levelForm.is_underperformance,
    description,
    colour,
    order: existingLvls.length + 1,
    state: 'active'
  };
  ratingLevelsStore.value.push(created);
  reindexLevels(target.id);
  recordPmsActivityChange({
    entityKind: 'rating_level_set',
    recordId: target.id,
    category: 'line',
    action: `added rating level "${cleanName} (${roundedMin.toFixed(2)})"`
  });
  isOpen.value = false;
  toast.success(`Rating level added to "${target.name}".`);
  emit('saved', created);
}
</script>

<template>
  <QuickCreateModal
    v-model:show="isOpen"
    :title="levelSet ? `${level ? 'Edit' : 'Add'} Rating Level — ${levelSet.name}` : 'Add Rating Level'"
    save-label="Save"
    :show-expand-button="false"
    width="md"
    @save="handleSave"
  >
    <div class="modal-form-stack">
      <div class="modal-grid-2">
        <FormInput
          v-model="levelForm.name"
          label="Name"
          placeholder=""
          required
          :error="levelErrors.name"
          @update:model-value="clearLevelError('name')"
        />
        <FormColorPicker v-model="levelForm.colour" label="Colour" :clearable="true" :teleport="true" />
        <FormInput
          v-model="levelForm.min_score"
          type="number"
          :min="0"
          :max="targetScoreMax"
          :step="1"
          label="Min Score"
          placeholder=""
          required
          :hint="`0.00 – ${targetScoreMax.toFixed(2)}`"
          :error="levelErrors.min_score"
          @update:model-value="clearLevelError('min_score')"
        />
        <FormInput
          v-if="guideMode !== 'disabled_by_null_set'"
          v-model="levelForm.guide_percent"
          type="number"
          :min="0"
          :max="100"
          :step="1"
          label="Guide (%)"
          placeholder=""
          :required="guideMode === 'required_by_guide_set'"
          :error="levelErrors.guide_percent"
          @update:model-value="clearLevelError('guide_percent')"
        />
      </div>
      <div class="modal-checkbox-grid">
        <FormCheckbox
          :model-value="levelForm.is_reward_eligible"
          size="sm"
          label="Reward Eligible"
          description="Qualifies evaluations in this band for rewards."
          @update:model-value="(v) => onToggleReward(Boolean(v))"
        />
        <FormCheckbox
          :model-value="levelForm.is_underperformance"
          size="sm"
          label="Underperformance"
          description="Starts capacity-building and consequence counters."
          @update:model-value="(v) => onToggleUnderperformance(Boolean(v))"
        />
      </div>
      <FormTextarea v-model="levelForm.description" label="Description" placeholder="" :rows="3" />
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

.modal-checkbox-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  align-items: start;
}

@media (max-width: 640px) {
  .modal-grid-2,
  .modal-checkbox-grid {
    grid-template-columns: 1fr;
  }
}
</style>
