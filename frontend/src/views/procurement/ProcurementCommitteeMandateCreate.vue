<!--
  ══════════════════════════════════════════════════════════════════════════════
  HALETA ERP ARCHITECTURAL SPECIFICATION — ENTITY CREATION STANDARD:
  1. DESCRIPTION INVARIANT: NEVER place descriptions/notes as a textarea in the master card.
     Always render in a dedicated collapsible card (<div class="clean-card accordion-card">)
     with overflow: hidden and border-radius: 12px using <FormRichText />.
  2. CONTROLS: All boolean flags use <FormCheckbox /> with Title + Description.
  3. TOP BAR: Breadcrumb sits directly on canvas with SaveStateBadge sealed in #badge;
     Save button has ZERO icons.
  4. ZERO SECTION TITLES inside the master form card.
  5. SELECTORS: All placeholder text strictly follows "Select [core noun]".
  ══════════════════════════════════════════════════════════════════════════════
-->
<script setup lang="ts">
import { ref, computed, watch, onMounted, nextTick } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { ChevronDown, ChevronRight } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { fieldProblems, useProblemChecklist } from '../../composables/useProblemChecklist';
import {
  committeeMandatesStore,
  committeePurposeOptions,
  coreCommitteeOptions,
  categoryScopeOptions,
  unitScopeOptions,
  entityOptions,
  getCoreCommittee,
  getPurposeLabel,
  type ProcurementCommitteePurpose
} from './procurementCommitteeMandateData';

const router = useRouter();
const route = useRoute();
const { toast } = useToast();

const editingId = computed(() => {
  if (route.params.id) return Number(route.params.id);
  if (route.query.editId) return Number(route.query.editId);
  return null;
});
const isEditMode = computed(() => editingId.value !== null);

const isSaved = ref(false);
const isHydrating = ref(false);
const isNotesOpen = ref(false);

const fieldErrors = ref<{
  entity_id?: string;
  committee_id?: string;
  purpose?: string;
  quorum?: string;
  minimum_amount?: string;
  maximum_amount?: string;
  effective_from?: string;
  effective_to?: string;
}>({});

const form = ref({
  committee_id: '',
  purpose: '' as ProcurementCommitteePurpose | '',
  quorum: '' as unknown as number,
  minimum_amount: '' as number | '',
  maximum_amount: '' as number | '',
  procurement_category_id: '',
  procurement_unit_id: '',
  entity_id: '2',
  effective_from: new Date().toISOString().split('T')[0],
  effective_to: '',
  notes: ''
});

const selectedCommitteeMeta = computed(() => {
  if (!form.value.committee_id) return null;
  return getCoreCommittee(Number(form.value.committee_id)) ?? null;
});

const quorumHelperText = computed(() => {
  if (selectedCommitteeMeta.value) {
    return `Signed members needed for decisions to count (${selectedCommitteeMeta.value.memberCount} total members in ${selectedCommitteeMeta.value.name}).`;
  }
  return 'Minimum signed members needed for the committee event to count.';
});

const fullCategoryOptions = computed(() => [
  { value: '', label: 'All Categories (Global Scope)' },
  ...categoryScopeOptions
]);

const fullUnitOptions = computed(() => [
  { value: '', label: 'All Buying Units (Global Scope)' },
  ...unitScopeOptions
]);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Committee Mandates', to: '/procurement/committee-mandates' },
  { label: editingId.value ? 'Edit Committee Mandate' : 'Create Committee Mandate' }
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
    if (form.value.committee_id) fieldErrors.value.committee_id = undefined;
    if (form.value.purpose) fieldErrors.value.purpose = undefined;
    if (form.value.quorum >= 1) fieldErrors.value.quorum = undefined;
    fieldErrors.value.minimum_amount = undefined;
    fieldErrors.value.maximum_amount = undefined;
    if (form.value.effective_from) fieldErrors.value.effective_from = undefined;
    if (!form.value.effective_to || form.value.effective_to >= form.value.effective_from) {
      fieldErrors.value.effective_to = undefined;
    }
  },
  { deep: true }
);

onMounted(() => {
  if (editingId.value) {
    const existing = committeeMandatesStore.value.find((m) => m.id === editingId.value);
    if (existing) {
      isHydrating.value = true;
      form.value = {
        committee_id: String(existing.committee_id),
        purpose: existing.purpose,
        quorum: existing.quorum,
        minimum_amount: existing.minimum_amount ?? '',
        maximum_amount: existing.maximum_amount ?? '',
        procurement_category_id: existing.procurement_category_id
          ? String(existing.procurement_category_id)
          : '',
        procurement_unit_id: existing.procurement_unit_id
          ? String(existing.procurement_unit_id)
          : '',
        entity_id: String(existing.entity_id),
        effective_from: existing.effective_from,
        effective_to: existing.effective_to || '',
        notes: existing.notes || ''
      };
      if (existing.notes) {
        isNotesOpen.value = true;
      }
      isSaved.value = true;
      captureBaseline();
      nextTick(() => {
        isHydrating.value = false;
      });
    }
    return;
  }

  // Hydrate values passed from QuickCreateModal "Expand Full Form"
  if (route.query.committee_id) form.value.committee_id = String(route.query.committee_id);
  if (route.query.purpose) form.value.purpose = String(route.query.purpose) as ProcurementCommitteePurpose;
  if (route.query.quorum) form.value.quorum = Number(route.query.quorum);
  if (route.query.effective_from) form.value.effective_from = String(route.query.effective_from);
});

const clearForm = () => {
  fieldErrors.value = {};
  clearProblems();
  form.value = {
    committee_id: '',
    purpose: '',
    quorum: '' as unknown as number,
    minimum_amount: '',
    maximum_amount: '',
    procurement_category_id: '',
    procurement_unit_id: '',
    entity_id: '2',
    effective_from: new Date().toISOString().split('T')[0],
    effective_to: '',
    notes: ''
  };
  isSaved.value = false;
};

/** Reads the form only, so the checklist can run it on every edit. */
const collectErrors = (): typeof fieldErrors.value => {
  const errors: typeof fieldErrors.value = {};
  if (!form.value.entity_id) errors.entity_id = 'Owning legal entity is required.';
  if (!form.value.committee_id) errors.committee_id = 'Core Committee is required.';
  if (!form.value.purpose) errors.purpose = 'Procurement Purpose is required.';
  if (!form.value.quorum || form.value.quorum < 1) {
    errors.quorum = 'Quorum must be at least 1 signed member.';
  } else if (
    selectedCommitteeMeta.value &&
    form.value.quorum > selectedCommitteeMeta.value.memberCount
  ) {
    errors.quorum = `Quorum cannot exceed the ${selectedCommitteeMeta.value.memberCount} members in ${selectedCommitteeMeta.value.name}.`;
  }
  const hasMin = form.value.minimum_amount !== '' && form.value.minimum_amount !== null;
  const hasMax = form.value.maximum_amount !== '' && form.value.maximum_amount !== null;
  if (hasMin && Number(form.value.minimum_amount) < 0) {
    errors.minimum_amount = 'Minimum floor amount cannot be negative.';
  }
  if (hasMax) {
    if (Number(form.value.maximum_amount) <= 0) {
      errors.maximum_amount = 'Maximum ceiling amount must be greater than zero.';
    } else if (hasMin && Number(form.value.maximum_amount) < Number(form.value.minimum_amount)) {
      errors.maximum_amount = 'Ceiling amount must be greater than or equal to the floor amount.';
    }
  }
  if (!form.value.effective_from) errors.effective_from = 'Effective From date is required.';
  if (
    form.value.effective_to &&
    form.value.effective_from &&
    form.value.effective_to < form.value.effective_from
  ) {
    errors.effective_to = 'Effective To date must be on or after Effective From.';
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

const handleSave = () => {
  fieldErrors.value = collectErrors();
  if (!checkProblems()) return;

  const hasMin = form.value.minimum_amount !== '' && form.value.minimum_amount !== null;
  const hasMax = form.value.maximum_amount !== '' && form.value.maximum_amount !== null;

  const committeeId = Number(form.value.committee_id);
  const committee = getCoreCommittee(committeeId);
  const purpose = form.value.purpose as ProcurementCommitteePurpose;
  const minAmount = hasMin ? Number(form.value.minimum_amount) : null;
  const maxAmount = hasMax ? Number(form.value.maximum_amount) : null;
  const categoryId = form.value.procurement_category_id
    ? Number(form.value.procurement_category_id)
    : null;
  const unitId = form.value.procurement_unit_id ? Number(form.value.procurement_unit_id) : null;
  const categoryName = categoryId
    ? categoryScopeOptions.find((c) => Number(c.value) === categoryId)?.label
    : undefined;
  const unitName = unitId
    ? unitScopeOptions.find((u) => Number(u.value) === unitId)?.label
    : undefined;

  if (editingId.value) {
    const idx = committeeMandatesStore.value.findIndex((m) => m.id === editingId.value);
    if (idx !== -1) {
      const existing = committeeMandatesStore.value[idx];
      committeeMandatesStore.value[idx] = {
        ...existing,
        committee_id: committeeId,
        committee_code: committee?.code ?? `COM-${committeeId}`,
        committee_name: committee?.name ?? `Committee #${committeeId}`,
        committee_chair: committee?.chair ?? 'Committee Chair',
        committee_member_count: committee?.memberCount ?? Math.max(form.value.quorum, 3),
        purpose,
        quorum: Number(form.value.quorum),
        minimum_amount: minAmount,
        maximum_amount: maxAmount,
        procurement_category_id: categoryId,
        category_name: categoryName,
        procurement_unit_id: unitId,
        unit_name: unitName,
        effective_from: form.value.effective_from,
        effective_to: form.value.effective_to ? form.value.effective_to : null,
        entity_id: Number(form.value.entity_id) || 2,
        notes: form.value.notes.trim()
      };
    }
  } else {
    const nextId = Math.max(0, ...committeeMandatesStore.value.map((m) => m.id)) + 1;
    committeeMandatesStore.value.unshift({
      id: nextId,
      uuid: `pcm-${String(nextId).padStart(4, '0')}-${purpose}`,
      committee_id: committeeId,
      committee_code: committee?.code ?? `COM-${committeeId}`,
      committee_name: committee?.name ?? `Committee #${committeeId}`,
      committee_chair: committee?.chair ?? 'Committee Chair',
      committee_member_count: committee?.memberCount ?? Math.max(form.value.quorum, 3),
      purpose,
      quorum: Number(form.value.quorum),
      minimum_amount: minAmount,
      maximum_amount: maxAmount,
      currency_code: 'ETB',
      procurement_category_id: categoryId,
      category_name: categoryName,
      procurement_unit_id: unitId,
      unit_name: unitName,
      effective_from: form.value.effective_from,
      effective_to: form.value.effective_to ? form.value.effective_to : null,
      entity_id: Number(form.value.entity_id) || 2,
      notes: form.value.notes.trim(),
      state: 'active'
    });
  }

  isSaved.value = true;
  toast.success(
    editingId.value ? 'Committee mandate updated' : 'Committee mandate created',
    `${committee?.name ?? 'Committee'} assigned to ${getPurposeLabel(purpose)} with quorum ${form.value.quorum}.`
  );
  router.push('/procurement/committee-mandates');
};
</script>

<template>
  <div class="mandate-create-page">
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

    <!-- ═══ MASTER CONFIGURATION CARD (Zero Section Titles) ═══ -->
    <div class="clean-card form-card-body">
      <!-- Row 1: Owning Entity, Core Committee, Procurement Purpose -->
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
          v-model="form.committee_id"
          label="Core Committee"
          :options="coreCommitteeOptions"
          placeholder="Select Committee"
          :error="fieldErrors.committee_id"
          data-problem="committee_id"
          required
        />

        <FormSelect
          v-model="form.purpose"
          label="Procurement Purpose"
          :options="committeePurposeOptions"
          placeholder="Select Purpose"
          :error="fieldErrors.purpose"
          data-problem="purpose"
          required
        />
      </div>

      <!-- Row 2: Quorum & Event Value Band -->
      <div class="form-grid-3">
        <FormInput
          v-model.number="form.quorum"
          type="number"
          label="Minimum Quorum"
          :helper-text="quorumHelperText"
          :error="fieldErrors.quorum"
          data-problem="quorum"
          required
        />

        <FormInput
          v-model="form.minimum_amount"
          type="number"
          label="Minimum Event Value (ETB)"
          :min="0"
          :error="fieldErrors.minimum_amount"
          data-problem="minimum_amount"
        />

        <FormInput
          v-model="form.maximum_amount"
          type="number"
          label="Maximum Event Value (ETB)"
          :min="0"
          :error="fieldErrors.maximum_amount"
          data-problem="maximum_amount"
        />
      </div>

      <!-- Row 3: Resolution Scope -->
      <div class="form-grid-3">
        <FormSelect
          v-model="form.procurement_category_id"
          label="Procurement Category Scope"
          :options="fullCategoryOptions"
          placeholder="Select Category"
          helper-text="Resolution precedence: Category -> Unit -> Entity -> Value Band."
        />

        <FormSelect
          v-model="form.procurement_unit_id"
          label="Procurement Unit Scope"
          :options="fullUnitOptions"
          placeholder="Select Unit"
          helper-text="Leave as All Buying Units for an entity-wide committee mandate."
        />
      </div>

      <!-- Row 4: Effective Dates -->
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
          helper-text="Leave blank if the mandate remains in force indefinitely."
          :error="fieldErrors.effective_to"
          data-problem="effective_to"
        />
      </div>
    </div>

    <!-- ═══ DEDICATED COLLAPSIBLE CARD: MANDATE GUIDELINES ═══ -->
    <div class="clean-card accordion-card">
      <div
        class="card-accordion-header"
        :class="{ 'is-collapsed': !isNotesOpen }"
        @click="isNotesOpen = !isNotesOpen"
      >
        <span class="card-accordion-title">Mandate Guidelines</span>
        <ChevronDown v-if="isNotesOpen" :size="16" class="header-chevron" />
        <ChevronRight v-else :size="16" class="header-chevron" />
      </div>

      <div v-show="isNotesOpen" class="card-accordion-body">
        <FormRichText
          v-model="form.notes"
          :max-length="5000"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.mandate-create-page {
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

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
  align-items: start;
}

.checkbox-cards-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
  align-items: start;
}

/* Dedicated Collapsible Accordion Card */
.accordion-card {
  overflow: hidden;
  border-radius: 12px;
}

.card-accordion-header {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 4px;
  padding: 16px 24px;
  cursor: pointer;
  user-select: none;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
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
}

@media (max-width: 1024px) {
  .form-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 768px) {
  .form-grid-3,
  .checkbox-cards-grid {
    grid-template-columns: 1fr;
  }

  .create-top-bar {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>

