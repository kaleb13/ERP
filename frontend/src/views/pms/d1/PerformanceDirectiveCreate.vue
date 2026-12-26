<script setup lang="ts">
import { ref, computed, watch, onMounted, nextTick } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import {
  AppBreadcrumb,
  BaseButton,
  BaseCollapsible,
  FormClearUndoButton,
  FormEntitySelect,
  FormFileUpload,
  FormInput,
  FormRichText,
  FormSelect,
  SaveStateBadge
} from '../../../components/common';
import type { BreadcrumbItem } from '../../../components/common/navigation/AppBreadcrumb.vue';
import type { SelectedSingleFilePayload } from '../../../components/common/forms/FormFileUpload.vue';
import { useEditUndo } from '../../../composables/useEditUndo';
import { useToast } from '../../../composables/useToast';
import {
  directivesStore,
  pmsEntityOptions,
  policySourceTypeOptions,
  lookupValueStatusOptions,
  getDirectiveById,
  getNextId,
  generateCode,
  upsertDirectiveAttachment,
  removeDirectiveAttachments,
  type PolicySourceType,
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
  instrument_type_lookup_value_id: '' as PolicySourceType | '',
  directive_number: '',
  issuing_body: '',
  issued_date: '',
  parent_id: '',
  effective_from: '',
  effective_to: '',
  superseded_by_id: '',
  status_lookup_value_id: 'ACCEPT_FOR_THIS' as LookupValueStatus,
  attachment_ref: '',
  summary: ''
});

const form = ref(createEmptyForm());
const pendingAttachment = ref<{
  file_name: string;
  mime_type: string;
  file_size: number;
  data_url: string | null;
} | null>(null);
const removedAttachment = ref(false);

const handleFileSelected = (payload: SelectedSingleFilePayload) => {
  pendingAttachment.value = {
    file_name: payload.fileName,
    mime_type: payload.mimeType || 'application/pdf',
    file_size: payload.fileSize,
    data_url: payload.dataUrl
  };
  removedAttachment.value = false;
};

const handleFileRemoved = () => {
  pendingAttachment.value = null;
  removedAttachment.value = true;
};

const otherDirectiveOptions = computed(() =>
  directivesStore
    .filter((d) => d.id !== editingId.value)
    .map((d) => ({ value: String(d.id), label: `${d.name} (${d.code})` }))
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Performance Directives', to: '/pms/directives' },
  { label: isEditMode.value ? 'Edit Directive' : 'Create Directive' }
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
    const existing = getDirectiveById(editingId.value);
    if (existing) {
      form.value = {
        entity_id: existing.entity_id ?? '',
        name: existing.name,
        instrument_type_lookup_value_id: existing.instrument_type_lookup_value_id,
        directive_number: existing.directive_number ?? '',
        issuing_body: existing.issuing_body ?? '',
        issued_date: existing.issued_date ?? '',
        parent_id: existing.parent_id ? String(existing.parent_id) : '',
        effective_from: existing.effective_from,
        effective_to: existing.effective_to ?? '',
        superseded_by_id: existing.superseded_by_id ? String(existing.superseded_by_id) : '',
        status_lookup_value_id: existing.status_lookup_value_id,
        attachment_ref: existing.attachment_ref ?? '',
        summary: existing.summary ?? ''
      };
      isSaved.value = true;
    }
  } else {
    // Hydrate from QuickCreateModal "Expand Full Form" query if provided
    if (route.query.entity_id) form.value.entity_id = String(route.query.entity_id);
    if (route.query.name) form.value.name = String(route.query.name);
    if (route.query.type) {
      form.value.instrument_type_lookup_value_id = String(route.query.type) as PolicySourceType;
    }
    if (route.query.number) form.value.directive_number = String(route.query.number);
    if (route.query.effective_from) form.value.effective_from = String(route.query.effective_from);
  }
  await nextTick();
  captureBaseline();
  isHydrating.value = false;
});

/** Reads the form only, so the checklist can run it on every edit. */
function collectErrors(): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.value.name.trim()) errors.name = 'Name is required.';
  if (!form.value.instrument_type_lookup_value_id) {
    errors.instrument_type_lookup_value_id = 'Instrument type is required.';
  }
  if (!form.value.effective_from) {
    errors.effective_from = 'Effective from date is required.';
  }
  if (
    form.value.effective_to &&
    form.value.effective_from &&
    form.value.effective_to < form.value.effective_from
  ) {
    errors.effective_to = 'Effective to must be on or after effective from.';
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
  let savedDirectiveId = editingId.value;
  if (isEditMode.value && editingId.value) {
    const existing = getDirectiveById(editingId.value);
    if (existing) {
      Object.assign(existing, {
        entity_id: form.value.entity_id || null,
        name: form.value.name.trim(),
        instrument_type_lookup_value_id: form.value.instrument_type_lookup_value_id as PolicySourceType,
        directive_number: form.value.directive_number.trim() || null,
        issuing_body: form.value.issuing_body.trim() || null,
        issued_date: form.value.issued_date || null,
        parent_id: form.value.parent_id ? Number(form.value.parent_id) : null,
        effective_from: form.value.effective_from,
        effective_to: form.value.effective_to || null,
        superseded_by_id: form.value.superseded_by_id ? Number(form.value.superseded_by_id) : null,
        status_lookup_value_id: form.value.status_lookup_value_id,
        attachment_ref: form.value.attachment_ref || null,
        summary: form.value.summary.trim() || null,
        updated_at: nowDate
      });
    }
  } else {
    savedDirectiveId = getNextId(directivesStore);
    directivesStore.unshift({
      id: savedDirectiveId,
      uuid: `dir-${Date.now()}`,
      code: generateCode('DIR', form.value.name),
      name: form.value.name.trim(),
      directive_number: form.value.directive_number.trim() || null,
      issuing_body: form.value.issuing_body.trim() || null,
      issued_date: form.value.issued_date || null,
      instrument_type_lookup_value_id: form.value.instrument_type_lookup_value_id as PolicySourceType,
      parent_id: form.value.parent_id ? Number(form.value.parent_id) : null,
      effective_from: form.value.effective_from,
      effective_to: form.value.effective_to || null,
      superseded_by_id: form.value.superseded_by_id ? Number(form.value.superseded_by_id) : null,
      summary: form.value.summary.trim() || null,
      attachment_ref: form.value.attachment_ref || null,
      entity_id: form.value.entity_id || null,
      is_system: false,
      status_lookup_value_id: form.value.status_lookup_value_id,
      user_id: 14,
      state: 1,
      created_at: nowDate,
      updated_at: nowDate
    });
  }

  if (savedDirectiveId) {
    if (pendingAttachment.value) {
      upsertDirectiveAttachment(savedDirectiveId, pendingAttachment.value);
    } else if (removedAttachment.value || !form.value.attachment_ref) {
      removeDirectiveAttachments(savedDirectiveId);
    }
  }

  isSaved.value = true;
  toast.success(
    isEditMode.value ? 'Directive Updated' : 'Directive Created',
    `${form.value.name.trim()} saved.`
  );
  router.push('/pms/directives');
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
          v-model="form.instrument_type_lookup_value_id"
          label="Type"
          placeholder="Select Type"
          required
          :options="policySourceTypeOptions"
          :error="fieldErrors.instrument_type_lookup_value_id"
          data-problem="instrument_type_lookup_value_id"
        />
        <FormInput v-model="form.directive_number" label="Directive Number" />
        <FormInput v-model="form.issuing_body" label="Issuing Body" />
        <FormInput v-model="form.issued_date" type="date" label="Issued Date" />
        <FormInput
          v-model="form.effective_from"
          type="date"
          label="Effective From"
          required
          :error="fieldErrors.effective_from"
          data-problem="effective_from"
        />
        <FormInput
          v-model="form.effective_to"
          type="date"
          label="Effective To"
          :error="fieldErrors.effective_to"
          data-problem="effective_to"
        />
        <FormSelect
          v-model="form.status_lookup_value_id"
          label="Status"
          placeholder="Select Status"
          :options="lookupValueStatusOptions"
        />
        <FormSelect
          v-model="form.parent_id"
          label="Parent Instrument"
          placeholder="Select Instrument"
          :options="otherDirectiveOptions"
          clearable
          searchable
        />
        <FormSelect
          v-model="form.superseded_by_id"
          label="Superseded By"
          placeholder="Select Instrument"
          :options="otherDirectiveOptions"
          clearable
          searchable
        />
      </div>
    </div>

    <div class="form-card">
      <FormFileUpload
        v-model:file-ref="form.attachment_ref"
        label="Instrument Document"
        optional
        single
        size="sm"
        accept=".pdf,.doc,.docx"
        formats="PDF, DOC, DOCX"
        hint="Attached through core DocumentAttachment (HR:PerformanceDirective)."
        @file-selected="handleFileSelected"
        @remove-file="handleFileRemoved"
      />
    </div>

    <BaseCollapsible title="Summary" chevron-position="inline" :default-open="false" radius="md">
      <FormRichText v-model="form.summary" placeholder="" :max-length="5000" />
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
