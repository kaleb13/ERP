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
  assignmentRulesStore,
  type ProcurementAssignmentRuleRecord,
  type SourcingOrigin,
  unitOptions,
  buyerOptions,
  originOptions,
  categoryScopeOptions,
  methodScopeOptions,
  requestingEntityOptions,
  priorityOptions,
  getBuyerName,
  getBuyerAvatar,
  getCategoryName,
  getEntityName
} from './procurementAssignmentRuleData';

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
  procurement_unit_id?: string;
  minimum_amount?: string;
  maximum_amount?: string;
  effective_from?: string;
}>({});

const form = ref({
  procurement_unit_id: '',
  default_buyer_employee_id: '',
  priority: '',
  procurement_category_id: '',
  origin_lookup_value_id: '' as SourcingOrigin | '',
  requesting_entity_id: '',
  minimum_amount: '' as number | '',
  maximum_amount: '' as number | '',
  purchase_method_id: '',
  effective_from: new Date().toISOString().split('T')[0],
  effective_to: '',
  entity_id: '2'
});

// Owning entity options (excluding the "All" entry)
const owningEntityOptions = computed(() => {
  return requestingEntityOptions.filter((e) => e.value !== '');
});

// ─── Breadcrumbs (Rule 3 & Rule 30) ───
const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Approval & Assignment Rules', to: '/procurement/routing-rules?tab=assignment' },
  { label: editingId.value ? 'Edit Assignment Rule' : 'Create Assignment Rule' }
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
    if (form.value.procurement_unit_id) fieldErrors.value.procurement_unit_id = undefined;
    fieldErrors.value.minimum_amount = undefined;
    fieldErrors.value.maximum_amount = undefined;
    if (form.value.effective_from) fieldErrors.value.effective_from = undefined;
  },
  { deep: true }
);

onMounted(() => {
  if (editingId.value) {
    const existing = assignmentRulesStore.value.find((r) => r.id === editingId.value);
    if (existing) {
      isHydrating.value = true;
      form.value = {
        procurement_unit_id: String(existing.procurement_unit_id),
        default_buyer_employee_id: existing.default_buyer_employee_id ? String(existing.default_buyer_employee_id) : '',
        priority: String(existing.priority),
        procurement_category_id: existing.procurement_category_id ? String(existing.procurement_category_id) : '',
        origin_lookup_value_id: existing.origin_lookup_value_id || '',
        requesting_entity_id: existing.requesting_entity_id ? String(existing.requesting_entity_id) : '',
        minimum_amount: existing.minimum_amount ?? '',
        maximum_amount: existing.maximum_amount ?? '',
        purchase_method_id: existing.purchase_method_id ? String(existing.purchase_method_id) : '',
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
  if (route.query.procurement_unit_id) form.value.procurement_unit_id = String(route.query.procurement_unit_id);
  if (route.query.default_buyer_employee_id) form.value.default_buyer_employee_id = String(route.query.default_buyer_employee_id);
  if (route.query.priority) form.value.priority = String(route.query.priority);
  if (route.query.procurement_category_id) form.value.procurement_category_id = String(route.query.procurement_category_id);
  if (route.query.origin_lookup_value_id) form.value.origin_lookup_value_id = String(route.query.origin_lookup_value_id) as SourcingOrigin;
  if (route.query.requesting_entity_id) form.value.requesting_entity_id = String(route.query.requesting_entity_id);
  if (route.query.minimum_amount !== undefined && route.query.minimum_amount !== '') {
    form.value.minimum_amount = Number(route.query.minimum_amount);
  }
  if (route.query.maximum_amount !== undefined && route.query.maximum_amount !== '') {
    form.value.maximum_amount = Number(route.query.maximum_amount);
  }
  if (route.query.effective_from) form.value.effective_from = String(route.query.effective_from);
});

const clearForm = () => {
  fieldErrors.value = {};
  clearProblems();
  form.value = {
    procurement_unit_id: '',
    default_buyer_employee_id: '',
    priority: '',
    procurement_category_id: '',
    origin_lookup_value_id: '',
    requesting_entity_id: '',
    minimum_amount: '',
    maximum_amount: '',
    purchase_method_id: '',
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
  if (!form.value.procurement_unit_id) errors.procurement_unit_id = 'Procurement Unit is required.';
  if (!Number(form.value.priority)) errors.priority = 'Priority is required.';
  const hasMin = form.value.minimum_amount !== '' && form.value.minimum_amount !== null;
  const hasMax = form.value.maximum_amount !== '' && form.value.maximum_amount !== null;
  if (hasMin && Number(form.value.minimum_amount) < 0) {
    errors.minimum_amount = 'Floor amount cannot be negative.';
  }
  if (hasMax) {
    if (Number(form.value.maximum_amount) <= 0) {
      errors.maximum_amount = 'Ceiling amount must be greater than zero.';
    } else if (hasMin && Number(form.value.maximum_amount) < Number(form.value.minimum_amount)) {
      errors.maximum_amount = 'Ceiling amount must be greater than or equal to floor amount.';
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

  const hasMin = form.value.minimum_amount !== '' && form.value.minimum_amount !== null;
  const hasMax = form.value.maximum_amount !== '' && form.value.maximum_amount !== null;

  const selectedUnit = unitOptions.find((u) => u.value === form.value.procurement_unit_id);
  const buyerId = form.value.default_buyer_employee_id ? Number(form.value.default_buyer_employee_id) : null;
  const buyerName = buyerId ? getBuyerName(buyerId) : undefined;
  const buyerAvatar = buyerId ? getBuyerAvatar(buyerId) : undefined;
  const categoryId = form.value.procurement_category_id ? Number(form.value.procurement_category_id) : null;
  const categoryName = categoryId ? getCategoryName(categoryId) : undefined;
  const methodId = form.value.purchase_method_id ? Number(form.value.purchase_method_id) : null;
  const requestingEntityId = form.value.requesting_entity_id ? Number(form.value.requesting_entity_id) : null;
  const requestingEntityName = requestingEntityId ? getEntityName(requestingEntityId) : 'All Branches (Enterprise)';
  const floor = hasMin ? Number(form.value.minimum_amount) : null;
  const ceiling = hasMax ? Number(form.value.maximum_amount) : null;
  const origin = form.value.origin_lookup_value_id ? (form.value.origin_lookup_value_id as SourcingOrigin) : null;

  if (editingId.value) {
    const idx = assignmentRulesStore.value.findIndex((r) => r.id === editingId.value);
    if (idx !== -1) {
      const existing = assignmentRulesStore.value[idx];
      assignmentRulesStore.value[idx] = {
        ...existing,
        procurement_unit_id: Number(form.value.procurement_unit_id),
        unit_name: selectedUnit?.label ?? `Procurement Unit #${form.value.procurement_unit_id}`,
        default_buyer_employee_id: buyerId,
        buyer_name: buyerName,
        buyer_avatar: buyerAvatar,
        procurement_category_id: categoryId,
        category_name: categoryName,
        origin_lookup_value_id: origin,
        purchase_method_id: methodId,
        minimum_amount: floor,
        maximum_amount: ceiling,
        priority: Number(form.value.priority),
        requesting_entity_id: requestingEntityId,
        requesting_entity_name: requestingEntityName,
        effective_from: form.value.effective_from,
        effective_to: form.value.effective_to ? form.value.effective_to : null,
        entity_id: Number(form.value.entity_id) || 2
      };
    }
  } else {
    const nextId = Math.max(0, ...assignmentRulesStore.value.map((r) => r.id)) + 1;
    assignmentRulesStore.value.unshift({
      id: nextId,
      uuid: `par-${String(nextId).padStart(4, '0')}-custom`,
      procurement_unit_id: Number(form.value.procurement_unit_id),
      unit_name: selectedUnit?.label ?? `Procurement Unit #${form.value.procurement_unit_id}`,
      default_buyer_employee_id: buyerId,
      buyer_name: buyerName,
      buyer_avatar: buyerAvatar,
      procurement_category_id: categoryId,
      category_name: categoryName,
      origin_lookup_value_id: origin,
      purchase_method_id: methodId,
      minimum_amount: floor,
      maximum_amount: ceiling,
      currency_code: 'ETB',
      priority: Number(form.value.priority),
      requesting_entity_id: requestingEntityId,
      requesting_entity_name: requestingEntityName,
      entity_id: Number(form.value.entity_id) || 2,
      effective_from: form.value.effective_from,
      effective_to: form.value.effective_to ? form.value.effective_to : null,
      state: 'active'
    });
  }

  isSaved.value = true;
  toast.success(
    editingId.value ? 'Assignment rule updated' : 'Assignment rule created',
    `Assignment policy for ${selectedUnit?.code ?? ''} saved successfully.`
  );
  router.push('/procurement/routing-rules?tab=assignment');
};
</script>

<template>
  <div class="rule-create-page">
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
      <!-- Grid 1: Owning Entity, Procurement Unit & Default Buyer -->
      <div class="form-grid-3">
        <FormEntitySelect
          v-model="form.entity_id"
          :error="fieldErrors.entity_id"
          data-problem="entity_id"
          label="Owning Legal Entity"
          :options="owningEntityOptions"
          placeholder="Select Entity"
          required
        />

        <FormSelect
          v-model="form.procurement_unit_id"
          label="Procurement Unit"
          :options="unitOptions"
          placeholder="Select Unit"
          :error="fieldErrors.procurement_unit_id"
          data-problem="procurement_unit_id"
          required
        />

        <FormSelect
          v-model="form.default_buyer_employee_id"
          label="Default Assigned Buyer"
          :options="buyerOptions"
          placeholder="Select Buyer"
        />
      </div>

      <!-- Grid 2: Precedence & Sourcing Eligibility -->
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

        <FormSelect
          v-model="form.procurement_category_id"
          label="Procurement Category Scope"
          :options="categoryScopeOptions"
          placeholder="Select Category"
        />

        <FormSelect
          v-model="form.origin_lookup_value_id"
          label="Sourcing Origin"
          :options="originOptions"
          placeholder="Select Origin"
        />
      </div>

      <!-- Grid 3: Value Band & Purchase Method -->
      <div class="form-grid-3">
        <FormInput
          v-model="form.minimum_amount"
          type="number"
          label="Minimum Floor Amount (ETB)"
          :min="0"
          :error="fieldErrors.minimum_amount"
          data-problem="minimum_amount"
        />

        <FormInput
          v-model="form.maximum_amount"
          type="number"
          label="Maximum Ceiling Amount (ETB)"
          :min="0"
          :error="fieldErrors.maximum_amount"
          data-problem="maximum_amount"
        />

        <FormSelect
          v-model="form.purchase_method_id"
          label="Purchase Method Scope"
          :options="methodScopeOptions"
          placeholder="Select Method"
        />
      </div>

      <!-- Grid 4: Requesting Scope & Validity Dates -->
      <div class="form-grid-3">
        <FormEntitySelect
          v-model="form.requesting_entity_id"
          label="Requesting Branch / Entity"
          :options="requestingEntityOptions"
          placeholder="Select Entity"
          :ignore-permission-lock="true"
        />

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
.rule-create-page {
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

.checkbox-cards-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
  align-items: start;
}

.checkbox-container {
  padding: 4px 0;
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
