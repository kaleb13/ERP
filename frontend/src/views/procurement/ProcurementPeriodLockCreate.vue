<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { fieldProblems, useProblemChecklist } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import {
  procurementPeriodLocksStore,
  periodLockTypeOptions,
  procurementDocumentTypeOptions,
  fiscalYearOptions,
  accountingPeriodCatalog,
  createProcurementPeriodLock,
  getDocumentTypeLabel,
  type PeriodLockType
} from './periodControlData';

const todayIso = () => new Date().toISOString().slice(0, 10);

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => editId.value !== null);
const existingLock = computed(() =>
  editId.value !== null
    ? procurementPeriodLocksStore.value.find((l) => l.id === editId.value) || null
    : null
);

const isLockedPermanent = computed(
  () => isEditMode.value && existingLock.value?.status === 'permanently_closed'
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Procurement Period Locks', to: '/procurement/period-locks' },
  {
    label: isEditMode.value
      ? `Edit ${existingLock.value?.document_type_label || 'Period Lock'}`
      : 'Create Period Lock'
  }
]);

const isSaved = ref(Boolean(existingLock.value));
const fieldErrors = reactive<Record<string, string>>({});

function clearFieldError(key: string) {
  if (fieldErrors[key]) delete fieldErrors[key];
}

const form = reactive({
  entity_name: 'Haleta Hospitality Group HQ',
  accounting_period_id: '',
  fiscal_year_id: '',
  period_from: todayIso(),
  period_to: '',
  document_type_id: '',
  lock_type: 'hard' as PeriodLockType,
  allows_backdated_receipt: false,
  notes: ''
});

const accountingPeriodOptions = accountingPeriodCatalog.map((p) => ({
  value: String(p.id),
  label: `${p.label} — GL ${p.gl_status === 'closed' ? 'Closed' : 'Open'}`
}));

const selectedAccountingPeriod = computed(
  () => accountingPeriodCatalog.find((p) => String(p.id) === form.accounting_period_id) || null
);

const hasPeriodLock = computed(() => selectedAccountingPeriod.value !== null);

function onAccountingPeriodSelected(val: string | number | null) {
  const p = accountingPeriodCatalog.find((item) => String(item.id) === String(val || ''));
  clearFieldError('period_from');
  clearFieldError('period_to');
  if (!p) {
    form.fiscal_year_id = '';
    form.period_from = todayIso();
    form.period_to = '';
    return;
  }
  form.fiscal_year_id = String(p.fiscal_year_id);
  form.period_from = p.period_from;
  form.period_to = p.period_to;
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, '').trim();
}

function clearForm() {
  form.accounting_period_id = '';
  form.fiscal_year_id = '';
  form.period_from = todayIso();
  form.period_to = '';
  form.document_type_id = '';
  form.lock_type = 'hard';
  form.allows_backdated_receipt = false;
  form.notes = '';
  clearProblems();
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  isSaved.value = false;
  toast.info('Form cleared.');
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectErrors(): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!hasPeriodLock.value && !form.fiscal_year_id) errors.fiscal_year_id = 'Fiscal year is required.';
  if (!form.period_from) errors.period_from = 'Period From date is required.';
  if (!form.period_to) {
    errors.period_to = 'Period To date is required.';
  } else if (form.period_from && form.period_to < form.period_from) {
    errors.period_to = 'Period To must be on or after Period From.';
  }
  if (!form.lock_type) errors.lock_type = 'Lock enforcement type is required.';

  // One lock per document type and window (same rule as the store)
  const isDuplicate =
    Boolean(form.period_from && form.period_to) &&
    procurementPeriodLocksStore.value.some(
      (l) =>
        l.id !== editId.value &&
        l.entity_id === 1 &&
        (l.document_type_id || null) === (form.document_type_id || null) &&
        l.period_from === form.period_from &&
        l.period_to === form.period_to
    );
  if (isDuplicate) {
    errors.document_type_id = `A period lock already exists for ${getDocumentTypeLabel(form.document_type_id || null)} on these dates.`;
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
    const left = collectErrors();
    Object.keys(fieldErrors).forEach((k) => {
      if (!left[k]) delete fieldErrors[k];
    });
  },
  { deep: true }
);

function submitForm() {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  if (isLockedPermanent.value) {
    toast.error('Permanently closed period locks cannot be modified.');
    return;
  }

  Object.assign(fieldErrors, collectErrors());
  if (!checkProblems()) return;

  const res = createProcurementPeriodLock({
    accountingPeriodId: form.accounting_period_id ? Number(form.accounting_period_id) : null,
    fiscalYearId: Number(form.fiscal_year_id || 2026),
    documentTypeId: form.document_type_id || null,
    periodFrom: form.period_from,
    periodTo: form.period_to,
    lockType: form.lock_type,
    allowsBackdatedReceipt: form.allows_backdated_receipt,
    notes: stripHtml(form.notes) || null,
    editId: editId.value
  });

  if (!res.ok) {
    toast.error(res.message);
    return;
  }

  isSaved.value = true;
  toast.success(res.message);
  router.push('/procurement/period-locks');
}

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  captureState: () => ({ form: { ...form } }),
  restoreState: (snap) => {
    Object.assign(form, snap.form);
  },
  onAfterUndo: () => {
    Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  }
});

watch(
  editId,
  () => {
    Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
    if (existingLock.value) {
      const r = existingLock.value;
      form.accounting_period_id = r.accounting_period_id ? String(r.accounting_period_id) : '';
      form.fiscal_year_id = String(r.fiscal_year_id);
      form.document_type_id = r.document_type_id || '';
      form.period_from = r.period_from;
      form.period_to = r.period_to;
      form.lock_type = r.lock_type;
      form.allows_backdated_receipt = r.allows_backdated_receipt;
      form.notes = r.notes || '';
      isSaved.value = true;
      captureBaseline();
    } else {
      form.accounting_period_id = '';
      form.fiscal_year_id = '';
      form.document_type_id = '';
      form.period_from = todayIso();
      form.period_to = '';
      form.lock_type = 'hard';
      form.allows_backdated_receipt = false;
      form.notes = '';
      if (route.query.accountingPeriodId) {
        form.accounting_period_id = String(route.query.accountingPeriodId);
        onAccountingPeriodSelected(form.accounting_period_id);
      }
      if (route.query.documentTypeId) {
        form.document_type_id = String(route.query.documentTypeId);
      }
      if (route.query.periodFrom) form.period_from = String(route.query.periodFrom);
      if (route.query.periodTo) form.period_to = String(route.query.periodTo);
      if (route.query.lockType === 'soft' || route.query.lockType === 'hard') {
        form.lock_type = route.query.lockType;
      }
      isSaved.value = false;
    }
  },
  { immediate: true }
);

watch(
  form,
  () => {
    isSaved.value = false;
  },
  { deep: true }
);
</script>

<template>
  <div class="create-page">
    <!-- Transparent Canvas Top Bar -->
    <div class="create-header-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="false" />
        </template>
      </AppBreadcrumb>

      <div class="header-actions">
        <FormClearUndoButton
          :is-undo="canUndo"
          size="md"
          :disabled="isLockedPermanent"
          @clear="clearForm"
          @undo="undoChanges"
        />
        <AppButton variant="primary" size="md" :disabled="isLockedPermanent" @click="submitForm">
          Save
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      action-label="Save"
      @select="goToProblem"
      @action="submitForm"
      @close="clearProblems"
    />

    <!-- Main Configuration Card (Entity-First 3-Column Grid + Nested Contextual Alerts) -->
    <section class="form-card">
      <BaseAlert
        v-if="isLockedPermanent"
        type="subtle"
        status="error"
        title="Permanently Closed Period"
        description="This period lock is permanently closed after Accounting GL close and cannot be modified."
      />

      <BaseAlert
        v-if="selectedAccountingPeriod"
        type="subtle"
        :status="selectedAccountingPeriod.gl_status === 'closed' ? 'warning' : 'info'"
        :title="`Linked to ${selectedAccountingPeriod.label}`"
        :description="`Fiscal year and period dates were inherited from Accounting. Estimated open procurement documents in this window: ${selectedAccountingPeriod.estimated_open_docs}.`"
      >
        <template #title-badge>
          <BaseBadge
            :color="selectedAccountingPeriod.gl_status === 'closed' ? 'warning' : 'blue'"
            size="sm"
          >
            GL {{ selectedAccountingPeriod.gl_status === 'closed' ? 'Closed' : 'Open' }}
          </BaseBadge>
        </template>
      </BaseAlert>

      <div class="form-grid-3">
        <!-- Row 1: Entity-First Cascading Order -->
        <FormInput
          :model-value="form.entity_name"
          label="Operating Entity"
          disabled
        />
        <FormSelect
          v-model="form.accounting_period_id"
          label="Accounting Period"
          placeholder="Select Period"
          :options="[{ value: '', label: 'None (Custom Dates)' }, ...accountingPeriodOptions]"
          :disabled="isLockedPermanent"
          :teleport="true"
          @update:model-value="onAccountingPeriodSelected"
        />
        <FormInput
          v-if="hasPeriodLock"
          :model-value="selectedAccountingPeriod?.fiscal_year_label || ''"
          label="Fiscal Year"
          disabled
        />
        <FormSelect
          v-else
          v-model="form.fiscal_year_id"
          label="Fiscal Year"
          placeholder="Select Fiscal Year"
          :options="fiscalYearOptions"
          :disabled="isLockedPermanent"
          :teleport="true"
          :error="fieldErrors.fiscal_year_id"
          data-problem="fiscal_year_id"
          required
        />

        <!-- Row 2: Dates & Nullable Document Scope (No Synthetic Boolean Card) -->
        <FormInput
          v-model="form.period_from"
          label="Period From"
          type="date"
          :disabled="isLockedPermanent || hasPeriodLock"
          :error="fieldErrors.period_from"
          data-problem="period_from"
          required
          @update:model-value="clearFieldError('period_from')"
        />
        <FormInput
          v-model="form.period_to"
          label="Period To"
          type="date"
          :disabled="isLockedPermanent || hasPeriodLock"
          :error="fieldErrors.period_to"
          data-problem="period_to"
          required
          @update:model-value="clearFieldError('period_to')"
        />
        <FormSelect
          v-model="form.document_type_id"
          label="Document Type Scope"
          placeholder="Select Scope"
          :options="[
            { value: '', label: 'All Procurement Document Types' },
            ...procurementDocumentTypeOptions
          ]"
          :disabled="isLockedPermanent"
          :searchable="true"
          :teleport="true"
          :error="fieldErrors.document_type_id"
          data-problem="document_type_id"
        />

        <!-- Row 3: Enforcement -->
        <FormSelect
          v-model="form.lock_type"
          label="Lock Enforcement Type"
          placeholder="Select Lock Type"
          :options="periodLockTypeOptions"
          :disabled="isLockedPermanent"
          :teleport="true"
          :error="fieldErrors.lock_type"
          data-problem="lock_type"
          required
        />
      </div>

      <!-- Standalone SQL Boolean Column -->
      <div class="controls-checkbox-grid">
        <FormCheckbox
          v-model="form.allows_backdated_receipt"
          label="Allow Backdated Goods Receipts"
          description="Permits keying goods receipt notes for stock that physically arrived earlier."
          :disabled="isLockedPermanent"
        />
      </div>
    </section>

    <!-- Collapsed-by-Default Narrative Accordion (Standard BaseCollapsible + FormRichText) -->
    <BaseCollapsible title="User-Facing Lock Notice" :default-open="false" radius="lg">
      <FormRichText
        v-model="form.notes"
        placeholder=""
        :disabled="isLockedPermanent"
        :max-length="5000"
      />
    </BaseCollapsible>
  </div>
</template>

<style scoped>
.create-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.create-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: transparent;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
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
  padding-top: 4px;
}

@media (max-width: 900px) {
  .form-grid-3,
  .controls-checkbox-grid {
    grid-template-columns: 1fr;
  }
}
</style>
