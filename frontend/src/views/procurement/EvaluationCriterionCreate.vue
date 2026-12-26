<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ChevronDown, ChevronRight } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { fieldProblems, useProblemChecklist } from '../../composables/useProblemChecklist';
import { categoryOptions, entityOptions } from './purchaseRequisitionData';
import {
  evaluationCriteriaStore,
  type EvaluationCriterionType,
  type EvaluationScoringMethod,
  criterionTypeOptions,
  scoringMethodOptions,
  getCriterionById,
  generateCriterionCode
} from './sourcingData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => editId.value !== null);
const existing = computed(() => (editId.value ? getCriterionById(editId.value) : null));

const isSaved = ref(isEditMode.value);
const isDescriptionOpen = ref(false);

const form = ref({
  name: existing.value?.name ?? String(route.query.name || ''),
  criterion_type_lookup_value_id: (existing.value?.criterion_type_lookup_value_id ??
    (route.query.type as EvaluationCriterionType) ??
    '') as EvaluationCriterionType | '',
  scoring_method_lookup_value_id: (existing.value?.scoring_method_lookup_value_id ??
    (route.query.method as EvaluationScoringMethod) ??
    '') as EvaluationScoringMethod | '',
  weight_percent: existing.value?.weight_percent ?? (route.query.weight ? Number(route.query.weight) : ('' as number | '')),
  maximum_score: existing.value?.maximum_score ?? (route.query.maxScore ? Number(route.query.maxScore) : 100),
  minimum_pass_score: (existing.value?.minimum_pass_score ?? '') as number | '',
  is_knockout: existing.value?.is_knockout ?? false,
  display_order: existing.value?.display_order ?? evaluationCriteriaStore.value.length + 1,
  procurement_category_id: existing.value?.procurement_category_id ?? '',
  entity_id: existing.value?.entity_id ?? 'ENT-SE',
  description: existing.value?.description ?? ''
});

watch(form, () => {
  isSaved.value = false;
}, { deep: true });

const fieldErrors = ref<Record<string, string>>({});

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  captureState: () => ({ form: form.value }),
  restoreState: (snap) => {
    form.value = snap.form;
  },
  onAfterUndo: () => {
    fieldErrors.value = {};
  }
});
captureBaseline();

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Evaluation Criteria', to: '/procurement/evaluation-criteria' },
  { label: isEditMode.value ? `Edit ${existing.value?.code ?? ''}` : 'Create Evaluation Criterion' }
]);

const clearForm = () => {
  form.value = {
    name: '',
    criterion_type_lookup_value_id: '',
    scoring_method_lookup_value_id: '',
    weight_percent: '',
    maximum_score: 100,
    minimum_pass_score: '',
    is_knockout: false,
    display_order: evaluationCriteriaStore.value.length + 1,
    procurement_category_id: '',
    entity_id: 'ENT-SE',
    description: ''
  };
  fieldErrors.value = {};
  clearProblems();
  isSaved.value = false;
  toast.info('Form cleared.');
};

const hasMinPassScore = () =>
  form.value.minimum_pass_score !== '' &&
  form.value.minimum_pass_score !== null &&
  form.value.minimum_pass_score !== undefined;

/** Reads the form only, so the checklist can run it on every edit. */
const collectErrors = (): Record<string, string> => {
  const errs: Record<string, string> = {};
  if (!form.value.entity_id) errs.entity = 'Entity is required.';
  if (!form.value.name.trim()) errs.name = 'Criterion name is required.';
  if (!form.value.criterion_type_lookup_value_id) errs.type = 'Criterion type is required.';
  if (!form.value.scoring_method_lookup_value_id) errs.method = 'Scoring method is required.';
  if (String(form.value.weight_percent) === '') errs.weight_percent = 'Suggested weight is required.';
  if (String(form.value.maximum_score ?? '') === '') errs.maximum_score = 'Maximum score is required.';
  if (
    hasMinPassScore() &&
    (Number(form.value.minimum_pass_score) < 0 ||
      Number(form.value.minimum_pass_score) > Number(form.value.maximum_score))
  ) {
    errs.min_pass = 'Minimum pass score must be between 0 and maximum score.';
  }
  return errs;
};

const {
  items: problemItems,
  isOpen: hasProblems,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(() => fieldProblems(collectErrors()));

// An inline error goes away once its field is fixed.
watch(
  () => collectErrors(),
  (live) => {
    Object.keys(fieldErrors.value).forEach((key) => {
      if (!live[key]) delete fieldErrors.value[key];
    });
  }
);

const handleSave = () => {
  fieldErrors.value = collectErrors();
  if (!checkProblems()) return;

  const resolvedMinPass = hasMinPassScore() ? Number(form.value.minimum_pass_score) : null;

  if (existing.value) {
    Object.assign(existing.value, {
      name: form.value.name.trim(),
      criterion_type_lookup_value_id: form.value.criterion_type_lookup_value_id as EvaluationCriterionType,
      scoring_method_lookup_value_id: form.value.scoring_method_lookup_value_id as EvaluationScoringMethod,
      weight_percent: Number(form.value.weight_percent) || 0,
      maximum_score: Number(form.value.maximum_score) || 100,
      minimum_pass_score: resolvedMinPass,
      is_knockout: form.value.is_knockout,
      display_order: Number(form.value.display_order) || 1,
      procurement_category_id: form.value.procurement_category_id || null,
      entity_id: form.value.entity_id,
      description: form.value.description
    });
    isSaved.value = true;
    toast.success(`${existing.value.code} updated.`);
  } else {
    const id = Date.now();
    const code = generateCriterionCode(form.value.name);
    evaluationCriteriaStore.value.push({
      id,
      uuid: `ec-${id}`,
      code,
      name: form.value.name.trim(),
      description: form.value.description,
      weight_percent: Number(form.value.weight_percent) || 0,
      maximum_score: Number(form.value.maximum_score) || 100,
      minimum_pass_score: resolvedMinPass,
      is_knockout: form.value.is_knockout,
      display_order: Number(form.value.display_order) || 1,
      criterion_type_lookup_value_id: form.value.criterion_type_lookup_value_id as EvaluationCriterionType,
      scoring_method_lookup_value_id: form.value.scoring_method_lookup_value_id as EvaluationScoringMethod,
      procurement_category_id: form.value.procurement_category_id || null,
      entity_id: form.value.entity_id,
      state: 'active'
    });
    isSaved.value = true;
    toast.success(`${code} created.`);
  }

  router.push('/procurement/evaluation-criteria');
};
</script>

<template>
  <div class="criterion-create-page">
    <!-- Transparent canvas header bar; no [⋮] draft menu because EvaluationCriterion has no draft status -->
    <div class="create-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="false" />
        </template>
      </AppBreadcrumb>

      <div class="top-bar-actions">
        <FormClearUndoButton
          :is-undo="canUndo"
          size="md"
          @clear="clearForm"
          @undo="undoChanges"
        />
        <AppButton variant="primary" size="md" @click="handleSave">Save</AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      action-label="Save"
      @select="goToProblem"
      @action="handleSave"
      @close="clearProblems"
    />

    <div class="clean-card form-card-body">
      <div class="form-grid-3">
        <FormEntitySelect
          v-model="form.entity_id"
          label="Entity"
          placeholder="Select Entity"
          :options="entityOptions"
          :error="fieldErrors.entity"
          data-problem="entity"
          required
        />
        <FormInput v-model="form.name" label="Criterion Name" :error="fieldErrors.name" data-problem="name" required />
        <FormSelect
          v-model="form.criterion_type_lookup_value_id"
          label="Criterion Type"
          placeholder="Select Type"
          :options="criterionTypeOptions"
          :error="fieldErrors.type"
          data-problem="type"
          required
        />
      </div>

      <div class="form-grid-3">
        <FormSelect
          v-model="form.scoring_method_lookup_value_id"
          label="Scoring Method"
          placeholder="Select Method"
          :options="scoringMethodOptions"
          :error="fieldErrors.method"
          data-problem="method"
          required
        />
        <FormSelect
          v-model="form.procurement_category_id"
          label="Procurement Category Scope"
          placeholder="Select Scope"
          :options="[{ value: '', label: 'All Spend Categories' }, ...categoryOptions]"
        />
        <FormInput v-model.number="form.display_order" type="number" label="Display Order" :min="1" />
      </div>

      <div class="form-grid-3">
        <FormInput v-model.number="form.weight_percent" type="number" label="Suggested Weight (%)" :min="0" :max="100" :error="fieldErrors.weight_percent" data-problem="weight_percent" required />
        <FormInput v-model.number="form.maximum_score" type="number" label="Maximum Score" :min="1" :error="fieldErrors.maximum_score" data-problem="maximum_score" required />
        <FormInput
          v-model="form.minimum_pass_score"
          type="number"
          label="Default Min Pass Score"
          :min="0"
          :max="form.maximum_score"
          :error="fieldErrors.min_pass"
          data-problem="min_pass"
        />
      </div>

      <div class="controls-checkbox-grid">
        <FormCheckbox
          v-model="form.is_knockout"
          label="Default Knockout Criterion"
          description="Pre-selected as a knockout gate when added to an RFQ; can be overridden per RFQ before issue."
        />
      </div>
    </div>

    <div class="clean-card accordion-card">
      <div class="card-accordion-header" :class="{ 'is-collapsed': !isDescriptionOpen }" @click="isDescriptionOpen = !isDescriptionOpen">
        <span class="card-accordion-title">Scoring Guidance &amp; Description</span>
        <ChevronDown v-if="isDescriptionOpen" :size="16" class="header-chevron" />
        <ChevronRight v-else :size="16" class="header-chevron" />
      </div>
      <div v-show="isDescriptionOpen" class="card-accordion-body">
        <FormRichText v-model="form.description" :max-length="5000" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.criterion-create-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.create-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: transparent;
  border: none;
  padding: 0;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.clean-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  overflow: hidden;
}

.form-card-body {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.controls-checkbox-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px 16px;
  padding-top: 16px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.accordion-card {
  overflow: hidden;
  border-radius: 12px;
}

.card-accordion-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 16px 24px;
  cursor: pointer;
  user-select: none;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.card-accordion-header.is-collapsed {
  border-bottom: none;
}

.card-accordion-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.header-chevron {
  color: var(--alias-color-text-tertiary, #737373);
}

.card-accordion-body {
  padding: 20px 24px 24px;
}

@media (max-width: 1024px) {
  .form-grid-3,
  .controls-checkbox-grid {
    grid-template-columns: 1fr;
  }
}
</style>
