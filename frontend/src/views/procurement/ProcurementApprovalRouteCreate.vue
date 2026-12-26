<!--
  ══════════════════════════════════════════════════════════════════════════════
  HALETA ERP ARCHITECTURAL SPECIFICATION — ENTITY CREATION STANDARD:
  1. DESCRIPTION INVARIANT: NEVER place descriptions as a textarea in the master card.
     Always render in a dedicated collapsible card (<div class="clean-card accordion-card">)
     with overflow: hidden and border-radius: 12px using <FormRichText />.
  2. CONTROLS: All boolean flags must use <FormCheckbox /> with Title + Description.
  3. TOP BAR: Breadcrumb sits directly on canvas; Save button has ZERO icons.
  4. SELECTORS: All placeholder text strictly follows "Select [core noun]".
  ══════════════════════════════════════════════════════════════════════════════
-->
<script setup lang="ts">
import { ref, computed, watch, onMounted, nextTick } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { fieldProblems, useProblemChecklist } from '../../composables/useProblemChecklist';

import {
  approvalRoutesStore,
  type ProcurementApprovalRouteRecord,
  documentTypeOptions,
  workflowOptions,
  priorityOptions,
  categoryScopeOptions,
  methodScopeOptions,
  unitScopeOptions,
  entityOptions
} from './procurementApprovalRouteData';

const router = useRouter();
const route = useRoute();
const { toast } = useToast();

const editingId = computed(() => (route.query.editId ? Number(route.query.editId) : null));
const isEditMode = computed(() => editingId.value !== null);
const isSaved = ref(false);
const isHydrating = ref(false);

const fieldErrors = ref<{
  entity_id?: string;
  priority?: string;
  document_type_id?: string;
  workflow_id?: string;
  minimum_amount?: string;
  maximum_amount?: string;
  effective_from?: string;
}>({});

const form = ref({
  document_type_id: '',
  workflow_id: '',
  priority: '',
  minimum_amount: 0,
  maximum_amount: '' as number | '',
  procurement_category_id: '',
  purchase_method_id: '',
  procurement_unit_id: '',
  effective_from: new Date().toISOString().split('T')[0],
  effective_to: '',
  entity_id: '2'
});

// Dynamic workflow filtering based on selected document type
const availableWorkflowOptions = computed(() => {
  if (!form.value.document_type_id) {
    return workflowOptions;
  }
  const filtered = workflowOptions.filter((w) => w.docType === form.value.document_type_id);
  return filtered.length > 0 ? filtered : workflowOptions;
});

// Category options with Global default
const fullCategoryOptions = computed(() => [
  { value: '', label: 'Global Scope (All Categories)' },
  ...categoryScopeOptions
]);

// Method options with Global default
const fullMethodOptions = computed(() => [
  { value: '', label: 'Global Scope (All Purchase Methods)' },
  ...methodScopeOptions
]);

// Unit options with Global default
const fullUnitOptions = computed(() => [
  { value: '', label: 'Global Scope (All Buying Desks)' },
  ...unitScopeOptions
]);

// ─── Breadcrumbs (Rule 3 & Rule 30) ───
const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Approval & Assignment Rules', to: '/procurement/routing-rules?tab=approval' },
  { label: editingId.value ? 'Edit Approval Route' : 'Create Approval Route' }
]);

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

watch(
  form,
  () => {
    if (!isHydrating.value) isSaved.value = false;
    if (form.value.entity_id) fieldErrors.value.entity_id = undefined;
    if (Number(form.value.priority)) fieldErrors.value.priority = undefined;
    if (form.value.document_type_id) fieldErrors.value.document_type_id = undefined;
    if (form.value.workflow_id) fieldErrors.value.workflow_id = undefined;
    if (form.value.minimum_amount >= 0) fieldErrors.value.minimum_amount = undefined;
    if (form.value.effective_from) fieldErrors.value.effective_from = undefined;
    fieldErrors.value.maximum_amount = undefined;
  },
  { deep: true }
);

onMounted(() => {
  if (editingId.value) {
    const existing = approvalRoutesStore.value.find((r) => r.id === editingId.value);
    if (existing) {
      isHydrating.value = true;
      form.value = {
        document_type_id: existing.document_type_id,
        workflow_id: String(existing.workflow_id),
        priority: String(existing.priority),
        minimum_amount: existing.minimum_amount,
        maximum_amount: existing.maximum_amount ?? '',
        procurement_category_id: existing.procurement_category_id ? String(existing.procurement_category_id) : '',
        purchase_method_id: existing.purchase_method_id ? String(existing.purchase_method_id) : '',
        procurement_unit_id: existing.procurement_unit_id ? String(existing.procurement_unit_id) : '',
        effective_from: existing.effective_from,
        effective_to: existing.effective_to || '',
        entity_id: String(existing.entity_id)
      };
      isSaved.value = true;
      captureBaseline();
      nextTick(() => {
        isHydrating.value = false;
      });
    }
    return;
  }

  // Hydrate values passed from QuickCreateModal "Expand Full Form"
  if (route.query.document_type_id) form.value.document_type_id = String(route.query.document_type_id);
  if (route.query.workflow_id) form.value.workflow_id = String(route.query.workflow_id);
  if (route.query.priority) form.value.priority = String(route.query.priority);
  if (route.query.minimum_amount !== undefined) form.value.minimum_amount = Number(route.query.minimum_amount);
  if (route.query.maximum_amount !== undefined && route.query.maximum_amount !== '') {
    form.value.maximum_amount = Number(route.query.maximum_amount);
  }
  if (route.query.effective_from) form.value.effective_from = String(route.query.effective_from);
});

const clearForm = () => {
  fieldErrors.value = {};
  clearProblems();
  form.value = {
    document_type_id: '',
    workflow_id: '',
    priority: '',
    minimum_amount: 0,
    maximum_amount: '',
    procurement_category_id: '',
    purchase_method_id: '',
    procurement_unit_id: '',
    effective_from: new Date().toISOString().split('T')[0],
    effective_to: '',
    entity_id: '2'
  };
  isSaved.value = false;
};

/** Reads the form only, so the checklist can run it on every edit. */
const collectErrors = (): typeof fieldErrors.value => {
  const errors: typeof fieldErrors.value = {};
  if (!form.value.entity_id) errors.entity_id = 'Owning legal entity is required.';
  if (!form.value.document_type_id) errors.document_type_id = 'Document Type is required.';
  if (!form.value.workflow_id) errors.workflow_id = 'Workflow is required.';
  if (!Number(form.value.priority)) errors.priority = 'Priority is required.';
  if (String(form.value.minimum_amount ?? '') === '') {
    errors.minimum_amount = 'Minimum floor amount is required.';
  } else if (form.value.minimum_amount < 0) {
    errors.minimum_amount = 'Floor amount cannot be negative.';
  }
  const hasMax = form.value.maximum_amount !== '' && form.value.maximum_amount !== null;
  if (hasMax) {
    if (Number(form.value.maximum_amount) <= 0) {
      errors.maximum_amount = 'Ceiling amount must be greater than zero.';
    } else if (Number(form.value.maximum_amount) < form.value.minimum_amount) {
      errors.maximum_amount = 'Ceiling amount must exceed floor amount.';
    }
  }
  if (!form.value.effective_from) errors.effective_from = 'Effective From date is required.';
  return errors;
};

const {
  items: problemItems,
  isOpen: hasProblems,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(() => fieldProblems(collectErrors()));

const handleSave = () => {
  fieldErrors.value = collectErrors();
  if (!checkProblems()) return;

  const hasMax = form.value.maximum_amount !== '' && form.value.maximum_amount !== null;

  const selectedDocType = documentTypeOptions.find((d) => d.value === form.value.document_type_id);
  const selectedWorkflow = workflowOptions.find((w) => w.value === form.value.workflow_id);
  const categoryId = form.value.procurement_category_id ? Number(form.value.procurement_category_id) : null;
  const methodId = form.value.purchase_method_id ? Number(form.value.purchase_method_id) : null;
  const unitId = form.value.procurement_unit_id ? Number(form.value.procurement_unit_id) : null;
  const ceiling = hasMax ? Number(form.value.maximum_amount) : null;

  const categoryName = categoryId ? categoryScopeOptions.find((c) => c.value === String(categoryId))?.label : undefined;
  const methodName = methodId ? methodScopeOptions.find((m) => m.value === String(methodId))?.label : undefined;
  const unitName = unitId ? unitScopeOptions.find((u) => u.value === String(unitId))?.label : undefined;

  if (editingId.value) {
    const idx = approvalRoutesStore.value.findIndex((r) => r.id === editingId.value);
    if (idx !== -1) {
      const existing = approvalRoutesStore.value[idx];
      approvalRoutesStore.value[idx] = {
        ...existing,
        document_type_id: form.value.document_type_id,
        document_type_name: selectedDocType?.label ?? form.value.document_type_id,
        workflow_id: Number(form.value.workflow_id),
        workflow_name: selectedWorkflow?.label ?? `Workflow #${form.value.workflow_id}`,
        minimum_amount: Number(form.value.minimum_amount),
        maximum_amount: ceiling,
        priority: Number(form.value.priority),
        procurement_category_id: categoryId,
        category_name: categoryName,
        purchase_method_id: methodId,
        method_name: methodName,
        procurement_unit_id: unitId,
        unit_name: unitName,
        effective_from: form.value.effective_from,
        effective_to: form.value.effective_to ? form.value.effective_to : null,
        entity_id: Number(form.value.entity_id) || 2
      };
    }
  } else {
    const nextId = Math.max(0, ...approvalRoutesStore.value.map((r) => r.id)) + 1;
    approvalRoutesStore.value.unshift({
      id: nextId,
      uuid: `par-${String(nextId).padStart(4, '0')}-custom`,
      document_type_id: form.value.document_type_id,
      document_type_name: selectedDocType?.label ?? form.value.document_type_id,
      workflow_id: Number(form.value.workflow_id),
      workflow_name: selectedWorkflow?.label ?? `Workflow #${form.value.workflow_id}`,
      minimum_amount: Number(form.value.minimum_amount),
      maximum_amount: ceiling,
      currency_code: 'ETB',
      priority: Number(form.value.priority),
      procurement_category_id: categoryId,
      category_name: categoryName,
      purchase_method_id: methodId,
      method_name: methodName,
      procurement_unit_id: unitId,
      unit_name: unitName,
      effective_from: form.value.effective_from,
      effective_to: form.value.effective_to ? form.value.effective_to : null,
      entity_id: Number(form.value.entity_id) || 2,
      state: 'active'
    });
  }

  isSaved.value = true;
  toast.success(
    editingId.value ? 'Approval route updated' : 'Approval route created',
    `Route policy for ${selectedDocType?.code ?? ''} saved successfully.`
  );
  router.push('/procurement/routing-rules?tab=approval');
};
</script>

<template>
  <div class="route-create-page">
    <!-- ═══ TOP BAR (Rule 29: Canvas Background, Rule 30: SaveStateBadge, Rule 27: Icon-free Save) ═══ -->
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
        <!-- Rule 27: Save button MUST have plain text and zero icons -->
        <AppButton variant="primary" size="md" @click="handleSave">
          Save
        </AppButton>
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

    <!-- ═══ MASTER CONFIGURATION CARD (Clean White Form Card) ═══ -->
    <div class="clean-card form-card-body">
      <!-- Grid 1: Core Routing Identity & Workflow -->
      <div class="form-grid-3">
        <FormEntitySelect
          v-model="form.entity_id"
          :error="fieldErrors.entity_id"
          data-problem="entity_id"
          label="Owning Legal Entity"
          :options="entityOptions"
          placeholder="Select Entity"
          required
        />

        <FormSelect
          v-model="form.document_type_id"
          label="Document Type"
          :options="documentTypeOptions"
          placeholder="Select Type"
          :error="fieldErrors.document_type_id"
          data-problem="document_type_id"
          required
        />

        <FormSelect
          v-model="form.workflow_id"
          label="Target Approval Workflow"
          :options="availableWorkflowOptions"
          placeholder="Select Workflow"
          :error="fieldErrors.workflow_id"
          data-problem="workflow_id"
          required
        />
      </div>

      <!-- Grid 2: Priority & Monetary Band -->
      <div class="form-grid-3">
        <FormSelect
          v-model="form.priority"
          :error="fieldErrors.priority"
          data-problem="priority"
          label="Precedence Priority"
          :options="priorityOptions"
          placeholder="Select Priority"
          required
        />

        <FormInput
          v-model.number="form.minimum_amount"
          type="number"
          label="Minimum Floor Amount (ETB)"
          :error="fieldErrors.minimum_amount"
          data-problem="minimum_amount"
          required
        />

        <FormInput
          v-model="form.maximum_amount"
          type="number"
          label="Maximum Ceiling Amount (ETB)"
          :min="0"
          :error="fieldErrors.maximum_amount"
          data-problem="maximum_amount"
        />
      </div>

      <!-- Grid 3: Scope Rules & Context Constraints -->
      <div class="form-grid-3">
        <FormSelect
          v-model="form.procurement_category_id"
          label="Procurement Category Scope"
          :options="fullCategoryOptions"
          placeholder="Select Category"
        />

        <FormSelect
          v-model="form.purchase_method_id"
          label="Purchase Method Scope"
          :options="fullMethodOptions"
          placeholder="Select Method"
        />

        <FormSelect
          v-model="form.procurement_unit_id"
          label="Procurement Unit Scope"
          :options="fullUnitOptions"
          placeholder="Select Unit"
        />
      </div>

      <!-- Grid 4: Validity Period (Strict 3-Column Form Grid) -->
      <div class="form-grid-3">
        <FormInput
          v-model="form.effective_from"
          type="date"
          label="Effective From"
          :error="fieldErrors.effective_from"
          data-problem="effective_from"
          required
        />

        <FormInput
          v-model="form.effective_to"
          type="date"
          label="Effective To"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.route-create-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
}

/* Rule 29: Top bar on transparent canvas */
.create-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: transparent;
  padding: 0;
  margin: 0;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* Master Form Card */
.clean-card.form-card-body {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 20px;
}

.form-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 20px;
}

.checkbox-cards-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
  align-items: start;
}

/* Rule 1: Dedicated Collapsible Accordion Card */
.clean-card.accordion-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  overflow: hidden;
}

.card-accordion-header {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 4px;
  padding: 16px 24px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  user-select: none;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  transition: background-color 0.15s ease;
}

.card-accordion-header.is-collapsed {
  border-bottom: none;
}

.card-accordion-header:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.card-accordion-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.header-chevron {
  color: var(--alias-color-text-tertiary, #737373);
  flex-shrink: 0;
}

.card-accordion-body {
  padding: 20px 24px 24px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}
</style>
