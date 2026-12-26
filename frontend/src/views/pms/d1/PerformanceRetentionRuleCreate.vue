<script setup lang="ts">
import { ref, computed, watch, onMounted, nextTick } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import {
  AppBreadcrumb,
  BaseAlert,
  BaseButton,
  BaseCollapsible,
  FormCheckbox,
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
  retentionRulesStore,
  frameworksStore,
  directivesStore,
  pmsEntityOptions,
  recordClassOptions,
  retentionAnchorOptions,
  retentionDisposalOptions,
  lookupValueStatusOptions,
  getNextId,
  generateCode,
  getOptionLabel,
  type RetentionAnchor,
  type RetentionDisposal,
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
  record_class: '',
  retention_years: '' as number | string,
  retention_from_lookup_value_id: '' as RetentionAnchor | '',
  disposal_action_lookup_value_id: '' as RetentionDisposal | '',
  performance_framework_id: '',
  performance_directive_id: '',
  status_lookup_value_id: 'ACCEPT_FOR_THIS' as LookupValueStatus,
  is_legal_hold_exempt: false,
  note: ''
});

const form = ref(createEmptyForm());

const frameworkOptions = computed(() =>
  frameworksStore.map((f) => ({ value: String(f.id), label: `${f.name} (${f.code} v${f.version})` }))
);

const directiveOptions = computed(() =>
  directivesStore.map((d) => ({ value: String(d.id), label: `${d.name} (${d.code})` }))
);

// Platform default floor for the chosen record_class (tenants may only lengthen)
const platformMinimumYears = computed(() => {
  if (!form.value.record_class || !form.value.entity_id) return null;
  const platformRule = retentionRulesStore.find(
    (r) =>
      r.entity_id === null &&
      r.record_class === form.value.record_class &&
      r.id !== editingId.value
  );
  return platformRule ? platformRule.retention_years : null;
});

const policyPreviewSentence = computed(() => {
  if (
    !form.value.record_class ||
    !form.value.retention_years ||
    !form.value.retention_from_lookup_value_id ||
    !form.value.disposal_action_lookup_value_id
  ) {
    return '';
  }
  const anchor = getOptionLabel(
    retentionAnchorOptions,
    form.value.retention_from_lookup_value_id
  ).toLowerCase();
  const disposal = getOptionLabel(
    retentionDisposalOptions,
    form.value.disposal_action_lookup_value_id
  ).toLowerCase();
  const yrs = Number(form.value.retention_years);
  const hold = form.value.is_legal_hold_exempt
    ? 'Exempt from grievance/appeal legal holds.'
    : 'Kept past window while referenced by a grievance or appeal.';
  return `${form.value.record_class} records are retained for ${yrs} year${yrs === 1 ? '' : 's'} from ${anchor}, then ${disposal}. ${hold}`;
});

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Record Retention Rules', to: '/pms/retention-rules' },
  { label: isEditMode.value ? 'Edit Retention Rule' : 'Create Retention Rule' }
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
  if (!editingId.value) return;
  const existing = retentionRulesStore.find((r) => r.id === editingId.value);
  if (!existing) return;

  isHydrating.value = true;
  form.value = {
    entity_id: existing.entity_id ?? '',
    name: existing.name,
    record_class: existing.record_class,
    retention_years: existing.retention_years,
    retention_from_lookup_value_id: existing.retention_from_lookup_value_id,
    disposal_action_lookup_value_id: existing.disposal_action_lookup_value_id,
    performance_framework_id: existing.performance_framework_id
      ? String(existing.performance_framework_id)
      : '',
    performance_directive_id: existing.performance_directive_id
      ? String(existing.performance_directive_id)
      : '',
    status_lookup_value_id: existing.status_lookup_value_id,
    is_legal_hold_exempt: existing.is_legal_hold_exempt,
    note: existing.note ?? ''
  };
  isSaved.value = true;
  await nextTick();
  captureBaseline();
  isHydrating.value = false;
});

/** Reads the form only, so the checklist can run it on every edit. */
function collectErrors(): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.value.name.trim()) errors.name = 'Name is required.';
  if (!form.value.record_class) errors.record_class = 'Record class is required.';
  if (form.value.retention_years === '' || Number(form.value.retention_years) < 1) {
    errors.retention_years = 'Retention years must be at least 1.';
  } else if (
    platformMinimumYears.value !== null &&
    Number(form.value.retention_years) < platformMinimumYears.value
  ) {
    errors.retention_years = `Cannot shorten below platform minimum of ${platformMinimumYears.value} years.`;
  }
  if (!form.value.retention_from_lookup_value_id) {
    errors.retention_from_lookup_value_id = 'Retention anchor is required.';
  }
  if (!form.value.disposal_action_lookup_value_id) {
    errors.disposal_action_lookup_value_id = 'Disposal action is required.';
  }

  // UNIQUE (entity_id, record_class) NULLS NOT DISTINCT
  const duplicate = retentionRulesStore.some(
    (r) =>
      r.id !== editingId.value &&
      (r.entity_id || '') === (form.value.entity_id || '') &&
      r.record_class === form.value.record_class
  );
  if (duplicate) {
    errors.record_class = 'A retention rule already exists for this entity and record class.';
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
    const existing = retentionRulesStore.find((r) => r.id === editingId.value);
    if (existing) {
      Object.assign(existing, {
        entity_id: form.value.entity_id || null,
        name: form.value.name.trim(),
        record_class: form.value.record_class,
        retention_years: Number(form.value.retention_years),
        retention_from_lookup_value_id: form.value.retention_from_lookup_value_id as RetentionAnchor,
        disposal_action_lookup_value_id: form.value.disposal_action_lookup_value_id as RetentionDisposal,
        performance_framework_id: form.value.performance_framework_id
          ? Number(form.value.performance_framework_id)
          : null,
        performance_directive_id: form.value.performance_directive_id
          ? Number(form.value.performance_directive_id)
          : null,
        status_lookup_value_id: form.value.status_lookup_value_id,
        is_legal_hold_exempt: form.value.is_legal_hold_exempt,
        note: form.value.note.trim() || null,
        updated_at: nowDate
      });
    }
  } else {
    retentionRulesStore.push({
      id: getNextId(retentionRulesStore),
      uuid: `ret-${Date.now()}`,
      code: generateCode('RET', form.value.record_class),
      name: form.value.name.trim(),
      retention_years: Number(form.value.retention_years),
      record_class: form.value.record_class,
      performance_framework_id: form.value.performance_framework_id
        ? Number(form.value.performance_framework_id)
        : null,
      retention_from_lookup_value_id: form.value.retention_from_lookup_value_id as RetentionAnchor,
      disposal_action_lookup_value_id: form.value.disposal_action_lookup_value_id as RetentionDisposal,
      is_legal_hold_exempt: form.value.is_legal_hold_exempt,
      note: form.value.note.trim() || null,
      performance_directive_id: form.value.performance_directive_id
        ? Number(form.value.performance_directive_id)
        : null,
      entity_id: form.value.entity_id || null,
      is_system: false,
      status_lookup_value_id: form.value.status_lookup_value_id,
      user_id: 14,
      state: 1,
      created_at: nowDate,
      updated_at: nowDate
    });
  }

  isSaved.value = true;
  toast.success(
    isEditMode.value ? 'Retention Rule Updated' : 'Retention Rule Created',
    `${form.value.name.trim()} saved.`
  );
  router.push('/pms/retention-rules');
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
          v-model="form.record_class"
          label="Record Class"
          placeholder="Select Class"
          required
          :options="recordClassOptions"
          :error="fieldErrors.record_class"
          data-problem="record_class"
        />
        <FormInput
          v-model="form.retention_years"
          type="number"
          label="Retention (Years)"
          required
          :hint="platformMinimumYears !== null ? `Platform floor: ${platformMinimumYears} years (tenants may only lengthen)` : ''"
          :error="fieldErrors.retention_years"
          data-problem="retention_years"
        />
        <FormSelect
          v-model="form.retention_from_lookup_value_id"
          label="Retention Anchor"
          placeholder="Select Anchor"
          required
          :options="retentionAnchorOptions"
          :error="fieldErrors.retention_from_lookup_value_id"
          data-problem="retention_from_lookup_value_id"
        />
        <FormSelect
          v-model="form.disposal_action_lookup_value_id"
          label="Disposal Action"
          placeholder="Select Action"
          required
          :options="retentionDisposalOptions"
          :error="fieldErrors.disposal_action_lookup_value_id"
          data-problem="disposal_action_lookup_value_id"
        />
        <FormSelect
          v-model="form.performance_framework_id"
          label="Framework"
          placeholder="Select Framework"
          :options="frameworkOptions"
          clearable
        />
        <FormSelect
          v-model="form.performance_directive_id"
          label="Directive"
          placeholder="Select Directive"
          :options="directiveOptions"
          clearable
        />
        <FormSelect
          v-model="form.status_lookup_value_id"
          label="Status"
          placeholder="Select Status"
          :options="lookupValueStatusOptions"
        />
      </div>

      <div class="controls-checkbox-grid">
        <FormCheckbox
          v-model="form.is_legal_hold_exempt"
          label="Legal Hold Exempt"
          description="When unchecked, records referenced by a grievance or appeal are kept past their retention window."
        />
      </div>

      <BaseAlert
        v-if="policyPreviewSentence"
        status="info"
        type="subtle"
        title="Rule Readback"
        :description="policyPreviewSentence"
      />
    </div>

    <BaseCollapsible title="Legal Basis" chevron-position="inline" :default-open="false" radius="md">
      <FormRichText v-model="form.note" placeholder="" :max-length="5000" />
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

.controls-checkbox-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px 16px;
}

@media (max-width: 1024px) {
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
