<script setup lang="ts">
import { ref, computed, watch, onMounted, nextTick } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import {
  AppBreadcrumb,
  BaseButton,
  BaseCollapsible,
  FormClearUndoButton,
  FormEntitySelect,
  FormInput,
  FormRichText,
  FormSelect,
  SaveStateBadge
} from '../../../components/common';
import type { BreadcrumbItem } from '../../../components/common/navigation/AppBreadcrumb.vue';
import { useEditUndo } from '../../../composables/useEditUndo';
import { useToast } from '../../../composables/useToast';
import {
  initiativeCriteriaStore,
  frameworksStore,
  pmsEntityOptions,
  lookupValueStatusOptions,
  getNextId,
  generateCode,
  type LookupValueStatus
} from './pmsFrameworkData';
import { fieldProblems, useProblemChecklist } from '../../../composables/useProblemChecklist';
import ProblemChecklist from '../../../components/common/feedback/ProblemChecklist.vue';

const router = useRouter();
const route = useRoute();
const { toast } = useToast();

const editingId = computed(() => (route.query.editId ? Number(route.query.editId) : null));
const isEditMode = computed(() => editingId.value !== null);
const isSaved = ref(false);
const isHydrating = ref(false);
const fieldErrors = ref<Record<string, string>>({});

const createEmptyForm = () => ({
  entity_id: '',
  name: '',
  performance_framework_id: '',
  weight_percent: '' as number | string,
  max_points: '' as number | string,
  status_lookup_value_id: 'ACCEPT_FOR_THIS' as LookupValueStatus,
  description: ''
});

const form = ref(createEmptyForm());

const frameworkOptions = computed(() =>
  frameworksStore.map((f) => ({ value: String(f.id), label: `${f.name} (${f.code} v${f.version})` }))
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Initiative Criteria', to: '/pms/initiative-criteria' },
  { label: isEditMode.value ? 'Edit Criterion' : 'Create Criterion' }
]);

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isHydrating,
  captureState: () => JSON.parse(JSON.stringify(form.value)),
  restoreState: (snap) => {
    form.value = snap;
  },
  onAfterUndo: () => {
    fieldErrors.value = {};
  }
});

watch(
  form,
  () => {
    if (!isHydrating.value) isSaved.value = false;
  },
  { deep: true }
);

const clearForm = () => {
  clearProblems();
  form.value = createEmptyForm();
  fieldErrors.value = {};
  isSaved.value = false;
};

onMounted(async () => {
  isHydrating.value = true;
  if (editingId.value) {
    const existing = initiativeCriteriaStore.find((c) => c.id === editingId.value);
    if (existing) {
      form.value = {
        entity_id: existing.entity_id ?? '',
        name: existing.name,
        performance_framework_id: existing.performance_framework_id
          ? String(existing.performance_framework_id)
          : '',
        weight_percent: existing.weight_percent,
        max_points: existing.max_points,
        status_lookup_value_id: existing.status_lookup_value_id,
        description: existing.description ?? ''
      };
      isSaved.value = true;
    }
  } else {
    if (route.query.entity_id) form.value.entity_id = String(route.query.entity_id);
    if (route.query.framework_id) {
      form.value.performance_framework_id = String(route.query.framework_id);
    }
    if (route.query.name) form.value.name = String(route.query.name);
    if (route.query.weight) form.value.weight_percent = Number(route.query.weight);
    if (route.query.max_points) form.value.max_points = Number(route.query.max_points);
  }
  await nextTick();
  captureBaseline();
  isHydrating.value = false;
});

/** Reads the form only, so the checklist can run it on every edit. */
function collectErrors(): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.value.name.trim()) errors.name = 'Name is required.';
  if (form.value.weight_percent === '' || Number(form.value.weight_percent) <= 0 || Number(form.value.weight_percent) > 100) {
    errors.weight_percent = 'Weight must be between 0.01 and 100.';
  }
  if (form.value.max_points === '' || Number(form.value.max_points) <= 0) {
    errors.max_points = 'Max points must be greater than 0.';
  }
  return errors;
}

const {
  items: problemItems,
  isOpen: hasProblems,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(() => fieldProblems(collectErrors()));

/** An inline error goes away once its field is fixed, in step with the checklist. */
watch(
  form,
  () => {
    const left: Record<string, string> = collectErrors();
    fieldErrors.value = Object.fromEntries(
      Object.entries(fieldErrors.value).filter(([key]) => left[key])
    );
  },
  { deep: true }
);

const handleSave = () => {
  fieldErrors.value = collectErrors();
  if (!checkProblems()) return;

  const nowDate = new Date().toISOString().split('T')[0];
  if (isEditMode.value && editingId.value) {
    const existing = initiativeCriteriaStore.find((c) => c.id === editingId.value);
    if (existing) {
      Object.assign(existing, {
        entity_id: form.value.entity_id || null,
        name: form.value.name.trim(),
        performance_framework_id: form.value.performance_framework_id
          ? Number(form.value.performance_framework_id)
          : null,
        weight_percent: Number(form.value.weight_percent),
        max_points: Number(form.value.max_points),
        status_lookup_value_id: form.value.status_lookup_value_id,
        description: form.value.description.trim() || null,
        updated_at: nowDate
      });
    }
  } else {
    initiativeCriteriaStore.push({
      id: getNextId(initiativeCriteriaStore),
      uuid: `ic-${Date.now()}`,
      performance_framework_id: form.value.performance_framework_id
        ? Number(form.value.performance_framework_id)
        : null,
      code: generateCode('CRIT', form.value.name),
      name: form.value.name.trim(),
      description: form.value.description.trim() || null,
      weight_percent: Number(form.value.weight_percent),
      max_points: Number(form.value.max_points),
      entity_id: form.value.entity_id || null,
      status_lookup_value_id: form.value.status_lookup_value_id,
      user_id: 14,
      state: 1,
      created_at: nowDate,
      updated_at: nowDate
    });
  }

  isSaved.value = true;
  toast.success(
    isEditMode.value ? 'Criterion Updated' : 'Criterion Created',
    `${form.value.name.trim()} saved.`
  );
  router.push('/pms/initiative-criteria');
};
</script>

<template>
  <div class="create-page">
    <div class="top-bar">
      <AppBreadcrumb :items="breadcrumbItems">
        <template #badge>
          <SaveStateBadge :is-saved="isSaved" :is-draft="false" />
        </template>
      </AppBreadcrumb>

      <div class="top-bar-actions">
        <FormClearUndoButton :can-undo="canUndo" @clear="clearForm" @undo="undoChanges" />
        <BaseButton variant="primary" size="sm" @click="handleSave">Save</BaseButton>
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

    <div class="form-card">
      <div class="form-grid-3">
        <FormEntitySelect
          v-model="form.entity_id"
          label="Entity"
          :options="pmsEntityOptions"
          clearable
        />
        <FormInput v-model="form.name" label="Name" required :error="fieldErrors.name" data-problem="name" />
        <FormSelect
          v-model="form.performance_framework_id"
          label="Framework"
          placeholder="Select Framework"
          :options="frameworkOptions"
          clearable
        />
        <FormInput
          v-model="form.weight_percent"
          type="number"
          label="Weight (%)"
          required
          :error="fieldErrors.weight_percent"
          data-problem="weight_percent"
        />
        <FormInput
          v-model="form.max_points"
          type="number"
          label="Max Points"
          required
          :error="fieldErrors.max_points"
          data-problem="max_points"
        />
        <FormSelect
          v-model="form.status_lookup_value_id"
          label="Status"
          placeholder="Select Status"
          :options="lookupValueStatusOptions"
        />
      </div>
    </div>

    <BaseCollapsible title="Scoring Guidance" chevron-position="inline" :default-open="false" radius="md">
      <FormRichText v-model="form.description" placeholder="" :max-length="5000" />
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

.top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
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
}

@media (max-width: 1024px) {
  .form-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .form-grid-3 {
    grid-template-columns: 1fr;
  }
}
</style>
