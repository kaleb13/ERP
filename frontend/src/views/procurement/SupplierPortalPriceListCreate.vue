<!--
  HALETA ERP — SUPPLIER PORTAL PRICE LIST CREATE (/procurement/supplier-portal/:supplierId/price-lists/create)
  ============================================================================================================
  Dedicated tabular create form for SupplierPriceList + SupplierPriceListItem (procurement-v4.sql #3, L975–1026).
  - Tab 1: Price List Details (.form-grid-3 + bottom plain FormCheckbox policy grid)
  - Tab 2: Price List Lines (<DynamicSubTable />, toggle switch in table column, FormCheckbox in expanded row modal)
  - Saving writes directly to activePortalSupplier.price_lists (live-synced to Supplier Hub)
  - Strict 1-word primary CTA (`Save`), `Clear Form`, 3-dot `Save as Draft`, transparent breadcrumb
-->
<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { X, FileSpreadsheet, Layers, MoreVertical, Save } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import { useToast } from '../../composables/useToast';
import { fieldProblems, focusProblemTarget, rowTargets, useProblemChecklist, type ChecklistProblem } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import type { SupplierPriceListItemRow } from './supplierData';
import {
  activePortalSupplier,
  setActivePortalSupplierById,
  portalContractsStore
} from './supplierPortalData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const todayIso = () => new Date().toISOString().split('T')[0];

watch(
  () => route.params.supplierId,
  (rawId) => {
    const parsed = Number(rawId);
    if (!Number.isNaN(parsed) && parsed > 0) setActivePortalSupplierById(parsed);
  },
  { immediate: true }
);

const supplierId = computed(() => activePortalSupplier.value?.id ?? 501);
const isSaved = ref(false);
const isDraftState = ref(false);

type TabId = 'details' | 'lines';
const activeTab = ref<TabId>('details');

const sourceOptions = [
  { value: 'catalogue', label: 'Supplier Catalogue' },
  { value: 'contract', label: 'Contract Rate Sheet' },
  { value: 'quotation', label: 'Quotation Reference' },
  { value: 'negotiated', label: 'Negotiated Rate' }
];

const currencyOptions = [
  { value: 'ETB', label: 'ETB' },
  { value: 'USD', label: 'USD' },
  { value: 'EUR', label: 'EUR' }
];

const contractOptions = computed(() => [
  { value: '', label: 'None' },
  ...portalContractsStore.value
    .filter((c) => c.supplier_id === supplierId.value)
    .map((c) => ({ value: c.contract_number, label: `${c.contract_number} ${c.title}` }))
]);

const form = ref({
  name: '',
  source: 'catalogue' as 'catalogue' | 'contract' | 'quotation' | 'negotiated',
  currency_id: 'ETB',
  valid_from: todayIso(),
  valid_to: '',
  procurement_contract_id: '',
  includes_tax: false,
  includes_delivery: true
});

const fieldErrors = ref<Record<string, string>>({});

const createLineRow = (count = 0): SupplierPriceListItemRow => ({
  id: Date.now() + Math.floor(Math.random() * 10000),
  product_id: null,
  product_name: '',
  supplier_item_code: '',
  supplier_item_name: '',
  description: '',
  minimum_quantity: 0,
  maximum_quantity: null,
  unit_price: 0,
  measurement_id: '',
  lead_time_days: 0,
  pack_size: null,
  minimum_billable_quantity: null,
  is_available: true
});

const items = ref<SupplierPriceListItemRow[]>([]);

const lineColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'product_name',
    label: 'Item or Service Name',
    type: 'text',
    minWidth: '220px',
    error: (row) => (fieldErrors.value.lines && !String(row.product_name || '').trim() ? 'Item name required' : undefined)
  },
  {
    key: 'unit_price',
    label: 'Unit Price',
    type: 'number',
    width: '130px',
    min: 0,
    error: (row) => (fieldErrors.value.lines && Number(row.unit_price || 0) <= 0 ? 'Price must be > 0' : undefined)
  },
  { key: 'measurement_id', label: 'Unit', type: 'text', width: '100px' },
  { key: 'lead_time_days', label: 'Lead Days', type: 'number', width: '115px', min: 0 },
  {
    key: 'is_available',
    label: 'Available',
    type: 'checkbox',
    width: '115px',
    modalLabel: 'Available',
    modalDescription: 'Uncheck if this item is temporarily out of stock or paused for ordering.'
  }
]);

const tabs = computed<BaseTabItem<TabId>[]>(() => [
  { id: 'details', label: 'Price List Details', icon: FileSpreadsheet },
  { id: 'lines', label: 'Price List Lines', icon: Layers, count: items.value.length }
]);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Supplier Portal', to: '/procurement/supplier-portal' },
  {
    label: activePortalSupplier.value?.legal_name ?? 'Supplier',
    to: `/procurement/supplier-portal/${supplierId.value}?tab=overview`
  },
  {
    label: 'Price Lists',
    to: `/procurement/supplier-portal/${supplierId.value}?tab=price_lists`
  },
  { label: 'Create Price List' }
]);

const topMoreMenuItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'save-draft',
    label: 'Save as Draft',
    icon: Save,
    onClick: () => handleSave('draft')
  }
]);

const clearForm = () => {
  fieldErrors.value = {};
  clearProblems();
  form.value = {
    name: '',
    source: 'catalogue',
    currency_id: 'ETB',
    valid_from: todayIso(),
    valid_to: '',
    procurement_contract_id: '',
    includes_tax: false,
    includes_delivery: true
  };
  items.value = [];
  isSaved.value = false;
  isDraftState.value = false;
  toast.info('Form cleared.');
};

/** Reads the form only, so the checklist can run it on every edit. */
const collectErrors = (isDraft: boolean): Record<string, string> => {
  const errors: Record<string, string> = {};
  if (!form.value.name.trim()) {
    errors.name = 'Price list name is required.';
  }
  if (!isDraft && !form.value.source) errors.source = 'Source is required.';
  if (!isDraft && !form.value.currency_id) errors.currency_id = 'Currency is required.';
  if (!form.value.valid_from) {
    errors.valid_from = 'Valid From date is required.';
  }
  if (form.value.valid_to && form.value.valid_from && form.value.valid_to < form.value.valid_from) {
    errors.valid_to = 'Valid To date cannot be earlier than Valid From date.';
  }
  return errors;
};

/** One problem per incomplete row: names every missing field and leads to the first one. */
const rowProblem = (
  id: string,
  rowName: string,
  checks: [isMissing: boolean, key: string, label: string][],
  go: (key: string) => void
): ChecklistProblem[] => {
  const missing = checks.filter(([isMissing]) => isMissing);
  if (missing.length === 0) return [];
  const labels = missing.map(([, , label]) => label).join(', ').replace(/, ([^,]+)$/, ' and $1');
  return [{ id, text: `${rowName}: enter ${labels}.`, go: () => go(missing[0][1]) }];
};

const collectLineProblems = (): ChecklistProblem[] => {
  const goToLines = (...selectors: string[]) => {
    activeTab.value = 'lines';
    focusProblemTarget(...selectors);
  };
  if (items.value.length === 0) {
    return [
      { id: 'lines-none', text: 'Add at least one price list line.', go: () => goToLines('[data-problem="lines"]') }
    ];
  }
  return items.value.flatMap((r, idx) =>
    rowProblem(
      `line-${r.id}`,
      `Line ${idx + 1}`,
      [
        [!(r.product_name || '').trim(), 'product_name', 'an item or service name'],
        [!(Number(r.unit_price) > 0), 'unit_price', 'a unit price above 0'],
        [!(r.measurement_id || '').trim(), 'measurement_id', 'a unit']
      ],
      (key) => goToLines(...rowTargets('lines', idx, key))
    )
  );
};

const collectProblems = (isDraft: boolean): ChecklistProblem[] => [
  ...fieldProblems(collectErrors(isDraft), () => (activeTab.value = 'details')),
  ...(isDraft ? [] : collectLineProblems())
];

const {
  items: problemItems,
  isOpen: hasProblems,
  asDraft: problemsAsDraft,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(collectProblems);

/** An inline error goes away once its field is fixed, in step with the checklist. */
watch(
  [form, items],
  () => {
    const left = collectErrors(problemsAsDraft.value);
    const linesLeft = collectLineProblems().length > 0;
    fieldErrors.value = Object.fromEntries(
      Object.entries(fieldErrors.value).filter(([key]) => (key === 'lines' ? linesLeft : left[key]))
    );
  },
  { deep: true }
);

const validateForm = (targetStatus: 'draft' | 'active'): boolean => {
  const isDraft = targetStatus === 'draft';
  const headerErrors = collectErrors(isDraft);
  fieldErrors.value = { ...headerErrors };
  if (checkProblems(isDraft)) return true;
  // `lines` turns on the table's own cell errors
  if (!isDraft && collectLineProblems().length > 0) fieldErrors.value.lines = 'Complete the price list lines.';
  activeTab.value = Object.keys(headerErrors).length > 0 ? 'details' : 'lines';
  return false;
};

const handleSave = (targetStatus: 'draft' | 'active' = 'active') => {
  const sup = activePortalSupplier.value;
  if (!sup) return;
  if (!validateForm(targetStatus)) return;

  const cleanedLines = items.value
    .filter((r) => (r.product_name || '').trim() || (r.description || '').trim() || Number(r.unit_price) > 0)
    .map((r, idx) => ({
      ...r,
      supplier_item_code: (r.supplier_item_code || '').trim() || `SKU-${String(idx + 1).padStart(2, '0')}`,
      product_name:
        (r.product_name || '').trim() ||
        (r.supplier_item_name || '').trim() ||
        (r.description || '').trim(),
      measurement_id: (r.measurement_id || '').trim() || 'unit',
      unit_price: Number(r.unit_price) || 0,
      minimum_quantity: Number(r.minimum_quantity) || 0,
      lead_time_days: r.lead_time_days !== null ? Number(r.lead_time_days) : 0,
      is_available: Boolean(r.is_available)
    }));

  const code = `SPL-${sup.id}-${sup.price_lists.length + 1}`;
  sup.price_lists.unshift({
    id: Date.now(),
    code,
    name: form.value.name.trim(),
    source: form.value.source,
    procurement_contract_id: form.value.procurement_contract_id || null,
    valid_from: form.value.valid_from,
    valid_to: form.value.valid_to || null,
    currency_id: form.value.currency_id,
    includes_tax: form.value.includes_tax,
    includes_delivery: form.value.includes_delivery,
    status: targetStatus,
    price_list_status_lookup_value_id: targetStatus,
    items: cleanedLines.length > 0 ? cleanedLines : []
  });

  isSaved.value = true;
  isDraftState.value = targetStatus === 'draft';
  toast.success(
    targetStatus === 'draft'
      ? `Draft price list ${code} saved.`
      : `Price list ${code} saved and synced with Supplier Hub.`
  );
  router.push(`/procurement/supplier-portal/${supplierId.value}?tab=price_lists`);
};
</script>

<template>
  <div class="create-page-container">
    <!-- Top Bar directly on transparent canvas -->
    <div class="create-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="isDraftState" />
        </template>
      </AppBreadcrumb>

      <div class="top-bar-actions">
        <BaseDropdownMenu :items="topMoreMenuItems" minWidth="180px">
          <template #trigger="{ isOpen, toggle }">
            <AppButton
              variant="secondary-gray"
              size="md"
              :iconOnly="true"
              :active="isOpen"
              title="More actions"
              @click="toggle"
            >
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <AppButton variant="secondary-gray" size="md" @click="clearForm">
          <template #icon-left><X :size="14" /></template>
          Clear Form
        </AppButton>
        <AppButton variant="primary" size="md" @click="handleSave('active')">
          Submit
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      :action-label="problemsAsDraft ? 'Save as Draft' : 'Submit'"
      @select="goToProblem"
      @action="handleSave(problemsAsDraft ? 'draft' : 'active')"
      @close="clearProblems"
    />

    <!-- Primary Rounded Capsule Tabs -->
    <div class="tabs-header-wrap">
      <BaseTabs v-model="activeTab" :tabs="tabs" type="rounded" size="sm" />
    </div>

    <!-- TAB 1: PRICE LIST DETAILS -->
    <div v-show="activeTab === 'details'" class="tab-panel-stack">
      <div class="clean-card form-card-body">
        <div class="form-grid-3">
          <FormInput
            v-model="form.name"
            label="Price List Name"
            :error="fieldErrors.name"
            data-problem="name"
            required
          />
          <FormSelect
            v-model="form.source"
            label="Source"
            :error="fieldErrors.source"
            data-problem="source"
            :options="sourceOptions"
            placeholder="Select Source"
            required
          />
          <FormSelect
            v-model="form.currency_id"
            label="Currency"
            :error="fieldErrors.currency_id"
            data-problem="currency_id"
            :options="currencyOptions"
            placeholder="Select Currency"
            required
          />
        </div>

        <div class="card-row-divider" />

        <div class="form-grid-3">
          <FormInput
            v-model="form.valid_from"
            label="Valid From"
            type="date"
            :error="fieldErrors.valid_from"
            data-problem="valid_from"
            required
          />
          <FormInput
            v-model="form.valid_to"
            label="Valid To"
            type="date"
            :error="fieldErrors.valid_to"
            data-problem="valid_to"
          />
          <FormSelect
            v-model="form.procurement_contract_id"
            label="Linked Contract"
            :options="contractOptions"
            placeholder="Select Contract"
          />
        </div>

        <div class="card-row-divider" />

        <!-- Plain Policy Checkboxes directly on white surface (zero background/border box) -->
        <div class="controls-checkbox-grid">
          <FormCheckbox
            v-model="form.includes_tax"
            label="Includes VAT or tax"
            description="Quoted unit prices already include applicable VAT."
          />
          <FormCheckbox
            v-model="form.includes_delivery"
            label="Includes delivery"
            description="Quoted prices include delivery to the receiving location."
          />
        </div>
      </div>
    </div>

    <!-- TAB 2: PRICE LIST LINES -->
    <div v-show="activeTab === 'lines'" class="tab-panel-stack">
      <div class="clean-card lines-card-body" data-problem="lines">
        <div class="subtable-header-row">
          <div class="subtable-heading">
            <h3 class="subtable-title">Price List Items</h3>
            <p class="subtable-subtitle">
              Specify offered unit prices, minimum order quantities, lead times, and tax rates for each catalog item.
            </p>
          </div>
          <div class="subtable-stat-outline">
            <span class="subtable-stat-label">Items</span>
            <span class="subtable-stat-value tabular-nums">{{ items.length }}</span>
          </div>
        </div>

        <DynamicSubTable
          v-model="items"
          :columns="lineColumns"
          entity-name="Price List Line"
          :new-row-factory="() => createLineRow(items.length)"

        >
          <template #expand-modal="{ row }">
            <div class="expand-modal-stack">
              <div class="expand-modal-grid">
                <FormInput v-model="row.product_name" label="Item or Service Name" required />
                <FormInput v-model="row.supplier_item_code" label="Supplier Item Code" />
                <FormInput v-model="row.supplier_item_name" label="Catalogue Name" />
                <FormInput v-model="row.measurement_id" label="Unit of Measure" required />
                <FormInput v-model.number="row.unit_price" label="Unit Price" type="number" :min="0" required />
                <FormInput v-model.number="row.lead_time_days" label="Lead Time (Days)" type="number" :min="0" />
                <FormInput v-model.number="row.minimum_quantity" label="Minimum Quantity" type="number" :min="0" />
                <FormInput v-model.number="row.maximum_quantity" label="Maximum Quantity" type="number" :min="0" />
                <FormInput v-model.number="row.pack_size" label="Pack Size" type="number" :min="0" />
                <FormInput v-model.number="row.minimum_billable_quantity" label="Min Billable Quantity" type="number" :min="0" />
              </div>

              <FormTextarea v-model="row.description" label="Line Description" :rows="3" />

              <div class="expand-checkbox-wrap">
                <FormCheckbox
                  v-model="row.is_available"
                  label="Available"
                  description="Include this line as currently supplyable on the active price list. Uncheck when out of stock or temporarily suspended."
                />
              </div>
            </div>
          </template>
        </DynamicSubTable>
      </div>
    </div>
  </div>
</template>

<style scoped>
.create-page-container {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
}

.create-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  background: transparent;
  border: none;
  padding: 0;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tabs-header-wrap {
  display: flex;
  align-items: center;
}

.tab-panel-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.clean-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
}

.form-card-body {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.lines-card-body {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.subtable-header-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.subtable-heading {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.subtable-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.subtable-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.subtable-stat-outline {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  flex-shrink: 0;
}

.subtable-stat-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.subtable-stat-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  font-variant-numeric: tabular-nums;
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px 20px;
}

.card-row-divider {
  width: 100%;
  height: 1px;
  background-color: var(--alias-color-border-subtle, #e5e5e5);
}

.controls-checkbox-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px 16px;
}

.expand-modal-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.expand-modal-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.expand-checkbox-wrap {
  padding-top: 4px;
}

@media (max-width: 900px) {
  .form-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .form-grid-3,
  .controls-checkbox-grid,
  .expand-modal-grid {
    grid-template-columns: 1fr;
  }
}
</style>
