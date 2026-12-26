<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { CopyPlus } from 'lucide-vue-next';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { fieldProblems, useProblemChecklist } from '../../composables/useProblemChecklist';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import {
  procurementClausesStore,
  clauseTypeOptions,
  contractTypeOptions,
  getLiveProcurementCategoryOptions,
  isClauseVersionUsed,
  getContractsUsingClause,
  CLAUSE_PLACEHOLDER_REFERENCE,
  todayIso,
  stripRichHtml,
  type ClauseType,
  type ContractType,
  type ProcurementClauseRecord
} from './contractGuaranteeClaimData';

const router = useRouter();
const route = useRoute();
const { toast } = useToast();

const editingId = computed(() => (route.params.id ? Number(route.params.id) : null));
const existingClause = computed(() =>
  editingId.value
    ? procurementClausesStore.value.find((c) => c.id === editingId.value) ?? null
    : null
);
const isEditMode = computed(() => Boolean(existingClause.value));
const usedByContracts = computed(() =>
  existingClause.value ? getContractsUsingClause(existingClause.value.id) : []
);
const isUsedVersionLocked = computed(() =>
  Boolean(existingClause.value && isClauseVersionUsed(existingClause.value.id))
);

const newVersionFromId = computed(() =>
  !isEditMode.value && route.query.newVersionFrom ? Number(route.query.newVersionFrom) : null
);
const newVersionSource = computed(() =>
  newVersionFromId.value
    ? procurementClausesStore.value.find((c) => c.id === newVersionFromId.value) ?? null
    : null
);

const categoryOptions = computed(() => getLiveProcurementCategoryOptions());
const isSaved = ref(Boolean(existingClause.value));
const isHydrating = ref(false);

const createEmptyForm = () => ({
  code: '',
  title: '',
  body: '',
  is_mandatory: false,
  version_number: 1,
  effective_from: todayIso(),
  effective_to: '',
  display_order: String(procurementClausesStore.value.length + 1),
  clause_type: '' as ClauseType | '',
  contract_type: '' as ContractType | '',
  procurement_category_id: ''
});

const computeNextVersion = (code: string, baseVersion: number): number => {
  const normalized = code.trim().toUpperCase();
  const matchingVersions = procurementClausesStore.value
    .filter((c) => c.code.toUpperCase() === normalized)
    .map((c) => c.version_number);
  return Math.max(baseVersion, ...matchingVersions, 0) + 1;
};

// 100% SQL-backed columns (zero phantom noExpiryDate boolean)
const createDefaultForm = () => {
  if (existingClause.value) {
    const c = existingClause.value;
    return {
      code: c.code,
      title: c.title,
      body: c.body,
      is_mandatory: c.is_mandatory,
      version_number: c.version_number,
      effective_from: c.effective_from || todayIso(),
      effective_to: c.effective_to || '',
      display_order: String(c.display_order),
      clause_type: c.clause_type as ClauseType,
      contract_type: (c.contract_type || '') as ContractType | '',
      procurement_category_id: c.procurement_category_id ? String(c.procurement_category_id) : ''
    };
  }
  if (newVersionSource.value) {
    const s = newVersionSource.value;
    return {
      code: s.code,
      title: s.title,
      body: s.body,
      is_mandatory: s.is_mandatory,
      version_number: computeNextVersion(s.code, s.version_number),
      effective_from: todayIso(),
      effective_to: '',
      display_order: String(s.display_order),
      clause_type: s.clause_type as ClauseType,
      contract_type: (s.contract_type || '') as ContractType | '',
      procurement_category_id: s.procurement_category_id ? String(s.procurement_category_id) : ''
    };
  }
  return {
    code: '',
    title: '',
    body: '',
    is_mandatory: false,
    version_number: 1,
    effective_from: todayIso(),
    effective_to: '',
    display_order: String(procurementClausesStore.value.length + 1),
    clause_type: '' as ClauseType | '',
    contract_type: '' as ContractType | '',
    procurement_category_id: ''
  };
};

const form = ref(createDefaultForm());
const fieldErrors = ref<Record<string, string>>({});

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isHydrating,
  captureState: () => ({ form: form.value }),
  restoreState: (snap) => {
    form.value = snap.form;
  },
  onAfterUndo: () => {
    fieldErrors.value = {};
  }
});
captureBaseline();

const clearError = (key: string) => {
  if (fieldErrors.value[key]) delete fieldErrors.value[key];
};

watch(
  () => route.fullPath,
  () => {
    isHydrating.value = true;
    form.value = createDefaultForm();
    fieldErrors.value = {};
    clearProblems();
    isSaved.value = Boolean(existingClause.value);
    captureBaseline();
    isHydrating.value = false;
  }
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Procurement Contracts', to: '/procurement/contracts?tab=clauses' },
  {
    label: isEditMode.value
      ? `${isUsedVersionLocked.value ? 'View' : 'Edit'} ${existingClause.value?.code || form.value.code} (v${form.value.version_number})`
      : newVersionSource.value
        ? `New Version ${newVersionSource.value.code} (v${form.value.version_number})`
        : 'Create Clause'
  }
]);

const insertPlaceholderToken = (token: string) => {
  if (isUsedVersionLocked.value) return;
  const current = form.value.body || '';
  form.value.body = current ? `${current} ${token}` : token;
  clearError('body');
};

watch(
  form,
  () => {
    if (!isHydrating.value) isSaved.value = false;
  },
  { deep: true }
);

const clearForm = () => {
  if (isUsedVersionLocked.value) return;
  form.value = createEmptyForm();
  fieldErrors.value = {};
  clearProblems();
  isSaved.value = false;
  toast.info('Form cleared.');
};

/** Reads the form only, so the checklist can run it on every edit. */
const collectErrors = (): Record<string, string> => {
  const errors: Record<string, string> = {};
  if (!form.value.code.trim()) {
    errors.code = 'Clause code is required.';
  }
  if (!form.value.title.trim()) {
    errors.title = 'Clause name is required.';
  }
  if (!form.value.clause_type) {
    errors.clause_type = 'Select a clause type.';
  }
  if (!form.value.effective_from) {
    errors.effective_from = 'Effective From date is required.';
  }
  if (form.value.effective_to && form.value.effective_to < form.value.effective_from) {
    errors.effective_to = 'Effective To must be on or after Effective From.';
  }
  if (!stripRichHtml(form.value.body)) {
    errors.body = 'Clause body text is required.';
  }

  const normalizedCode = form.value.code.trim().toUpperCase();
  const duplicate = procurementClausesStore.value.find(
    (c) =>
      c.code.toUpperCase() === normalizedCode &&
      c.version_number === Number(form.value.version_number) &&
      c.id !== existingClause.value?.id
  );
  if (duplicate) {
    errors.code = `Clause ${normalizedCode} v${form.value.version_number} already exists.`;
  }

  return errors;
};

const {
  items: problemItems,
  isOpen: hasProblems,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(() => fieldProblems(collectErrors()));

const validateForm = (): boolean => {
  fieldErrors.value = collectErrors();
  return checkProblems();
};

const handleSave = () => {
  if (isUsedVersionLocked.value) {
    toast.error('Used clause versions are immutable. Create a new version instead.');
    return;
  }
  if (!validateForm()) return;

  const normalizedCode = form.value.code.trim().toUpperCase();
  const categoryName =
    categoryOptions.value.find((c) => c.value === form.value.procurement_category_id)?.label ||
    null;
  const cleanBody = stripRichHtml(form.value.body);

  if (existingClause.value) {
    existingClause.value.code = normalizedCode;
    existingClause.value.title = form.value.title.trim();
    existingClause.value.body = cleanBody;
    existingClause.value.is_mandatory = form.value.is_mandatory;
    existingClause.value.effective_from = form.value.effective_from;
    existingClause.value.effective_to = form.value.effective_to || null;
    existingClause.value.display_order = Math.max(1, Number(form.value.display_order || 1));
    existingClause.value.clause_type = form.value.clause_type as ClauseType;
    existingClause.value.contract_type = (form.value.contract_type || null) as ContractType | null;
    existingClause.value.procurement_category_id = form.value.procurement_category_id
      ? Number(form.value.procurement_category_id)
      : null;
    existingClause.value.procurement_category_name = categoryName;

    isSaved.value = true;
    toast.success(`Updated clause ${existingClause.value.code} (v${existingClause.value.version_number}).`);
    router.push('/procurement/contracts?tab=clauses');
    return;
  }

  const nextId = Math.max(0, ...procurementClausesStore.value.map((c) => c.id)) + 1;
  const newRecord: ProcurementClauseRecord = {
    id: nextId,
    code: normalizedCode,
    title: form.value.title.trim(),
    body: cleanBody,
    is_mandatory: form.value.is_mandatory,
    version_number: Number(form.value.version_number || 1),
    effective_from: form.value.effective_from || todayIso(),
    effective_to: form.value.effective_to || null,
    display_order: Math.max(1, Number(form.value.display_order || 1)),
    clause_type: form.value.clause_type as ClauseType,
    contract_type: (form.value.contract_type || null) as ContractType | null,
    procurement_category_id: form.value.procurement_category_id
      ? Number(form.value.procurement_category_id)
      : null,
    procurement_category_name: categoryName,
    state: 'active'
  };

  procurementClausesStore.value.unshift(newRecord);
  isSaved.value = true;
  toast.success(`Saved clause ${newRecord.code} (v${newRecord.version_number}).`);
  router.push('/procurement/contracts?tab=clauses');
};
</script>

<template>
  <div class="create-page">
    <!-- Transparent Top Breadcrumb & Actions Row -->
    <div class="create-header-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :is-saved="isSaved" :is-draft="false" />
        </template>
      </AppBreadcrumb>

      <div class="top-bar-actions">
        <template v-if="isUsedVersionLocked && existingClause">
          <AppButton
            variant="primary"
            size="md"
            @click="router.push(`/procurement/clauses/create?newVersionFrom=${existingClause.id}`)"
          >
            <template #icon-left><CopyPlus :size="14" /></template>
            Create Version
          </AppButton>
        </template>
        <template v-else>
          <FormClearUndoButton
            :is-undo="canUndo"
            size="md"
            @clear="clearForm"
            @undo="undoChanges"
          />
          <AppButton variant="primary" size="md" @click="handleSave">
            Save
          </AppButton>
        </template>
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

    <!-- Main Form Card (Zero section title or description) -->
    <div class="form-card">
      <BaseAlert
        v-if="isUsedVersionLocked && existingClause"
        type="subtle"
        status="warning"
        title="Used Clause Version Is Read-Only"
        :description="`Clause ${existingClause.code} v${existingClause.version_number} is referenced by ${usedByContracts.map((c) => c.contract_number).join(', ')} and cannot be modified in place. Publish v${computeNextVersion(existingClause.code, existingClause.version_number)} instead.`"
      />

      <div class="form-grid-3">
        <FormInput
          v-model="form.code"
          label="Clause Code"
          :error="fieldErrors.code"
          data-problem="code"
          :disabled="isUsedVersionLocked || Boolean(newVersionSource)"
          :required="true"
          @update:model-value="clearError('code')"
        />

        <FormInput
          v-model="form.title"
          label="Clause Name"
          :error="fieldErrors.title"
          data-problem="title"
          :disabled="isUsedVersionLocked"
          :required="true"
          @update:model-value="clearError('title')"
        />

        <FormSelect
          v-model="form.clause_type"
          label="Clause Type"
          placeholder="Select Clause Type"
          :options="clauseTypeOptions"
          :error="fieldErrors.clause_type"
          data-problem="clause_type"
          :disabled="isUsedVersionLocked"
          :required="true"
          :teleport="true"
          @update:model-value="clearError('clause_type')"
        />

        <FormSelect
          v-model="form.contract_type"
          label="Contract Type Scope"
          placeholder="All Contract Types"
          :options="contractTypeOptions"
          :clearable="true"
          :disabled="isUsedVersionLocked"
          :teleport="true"
        />

        <FormSelect
          v-model="form.procurement_category_id"
          label="Category Scope"
          placeholder="All Categories"
          :options="categoryOptions"
          :clearable="true"
          :disabled="isUsedVersionLocked"
          :teleport="true"
        />

        <FormInput
          v-model="form.effective_from"
          type="date"
          label="Effective From"
          :error="fieldErrors.effective_from"
          data-problem="effective_from"
          :disabled="isUsedVersionLocked"
          :required="true"
          @update:model-value="clearError('effective_from')"
        />

        <FormInput
          v-model="form.effective_to"
          type="date"
          label="Effective To"
          :error="fieldErrors.effective_to"
          data-problem="effective_to"
          :disabled="isUsedVersionLocked"
          @update:model-value="clearError('effective_to')"
        />

        <FormInput
          v-model="form.display_order"
          type="number"
          label="Display Order"
          :disabled="isUsedVersionLocked"
        />

        <FormInput
          :model-value="`v${form.version_number}`"
          label="Version Number"
          :disabled="true"
        />
      </div>

      <div class="checkbox-row">
        <FormCheckbox
          v-model="form.is_mandatory"
          label="Mandatory Clause"
          description="Always inserted automatically into matching procurement contracts."
          :disabled="isUsedVersionLocked"
        />
      </div>
    </div>

    <!-- Clause Body & Placeholders (Required) -->
    <div class="form-card">
      <div class="body-stack">
        <FormRichText
          v-model="form.body"
          label="Clause Body"
          required
          placeholder=""
          :max-length="5000"
          :error="fieldErrors.body"
          data-problem="body"
          :disabled="isUsedVersionLocked"
          @update:model-value="clearError('body')"
        />

        <div class="placeholder-bar">
          <span class="placeholder-label">Placeholders:</span>
          <button
            v-for="token in CLAUSE_PLACEHOLDER_REFERENCE"
            :key="token"
            type="button"
            class="placeholder-chip"
            :disabled="isUsedVersionLocked"
            @mousedown.prevent
            @click="insertPlaceholderToken(token)"
          >
            {{ token }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.create-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
  font-family: var(--qmt-font-family-sans);
}

.create-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  background: transparent;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.form-card {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 24px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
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

.checkbox-row {
  display: flex;
  align-items: center;
  padding-top: 4px;
}

.body-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.placeholder-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.placeholder-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.placeholder-chip {
  padding: 4px 10px;
  border-radius: 9999px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background: var(--alias-color-background-primary, #fafafa);
  font-family: inherit;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  transition: background-color 0.12s ease, border-color 0.12s ease;
}

.placeholder-chip:hover:not(:disabled) {
  background: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  border-color: var(--alias-color-border-brand, #0b529c);
  color: var(--alias-color-text-brand, #0b529c);
}

.placeholder-chip:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
