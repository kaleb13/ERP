<script setup lang="ts">
import { ref, computed, watch, onMounted, nextTick } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { ChevronDown, ChevronRight } from 'lucide-vue-next';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { fieldProblems, useProblemChecklist } from '../../composables/useProblemChecklist';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import {
  matchingToleranceRulesStore,
  type MatchType,
  type MatchExceptionAction,
  matchTypeOptions,
  exceptionActionOptions,
  matchingCategoryOptions,
  matchingSupplierOptions,
  matchingEntityOptions,
  getMatchingEntityName
} from './matchingToleranceRuleData';

const router = useRouter();
const route = useRoute();
const { toast } = useToast();

const editingId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => editingId.value !== null);
const isSaved = ref(false);
const isScopeOpen = ref(false);

const form = ref<{
  match_type_lookup_value_id: MatchType;
  exception_action_lookup_value_id: MatchExceptionAction;
  price_variance_percent: number;
  price_variance_amount: number;
  quantity_variance_percent: number;
  total_variance_amount: number;
  auto_match_enabled: boolean;
  priority: number;
  entity_id: string;
  effective_from: string;
  effective_to: string;
  procurement_category_id: string;
  supplier_id: string;
}>({
  match_type_lookup_value_id: 'three_way',
  exception_action_lookup_value_id: 'require_approval',
  price_variance_percent: 0,
  price_variance_amount: 0,
  quantity_variance_percent: 0,
  total_variance_amount: 0,
  auto_match_enabled: true,
  priority: 10,
  entity_id: '2',
  effective_from: new Date().toISOString().split('T')[0],
  effective_to: '',
  procurement_category_id: '',
  supplier_id: ''
});

const showsQuantityVariance = computed(() =>
  form.value.match_type_lookup_value_id === 'three_way' ||
  form.value.match_type_lookup_value_id === 'four_way'
);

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

watch(
  form,
  () => {
    if (isSaved.value) isSaved.value = false;
  },
  { deep: true }
);

onMounted(() => {
  if (editingId.value) {
    const existing = matchingToleranceRulesStore.value.find((r) => r.id === editingId.value);
    if (existing) {
      form.value = {
        match_type_lookup_value_id: existing.match_type_lookup_value_id,
        exception_action_lookup_value_id: existing.exception_action_lookup_value_id,
        price_variance_percent: existing.price_variance_percent,
        price_variance_amount: existing.price_variance_amount,
        quantity_variance_percent: existing.quantity_variance_percent,
        total_variance_amount: existing.total_variance_amount,
        auto_match_enabled: existing.auto_match_enabled,
        priority: existing.priority,
        entity_id: String(existing.entity_id || 2),
        effective_from: existing.effective_from,
        effective_to: existing.effective_to || '',
        procurement_category_id: existing.procurement_category_id ? String(existing.procurement_category_id) : '',
        supplier_id: existing.supplier_id ? String(existing.supplier_id) : ''
      };
      if (existing.procurement_category_id || existing.supplier_id) {
        isScopeOpen.value = true;
      }
      captureBaseline();
      nextTick(() => {
        isSaved.value = true;
      });
    } else {
      toast.error('Matching tolerance rule not found.');
      router.push('/procurement/tolerances?tab=matching');
    }
  }
});

const breadcrumbItems = computed<BreadcrumbItem[]>(() => {
  const base: BreadcrumbItem = {
    label: 'Receipt & Matching Rules',
    to: '/procurement/tolerances?tab=matching'
  };
  if (editingId.value) {
    return [base, { label: `Edit Matching Rule #${editingId.value}` }];
  }
  return [base, { label: 'Create Matching Tolerance' }];
});

const clearForm = () => {
  form.value = {
    match_type_lookup_value_id: 'three_way',
    exception_action_lookup_value_id: 'require_approval',
    price_variance_percent: 0,
    price_variance_amount: 0,
    quantity_variance_percent: 0,
    total_variance_amount: 0,
    auto_match_enabled: true,
    priority: 10,
    entity_id: '2',
    effective_from: new Date().toISOString().split('T')[0],
    effective_to: '',
    procurement_category_id: '',
    supplier_id: ''
  };
  fieldErrors.value = {};
  clearProblems();
  isSaved.value = false;
  toast.info('Form cleared.');
};

const isValidNonNegative = (val: unknown): boolean => {
  if (val === '' || val === null || val === undefined) return false;
  const num = Number(val);
  return !Number.isNaN(num) && num >= 0;
};

/** Reads the form only, so the checklist can run it on every edit. */
const collectErrors = (): Record<string, string> => {
  const errors: Record<string, string> = {};

  if (!form.value.entity_id) errors.entity_id = 'Owning Legal Entity is required.';
  if (!form.value.match_type_lookup_value_id) {
    errors.match_type_lookup_value_id = 'Match type is required.';
  }
  if (!form.value.exception_action_lookup_value_id) {
    errors.exception_action_lookup_value_id = 'Exception action is required.';
  }
  if (!isValidNonNegative(form.value.price_variance_percent)) {
    errors.price_variance_percent = 'Enter a valid non-negative price variance %.';
  }
  if (!isValidNonNegative(form.value.price_variance_amount)) {
    errors.price_variance_amount = 'Enter a valid non-negative price variance cap.';
  }
  if (!isValidNonNegative(form.value.total_variance_amount)) {
    errors.total_variance_amount = 'Enter a valid non-negative total variance cap.';
  }
  if (showsQuantityVariance.value && !isValidNonNegative(form.value.quantity_variance_percent)) {
    errors.quantity_variance_percent = 'Enter a valid non-negative quantity variance %.';
  }
  if (!form.value.effective_from) errors.effective_from = 'Effective From date is required.';
  if (form.value.effective_to && form.value.effective_to < form.value.effective_from) {
    errors.effective_to = 'Effective To cannot precede Effective From.';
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

// An inline error goes away once its field is fixed.
watch(
  () => collectErrors(),
  (live) => {
    Object.keys(fieldErrors.value).forEach((key) => {
      if (!live[key]) delete fieldErrors.value[key];
    });
  }
);

const validate = (): boolean => {
  fieldErrors.value = collectErrors();
  return checkProblems();
};

const handleSave = () => {
  if (!validate()) return;

  const catOption = matchingCategoryOptions.find((c) => c.value === form.value.procurement_category_id);
  const supOption = matchingSupplierOptions.find((s) => s.value === form.value.supplier_id);
  const categoryId = form.value.procurement_category_id ? Number(form.value.procurement_category_id) : null;
  const supplierId = form.value.supplier_id ? Number(form.value.supplier_id) : null;
  const entityId = Number(form.value.entity_id) || 2;

  if (editingId.value) {
    const idx = matchingToleranceRulesStore.value.findIndex((r) => r.id === editingId.value);
    if (idx !== -1) {
      matchingToleranceRulesStore.value[idx] = {
        ...matchingToleranceRulesStore.value[idx],
        match_type_lookup_value_id: form.value.match_type_lookup_value_id,
        exception_action_lookup_value_id: form.value.exception_action_lookup_value_id,
        price_variance_percent: Number(form.value.price_variance_percent),
        price_variance_amount: Number(form.value.price_variance_amount),
        quantity_variance_percent: Number(form.value.quantity_variance_percent),
        total_variance_amount: Number(form.value.total_variance_amount),
        auto_match_enabled: Boolean(form.value.auto_match_enabled),
        priority: Number(form.value.priority),
        entity_id: entityId,
        entity_name: getMatchingEntityName(entityId),
        effective_from: form.value.effective_from,
        effective_to: form.value.effective_to || null,
        procurement_category_id: categoryId,
        supplier_id: supplierId,
        category_name: categoryId ? catOption?.label : undefined,
        supplier_name: supplierId ? supOption?.label : undefined
      };
    }
    isSaved.value = true;
    toast.success('Matching tolerance rule updated.');
  } else {
    const nextId = Math.max(0, ...matchingToleranceRulesStore.value.map((r) => r.id)) + 1;
    matchingToleranceRulesStore.value.unshift({
      id: nextId,
      uuid: `9b2e5c34-8f32-4a23-b2c8-e4f85d9200${nextId.toString().padStart(2, '0')}`,
      match_type_lookup_value_id: form.value.match_type_lookup_value_id,
      exception_action_lookup_value_id: form.value.exception_action_lookup_value_id,
      price_variance_percent: Number(form.value.price_variance_percent),
      price_variance_amount: Number(form.value.price_variance_amount),
      quantity_variance_percent: Number(form.value.quantity_variance_percent),
      total_variance_amount: Number(form.value.total_variance_amount),
      auto_match_enabled: Boolean(form.value.auto_match_enabled),
      priority: Number(form.value.priority),
      entity_id: entityId,
      entity_name: getMatchingEntityName(entityId),
      effective_from: form.value.effective_from,
      effective_to: form.value.effective_to || null,
      procurement_category_id: categoryId,
      supplier_id: supplierId,
      tenant_id: 1,
      user_id: 10,
      state: 'active',
      category_name: categoryId ? catOption?.label : undefined,
      supplier_name: supplierId ? supOption?.label : undefined
    });
    isSaved.value = true;
    toast.success('Matching tolerance rule created.');
  }

  router.push('/procurement/tolerances?tab=matching');
};
</script>

<template>
  <div class="tolerance-create-page">
    <!-- ═══ TOP BAR (Transparent Canvas, Sealed SaveStateBadge, Zero-Icon Save) ═══ -->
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

    <!-- ═══ MASTER CONFIGURATION CARD (Divider Lines Only — Zero Section Titles) ═══ -->
    <div class="clean-card form-card-body">
      <!-- Group 1: Owning Entity & Match Strategy -->
      <div class="form-grid-3">
        <FormEntitySelect
          v-model="form.entity_id"
          label="Owning Legal Entity"
          :options="matchingEntityOptions"
          placeholder="Select Entity"
          :error="fieldErrors.entity_id"
          data-problem="entity_id"
          required
        />

        <FormSelect
          v-model="form.match_type_lookup_value_id"
          :error="fieldErrors.match_type_lookup_value_id"
          data-problem="match_type_lookup_value_id"
          label="Match Type"
          :options="matchTypeOptions"
          placeholder="Select Match Type"
          required
        />

        <FormSelect
          v-model="form.exception_action_lookup_value_id"
          :error="fieldErrors.exception_action_lookup_value_id"
          data-problem="exception_action_lookup_value_id"
          label="Exception Action"
          :options="exceptionActionOptions"
          placeholder="Select Action"
          required
        />
      </div>

      <div class="card-row-divider"></div>

      <!-- Group 2: Variance Boundaries (Auto-adapted to 2-Way / 3-Way / 4-Way Match) -->
      <div class="form-grid-3">
        <FormInput
          v-model.number="form.price_variance_percent"
          type="number"
          :min="0"
          :step="0.01"
          label="Price Variance Allowed (%)"
          :error="fieldErrors.price_variance_percent"
          data-problem="price_variance_percent"
          required
        />

        <FormInput
          v-model.number="form.price_variance_amount"
          type="number"
          :min="0"
          :step="0.01"
          label="Price Variance Cap (ETB)"
          :error="fieldErrors.price_variance_amount"
          data-problem="price_variance_amount"
          helper-text="The lower of percentage or absolute cap governs"
          required
        />

        <FormInput
          v-model.number="form.total_variance_amount"
          type="number"
          :min="0"
          :step="0.01"
          label="Total Invoice Variance Cap (ETB)"
          :error="fieldErrors.total_variance_amount"
          data-problem="total_variance_amount"
          required
        />

        <FormInput
          v-if="showsQuantityVariance"
          v-model.number="form.quantity_variance_percent"
          type="number"
          :min="0"
          :step="0.01"
          label="Quantity Variance Allowed (%)"
          :error="fieldErrors.quantity_variance_percent"
          data-problem="quantity_variance_percent"
          helper-text="Automatically shown for 3-Way & 4-Way Match (PO vs. Goods Receipt / Inspection)"
          required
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
          :error="fieldErrors.effective_to"
          data-problem="effective_to"
          helper-text="Leave blank if in force indefinitely"
        />
      </div>

      <!-- Dedicated Bottom Policy Checkboxes Container (2-Col Half-Width Grid, 16px horizontal / 20px vertical gap) -->
      <div class="controls-checkbox-grid">
        <FormCheckbox
          v-model="form.auto_match_enabled"
          label="Auto-Match Enabled"
          description="Match and approve invoices without human review when all variances stay within the allowed band."
        />
      </div>
    </div>

    <!-- ═══ DEDICATED COLLAPSIBLE CARD: OPTIONAL SCOPE OVERRIDES (Nullable FKs) ═══ -->
    <div class="clean-card accordion-card">
      <div
        class="card-accordion-header"
        :class="{ 'is-collapsed': !isScopeOpen }"
        @click="isScopeOpen = !isScopeOpen"
      >
        <span class="card-accordion-title">Scope Overrides (Category, Supplier)</span>
        <ChevronDown v-if="isScopeOpen" :size="16" class="header-chevron" />
        <ChevronRight v-else :size="16" class="header-chevron" />
      </div>

      <div v-show="isScopeOpen" class="card-accordion-body">
        <div class="form-grid-3">
          <FormSelect
            v-model="form.procurement_category_id"
            label="Procurement Category Scope"
            :options="matchingCategoryOptions"
            placeholder="Select Category"
          />

          <FormSelect
            v-model="form.supplier_id"
            label="Supplier Scope"
            :options="matchingSupplierOptions"
            placeholder="Select Supplier"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.tolerance-create-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* Top Bar directly on transparent canvas */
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
  gap: 10px;
}

/* White Card */
.clean-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
}

.form-card-body {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.card-row-divider {
  height: 1px;
  background-color: var(--alias-color-background-tertiary, #e5e5e5);
  margin: 4px 0;
}

.form-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  align-items: start;
}

/* Dedicated Policy Checkboxes Section (2-Col Half-Width, 16px H / 20px V gap) */
.controls-checkbox-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 20px 16px;
  padding-top: 16px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

/* Dedicated Collapsible Card */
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

@media (max-width: 960px) {
  .form-grid-3,
  .form-grid-2,
  .controls-checkbox-grid {
    grid-template-columns: 1fr;
  }
}
</style>

