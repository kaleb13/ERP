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
import {
  ChevronDown,
  ChevronRight,
  MoreVertical,
  Save
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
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
  approvalDelegationsStore,
  type ApprovalDelegationRecord,
  type DelegationType,
  type DelegationStatus,
  delegationTypeOptions,
  delegationDocTypeOptions,
  delegatorUserOptions,
  delegateUserOptions
} from './procurementApprovalDelegationData';

const router = useRouter();
const route = useRoute();
const { toast } = useToast();

const editingId = computed(() => (route.query.editId ? Number(route.query.editId) : (route.params.id ? Number(route.params.id) : null)));
const isEditMode = computed(() => editingId.value !== null);
const isSaved = ref(false);
const isDraft = ref(false);
const isHydrating = ref(false);
const isNotesOpen = ref(false);

const toDateTimeLocal = (value: string, fallbackTime = '08:00'): string => {
  if (!value) return '';
  if (value.includes('T')) return value.slice(0, 16);
  if (value.includes(' ')) return value.replace(' ', 'T').slice(0, 16);
  return `${value}T${fallbackTime}`;
};

const defaultStartDateTime = () => `${new Date().toISOString().split('T')[0]}T08:00`;

const fieldErrors = ref<{
  delegator_user_id?: string;
  delegate_user_id?: string;
  valid_from?: string;
  valid_to?: string;
  type_lookup_value_id?: string;
  maximum_amount?: string;
}>({});

const form = ref({
  delegator_user_id: '',
  delegate_user_id: '',
  type_lookup_value_id: 'planned_leave' as DelegationType,
  document_type_id: '',
  valid_from: defaultStartDateTime(),
  valid_to: '',
  maximum_amount: '' as number | '',
  delegation_status_lookup_value_id: 'pending_approval' as DelegationStatus,
  document_number: '',
  note: ''
});

// Filter delegate options to exclude selected delegator (segregation of duties)
const filteredDelegateOptions = computed(() => {
  if (!form.value.delegator_user_id) return delegateUserOptions;
  return delegateUserOptions.filter((d) => d.value !== form.value.delegator_user_id);
});

// Breadcrumbs
const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Approval & Assignment Rules', to: '/procurement/routing-rules?tab=delegations' },
  { label: editingId.value ? 'Edit Approval Delegation' : 'Create Approval Delegation' }
]);

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isDraft,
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
    if (form.value.delegator_user_id) fieldErrors.value.delegator_user_id = undefined;
    if (form.value.delegate_user_id) fieldErrors.value.delegate_user_id = undefined;
    if (form.value.valid_from) fieldErrors.value.valid_from = undefined;
    if (form.value.valid_to) fieldErrors.value.valid_to = undefined;
    if (form.value.type_lookup_value_id) fieldErrors.value.type_lookup_value_id = undefined;
    fieldErrors.value.maximum_amount = undefined;
  },
  { deep: true }
);

onMounted(() => {
  if (editingId.value) {
    const existing = approvalDelegationsStore.value.find((r) => r.id === editingId.value);
    if (existing) {
      isHydrating.value = true;
      form.value = {
        delegator_user_id: String(existing.delegator_user_id),
        delegate_user_id: String(existing.delegate_user_id),
        type_lookup_value_id: existing.type_lookup_value_id,
        document_type_id: existing.document_type_id || '',
        valid_from: toDateTimeLocal(existing.valid_from, '08:00'),
        valid_to: toDateTimeLocal(existing.valid_to, '18:00'),
        maximum_amount: existing.maximum_amount ?? '',
        delegation_status_lookup_value_id: existing.delegation_status_lookup_value_id,
        document_number: existing.document_number || '',
        note: existing.note || ''
      };
      if (existing.note) {
        isNotesOpen.value = true;
      }
      isDraft.value = existing.delegation_status_lookup_value_id === 'draft';
      isSaved.value = true;
      captureBaseline();
      nextTick(() => {
        isHydrating.value = false;
      });
    }
    return;
  }

  // Handle pre-filled values from QuickCreateModal
  if (route.query.delegator_user_id) {
    form.value.delegator_user_id = String(route.query.delegator_user_id);
  }
  if (route.query.delegate_user_id) {
    form.value.delegate_user_id = String(route.query.delegate_user_id);
  }
  if (route.query.type_lookup_value_id) {
    form.value.type_lookup_value_id = route.query.type_lookup_value_id as DelegationType;
  }
  if (route.query.document_type_id) {
    form.value.document_type_id = String(route.query.document_type_id);
  }
  if (route.query.maximum_amount !== undefined && route.query.maximum_amount !== '') {
    form.value.maximum_amount = Number(route.query.maximum_amount);
  }
  if (route.query.valid_from) {
    form.value.valid_from = toDateTimeLocal(String(route.query.valid_from), '08:00');
  }
  if (route.query.valid_to) {
    form.value.valid_to = toDateTimeLocal(String(route.query.valid_to), '18:00');
  }
});

const clearForm = () => {
  form.value = {
    delegator_user_id: '',
    delegate_user_id: '',
    type_lookup_value_id: 'planned_leave',
    document_type_id: '',
    valid_from: defaultStartDateTime(),
    valid_to: '',
    maximum_amount: '',
    delegation_status_lookup_value_id: 'pending_approval',
    document_number: '',
    note: ''
  };
  fieldErrors.value = {};
  clearProblems();
  isDraft.value = false;
  isSaved.value = false;
  toast.info('Form cleared.');
};

/** Reads the form only, so the checklist can run it on every edit. */
const collectErrors = (): Record<string, string> => {
  const errors: Record<string, string> = {};

  if (!form.value.delegator_user_id) errors.delegator_user_id = 'Absent approver is required.';
  if (!form.value.delegate_user_id) {
    errors.delegate_user_id = 'Acting delegate is required.';
  } else if (form.value.delegator_user_id && form.value.delegator_user_id === form.value.delegate_user_id) {
    errors.delegate_user_id = 'Delegate cannot be the same user as the absent approver.';
  }
  if (!form.value.type_lookup_value_id) errors.type_lookup_value_id = 'Delegation reason is required.';
  if (!form.value.valid_from) errors.valid_from = 'Start date is required.';
  if (!form.value.valid_to) {
    errors.valid_to = 'End date is required.';
  } else if (form.value.valid_from && form.value.valid_to < form.value.valid_from) {
    errors.valid_to = 'End date cannot precede start date.';
  }
  const hasMax = form.value.maximum_amount !== '' && form.value.maximum_amount !== null;
  if (hasMax && Number(form.value.maximum_amount) < 0) {
    errors.maximum_amount = 'Maximum approval ceiling cannot be negative.';
  }
  return errors;
};

const {
  items: problemItems,
  isOpen: hasProblems,
  asDraft: problemsAsDraft,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(() => fieldProblems(collectErrors()));

const validate = (asDraft: boolean): boolean => {
  fieldErrors.value = collectErrors();
  return checkProblems(asDraft);
};

const handleSave = (asDraft = false) => {
  if (!validate(asDraft)) return;

  const targetStatus: DelegationStatus = asDraft
    ? 'draft'
    : (editingId.value && form.value.delegation_status_lookup_value_id !== 'draft'
      ? form.value.delegation_status_lookup_value_id
      : 'pending_approval');

  const delegator = delegatorUserOptions.find((u) => u.value === form.value.delegator_user_id);
  const delegate = delegateUserOptions.find((u) => u.value === form.value.delegate_user_id);
  const docType = delegationDocTypeOptions.find((d) => d.value === form.value.document_type_id);

  if (editingId.value) {
    const idx = approvalDelegationsStore.value.findIndex((r) => r.id === editingId.value);
    if (idx !== -1) {
      approvalDelegationsStore.value[idx] = {
        ...approvalDelegationsStore.value[idx],
        delegator_user_id: Number(form.value.delegator_user_id),
        delegator_name: delegator ? delegator.label.split(' — ')[0] : 'Approver',
        delegator_role: delegator ? delegator.role : 'Approver',
        delegator_avatar: delegator?.avatar,
        delegate_user_id: Number(form.value.delegate_user_id),
        delegate_name: delegate ? delegate.label.split(' — ')[0] : 'Delegate',
        delegate_role: delegate ? delegate.role : 'Delegate',
        delegate_avatar: delegate?.avatar,
        document_type_id: form.value.document_type_id ? form.value.document_type_id : null,
        document_type_name: docType ? docType.label : 'All Documents',
        maximum_amount:
          form.value.maximum_amount === '' || form.value.maximum_amount === null
            ? null
            : Number(form.value.maximum_amount),
        valid_from: form.value.valid_from,
        valid_to: form.value.valid_to,
        type_lookup_value_id: form.value.type_lookup_value_id,
        delegation_status_lookup_value_id: targetStatus,
        note: form.value.note
      };
      isDraft.value = asDraft;
      isSaved.value = true;
      toast.success(asDraft ? 'Delegation saved as draft.' : 'Approval delegation updated.');
    }
  } else {
    const nextId = Math.max(0, ...approvalDelegationsStore.value.map((r) => r.id)) + 1;
    approvalDelegationsStore.value.unshift({
      id: nextId,
      uuid: `del-000${nextId}-created`,
      delegator_user_id: Number(form.value.delegator_user_id),
      delegator_name: delegator ? delegator.label.split(' — ')[0] : 'Approver',
      delegator_role: delegator ? delegator.role : 'Approver',
      delegator_avatar: delegator?.avatar,
      delegate_user_id: Number(form.value.delegate_user_id),
      delegate_name: delegate ? delegate.label.split(' — ')[0] : 'Delegate',
      delegate_role: delegate ? delegate.role : 'Delegate',
      delegate_avatar: delegate?.avatar,
      document_type_id: form.value.document_type_id ? form.value.document_type_id : null,
      document_type_name: docType ? docType.label : 'All Documents',
      maximum_amount:
        form.value.maximum_amount === '' || form.value.maximum_amount === null
          ? null
          : Number(form.value.maximum_amount),
      currency_code: 'ETB',
      valid_from: form.value.valid_from,
      valid_to: form.value.valid_to,
      type_lookup_value_id: form.value.type_lookup_value_id,
      delegation_status_lookup_value_id: targetStatus,
      document_id: null,
      document_number: `DEL-2026-00${nextId}`,
      note: form.value.note,
      tenant_id: 1,
      entity_id: 2,
      user_id: 10,
      state: 'active'
    });
    isDraft.value = asDraft;
    isSaved.value = true;
    toast.success(asDraft ? 'Delegation saved as draft.' : 'Approval delegation requested.');
  }

  router.push('/procurement/routing-rules?tab=delegations');
};

const topBarMenuItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'save-draft',
    label: 'Save as Draft',
    icon: Save,
    onClick: () => handleSave(true)
  }
]);
</script>

<template>
  <div class="delegation-create-page">
    <!-- ═══ TOP BAR (Transparent Canvas, Sealed SaveStateBadge, Draft 3-Dot Menu, Zero-Icon Request) ═══ -->
    <div class="create-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="isDraft" />
        </template>
      </AppBreadcrumb>

      <div class="top-bar-actions">
        <BaseDropdownMenu :items="topBarMenuItems" minWidth="180px">
          <template #trigger="{ toggle }">
            <AppButton variant="secondary-gray" size="md" title="More actions" @click.stop="toggle">
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <FormClearUndoButton
          :is-undo="canUndo"
          size="md"
          @clear="clearForm"
          @undo="undoChanges"
        />
        <AppButton variant="primary" size="md" @click="handleSave(false)">
          Request
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      :action-label="problemsAsDraft ? 'Save as Draft' : 'Request'"
      @select="goToProblem"
      @action="handleSave(problemsAsDraft)"
      @close="clearProblems"
    />

    <!-- ═══ MASTER CONFIGURATION CARD (Strict 3-Column Form Grid) ═══ -->
    <div class="clean-card form-card-body">
      <!-- Row 1: Absent Approver, Acting Delegate & Delegation Reason -->
      <div class="form-grid-3">
        <FormSelect
          v-model="form.delegator_user_id"
          label="Absent Approver (Delegator)"
          :options="delegatorUserOptions"
          placeholder="Select Approver"
          :error="fieldErrors.delegator_user_id"
          data-problem="delegator_user_id"
          required
        />

        <FormSelect
          v-model="form.delegate_user_id"
          label="Acting Delegate (Sign-Off Proxy)"
          :options="filteredDelegateOptions"
          placeholder="Select Delegate"
          :error="fieldErrors.delegate_user_id"
          data-problem="delegate_user_id"
          required
        />

        <FormSelect
          v-model="form.type_lookup_value_id"
          label="Delegation Reason / Type"
          :options="delegationTypeOptions"
          placeholder="Select Type"
          :error="fieldErrors.type_lookup_value_id"
          data-problem="type_lookup_value_id"
          required
        />
      </div>

      <!-- Row 2: Document Scope & Timestamp Validity Window -->
      <div class="form-grid-3">
        <FormSelect
          v-model="form.document_type_id"
          label="Document Type Scope"
          :options="delegationDocTypeOptions"
          placeholder="Select Scope"
          helper-text="Leave as 'All Documents' for global procurement authority"
        />

        <FormInput
          v-model="form.valid_from"
          type="datetime-local"
          label="Effective From"
          :error="fieldErrors.valid_from"
          data-problem="valid_from"
          required
        />

        <FormInput
          v-model="form.valid_to"
          type="datetime-local"
          label="Effective To"
          :error="fieldErrors.valid_to"
          data-problem="valid_to"
          required
        />
      </div>

      <!-- Row 3: Optional Approval Ceiling -->
      <div class="form-grid-3">
        <FormInput
          v-model="form.maximum_amount"
          type="number"
          label="Maximum Approval Ceiling (ETB)"
          :min="0"
          :error="fieldErrors.maximum_amount"
          data-problem="maximum_amount"
        />
      </div>
    </div>

    <!-- ═══ DEDICATED COLLAPSIBLE CARD: HANDOVER INSTRUCTIONS & AUDIT MEMO ═══ -->
    <div class="clean-card accordion-card">
      <div
        class="card-accordion-header"
        :class="{ 'is-collapsed': !isNotesOpen }"
        @click="isNotesOpen = !isNotesOpen"
      >
        <span class="card-accordion-title">Handover Instructions & Audit Memo</span>
        <ChevronDown v-if="isNotesOpen" :size="16" class="header-chevron" />
        <ChevronRight v-else :size="16" class="header-chevron" />
      </div>

      <div v-show="isNotesOpen" class="card-accordion-body">
        <FormRichText
          v-model="form.note"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.delegation-create-page {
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

/* Master Card */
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

.form-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 20px;
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

.card-row-divider {
  height: 1px;
  background-color: var(--alias-color-background-tertiary, #e5e5e5);
  width: 100%;
}

/* Dedicated Bottom Policy Checkbox Container (2-Col Half-Width) */
.controls-checkbox-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 20px 16px;
  padding-top: 16px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.conditional-amount-wrapper {
  margin-top: 12px;
}

/* Collapsible Accordion Card */
.accordion-card {
  overflow: hidden;
}

.card-accordion-header {
  padding: 16px 24px;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 4px;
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
}
</style>
