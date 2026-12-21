<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import {
  reviewCadenceRulesStore,
  pmsFrameworksCatalog,
  pmsScorecardLevelsCatalog,
  reviewLevelOptions,
  reviewCadenceOptions,
  isFrameworkLocked,
  canCadenceRequireProgressReport,
  findDuplicateRatingCadenceRule,
  generateCadenceRuleCode,
  nextCadenceRuleId,
  syncMonitoringCatalogs
} from './monitoringSetupData';
import type { ReviewLevelType, ReviewCadenceType } from './performanceReviewData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => editId.value !== null && Number.isFinite(editId.value));
const existingRule = computed(() =>
  isEditMode.value
    ? reviewCadenceRulesStore.value.find((r) => r.id === editId.value) ?? null
    : null
);

const isLockedRule = computed(() =>
  Boolean(existingRule.value && isFrameworkLocked(existingRule.value.performance_framework_id))
);

const isSaved = ref(false);
const isHydrating = ref(false);

const form = reactive({
  name: '',
  performance_framework_id: '',
  scorecard_level_id: '',
  review_level: '' as ReviewLevelType | '',
  reports_to_scorecard_level_id: '',
  cadence: '' as ReviewCadenceType | '',
  interval_days: '',
  due_days_after_window: '',
  reminder_days_before: '',
  order: '',
  rates_performance: false,
  requires_progress_report: false,
  is_mandatory: false
});

const fieldErrors = reactive<Record<string, string>>({});

function clearFieldError(key: string) {
  if (fieldErrors[key]) delete fieldErrors[key];
}

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isHydrating,
  captureState: () => ({ form: { ...form } }),
  restoreState: (snap) => {
    Object.assign(form, snap.form);
  },
  onAfterUndo: () => {
    Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  }
});

function hydrateForEdit() {
  if (!isEditMode.value || !existingRule.value) {
    isSaved.value = false;
    return;
  }
  isHydrating.value = true;
  const r = existingRule.value;
  form.name = r.name;
  form.performance_framework_id = String(r.performance_framework_id);
  form.scorecard_level_id = r.scorecard_level_id ? String(r.scorecard_level_id) : '';
  form.review_level = r.review_level;
  form.reports_to_scorecard_level_id = r.reports_to_scorecard_level_id
    ? String(r.reports_to_scorecard_level_id)
    : '';
  form.cadence = r.cadence;
  form.interval_days = r.interval_days !== null ? String(r.interval_days) : '';
  form.due_days_after_window =
    r.due_days_after_window !== null ? String(r.due_days_after_window) : '';
  form.reminder_days_before =
    r.reminder_days_before !== null ? String(r.reminder_days_before) : '';
  form.order = String(r.order);
  form.rates_performance = r.rates_performance;
  form.requires_progress_report = r.requires_progress_report;
  form.is_mandatory = r.is_mandatory;

  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  isSaved.value = true;
  captureBaseline();
  setTimeout(() => {
    isHydrating.value = false;
  }, 0);
}

watch(existingRule, hydrateForEdit, { immediate: true });

const progressReportAllowed = computed(() =>
  canCadenceRequireProgressReport(form.cadence, form.interval_days)
);

watch(progressReportAllowed, (allowed) => {
  if (!allowed && form.requires_progress_report) {
    form.requires_progress_report = false;
  }
});

watch(
  form,
  () => {
    if (isHydrating.value) return;
    isSaved.value = false;
  },
  { deep: true }
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Monitoring Setup', to: '/pms/monitoring-setup?tab=cadence' },
  { label: isEditMode.value ? `Edit ${existingRule.value?.code ?? 'Rule'}` : 'Create Rule' }
]);

const frameworkOptions = computed(() => {
  const list = isEditMode.value
    ? pmsFrameworksCatalog.value
    : pmsFrameworksCatalog.value.filter((f) => !f.locked_at);
  return list.map((f) => ({ value: String(f.id), label: f.name }));
});

const levelOptions = computed(() => {
  const fwId = Number(form.performance_framework_id);
  const list = fwId
    ? pmsScorecardLevelsCatalog.filter((l) => l.performance_framework_id === fwId)
    : pmsScorecardLevelsCatalog;
  return list.map((l) => ({ value: String(l.id), label: l.name }));
});

function onFrameworkChanged() {
  clearFieldError('performance_framework_id');
  if (!levelOptions.value.some((l) => l.value === form.scorecard_level_id)) {
    form.scorecard_level_id = '';
  }
  if (!levelOptions.value.some((l) => l.value === form.reports_to_scorecard_level_id)) {
    form.reports_to_scorecard_level_id = '';
  }
}

function clearForm() {
  if (isLockedRule.value) return;
  form.name = '';
  form.performance_framework_id = '';
  form.scorecard_level_id = '';
  form.review_level = '';
  form.reports_to_scorecard_level_id = '';
  form.cadence = '';
  form.interval_days = '';
  form.due_days_after_window = '';
  form.reminder_days_before = '';
  form.order = '';
  form.rates_performance = false;
  form.requires_progress_report = false;
  form.is_mandatory = false;
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  isSaved.value = false;
}

function validate(): boolean {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);

  if (!form.name.trim()) fieldErrors.name = 'Name is required.';
  if (!form.performance_framework_id) {
    fieldErrors.performance_framework_id = 'Framework is required.';
  } else if (isFrameworkLocked(Number(form.performance_framework_id))) {
    fieldErrors.performance_framework_id = 'Selected framework version is locked.';
  }
  if (!form.review_level) fieldErrors.review_level = 'Review body is required.';
  if (!form.cadence) fieldErrors.cadence = 'Cadence is required.';

  if (form.interval_days !== '' && Number(form.interval_days) < 1) {
    fieldErrors.interval_days = 'Interval must be at least 1 day.';
  }

  if (Object.keys(fieldErrors).length > 0) {
    toast.error('Please fix the highlighted cadence rule fields.');
    return false;
  }

  const fwId = Number(form.performance_framework_id);
  const scLevelId = form.scorecard_level_id ? Number(form.scorecard_level_id) : null;
  const revLevel = form.review_level as ReviewLevelType;
  const cad = form.cadence as ReviewCadenceType;

  const dupCombo = reviewCadenceRulesStore.value.find(
    (r) =>
      r.id !== editId.value &&
      r.performance_framework_id === fwId &&
      r.scorecard_level_id === scLevelId &&
      r.review_level === revLevel &&
      r.cadence === cad
  );
  if (dupCombo) {
    fieldErrors.cadence = 'A rule with this framework, plan tier, body, and cadence already exists.';
    toast.error(fieldErrors.cadence);
    return false;
  }

  if (form.rates_performance) {
    const dupRating = findDuplicateRatingCadenceRule(fwId, scLevelId, editId.value ?? undefined);
    if (dupRating) {
      toast.error(`Only one rating rule may exist per plan tier (${dupRating.name} already rates performance).`);
      return false;
    }
  }

  return true;
}

function handleSave() {
  if (isLockedRule.value) return;
  if (!validate()) return;

  const fwId = Number(form.performance_framework_id);
  const revLevel = form.review_level as ReviewLevelType;
  const cad = form.cadence as ReviewCadenceType;
  const orderVal =
    form.order !== '' && Number.isFinite(Number(form.order))
      ? Number(form.order)
      : reviewCadenceRulesStore.value.filter((r) => r.performance_framework_id === fwId).length + 1;

  const payload = {
    name: form.name.trim(),
    performance_framework_id: fwId,
    scorecard_level_id: form.scorecard_level_id ? Number(form.scorecard_level_id) : null,
    review_level: revLevel,
    reports_to_scorecard_level_id: form.reports_to_scorecard_level_id
      ? Number(form.reports_to_scorecard_level_id)
      : null,
    cadence: cad,
    interval_days: form.interval_days !== '' ? Number(form.interval_days) : null,
    rates_performance: form.rates_performance,
    requires_progress_report: progressReportAllowed.value && form.requires_progress_report,
    due_days_after_window:
      form.due_days_after_window !== '' ? Number(form.due_days_after_window) : null,
    reminder_days_before:
      form.reminder_days_before !== '' ? Number(form.reminder_days_before) : null,
    is_mandatory: form.is_mandatory,
    order: orderVal
  };

  if (isEditMode.value && existingRule.value) {
    Object.assign(existingRule.value, payload);
    toast.success('Cadence rule updated.');
  } else {
    reviewCadenceRulesStore.value.push({
      id: nextCadenceRuleId(),
      code: generateCadenceRuleCode(fwId, revLevel, cad),
      ...payload,
      state: 'active'
    });
    toast.success('Cadence rule created.');
  }

  syncMonitoringCatalogs();
  isSaved.value = true;
  router.push('/pms/monitoring-setup?tab=cadence');
}
</script>

<template>
  <div class="create-page">
    <div class="create-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="false" />
        </template>
      </AppBreadcrumb>

      <div class="top-bar-actions">
        <FormClearUndoButton
          :is-undo="canUndo"
          size="sm"
          :disabled="isLockedRule"
          @clear="clearForm"
          @undo="undoChanges"
        />
        <AppButton variant="primary" size="sm" :disabled="isLockedRule" @click="handleSave">
          Save
        </AppButton>
      </div>
    </div>

    <section class="form-card">
      <BaseAlert
        v-if="isLockedRule"
        type="subtle"
        status="warning"
        title="Framework Rulebook Locked"
        description="This framework version already has an active period beyond Draft, so its cadence rules are read-only."
      />

      <div class="form-grid-3">
        <FormInput
          v-model="form.name"
          label="Name"
          placeholder=""
          required
          :disabled="isLockedRule"
          :error="fieldErrors.name"
          @update:model-value="clearFieldError('name')"
        />

        <FormSelect
          v-model="form.performance_framework_id"
          label="Framework"
          placeholder="Select Framework"
          :options="frameworkOptions"
          required
          :disabled="isLockedRule"
          :error="fieldErrors.performance_framework_id"
          :teleport="true"
          @update:model-value="onFrameworkChanged"
        />

        <FormSelect
          v-model="form.scorecard_level_id"
          label="Plan Tier"
          placeholder="Select Level"
          :options="levelOptions"
          :clearable="true"
          :disabled="isLockedRule"
          :teleport="true"
        />

        <FormSelect
          v-model="form.review_level"
          label="Review Body"
          placeholder="Select Level"
          :options="reviewLevelOptions"
          required
          :disabled="isLockedRule"
          :error="fieldErrors.review_level"
          :teleport="true"
          @update:model-value="clearFieldError('review_level')"
        />

        <FormSelect
          v-model="form.reports_to_scorecard_level_id"
          label="Reports To"
          placeholder="Select Level"
          :options="levelOptions"
          :clearable="true"
          :disabled="isLockedRule"
          :teleport="true"
        />

        <FormSelect
          v-model="form.cadence"
          label="Cadence"
          placeholder="Select Cadence"
          :options="reviewCadenceOptions"
          required
          :disabled="isLockedRule"
          :error="fieldErrors.cadence"
          :teleport="true"
          @update:model-value="clearFieldError('cadence')"
        />

        <FormInput
          v-model="form.interval_days"
          type="number"
          label="Interval Days"
          placeholder=""
          :min="1"
          :disabled="isLockedRule"
          :error="fieldErrors.interval_days"
          @update:model-value="clearFieldError('interval_days')"
        />

        <FormInput
          v-model="form.due_days_after_window"
          type="number"
          label="Due Days"
          placeholder=""
          :min="0"
          :disabled="isLockedRule"
        />

        <FormInput
          v-model="form.reminder_days_before"
          type="number"
          label="Reminder Days"
          placeholder=""
          :min="0"
          :disabled="isLockedRule"
        />

        <FormInput
          v-model="form.order"
          type="number"
          label="Order"
          placeholder=""
          :min="1"
          :disabled="isLockedRule"
        />
      </div>

      <div class="controls-checkbox-grid">
        <FormCheckbox
          v-model="form.rates_performance"
          label="Rates Performance"
          description="Scores each employee during this review and feeds evaluations (at most one rating rule per plan tier)."
          :disabled="isLockedRule"
        />

        <FormCheckbox
          v-model="form.requires_progress_report"
          label="Requires Progress Report"
          description="Mandates a Progress Report per window (unavailable when Interval Days is set or Cadence is Biweekly / Ad-Hoc)."
          :disabled="!progressReportAllowed || isLockedRule"
        />

        <FormCheckbox
          v-model="form.is_mandatory"
          label="Mandatory Follow-Up"
          description="Flags missed review occurrences on monitoring dashboards."
          :disabled="isLockedRule"
        />
      </div>
    </section>
  </div>
</template>

<style scoped>
.create-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  font-family: var(--qmt-font-family-sans);
}

.create-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: transparent;
  border: none;
  box-shadow: none;
  padding: 0;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.form-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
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
}

.controls-checkbox-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px 16px;
  padding-top: 16px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

@media (max-width: 960px) {
  .form-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .form-grid-3,
  .controls-checkbox-grid {
    grid-template-columns: 1fr;
  }
}
</style>
